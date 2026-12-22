export const GEMINI_TTS_MODEL = 'gemini-3.8-flash-tts';
export const GEMINI_TTS_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
export const GEMINI_TTS_TIMEOUT_MS = 25_000;

export const TTS_VOICES = ['Sadaltager'] as const;
export type TtsVoice = (typeof TTS_VOICES)[number];
export const DEFAULT_TTS_VOICE: TtsVoice = 'Sadaltager';

export const TTS_STYLE = 'friendly, professional, calm, clear';

const WAV_SAMPLE_RATE = 24_000;
const WAV_CHANNELS = 1;
const WAV_BITS_PER_SAMPLE = 16;

export type GeminiTtsFailure =
  | 'rate_limited'
  | 'credentials'
  | 'unavailable'
  | 'timeout'
  | 'provider_error'
  | 'provider_unreachable';

export class GeminiTtsError extends Error {
  reason: GeminiTtsFailure;

  constructor(reason: GeminiTtsFailure) {
    super(reason);
    this.name = 'GeminiTtsError';
    this.reason = reason;
  }
}

export interface SynthesizedAudio {
  bytes: Uint8Array;
  contentType: 'audio/wav';
  voice: TtsVoice;
}

export function isTtsVoice(value: string): value is TtsVoice {
  return (TTS_VOICES as readonly string[]).includes(value);
}

export function buildGeminiTtsPayload(text: string, voice: TtsVoice) {
  return {
    model: GEMINI_TTS_MODEL,
    input: [
      {
        type: 'user_input',
        content: [
          {
            type: 'text',
            text,
            annotations: [{ type: 'speech_metadata', style: TTS_STYLE }],
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [{ voice }],
    },
  };
}

export function extractAudioBase64(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const steps = (payload as { steps?: unknown }).steps;
  if (!Array.isArray(steps)) return null;

  let audioData: string | null = null;
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const stepRecord = step as { type?: unknown; content?: unknown };
    if (stepRecord.type !== 'model_output' || !Array.isArray(stepRecord.content)) continue;
    for (const item of stepRecord.content) {
      if (!item || typeof item !== 'object') continue;
      const itemRecord = item as { type?: unknown; data?: unknown };
      if (itemRecord.type === 'audio' && typeof itemRecord.data === 'string') {
        audioData = itemRecord.data;
      }
    }
  }
  return audioData;
}

function decodeBase64(encoded: string): Uint8Array | null {
  const cleaned = encoded.replace(/\s+/g, '');
  if (!cleaned) return null;
  let binary: string;
  try {
    binary = atob(cleaned);
  } catch {
    return null;
  }
  if (binary.length === 0) return null;
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function isRiffWave(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  return (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x41 &&
    bytes[10] === 0x56 &&
    bytes[11] === 0x45
  );
}

function writeAscii(bytes: Uint8Array, offset: number, value: string) {
  for (let index = 0; index < value.length; index += 1) {
    bytes[offset + index] = value.charCodeAt(index);
  }
}

function wrapPcmAsWav(pcm: Uint8Array): Uint8Array | null {
  const bytesPerSample = WAV_BITS_PER_SAMPLE / 8;
  const frameSize = WAV_CHANNELS * bytesPerSample;
  if (pcm.length === 0 || pcm.length % frameSize !== 0) return null;

  const header = new Uint8Array(44);
  const view = new DataView(header.buffer);
  writeAscii(header, 0, 'RIFF');
  view.setUint32(4, 36 + pcm.length, true);
  writeAscii(header, 8, 'WAVE');
  writeAscii(header, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, WAV_CHANNELS, true);
  view.setUint32(24, WAV_SAMPLE_RATE, true);
  view.setUint32(28, WAV_SAMPLE_RATE * frameSize, true);
  view.setUint16(32, frameSize, true);
  view.setUint16(34, WAV_BITS_PER_SAMPLE, true);
  writeAscii(header, 36, 'data');
  view.setUint32(40, pcm.length, true);

  const wav = new Uint8Array(header.length + pcm.length);
  wav.set(header, 0);
  wav.set(pcm, header.length);
  return wav;
}

export function toPlayableWav(audio: Uint8Array): Uint8Array | null {
  if (isRiffWave(audio)) return audio;
  return wrapPcmAsWav(audio);
}

export async function synthesizeWithGemini(
  text: string,
  voice: TtsVoice,
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<SynthesizedAudio> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TTS_TIMEOUT_MS);

  try {
    let response: Response;
    try {
      response = await fetchImpl(GEMINI_TTS_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(buildGeminiTtsPayload(text, voice)),
        signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted || (error instanceof Error && error.name === 'AbortError')) {
        throw new GeminiTtsError('timeout');
      }
      throw new GeminiTtsError('provider_unreachable');
    }

    if (!response.ok) {
      await response.text().catch(() => '');
      if (response.status === 429) throw new GeminiTtsError('rate_limited');
      if (response.status === 401 || response.status === 403) throw new GeminiTtsError('credentials');
      if (response.status === 404) throw new GeminiTtsError('unavailable');
      throw new GeminiTtsError('provider_error');
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      if (controller.signal.aborted || (error instanceof Error && error.name === 'AbortError')) {
        throw new GeminiTtsError('timeout');
      }
      throw new GeminiTtsError('provider_error');
    }

    const encodedAudio = extractAudioBase64(payload);
    if (!encodedAudio) throw new GeminiTtsError('provider_error');

    const decoded = decodeBase64(encodedAudio);
    if (!decoded) throw new GeminiTtsError('provider_error');

    const wav = toPlayableWav(decoded);
    if (!wav) throw new GeminiTtsError('provider_error');

    return { bytes: wav, contentType: 'audio/wav', voice };
  } finally {
    clearTimeout(timeout);
  }
}
