import type { DetectionReason, ScanResult } from '../types';
import { finalizeScan } from './risk';
import { analyzeUrlIndicators, extractUrls, hostOf } from './urlRules';

interface MessageRule {
  id: string;
  pattern: RegExp;
  weight: number;
  label: string;
  labelMy: string;
  detail: string;
  detailMy: string;
  advice?: string;
  adviceMy?: string;
}

const OTP_ADVICE = 'Never share your OTP code, PIN, or password. Even if the person says they are from your bank.';
const OTP_ADVICE_MY = 'OTP ကုဒ်၊ PIN သို့မဟုတ် စကားဝှက်ကို ဘယ်သူ့ကိုမှ မျှဝေပါနှင့်။ ဘဏ်မှ ဆက်သွယ်သူဟု ပြောသူကိုလည်း မျှဝေပါနှင့်။';
const BRAND_ADVICE =
  'Call your bank using the number on your bank card or in the official app. Do not use numbers or links from the message.';
const BRAND_ADVICE_MY =
  'ဘဏ်ကို ဆက်သွယ်ရန် သင့်ဘဏ်ကတ်ပေါ်က ဖုန်းနံပါတ် သို့မဟုတ် တရားဝင် app ကိုသာ သုံးပါ။ မက်ဆေ့ချ်ထဲက နံပါတ် သို့မဟုတ် လင့်ခ်ကို မသုံးပါနှင့်။';

