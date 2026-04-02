// Transify – Background Service Worker (WXT)
// Ported from background-minimal.js — all logic preserved.
// The direct Groq fetch has been replaced with a POST to the Next.js API route.

export default defineBackground(() => {
  console.log('Background service worker starting...');

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

  // Initialize default settings
  browser.runtime.onInstalled.addListener(async () => {
    console.log('Extension installed/updated');
    // Only set defaults for keys that don't already exist
    const defaults: Record<string, unknown> = {
      enabled: true,
      autoIncoming: true,
      autoOutgoing: true,
      fromLang: 'auto',
      toLang: 'es',
      emotion: 'general',
      gender: 'neutral',
    };
    const existing = await browser.storage.sync.get(Object.keys(defaults));
    const toSet: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(defaults)) {
      if ((existing as Record<string, unknown>)[key] === undefined) {
        toSet[key] = value;
      }
    }
    if (Object.keys(toSet).length > 0) {
      await browser.storage.sync.set(toSet);
    }
  });

  // Handle messages from content scripts and popup
  interface TranslateMessage {
    action: string;
    text?: string;
    fromLang?: string;
    toLang?: string;
    emotion?: string;
    gender?: string;
  }

  browser.runtime.onMessage.addListener(
    (
      message: unknown,
      _sender: any,
    ) => {
      const request = message as TranslateMessage;
      console.log('Message received:', request.action);

      if (request.action === 'translate') {
        return translateText(
          request.text || '',
          request.fromLang || 'auto',
          request.toLang || 'es',
          request.emotion || 'general',
          request.gender || 'neutral',
        )
          .then((result) => {
            console.log('Translation successful:', result);
            return result;
          })
          .catch((error: Error) => {
            console.error('Translation failed:', error.message);
            console.error(
              'If this is a CORS/network error, ensure the Next.js API server is running and accessible.',
            );
            return {
              translatedText: '',
              detectedLanguage: request.fromLang,
              confidence: 0,
              error: error.message || 'Translation request failed',
            };
          });
      }

      if (request.action === 'getSettings') {
        return browser.storage.sync.get(null);
      }
      
      // Implicitly returns undefined for unhandled messages
    },
  );

  // Translation function — calls the Next.js API route instead of Groq directly
  async function translateText(
    text: string,
    fromLang: string,
    toLang: string,
    emotion: string,
    gender: string,
  ) {
    console.log(
      `Translating: "${text.substring(0, 50)}..." [${emotion}][${gender}] to ${toLang}`,
    );

    const response = await fetch(`${API_URL}/api/translate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        fromLang,
        toLang,
        emotion,
        gender,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMsg =
        (errorData as { error?: string }).error || `API error: ${response.status}`;
      throw new Error(errorMsg);
    }

    const data = await response.json();

    if (data.translatedText) {
      console.log('Translation result:', data.translatedText);
      return {
        translatedText: data.translatedText,
        detectedLanguage: data.detectedLanguage || (fromLang === 'auto' ? 'auto' : fromLang),
        confidence: data.confidence || 1.0,
      };
    } else {
      throw new Error('Unexpected response format from API');
    }
  }

  console.log('Background service worker ready');
});
