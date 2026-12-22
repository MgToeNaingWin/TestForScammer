import type { DetectionReason, ScanResult } from '../types';
import { finalizeScan } from './risk';

const IP_RE = /^\d{1,3}(\.\d{1,3}){3}$/;

const SHORTENERS = [
  'bit.ly',
  'tinyurl.com',
  't.co',
  'is.gd',
  'cutt.ly',
  'rb.gy',
  'shorturl.at',
  'rebrand.ly',
  'tiny.cc',
  'goo.gl',
  'ow.ly',
];

const SUSPICIOUS_TLDS = [
  'top',
  'xyz',
  'cc',
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'buzz',
  'click',
  'rest',
  'icu',
  'cyou',
  'sbs',
  'cam',
  'loan',
];

const BRAND_TOKENS = ['kbz', 'kpay', 'cbpay', 'wavepay', 'wavemoney', 'ayabank', 'ayapay', 'uabpay', 'mpu'];

const BAIT_WORD_RE = /(login|signin|sign-in|verify|secure|account|update|confirm|wallet|receive|claim|prize|bonus|gift|otp|job)/i;

const URL_RE = /https?:\/\/[^\s<>"')\]]+|(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s<>"')\]]*)?/gi;

/** Finds URL-shaped substrings inside free text (messages, OCR transcripts). */
export function extractUrls(text: string): string[] {
  const found: string[] = [];
  const re = new RegExp(URL_RE.source, 'gi');
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    found.push(match[0]);
  }
  return found;
}

export function hostOf(rawUrl: string): string {
  const value = rawUrl.trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  const authority = value.split(/[/?#]/)[0].toLowerCase();
  return authority.replace(/:\d+$/, '').replace(/^www\./, '').replace(/\.+$/, '');
}

export type UrlValidation = { ok: true; href: string } | { ok: false; error: string };

/**
 * Validates and normalizes user input without ever opening it.
 * Scheme-less inputs are checked as https:// so "kbz-secure.top" still gets analyzed.
 */
export function normalizeUrl(raw: string): UrlValidation {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'Please enter a link to check.' };
  if (trimmed.length > 2048) return { ok: false, error: 'This link is too long to check. The maximum is 2,048 characters.' };
  if (/\s/.test(trimmed)) return { ok: false, error: 'A link cannot have spaces. Please check the link and try again.' };

  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'This does not look like a link. Example: https://example.com' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only links that start with http:// or https:// can be checked.' };
  }

  const host = parsed.hostname;
  if (!host || (!host.includes('.') && host !== 'localhost')) {
    return { ok: false, error: 'This does not look like a link. Example: https://example.com' };
  }

  return { ok: true, href: parsed.href };
}

