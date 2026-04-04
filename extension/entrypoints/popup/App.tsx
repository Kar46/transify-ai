import { useState, useEffect, useCallback, type CSSProperties } from "react";

// ── Language options (from LANGUAGE_NAMES in background-minimal.js) ──
const LANGUAGES: { value: string; label: string; group: string }[] = [
  { value: "auto", label: "Auto-detect", group: "" },
  // Major Languages
  { value: "en", label: "English", group: "Major Languages" },
  { value: "es", label: "Spanish", group: "Major Languages" },
  { value: "fr", label: "French", group: "Major Languages" },
  { value: "de", label: "German", group: "Major Languages" },
  { value: "it", label: "Italian", group: "Major Languages" },
  { value: "pt", label: "Portuguese", group: "Major Languages" },
  { value: "ru", label: "Russian", group: "Major Languages" },
  { value: "ja", label: "Japanese", group: "Major Languages" },
  { value: "ko", label: "Korean", group: "Major Languages" },
  { value: "zh", label: "Chinese (Simplified)", group: "Major Languages" },
  { value: "zt", label: "Chinese (Traditional)", group: "Major Languages" },
  { value: "ar", label: "Arabic", group: "Major Languages" },
  { value: "tr", label: "Turkish", group: "Major Languages" },
  { value: "nl", label: "Dutch", group: "Major Languages" },
  { value: "pl", label: "Polish", group: "Major Languages" },
  // South Asian
  { value: "hi", label: "Hindi", group: "South Asian" },
  { value: "bn", label: "Bengali", group: "South Asian" },
  { value: "mr", label: "Marathi", group: "South Asian" },
  { value: "ur", label: "Urdu", group: "South Asian" },
  { value: "ta", label: "Tamil", group: "South Asian" },
  { value: "te", label: "Telugu", group: "South Asian" },
  { value: "kn", label: "Kannada", group: "South Asian" },
  { value: "ml", label: "Malayalam", group: "South Asian" },
  { value: "gu", label: "Gujarati", group: "South Asian" },
  { value: "pa", label: "Punjabi", group: "South Asian" },
  { value: "ne", label: "Nepali", group: "South Asian" },
  { value: "si", label: "Sinhala", group: "South Asian" },
  // East & Southeast Asian
  { value: "th", label: "Thai", group: "East & Southeast Asian" },
  { value: "vi", label: "Vietnamese", group: "East & Southeast Asian" },
  { value: "id", label: "Indonesian", group: "East & Southeast Asian" },
  { value: "ms", label: "Malay", group: "East & Southeast Asian" },
  { value: "tl", label: "Filipino", group: "East & Southeast Asian" },
  { value: "my", label: "Myanmar (Burmese)", group: "East & Southeast Asian" },
  { value: "km", label: "Khmer", group: "East & Southeast Asian" },
  { value: "lo", label: "Lao", group: "East & Southeast Asian" },
  // European
  { value: "sv", label: "Swedish", group: "European" },
  { value: "da", label: "Danish", group: "European" },
  { value: "no", label: "Norwegian", group: "European" },
  { value: "fi", label: "Finnish", group: "European" },
  { value: "el", label: "Greek", group: "European" },
  { value: "cs", label: "Czech", group: "European" },
  { value: "ro", label: "Romanian", group: "European" },
  { value: "hu", label: "Hungarian", group: "European" },
  { value: "sk", label: "Slovak", group: "European" },
  { value: "bg", label: "Bulgarian", group: "European" },
  { value: "uk", label: "Ukrainian", group: "European" },
  { value: "hr", label: "Croatian", group: "European" },
  { value: "sr", label: "Serbian", group: "European" },
  { value: "sl", label: "Slovenian", group: "European" },
  { value: "lt", label: "Lithuanian", group: "European" },
  { value: "lv", label: "Latvian", group: "European" },
  { value: "et", label: "Estonian", group: "European" },
  { value: "ka", label: "Georgian", group: "European" },
  // Middle Eastern
  { value: "he", label: "Hebrew", group: "Middle Eastern" },
  { value: "fa", label: "Persian (Farsi)", group: "Middle Eastern" },
  // African
  { value: "sw", label: "Swahili", group: "African" },
  { value: "am", label: "Amharic", group: "African" },
  { value: "zu", label: "Zulu", group: "African" },
  { value: "af", label: "Afrikaans", group: "African" },
];

