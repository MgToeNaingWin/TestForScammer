import type { ReactNode } from 'react';
import { BookOpen, History, House, Info, ScanSearch } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { PageId } from '../types';
import { Logo } from './Logo';

interface LayoutProps {
  current: PageId;
  onNavigate: (page: PageId) => void;
  onScanRequest: () => void;
  children: ReactNode;
}

function navLinkClass(active: boolean): string {
  return `rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
    active ? 'bg-blue-50 text-brand' : 'text-slate-600 hover:bg-slate-100 hover:text-navy'
  }`;
}

function BottomItem({
  label,
  Icon,
  active,
  onClick,
}: {
  label: string;
  Icon: LucideIcon;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-[60px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
        active ? 'text-brand' : 'text-slate-500 hover:text-navy'
      }`}
    >
      <Icon className="h-5 w-5" />
      {label}
    </button>
  );
}

export function Layout({ current, onNavigate, onScanRequest, children }: LayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-label="Myanmar ScamGuard AI — go to Home"
            className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            <Logo />
          </button>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              aria-current={current === 'home' ? 'page' : undefined}
              className={navLinkClass(current === 'home')}
            >
              Home
            </button>

            <button
              type="button"
              onClick={() => onNavigate('history')}
              aria-current={current === 'history' ? 'page' : undefined}
              className={navLinkClass(current === 'history')}
            >
              Scan History
            </button>
            <button
              type="button"
              onClick={() => onNavigate('knowledge')}
              aria-current={current === 'knowledge' ? 'page' : undefined}
              className={navLinkClass(current === 'knowledge')}
            >
              Knowledge
            </button>
            <button
              type="button"
              onClick={() => onNavigate('about')}
              aria-current={current === 'about' ? 'page' : undefined}
              className={navLinkClass(current === 'about')}
            >
              About
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-28 pt-8 sm:px-6 sm:pt-12 md:pb-14">
        {children}
      </main>

      <footer className="mx-auto w-full max-w-3xl px-4 pb-28 sm:px-6 md:pb-8">
        <p className="border-t border-slate-200 pt-6 text-center text-[13px] leading-relaxed text-slate-500">
          Myanmar ScamGuard AI is a demo tool. It does not replace official help from your bank, the
          police, or other trusted offices.
        </p>
      </footer>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden"
        aria-label="Bottom navigation"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 px-2 pb-[env(safe-area-inset-bottom)]">
          <BottomItem label="Home" Icon={House} active={current === 'home'} onClick={() => onNavigate('home')} />
          <BottomItem label="Scan" Icon={ScanSearch} active={false} onClick={onScanRequest} />
          <BottomItem
            label="History"
            Icon={History}
            active={current === 'history'}
            onClick={() => onNavigate('history')}
          />
          <BottomItem
            label="Learn"
            Icon={BookOpen}
            active={current === 'knowledge'}
            onClick={() => onNavigate('knowledge')}
          />
          <BottomItem label="About" Icon={Info} active={current === 'about'} onClick={() => onNavigate('about')} />
        </div>
      </nav>
    </div>
  );
}
