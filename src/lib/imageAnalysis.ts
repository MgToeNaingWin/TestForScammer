import type { DetectionReason, ScanResult } from '../types';
import { analyzeMessageReasons } from './messageRules';
import { finalizeScan } from './risk';
import type { ImageSample } from './samples';

export const IMAGE_DEMO_DISCLOSURE =
  'သရုပ်ပြလုပ်ဆောင်ချက် - ပုံထဲမှ စာသားဖတ်ခြင်း (OCR) နှင့် ပုံမှတ်မိခြင်းတို့ကို ပုံစံတူသာ ပြထားသည်။ နမူနာပုံများတွင် ကြိုတင်ရေးသားထားသော စာသားကို သုံးထားသည်။ မည်သည့် ဉာဏ်ရည်တုစနစ်မျှ ပုံကို မကြည့်ပါ။';

export const CUSTOM_OCR_NOTE =
  'ဤသရုပ်ပြမှုတွင် app သည် သင်တင်ထားသောပုံထဲမှ စာသားကို မဖတ်နိုင်ပါ။ ၎င်းသည် ဖိုင်အမည်နှင့် ဖိုင်အချက်အလက်များကိုသာ စစ်ဆေးခဲ့သည်။ အောက်ပါရမှတ်သည် ၎င်းအပေါ် အခြေခံထားသည်။';

export interface ImageScanOutput {
  result: ScanResult;
  ocrText: string | null;
  ocrNote: string;
}

/** Bundled sample: analyze the pre-written OCR transcript with the shared message rules. */
export function scanSampleImage(sample: ImageSample): ImageScanOutput {
  const ocrNote = 'သရုပ်ပြစာသား - ဤနမူနာပုံအတွက် အဖွဲ့မှ စာသားကို ကြိုတင်ရေးသားထားသည်။';
  const reasons = analyzeMessageReasons(sample.ocrText);
  if (sample.demoPreset === 'fake-receipt') {
    reasons.push({
      id: 'img-demo-fake-receipt',
      label: 'Fake payment receipt',
      labelMy: 'အတုအယောင် ငွေလွှဲပြေစာ',
      detail:
        'This sample receipt is marked as fake. Scammers edit the amount or details in a payment receipt screenshot to make you believe a transfer was made.',
      detailMy:
        'ဤနမူနာပြေစာကို အတုအယောင်ဟု သတ်မှတ်ထားသည်။ လိမ်လည်သူများသည် ငွေလွှဲပြီးဟု သင်ထင်စေရန် ပြေစာပုံပေါ်ရှိ ငွေပမာဏ သို့မဟုတ် အချက်အလက်များကို ပြင်ဆင်တတ်သည်။',
      weight: 35,
      advice:
        'Do not hand over goods or services based on a receipt screenshot. Open your own KBZPay app or bank account to confirm the money actually arrived.',
      adviceMy:
        'ပြေစာပုံတစ်ခုတည်းကို ကြည့်ပြီး ပစ္စည်း သို့မဟုတ် ဝန်ဆောင်မှု မပေးအပ်ပါနှင့်။ ငွေအမှန်တကယ် ရောက်မရောက် သင့်ကိုယ်ပိုင် KBZPay app သို့မဟုတ် ဘဏ်အကောင့်ထဲတွင် ကိုယ်တိုင် စစ်ဆေးပါ။',
    });
  }
  const result = finalizeScan({
    type: 'image',
    input: sample.title,
    reasons,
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
      labelMy: 'ဖိုင်အမည်တွင် ဆု သို့မဟုတ် claim စကားလုံးများ ပါသည်',
      detail:
        'Words like prize or claim in a file name are only a weak sign. Scam ads often keep their original file name.',
      detailMy:
        'ဖိုင်အမည်ထဲက prize သို့မဟုတ် claim ကဲ့သို့ စကားလုံးများသည် အားနည်းသော လက္ခဏာသာ ဖြစ်သည်။ လိမ်လည်ကြော်ငြာများသည် မူရင်း ဖိုင်အမည်ကို မကြာခဏ ထားရှိသည်။',
      weight: 12,
      advice: 'Ask the sender where the image came from before you act on it.',
      adviceMy: 'ဤပုံအပေါ် မလုပ်ဆောင်ခင် ပို့သူကို ပုံဘယ်ကလာသည်ဟု မေးပါ။',
    });
  }
  if (/(otp|password|login|verify|secure|account)/.test(name)) {
    add({
      id: 'img-name-creds',
      label: 'File name mentions password or account',
      labelMy: 'ဖိုင်အမည်တွင် စကားဝှက် သို့မဟုတ် အကောင့်အကြောင်း ပါသည်',
      detail:
        'The file name mentions OTP, password, login, or account. Scam screenshots often have names like this.',
      detailMy:
        'ဖိုင်အမည်တွင် OTP၊ စကားဝှက်၊ login သို့မဟုတ် အကောင့်အကြောင်း ပါသည်။ လိမ်လည်မှု ဖန်သားပြင်ဓာတ်ပုံများတွင် ဤသို့ အမည်များ မကြာခဏ ပါသည်။',
      weight: 12,
      advice: 'Never share OTP codes, PINs, or passwords. Even if the image looks like it is from your bank.',
      adviceMy: 'OTP ကုဒ်၊ PIN သို့မဟုတ် စကားဝှက်ကို ဘယ်တော့မှ မမျှဝေပါနှင့်။ ပုံသည် သင့်ဘဏ်မှ ဖြစ်သလို ပေါ်နေလည်း မမျှဝေပါနှင့်။',
    });
  }
  if (/(urgent|free|promo|offer|discount)/.test(name)) {
    add({
      id: 'img-name-promo',
      label: 'File name has ad words',
      labelMy: 'ဖိုင်အမည်တွင် ကြော်ငြာ စကားလုံးများ ပါသည်',
      detail: 'The file name has ad words that are common in scam images.',
      detailMy: 'ဖိုင်အမည်တွင် လိမ်လည်မှု ပုံများတွင် မကြာခဏ ပါသော ကြော်ငြာ စကားလုံးများ ပါသည်။',
      weight: 6,
    });
  }

  const result = finalizeScan({
    type: 'image',
    input: meta.fileName,
    reasons: Array.from(reasons.values()),
    meta: {
      ocrNote: CUSTOM_OCR_NOTE,
      dimensions: `${meta.width} × ${meta.height}`,
      sizeKB: Math.round(meta.sizeKB),
    },
    extraRecommendations: [
      {
        en: 'In this demo, the app cannot read text from your image. Do not trust this score alone. Look at the image yourself.',
        my: 'ဤသရုပ်ပြမှုတွင် app သည် သင့်ပုံထဲက စာသားကို မဖတ်နိုင်ပါ။ ဤရမှတ်ကို တစ်ခုတည်း မယုံပါနှင့်။ ပုံကို ကိုယ်တိုင် ကြည့်ပါ။',
      },
    ],
  });
  return { result, ocrText: null, ocrNote: CUSTOM_OCR_NOTE };
}
