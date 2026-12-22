import { Circle, CircleCheck, LoaderCircle } from 'lucide-react';

interface AnalyzingPanelProps {
  steps: string[];
  activeStep: number;
  title?: string;
}

export function AnalyzingPanel({ steps, activeStep, title = 'Checking…' }: AnalyzingPanelProps) {
  const pct = steps.length > 0 ? Math.round(((activeStep + 1) / steps.length) * 100) : 0;

  return (
    <div className="animate-fade-up" role="status" aria-live="polite">
      <div className="flex flex-col items-center text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-brand">
          <LoaderCircle className="h-7 w-7 animate-spin" />
        </span>
        <h2 className="mt-4 text-lg font-semibold text-navy">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">This takes a few seconds. Please wait…</p>
      </div>

      <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-brand transition-[width] duration-300 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>

      <ul className="mx-auto mt-5 max-w-sm space-y-2.5">
        {steps.map((step, index) => {
          const done = index < activeStep;
          const active = index === activeStep;
          return (
            <li
              key={step}
              className={`flex items-center gap-2.5 text-sm transition-colors ${
                active ? 'font-medium text-navy' : done ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              {done ? (
                <CircleCheck className="h-4 w-4 shrink-0 text-safe" />
              ) : active ? (
                <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-brand" />
              ) : (
                <Circle className="h-4 w-4 shrink-0" />
              )}
              {step}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
