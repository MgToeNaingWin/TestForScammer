import type { DetectionReason, ScanResult } from '../types';
import { analyzeMessageReasons } from './messageRules';
import { finalizeScan } from './risk';

export interface EmailInput {
  sender: string;
  subject: string;
  body: string;
}

export interface ParsedEmailSender {
  raw: string;
  address: string;
  localPart: string;
  domain: string;
  displayName: string;
}

export type EmailSenderParseResult =
  | { ok: true; sender: ParsedEmailSender }
  | { ok: false; error: string };

const SENDER_EMPTY_ERROR = 'Please enter the sender email address.';
const SENDER_INVALID_ERROR = 'Please enter a valid sender email address, like name@example.com.';

const LOCAL_PART_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i;
const DOMAIN_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
const DOMAIN_TLD_RE = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/i;

const SUSPICIOUS_SENDER_TLDS = new Set([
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
]);

const SENDER_BAIT_WORD_RE =
  /(verification|verify|secure|account|update|alert|login|signin|support|billing|wallet|bank|pay|official|confirm)/g;

const FREE_MAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.uk',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'icloud.com',
  'me.com',
  'proton.me',
  'protonmail.com',
  'aol.com',
  'mail.com',
  'yandex.com',
]);

interface KnownOrganization {
  name: string;
  aliases: string[];
  officialDomains: string[];
}

const KNOWN_ORGANIZATIONS: KnownOrganization[] = [
  {
    name: 'KBZ Bank / KBZPay',
    aliases: ['kbz bank', 'kbzbank', 'kbzpay', 'kbz pay', 'kbz'],
    officialDomains: ['kbzbank.com', 'kbz.com.mm', 'kbzpay.com.mm', 'kbzpay.com'],
  },
  {
    name: 'AYA Bank / AYA Pay',
    aliases: ['aya bank', 'ayabank', 'aya pay', 'ayapay'],
    officialDomains: ['ayabank.com', 'ayabank.com.mm', 'ayapay.com.mm'],
  },
  {
    name: 'CB Bank / CB Pay',
    aliases: ['cb bank', 'cbbank', 'cb pay', 'cbpay'],
    officialDomains: ['cbbank.com.mm', 'cbpay.com.mm'],
  },
  {
    name: 'Wave Money',
    aliases: ['wave money', 'wavemoney', 'wave pay', 'wavepay'],
    officialDomains: ['wavemoney.com.mm'],
  },
  {
    name: 'UAB Bank',
    aliases: ['uab bank', 'uabbank', 'uab pay', 'uabpay'],
    officialDomains: ['uab.com.mm', 'uabpay.com.mm'],
  },
  {
    name: 'MPU',
    aliases: ['mpu'],
    officialDomains: ['mpu.com.mm'],
  },
  {
    name: 'PayPal',
    aliases: ['paypal'],
    officialDomains: ['paypal.com', 'paypal.me'],
  },
  {
    name: 'Apple / iCloud',
    aliases: ['apple', 'icloud'],
    officialDomains: ['apple.com', 'icloud.com'],
  },
  {
    name: 'Microsoft / Outlook',
    aliases: ['microsoft', 'outlook', 'office 365', 'office365'],
    officialDomains: ['microsoft.com', 'outlook.com', 'office.com'],
  },
  {
    name: 'Google / Gmail',
    aliases: ['google', 'gmail'],
    officialDomains: ['google.com', 'gmail.com'],
  },
  {
    name: 'Facebook',
    aliases: ['facebook', 'meta platforms'],
    officialDomains: ['facebook.com', 'meta.com'],
  },
  {
    name: 'Netflix',
    aliases: ['netflix'],
    officialDomains: ['netflix.com'],
  },
  {
    name: 'Amazon',
    aliases: ['amazon'],
    officialDomains: ['amazon.com'],
  },
  {
    name: 'DHL',
    aliases: ['dhl'],
    officialDomains: ['dhl.com'],
  },
];

const GENERIC_ORG_CLAIM_RE =
  /\b(bank|banking|wallet|payment|payments|government|ministry|police|tax office|immigration|customs|security team|account team|fraud team|card services|customer care|official support|helpdesk)\b/i;

