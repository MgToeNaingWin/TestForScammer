import { useCallback, useEffect, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { ScamGuardAvatar } from './ScamGuard';

// TEMPORARY DEMO SIMULATION: This component runs a local 7-second timer and
// speaking animation only. It does not call Azure, Gemini, Google Cloud, or any
// external TTS API, and it does not generate or play audio. Real audio playback
// will replace this simulation during the video-recording phase.
export const SIMULATED_PLAYBACK_DURATION_MS = 7000;

type Phase = 'idle' | 'playing';

let activeOwner: symbol | null = null;
let activeStop: (() => void) | null = null;

function claimPlayback(owner: symbol, stop: () => void) {
  const previousOwner = activeOwner;
  const previousStop = activeStop;
  activeOwner = owner;
  activeStop = stop;
  if (previousOwner !== null && previousOwner !== owner && previousStop) {
    previousStop();
  }
}

function releasePlayback(owner: symbol) {
  if (activeOwner === owner) {
    activeOwner = null;
    activeStop = null;
  }
}

const playButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-blue-700 active:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-70';
const controlButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-navy transition-colors duration-150 hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

function SpeakingBars() {
  return (
    <span className="inline-flex h-5 items-end gap-0.5" aria-hidden="true">
      {[0, 1, 2, 3].map((bar) => (
        <span
          key={bar}
          className="scamguard-speaking-bar w-1 rounded-full bg-brand"
          style={{ animationDelay: `${bar * 110}ms` }}
        />
      ))}
    </span>
  );
}

interface ScamGuardAudioPlayerProps {
  text: string;
  className?: string;
}

export function ScamGuardAudioPlayer({ text, className = '' }: ScamGuardAudioPlayerProps) {
  const [phase, setPhase] = useState<Phase>('idle');

  const phaseRef = useRef<Phase>('idle');
  const ownerRef = useRef<symbol | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const getOwner = useCallback((): symbol => {
    if (ownerRef.current === null) ownerRef.current = Symbol('scamguard-audio-player');
    return ownerRef.current;
  }, []);

  const setPhaseBoth = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const clearTimers = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const resetToIdle = useCallback(() => {
    clearTimers();
    releasePlayback(getOwner());
    setPhaseBoth('idle');
  }, [clearTimers, getOwner, setPhaseBoth]);

  const stopSimulation = useCallback(() => {
    if (phaseRef.current !== 'playing') {
      clearTimers();
      return;
    }
    resetToIdle();
  }, [clearTimers, resetToIdle]);

  const startSimulation = useCallback(() => {
    if (phaseRef.current === 'playing') return;

    clearTimers();
    claimPlayback(getOwner(), stopSimulation);
    setPhaseBoth('playing');

    timeoutRef.current = window.setTimeout(() => {
      if (phaseRef.current !== 'playing') return;
      resetToIdle();
    }, SIMULATED_PLAYBACK_DURATION_MS);
  }, [clearTimers, getOwner, resetToIdle, setPhaseBoth, stopSimulation]);

  // Stop the simulation and reset it if the section text changes.
  const prevTextRef = useRef(text);
  useEffect(() => {
    if (prevTextRef.current === text) return;
    prevTextRef.current = text;
    resetToIdle();
  }, [text, resetToIdle]);

  // Clear the timer and release the shared playback slot when this player unmounts.
  useEffect(() => {
    return () => {
      clearTimers();
      if (ownerRef.current !== null) releasePlayback(ownerRef.current);
    };
  }, [clearTimers]);

  return (
    <div className={className}>
      {phase === 'idle' ? (
        <button type="button" onClick={startSimulation} className={playButtonClass}>
          <Volume2 className="h-4 w-4" />
          <span lang="my">အသံဖြင့် နားထောင်ရန်</span>
        </button>
      ) : (
        <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-3 sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <ScamGuardAvatar className="h-12 w-12" speaking />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                  <button
                    type="button"
                    disabled
                    aria-busy="true"
                    className={`${playButtonClass} pointer-events-none`}
                  >
                    <Volume2 className="h-4 w-4" />
                    <span lang="my">ဖတ်ပြနေသည်…</span>
                  </button>
                  <SpeakingBars />
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={stopSimulation}
              className={`${controlButtonClass} w-full sm:w-auto`}
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span lang="my">ရပ်ရန်</span>
            </button>
          </div>
          <span role="status" aria-live="polite" className="sr-only">
            ဖတ်ပြနေသည်…
          </span>
        </div>
      )}
    </div>
  );
}
