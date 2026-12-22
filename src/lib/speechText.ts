import type { DetectionReason, Recommendation } from '../types';
import { NO_SIGNS_MY } from './risk';

export const WARNING_SPEECH_HEADING = 'တွေ့ရှိထားသော သတိပေးလက္ခဏာများ။';
export const NEXT_SPEECH_HEADING = 'နောက်ထပ် ဘာလုပ်သင့်သလဲ။';

export function withSentenceStop(text: string): string {
  const trimmed = text.trim();
  return /[။.!?]$/.test(trimmed) ? trimmed : `${trimmed}။`;
}

export function buildWarningSignsSpeech(reasons: DetectionReason[]): string {
  const parts: string[] = [WARNING_SPEECH_HEADING];
  if (reasons.length === 0) {
    parts.push(NO_SIGNS_MY);
  }
  for (const reason of reasons) {
    parts.push(
      `${withSentenceStop(reason.labelMy ?? reason.label)} ${withSentenceStop(
        reason.detailMy ?? reason.detail,
      )}`,
    );
  }
  return parts.join(' ');
}

export function buildNextStepsSpeech(recommendations: Recommendation[]): string {
  const parts: string[] = [NEXT_SPEECH_HEADING];
  for (const rec of recommendations) {
    parts.push(withSentenceStop(rec.my));
  }
  return parts.join(' ');
}
