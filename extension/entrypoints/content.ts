// Transify – Content Script (WXT)
// Full TypeScript port of content-full.js — every feature preserved.
import '../assets/content.css';

export default defineContentScript({
  matches: [
    'https://web.whatsapp.com/*',
    'https://web.telegram.org/*',
    'https://discord.com/*',
    'https://slack.com/*',
    'https://app.slack.com/*',
    'https://teams.microsoft.com/*',
    'https://teams.cloud.microsoft/*',
    'https://messenger.com/*',
    'https://www.messenger.com/*',
    'https://www.instagram.com/*',
  ],
  runAt: 'document_idle',

  main() {
    // ── Types ──────────────────────────────────────────────────────────
    interface PlatformSelectors {
      messageInput: string;
      messages: string;
      messageText: string;
      sendButton: string | null;
      messagesContainer: string;
    }

    interface TranslationResult {
      translatedText: string;
      detectedLanguage: string;
      confidence: number;
    }

    interface Settings {
      enabled?: boolean;
      autoIncoming?: boolean;
      autoOutgoing?: boolean;
      fromLang?: string;
      toLang?: string;
      emotion?: string;
      gender?: string;
      [key: string]: unknown;
    }

    // ── UniversalTranslator Class ──────────────────────────────────────
    class UniversalTranslator {
      settings: Settings = {};
      isEnabled = false;
      platform: string;
      selectors: PlatformSelectors;
      observers: MutationObserver[] = [];
      translationCache = new Map<string, TranslationResult>();
      lastTranslatedInput = '';
      _spaObserver: MutationObserver | null = null;

      constructor() {
        this.platform = this.detectPlatform();
        this.selectors = this.getPlatformSelectors();
        this.init();
      }

      async init() {
        try {
          await this.loadSettings();
          this.setupMessageListener();
          this.setupKeyboardShortcuts();
          this.setupDoubleClickTranslation();

          if (this.isEnabled) {
            this.startObservingWithRetry();
          }

          this.createFloatingWidget();

          if (['discord', 'slack', 'teams'].includes(this.platform)) {
            this.setupSPANavigationDetection();
          }
        } catch (error) {
          console.error('Transify: Failed to initialize', error);
        }
      }

      // ── Platform Detection ──────────────────────────────────────────
      detectPlatform(): string {
        const host = window.location.hostname;
        const platforms: Record<string, string> = {
          'web.whatsapp.com': 'whatsapp',
          'web.telegram.org': 'telegram',
          'discord.com': 'discord',
          'app.slack.com': 'slack',
          'slack.com': 'slack',
          'teams.microsoft.com': 'teams',
          'teams.cloud.microsoft': 'teams',
          'messenger.com': 'messenger',
          'www.messenger.com': 'messenger',
          'www.instagram.com': 'instagram',
        };
        for (const [domain, name] of Object.entries(platforms)) {
          if (host.includes(domain)) return name;
        }
        return 'unknown';
      }

      getPlatformSelectors(): PlatformSelectors {
        const selectors: Record<string, PlatformSelectors> = {
          whatsapp: {
            messageInput:
              '[contenteditable="true"][data-tab="10"], [contenteditable="true"][data-tab="9"]',
            messages:
              '[data-testid="conversation-panel-messages"] .message-in, [data-testid="conversation-panel-messages"] .message-out, [data-testid="conversation-panel-messages"] [data-testid="msg-container"]',
            messageText: '.copyable-text span, [data-testid="msg-text"]',
            sendButton: '[data-testid="send"], [data-icon="send"]',
            messagesContainer: '[data-testid="conversation-panel-messages"]',
          },
          telegram: {
            messageInput: '.input-message-input, [contenteditable="true"]',
            messages: '.message, .bubble, [class*="message-"]',
            messageText:
              '.message-content, .bubble-content, [class*="message-content"]',
            sendButton: '.btn-send, [data-testid="send"]',
            messagesContainer: '.messages-container, [class*="messages-"]',
          },
          discord: {
            messageInput:
              '[data-slate-editor="true"], [role="textbox"][contenteditable="true"]',
            messages:
              '[id^="chat-messages-"], [class*="messageListItem_"], [class*="messageListItem-"]',
            messageText:
              '[class*="messageContent_"], [class*="messageContent-"], [id^="message-content-"]',
            sendButton: null,
            messagesContainer:
              'ol[data-list-id="chat-messages"], [class*="scrollerInner_"], [class*="scrollerInner-"]',
          },
          slack: {
            messageInput: '[data-qa="message_input"], [contenteditable="true"]',
            messages: '[data-qa="message"], [class*="message-"]',
            messageText: '[data-qa="message-text"], [class*="message-text"]',
            sendButton:
              '[data-qa="send_message_button"], [class*="send-button"]',
            messagesContainer:
              '[data-qa="messages_container"], [class*="messages-"]',
          },
          teams: {
            messageInput:
              '[data-tid="ckeditor"], [role="textbox"][contenteditable="true"], [contenteditable="true"]',
            messages:
              '[data-tid="message-pane"] .ui-chat__message, [class*="message-"], [data-testid*="message"]',
            messageText:
              '.ui-chat__messagecontent, [class*="message-content"], [data-testid*="message-body"]',
            sendButton:
              '[data-tid="send-button"], [class*="send-button"], button[data-testid*="send"]',
            messagesContainer:
              '[data-tid="message-pane"], [class*="messages-"], [data-testid*="message-pane"]',
          },
          messenger: {
            messageInput:
              '[contenteditable="true"], [data-testid="message_input"]',
            messages: '[data-testid="message"], [class*="message-"]',
            messageText:
              '[data-testid="message_text"], [class*="message-text"]',
            sendButton:
              '[data-testid="send_button"], [class*="send-button"]',
            messagesContainer:
              '[data-testid="messages_container"], [class*="messages-"]',
          },
          instagram: {
            messageInput: '[contenteditable="true"][role="textbox"]',
            messages: '[role="row"]',
            messageText: '[dir="auto"] span',
            sendButton: '[aria-label="Send"]',
            messagesContainer: '[role="grid"]',
          },
        };

        return (
          selectors[this.platform] || {
            messageInput: '[contenteditable="true"], input[type="text"]',
            messages: '[class*="message"], [data-testid*="message"]',
            messageText: '[class*="text"], [class*="content"]',
            sendButton: '[class*="send"], [data-testid*="send"]',
            messagesContainer: '[class*="messages"], [class*="chat"]',
          }
        );
      }

      // ── Settings & Messages ─────────────────────────────────────────
      async loadSettings(): Promise<void> {
        return new Promise((resolve) => {
          browser.runtime.sendMessage({ action: 'getSettings' }).then(
            (response: unknown) => {
              this.settings = (response as Settings) || {};
              this.isEnabled = this.settings.enabled || false;
              resolve();
            },
            () => {
              this.settings = {};
              this.isEnabled = false;
              resolve();
            },
          );
        });
      }

      setupMessageListener() {
        browser.runtime.onMessage.addListener(
          (message: unknown) => {
            const request = message as { action: string; enabled?: boolean; settings?: Settings; original?: string; translation?: string; fromLang?: string; toLang?: string };
            switch (request.action) {
              case 'updateSettings':
                if (request.settings) {
                  this.settings = request.settings;
                  this.isEnabled = request.settings.enabled || false;
                  if (this.isEnabled) {
                    this.startObservingWithRetry();
                  } else {
                    this.stopObserving();
                  }
                }
                break;

              case 'toggleTranslation':
                this.isEnabled = request.enabled || false;
                this.settings.enabled = request.enabled;
                if (this.isEnabled) {
                  this.startObservingWithRetry();
                  this.showToast('Translation enabled', 'success');
                } else {
                  this.stopObserving();
                  this.showToast('Translation disabled', 'info');
                }
                break;

              case 'showTranslation':
                this.showTranslationPopup(
                  request.original || '',
                  request.translation || '',
                  request.fromLang || '',
                  request.toLang || '',
                );
                break;
            }
            return undefined;
          },
        );
      }

      setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e: KeyboardEvent) => {
          if (e.ctrlKey && e.shiftKey && e.key === 'T') {
            e.preventDefault();
            browser.runtime.sendMessage({ action: 'toggle-translation' });
          }
          if (e.ctrlKey && e.shiftKey && e.key === 'L') {
            e.preventDefault();
            browser.runtime.sendMessage({ action: 'switch-languages' });
          }
        });
      }

      setupDoubleClickTranslation() {
        document.addEventListener('dblclick', async (e: MouseEvent) => {
          const target = e.target as HTMLElement;
          // Don't trigger on our own UI elements
          if (
            target.closest(
              '.translation-popup, .translator-widget, .translation-overlay, .translator-toast',
            )
          )
            return;

          // Save click coordinates for popup positioning
          const clickCoords = { x: e.clientX, y: e.clientY };

          // Build list of selectors for message containers
          const msgSelectors = this.selectors.messages
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);

          // Walk up the DOM to find the closest message container
          let msgContainer: HTMLElement | null = null;
          let el: HTMLElement | null = target;
          for (let i = 0; i < 15 && el && el !== document.body; i++) {
            if (
              msgSelectors.some((sel) => {
                try {
                  return el!.matches(sel);
                } catch {
                  return false;
                }
              })
            ) {
              msgContainer = el;
              break;
            }
            el = el.parentElement;
          }

          if (msgContainer) {
            // Clear the browser's default word-selection from double-click
            window.getSelection()?.removeAllRanges();

            // Try to find the text element using platform-aware selectors
            const textSelectors = this.selectors.messageText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);

            let textEl: HTMLElement | null = null;
            for (const sel of textSelectors) {
              textEl = msgContainer.querySelector(sel);
              if (textEl) break;
            }
            // Fallback: use the clicked element itself
            if (!textEl) textEl = target;

            const text =
              textEl?.textContent?.trim() || textEl?.innerText?.trim();
            if (text && text.length > 0) {
              try {
                const result = await this.translateText(text);
                this.showTranslationPopup(
                  text,
                  result.translatedText,
                  this.settings.fromLang || 'auto',
                  this.settings.toLang || 'es',
                  clickCoords,
                );
                return;
              } catch (error) {
                this.showToast(
                  'Translation failed: ' + (error as Error).message,
                  'error',
                );
                return;
              }
            }
          }

          // Fallback: selected text (for non-message areas)
          const selected = window.getSelection()?.toString().trim();
          if (selected && selected.length > 0) {
            try {
              const result = await this.translateText(selected);
              this.showTranslationPopup(
                selected,
                result.translatedText,
                this.settings.fromLang || 'auto',
                this.settings.toLang || 'es',
                clickCoords,
              );
            } catch {
              this.showToast('Translation failed', 'error');
            }
          }
        });
      }

      // ── Observing ───────────────────────────────────────────────────
      startObservingWithRetry(retries = 0) {
        const maxRetries = 10;
        const delay = 2000;

        const container = document.querySelector(
          this.selectors.messagesContainer,
        );
        const input = document.querySelector(this.selectors.messageInput);

        if (container || input || retries >= maxRetries) {
          this.startObserving();
          return;
        }

        setTimeout(() => this.startObservingWithRetry(retries + 1), delay);
      }

      setupSPANavigationDetection() {
        let lastUrl = location.href;

        const observer = new MutationObserver(() => {
          if (location.href !== lastUrl) {
            lastUrl = location.href;
            this.stopObserving();
            const btn = document.querySelector('.translation-input-btn');
            if (btn) btn.remove();

            setTimeout(() => {
              if (this.isEnabled) this.startObservingWithRetry();
            }, 1500);
          }
        });

        observer.observe(document.body, { childList: true, subtree: true });
        this._spaObserver = observer;
      }

      startObserving() {
        this.stopObserving();

        if (this.settings.autoIncoming) {
          this.observeIncomingMessages();
        }
        if (this.settings.autoOutgoing) {
          this.observeOutgoingMessages();
        }

        this.updateFloatingWidget(true);
      }

      stopObserving() {
        this.observers.forEach((o) => o.disconnect());
        this.observers = [];
        this.updateFloatingWidget(false);
      }

      observeIncomingMessages() {
        const container = document.querySelector(
          this.selectors.messagesContainer,
        );
        if (!container) return;

        this.translateExistingMessages();

        const observer = new MutationObserver((mutations) => {
          for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
              if (node.nodeType === Node.ELEMENT_NODE) {
                this.processNewMessage(node as HTMLElement);
              }
            }
          }
        });

        observer.observe(container, { childList: true, subtree: true });
        this.observers.push(observer);
      }

      translateExistingMessages() {
        const selector = this.selectors.messages;
        let messages = document.querySelectorAll(selector);

        if (messages.length === 0) {
          messages = document.querySelectorAll('[data-testid^="msg"]');
        }

        messages.forEach((msg) =>
          this.processNewMessage(msg as HTMLElement),
        );
      }

      observeOutgoingMessages() {
        const messageInput = document.querySelector(
          this.selectors.messageInput,
        ) as HTMLElement | null;
        if (!messageInput) return;

        // Intercept send button (platforms with one)
        if (this.selectors.sendButton) {
          const sendButton = document.querySelector(
            this.selectors.sendButton,
          ) as HTMLElement | null;
          if (sendButton) {
            sendButton.addEventListener(
              'click',
              async (e) => {
                const text =
                  (messageInput as HTMLElement).textContent ||
                  (messageInput as HTMLInputElement).value;
                if (!text || !text.trim()) return;

                e.preventDefault();
                e.stopPropagation();

                try {
                  const result = await this.translateText(text.trim());
                  this.setInputText(messageInput, result.translatedText);
                  setTimeout(() => (sendButton as HTMLElement).click(), 100);
                  this.showToast('Message translated', 'success');
                } catch {
                  this.showToast('Translation failed', 'error');
                }
              },
              true,
            );
          }
        }

        this.addTranslationButton(messageInput);
      }

      // ── Message Processing ──────────────────────────────────────────
      async processNewMessage(messageElement: HTMLElement) {
        const textElements = messageElement.querySelectorAll(
          this.selectors.messageText,
        );

        for (const textEl of textElements) {
          const original = textEl.textContent?.trim();
          if (!original || original.length <= 3) continue;

          try {
            const result = await this.translateText(original);
            if (
              result.translatedText &&
              result.translatedText !== original
            ) {
              this.addTranslationToMessage(
                textEl as HTMLElement,
                result.translatedText,
                original,
              );
            }
          } catch {
            // Silent fail for individual messages
          }
        }
      }

      addTranslationToMessage(
        textElement: HTMLElement,
        translation: string,
        original: string,
      ) {
        if (textElement.querySelector('.translation-overlay')) return;

        const overlay = document.createElement('div');
        overlay.className = 'translation-overlay show';

        const textDiv = document.createElement('div');
        textDiv.className = 'translation-text';
        textDiv.textContent = translation;

        const toggleWrap = document.createElement('div');
        toggleWrap.className = 'translation-toggle';

        const toggleBtn = document.createElement('button');
        toggleBtn.className = 'toggle-btn';
        toggleBtn.textContent = 'Original';

        let showingOriginal = false;
        toggleBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          showingOriginal = !showingOriginal;
          textDiv.textContent = showingOriginal ? original : translation;
          textDiv.classList.toggle('showing-original', showingOriginal);
          toggleBtn.textContent = showingOriginal
            ? 'Translation'
            : 'Original';
        });

        toggleWrap.appendChild(toggleBtn);
        overlay.appendChild(textDiv);
        overlay.appendChild(toggleWrap);
        textElement.parentElement?.appendChild(overlay);
      }

      // ── Translation Button ──────────────────────────────────────────
      addTranslationButton(inputElement: HTMLElement) {
        const existing = document.querySelector('.translation-input-btn');
        if (existing) existing.remove();

        const button = document.createElement('button');
        button.className = 'translation-input-btn';
        button.innerHTML = '&#x1F310;';
        button.title = 'Translate message (Transify)';

        button.addEventListener('click', async (e) => {
          e.preventDefault();
          e.stopPropagation();

          const text =
            inputElement.textContent ||
            (inputElement as HTMLInputElement).value;
          if (!text || !text.trim()) {
            this.showToast('Type a message first', 'warning');
            return;
          }

          button.innerHTML = '&#x23F3;';
          button.disabled = true;

          try {
            const result = await this.translateText(text.trim());
            await this.setInputText(inputElement, result.translatedText);
            this.showToast('Message translated', 'success');
          } catch (error) {
            this.showToast(
              'Translation failed: ' + (error as Error).message,
              'error',
            );
          } finally {
            button.innerHTML = '&#x1F310;';
            button.disabled = false;
          }
        });

        setTimeout(
          () => this.placeTranslationButton(button, inputElement),
          800,
        );
      }

      placeTranslationButton(button: HTMLElement, inputElement: HTMLElement) {
        // Discord: place in the buttons bar inside the form
        if (this.platform === 'discord') {
          const form = inputElement.closest('form');
          if (form) {
            const buttonsArea = form.querySelector(
              '[class*="buttons_"], [class*="buttons-"]',
            );
            if (buttonsArea) {
              buttonsArea.insertBefore(button, buttonsArea.firstChild);
              return;
            }
            const wrapper =
              inputElement.parentElement?.parentElement;
            if (wrapper) {
              wrapper.appendChild(button);
              return;
            }
          }
        }

        // WhatsApp / generic: place before the send/voice button
        const actionBtn =
          document.querySelector(
            '[data-testid="send"], [data-icon="send"]',
          ) ||
          document.querySelector(
            '[data-testid="ptt-btn"], [data-icon="ptt"]',
          ) ||
          (this.selectors.sendButton
            ? document.querySelector(this.selectors.sendButton)
            : null);

        if (actionBtn) {
          let target = actionBtn as HTMLElement;
          for (let i = 0; i < 5; i++) {
            if (!target.parentElement) break;
            for (const sib of target.parentElement.children) {
              if (
                sib !== target &&
                (sib.contains(inputElement) || sib === inputElement)
              ) {
                target.parentElement!.insertBefore(button, target);
                return;
              }
            }
            target = target.parentElement;
          }
          const parent = (actionBtn as HTMLElement).parentElement;
          if (parent?.parentElement) {
            parent.parentElement.insertBefore(button, parent);
            return;
          }
        }

        // Fallback: compose box
        const composeBox =
          inputElement.closest('footer') ||
          inputElement.closest('form') ||
          inputElement.closest('[data-testid*="compose"]')
            ?.parentElement;
        if (composeBox) {
          const row =
            composeBox.querySelector('div') || composeBox;
          const last = row.lastElementChild;
          if (last && last !== row.firstElementChild) {
            row.insertBefore(button, last);
            return;
          }
        }

        // Last resort
        const inputRow =
          inputElement.parentElement?.parentElement;
        if (inputRow) {
          inputRow.appendChild(button);
        } else {
          button.style.position = 'fixed';
          button.style.right = '80px';
          button.style.bottom = '20px';
          document.body.appendChild(button);
        }
      }

      // ── Input Helpers ───────────────────────────────────────────────
      async setInputText(inputElement: HTMLElement, text: string) {
        if (
          (inputElement as HTMLElement).contentEditable === 'true'
        ) {
          // Capture original content to verify changes actually took effect
          const originalContent = (
            inputElement.textContent || ''
          ).trim();
          inputElement.focus();

          // ── Discord / Slate.js Strategy ──────────────────────────────
          if (this.platform === 'discord') {
            // Attempt 1: InputEvent-based insertion (Slate's primary handler)
            try {
              document.execCommand('selectAll', false, undefined);
              await new Promise((r) => setTimeout(r, 10));

              inputElement.dispatchEvent(
                new InputEvent('beforeinput', {
                  bubbles: true,
                  cancelable: true,
                  inputType: 'deleteContentBackward',
                }),
              );

              inputElement.dispatchEvent(
                new InputEvent('beforeinput', {
                  bubbles: true,
                  cancelable: true,
                  inputType: 'insertText',
                  data: text,
                }),
              );

              inputElement.dispatchEvent(
                new InputEvent('input', {
                  bubbles: true,
                  cancelable: false,
                  inputType: 'insertText',
                  data: text,
                }),
              );

              await new Promise((r) => setTimeout(r, 50));
              const afterSlate = (
                inputElement.textContent || ''
              ).trim();
              if (afterSlate.includes(text.trim())) {
                this._moveCursorToEnd(inputElement);
                return;
              }
            } catch {
              /* Slate InputEvent strategy failed, continue */
            }

            // Attempt 2: Synthetic paste (Slate also has a paste handler)
            try {
              inputElement.focus();
              document.execCommand('selectAll', false, undefined);
              await new Promise((r) => setTimeout(r, 10));

              const dt = new DataTransfer();
              dt.setData('text/plain', text);
              inputElement.dispatchEvent(
                new ClipboardEvent('paste', {
                  bubbles: true,
                  cancelable: true,
                  clipboardData: dt,
                }),
              );

              await new Promise((r) => setTimeout(r, 50));
              const afterPaste = (
                inputElement.textContent || ''
              ).trim();
              if (afterPaste.includes(text.trim())) {
                this._moveCursorToEnd(inputElement);
                return;
              }
            } catch {
              /* Slate paste strategy failed, continue */
            }

            // Attempt 3: Use execCommand insertText
            try {
              inputElement.focus();
              document.execCommand('selectAll', false, undefined);
              document.execCommand('delete', false, undefined);
              document.execCommand('insertText', false, text);

              await new Promise((r) => setTimeout(r, 30));
              const afterExec = (
                inputElement.textContent || ''
              ).trim();
              if (afterExec.includes(text.trim())) {
                this._moveCursorToEnd(inputElement);
                return;
              }
            } catch {
              /* execCommand strategy failed, continue */
            }

            // Attempt 4: Direct Slate node replacement + React-compatible events
            try {
              inputElement.focus();

              const slateLeaf = inputElement.querySelector(
                '[data-slate-leaf]',
              );
              const slateString = inputElement.querySelector(
                '[data-slate-string]',
              );

              if (slateString) {
                slateString.textContent = text;
              } else if (slateLeaf) {
                const textNode =
                  slateLeaf.querySelector(
                    '[data-slate-string]',
                  ) || slateLeaf;
                textNode.textContent = text;
              } else {
                inputElement.textContent = text;
              }

              inputElement.dispatchEvent(
                new Event('input', { bubbles: true }),
              );
              inputElement.dispatchEvent(
                new Event('change', { bubbles: true }),
              );
              inputElement.dispatchEvent(
                new InputEvent('beforeinput', {
                  bubbles: true,
                  cancelable: true,
                  inputType: 'insertText',
                  data: text,
                }),
              );
              inputElement.dispatchEvent(
                new InputEvent('input', {
                  bubbles: true,
                  cancelable: false,
                  inputType: 'insertText',
                  data: text,
                }),
              );

              await new Promise((r) => setTimeout(r, 50));
              this._moveCursorToEnd(inputElement);
              return;
            } catch {
              /* Direct Slate node replacement failed, continue to generic strategies */
            }
          }

          // Strategy 1: execCommand (works for WhatsApp and many editors)
          try {
            document.execCommand('selectAll', false, undefined);
            document.execCommand('delete', false, undefined);
            document.execCommand('insertText', false, text);

            await new Promise((r) => setTimeout(r, 30));

            const after1 = (
              inputElement.textContent || ''
            ).trim();
            if (
              after1 !== originalContent &&
              after1.includes(text.trim())
            ) {
              this._moveCursorToEnd(inputElement);
              return;
            }
          } catch {
            /* execCommand not supported, continue */
          }

          // Strategy 2: Synthetic paste via clipboard + DataTransfer
          try {
            inputElement.focus();
            inputElement.innerHTML = '';

            await navigator.clipboard.writeText(text);
            inputElement.focus();

            const dt = new DataTransfer();
            dt.setData('text/plain', text);
            inputElement.dispatchEvent(
              new ClipboardEvent('paste', {
                bubbles: true,
                cancelable: true,
                clipboardData: dt,
              }),
            );

            await new Promise((r) => setTimeout(r, 50));

            const after2 = (
              inputElement.textContent || ''
            ).trim();
            if (after2.includes(text.trim())) {
              this._moveCursorToEnd(inputElement);
              return;
            }
          } catch {
            /* clipboard API not available, continue */
          }

          // Strategy 3: Direct DOM manipulation + event dispatching (last resort)
          inputElement.focus();
          inputElement.innerHTML = '';
          inputElement.appendChild(document.createTextNode(text));

          inputElement.dispatchEvent(
            new Event('input', { bubbles: true }),
          );
          inputElement.dispatchEvent(
            new Event('change', { bubbles: true }),
          );
          try {
            inputElement.dispatchEvent(
              new InputEvent('beforeinput', {
                bubbles: true,
                cancelable: true,
                inputType: 'insertText',
                data: text,
              }),
            );
            inputElement.dispatchEvent(
              new InputEvent('input', {
                bubbles: true,
                cancelable: true,
                inputType: 'insertText',
                data: text,
              }),
            );
          } catch {
            /* InputEvent not supported */
          }

          this._moveCursorToEnd(inputElement);
        } else {
          (inputElement as HTMLInputElement).value = text;
          inputElement.dispatchEvent(
            new Event('input', { bubbles: true }),
          );
          inputElement.focus();
        }
      }

      _moveCursorToEnd(element: HTMLElement) {
        setTimeout(() => {
          element.focus();
          const range = document.createRange();
          const sel = window.getSelection();
          if (element.childNodes.length > 0) {
            range.selectNodeContents(element);
            range.collapse(false);
            sel?.removeAllRanges();
            sel?.addRange(range);
          }
        }, 10);
      }

      // ── Translation ─────────────────────────────────────────────────
      async translateText(text: string): Promise<TranslationResult> {
        const trimmed = text.trim();
        let actualText = trimmed;
        let emotion = this.settings.emotion || 'general';
        let gender = this.settings.gender || 'neutral';

        // Parse inline format: text [emotion][gender], text [emotion],
        // (text)[emotion][gender], (text)[emotion]
        const patterns: {
          re: RegExp;
          groups: number[];
        }[] = [
          {
            re: /^\((.+?)\)\s*\[(\w+)\]\s*\[(\w+)\]\s*$/,
            groups: [1, 2, 3],
          },
          { re: /^\((.+?)\)\s*\[(\w+)\]\s*$/, groups: [1, 2] },
          {
            re: /^(.+)\s+\[(\w+)\]\s*\[(\w+)\]\s*$/,
            groups: [1, 2, 3],
          },
          { re: /^(.+)\s+\[(\w+)\]\s*$/, groups: [1, 2] },
        ];

        for (const { re, groups } of patterns) {
          const match = trimmed.match(re);
          if (match) {
            actualText = match[groups[0]].trim();
            emotion = match[groups[1]];
            if (groups[2]) gender = match[groups[2]];
            break;
          }
        }

        // Check cache
        const cacheKey = `${actualText}|${this.settings.fromLang}|${this.settings.toLang}|${emotion}|${gender}`;
        if (this.translationCache.has(cacheKey)) {
          return this.translationCache.get(cacheKey)!;
        }

        return new Promise((resolve, reject) => {
          browser.runtime
            .sendMessage({
              action: 'translate',
              text: actualText,
              fromLang: this.settings.fromLang,
              toLang: this.settings.toLang,
              emotion,
              gender,
            })
            .then(
              (response: unknown) => {
                // Normalize the two possible response shapes
                const resp = response as Record<string, unknown> | null;
                const data =
                  (resp?.translation as Record<string, unknown>) || resp;
                if (data?.translatedText) {
                  const translation: TranslationResult = {
                    translatedText: data.translatedText as string,
                    detectedLanguage:
                      (data.detectedLanguage as string) || '',
                    confidence:
                      (data.confidence as number) || 1.0,
                  };

                  this.translationCache.set(cacheKey, translation);
                  // Evict oldest entry if cache exceeds limit
                  if (this.translationCache.size > 100) {
                    const firstKey = this.translationCache
                      .keys()
                      .next().value;
                    if (firstKey !== undefined) {
                      this.translationCache.delete(firstKey);
                    }
                  }

                  resolve(translation);
                } else {
                  reject(
                    new Error(
                      (data?.error as string) || 'Translation failed',
                    ),
                  );
                }
              },
              (error: unknown) => {
                reject(error instanceof Error ? error : new Error(String(error)));
              },
            );
        });
      }

      // ── Floating Widget ─────────────────────────────────────────────
      createFloatingWidget() {
        if (document.querySelector('.translator-widget')) return;

        const widget = document.createElement('div');
        widget.className = 'translator-widget';
        widget.innerHTML = `
          <div class="widget-content">
            <div class="widget-icon">&#x1F310;</div>
            <div class="widget-status">Inactive</div>
            <div class="widget-langs"></div>
          </div>
        `;

        // Drag-to-move
        let isDragging = false;
        let wasDragged = false;
        let startX: number,
          startY: number,
          origLeft: number,
          origTop: number;

        widget.addEventListener('mousedown', (e: MouseEvent) => {
          isDragging = true;
          wasDragged = false;
          startX = e.clientX;
          startY = e.clientY;
          const rect = widget.getBoundingClientRect();
          origLeft = rect.left;
          origTop = rect.top;
          widget.style.transition = 'none';
          widget.style.cursor = 'grabbing';
          e.preventDefault();
        });

        document.addEventListener('mousemove', (e: MouseEvent) => {
          if (!isDragging) return;
          const dx = e.clientX - startX;
          const dy = e.clientY - startY;
          if (Math.abs(dx) > 3 || Math.abs(dy) > 3)
            wasDragged = true;

          const newLeft = Math.max(
            0,
            Math.min(
              origLeft + dx,
              window.innerWidth - widget.offsetWidth,
            ),
          );
          const newTop = Math.max(
            0,
            Math.min(
              origTop + dy,
              window.innerHeight - widget.offsetHeight,
            ),
          );

          widget.style.left = newLeft + 'px';
          widget.style.top = newTop + 'px';
          widget.style.right = 'auto';
          widget.style.bottom = 'auto';
        });

        document.addEventListener('mouseup', () => {
          if (!isDragging) return;
          isDragging = false;
          widget.style.transition = 'all 0.25s ease';
          widget.style.cursor = 'grab';
        });

        widget.addEventListener('click', () => {
          if (!wasDragged) {
            browser.runtime.sendMessage({
              action: 'toggle-translation',
            });
          }
        });

        document.body.appendChild(widget);
        this.updateFloatingWidget(this.isEnabled);
      }

      updateFloatingWidget(isActive: boolean) {
        const widget = document.querySelector('.translator-widget');
        if (!widget) return;

        const status = widget.querySelector('.widget-status');
        const langs = widget.querySelector('.widget-langs');

        if (isActive) {
          widget.classList.add('active');
          if (status) status.textContent = 'Active';
          if (langs)
            langs.textContent = `${this.getLangName(this.settings.fromLang || 'auto')} → ${this.getLangName(this.settings.toLang || 'es')}`;
        } else {
          widget.classList.remove('active');
          if (status) status.textContent = 'Inactive';
          if (langs) langs.textContent = '';
        }
      }

      // ── Translation Popup ───────────────────────────────────────────
      showTranslationPopup(
        original: string,
        translation: string,
        fromLang: string,
        toLang: string,
        clickCoords?: { x: number; y: number },
      ) {
        const existing = document.querySelector('.translation-popup');
        if (existing) existing.remove();

        const popup = document.createElement('div');
        popup.className = 'translation-popup';
        popup.innerHTML = `
          <div class="popup-content">
            <div class="popup-header">
              <span class="popup-title">Translation</span>
              <button class="popup-close">&times;</button>
            </div>
            <div class="popup-body">
              <div class="translation-row">
                <div class="lang-label">${this.getLangName(fromLang)}</div>
                <div class="text-content original">${original}</div>
              </div>
              <div class="translation-arrow">&darr;</div>
              <div class="translation-row">
                <div class="lang-label">${this.getLangName(toLang)}</div>
                <div class="text-content translated">${translation}</div>
              </div>
            </div>
            <div class="popup-actions">
              <button class="copy-btn">Copy</button>
              <button class="insert-btn">Insert</button>
            </div>
          </div>
        `;

        // Position near selection, clamped to viewport
        this.positionPopup(popup, clickCoords);

        // Make popup draggable by its header
        this.makePopupDraggable(popup);

        popup
          .querySelector('.popup-close')
          ?.addEventListener('click', () => popup.remove());

        popup
          .querySelector('.copy-btn')
          ?.addEventListener('click', () => {
            navigator.clipboard.writeText(translation);
            this.showToast('Copied to clipboard', 'success');
            popup.remove();
          });

        popup
          .querySelector('.insert-btn')
          ?.addEventListener('click', () => {
            const input = document.querySelector(
              this.selectors.messageInput,
            ) as HTMLElement | null;
            if (input) {
              this.setInputText(input, translation);
              this.showToast('Translation inserted', 'success');
            }
            popup.remove();
          });

        document.body.appendChild(popup);
        setTimeout(() => {
          if (popup.parentNode) popup.remove();
        }, 30000);
      }

      positionPopup(
        popup: HTMLElement,
        clickCoords?: { x: number; y: number },
      ) {
        const pw = 340,
          ph = 300;

        if (clickCoords) {
          let left = clickCoords.x;
          let top = clickCoords.y + 15;

          if (left + pw > window.innerWidth)
            left = window.innerWidth - pw - 16;
          if (left < 16) left = 16;
          if (top + ph > window.innerHeight)
            top = clickCoords.y - ph - 10;
          if (top < 16) top = 16;

          popup.style.left = `${left}px`;
          popup.style.top = `${top}px`;
          return;
        }

        // Fallback: position near text selection
        try {
          const selection = window.getSelection();
          if (selection && selection.rangeCount > 0) {
            const rect = selection
              .getRangeAt(0)
              .getBoundingClientRect();
            let left = rect.left;
            let top = rect.bottom + 10;

            if (left + pw > window.innerWidth)
              left = window.innerWidth - pw - 16;
            if (left < 16) left = 16;
            if (top + ph > window.innerHeight)
              top = rect.top - ph - 10;
            if (top < 16) top = 16;

            popup.style.left = `${left}px`;
            popup.style.top = `${top}px`;
            return;
          }
        } catch {
          /* ignore */
        }

        popup.style.left = '50%';
        popup.style.top = '50%';
        popup.style.transform = 'translate(-50%, -50%)';
      }

      makePopupDraggable(popup: HTMLElement) {
        const header = popup.querySelector(
          '.popup-header',
        ) as HTMLElement | null;
        if (!header) return;

        let isDragging = false;
        let startX: number,
          startY: number,
          origLeft: number,
          origTop: number;

        header.addEventListener('mousedown', (e: MouseEvent) => {
          if ((e.target as HTMLElement).closest('.popup-close'))
            return;

          isDragging = true;
          startX = e.clientX;
          startY = e.clientY;

          const rect = popup.getBoundingClientRect();
          origLeft = rect.left;
          origTop = rect.top;

          popup.style.transform = 'none';
          popup.style.animation = 'none';
          header.style.cursor = 'grabbing';
          e.preventDefault();
        });

        const onMouseMove = (e: MouseEvent) => {
          if (!isDragging) return;
          const dx = e.clientX - startX;
          const dy = e.clientY - startY;

          const newLeft = Math.max(
            0,
            Math.min(
              origLeft + dx,
              window.innerWidth - popup.offsetWidth,
            ),
          );
          const newTop = Math.max(
            0,
            Math.min(
              origTop + dy,
              window.innerHeight - popup.offsetHeight,
            ),
          );

          popup.style.left = newLeft + 'px';
          popup.style.top = newTop + 'px';
          popup.style.right = 'auto';
          popup.style.bottom = 'auto';
        };

        const onMouseUp = () => {
          if (!isDragging) return;
          isDragging = false;
          header.style.cursor = 'move';
        };

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);

        // Clean up listeners when popup is removed
        const observer = new MutationObserver(() => {
          if (!document.body.contains(popup)) {
            document.removeEventListener(
              'mousemove',
              onMouseMove,
            );
            document.removeEventListener('mouseup', onMouseUp);
            observer.disconnect();
          }
        });
        observer.observe(document.body, {
          childList: true,
          subtree: true,
        });
      }

      // ── Toast ───────────────────────────────────────────────────────
      showToast(message: string, type: string = 'info') {
        const existing = document.querySelector('.translator-toast');
        if (existing) existing.remove();

        const toast = document.createElement('div');
        toast.className = `translator-toast ${type}`;
        toast.textContent = message;
        document.body.appendChild(toast);

        requestAnimationFrame(() => toast.classList.add('show'));

        setTimeout(() => {
          toast.classList.remove('show');
          setTimeout(() => toast.remove(), 300);
        }, 3000);
      }

      // ── Utilities ───────────────────────────────────────────────────
      getLangName(code: string): string {
        const langs: Record<string, string> = {
          auto: 'Auto',
          en: 'English',
          es: 'Spanish',
          fr: 'French',
          de: 'German',
          it: 'Italian',
          pt: 'Portuguese',
          ru: 'Russian',
          ja: 'Japanese',
          ko: 'Korean',
          zh: 'Chinese',
          zt: 'Chinese (Trad)',
          ar: 'Arabic',
          hi: 'Hindi',
          tr: 'Turkish',
          pl: 'Polish',
          nl: 'Dutch',
          mr: 'Marathi',
          bn: 'Bengali',
          ur: 'Urdu',
          th: 'Thai',
          vi: 'Vietnamese',
          id: 'Indonesian',
          ms: 'Malay',
          tl: 'Filipino',
          sw: 'Swahili',
          sv: 'Swedish',
          da: 'Danish',
          no: 'Norwegian',
          fi: 'Finnish',
          el: 'Greek',
          cs: 'Czech',
          ro: 'Romanian',
          hu: 'Hungarian',
          sk: 'Slovak',
          bg: 'Bulgarian',
          uk: 'Ukrainian',
          hr: 'Croatian',
          sr: 'Serbian',
          sl: 'Slovenian',
          lt: 'Lithuanian',
          lv: 'Latvian',
          et: 'Estonian',
          he: 'Hebrew',
          fa: 'Persian',
          ta: 'Tamil',
          te: 'Telugu',
          kn: 'Kannada',
          ml: 'Malayalam',
          gu: 'Gujarati',
          pa: 'Punjabi',
          ne: 'Nepali',
          si: 'Sinhala',
          my: 'Myanmar',
          km: 'Khmer',
          lo: 'Lao',
          ka: 'Georgian',
          am: 'Amharic',
          zu: 'Zulu',
          af: 'Afrikaans',
        };
        return langs[code] || code.toUpperCase();
      }
    }

    // Initialize
    new UniversalTranslator();
  },
});