const EMOTIONS = [
  { value: "general", label: "General" },
  { value: "happy", label: "Happy" },
  { value: "angry", label: "Angry" },
  { value: "sarcastic", label: "Sarcastic" },
  { value: "respectful", label: "Respectful" },
  { value: "sad", label: "Sad" },
  { value: "formal", label: "Formal" },
  { value: "casual", label: "Casual" },
  { value: "romantic", label: "Romantic" },
  { value: "humorous", label: "Humorous" },
  { value: "disrespectful", label: "Disrespectful" },
];

const GENDERS = [
  { value: "neutral", label: "Neutral" },
  { value: "masculine", label: "Masculine" },
  { value: "feminine", label: "Feminine" },
];

const SUPPORTED_SITES = [
  "web.whatsapp.com",
  "web.telegram.org",
  "discord.com",
  "app.slack.com",
  "slack.com",
  "teams.microsoft.com",
  "teams.cloud.microsoft",
  "messenger.com",
  "www.messenger.com",
  "www.instagram.com",
];

interface Settings {
  enabled: boolean;
  autoIncoming: boolean;
  autoOutgoing: boolean;
  fromLang: string;
  toLang: string;
  emotion: string;
  gender: string;
}

const DEFAULT_SETTINGS: Settings = {
  enabled: false,
  autoIncoming: true,
  autoOutgoing: false,
  fromLang: "auto",
  toLang: "en",
  emotion: "general",
  gender: "neutral",
};

function isSupportedSite(url: string | undefined): boolean {
  if (!url) return false;
  return SUPPORTED_SITES.some((s) => url.includes(s));
}

