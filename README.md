# Transify — Real-Time LLM Chat Translator

Transify is a Chrome extension that translates messages in real-time across **7 messaging platforms** using LLM-powered translation (Groq + Llama 3.3 70B).

## Supported Platforms

| Platform | URL |
|---|---|
| WhatsApp Web | web.whatsapp.com |
| Telegram Web | web.telegram.org |
| Discord | discord.com |
| Slack | slack.com / app.slack.com |
| Microsoft Teams | teams.microsoft.com / teams.cloud.microsoft |
| Messenger | messenger.com / www.messenger.com |
| Instagram DMs | www.instagram.com |

## Features

- **Double-click** any message to translate it
- **Auto-translate** incoming and outgoing messages
- **Emotion/tone control** — happy, formal, sarcastic, romantic, and more
- **Grammatical gender** — masculine, feminine, neutral
- **Inline syntax** — type `hello [happy][feminine]` to override tone & gender per message
- **Floating widget** — drag anywhere, click to toggle
- **Translation popup** — copy or insert translated text
- **Keyboard shortcut** — `Ctrl+Shift+T` to toggle translation
- **100-entry LRU cache** — no repeated API calls
- **SPA navigation detection** — works across Discord/Slack/Teams channel switches

## Prerequisites

- **Node.js 18+**
- **Groq API key** — get one free at [console.groq.com](https://console.groq.com)
- **Vercel account** (for production deployment)

## Local Development

### 1. Next.js Backend

```bash
# Install dependencies
npm install

# Create .env.local with your Groq API key
cp .env.example .env.local
# Edit .env.local and add your GROQ_API_KEY

# Start the dev server
npm run dev
```

The API server runs at `http://localhost:3000`. The translation endpoint is `POST /api/translate`.

### 2. Chrome Extension

```bash
cd extension

# Install dependencies
npm install

# Create .env with local API URL
cp .env.example .env

# Start WXT dev mode (opens Chrome with the extension loaded)
npm run dev
```

WXT will automatically open a Chrome instance with the extension loaded. The extension calls `http://localhost:3000/api/translate` by default.

### Loading the Unpacked Extension Manually

If you prefer to load the extension manually instead of using `npm run dev`:

1. Build the extension: `cd extension && npm run build`
2. Open Chrome → `chrome://extensions`
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked**
5. Select `extension/.output/chrome-mv3`

## Production Deployment

### 1. Deploy Backend to Vercel

```bash
# From the root directory
vercel

# Set the environment variable
vercel env add GROQ_API_KEY
# Paste your Groq API key when prompted
```

Your backend will be available at `https://your-app.vercel.app`.

### 2. Update Extension API URL

Edit `extension/.env`:

```
VITE_API_URL=https://your-app.vercel.app
```

Also update the `host_permissions` in `extension/wxt.config.ts` — replace `https://your-app.vercel.app/*` with your actual Vercel URL.

### 3. Build the Extension

```bash
cd extension
npm run zip
```

This creates a `.zip` file in `extension/.output/` ready for submission.

### 4. Chrome Web Store Submission

1. Go to [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
2. Click **New Item**
3. Upload the `.zip` file from `extension/.output/`
4. Fill in the listing details (name, description, screenshots)
5. Submit for review

## Architecture

```
transify/
├── app/
│   └── api/
│       └── translate/
│           └── route.ts          # Next.js API route → Groq API
├── extension/
│   ├── entrypoints/
│   │   ├── background.ts        # Service worker (message routing)
│   │   ├── content.ts           # Content script (DOM manipulation)
│   │   └── popup/
│   │       ├── index.html        # Popup entry point
│   │       ├── main.tsx          # React root
│   │       └── App.tsx           # Popup UI component
│   ├── assets/
│   │   └── content.css           # Injected styles
│   ├── public/
│   │   └── icon*.png             # Extension icons
│   ├── wxt.config.ts             # WXT + Manifest V3 config
│   └── package.json
├── .env.example
├── next.config.ts
├── package.json
└── README.md
```

## Developed By

**Karam Sayed** and **Faizan Shaikh**
