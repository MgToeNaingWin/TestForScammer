import { useCallback, useEffect, useRef, useState } from 'react';
import type { ScanResult } from '../types';

export type RunnerStatus = 'idle' | 'analyzing' | 'done';

/**
 * Runs the (synchronous, local) detection logic behind a short staged
 * animation so the UI can show transparent progress steps.
 */
export function useScanRunner(onComplete: (result: ScanResult) => void) {
  const [status, setStatus] = useState<RunnerStatus>('idle');
  const [steps, setSteps] = useState<string[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const timers = useRef<number[]>([]);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const clearTimers = useCallback(() => {
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const run = useCallback(
    (runSteps: string[], compute: () => ScanResult, durationMs = 1500) => {
      clearTimers();
      setSteps(runSteps);
      setStepIndex(0);
      setStatus('analyzing');

      const stepMs = durationMs / runSteps.length;
      runSteps.forEach((_, index) => {
        if (index === 0) return;
        timers.current.push(window.setTimeout(() => setStepIndex(index), stepMs * index));
      });
      timers.current.push(
        window.setTimeout(() => {
          timers.current = [];
          const result = compute();
          setStatus('done');
          onCompleteRef.current(result);
        }, durationMs),
      );
    },
    [clearTimers],
  );

  const reset = useCallback(() => {
    clearTimers();
    setStatus('idle');
    setStepIndex(0);
  }, [clearTimers]);

  return { status, steps, stepIndex, run, reset };
}
