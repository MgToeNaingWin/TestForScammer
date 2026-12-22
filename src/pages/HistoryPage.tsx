import { useState } from 'react';
import { History, ScanSearch, ShieldCheck, Trash2 } from 'lucide-react';
import type { HistoryEntry } from '../types';
import { SCAN_TYPE_LABEL, formatTimestamp } from '../lib/format';
import { RiskBadge } from '../components/RiskBadge';
import { SCAN_TYPE_STYLES, ScanTypeIcon } from '../components/ScanTypeIcon';
import { cardClass, primaryButtonClass, secondaryButtonClass } from '../components/ui';

interface HistoryPageProps {
  history: HistoryEntry[];
  onClear: () => void;
  onGoScan: () => void;
}

export function HistoryPage({ history, onClear, onGoScan }: HistoryPageProps) {
  const [confirming, setConfirming] = useState(false);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">Scan History</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
            Your recent checks on this device. Newest first.
          </p>
        </div>
        {history.length > 0 && !confirming && (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className={`${secondaryButtonClass} px-4 py-2 text-sm`}
          >
            <Trash2 className="h-4 w-4" />
            Clear history
          </button>
        )}
      </div>

      {confirming && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-sm font-medium text-red-800">Clear all history? You cannot undo this.</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onClear();
                setConfirming(false);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-danger px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
            >
              <Trash2 className="h-4 w-4" />
              Yes, clear all
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className={`${secondaryButtonClass} px-4 py-2 text-sm`}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {history.length === 0 ? (
        <div className={`${cardClass} mt-6 flex flex-col items-center px-6 py-12 text-center`}>
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-brand">
            <History className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-navy">No checks yet</h2>
          <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-600">
            When you check a message, link, or image, it will show up here on this device.
          </p>
          <button type="button" onClick={onGoScan} className={`${primaryButtonClass} mt-5`}>
            <ScanSearch className="h-4 w-4" />
            Check Now
          </button>
        </div>
      ) : (
        <ul className={`${cardClass} mt-6 divide-y divide-slate-100 overflow-hidden`}>
          {history.map((entry) => (
            <li key={entry.id} className="flex items-start gap-3.5 px-4 py-3.5 sm:px-5">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${SCAN_TYPE_STYLES[entry.type]}`}
              >
                <ScanTypeIcon type={entry.type} className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-anywhere line-clamp-2 text-[15px] font-medium leading-snug text-navy">
                  {entry.preview}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                  <RiskBadge level={entry.riskLevel} size="sm" />
                  <span className="text-[13px] text-slate-500">
                    {SCAN_TYPE_LABEL[entry.type]} · {formatTimestamp(entry.timestamp)}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-[13px] leading-relaxed text-slate-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
        <p>
          <span className="font-semibold text-navy">Your privacy:</span> your history stays in this
          browser only. We never save full messages or email bodies. We only keep a short preview,
          and we hide long numbers like OTP codes.
        </p>
      </div>
    </div>
  );
}
