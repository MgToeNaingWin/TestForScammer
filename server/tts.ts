import {
  DEFAULT_TTS_VOICE,
  GeminiTtsError,
  isTtsVoice,
  synthesizeWithGemini,
} from './geminiTts.ts';
import type { TtsVoice } from './geminiTts.ts';

export { DEFAULT_TTS_VOICE, TTS_VOICES } from './geminiTts.ts';
export type { TtsVoice } from './geminiTts.ts';

export const MAX_TTS_TEXT_LENGTH = 2000;

const MAX_BODY_BYTES = 24 * 1024;
const RATE_LIMIT_MAX_REQUESTS = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;

export interface TtsEnv {
  GEMINI_API_KEY?: string;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

export function readServerEnv(): TtsEnv {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return {
    GEMINI_API_KEY: proc?.env?.GEMINI_API_KEY,
  };
}

function jsonError(
  status: number,
  error: string,
  message: string,
  extraHeaders?: Record<string, string>,
): Response {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  };
  return new Response(JSON.stringify({ error, message }), { status, headers });
}

function getClientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0];
    const trimmed = first?.trim();
    if (trimmed) return trimmed;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  return realIp || 'local';
}

function checkRateLimit(key: string): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
  const now = Date.now();
  if (rateLimitStore.size > 1000) {
    for (const [entryKey, entry] of rateLimitStore) {
      if (entry.resetAt <= now) rateLimitStore.delete(entryKey);
    }
  }
  const entry = rateLimitStore.get(key);
  if (!entry || entry.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true };
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true };
}

function mapGeminiError(error: unknown): Response {
  const reason = error instanceof GeminiTtsError ? error.reason : 'provider_error';

  switch (reason) {
    case 'rate_limited':
      console.error('[tts] Gemini TTS rate limit or quota reached (status 429).');
      return jsonError(503, 'provider_busy', 'Voice service is busy. Please try again shortly.', {
        'Retry-After': '10',
      });
    case 'credentials':
      console.error('[tts] Gemini TTS rejected the configured credentials.');
      return jsonError(503, 'tts_unavailable', 'Voice service is unavailable.');
    case 'unavailable':
      console.error('[tts] Gemini TTS model or endpoint was not available.');
      return jsonError(503, 'tts_unavailable', 'Voice service is unavailable.');
    case 'timeout':
      console.error('[tts] Gemini TTS request timed out.');
      return jsonError(504, 'timeout', 'Voice service took too long to respond.');
    case 'provider_unreachable':
      console.error('[tts] Gemini TTS request failed.', error instanceof Error ? error.name : 'unknown');
      return jsonError(502, 'provider_unreachable', 'Could not reach the voice service.');
    default:
      console.error('[tts] Gemini TTS request failed.');
      return jsonError(502, 'provider_error', 'Voice service could not generate audio.');
  }
}

export async function handleTtsRequest(
  request: Request,
  env: TtsEnv = readServerEnv(),
): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonError(405, 'method_not_allowed', 'Use POST to generate speech.', { Allow: 'POST' });
  }

  const contentLength = request.headers.get('content-length');
  if (contentLength !== null) {
    const length = Number(contentLength);
    if (Number.isFinite(length) && length > MAX_BODY_BYTES) {
      return jsonError(413, 'payload_too_large', 'Request body is too large.');
    }
  }

  const rateLimit = checkRateLimit(getClientKey(request));
  if (!rateLimit.allowed) {
    return jsonError(429, 'rate_limited', 'Too many voice requests. Please wait and try again.', {
      'Retry-After': String(rateLimit.retryAfterSeconds),
    });
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return jsonError(400, 'invalid_request', 'Could not read the request body.');
  }
  if (raw.length > MAX_BODY_BYTES) {
    return jsonError(413, 'payload_too_large', 'Request body is too large.');
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return jsonError(400, 'invalid_json', 'Request body must be valid JSON.');
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return jsonError(400, 'invalid_request', 'Request body must be a JSON object.');
  }
  const record = payload as Record<string, unknown>;
  if (typeof record.text !== 'string') {
    return jsonError(400, 'invalid_text', 'Text must be a string.');
  }
  // Collapse whitespace so line breaks from copied messages do not add odd pauses.
  const speechText = record.text.replace(/\s+/g, ' ').trim();
  if (!speechText) {
    return jsonError(400, 'invalid_text', 'Text must not be empty.');
  }
  if (Array.from(speechText).length > MAX_TTS_TEXT_LENGTH) {
    return jsonError(
      400,
      'text_too_long',
      `Text must be ${MAX_TTS_TEXT_LENGTH} characters or fewer.`,
    );
  }

  let voice: TtsVoice = DEFAULT_TTS_VOICE;
  if (record.voice !== undefined) {
    if (typeof record.voice !== 'string' || !isTtsVoice(record.voice)) {
      return jsonError(400, 'invalid_voice', 'Unsupported voice.');
    }
    voice = record.voice;
  }

  const key = env.GEMINI_API_KEY?.trim();
  if (!key) {
    return jsonError(503, 'tts_not_configured', 'Voice service is not configured on the server.');
  }

  try {
    const audio = await synthesizeWithGemini(speechText, voice, key);
    return new Response(audio.bytes.slice().buffer, {
      status: 200,
      headers: {
        'Content-Type': audio.contentType,
        'Content-Length': String(audio.bytes.byteLength),
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    return mapGeminiError(error);
  }
}
