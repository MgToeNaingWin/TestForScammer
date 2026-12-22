import type { DetectionReason, ScanResult } from '../types';
import { finalizeScan } from './risk';
import { analyzeUrlIndicators, extractUrls, hostOf } from './urlRules';

interface MessageRule {
  id: string;
  pattern: RegExp;
  weight: number;
  label: string;
  detail: string;
  advice?: string;
}

const OTP_ADVICE = 'Never share your OTP code, PIN, or password. Even if the person says they are from your bank.';
const BRAND_ADVICE =
  'Call your bank using the number on your bank card or in the official app. Do not use numbers or links from the message.';

const MESSAGE_RULES: MessageRule[] = [
  {
    id: 'otp-request',
    pattern: /\b(share|send|provide|enter|submit|tell|give|forward|type|reply with)\b[^.?!\n]{0,30}\b(otp|pin|password|passcode|cvv|verification code)\b/i,
    weight: 25,
    label: 'Asks for your OTP, PIN, or password',
    detail: 'Real banks and real companies never ask you to send your OTP, PIN, or password.',
    advice: OTP_ADVICE,
  },
  {
    id: 'otp-request',
    pattern: /\b(otp|pin|password|passcode|cvv)\b[^.?!\n]{0,25}\b(share|send|provide|enter|submit|tell|give|forward|reply)\b/i,
    weight: 25,
    label: 'Asks for your OTP, PIN, or password',
    detail: 'Real banks and real companies never ask you to send your OTP, PIN, or password.',
    advice: OTP_ADVICE,
  },
  {
    id: 'urgency',
    pattern: /\b(immediately|urgent(?:ly)?|act now|right now|asap|within \d+\s*(?:minutes?|hours?|days?)|last chance|final notice|expires? today|limited slots?|today only)\b/i,
    weight: 14,
    label: 'Tries to make you act fast',
    detail: 'Scammers push you to hurry so you do not stop and check.',
    advice: 'Slow down. Real banks and companies do not force you to act right away.',
  },
  {
    id: 'account-threat',
    pattern: /\b(locked|suspended|blocked|frozen|deactivated|restricted|terminated|disabled)\b|\b(?:account|card|wallet|profile|membership|service)\b[^.?!\n]{0,20}\b(?:will be|has been|is)\s+closed\b/i,
    weight: 14,
    label: 'Says your account is locked or in danger',
    detail: 'Fake account warnings scare you so you give away your details or codes.',
    advice: 'Check your account only in your bank’s official app or by calling their official hotline.',
  },
  {
    id: 'verify-request',
    pattern: /\b(verify|confirm|validate|reactivate|re-?verify)\b/i,
    weight: 10,
    label: 'Asks you to verify or confirm',
    detail: 'Scammers often ask you to “verify” to steal your account details or one-time codes.',
  },
  {
    id: 'prize-lure',
    pattern: /\b(congratulations?|you(?:'ve| have)? won|winner|prize|lucky draw|giveaway|free gift|claim (?:your|the) (?:prize|reward|gift)|reward|bonus)\b/i,
    weight: 20,
    label: 'Says you won a prize or reward',
    detail: '“You won” messages you did not expect are bait. They want your details, codes, or money.',
    advice: 'Do not pay money or send details to “get” a prize. You cannot win a prize you never joined.',
  },
  {
    id: 'job-lure',
    pattern: /(work from home|earn [\d,]+\s*(?:mmk|ks)?\s*(?:per day|daily|a day)|no experience (?:needed|required)|part[- ]time job|daily income|fast cash|easy money)/i,
    weight: 16,
    label: 'Promises easy work and fast money',
    detail: 'Fake job ads promise easy money and high daily pay. Then they ask you to pay a fee or do tasks.',
    advice: 'Check the job on the company’s official page. Never pay money to get a job.',
  },
  {
    id: 'investment-lure',
    pattern: /(guaranteed [^.?!\n]{0,20}profit|double your money|zero risk|risk[- ]free|\d{2,3}% (?:profit|return|per (?:day|week|month))|crypto(?:currency)? trading|forex|investment plan|trading plan)/i,
    weight: 16,
    label: 'Promises guaranteed profit',
    detail: 'Real investments are never “guaranteed”. Promises like this are a common scam.',
    advice: 'Check that the company is licensed. Never send money to an account you do not know.',
  },
  {
    id: 'money-request',
    pattern: /\b(send (?:money|funds|cash)|transfer (?:money|funds|ks|kyats?|\d)|deposit|pay now|pay a fee|payment of|processing fee|registration fee)\b/i,
    weight: 10,
    label: 'Asks you to send money or pay a fee',
    detail: 'Scammers often ask for a fee first, or ask you to send money to their account.',
    advice: 'Never send money or pay a fee to get a prize, job, refund, or loan.',
  },
  {
    id: 'generic-greeting',
    pattern: /\b(dear (?:customer|user|member|valued customer)|valued customer|dear sir\/madam)\b/i,
    weight: 6,
    label: 'Uses a general greeting, not your name',
    detail: 'Scam messages are sent to many people at once. So they often do not know your name.',
  },
  {
    id: 'authority',
    pattern: /\b(government|ministry|police|court|tax office|immigration|officer)\b/i,
    weight: 10,
    label: 'Says it is from the government or police',
    detail: 'Scammers pretend to be officials to scare you.',
    advice: 'Check the claim yourself. Find the office’s official phone number and call them.',
  },
  {
    id: 'brand-mention',
    pattern: /\b(kbz|kbzpay|kpay|cb\s?pay|aya\s?(?:bank|pay)|wave\s?money|wavepay|uab\s?pay|mpu)\b/i,
    weight: 8,
    label: 'Uses a bank or wallet name from Myanmar',
    detail: 'Scammers use the names of famous banks and wallets. A name alone does not mean the message is real.',
    advice: BRAND_ADVICE,
  },
  {
    id: 'offline-contact',
    pattern: /\b(telegram|whatsapp|viber)\b|(?:^|\s)@[a-z0-9_]{4,}\b/i,
    weight: 10,
    label: 'Asks you to chat on Telegram or WhatsApp',
    detail: 'Scammers like chat apps because accounts are anonymous and hard to trace.',
    advice: 'Do not keep chatting with strangers who move you to Telegram or WhatsApp.',
  },
  {
    id: 'qr-scan',
    pattern: /\b(scan (?:the |this )?qr|qr code|scan to)\b/i,
    weight: 8,
    label: 'Asks you to scan a QR code',
    detail: 'A QR code can hide a payment or a fake website. You cannot see where it goes.',
    advice: 'Never scan QR codes from strangers. Check the name before you pay.',
  },
  {
    id: 'phone-contact',
    pattern: /(?:\+?95|0)9[\s-]?\d{3}[\s-]?\d{4,6}\b/,
    weight: 6,
    label: 'Includes a phone number to call',
    detail: 'Scam offers often give a phone number to move you into a private chat.',
  },
  {
    id: 'mm-otp-request',
    pattern: /(?:OTP|စကားဝှက်|လျှို့ဝှက်နံပါတ်)[^\n]{0,30}(?:ပေး|ပြော|ပို့|ဖြည့်|ရိုက်ထည့်)|(?:ပေး|ပို့|ပြော)[^\n]{0,12}(?:OTP|စကားဝှက်|လျှို့ဝှက်နံပါတ်)/,
    weight: 25,
    label: 'Asks for OTP or password in Burmese',
    detail: 'Asking you to send an OTP (ကုဒ်) or password (စကားဝှက်) is a common sign of a scam.',
    advice: OTP_ADVICE,
  },
  {
    id: 'mm-urgency',
    pattern: /(ချက်ချင်း|အရေးပေါ်|ပိတ်သိမ်း|ပိတ်မည်|ဆိုင်းငံ့|ရပ်ဆိုင်း)/,
    weight: 14,
    label: 'Uses urgent words in Burmese',
    detail: 'Uses urgent words like “ချက်ချင်း” (right now) or “ပိတ်မည်” (will be closed) to scare you and make you hurry.',
  },
  {
    id: 'mm-prize',
    pattern: /(ဆုကြေး|ဆုငွေ|ကံထူး|လက်ဆောင်)/,
    weight: 20,
    label: 'Says you won a prize in Burmese',
    detail: '“ဆုကြေး” (prize) and “လက်ဆောင်” (gift) are common words in Burmese scam messages.',
    advice: 'Do not pay money or send details to “get” a prize. You cannot win a prize you never joined.',
  },
  {
    id: 'mm-money',
    pattern: /ငွေလွှဲ/,
    weight: 10,
    label: 'Mentions sending money (ငွေလွှဲ)',
    detail: 'Asking you to send money (ငွေလွှဲ) to an account you do not know is a main part of most local scams.',
    advice: 'Never send money to an account you cannot check by yourself.',
  },
];

export function analyzeMessageReasons(text: string): DetectionReason[] {
  const trimmed = text.trim();
  const reasons = new Map<string, DetectionReason>();

  for (const rule of MESSAGE_RULES) {
    if (rule.pattern.test(trimmed) && !reasons.has(rule.id)) {
      reasons.set(rule.id, {
        id: rule.id,
        label: rule.label,
        detail: rule.detail,
        weight: rule.weight,
        advice: rule.advice,
      });
    }
  }

  const urls = extractUrls(trimmed);
  if (urls.length > 0) {
    if (!reasons.has('link')) {
      reasons.set('link', {
        id: 'link',
        label: 'Has a web link',
        detail: 'The message has a link. It may lead to a fake login page or payment page.',
        weight: 8,
        advice: 'Do not tap links from unknown senders. Open the official app or website yourself.',
      });
    }
    const seenHosts = new Set<string>();
    for (const url of urls) {
      const host = hostOf(url);
      if (seenHosts.has(host)) continue;
      seenHosts.add(host);
      const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
      try {
        for (const urlReason of analyzeUrlIndicators(url, href)) {
          if (!reasons.has(urlReason.id)) reasons.set(urlReason.id, urlReason);
        }
      } catch {
        // Not a parseable URL — the link-presence signal above is enough.
      }
    }
  }

  return Array.from(reasons.values());
}

export function analyzeMessage(text: string): ScanResult {
  return finalizeScan({
    type: 'message',
    input: text.trim(),
    reasons: analyzeMessageReasons(text),
  });
}