const URGENT_EMAIL_RE =
  /\b(urgent(?:ly)?|immediately|right now|asap|act now|final notice|final warning|within \d+\s*(?:minutes?|hours?|days?)|expires? today|limited time|account (?:will be|has been|is) (?:locked|suspended|closed|blocked|deactivated|restricted))\b/i;
const URGENT_EMAIL_MY_RE = /(ချက်ချင်း|အရေးပေါ်|ပိတ်သိမ်း|ပိတ်မည်|ဆိုင်းငံ့|ရပ်ဆိုင်း|အချိန်မီ)/;
const VERIFY_EMAIL_RE =
  /\b(verify|verification|confirm|confirmation|validate|reactivate|re-?verify|update (?:your )?(?:account|details|information|password|payment|billing)|unusual activity|security alert|identity check|confirm your identity)\b/i;
const VERIFY_EMAIL_MY_RE = /(အတည်ပြု|စစ်ဆေး|ပြန်လည်အတည်ပြု|အချက်အလက် ပြန်လည်)/;
const ACCOUNT_EMAIL_RE = /\b(account|profile|login|log in|sign in|security|identity|credentials?|bank|wallet|payment|card)\b/i;
const ACCOUNT_EMAIL_MY_RE = /(အကောင့်|ဘဏ်|ပိုက်ဆံအိတ်|ကတ်|လုံခြုံရေး|အထောက်အထား)/;

const PERSONAL_INFO_TERMS =
  "full name|date of birth|birth ?day|home address|residential address|mailing address|address|national id(?: card| number)?|nrc(?: number)?|id (?:card|number|photo|copy)|id|passport (?:number|copy|photo)|phone number|mobile number|bank account (?:number|details)?|bank details|card number|credit card|debit card|social security(?: number)?|mother'?s maiden name|selfie|photo(?:graph)? of (?:your )?(?:id|passport)|personal (?:information|details|data)";
const PERSONAL_INFO_VERBS =
  'provide|send|share|enter|submit|confirm|verify|update|reply with|reply to|give|tell us|fill in|upload|attach|forward|write';
const PERSONAL_INFO_MY_TERMS =
  'မှတ်ပုံတင်|နိုင်ငံသားစိစစ်ရေးကတ်|NRC|မွေးသက္ကရာဇ်|မွေးနေ့|နေရပ်လိပ်စာ|ဖုန်းနံပါတ်|ဘဏ်အကောင့်|ကတ်နံပါတ်|ကိုယ်ရေးအချက်အလက်|အထောက်အထားပုံ|မှတ်ပုံတင်ပုံ';
const PERSONAL_INFO_MY_VERBS = 'ပေး|ပို့|ပြော|ဖြည့်|ရိုက်ထည့်|တင်ပြ|အတည်ပြု|ပြပေး|ပေးပို့';

const PERSONAL_INFO_REQUEST_PATTERNS = [
  new RegExp(
    `\\b(?:${PERSONAL_INFO_VERBS})\\b[^.?!\\n]{0,55}\\b(?:${PERSONAL_INFO_TERMS})\\b`,
    'i',
  ),
  new RegExp(
    `\\b(?:${PERSONAL_INFO_TERMS})\\b[^.?!\\n]{0,35}\\b(?:required|needed|must be (?:provided|sent|confirmed)|please (?:provide|send|share|confirm|reply|update))\\b`,
    'i',
  ),
  new RegExp(
    `(?:${PERSONAL_INFO_MY_TERMS})[^\\n]{0,30}(?:${PERSONAL_INFO_MY_VERBS})|(?:${PERSONAL_INFO_MY_VERBS})[^\\n]{0,25}(?:${PERSONAL_INFO_MY_TERMS})`,
    'i',
  ),
];

const CREDENTIAL_TERMS =
  'otp|one[- ]time (?:password|code|pin)|pin|password|passcode|cvv|verification code|security code|login code';
const CREDENTIAL_VERBS =
  'confirm|verify|validate|update|re-?enter|enter|provide|share|send|submit|tell|give|forward|type|reply with|reply to';
const CREDENTIAL_REQUEST_PATTERNS = [
  new RegExp(`\\b(?:${CREDENTIAL_VERBS})\\b[^.?!\\n]{0,30}\\b(?:${CREDENTIAL_TERMS})\\b`, 'i'),
  new RegExp(`\\b(?:${CREDENTIAL_TERMS})\\b[^.?!\\n]{0,25}\\b(?:${CREDENTIAL_VERBS})\\b`, 'i'),
];

