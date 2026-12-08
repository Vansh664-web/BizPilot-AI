import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { EdgeTTS } from 'node-edge-tts';
import { validateBody } from '../middleware/validate';

/**
 * Free server-side text-to-speech for the in-app copilot.
 *
 * Primary: Microsoft Edge neural voices (Indian English/Hindi, no API key).
 * Fallback: Google Translate TTS (no API key) when Edge rate-limits or is down.
 * The browser falls back to speechSynthesis if both fail.
 */
export const ttsRouter = Router();

const ttsLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many voice requests. Please slow down.' } },
});

const ttsSchema = z
  .object({
    text: z.string().trim().min(1).max(1200),
    language: z.enum(['hi', 'en', 'hinglish']).default('en'),
  })
  .strict();

const EDGE_VOICES = {
  hi: { voice: 'hi-IN-SwaraNeural', lang: 'hi-IN' },
  en: { voice: 'en-IN-NeerjaNeural', lang: 'en-IN' },
  hinglish: { voice: 'en-IN-NeerjaNeural', lang: 'en-IN' },
} as const;

const GOOGLE_LANG = { hi: 'hi', en: 'en', hinglish: 'hi' } as const;

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

async function synthesizeEdge(text: string, language: keyof typeof EDGE_VOICES): Promise<Buffer> {
  const config = EDGE_VOICES[language];
  const tts = new EdgeTTS({
    voice: config.voice,
    lang: config.lang,
    outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
    timeout: 12_000,
  });

  const chunks: Buffer[] = [];
  for await (const chunk of tts.streamAudio(text)) {
    if (Buffer.isBuffer(chunk)) chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** Split text on sentence/word boundaries so each request stays under the limit. */
function splitForGoogle(text: string, max = 180): string[] {
  const parts: string[] = [];
  let current = '';

  for (const word of text.split(/\s+/)) {
    if ((current + ' ' + word).trim().length <= max) {
      current = (current + ' ' + word).trim();
    } else {
      if (current) parts.push(current);
      current = word.slice(0, max);
    }
  }
  if (current) parts.push(current);
  return parts;
}

async function synthesizeGoogle(text: string, language: keyof typeof GOOGLE_LANG): Promise<Buffer> {
  const tl = GOOGLE_LANG[language];
  const buffers: Buffer[] = [];

  for (const part of splitForGoogle(text)) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(part)}`;
    const response = await fetch(url, {
      headers: { 'User-Agent': BROWSER_UA, Accept: 'audio/mpeg,*/*' },
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) throw new Error(`google tts ${response.status}`);
    buffers.push(Buffer.from(await response.arrayBuffer()));
  }

  return Buffer.concat(buffers);
}

ttsRouter.post('/voice-tts', ttsLimiter, validateBody(ttsSchema), async (req, res) => {
  const { text, language } = req.body as z.infer<typeof ttsSchema>;

  let audio: Buffer;
  try {
    audio = await synthesizeEdge(text, language);
    if (audio.length === 0) throw new Error('empty edge audio');
  } catch {
    try {
      audio = await synthesizeGoogle(text, language);
    } catch {
      // Keep logs free of user text: voice content can contain business data.
      console.warn('[tts] all providers failed');
      res.status(502).json({ error: { code: 'TTS_UNAVAILABLE', message: 'Voice service is temporarily unavailable.' } });
      return;
    }
  }

  if (audio.length === 0) {
    res.status(502).json({ error: { code: 'TTS_EMPTY', message: 'Voice service returned no audio.' } });
    return;
  }

  res.setHeader('Content-Type', 'audio/mpeg');
  res.setHeader('Content-Length', String(audio.length));
  res.setHeader('Cache-Control', 'no-store');
  res.send(audio);
});