/** Rule-based structural analysis of a URL. Purely textual — the link is never requested. */
export function analyzeUrlIndicators(rawInput: string, href: string): DetectionReason[] {
  const parsed = new URL(href);
  const host = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  const hostNoWww = host.replace(/^www\./, '');
  const labels = hostNoWww.split('.');
  const tld = labels[labels.length - 1] ?? '';
  const protocol = parsed.protocol.replace(':', '');
  const pathAndQuery = parsed.pathname + parsed.search;

  const reasons = new Map<string, DetectionReason>();
  const add = (reason: DetectionReason) => {
    if (!reasons.has(reason.id)) reasons.set(reason.id, reason);
  };

  if (protocol === 'http') {
    add({
      id: 'url-http',
      label: 'This link is not secure (http)',
      detail: 'The link uses http:// instead of https://. Information you type could be stolen.',
      weight: 10,
      advice: 'Do not enter passwords or payment details on http:// pages.',
    });
  }

  const isIp = IP_RE.test(hostNoWww);
  if (isIp) {
    add({
      id: 'url-ip',
      label: 'Uses a number address instead of a website name',
      detail: `The link goes to a number address (${hostNoWww}) instead of a website name. Real companies almost always use a name.`,
      weight: 30,
      advice: 'Never enter personal details on a site opened from a number address.',
    });
  }

  if (labels.some((label) => label.startsWith('xn--'))) {
    add({
      id: 'url-punycode',
      label: 'Website name may copy a real name',
      detail: 'The website name uses special characters (xn--) that can look exactly like a real brand.',
      weight: 22,
      advice: 'Type the official website name yourself. Do not trust links from others.',
    });
  }

  if (parsed.username || parsed.password) {
    add({
      id: 'url-at-trick',
      label: 'The “@” sign hides the real website',
      detail: 'Browsers ignore everything before the “@” sign. So the name you see first is not the site you will open.',
      weight: 20,
      advice: 'Look at the name just before the first “/” sign. That is the real website.',
    });
  }

  const badTld = !isIp && SUSPICIOUS_TLDS.includes(tld);
  if (badTld) {
    add({
      id: 'url-tld',
      label: `Unusual website ending (.${tld})`,
      detail: `Endings like .${tld} are cheap or free. Scammers use them a lot for fake websites.`,
      weight: 18,
      advice: 'Be extra careful with websites you do not know that end in this way.',
    });
  }

  const isShortener = SHORTENERS.some((short) => hostNoWww === short || hostNoWww.endsWith(`.${short}`));
  if (isShortener) {
    add({
      id: 'url-shortener',
      label: 'Short link hides the real website',
      detail: 'Short links hide the real address until you open them. You cannot see where they go.',
      weight: 26,
      advice: 'Do not open short links from people you do not know. Ask them for the full link.',
    });
  }

  const flatHost = hostNoWww.replace(/[^a-z0-9]/g, '');
  const brand = BRAND_TOKENS.find((token) => flatHost.includes(token));
  if (brand && (hostNoWww.includes('-') || badTld || labels.length > 3)) {
    add({
      id: 'url-brand-lookalike',
      label: 'Copies a Myanmar bank or wallet name',
      detail: `“${host}” uses a trusted local name with extra words or an unusual ending. This is a common scam trick.`,
      weight: 26,
      advice: 'Always open your bank or wallet from its official app, or type the website name yourself.',
    });
  }

  if ((hostNoWww.match(/-/g) ?? []).length >= 2) {
    add({
      id: 'url-hyphens',
      label: 'Uses many “-” signs in the name',
      detail: 'Websites with many “-” signs often copy real brands.',
      weight: 8,
    });
  }

  if (!isIp && labels.length >= 4) {
    add({
      id: 'url-subdomains',
      label: 'Too many parts in the website name',
      detail: 'The address has many parts before the name. Scammers do this to look official or hide the real website.',
      weight: 12,
      advice: 'Read the address from the end: the last two parts before the first “/” show the real website.',
    });
  }

  if (rawInput.trim().length > 75) {
    add({
      id: 'url-long',
      label: 'Very long link',
      detail: 'Very long links are sometimes used to hide bad parts of the address.',
      weight: 8,
    });
  }

  const baitMatch = pathAndQuery.match(BAIT_WORD_RE);
  if (baitMatch) {
    add({
      id: 'url-bait-word',
      label: `Uses a bait word in the link: “${baitMatch[1].toLowerCase()}”`,
      detail: 'The link path has words like login, verify, claim, or prize. Fake websites use these words a lot.',
      weight: 12,
      advice: 'Do not sign in from a link you did not ask for. Open the official app instead.',
    });
  }

  if (/[?&](phone|phonenumber|msisdn|mobile)=/i.test(parsed.search)) {
    add({
      id: 'url-phone-param',
      label: 'Link asks for a phone number',
      detail: 'The link includes a phone number field. Scammers use this in fake payment or prize pages.',
      weight: 8,
      advice: 'Never enter your phone number or OTP on a page you opened from a surprise link.',
    });
  }

  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    add({
      id: 'url-port',
      label: `Unusual port number (:${parsed.port})`,
      detail: 'Real public websites almost never use this kind of address.',
      weight: 10,
    });
  }

  return Array.from(reasons.values());
}

export function buildUrlScan(raw: string, href: string): ScanResult {
  return finalizeScan({
    type: 'url',
    input: raw.trim(),
    reasons: analyzeUrlIndicators(raw.trim(), href),
  });
}

export function scanUrl(raw: string): { ok: true; result: ScanResult } | { ok: false; error: string } {
  const validation = normalizeUrl(raw);
  if (!validation.ok) return validation;
  return { ok: true, result: buildUrlScan(raw, validation.href) };
}
