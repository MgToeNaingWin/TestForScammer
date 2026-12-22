import type { DetectionReason, Recommendation, RiskLevel, ScanMeta, ScanResult, ScanType } from '../types';

export const HIGH_THRESHOLD = 40;
export const SUSPICIOUS_THRESHOLD = 20;

export const RISK_LABELS: Record<RiskLevel, string> = {
  high: 'အန္တရာယ်မြင့်',
  suspicious: 'သံသယဖြစ်ဖွယ်',
  low: 'သိသာထင်ရှားသော အန္တရာယ် မတွေ့ရှိပါ',
};

export const RISK_LABELS_EN: Record<RiskLevel, string> = {
  high: 'High Risk',
  suspicious: 'Suspicious',
  low: 'No Obvious Threat Detected',
};

export const NO_SIGNS_MY = 'သိသာထင်ရှားသော သတိပေးလက္ခဏာ မတွေ့ရှိပါ။';

const LEVEL_ADVICE: Record<RiskLevel, Recommendation> = {
  high: {
    en: 'Do not reply, call back, or tap links. Do not share personal or bank details with the sender.',
    my: 'ပြန်မဖြေပါနှင့်၊ ဖုန်းပြန်မဆက်ပါနှင့်၊ လင့်ခ်များကို မနှိပ်ပါနှင့်။ ပို့သူအား ကိုယ်ရေးအချက်အလက် သို့မဟုတ် ဘဏ်အချက်အလက် မမျှဝေပါနှင့်။',
  },
  suspicious: {
    en: 'This is not checked yet. Find the official phone number or app yourself and ask them. Do not use the number or link in this message.',
    my: 'ဤအရာကို အတည်ပြုထားခြင်း မရှိသေးပါ။ တရားဝင် ဖုန်းနံပါတ် သို့မဟုတ် app ကို ကိုယ်တိုင် ရှာပြီး မေးပါ။ ဤမက်ဆေ့ချ်ထဲက နံပါတ် သို့မဟုတ် လင့်ခ်ကို မသုံးပါနှင့်။',
  },
  low: {
    en: 'We found no clear scam signs. Still be careful. Never share OTP codes, PINs, or passwords.',
    my: 'ရှင်းလင်းသော လိမ်လည်မှု လက္ခဏာ မတွေ့ပါ။ ဒါပေမယ့် သတိထားပါ။ OTP ကုဒ်၊ PIN သို့မဟုတ် စကားဝှက်ကို ဘယ်တော့မှ မမျှဝေပါနှင့်။',
  },
};

export function riskLevelFromScore(score: number): RiskLevel {
  if (score >= HIGH_THRESHOLD) return 'high';
  if (score >= SUSPICIOUS_THRESHOLD) return 'suspicious';
  return 'low';
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `scan-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function buildRecommendations(
  level: RiskLevel,
  reasons: DetectionReason[],
  extra: Recommendation[] = [],
): Recommendation[] {
  const list: Recommendation[] = [LEVEL_ADVICE[level]];
  const push = (item: Recommendation) => {
    if (!list.some((existing) => existing.en === item.en)) list.push(item);
  };
  for (const reason of reasons) {
    if (reason.advice) {
      push({ en: reason.advice, my: reason.adviceMy ?? reason.advice });
    }
  }
  if (level === 'high') {
    push({
      en: 'If you already shared details or sent money, call your bank right away and change your passwords.',
      my: 'အချက်အလက် မျှဝေပြီး သို့မဟုတ် ငွေလွှဲပြီးပါက သင့်ဘဏ်ကို ချက်ချင်း ဖုန်းဆက်ပြီး စကားဝှက်များကို ပြောင်းပါ။',
    });
  }
  for (const note of extra) push(note);
  return list.slice(0, 6);
}

interface FinalizeInput {
  type: ScanType;
  input: string;
  reasons: DetectionReason[];
  meta?: ScanMeta;
  extraRecommendations?: Recommendation[];
}

export function finalizeScan({ type, input, reasons, meta, extraRecommendations }: FinalizeInput): ScanResult {
  const sorted = [...reasons].sort((a, b) => b.weight - a.weight);
  const score = Math.min(100, sorted.reduce((sum, reason) => sum + reason.weight, 0));
  const riskLevel = riskLevelFromScore(score);
  return {
    id: createId(),
    type,
    input,
    riskLevel,
    score,
    reasons: sorted,
    recommendations: buildRecommendations(riskLevel, sorted, extraRecommendations),
    timestamp: Date.now(),
    meta,
  };
}