const MESSAGE_RULES: MessageRule[] = [
  {
    id: 'otp-request',
    pattern: /\b(share|send|provide|enter|submit|tell|give|forward|type|reply with)\b[^.?!\n]{0,30}\b(otp|pin|password|passcode|cvv|verification code)\b/i,
    weight: 25,
    label: 'Asks for your OTP, PIN, or password',
    labelMy: 'သင့် OTP၊ PIN သို့မဟုတ် စကားဝှက်ကို တောင်းနေသည်',
    detail: 'Real banks and real companies never ask you to send your OTP, PIN, or password.',
    detailMy: 'တကယ့် ဘဏ်များနှင့် ကုမ္ပဏီများသည် သင့် OTP၊ PIN သို့မဟုတ် စကားဝှက်ကို ပေးပို့ရန် ဘယ်တော့မှ မတောင်းပါ။',
    advice: OTP_ADVICE,
    adviceMy: OTP_ADVICE_MY,
  },
  {
    id: 'otp-request',
    pattern: /\b(otp|pin|password|passcode|cvv)\b[^.?!\n]{0,25}\b(share|send|provide|enter|submit|tell|give|forward|reply)\b/i,
    weight: 25,
    label: 'Asks for your OTP, PIN, or password',
    labelMy: 'သင့် OTP၊ PIN သို့မဟုတ် စကားဝှက်ကို တောင်းနေသည်',
    detail: 'Real banks and real companies never ask you to send your OTP, PIN, or password.',
    detailMy: 'တကယ့် ဘဏ်များနှင့် ကုမ္ပဏီများသည် သင့် OTP၊ PIN သို့မဟုတ် စကားဝှက်ကို ပေးပို့ရန် ဘယ်တော့မှ မတောင်းပါ။',
    advice: OTP_ADVICE,
    adviceMy: OTP_ADVICE_MY,
  },
  {
    id: 'urgency',
    pattern: /\b(immediately|urgent(?:ly)?|act now|right now|asap|within \d+\s*(?:minutes?|hours?|days?)|last chance|final notice|expires? today|limited slots?|today only)\b/i,
    weight: 14,
    label: 'Tries to make you act fast',
    labelMy: 'ချက်ချင်း လုပ်ခိုင်းနေသည်',
    detail: 'Scammers push you to hurry so you do not stop and check.',
    detailMy: 'လိမ်လည်သူများက သင်ရပ်ပြီး မစစ်ဆေးနိုင်အောင် အလျင်အမြန် လုပ်ခိုင်းပါသည်။',
    advice: 'Slow down. Real banks and companies do not force you to act right away.',
    adviceMy: 'အေးအေးဆေးဆေး စဉ်းစားပါ။ တကယ့် ဘဏ်နှင့် ကုမ္ပဏီများသည် ချက်ချင်း လုပ်ရမည်ဟု မတွန်းအားပေးပါ။',
  },
  {
    id: 'account-threat',
    pattern: /\b(locked|suspended|blocked|frozen|deactivated|restricted|terminated|disabled)\b|\b(?:account|card|wallet|profile|membership|service)\b[^.?!\n]{0,20}\b(?:will be|has been|is)\s+closed\b/i,
    weight: 14,
    label: 'Says your account is locked or in danger',
    labelMy: 'သင့်အကောင့် ပိတ်ထားသည် သို့မဟုတ် အန္တရာယ်ရှိသည်ဟု ပြောနေသည်',
    detail: 'Fake account warnings scare you so you give away your details or codes.',
    detailMy: 'အကောင့် သတိပေးချက် အတုများက သင့်ကို ကြောက်စေပြီး အချက်အလက် သို့မဟုတ် ကုဒ်များ ပေးစေရန် လုပ်ပါသည်။',
    advice: 'Check your account only in your bank’s official app or by calling their official hotline.',
    adviceMy: 'သင့်အကောင့်ကို ဘဏ်၏ တရားဝင် app ထဲတွင် သို့မဟုတ် တရားဝင် ဟော့လိုင်းကို ဖုန်းဆက်၍သာ စစ်ပါ။',
  },
  {
    id: 'verify-request',
    pattern: /\b(verify|confirm|validate|reactivate|re-?verify)\b/i,
    weight: 10,
    label: 'Asks you to verify or confirm',
    labelMy: 'အတည်ပြုပေးရန် တောင်းနေသည်',
    detail: 'Scammers often ask you to “verify” to steal your account details or one-time codes.',
    detailMy: 'လိမ်လည်သူများသည် သင့်အကောင့် အချက်အလက် သို့မဟုတ် တစ်ကြိမ်သုံး ကုဒ်များ ရယူရန် “အတည်ပြုပါ” ဟု မကြာခဏ တောင်းပါသည်။',
  },
  {
    id: 'prize-lure',
    pattern: /\b(congratulations?|you(?:'ve| have)? won|winner|prize|lucky draw|giveaway|free gift|claim (?:your|the) (?:prize|reward|gift)|reward|bonus)\b/i,
    weight: 20,
    label: 'Says you won a prize or reward',
    labelMy: 'ဆု သို့မဟုတ် ဆုလာဘ် ရသည်ဟု ပြောနေသည်',
    detail: '“You won” messages you did not expect are bait. They want your details, codes, or money.',
    detailMy: 'မမျှော်လင့်ဘဲ ရလာသော “သင်ဆုရပြီ” မက်ဆေ့ချ်များသည် ဖမ်းစားရန် မျှားချိတ်ဖြစ်သည်။ သင့်အချက်အလက်၊ ကုဒ် သို့မဟုတ် ငွေကို လိုချင်သည်။',
    advice: 'Do not pay money or send details to “get” a prize. You cannot win a prize you never joined.',
    adviceMy: 'ဆုကို “ရယူရန်” ငွေမပေးပါနှင့်၊ အချက်အလက်မပို့ပါနှင့်။ သင်မပါဝင်ခဲ့သော ဆုကို ဘယ်တော့မှ မရနိုင်ပါ။',
  },
  {
    id: 'job-lure',
    pattern: /(work from home|earn [\d,]+\s*(?:mmk|ks)?\s*(?:per day|daily|a day)|no experience (?:needed|required)|part[- ]time job|daily income|fast cash|easy money)/i,
    weight: 16,
    label: 'Promises easy work and fast money',
    labelMy: 'လွယ်ကူသော အလုပ်နှင့် လျင်မြန်စွာ ငွေရနိုင်မည်ဟု ကတိပေးနေသည်',
    detail: 'Fake job ads promise easy money and high daily pay. Then they ask you to pay a fee or do tasks.',
    detailMy: 'အလုပ်ခေါ်စာ အတုများသည် လွယ်ကူစွာ ငွေရမည်၊ နေ့စဉ် လစာမြင့်မည်ဟု ကတိပေးသည်။ ထို့နောက် ကြေးငွေတောင်းသည် သို့မဟုတ် အလုပ်များ လုပ်ခိုင်းသည်။',
    advice: 'Check the job on the company’s official page. Never pay money to get a job.',
    adviceMy: 'အလုပ်ကို ကုမ္ပဏီ၏ တရားဝင် စာမျက်နှာတွင် စစ်ပါ။ အလုပ်ရရန် ငွေဘယ်တော့မှ မပေးပါနှင့်။',
  },
  {
    id: 'investment-lure',
    pattern: /(guaranteed [^.?!\n]{0,20}profit|double your money|zero risk|risk[- ]free|\d{2,3}% (?:profit|return|per (?:day|week|month))|crypto(?:currency)? trading|forex|investment plan|trading plan)/i,
    weight: 16,
    label: 'Promises guaranteed profit',
    labelMy: 'အမြတ်ငွေ သေချာရမည်ဟု ကတိပေးနေသည်',
    detail: 'Real investments are never “guaranteed”. Promises like this are a common scam.',
    detailMy: 'တကယ့် ရင်းနှီးမြှုပ်နှံမှုများသည် “သေချာ” မရနိုင်ပါ။ ဤသို့ ကတိပေးခြင်းသည် မကြာခဏ တွေ့ရသော လိမ်လည်မှု ဖြစ်သည်။',
    advice: 'Check that the company is licensed. Never send money to an account you do not know.',
    adviceMy: 'ကုမ္ပဏီသည် လိုင်စင်ရှိမရှိ စစ်ပါ။ သင်မသိသော အကောင့်သို့ ငွေဘယ်တော့မှ မလွှဲပါနှင့်။',
  },
  {
    id: 'money-request',
    pattern: /\b(send (?:money|funds|cash)|transfer (?:money|funds|ks|kyats?|\d)|deposit|pay now|pay a fee|payment of|processing fee|registration fee)\b/i,
    weight: 10,
    label: 'Asks you to send money or pay a fee',
    labelMy: 'ငွေလွှဲရန် သို့မဟုတ် ကြေးငွေပေးရန် တောင်းနေသည်',
    detail: 'Scammers often ask for a fee first, or ask you to send money to their account.',
    detailMy: 'လိမ်လည်သူများသည် မကြာခဏ အရင်ဆုံး ကြေးငွေတောင်းသည်၊ သို့မဟုတ် သူတို့အကောင့်သို့ ငွေလွှဲခိုင်းသည်။',
    advice: 'Never send money or pay a fee to get a prize, job, refund, or loan.',
    adviceMy: 'ဆု၊ အလုပ်၊ ငွေပြန်အမ်းမှု သို့မဟုတ် ချေးငွေ ရရန် ငွေမလွှဲပါနှင့်၊ ကြေးငွေမပေးပါနှင့်။',
  },
  {
    id: 'generic-greeting',
    pattern: /\b(dear (?:customer|user|member|valued customer)|valued customer|dear sir\/madam)\b/i,
    weight: 6,
    label: 'Uses a general greeting, not your name',
    labelMy: 'သင့်နာမည်မဟုတ်ဘဲ ယေဘုယျ နှုတ်ဆက်စကား သုံးထားသည်',
    detail: 'Scam messages are sent to many people at once. So they often do not know your name.',
    detailMy: 'လိမ်လည်မှု မက်ဆေ့ချ်များကို လူအများထံ တစ်ပြိုင်နက် ပို့သည်။ ထို့ကြောင့် သင့်နာမည်ကို မသိကြပါ။',
  },
  {
    id: 'authority',
    pattern: /\b(government|ministry|police|court|tax office|immigration|officer)\b/i,
    weight: 10,
    label: 'Says it is from the government or police',
    labelMy: 'အစိုးရ သို့မဟုတ် ရဲမှ ဖြစ်သည်ဟု ပြောနေသည်',
    detail: 'Scammers pretend to be officials to scare you.',
    detailMy: 'လိမ်လည်သူများသည် သင့်ကို ကြောက်စေရန် အရာရှိများအဖြစ် ဟန်ဆောင်ပါသည်။',
    advice: 'Check the claim yourself. Find the office’s official phone number and call them.',
    adviceMy: 'ပြောဆိုချက်ကို ကိုယ်တိုင် စစ်ပါ။ ရုံး၏ တရားဝင် ဖုန်းနံပါတ်ကို ရှာ၍ ဖုန်းဆက်ပါ။',
  },
  {
    id: 'brand-mention',
    pattern: /\b(kbz|kbzpay|kpay|cb\s?pay|aya\s?(?:bank|pay)|wave\s?money|wavepay|uab\s?pay|mpu)\b/i,
    weight: 8,
    label: 'Uses a bank or wallet name from Myanmar',
    labelMy: 'မြန်မာ့ ဘဏ် သို့မဟုတ် ငွေပေးချေမှု app အမည် သုံးထားသည်',
    detail: 'Scammers use the names of famous banks and wallets. A name alone does not mean the message is real.',
    detailMy: 'လိမ်လည်သူများသည် ကျော်ကြားသော ဘဏ်နှင့် ငွေပေးချေမှု app များ၏ အမည်ကို သုံးသည်။ အမည်ပါရုံနှင့် မက်ဆေ့ချ်က တကယ်ဟု မဆိုနိုင်ပါ။',
    advice: BRAND_ADVICE,
    adviceMy: BRAND_ADVICE_MY,
  },
  {
    id: 'offline-contact',
    pattern: /\b(telegram|whatsapp|viber)\b|(?:^|\s)@[a-z0-9_]{4,}\b/i,
    weight: 10,
    label: 'Asks you to chat on Telegram or WhatsApp',
    labelMy: 'Telegram သို့မဟုတ် WhatsApp တွင် ချတ်ရန် ခေါ်နေသည်',
    detail: 'Scammers like chat apps because accounts are anonymous and hard to trace.',
    detailMy: 'ချတ် app များတွင် အကောင့်များ အမည်မသိ ဖြစ်ပြီး ရှာဖွေရ ခက်သောကြောင့် လိမ်လည်သူများ နှစ်သက်ကြသည်။',
    advice: 'Do not keep chatting with strangers who move you to Telegram or WhatsApp.',
    adviceMy: 'Telegram သို့မဟုတ် WhatsApp သို့ ခေါ်သွားသော သူစိမ်းများနှင့် ဆက်ပြီး ချတ်မလုပ်ပါနှင့်။',
  },
  {
    id: 'qr-scan',
    pattern: /\b(scan (?:the |this )?qr|qr code|scan to)\b/i,
    weight: 8,
    label: 'Asks you to scan a QR code',
    labelMy: 'QR ကုဒ် စကင်ဖတ်ရန် တောင်းနေသည်',
    detail: 'A QR code can hide a payment or a fake website. You cannot see where it goes.',
    detailMy: 'QR ကုဒ်တွင် ငွေပေးချေမှု သို့မဟုတ် ဝက်ဘ်ဆိုက် အတုကို ဖုံးကွယ်ထားနိုင်သည်။ ဘယ်သို့ သွားသည်ကို မမြင်နိုင်ပါ။',
    advice: 'Never scan QR codes from strangers. Check the name before you pay.',
    adviceMy: 'သူစိမ်းများ၏ QR ကုဒ်ကို ဘယ်တော့မှ မစကင်ပါနှင့်။ ငွေမပေးခင် အမည်ကို စစ်ပါ။',
  },
  {
    id: 'phone-contact',
    pattern: /(?:\+?95|0)9[\s-]?\d{3}[\s-]?\d{4,6}\b/,
    weight: 6,
    label: 'Includes a phone number to call',
    labelMy: 'ဖုန်းဆက်ရန် နံပါတ် ပါရှိသည်',
    detail: 'Scam offers often give a phone number to move you into a private chat.',
    detailMy: 'လိမ်လည်မှု ကမ်းလှမ်းချက်များတွင် သီးသန့် စကားပြောရန် ဖုန်းနံပါတ် ပေးလေ့ရှိသည်။',
  },
  {
    id: 'mm-otp-request',
    pattern: /(?:OTP|စကားဝှက်|လျှို့ဝှက်နံပါတ်)[^\n]{0,30}(?:ပေး|ပြော|ပို့|ဖြည့်|ရိုက်ထည့်)|(?:ပေး|ပို့|ပြော)[^\n]{0,12}(?:OTP|စကားဝှက်|လျှို့ဝှက်နံပါတ်)/,
    weight: 25,
    label: 'Asks for OTP or password in Burmese',
    labelMy: 'မြန်မာလိုဖြင့် OTP သို့မဟုတ် စကားဝှက် တောင်းနေသည်',
    detail: 'Asking you to send an OTP (ကုဒ်) or password (စကားဝှက်) is a common sign of a scam.',
    detailMy: 'OTP (ကုဒ်) သို့မဟုတ် စကားဝှက်ကို ပို့ပေးရန် တောင်းခြင်းသည် လိမ်လည်မှု၏ သာမန် လက္ခဏာ ဖြစ်သည်။',
    advice: OTP_ADVICE,
    adviceMy: OTP_ADVICE_MY,
  },
  {
    id: 'mm-urgency',
    pattern: /(ချက်ချင်း|အရေးပေါ်|ပိတ်သိမ်း|ပိတ်မည်|ဆိုင်းငံ့|ရပ်ဆိုင်း)/,
    weight: 14,
    label: 'Uses urgent words in Burmese',
    labelMy: 'မြန်မာလိုဖြင့် အရေးပေါ် စကားလုံးများ သုံးထားသည်',
    detail: 'Uses urgent words like “ချက်ချင်း” (right now) or “ပိတ်မည်” (will be closed) to scare you and make you hurry.',
    detailMy: '“ချက်ချင်း” သို့မဟုတ် “ပိတ်မည်” ကဲ့သို့ အရေးပေါ် စကားလုံးများကို သင့်ကို ကြောက်စေပြီး အလျင်အမြန် လုပ်စေရန် သုံးထားသည်။',
  },
  {
    id: 'mm-prize',
    pattern: /(ဆုကြေး|ဆုငွေ|ကံထူး|လက်ဆောင်)/,
    weight: 20,
    label: 'Says you won a prize in Burmese',
    labelMy: 'မြန်မာလိုဖြင့် ဆုရသည်ဟု ပြောနေသည်',
    detail: '“ဆုကြေး” (prize) and “လက်ဆောင်” (gift) are common words in Burmese scam messages.',
    detailMy: '“ဆုကြေး” နှင့် “လက်ဆောင်” တို့သည် မြန်မာ လိမ်လည်မှု မက်ဆေ့ချ်များတွင် မကြာခဏ ပါဝင်သည်။',
    advice: 'Do not pay money or send details to “get” a prize. You cannot win a prize you never joined.',
    adviceMy: 'ဆုကို “ရယူရန်” ငွေမပေးပါနှင့်၊ အချက်အလက်မပို့ပါနှင့်။ သင်မပါဝင်ခဲ့သော ဆုကို ဘယ်တော့မှ မရနိုင်ပါ။',
  },
  {
    id: 'mm-money',
    pattern: /ငွေလွှဲ/,
    weight: 10,
    label: 'Mentions sending money (ငွေလွှဲ)',
    labelMy: 'ငွေလွှဲခြင်းအကြောင်း ဖော်ပြထားသည်',
    detail: 'Asking you to send money (ငွေလွှဲ) to an account you do not know is a main part of most local scams.',
    detailMy: 'သင်မသိသော အကောင့်သို့ ငွေလွှဲရန် တောင်းခြင်းသည် ပြည်တွင်း လိမ်လည်မှု အများစု၏ အဓိက အစိတ်အပိုင်း ဖြစ်သည်။',
    advice: 'Never send money to an account you cannot check by yourself.',
    adviceMy: 'ကိုယ်တိုင် စစ်မရနိုင်သော အကောင့်သို့ ငွေဘယ်တော့မှ မလွှဲပါနှင့်။',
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
        labelMy: rule.labelMy,
        detail: rule.detail,
        detailMy: rule.detailMy,
        weight: rule.weight,
        advice: rule.advice,
        adviceMy: rule.adviceMy,
      });
    }
  }

  const urls = extractUrls(trimmed);
  if (urls.length > 0) {
    if (!reasons.has('link')) {
      reasons.set('link', {
        id: 'link',
        label: 'Has a web link',
        labelMy: 'ဝက်ဘ်လင့်ခ် ပါရှိသည်',
        detail: 'The message has a link. It may lead to a fake login page or payment page.',
        detailMy: 'မက်ဆေ့ချ်တွင် လင့်ခ်ပါသည်။ ၎င်းသည် အတုအယောင် လော့ဂ်အင် စာမျက်နှာ သို့မဟုတ် ငွေပေးချေမှု စာမျက်နှာသို့ သွားနိုင်သည်။',
        weight: 8,
        advice: 'Do not tap links from unknown senders. Open the official app or website yourself.',
        adviceMy: 'မသိသော ပို့သူများ၏ လင့်ခ်ကို မနှိပ်ပါနှင့်။ တရားဝင် app သို့မဟုတ် ဝက်ဘ်ဆိုက်ကို ကိုယ်တိုင် ဖွင့်ပါ။',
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