const THREAT_LANGUAGE_RE =
  /\b(?:failure to (?:comply|respond|verify|confirm|update)|legal action|prosecut(?:e|ion)|law enforcement|lose (?:access|your account)|permanently (?:locked|suspended|closed|blocked|deleted)|final warning|account will be (?:closed|deleted|terminated|suspended)|avoid (?:account )?(?:suspension|closure)|or you will lose)\b/i;
const THREAT_LANGUAGE_MY_RE =
  /(?:ဥပဒေအရ|အကျိုးဆက်|ပျက်ကွက်ပါက|ဖျက်ပစ်မည်|အပြီးတိုင်ပိတ်သိမ်း|နောက်ဆုံးသတိပေးချက်|အကောင့်ကို ဖျက်မည်)/;

const UNEXPECTED_OFFER_RE =
  /\b(?:you(?:'ve| have)? (?:been selected|won|qualified)|selected for (?:a |the )?(?:job|position|role|prize|reward)|job offer|job opportunity|hiring (?:you|now|immediately)|high[- ]paying (?:job|position|role)|remote (?:job|position)|salary of|earn (?:up to )?[\d,]+|weekly pay|daily pay|fast cash|get rich|guaranteed (?:profit|return|income)|double your (?:money|investment)|risk[- ]free (?:profit|investment)|zero risk|investment (?:opportunity|plan)|loan approved|approved for (?:a )?(?:loan|credit)|free (?:money|cash|gift)|claim (?:your )?(?:prize|reward|bonus))\b/i;
const UNEXPECTED_OFFER_MY_RE =
  /(?:အလုပ်ခေါ်စာ|အလုပ်ခေါ်နေသည်|အလုပ်အကိုင် အခွင့်အလမ်း|အမြတ်ငွေ သေချာ|ချေးငွေ ရ|ရင်းနှီးမြှုပ်နှံရန်|နေ့စဉ် ဝင်ငွေ)/;

function isValidLocalPart(localPart: string): boolean {
  if (!localPart || localPart.length > 64) return false;
  if (localPart.startsWith('.') || localPart.endsWith('.') || localPart.includes('..')) return false;
  return LOCAL_PART_RE.test(localPart);
}

function isValidDomain(domain: string): boolean {
  if (!domain || domain.length > 253) return false;
  const labels = domain.split('.');
  if (labels.length < 2) return false;
  if (!labels.every((label) => DOMAIN_LABEL_RE.test(label))) return false;
  const tld = labels[labels.length - 1] ?? '';
  return DOMAIN_TLD_RE.test(tld);
}

export function parseEmailSender(raw: string): EmailSenderParseResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: SENDER_EMPTY_ERROR };

  let displayName = '';
  let address = trimmed;

  if (/[<>]/.test(trimmed)) {
    const angle = trimmed.match(/^(.*?)\s*<([^<>]+)>$/);
    if (!angle || /[<>]/.test(angle[1])) {
      return { ok: false, error: SENDER_INVALID_ERROR };
    }
    displayName = angle[1].trim().replace(/^"(.*)"$/, '$1').trim();
    address = angle[2].trim();
  }

  if (!address || /\s/.test(address) || /[<>]/.test(address)) {
    return { ok: false, error: SENDER_INVALID_ERROR };
  }

  const atIndex = address.lastIndexOf('@');
  if (atIndex <= 0 || atIndex !== address.indexOf('@')) {
    return { ok: false, error: SENDER_INVALID_ERROR };
  }

  const localPart = address.slice(0, atIndex);
  const domain = address.slice(atIndex + 1).toLowerCase();
  if (!isValidLocalPart(localPart) || !isValidDomain(domain)) {
    return { ok: false, error: SENDER_INVALID_ERROR };
  }

  return {
    ok: true,
    sender: {
      raw: trimmed,
      address,
      localPart,
      domain,
      displayName,
    },
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeIdentity(value: string): string {
  return value.toLowerCase().replace(/[._+@-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function containsAlias(haystack: string, alias: string): boolean {
  return new RegExp(
    `(?:^|[^a-z0-9])${escapeRegExp(alias)}(?:$|[^a-z0-9])`,
    'i',
  ).test(haystack);
}

function isOfficialDomain(domain: string, organization: KnownOrganization): boolean {
  return organization.officialDomains.some(
    (official) => domain === official || domain.endsWith(`.${official}`),
  );
}

function findImpersonatedOrganization(
  identity: string,
  domain: string,
): KnownOrganization | null {
  for (const organization of KNOWN_ORGANIZATIONS) {
    if (!organization.aliases.some((alias) => containsAlias(identity, alias))) continue;
    if (isOfficialDomain(domain, organization)) continue;
    return organization;
  }
  return null;
}

interface SenderDomainAssessment {
  suspicious: boolean;
  detailEn: string;
  detailMy: string;
}

function assessSenderDomain(sender: ParsedEmailSender): SenderDomainAssessment {
  const { domain } = sender;
  const labels = domain.split('.');
  const tld = labels[labels.length - 1] ?? '';
  const hyphenCount = (domain.match(/-/g) ?? []).length;
  const baitWords = Array.from(new Set(domain.match(SENDER_BAIT_WORD_RE) ?? []));
  const knownOfficial = KNOWN_ORGANIZATIONS.some((org) => isOfficialDomain(domain, org));
  const riskyTld = SUSPICIOUS_SENDER_TLDS.has(tld);
  const suspicious =
    !knownOfficial &&
    (riskyTld ||
      hyphenCount >= 2 ||
      labels.length >= 4 ||
      baitWords.length >= 2 ||
      (baitWords.length >= 1 && (hyphenCount >= 1 || labels.length >= 3)));

  if (!suspicious) {
    return { suspicious: false, detailEn: '', detailMy: '' };
  }

  const issuesEn: string[] = [];
  const issuesMy: string[] = [];

  if (riskyTld) {
    issuesEn.push(`an unusual domain ending (.${tld})`);
    issuesMy.push(`ပုံမှန်မဟုတ်သော ဒိုမိန်းအဆုံးသတ် (.${tld})`);
  }
  if (hyphenCount >= 1) {
    issuesEn.push(
      hyphenCount === 1 ? 'a “-” sign in the domain' : 'many “-” signs in the domain',
    );
    issuesMy.push(
      hyphenCount === 1 ? 'ဒိုမိန်းတွင် “-” သင်္ကေတ တစ်ခု' : 'ဒိုမိန်းတွင် “-” သင်္ကေတများ များခြင်း',
    );
  }
  if (labels.length >= 4) {
    issuesEn.push('too many parts in the domain');
    issuesMy.push('ဒိုမိန်းတွင် အပိုင်းများ များလွန်းခြင်း');
  }
  if (baitWords.length > 0) {
    const wordsEn = baitWords.map((word) => `“${word}”`).join(', ');
    const wordsMy = baitWords.map((word) => `“${word}”`).join('၊ ');
    issuesEn.push(`words often used in fake login pages (${wordsEn})`);
    issuesMy.push(`အတုအယောင် လော့ဂ်အင် စာမျက်နှာများတွင် သုံးလေ့ရှိသော စကားလုံးများ (${wordsMy})`);
  }

  return {
    suspicious: true,
    detailEn: `The sender domain “${domain}” has ${issuesEn.join(', ')}. Scammers often use addresses like this for fake emails.`,
    detailMy: `ပို့သူ ဒိုမိန်း “${domain}” တွင် ${issuesMy.join('၊ ')} တို့ ပါဝင်သည်။ လိမ်လည်သူများသည် ဤသို့ လိပ်စာများကို အတုအယောင် အီးမေးလ်များအတွက် မကြာခဏ သုံးကြသည်။`,
  };
}

function hasNonNegatedMatch(pattern: RegExp, text: string): boolean {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const regex = new RegExp(pattern.source, flags);
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match[0].length === 0) {
      regex.lastIndex += 1;
      continue;
    }
    const start = match.index;
    const clauseStart =
      Math.max(
        text.lastIndexOf('.', Math.max(0, start - 1)),
        text.lastIndexOf('!', Math.max(0, start - 1)),
        text.lastIndexOf('?', Math.max(0, start - 1)),
        text.lastIndexOf('\n', Math.max(0, start - 1)),
      ) + 1;
    const prefix = text.slice(clauseStart, start);
    const suffix = text.slice(regex.lastIndex, Math.min(text.length, regex.lastIndex + 14));
    const englishNegated = /\b(?:do not|don't|never|will not|won't|not ask(?: you)? to|no need to)\b/i.test(
      prefix,
    );
    const burmeseNegated =
      /(?:မပေး|မပို့|မပြော|မဖြည့်|မရိုက်ထည့်|မတင်ပြ|မအတည်ပြု)ပါနှင့်/.test(
        prefix + text.slice(start, regex.lastIndex) + suffix,
      );
    if (!englishNegated && !burmeseNegated) return true;
  }

  return false;
}

function hasUrgentVerificationRequest(text: string): boolean {
  const urgent = URGENT_EMAIL_RE.test(text) || URGENT_EMAIL_MY_RE.test(text);
  const verify = VERIFY_EMAIL_RE.test(text) || VERIFY_EMAIL_MY_RE.test(text);
  const account = ACCOUNT_EMAIL_RE.test(text) || ACCOUNT_EMAIL_MY_RE.test(text);
  return urgent && verify && account;
}

function hasPersonalInfoRequest(text: string): boolean {
  return PERSONAL_INFO_REQUEST_PATTERNS.some((pattern) => hasNonNegatedMatch(pattern, text));
}

function hasCredentialRequest(text: string): boolean {
  return CREDENTIAL_REQUEST_PATTERNS.some((pattern) => hasNonNegatedMatch(pattern, text));
}

function hasThreatLanguage(text: string): boolean {
  return THREAT_LANGUAGE_RE.test(text) || THREAT_LANGUAGE_MY_RE.test(text);
}

function buildSenderReason(assessment: SenderDomainAssessment): DetectionReason {
  return {
    id: 'email-sender-suspicious',
    weight: 24,
    label: 'Suspicious sender email address',
    labelMy: 'သံသယဖြစ်ဖွယ် ပို့သူ အီးမေးလ်လိပ်စာ',
    detail: assessment.detailEn,
    detailMy: assessment.detailMy,
    advice:
      'Check the sender address carefully, not just the name shown. Open the official app or type the official website yourself.',
    adviceMy:
      'ပြသထားသော အမည်ကိုသာ မကြည့်ဘဲ ပို့သူလိပ်စာကို သေချာစစ်ပါ။ တရားဝင် app ကို ဖွင့်ပါ သို့မဟုတ် တရားဝင် ဝက်ဘ်ဆိုက်အမည်ကို ကိုယ်တိုင် ရိုက်ထည့်ပါ။',
  };
}

function buildImpersonationReason(
  domain: string,
  organization: KnownOrganization | null,
): DetectionReason {
  if (organization) {
    return {
      id: 'email-impersonation',
      weight: 22,
      label: 'Sender may be impersonating a bank or organization',
      labelMy: 'ဘဏ် သို့မဟုတ် အဖွဲ့အစည်းအဖြစ် ဟန်ဆောင်နေနိုင်သည်',
      detail: `The sender name or address mentions “${organization.name}”, but “${domain}” is not its official email domain. Scammers copy trusted bank and company names in emails.`,
      detailMy: `ပို့သူအမည် သို့မဟုတ် လိပ်စာတွင် “${organization.name}” ဟု ဖော်ပြထားသော်လည်း “${domain}” သည် ၎င်း၏ တရားဝင် အီးမေးလ် ဒိုမိန်း မဟုတ်ပါ။ လိမ်လည်သူများသည် ယုံကြည်ရသော ဘဏ်နှင့် ကုမ္ပဏီအမည်များကို အီးမေးလ်များတွင် အတုယူကြသည်။`,
      advice:
        'Do not trust the sender name alone. Open the bank or organization’s official app or type its official website yourself, or call the number on your card or official app.',
      adviceMy:
        'ပို့သူအမည်ကိုသာ မယုံပါနှင့်။ ဘဏ် သို့မဟုတ် အဖွဲ့အစည်း၏ တရားဝင် app ကို ဖွင့်ပါ၊ တရားဝင် ဝက်ဘ်ဆိုက်အမည်ကို ကိုယ်တိုင် ရိုက်ထည့်ပါ၊ သို့မဟုတ် သင့်ကတ် သို့မဟုတ် တရားဝင် app ပေါ်က ဖုန်းနံပါတ်ကို ဖုန်းဆက်ပါ။',
    };
  }

  return {
    id: 'email-impersonation',
    weight: 22,
    label: 'Sender may be impersonating a bank or organization',
    labelMy: 'ဘဏ် သို့မဟုတ် အဖွဲ့အစည်းအဖြစ် ဟန်ဆောင်နေနိုင်သည်',
    detail: `The sender name or address claims to be from a bank or organization, but “${domain}” is not a known official domain. Scammers often pretend to be trusted organizations.`,
    detailMy: `ပို့သူအမည် သို့မဟုတ် လိပ်စာတွင် ဘဏ် သို့မဟုတ် အဖွဲ့အစည်းတစ်ခုမှ ဖြစ်သည်ဟု ဖော်ပြထားသော်လည်း “${domain}” သည် သိထားသော တရားဝင် ဒိုမိန်း မဟုတ်ပါ။ လိမ်လည်သူများသည် ယုံကြည်ရသော အဖွဲ့အစည်းများအဖြစ် မကြာခဏ ဟန်ဆောင်ကြသည်။`,
    advice:
      'Do not trust the sender name alone. Open the organization’s official app or website yourself, or call its official phone number.',
    adviceMy:
      'ပို့သူအမည်ကိုသာ မယုံပါနှင့်။ အဖွဲ့အစည်း၏ တရားဝင် app သို့မဟုတ် ဝက်ဘ်ဆိုက်ကို ကိုယ်တိုင် ဖွင့်ပါ၊ သို့မဟုတ် ၎င်း၏ တရားဝင် ဖုန်းနံပါတ်ကို ဖုန်းဆက်ပါ။',
  };
}

function buildUrgentVerificationReason(): DetectionReason {
  return {
    id: 'email-urgent-verification',
    weight: 16,
    label: 'Urgent account verification request',
    labelMy: 'အကောင့် အတည်ပြုရန် အရေးပေါ် တောင်းဆိုနေသည်',
    detail:
      'The email pushes you to verify or update your account right away. Fake bank emails use this to send you to a fake login page.',
    detailMy:
      'အီးမေးလ်သည် သင့်အကောင့်ကို ချက်ချင်း အတည်ပြုရန် သို့မဟုတ် အချက်အလက် ပြောင်းရန် တွန်းအားပေးနေသည်။ ဘဏ်အမည်ခံ အီးမေးလ်အတုများသည် သင့်ကို လော့ဂ်အင် စာမျက်နှာအတုသို့ ပို့ရန် ဤနည်းကို သုံးသည်။',
    advice:
      'Do not use the links or phone numbers in this email. Open the official app or type the official website yourself, then check your account.',
    adviceMy:
      'ဤအီးမေးလ်ထဲက လင့်ခ် သို့မဟုတ် ဖုန်းနံပါတ်ကို မသုံးပါနှင့်။ တရားဝင် app ကို ဖွင့်ပါ သို့မဟုတ် တရားဝင် ဝက်ဘ်ဆိုက်အမည်ကို ကိုယ်တိုင် ရိုက်ထည့်ပြီး သင့်အကောင့်ကို စစ်ပါ။',
  };
}

function buildPersonalInfoReason(): DetectionReason {
  return {
    id: 'email-personal-info',
    weight: 18,
    label: 'Asks for personal information',
    labelMy: 'ကိုယ်ရေးအချက်အလက် တောင်းနေသည်',
    detail:
      'The email asks for personal details such as your ID, address, phone number, or bank account. Real organizations rarely ask for these by email.',
    detailMy:
      'အီးမေးလ်သည် မှတ်ပုံတင်၊ နေရပ်လိပ်စာ၊ ဖုန်းနံပါတ် သို့မဟုတ် ဘဏ်အကောင့်ကဲ့သို့ ကိုယ်ရေးအချက်အလက်များကို တောင်းနေသည်။ တကယ့် အဖွဲ့အစည်းများသည် ဤအချက်အလက်များကို အီးမေးလ်ဖြင့် ဘယ်တော့မှ မတောင်းလေ့ရှိပါ။',
    advice:
      'Do not send personal information, ID photos, or bank details by email. Use the official app or call the official phone number.',
    adviceMy:
      'ကိုယ်ရေးအချက်အလက်၊ မှတ်ပုံတင်ပုံ သို့မဟုတ် ဘဏ်အချက်အလက်များကို အီးမေးလ်ဖြင့် မပို့ပါနှင့်။ တရားဝင် app ကို သုံးပါ သို့မဟုတ် တရားဝင် ဖုန်းနံပါတ်ကို ဖုန်းဆက်ပါ။',
  };
}

function buildCredentialReason(): DetectionReason {
  return {
    id: 'otp-request',
    weight: 25,
    label: 'Asks for your OTP, PIN, or password',
    labelMy: 'သင့် OTP၊ PIN သို့မဟုတ် စကားဝှက်ကို တောင်းနေသည်',
    detail: 'Real banks and real companies never ask you to send your OTP, PIN, or password.',
    detailMy:
      'တကယ့် ဘဏ်များနှင့် ကုမ္ပဏီများသည် သင့် OTP၊ PIN သို့မဟုတ် စကားဝှက်ကို ပေးပို့ရန် ဘယ်တော့မှ မတောင်းပါ။',
    advice: 'Never share your OTP code, PIN, or password. Even if the person says they are from your bank.',
    adviceMy:
      'OTP ကုဒ်၊ PIN သို့မဟုတ် စကားဝှက်ကို ဘယ်သူ့ကိုမှ မျှဝေပါနှင့်။ ဘဏ်မှ ဆက်သွယ်သူဟု ပြောသူကိုလည်း မျှဝေပါနှင့်။',
  };
}

function buildThreatLanguageReason(): DetectionReason {
  return {
    id: 'email-threat-language',
    weight: 14,
    label: 'Uses threatening or urgent language',
    labelMy: 'ခြိမ်းခြောက်သည့် သို့မဟုတ် အရေးပေါ် စကားလုံးများ သုံးထားသည်',
    detail:
      'The email threatens legal action, permanent closure, or losing access to scare you into acting quickly.',
    detailMy:
      'အီးမေးလ်သည် ဥပဒေအရ အရေးယူမည်၊ အပြီးတိုင် ပိတ်သိမ်းမည် သို့မဟုတ် အသုံးပြုခွင့် ဆုံးရှုံးမည်ဟု ခြိမ်းခြောက်ပြီး သင့်ကို အလျင်အမြန် လုပ်စေရန် ကြိုးစားနေသည်။',
    advice:
      'Do not let threats push you to click, pay, or share details. Check the claim through the organization’s official app or phone number.',
    adviceMy:
      'ခြိမ်းခြောက်ချက်ကြောင့် လင့်ခ်နှိပ်ရန်၊ ငွေပေးရန် သို့မဟုတ် အချက်အလက် မျှဝေရန် မလုပ်ပါနှင့်။ ပြောဆိုချက်ကို အဖွဲ့အစည်း၏ တရားဝင် app သို့မဟုတ် ဖုန်းနံပါတ်မှတစ်ဆင့် စစ်ပါ။',
  };
}

function buildUnexpectedOfferReason(): DetectionReason {
  return {
    id: 'email-unexpected-offer',
    weight: 18,
    label: 'Unexpected prize, job, or money promise',
    labelMy: 'မမျှော်လင့်သော ဆု၊ အလုပ် သို့မဟုတ် ငွေရမည့် ကမ်းလှမ်းချက်',
    detail:
      'The email promises a prize, job, loan, or fast profit you did not ask for. Scammers use exciting offers to get your details or money.',
    detailMy:
      'အီးမေးလ်သည် သင်မတောင်းဆိုခဲ့သော ဆု၊ အလုပ်၊ ချေးငွေ သို့မဟုတ် လျင်မြန်သော အမြတ်ငွေကို ကတိပေးနေသည်။ လိမ်လည်သူများသည် သင့်အချက်အလက် သို့မဟုတ် ငွေကို ရယူရန် စိတ်လှုပ်ရှားဖွယ် ကမ်းလှမ်းချက်များကို သုံးကြသည်။',
    advice:
      'Do not pay a fee or send details for an offer you did not ask for. Check the company through its official website or phone number first.',
    adviceMy:
      'သင်မတောင်းဆိုခဲ့သော ကမ်းလှမ်းချက်အတွက် ကြေးငွေမပေးပါနှင့်၊ အချက်အလက်မပို့ပါနှင့်။ ကုမ္ပဏီကို ၎င်း၏ တရားဝင် ဝက်ဘ်ဆိုက် သို့မဟုတ် ဖုန်းနံပါတ်မှတစ်ဆင့် အရင်စစ်ပါ။',
  };
}

export function analyzeEmail({ sender, subject, body }: EmailInput): ScanResult {
  const trimmedSender = sender.trim();
  const trimmedSubject = subject.trim();
  const trimmedBody = body.trim();

  const parsed = parseEmailSender(trimmedSender);
  const senderInfo: ParsedEmailSender = parsed.ok
    ? parsed.sender
    : {
        raw: trimmedSender,
        address: trimmedSender,
        localPart: '',
        domain: '',
        displayName: trimmedSender,
      };

  const senderTokens = [
    senderInfo.displayName,
    senderInfo.localPart.replace(/[._+-]+/g, ' '),
    senderInfo.domain.replace(/[.-]+/g, ' '),
  ]
    .filter(Boolean)
    .join(' ');
  const combinedForMessageRules = [senderTokens, trimmedSubject, trimmedBody]
    .filter(Boolean)
    .join('\n');
  const combinedAllFields = [trimmedSender, trimmedSubject, trimmedBody]
    .filter(Boolean)
    .join('\n');

  const reasons = new Map<string, DetectionReason>();
  const add = (reason: DetectionReason) => {
    if (!reasons.has(reason.id)) reasons.set(reason.id, reason);
  };
  const credentialRequested = hasCredentialRequest(combinedAllFields);

  // Existing message rules run across sender tokens, subject, and body.
  for (const reason of analyzeMessageReasons(combinedForMessageRules)) {
    // Existing SMS rules flag "do not share your password"; ignore that for email
    // unless there is a non-negated credential request in the email.
    if (reason.id === 'otp-request' && !credentialRequested) continue;
    add(reason);
  }

  if (senderInfo.domain) {
    const domainAssessment = assessSenderDomain(senderInfo);
    if (domainAssessment.suspicious) {
      add(buildSenderReason(domainAssessment));
    }

    const senderIdentity = normalizeIdentity(
      `${senderInfo.displayName} ${senderInfo.localPart} ${senderInfo.domain}`,
    );
    const impersonatedOrg = findImpersonatedOrganization(senderIdentity, senderInfo.domain);
    const claimsOrganization = GENERIC_ORG_CLAIM_RE.test(senderIdentity);

    if (impersonatedOrg) {
      add(buildImpersonationReason(senderInfo.domain, impersonatedOrg));
    } else if (
      claimsOrganization &&
      (domainAssessment.suspicious || FREE_MAIL_DOMAINS.has(senderInfo.domain))
    ) {
      add(buildImpersonationReason(senderInfo.domain, null));
    }
  }

  if (hasUrgentVerificationRequest(combinedAllFields)) {
    add(buildUrgentVerificationReason());
  }

  if (hasPersonalInfoRequest(combinedAllFields)) {
    add(buildPersonalInfoReason());
  }

  if (hasThreatLanguage(combinedAllFields)) {
    add(buildThreatLanguageReason());
  }

  const hasExistingOfferReason =
    reasons.has('prize-lure') ||
    reasons.has('job-lure') ||
    reasons.has('investment-lure') ||
    reasons.has('mm-prize');
  if (
    !hasExistingOfferReason &&
    (UNEXPECTED_OFFER_RE.test(combinedAllFields) ||
      UNEXPECTED_OFFER_MY_RE.test(combinedAllFields))
  ) {
    add(buildUnexpectedOfferReason());
  }

  const hasExistingOtpReason = reasons.has('otp-request') || reasons.has('mm-otp-request');
  if (!hasExistingOtpReason && credentialRequested) {
    add(buildCredentialReason());
  }

  const historyInput = `Email from ${
    senderInfo.displayName
      ? `${senderInfo.displayName} <${senderInfo.address}>`
      : senderInfo.address
  }: ${trimmedSubject}`;

  return finalizeScan({
    type: 'message',
    input: historyInput,
    reasons: Array.from(reasons.values()),
  });
}