// ── Build `<select>` options grouped by optgroup ──
function LanguageSelect({
  id,
  value,
  onChange,
  disabled,
  includeAuto,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
  includeAuto: boolean;
}) {
  const grouped: Record<string, { value: string; label: string }[]> = {};
  for (const lang of LANGUAGES) {
    if (!includeAuto && lang.value === "auto") continue;
    const g = lang.group || "__top__";
    if (!grouped[g]) grouped[g] = [];
    grouped[g].push(lang);
  }

  return (
    <select
      id={id}
      style={styles.select}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
    >
      {grouped["__top__"] &&
        grouped["__top__"].map((l) => (
          <option key={l.value} value={l.value}>
            {l.label}
          </option>
        ))}
      {Object.entries(grouped)
        .filter(([k]) => k !== "__top__")
        .map(([group, langs]) => (
          <optgroup key={group} label={group}>
            {langs.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </optgroup>
        ))}
    </select>
  );
}

export default function App() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [statusActive, setStatusActive] = useState(false);
  const [statusText, setStatusText] = useState("Checking status...");

  // Load settings on mount
  useEffect(() => {
    browser.storage.sync
      .get(DEFAULT_SETTINGS as unknown as Record<string, unknown>)
      .then((stored) => {
        setSettings(stored as unknown as Settings);
      })
      .catch(() => {});

    // Check platform status
    browser.tabs
      .query({ active: true, currentWindow: true })
      .then(([tab]) => {
        if (tab && isSupportedSite(tab.url)) {
          browser.storage.sync.get({ enabled: false }).then((s) => {
            const enabled = (s as { enabled: boolean }).enabled;
            setStatusActive(enabled);
            setStatusText(
              enabled
                ? "Supported platform detected"
                : "Supported platform detected",
            );
          });
        } else {
          setStatusActive(false);
          setStatusText("Navigate to a supported platform");
        }
      })
      .catch(() => {
        setStatusActive(false);
        setStatusText("Unable to check status");
      });
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);

      // Save to storage
      browser.storage.sync.set(next).catch(() => {});

      // Notify content script
      browser.tabs
        .query({ active: true, currentWindow: true })
        .then(([tab]) => {
          if (tab?.id && isSupportedSite(tab.url)) {
            browser.tabs
              .sendMessage(tab.id, {
                action: "updateSettings",
                settings: next,
              })
              .catch(() => {});
          }
        })
        .catch(() => {});

      // Update status
      if ("enabled" in patch) {
        browser.tabs
          .query({ active: true, currentWindow: true })
          .then(([tab]) => {
            if (tab && isSupportedSite(tab.url)) {
              setStatusActive(next.enabled);
              setStatusText("Supported platform detected");
            }
          })
          .catch(() => {});
      }
    },
    [settings],
  );

  const enabled = settings.enabled;

  return (
    <div style={styles.body}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerGlow} />
        <div style={styles.brand}>
          <div style={styles.brandIcon}>🌐</div>
          <div>
            <h1 style={styles.brandH1}>Transify</h1>
            <p style={styles.brandP}>Real-time chat translation</p>
          </div>
        </div>
        <div style={styles.platforms}>
          {[
            "WhatsApp",
            "Telegram",
            "Discord",
            "Slack",
            "Teams",
            "Messenger",
            "Instagram",
          ].map((p) => (
            <div key={p} style={styles.platform}>
              {p}
            </div>
          ))}
        </div>
      </div>

      <div style={styles.divider} />

      <div style={styles.content}>
        {/* Status */}
        <div
          style={{
            ...styles.status,
            ...(statusActive ? styles.statusActive : styles.statusInactive),
          }}
        >
          <div
            style={{
              ...styles.statusDot,
              ...(statusActive
                ? styles.statusDotActive
                : styles.statusDotInactive),
            }}
          />
          <div
            style={{
              ...styles.statusTextStyle,
              color: statusActive ? "#22c55e" : "#ef4444",
            }}
          >
            {statusText}
          </div>
        </div>

        {/* Controls card */}
        <div style={styles.card}>
          <div style={styles.sectionTitle}>
            <span style={styles.sectionBar} />
            Controls
          </div>
          <div style={styles.toggleRow}>
            <span style={styles.toggleLabel}>Enable Translation</span>
            <label style={styles.toggle}>
              <input
                type="checkbox"
                id="enableTranslation"
                checked={enabled}
                onChange={(e) => updateSettings({ enabled: e.target.checked })}
                style={styles.checkboxHidden}
              />
              <span
                style={{
                  ...styles.slider,
                  ...(enabled ? styles.sliderChecked : {}),
                }}
              >
                <span
                  style={{
                    ...styles.sliderKnob,
                    ...(enabled ? styles.sliderKnobChecked : {}),
                  }}
                />
              </span>
            </label>
          </div>
          <div
            style={{
              ...styles.toggleRow,
              borderTop: "1px solid rgba(255,255,255,0.06)",
            }}
          >
            <span style={styles.toggleLabel}>Auto-translate incoming</span>
            <label style={styles.toggle}>
              <input
                type="checkbox"
                id="autoIncoming"
                checked={settings.autoIncoming}
                onChange={(e) =>
                  updateSettings({ autoIncoming: e.target.checked })
                }
                disabled={!enabled}
                style={styles.checkboxHidden}
              />
              <span
                style={{
                  ...styles.slider,
                  ...(settings.autoIncoming && enabled
                    ? styles.sliderChecked
                    : {}),
                  ...(!enabled ? { opacity: 0.35, cursor: "not-allowed" } : {}),
                }}
              >
                <span
                  style={{
                    ...styles.sliderKnob,
                    ...(settings.autoIncoming && enabled
                      ? styles.sliderKnobChecked
                      : {}),
                  }}
                />
              </span>
            </label>
          </div>
          <div
            style={{
              ...styles.toggleRow,
              borderTop: "1px solid rgba(255,255,255,0.06)",
            }}
          >
            <span style={styles.toggleLabel}>Auto-translate outgoing</span>
            <label style={styles.toggle}>
              <input
                type="checkbox"
                id="autoOutgoing"
                checked={settings.autoOutgoing}
                onChange={(e) =>
                  updateSettings({ autoOutgoing: e.target.checked })
                }
                disabled={!enabled}
                style={styles.checkboxHidden}
              />
              <span
                style={{
                  ...styles.slider,
                  ...(settings.autoOutgoing && enabled
                    ? styles.sliderChecked
                    : {}),
                  ...(!enabled ? { opacity: 0.35, cursor: "not-allowed" } : {}),
                }}
              >
                <span
                  style={{
                    ...styles.sliderKnob,
                    ...(settings.autoOutgoing && enabled
                      ? styles.sliderKnobChecked
                      : {}),
                  }}
                />
              </span>
            </label>
          </div>
        </div>

        {/* Language card */}
        <div style={{ ...styles.card, opacity: enabled ? 1 : 0.5 }}>
          <div style={styles.sectionTitle}>
            <span style={styles.sectionBar} />
            Language
          </div>
          <div style={styles.selectRow}>
            <span style={styles.selectLabel}>From</span>
            <LanguageSelect
              id="fromLang"
              value={settings.fromLang}
              onChange={(v) => updateSettings({ fromLang: v })}
              disabled={!enabled}
              includeAuto={true}
            />
          </div>
          <div
            style={{
              ...styles.selectRow,
              borderTop: "1px solid rgba(255,255,255,0.06)",
            }}
          >
            <span style={styles.selectLabel}>To</span>
            <LanguageSelect
              id="toLang"
              value={settings.toLang}
              onChange={(v) => updateSettings({ toLang: v })}
              disabled={!enabled}
              includeAuto={false}
            />
          </div>
        </div>

        {/* Tone & Context card */}
        <div style={{ ...styles.card, opacity: enabled ? 1 : 0.5 }}>
          <div style={styles.sectionTitle}>
            <span style={styles.sectionBar} />
            Tone & Context
          </div>
          <div style={styles.selectRow}>
            <span style={styles.selectLabel}>Emotion</span>
            <select
              id="emotion"
              style={styles.select}
              value={settings.emotion}
              onChange={(e) => updateSettings({ emotion: e.target.value })}
              disabled={!enabled}
            >
              {EMOTIONS.map((em) => (
                <option key={em.value} value={em.value}>
                  {em.label}
                </option>
              ))}
            </select>
          </div>
          <div
            style={{
              ...styles.selectRow,
              borderTop: "1px solid rgba(255,255,255,0.06)",
            }}
          >
            <span style={styles.selectLabel}>Gender</span>
            <select
              id="gender"
              style={styles.select}
              value={settings.gender}
              onChange={(e) => updateSettings({ gender: e.target.value })}
              disabled={!enabled}
            >
              {GENDERS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Shortcuts */}
        <div style={styles.shortcuts}>
          <div style={styles.shortcut}>
            <kbd style={styles.kbd}>Ctrl</kbd>+
            <kbd style={styles.kbd}>Shift</kbd>+<kbd style={styles.kbd}>T</kbd>{" "}
            Toggle
          </div>
          <div style={styles.shortcut}>
            <kbd style={styles.kbd}>Ctrl</kbd>+
            <kbd style={styles.kbd}>Shift</kbd>+<kbd style={styles.kbd}>L</kbd>{" "}
            Switch Langs
          </div>
        </div>
      </div>

      {/* Footer */}
      <div style={styles.footer}>
        <p style={styles.footerP}>
          Developed by{" "}
          <strong style={styles.footerStrong}>
            Karam Sayed, Faizan Shaikh and Lokesh Pawar
          </strong>
        </p>
      </div>
    </div>
  );
}

