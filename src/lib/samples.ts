import fakeKpay from '../assets/samples/fake-kpay.jpeg';
import jobScamAd from '../assets/samples/job-scam-ad.png';
import officeNotice from '../assets/samples/office-notice.png';

export interface MessageSample {
  id: string;
  label: string;
  language: 'EN' | 'MM';
  text: string;
}

export interface EmailSample {
  id: string;
  label: string;
  language: 'EN' | 'MM';
  sender: string;
  subject: string;
  body: string;
}

export interface UrlSample {
  id: string;
  label: string;
  url: string;
}

export interface ImageSample {
  id: string;
  title: string;
  description: string;
  src: string;
  ocrText: string;
  demoPreset?: 'fake-receipt';
}

export const MESSAGE_SAMPLES: MessageSample[] = [
  {
    id: 'job',
    label: 'Fake job offer',
    language: 'EN',
    text: 'Part-time job opportunity! Earn 25,000 MMK per day working from home. No experience needed. Limited slots — contact us on Telegram @easyjobs_mm to start immediately.',
  },
  {
    id: 'investment',
    label: 'Fake investment',
    language: 'EN',
    text: 'URGENT: Guaranteed 300% profit in 7 days! Invest in our crypto trading plan today. Double your money with zero risk. Send funds to KBZ Pay 09-771234567 now.',
  },
  {
    id: 'otp',
    label: 'Fake OTP message',
    language: 'EN',
    text: 'KBZ Bank: Your account will be suspended. Reply with the OTP sent to your phone immediately to verify your account.',
  },
  {
    id: 'prize',
    label: 'Prize scam',
    language: 'EN',
    text: 'Congratulations! You won 500,000 MMK. Send your OTP to claim your prize.',
  },
  {
    id: 'prize-mm',
    label: 'Prize scam (Burmese)',
    language: 'MM',
    text: 'ဂုဏ်ယူပါတယ်! ဆုကြေး ၅ သိန်း ရရှိပါပြီ။ ဆုကြေးကို ရယူရန် သင့် OTP ကုဒ်ကို ချက်ချင်း ပို့ပေးပါ။',
  },
  {
    id: 'delivery',
    label: 'Normal delivery notice',
    language: 'EN',
    text: 'Your parcel is ready for pickup at the post office. Please bring your ID during office hours.',
  },
  {
    id: 'bank-otp',
    label: 'Real bank OTP',
    language: 'EN',
    text: 'Your KBZ Pay OTP is 482913. Do not share it with anyone.',
  },
];

export const EMAIL_SAMPLES: EmailSample[] = [
  {
    id: 'fake-bank-email',
    label: 'Fake bank email',
    language: 'EN',
    sender: 'KBZ Bank <alerts@kbz-secure-verify.top>',
    subject: 'Urgent: Your account will be suspended',
    body: 'Dear customer,\n\nWe detected unusual activity. Verify your account immediately by clicking https://kbz-secure-verify.top/login and confirm your OTP and password. If you do not verify within 24 hours, your account will be closed.\n\nKBZ Security Team',
  },
  {
    id: 'normal-email',
    label: 'Normal email',
    language: 'EN',
    sender: 'Thiri Aung <thiri.aung@example.com>',
    subject: 'Team meeting moved to 3 PM',
    body: 'Hi team,\n\nOur weekly meeting is moved to 3 PM in the same room. Please bring your notes.\n\nThanks,\nThiri',
  },
  {
    id: 'burmese-email',
    label: 'Email scam (Burmese)',
    language: 'MM',
    sender: 'KBZ Bank <alerts@kbz-secure-verify.top>',
    subject: 'အရေးပေါ် - အကောင့်ကို ပိတ်သိမ်းမည်',
    body: 'ချက်ချင်း အတည်ပြုပါ။ သင့် OTP ကုဒ်နှင့် စကားဝှက်ကို ပို့ပေးပါ။ https://kbz-secure-verify.top/login ကို နှိပ်ပါ။',
  },
];

export const URL_SAMPLES: UrlSample[] = [
  { id: 'phishing', label: 'Fake bank link', url: 'https://kbz-secure-verify.top/login/account' },
  { id: 'shortener', label: 'Short link', url: 'https://bit.ly/claim-prize-now' },
  { id: 'http-login', label: 'Unsafe http link', url: 'http://192.168.1.7/login' },
  { id: 'legit', label: 'Official bank website', url: 'https://www.kbzbank.com' },
];

export const IMAGE_SAMPLES: ImageSample[] = [
  {
    id: 'job-ad',
    title: 'Fake job ad',
    description: 'Says it pays 50,000 MMK a day to work from home.',
    src: jobScamAd,
    ocrText:
      'URGENT HIRING! WORK FROM HOME — EARN 50,000 MMK DAILY! No experience needed. Limited slots available. Contact us on Telegram: @fastjobs_mm',
  },
  {
    id: 'fake-kpay',
    title: 'Fake KBZPay receipt',
    description: 'Edited transfer receipt claiming 200,000 Ks was paid.',
    src: fakeKpay,
    ocrText:
      'KBZ BANK E-Receipt. -200,000.00 Ks. 22/12/2026 17:44:10. 01004373070067735177. Transfer. U KYAW MIN LATT (******9662). -200,000.00 Ks. Thank you for using KBZPay!',
    demoPreset: 'fake-receipt',
  },
  {
    id: 'office',
    title: 'Office holiday notice',
    description: 'A normal office holiday notice.',
    src: officeNotice,
    ocrText:
      'OFFICE NOTICE. Our office will be closed on 25 December for the public holiday. We will reopen on 26 December at 9:00 AM. Thank you for your understanding.',
  },
];
