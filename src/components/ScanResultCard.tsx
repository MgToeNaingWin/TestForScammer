import { CircleCheck, Clock, RotateCcw, ShieldAlert, TriangleAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { RiskLevel, ScanResult, ScanType } from '../types';
import { NO_SIGNS_MY, RISK_LABELS } from '../lib/risk';
import { formatTimestampMy } from '../lib/format';
import { ScanTypeIcon } from './ScanTypeIcon';
import { ScamGuard } from './ScamGuard';
import { ScamGuardAudioPlayer } from './ScamGuardAudioPlayer';
import { buildNextStepsSpeech, buildWarningSignsSpeech } from '../lib/speechText';
import { primaryButtonClass } from './ui';

const SCAN_TYPE_LABEL_MY: Record<ScanType, string> = {
  message: 'မက်ဆေ့ချ် စစ်ဆေးမှု',
  url: 'လင့်ခ် စစ်ဆေးမှု',
  image: 'ပုံ စစ်ဆေးမှု',
};

const LEVEL_UI: Record<
  RiskLevel,
  {
    Icon: LucideIcon;
    banner: string;
    iconCircle: string;
    messageMy: string;
    noteMy?: string;
    bar: string;
    text: string;
  }
> = {
  high: {
    Icon: ShieldAlert,
    banner: 'border-red-200 bg-red-50',
    iconCircle: 'bg-danger text-white',
    messageMy: 'ဤအရာတွင် လိမ်လည်မှု ဖြစ်နိုင်သည့် သတိပေးလက္ခဏာများ အများအပြား တွေ့ရှိထားသည်။',
    bar: 'bg-danger',
    text: 'text-red-700',
  },
  suspicious: {
    Icon: TriangleAlert,
    banner: 'border-amber-200 bg-amber-50',
    iconCircle: 'bg-warn text-white',
    messageMy: 'သတိထားပါ။ ပုံမှန်မဟုတ်သည့် အချက်အချို့ တွေ့ရှိထားသည်။',
    bar: 'bg-warn',
    text: 'text-amber-700',
  },
  low: {
    Icon: CircleCheck,
    banner: 'border-green-200 bg-green-50',
    iconCircle: 'bg-safe text-white',
    messageMy: 'သိသာထင်ရှားသော လိမ်လည်မှု လက္ခဏာ မတွေ့ရှိပါ။',
    noteMy:
      'ဤသည်မှာ ၁၀၀% လုံခြုံသည်ဟု မဆိုလိုပါ။ ငွေမပေးခင်၊ အချက်အလက်မမျှဝေခင် သို့မဟုတ် လင့်ခ်မဖွင့်ခင် ထပ်မံစစ်ဆေးပါ။',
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
  const warningSpeech = buildWarningSignsSpeech(result.reasons);
  const nextStepsSpeech = buildNextStepsSpeech(result.recommendations);

  return (
    <div className="animate-fade-up">
      {/* Status banner */}
      <div className={`flex items-start gap-4 rounded-2xl border p-4 sm:p-5 ${ui.banner}`}>
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${ui.iconCircle}`}>
          <ui.Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 lang="my" className={`text-lg font-bold sm:text-xl ${ui.text}`}>
            {RISK_LABELS[result.riskLevel]}
          </h2>
          <p lang="my" className="break-anywhere mt-1.5 text-[15px] leading-relaxed text-navy">
            {ui.messageMy}
          </p>
          {ui.noteMy && (
            <p lang="my" className="break-anywhere mt-1.5 text-sm leading-relaxed text-slate-600">
              {ui.noteMy}
            </p>
          )}
        </div>
      </div>

      {/* What was checked */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-slate-500">
        <span lang="my" className="inline-flex items-center gap-1.5">
          <ScanTypeIcon type={result.type} className="h-4 w-4" />
          {SCAN_TYPE_LABEL_MY[result.type]}
        </span>
        <span lang="my" className="inline-flex items-center gap-1.5">
          <Clock className="h-4 w-4" />
          {formatTimestampMy(result.timestamp)}
        </span>
        {result.meta?.dimensions && (
          <span lang="my">ပုံအရွယ်အစား {result.meta.dimensions}</span>
        )}
      </div>

      {/* Image preview + prototype OCR transcript */}
      {result.type === 'image' && (
        <div className="mt-5 space-y-3">
          {thumbnail && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <img
                src={thumbnail}
                alt={`စစ်ဆေးထားသောပုံ - ${result.input}`}
                className="mx-auto max-h-64 w-auto object-contain"
              />
            </div>
          )}
          {result.meta?.ocrNote && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p lang="my" className="text-sm font-semibold text-navy">
                  သရုပ်ပြ - စာသားဖတ်ခြင်းသည် ပုံစံတူသာ ဖြစ်သည်။
                </p>
                <span
                  lang="my"
                  className="rounded-full border border-amber-300 bg-white px-2 py-0.5 text-xs font-medium text-amber-800"
                >
                  သရုပ်ပြ
                </span>
              </div>
              {result.meta.ocrText ? (
                <p className="break-anywhere mt-2 whitespace-pre-wrap rounded-lg border border-amber-200/70 bg-white px-3 py-2.5 text-sm leading-relaxed text-navy">
                  {result.meta.ocrText}
                </p>
              ) : (
                <p lang="my" className="mt-2 text-sm leading-relaxed text-slate-600">
                  ဤသရုပ်ပြမှုသည် ဤပုံထဲမှ မည်သည့်စာသားကိုမျှ မဖတ်ရှုခဲ့ပါ။
                </p>
              )}
              <p lang="my" className="break-anywhere mt-2 text-[13px] leading-relaxed text-slate-600">
                {result.meta.ocrNote}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Warning sign score */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 lang="my" className="text-sm font-semibold text-navy">
            သတိပေးလက္ခဏာ ရမှတ်
          </h3>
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
        <p lang="my" className="break-anywhere mt-2.5 text-[13px] leading-relaxed text-slate-500">
          ဤရမှတ်သည် အောက်တွင် ဖော်ပြထားသော သတိပေးလက္ခဏာများကို ပေါင်းထားခြင်း ဖြစ်သည်။
          ရိုးရှင်းသော စည်းမျဉ်းအရ ပေါင်းထားသည့် ရမှတ်သာ ဖြစ်ပြီး တကယ့် ဉာဏ်ရည်တုစနစ်၏
          ခန့်မှန်းချက် သို့မဟုတ် ရာခိုင်နှုန်း ဖြစ်နိုင်ခြေ မဟုတ်ပါ။
        </p>
      </section>

      {/* ScamGuard card */}
      <ScamGuard key={result.id} />

      {/* Warning signs */}
      <section id="warning-signs" aria-labelledby="warning-signs-heading" className="mt-6">
        <h3 id="warning-signs-heading" lang="my" className="text-base font-semibold leading-snug text-navy">
          တွေ့ရှိထားသော သတိပေးလက္ခဏာများ
        </h3>
        <ScamGuardAudioPlayer text={warningSpeech} className="mt-3" />
        {result.reasons.length === 0 ? (
          <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-green-800">
            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <p lang="my" className="break-anywhere min-w-0 text-sm leading-relaxed">
              {NO_SIGNS_MY}
            </p>
          </div>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {result.reasons.map((reason) => (
              <li key={reason.id} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <p
                    lang="my"
                    className="break-anywhere text-[15px] font-semibold leading-relaxed text-navy"
                  >
                    {reason.labelMy ?? reason.label}
                  </p>
                  <span
                    lang="my"
                    className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-600"
                  >
                    +{reason.weight} မှတ်
                  </span>
                </div>
                <p lang="my" className="break-anywhere mt-1 text-sm leading-relaxed text-slate-700">
                  {reason.detailMy ?? reason.detail}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* What to do next */}
      <section id="next-steps" aria-labelledby="next-steps-heading" className="mt-6">
        <h3 id="next-steps-heading" lang="my" className="text-base font-semibold leading-snug text-navy">
          နောက်ထပ် ဘာလုပ်သင့်သလဲ
        </h3>
        <ScamGuardAudioPlayer text={nextStepsSpeech} className="mt-3" />
        <ul className="mt-3 space-y-3">
          {result.recommendations.map((rec) => (
            <li key={rec.my} className="flex items-start gap-3">
              <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${ui.bar}`} />
              <p lang="my" className="break-anywhere min-w-0 text-[15px] leading-relaxed text-slate-800">
                {rec.my}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-7 border-t border-slate-200 pt-5">
        <button type="button" onClick={onCheckAnother} className={`${primaryButtonClass} w-full sm:w-auto`}>
          <RotateCcw className="h-4 w-4" />
          <span lang="my">အခြားတစ်ခုကို စစ်ဆေးရန်</span>
        </button>
      </div>
    </div>
  );
}
