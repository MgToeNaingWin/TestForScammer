import { useCallback, useEffect, useState } from 'react';
import type { HistoryEntry, ScanResult } from '../types';
import { buildHistoryPreview } from '../lib/format';

const STORAGE_KEY = 'scamshield.history.v2';
const MAX_HISTORY = 30;

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    (candidate.type === 'message' || candidate.type === 'url' || candidate.type === 'image') &&
    (candidate.riskLevel === 'high' || candidate.riskLevel === 'suspicious' || candidate.riskLevel === 'low') &&
    typeof candidate.preview === 'string' &&
    typeof candidate.timestamp === 'number'
  );
}

function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isHistoryEntry).slice(0, MAX_HISTORY);
  } catch {
    return [];
  }
}

export function useScanHistory() {
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Storage may be unavailable (private mode / quota) — history still works for this session.
    }
  }, [history]);

  const addScan = useCallback((result: ScanResult) => {
    const entry: HistoryEntry = {
      id: result.id,
      type: result.type,
      riskLevel: result.riskLevel,
      preview: buildHistoryPreview(result.type, result.input),
      timestamp: result.timestamp,
    };
    setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY));
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  return { history, addScan, clearHistory };
}
