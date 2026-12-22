import type { ScanType } from '../types';

export const SCAN_TYPE_LABEL: Record<ScanType, string> = {
  message: 'Message',
  url: 'Link',
  image: 'Image',
};

const TIMESTAMP_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatTimestamp(ts: number): string {
  return TIMESTAMP_FORMATTER.format(new Date(ts));
}

const MYANMAR_DIGITS = ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'];
const MYANMAR_MONTHS = [
  'ဇန်နဝါရီ',
  'ဖေဖော်ဝါရီ',
  'မတ်',
  'ဧပြီ',
  'မေ',
  'ဇွန်',
  'ဇူလိုင်',
  'ဩဂုတ်',
  'စက်တင်ဘာ',
  'အောက်တိုဘာ',
  'နိုဝင်ဘာ',
  'ဒီဇင်ဘာ',
];

function toMyanmarDigits(value: string): string {
  return value.replace(/\d/g, (digit) => MYANMAR_DIGITS[Number(digit)] ?? digit);
}

export function formatTimestampMy(ts: number): string {
  const date = new Date(ts);
  const day = toMyanmarDigits(String(date.getDate()).padStart(2, '0'));
  const month = MYANMAR_MONTHS[date.getMonth()] ?? '';
  const year = toMyanmarDigits(String(date.getFullYear()));
  const hours = toMyanmarDigits(String(date.getHours()).padStart(2, '0'));
  const minutes = toMyanmarDigits(String(date.getMinutes()).padStart(2, '0'));
  return `${day} ${month} ${year}၊ ${hours}:${minutes}`;
}

export function truncate(text: string, max: number): string {
  const single = text.replace(/\s+/g, ' ').trim();
  if (single.length <= max) return single;
  return `${single.slice(0, max - 1)}…`;
}

const OTP_LIKE_NUMBER = /\b\d{4,8}\b/g;
const MASKED_NUMBER = '••••';

/**
 * History is persisted in localStorage, so keep only a short preview:
 * hide OTP-sized numbers in messages and drop query strings from links.
 */
export function buildHistoryPreview(type: ScanType, input: string): string {
  const raw = input.trim();
  let text = raw;
  if (type === 'url') {
    try {
      const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      text = `${parsed.host}${parsed.pathname === '/' ? '' : parsed.pathname}`;
    } catch {
      // Not parseable as a URL — fall back to the raw text.
    }
  } else if (type === 'message') {
    text = text.replace(OTP_LIKE_NUMBER, MASKED_NUMBER);
  }
  return truncate(text, 100);
}
