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
      labelMy: 'ဤလင့်ခ်သည် လုံခြုံမှုမရှိပါ (http)',
      detail: 'The link uses http:// instead of https://. Information you type could be stolen.',
      detailMy: 'လင့်ခ်သည် https:// အစား http:// ကို သုံးထားသည်။ သင်ရိုက်ထည့်သော အချက်အလက်များ ခိုးခံရနိုင်သည်။',
      weight: 10,
      advice: 'Do not enter passwords or payment details on http:// pages.',
      adviceMy: 'http:// စာမျက်နှာများတွင် စကားဝှက် သို့မဟုတ် ငွေပေးချေမှု အချက်အလက် မထည့်ပါနှင့်။',
    });
  }

  const isIp = IP_RE.test(hostNoWww);
  if (isIp) {
    add({
      id: 'url-ip',
      label: 'Uses a number address instead of a website name',
      labelMy: 'ဝက်ဘ်ဆိုက်အမည်အစား ဂဏန်းလိပ်စာ သုံးထားသည်',
      detail: `The link goes to a number address (${hostNoWww}) instead of a website name. Real companies almost always use a name.`,
      detailMy: `လင့်ခ်သည် ဝက်ဘ်ဆိုက်အမည်အစား ဂဏန်းလိပ်စာ (${hostNoWww}) သို့ သွားသည်။ တကယ့် ကုမ္ပဏီများသည် အများအားဖြင့် အမည်ကိုသာ သုံးသည်။`,
      weight: 30,
      advice: 'Never enter personal details on a site opened from a number address.',
      adviceMy: 'ဂဏန်းလိပ်စာမှ ဖွင့်ထားသော ဆိုက်တွင် ကိုယ်ရေးအချက်အလက် ဘယ်တော့မှ မထည့်ပါနှင့်။',
    });
  }

  if (labels.some((label) => label.startsWith('xn--'))) {
    add({
      id: 'url-punycode',
      label: 'Website name may copy a real name',
      labelMy: 'ဝက်ဘ်ဆိုက်အမည်သည် တကယ့်အမည်ကို အတုယူထားနိုင်သည်',
      detail: 'The website name uses special characters (xn--) that can look exactly like a real brand.',
      detailMy: 'ဝက်ဘ်ဆိုက်အမည်တွင် အထူးစာလုံးများ (xn--) သုံးထားပြီး တကယ့် အမှတ်တံဆိပ်နှင့် တူအောင် ပြုလုပ်ထားနိုင်သည်။',
      weight: 22,
      advice: 'Type the official website name yourself. Do not trust links from others.',
      adviceMy: 'တရားဝင် ဝက်ဘ်ဆိုက်အမည်ကို ကိုယ်တိုင် ရိုက်ထည့်ပါ။ အခြားသူများ၏ လင့်ခ်ကို မယုံပါနှင့်။',
    });
  }

  if (parsed.username || parsed.password) {
    add({
      id: 'url-at-trick',
      label: 'The “@” sign hides the real website',
      labelMy: '“@” သင်္ကေတက တကယ့် ဝက်ဘ်ဆိုက်ကို ဖုံးကွယ်ထားသည်',
      detail: 'Browsers ignore everything before the “@” sign. So the name you see first is not the site you will open.',
      detailMy: 'ဘရောက်ဇာများသည် “@” ရှေ့က အားလုံးကို လျစ်လျူရှုသည်။ ထို့ကြောင့် ပထမ မြင်ရသော အမည်သည် သင်ဖွင့်မည့် ဆိုက် မဟုတ်ပါ။',
      weight: 20,
      advice: 'Look at the name just before the first “/” sign. That is the real website.',
      adviceMy: 'ပထမ “/” ရှေ့က အမည်ကိုသာ ကြည့်ပါ။ ၎င်းသည် တကယ့် ဝက်ဘ်ဆိုက် ဖြစ်သည်။',
    });
  }

  const badTld = !isIp && SUSPICIOUS_TLDS.includes(tld);
  if (badTld) {
    add({
      id: 'url-tld',
      label: `Unusual website ending (.${tld})`,
      labelMy: `ပုံမှန်မဟုတ်သော ဝက်ဘ်ဆိုက် အဆုံးသတ် (.${tld})`,
      detail: `Endings like .${tld} are cheap or free. Scammers use them a lot for fake websites.`,
      detailMy: `.${tld} ကဲ့သို့ အဆုံးသတ်များသည် စျေးပေါ သို့မဟုတ် အခမဲ့ ရနိုင်သည်။ လိမ်လည်သူများက ဝက်ဘ်ဆိုက်အတုများအတွက် အများကြီး သုံးသည်။`,
      weight: 18,
      advice: 'Be extra careful with websites you do not know that end in this way.',
      adviceMy: 'ဤသို့ အဆုံးသတ်သော မသိသေးသည့် ဝက်ဘ်ဆိုက်များကို အထူးသတိထားပါ။',
    });
  }

  const isShortener = SHORTENERS.some((short) => hostNoWww === short || hostNoWww.endsWith(`.${short}`));
  if (isShortener) {
    add({
      id: 'url-shortener',
      label: 'Short link hides the real website',
      labelMy: 'လင့်ခ်တိုက တကယ့် ဝက်ဘ်ဆိုက်ကို ဖုံးကွယ်ထားသည်',
      detail: 'Short links hide the real address until you open them. You cannot see where they go.',
      detailMy: 'လင့်ခ်တိုများသည် မဖွင့်မချင်း တကယ့်လိပ်စာကို ဖုံးကွယ်ထားသည်။ ဘယ်သို့ သွားသည်ကို မမြင်နိုင်ပါ။',
      weight: 26,
      advice: 'Do not open short links from people you do not know. Ask them for the full link.',
      adviceMy: 'မသိသော သူများ၏ လင့်ခ်တိုများကို မဖွင့်ပါနှင့်။ လင့်ခ်အပြည့်အစုံကို တောင်းပါ။',
    });
  }

  const flatHost = hostNoWww.replace(/[^a-z0-9]/g, '');
  const brand = BRAND_TOKENS.find((token) => flatHost.includes(token));
  if (brand && (hostNoWww.includes('-') || badTld || labels.length > 3)) {
    add({
      id: 'url-brand-lookalike',
      label: 'Copies a Myanmar bank or wallet name',
      labelMy: 'မြန်မာ့ ဘဏ် သို့မဟုတ် ငွေပေးချေမှု app အမည်ကို အတုယူထားသည်',
      detail: `“${host}” uses a trusted local name with extra words or an unusual ending. This is a common scam trick.`,
      detailMy: `“${host}” သည် ယုံကြည်ရသော ပြည်တွင်း အမည်ကို စကားလုံးပိုများ သို့မဟုတ် ပုံမှန်မဟုတ်သော အဆုံးသတ်နှင့် သုံးထားသည်။ ၎င်းသည် မကြာခဏ တွေ့ရသော လိမ်လည်မှု နည်းလမ်း ဖြစ်သည်။`,
      weight: 26,
      advice: 'Always open your bank or wallet from its official app, or type the website name yourself.',
      adviceMy: 'ဘဏ် သို့မဟုတ် ငွေပေးချေမှု app ကို တရားဝင် app ထဲမှ ဖွင့်ပါ၊ သို့မဟုတ် ဝက်ဘ်ဆိုက်အမည်ကို ကိုယ်တိုင် ရိုက်ထည့်ပါ။',
    });
  }

  if ((hostNoWww.match(/-/g) ?? []).length >= 2) {
    add({
      id: 'url-hyphens',
      label: 'Uses many “-” signs in the name',
      labelMy: 'အမည်ထဲတွင် “-” သင်္ကေတများ အများကြီး သုံးထားသည်',
      detail: 'Websites with many “-” signs often copy real brands.',
      detailMy: '“-” သင်္ကေတများ အများကြီးပါသော ဝက်ဘ်ဆိုက်များသည် တကယ့် အမှတ်တံဆိပ်များကို မကြာခဏ အတုယူထားသည်။',
      weight: 8,
    });
  }

  if (!isIp && labels.length >= 4) {
    add({
      id: 'url-subdomains',
      label: 'Too many parts in the website name',
      labelMy: 'ဝက်ဘ်ဆိုက်အမည်တွင် အပိုင်းများ များလွန်းနေသည်',
      detail: 'The address has many parts before the name. Scammers do this to look official or hide the real website.',
      detailMy: 'လိပ်စာတွင် အမည်မတိုင်မီ အပိုင်းများ အများကြီး ပါသည်။ လိမ်လည်သူများသည် တရားဝင်ဟန် ဆောင်ရန် သို့မဟုတ် တကယ့် ဝက်ဘ်ဆိုက်ကို ဖုံးကွယ်ရန် ဤသို့ လုပ်ကြသည်။',
      weight: 12,
      advice: 'Read the address from the end: the last two parts before the first “/” show the real website.',
      adviceMy: 'လိပ်စာကို အဆုံးမှ ဖတ်ပါ — ပထမ “/” မတိုင်မီ နောက်ဆုံး အပိုင်းနှစ်ခုသည် တကယ့် ဝက်ဘ်ဆိုက်ကို ပြသည်။',
    });
  }

  if (rawInput.trim().length > 75) {
    add({
      id: 'url-long',
      label: 'Very long link',
      labelMy: 'အလွန်ရှည်သော လင့်ခ်',
      detail: 'Very long links are sometimes used to hide bad parts of the address.',
      detailMy: 'အလွန်ရှည်သော လင့်ခ်များကို လိပ်စာ၏ မကောင်းသော အပိုင်းများ ဖုံးကွယ်ရန် တစ်ခါတစ်ရံ သုံးသည်။',
      weight: 8,
    });
  }

  const baitMatch = pathAndQuery.match(BAIT_WORD_RE);
  if (baitMatch) {
    add({
      id: 'url-bait-word',
      label: `Uses a bait word in the link: “${baitMatch[1].toLowerCase()}”`,
      labelMy: `လင့်ခ်ထဲတွင် မျှားချိတ် စကားလုံး သုံးထားသည် — “${baitMatch[1].toLowerCase()}”`,
      detail: 'The link path has words like login, verify, claim, or prize. Fake websites use these words a lot.',
      detailMy: 'လင့်ခ်လမ်းကြောင်းတွင် login၊ verify၊ claim သို့မဟုတ် prize ကဲ့သို့ စကားလုံးများ ပါသည်။ ဝက်ဘ်ဆိုက်အတုများက ဤစကားလုံးများကို အများကြီး သုံးသည်။',
      weight: 12,
      advice: 'Do not sign in from a link you did not ask for. Open the official app instead.',
      adviceMy: 'သင်မတောင်းထားသော လင့်ခ်မှ လော့ဂ်အင် မဝင်ပါနှင့်။ တရားဝင် app ကို ဖွင့်ပါ။',
    });
  }

  if (/[?&](phone|phonenumber|msisdn|mobile)=/i.test(parsed.search)) {
    add({
      id: 'url-phone-param',
      label: 'Link asks for a phone number',
      labelMy: 'လင့်ခ်က ဖုန်းနံပါတ် တောင်းနေသည်',
      detail: 'The link includes a phone number field. Scammers use this in fake payment or prize pages.',
      detailMy: 'လင့်ခ်တွင် ဖုန်းနံပါတ် ထည့်ရန် နေရာ ပါသည်။ လိမ်လည်သူများက ငွေပေးချေမှု သို့မဟုတ် ဆုပေးပွဲ စာမျက်နှာအတုများတွင် ဤသို့ သုံးသည်။',
      weight: 8,
      advice: 'Never enter your phone number or OTP on a page you opened from a surprise link.',
      adviceMy: 'မမျှော်လင့်ဘဲ ရလာသော လင့်ခ်မှ ဖွင့်ထားသည့် စာမျက်နှာတွင် သင့်ဖုန်းနံပါတ် သို့မဟုတ် OTP ကို ဘယ်တော့မှ မထည့်ပါနှင့်။',
    });
  }

  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    add({
      id: 'url-port',
      label: `Unusual port number (:${parsed.port})`,
      labelMy: `ပုံမှန်မဟုတ်သော လိပ်စာပုံစံ (:${parsed.port})`,
      detail: 'Real public websites almost never use this kind of address.',
      detailMy: 'တကယ့် အများသုံး ဝက်ဘ်ဆိုက်များသည် ဤသို့ ထူးဆန်းသော နံပါတ်ပါသည့် လိပ်စာမျိုးကို ဘယ်တော့မှ မသုံးသလောက် ဖြစ်သည်။',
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
