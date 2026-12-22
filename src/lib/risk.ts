import type { DetectionReason, RiskLevel, ScanMeta, ScanResult, ScanType } from '../types';

export const HIGH_THRESHOLD = 40;
export const SUSPICIOUS_THRESHOLD = 20;

export const RISK_LABELS: Record<RiskLevel, string> = {
  high: 'High Risk',
  suspicious: 'Be Careful',
  low: 'No Clear Scam Signs Found',
};

const LEVEL_ADVICE: Record<RiskLevel, string> = {
  high: 'Do not reply, call back, or tap links. Do not share personal or bank details with the sender.',
  suspicious:
    'This is not checked yet. Find the official phone number or app yourself and ask them. Do not use the number or link in this message.',
  low: 'We found no clear scam signs. Still be careful. Never share OTP codes, PINs, or passwords.',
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
  extra: string[] = [],
): string[] {
  const list: string[] = [LEVEL_ADVICE[level]];
  for (const reason of reasons) {
    if (reason.advice && !list.includes(reason.advice)) list.push(reason.advice);
  }
  if (level === 'high') {
    const followUp = 'If you already shared details or sent money, call your bank right away and change your passwords.';
    if (!list.includes(followUp)) list.push(followUp);
  }
  for (const note of extra) {
    if (!list.includes(note)) list.push(note);
  }
  return list.slice(0, 6);
}

interface FinalizeInput {
  type: ScanType;
  input: string;
  reasons: DetectionReason[];
  meta?: ScanMeta;
  extraRecommendations?: string[];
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
