import { SCAMGUARD_INTRO_MY } from '../lib/scamGuardContent';

export function ScamGuardAvatar({
  className = 'h-16 w-16',
  speaking = false,
}: {
  className?: string;
  speaking?: boolean;
}) {
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-blue-100 bg-blue-50 ${
        speaking ? 'scamguard-avatar-speaking' : ''
      } ${className}`}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <path d="M7 64c1.2-11.5 10.5-17.5 25-17.5S55.8 52.5 57 64z" fill="#102a43" />
        <path d="M25 46.8 32 55l7-8.2-3.5-2.6h-7z" fill="#dbeafe" />
        <path d="M25 46.8 32 55l-4.5 4-3-9.5z" fill="#93c5fd" />
        <path d="M39 46.8 32 55l4.5 4 3-9.5z" fill="#93c5fd" />
        <path d="M42.5 53.2l3.4 1.2V57c0 2.2-1.4 3.7-3.4 4.5-2-.8-3.4-2.3-3.4-4.5v-2.6z" fill="#3b82f6" />
        <path
          d="M41 57.4l1.2 1.2 2.2-2.4"
          fill="none"
          stroke="#fff"
          strokeWidth="1.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="28.2" y="40.5" width="7.6" height="8" rx="3.2" fill="#e2a878" />
        <circle cx="17.5" cy="31" r="2.6" fill="#f3c9a5" />
        <circle cx="46.5" cy="31" r="2.6" fill="#f3c9a5" />
        <circle cx="32" cy="29.5" r="14.5" fill="#f3c9a5" />
        <path
          d="M17.5 29c-.4-9.5 6-16 14.5-16s14.9 6.5 14.5 16c-1.6-3.8-4.2-5.4-8-5.4-2.7 0-4.2-1.7-6.5-1.7s-3.8 1.7-6.5 1.7c-3.8 0-6.4 1.6-8 5.4z"
          fill="#102a43"
        />
        <g fill="none" stroke="#102a43" strokeWidth="1.7">
          <rect x="21" y="25.8" width="10" height="7.6" rx="2.4" fill="#fff" fillOpacity="0.4" />
          <rect x="33" y="25.8" width="10" height="7.6" rx="2.4" fill="#fff" fillOpacity="0.4" />
          <path d="M31 29.4h2M21 28.6l-3.2 1M43 28.6l3.2 1" />
        </g>
        <circle cx="26" cy="29.6" r="1.35" fill="#102a43" />
        <circle cx="38" cy="29.6" r="1.35" fill="#102a43" />
        <path
          className={speaking ? 'scamguard-mouth-speaking' : undefined}
          d="M27.2 36.5c2.6 2.4 7 2.4 9.6 0"
          fill="none"
          stroke="#102a43"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {speaking && (
          <g
            className="scamguard-voice-wave"
            fill="none"
            stroke="#2563eb"
            strokeWidth="1.7"
            strokeLinecap="round"
          >
            <path d="M55 25.5c2 3.4 2 8 0 11.4" />
            <path className="scamguard-voice-wave-delayed" d="M58 22.5c3.5 5.8 3.5 14 0 19.8" />
          </g>
        )}
        <path
          d="M16.6 29.5a15.4 15.4 0 0 1 30.8 0"
          fill="none"
          stroke="#2563eb"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <rect x="13.4" y="27.2" width="5" height="9.2" rx="2.5" fill="#2563eb" />
        <rect x="45.6" y="27.2" width="5" height="9.2" rx="2.5" fill="#2563eb" />
        <path
          d="M48 36.4c0 4.8-4.6 7.6-9.4 7.6"
          fill="none"
          stroke="#2563eb"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <circle cx="37.4" cy="44" r="2.2" fill="#2563eb" />
      </svg>
    </span>
  );
}

export function ScamGuard() {
  return (
    <div className="mt-6 flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 sm:gap-4 sm:p-5">
      <ScamGuardAvatar className="h-14 w-14 sm:h-16 sm:w-16" />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-navy">
          ScamGuard{' '}
          <span lang="my" className="font-medium text-slate-500">
            · သင့်အွန်လိုင်းလုံခြုံရေးအကူအညီ
          </span>
        </p>
        <p lang="my" className="break-anywhere mt-1.5 text-sm leading-relaxed text-slate-700">
          {SCAMGUARD_INTRO_MY}
        </p>
      </div>
    </div>
  );
}
