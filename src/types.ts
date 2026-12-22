export type ScanType = 'message' | 'url' | 'image';

export type RiskLevel = 'high' | 'suspicious' | 'low';

export interface DetectionReason {
  id: string;
  label: string;
  detail: string;
  weight: number;
  advice?: string;
}

export interface ScanMeta {
  ocrText?: string;
  ocrNote?: string;
  sampleTitle?: string;
  dimensions?: string;
  sizeKB?: number;
}

export interface ScanResult {
  id: string;
  type: ScanType;
  input: string;
  riskLevel: RiskLevel;
  score: number;
  reasons: DetectionReason[];
  recommendations: string[];
  timestamp: number;
  meta?: ScanMeta;
}

/** Slim, privacy-safe record kept in localStorage for the history list. */
export interface HistoryEntry {
  id: string;
  type: ScanType;
  riskLevel: RiskLevel;
  preview: string;
  timestamp: number;
}

export type PageId = 'home' | 'history' | 'about';
