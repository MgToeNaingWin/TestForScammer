import { CircleCheck, ShieldAlert, TriangleAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { RiskLevel } from '../types';
import { RISK_LABELS, RISK_LABELS_EN } from '../lib/risk';

const CONFIG: Record<RiskLevel, { className: string; Icon: LucideIcon }> = {
  high: { className: 'border-red-200 bg-red-50 text-red-700', Icon: ShieldAlert },
  suspicious: { className: 'border-amber-200 bg-amber-50 text-amber-800', Icon: TriangleAlert },
  low: { className: 'border-green-200 bg-green-50 text-green-700', Icon: CircleCheck },
};

export function RiskBadge({ level, size = 'md' }: { level: RiskLevel; size?: 'sm' | 'md' }) {
  const { className, Icon } = CONFIG[level];
  const sizing =
    size === 'sm'
      ? 'gap-1 px-2.5 py-0.5 text-xs'
      : 'gap-1.5 px-3 py-1 text-[13px]';
  return (
    <span
      lang="my"
      title={RISK_LABELS_EN[level]}
      className={`inline-flex shrink-0 items-center rounded-full border font-semibold ${className} ${sizing}`}
    >
      <Icon className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
      {RISK_LABELS[level]}
      <span className="sr-only"> ({RISK_LABELS_EN[level]})</span>
    </span>
  );
}
