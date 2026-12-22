import { ShieldCheck } from 'lucide-react';

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
        <ShieldCheck className="h-5 w-5" strokeWidth={2.4} />
      </span>
      <span className="text-[17px] font-bold tracking-tight text-navy">
        Myanmar <span className="text-brand">ScamShield</span> AI
      </span>
    </span>
  );
}
