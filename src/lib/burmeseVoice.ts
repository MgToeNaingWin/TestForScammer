export function isMyanmarVoice(voice: SpeechSynthesisVoice): boolean {
  const lang = (voice.lang ?? '').toLowerCase().replace(/_/g, '-');
  if (lang === 'my' || lang.startsWith('my-')) return true;
  const name = (voice.name ?? '').toLowerCase();
  return name.includes('myanmar') || name.includes('burmese');
}

export function hasSpeechSynthesis(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

function findMyanmarVoice(): SpeechSynthesisVoice | null {
  if (!hasSpeechSynthesis()) return null;
  try {
    return window.speechSynthesis.getVoices().find(isMyanmarVoice) ?? null;
  } catch {
    return null;
  }
}

export function waitForMyanmarVoice(timeoutMs = 800): Promise<SpeechSynthesisVoice | null> {
  if (!hasSpeechSynthesis()) return Promise.resolve(null);
  let voices: SpeechSynthesisVoice[] = [];
  try {
    voices = window.speechSynthesis.getVoices();
  } catch {
    return Promise.resolve(null);
  }
  const immediate = voices.find(isMyanmarVoice) ?? null;
  if (immediate) return Promise.resolve(immediate);
  if (voices.length > 0) return Promise.resolve(null);

  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    let settled = false;
    const finish = (voice: SpeechSynthesisVoice | null) => {
      if (settled) return;
      settled = true;
      synth.removeEventListener('voiceschanged', onChange);
      window.clearTimeout(timer);
      resolve(voice);
    };
    const onChange = () => {
      const found = findMyanmarVoice();
      if (found) finish(found);
    };
    synth.addEventListener('voiceschanged', onChange);
    const timer = window.setTimeout(() => finish(findMyanmarVoice()), timeoutMs);
  });
}
