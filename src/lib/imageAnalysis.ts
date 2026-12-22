import type { DetectionReason, ScanResult } from '../types';
import { analyzeMessageReasons } from './messageRules';
import { finalizeScan } from './risk';
import type { ImageSample } from './samples';

export const IMAGE_DEMO_DISCLOSURE =
  'Demo feature: reading text from images (OCR) and image recognition are simulated. Example images use text written in advance. No AI is looking at the image.';

export const CUSTOM_OCR_NOTE =
  'In this demo, the app cannot read text from images you upload. It only checked the file name and file details. The score below is based on that only.';

export interface ImageScanOutput {
  result: ScanResult;
  ocrText: string | null;
  ocrNote: string;
}

/** Bundled sample: analyze the pre-written OCR transcript with the shared message rules. */
export function scanSampleImage(sample: ImageSample): ImageScanOutput {
  const ocrNote = 'Demo text: the team wrote this text in advance for this example image.';
  const result = finalizeScan({
    type: 'image',
    input: sample.title,
    reasons: analyzeMessageReasons(sample.ocrText),
    meta: {
      ocrText: sample.ocrText,
      ocrNote,
      sampleTitle: sample.title,
    },
  });
  return { result, ocrText: sample.ocrText, ocrNote };
}

export interface UploadedImageMeta {
  fileName: string;
  width: number;
  height: number;
  sizeKB: number;
}

/** Custom upload: no real OCR available, so only file name and metadata are checked. */
export function scanUploadedImage(meta: UploadedImageMeta): ImageScanOutput {
  const name = meta.fileName.toLowerCase();
  const reasons = new Map<string, DetectionReason>();
  const add = (reason: DetectionReason) => {
    if (!reasons.has(reason.id)) reasons.set(reason.id, reason);
  };

  if (/(prize|winner|claim|gift|bonus|lucky)/.test(name)) {
    add({
      id: 'img-name-prize',
      label: 'File name has prize or claim words',
      detail:
        'Words like prize or claim in a file name are only a weak sign. Scam ads often keep their original file name.',
      weight: 12,
      advice: 'Ask the sender where the image came from before you act on it.',
    });
  }
  if (/(otp|password|login|verify|secure|account)/.test(name)) {
    add({
      id: 'img-name-creds',
      label: 'File name mentions password or account',
      detail:
        'The file name mentions OTP, password, login, or account. Scam screenshots often have names like this.',
      weight: 12,
      advice: 'Never share OTP codes, PINs, or passwords. Even if the image looks like it is from your bank.',
    });
  }
  if (/(urgent|free|promo|offer|discount)/.test(name)) {
    add({
      id: 'img-name-promo',
      label: 'File name has ad words',
      detail: 'The file name has ad words that are common in scam images.',
      weight: 6,
    });
  }

  const result = finalizeScan({
    type: 'image',
    input: meta.fileName,
    reasons: Array.from(reasons.values()),
    meta: {
      ocrNote: CUSTOM_OCR_NOTE,
      dimensions: `${meta.width} × ${meta.height} px`,
      sizeKB: Math.round(meta.sizeKB),
    },
    extraRecommendations: [
      'In this demo, the app cannot read text from your image. Do not trust this score alone. Look at the image yourself.',
    ],
  });
  return { result, ocrText: null, ocrNote: CUSTOM_OCR_NOTE };
}
