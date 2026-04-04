// Transify – Next.js API Route for Translation
// POST /api/translate

import { NextRequest, NextResponse } from 'next/server';

// ── CORS ────────────────────────────────────────────────────────────────
// The Chrome extension calls this route from many different origins
// (web.whatsapp.com, discord.com, etc.), so we allow all origins.
// The Groq API key lives server-side only, so this is safe.

const CORS_HEADERS: HeadersInit = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

/** Helper: wrap NextResponse.json with CORS headers */
function corsJson(body: Record<string, unknown>, init?: { status?: number }): NextResponse {
  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers: CORS_HEADERS,
  });
}

/** Preflight handler — browsers send OPTIONS before the real POST */
export async function OPTIONS(): Promise<NextResponse> {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

// ── Types ───────────────────────────────────────────────────────────────

interface TranslateRequestBody {
  text: string;
  fromLang?: string;
  toLang: string;
  emotion?: string;
  gender?: string;
}

interface GroqChatChoice {
  message: { role: string; content: string };
  index: number;
  finish_reason: string;
}

interface GroqChatResponse {
  choices: GroqChatChoice[];
  id: string;
  model: string;
}

interface GroqErrorResponse {
  error?: { message?: string };
}

// ── Language Names ──────────────────────────────────────────────────────

const LANGUAGE_NAMES: Record<string, string> = {
  auto: 'auto-detect the source language',
  en: 'English',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  it: 'Italian',
  pt: 'Portuguese',
  ru: 'Russian',
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Chinese (Simplified)',
  zt: 'Chinese (Traditional)',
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
  tl: 'Filipino (Tagalog)',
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
  fa: 'Persian (Farsi)',
  ta: 'Tamil',
  te: 'Telugu',
  kn: 'Kannada',
  ml: 'Malayalam',
  gu: 'Gujarati',
  pa: 'Punjabi',
  ne: 'Nepali',
  si: 'Sinhala',
  my: 'Myanmar (Burmese)',
  km: 'Khmer',
  lo: 'Lao',
  ka: 'Georgian',
  am: 'Amharic',
  zu: 'Zulu',
  af: 'Afrikaans',
};

function getLanguageName(code: string): string {
  return LANGUAGE_NAMES[code] || code;
}

// ── Emotion Guidance ────────────────────────────────────────────────────

const EMOTION_GUIDANCE: Record<string, string> = {
  general: '',
  happy: 'Use cheerful, upbeat, and enthusiastic word choices. Add warmth and positivity to the phrasing.',
  angry: 'Use strong, forceful, and intense word choices. The phrasing should feel heated and aggressive.',
  sarcastic: 'Use ironic and mocking word choices. The translation should clearly convey sarcasm through phrasing, not by adding labels or tags.',
  respectful: 'Use polite, formal, and honorific word choices. Prefer respectful verb forms and formal registers where the language supports them.',
  sad: 'Use melancholic, somber, and subdued word choices. The phrasing should feel heavy and sorrowful.',
  formal: 'Use professional, formal, and sophisticated word choices. Avoid slang, contractions, and casual phrasing.',
  casual: 'Use relaxed, informal, and conversational word choices. Use slang and contractions where natural.',
  romantic: 'Use affectionate, tender, and loving word choices. The phrasing should feel intimate and warm.',
  humorous: 'Use witty, playful, and lighthearted word choices. The phrasing should feel fun and amusing.',
  disrespectful: 'Use rude, dismissive, and condescending word choices. The phrasing should feel blunt, impolite, and demeaning.',
};

// ── Prompt Builder ──────────────────────────────────────────────────────

function buildTranslationPrompt(
  text: string,
  fromLang: string,
  toLang: string,
  emotion: string,
  gender: string,
): string {
  const targetLang = getLanguageName(toLang);
  const sourceLang =
    fromLang === 'auto'
      ? 'Auto-detect the source language.'
      : `The source language is ${getLanguageName(fromLang)}.`;

  let prompt = `Translate the following text to ${targetLang}.\n${sourceLang}\n`;

  const emotionGuide = EMOTION_GUIDANCE[emotion] || '';
  if (emotionGuide) {
    prompt += `\nTone instruction: ${emotionGuide}\n`;
  }

  if (gender && gender !== 'neutral') {
    prompt += `\nGrammatical gender: Use ${gender} grammatical forms (verb conjugations, adjective agreements, pronouns) where the target language has gendered grammar.\n`;
  }

  prompt += `\n---\n${text}\n---`;

  return prompt;
}

// ── System Message ──────────────────────────────────────────────────────

const SYSTEM_MESSAGE = `You are a translation engine. Your ONLY job is to output the translated text.

STRICT RULES:
- Output ONLY the translated sentence(s). Nothing else.
- NEVER include labels, tags, brackets, metadata, or annotations like [emotion], [gender], [tone], (sarcastic), etc.
- NEVER include explanations, notes, or commentary.
- NEVER wrap the output in quotes.
- NEVER prefix with "Translation:" or similar.
- Express the requested tone THROUGH word choice and phrasing, not by labeling it.
- If no tone is specified, translate neutrally and naturally.`;

// ── POST Handler ────────────────────────────────────────────────────────

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = (await request.json()) as TranslateRequestBody;
    const { text, fromLang, toLang, emotion = 'general', gender = 'neutral' } = body;

    if (!text || !toLang) {
      return corsJson({ error: 'Missing required fields: text, toLang' }, { status: 400 });
    }

    const GROQ_API_KEY = process.env.GROQ_API_KEY;
    if (!GROQ_API_KEY) {
      return corsJson({ error: 'GROQ_API_KEY not configured on server' }, { status: 500 });
    }

    const prompt = buildTranslationPrompt(text, fromLang || 'auto', toLang, emotion, gender);

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: SYSTEM_MESSAGE },
          { role: 'user', content: prompt },
        ],
        temperature: 0.3,
        max_tokens: 1024,
      }),
    });

    if (!response.ok) {
      const errorData = (await response.json().catch(() => ({}))) as GroqErrorResponse;
      const errorMsg = errorData.error?.message || `Groq API error: ${response.status}`;
      return corsJson({ error: errorMsg }, { status: response.status });
    }

    const data = (await response.json()) as GroqChatResponse;

    if (data.choices?.[0]?.message) {
      const translated = data.choices[0].message.content.trim();

      return corsJson({
        translatedText: translated,
        detectedLanguage: fromLang === 'auto' ? 'auto' : fromLang,
        confidence: 1.0,
      });
    } else {
      return corsJson({ error: 'Unexpected response format from Groq API' }, { status: 500 });
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return corsJson({ error: message }, { status: 500 });
  }
}