// ── Inline styles (matching popup.html exactly) ──────────────────────
const styles: Record<string, CSSProperties> = {
  body: {
    width: 360,
    fontFamily:
      "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
    background: "#0c0e14",
    color: "#e8eaed",
    WebkitFontSmoothing: "antialiased",
    overflowX: "hidden",
  },
  header: {
    position: "relative",
    padding: "20px 20px 16px",
    overflow: "hidden",
  },
  headerGlow: {
    position: "absolute",
    top: "-60%",
    left: "-20%",
    width: "140%",
    height: "200%",
    background:
      "radial-gradient(ellipse at 50% 0%, rgba(99,102,241,0.15) 0%, transparent 60%)",
    pointerEvents: "none",
  },
  brand: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    position: "relative",
  },
  brandIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    background: "linear-gradient(135deg, #6366f1, #a855f7)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 18,
    flexShrink: 0,
    boxShadow: "0 0 20px rgba(99,102,241,0.3)",
  },
  brandH1: {
    fontSize: 16,
    fontWeight: 700,
    color: "#e8eaed",
    letterSpacing: "-0.3px",
    lineHeight: 1.2,
    margin: 0,
  },
  brandP: {
    fontSize: 11,
    color: "#5f6577",
    fontWeight: 400,
    marginTop: 1,
    margin: 0,
  },
  platforms: {
    display: "flex",
    gap: 4,
    marginTop: 14,
    flexWrap: "wrap",
    position: "relative",
  },
  platform: {
    padding: "3px 8px",
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.06)",
    borderRadius: 100,
    fontSize: 10,
    color: "#5f6577",
    fontWeight: 500,
    letterSpacing: "0.2px",
  },
  divider: {
    height: 1,
    background: "rgba(255,255,255,0.06)",
    margin: "0 20px",
  },
  content: {
    padding: "14px 16px 16px",
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  status: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 14px",
    background: "#181b27",
    border: "1px solid rgba(255,255,255,0.06)",
    borderRadius: 10,
    transition: "0.2s cubic-bezier(0.4,0,0.2,1)",
  },
  statusActive: {
    background: "rgba(34,197,94,0.08)",
    borderColor: "rgba(34,197,94,0.2)",
  },
  statusInactive: {
    background: "rgba(239,68,68,0.08)",
    borderColor: "rgba(239,68,68,0.2)",
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: "50%",
    background: "#5f6577",
    flexShrink: 0,
  },
  statusDotActive: {
    background: "#22c55e",
    boxShadow: "0 0 8px rgba(34,197,94,0.4)",
  },
  statusDotInactive: {
    background: "#ef4444",
  },
  statusTextStyle: {
    fontSize: 12,
    fontWeight: 500,
    color: "#9aa0b0",
  },
  card: {
    background: "#181b27",
    border: "1px solid rgba(255,255,255,0.06)",
    borderRadius: 10,
    padding: "14px 16px",
    transition: "0.2s cubic-bezier(0.4,0,0.2,1)",
  },
  sectionTitle: {
    fontWeight: 600,
    fontSize: 10,
    color: "#5f6577",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 12,
    display: "flex",
    alignItems: "center",
    gap: 6,
  },
  sectionBar: {
    display: "inline-block",
    width: 3,
    height: 12,
    background: "#6366f1",
    borderRadius: 2,
  },
  toggleRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "6px 0",
  },
  toggleLabel: {
    fontWeight: 500,
    fontSize: 12.5,
    color: "#9aa0b0",
  },
  toggle: {
    position: "relative",
    display: "inline-block",
    width: 40,
    height: 22,
    flexShrink: 0,
    cursor: "pointer",
  },
  checkboxHidden: {
    opacity: 0,
    width: 0,
    height: 0,
    position: "absolute",
  },
  slider: {
    position: "absolute",
    cursor: "pointer",
    inset: 0,
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: 22,
    transition: "0.2s cubic-bezier(0.4,0,0.2,1)",
    display: "block",
  },
  sliderChecked: {
    background: "#6366f1",
    borderColor: "#6366f1",
    boxShadow: "0 0 12px rgba(99,102,241,0.3)",
  },
  sliderKnob: {
    position: "absolute",
    height: 16,
    width: 16,
    left: 2,
    bottom: 2,
    background: "#5f6577",
    borderRadius: "50%",
    transition: "0.2s cubic-bezier(0.4,0,0.2,1)",
    display: "block",
  },
  sliderKnobChecked: {
    transform: "translateX(18px)",
    background: "white",
  },
  selectRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "5px 0",
  },
  selectLabel: {
    fontSize: 12.5,
    fontWeight: 500,
    color: "#9aa0b0",
  },
  select: {
    padding: "6px 26px 6px 10px",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 6,
    fontSize: 11.5,
    fontFamily: "inherit",
    background: "#13161f",
    color: "#e8eaed",
    cursor: "pointer",
    width: 155,
    appearance: "none" as const,
    WebkitAppearance: "none" as const,
    backgroundImage:
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' fill='%235f6577' viewBox='0 0 16 16'%3E%3Cpath d='M4.646 6.646a.5.5 0 0 1 .708 0L8 9.293l2.646-2.647a.5.5 0 0 1 .708.708l-3 3a.5.5 0 0 1-.708 0l-3-3a.5.5 0 0 1 0-.708z'/%3E%3C/svg%3E\")",
    backgroundRepeat: "no-repeat",
    backgroundPosition: "right 8px center",
  },
  shortcuts: {
    display: "flex",
    justifyContent: "center",
    gap: 16,
    padding: "8px 0 2px",
  },
  shortcut: {
    display: "flex",
    alignItems: "center",
    gap: 5,
    fontSize: 10,
    color: "#5f6577",
  },
  kbd: {
    fontFamily: "inherit",
    fontSize: 9,
    fontWeight: 600,
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.06)",
    borderRadius: 3,
    padding: "1px 4px",
    color: "#9aa0b0",
  },
  footer: {
    padding: "12px 20px",
    textAlign: "center",
    borderTop: "1px solid rgba(255,255,255,0.06)",
  },
  footerP: {
    color: "#5f6577",
    fontSize: 10,
    fontWeight: 400,
    margin: 0,
  },
  footerStrong: {
    fontWeight: 600,
    color: "#9aa0b0",
  },
};
