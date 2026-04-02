import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Transify - Real-Time Chat Translation',
    version: '1.0.0',
    description:
      'Real-time LLM-powered chat translation for WhatsApp, Telegram, Discord, Slack, Teams, Messenger, and Instagram DMs',
    permissions: ['storage', 'activeTab', 'scripting'],
    host_permissions: [
      'https://web.whatsapp.com/*',
      'https://web.telegram.org/*',
      'https://discord.com/*',
      'https://slack.com/*',
      'https://app.slack.com/*',
      'https://teams.microsoft.com/*',
      'https://teams.cloud.microsoft/*',
      'https://www.messenger.com/*',
      'https://messenger.com/*',
      'https://www.instagram.com/*',
      'https://transify-ai.vercel.app/*',
    ],
    icons: {
      '16': 'icon16.png',
      '32': 'icon32.png',
      '48': 'icon48.png',
      '128': 'icon128.png',
    },
  },
});
