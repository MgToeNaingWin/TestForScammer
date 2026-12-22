import { CircleCheck, Clock, RotateCcw, ShieldAlert, TriangleAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { RiskLevel, ScanResult } from '../types';
import { RISK_LABELS } from '../lib/risk';
import { SCAN_TYPE_LABEL, formatTimestamp } from '../lib/format';
import { ScanTypeIcon } from './ScanTypeIcon';
import { primaryButtonClass } from './ui';

const LEVEL_UI: Record<
  RiskLevel,
  {
    Icon: LucideIcon;
    banner: string;
    iconCircle: string;
    message: string;
    note?: string;
    bar: string;
    text: string;
  }
> = {
  high: {
    Icon: ShieldAlert,
    banner: 'border-red-200 bg-red-50',
    iconCircle: 'bg-danger text-white',
    message: 'This has many clear scam warning signs.',
    bar: 'bg-danger',
    text: 'text-red-700',
  },
  suspicious: {
    Icon: TriangleAlert,
    banner: 'border-amber-200 bg-amber-50',
    iconCircle: 'bg-warn text-white',
    message: 'Be careful. Some things look strange.',
    bar: 'bg-warn',
    text: 'text-amber-700',
  },
  low: {
    Icon: CircleCheck,
    banner: 'border-green-200 bg-green-50',
    iconCircle: 'bg-safe text-white',
    message: 'We did not find clear scam signs.',
    note: 'This does not mean it is 100% safe. Check again before you pay, share details, or open links.',
    bar: 'bg-safe',
    text: 'text-green-700',
  },
};

interface ScanResultCardProps {
  result: ScanResult;
  thumbnail?: string;
  onCheckAnother: () => void;
}

export function ScanResultCard({ result, thumbnail, onCheckAnother }: ScanResultCardProps) {
  const ui = LEVEL_UI[result.riskLevel];

  return (
    <div className="animate-fade-up">
      {/* Status banner */}
      <div className={`flex items-start gap-4 rounded-2xl border p-4 sm:p-5 ${ui.banner}`}>
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${ui.iconCircle}`}>
          <ui.Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 className={`text-lg font-bold sm:text-xl ${ui.text}`}>{RISK_LABELS[result.riskLevel]}</h2>
          <p className="mt-0.5 text-[15px] leading-relaxed text-navy">{ui.message}</p>
          {ui.note && <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{ui.note}</p>}
        </div>
      </div>

      {/* What was checked */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <ScanTypeIcon type={result.type} className="h-4 w-4" />
          {SCAN_TYPE_LABEL[result.type]} check
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-4 w-4" />
          {formatTimestamp(result.timestamp)}
        </span>
        {result.meta?.dimensions && <span>{result.meta.dimensions}</span>}
      </div>

      {/* Image preview + prototype OCR transcript */}
      {result.type === 'image' && (
        <div className="mt-5 space-y-3">
          {thumbnail && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <img
                src={thumbnail}
                alt={`Checked image: ${result.input}`}
                className="mx-auto max-h-64 w-auto object-contain"
              />
            </div>
          )}
          {result.meta?.ocrNote && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-navy">Demo: text reading is simulated</p>
                <span className="rounded-full border border-amber-300 bg-white px-2 py-0.5 text-xs font-medium text-amber-800">
                  Demo
                </span>
              </div>
              {result.meta.ocrText ? (
                <p className="break-anywhere mt-2 whitespace-pre-wrap rounded-lg border border-amber-200/70 bg-white px-3 py-2.5 text-sm leading-relaxed text-navy">
                  {result.meta.ocrText}
                </p>
              ) : (
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  This demo did not read any text from this image.
                </p>
              )}
              <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{result.meta.ocrNote}</p>
            </div>
          )}
        </div>
      )}

      {/* Warning sign score */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm font-semibold text-navy">Warning sign score</h3>
          <p className="text-sm font-medium tabular-nums text-navy">
            <span className="text-2xl font-bold">{result.score}</span>
            <span className="text-slate-500"> / 100</span>
          </p>
        </div>
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full rounded-full ${ui.bar} transition-[width] duration-700 ease-out`}
            style={{ width: `${Math.max(4, result.score)}%` }}
          />
        </div>
        <p className="mt-2.5 text-[13px] leading-relaxed text-slate-500">
          This score adds up the warning signs listed below. It is a simple rule total. It is not a
          real AI prediction or a percent chance.
        </p>
      </section>

      {/* Warning signs */}
      <section className="mt-6">
        <h3 className="text-base font-semibold text-navy">Warning signs we found</h3>
        {result.reasons.length === 0 ? (
          <p className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm leading-relaxed text-green-800">
            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />
            We did not find any known warning signs.
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {result.reasons.map((reason) => (
              <li key={reason.id} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[15px] font-semibold text-navy">{reason.label}</p>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-600">
                    +{reason.weight} points
                  </span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{reason.detail}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* What to do next */}
      <section className="mt-6">
        <h3 className="text-base font-semibold text-navy">What to do next</h3>
        <ul className="mt-3 space-y-2.5">
          {result.recommendations.map((rec) => (
            <li key={rec} className="flex items-start gap-3 text-[15px] leading-relaxed text-slate-700">
              <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${ui.bar}`} />
              <span className="min-w-0">{rec}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-7 border-t border-slate-200 pt-5">
        <button type="button" onClick={onCheckAnother} className={`${primaryButtonClass} w-full sm:w-auto`}>
          <RotateCcw className="h-4 w-4" />
          Check Another Item
        </button>
      </div>
    </div>
  );
}
