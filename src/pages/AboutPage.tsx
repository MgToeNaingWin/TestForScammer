import {
  CircleCheck,
  Image as ImageIcon,
  Info,
  Link2,
  MessageSquareText,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ScamGuardAvatar } from '../components/ScamGuard';
import { cardClass } from '../components/ui';

const MODULES: { title: string; subtitle: string; Icon: LucideIcon; tint: string; checks: string[] }[] = [
  {
    title: 'Message',
    subtitle: 'SMS and email messages',
    Icon: MessageSquareText,
    tint: 'border-blue-100 bg-blue-50 text-blue-600',
    checks: [
      'Asks for your OTP or password',
      'Fake jobs and investments',
      'Prize and hurry tricks',
      'Burmese scam words',
      'Suspicious email senders',
    ],
  },
  {
    title: 'Link',
    subtitle: 'Website links',
    Icon: Link2,
    tint: 'border-indigo-100 bg-indigo-50 text-indigo-600',
    checks: ['Number addresses and short links', 'Strange or copied website names', 'Too many parts in the name', 'Scam words in the link'],
  },
  {
    title: 'Image',
    subtitle: 'Ads and screenshots',
    Icon: ImageIcon,
    tint: 'border-sky-100 bg-sky-50 text-sky-600',
    checks: ['Demo text on examples', 'Scam words in the text', 'File name checks for uploads', 'Clear demo labels'],
  },
];

const REAL_FEATURES = [
  'The checks run in your browser with simple, open rules.',
  'We only read the link and message text you provide. We never open links or attachments.',
  'Each result shows the warning signs and next steps in Myanmar.',
  'History stays in this browser only, as short previews.',
];

const PROTOTYPE_FEATURES = [
  'Reading text from images (OCR) is simulated. Example images use text written in advance. We do not read text from images you upload.',
  'Image recognition is not built yet. No AI looks at what is inside an image.',
  'Email checks use the sender, subject, and body text you enter. They never open email links, load remote content, download attachments, or call an external service.',
  'We do not use a trained AI or machine-learning model. “AI” is part of the project name and goal.',
  'Checks run on your device. The “အသံဖြင့် နားထောင်ရန်” buttons on scan results currently run a temporary 7-second visual demo only; they do not send text to a server or call any external voice service. There are no accounts.',
  'ScamGuard’s speaking animation and 7-second timer are a demo simulation for the challenge and video-recording phase. They do not generate or play audio, and they do not call Azure, Gemini, Google Cloud, or any other external text-to-speech service. Real Gemini Text-to-Speech audio is planned to replace this simulation later; until then, every explanation remains available as text.',
];

const STEPS = [
  { title: 'Share what you got', detail: 'Paste a message or email, enter a link, or add an image.' },
  { title: 'We look for scam signs', detail: 'Simple rules check for known scam patterns.' },
  { title: 'See what we found', detail: 'Each warning sign is listed in simple words.' },
  { title: 'Know what to do next', detail: 'You get clear, practical safety advice.' },
];

const TEAM = [
  {
    title: 'Product & Research',
    detail: 'Learning about common scams in Myanmar and writing the demo stories.',
  },
  {
    title: 'Detection Rules',
    detail: 'Writing scam patterns and checking the Burmese result text.',
  },
  {
    title: 'Design & Frontend',
    detail: 'Building a simple, friendly app that is easy for everyone to use.',
  },
];

export function AboutPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">About ScamGuard AI</h1>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600 sm:text-base">
        ScamGuard AI is a simple demo tool. It helps people in Myanmar check messages, links, and
        images before they trust them.
      </p>

      <div className="mt-6 space-y-5">
        <section className={`${cardClass} p-5 sm:p-6`}>
          <h2 className="text-lg font-semibold text-navy">Why we built this</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
            Scams reach more people in Myanmar every day. They come as fake bank messages, fake
            links, and offers that look too good to be true. Many are in Burmese and pretend to be
            from real banks and brands. We built ScamGuard AI for the AI Innovation Challenge. We
            want everyone to be able to stop, check, and understand the risk in seconds — no
            technical knowledge needed.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-navy">What you can check</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {MODULES.map((module) => (
              <div key={module.title} className={`${cardClass} p-5`}>
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl border ${module.tint}`}
                >
                  <module.Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-3 text-[15px] font-semibold text-navy">{module.title}</h3>
                <p className="text-[13px] text-slate-500">{module.subtitle}</p>
                <ul className="mt-3 space-y-2">
                  {module.checks.map((check) => (
                    <li key={check} className="flex items-start gap-2 text-sm leading-snug text-slate-600">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                      {check}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <div className={`${cardClass} p-5 sm:p-6`}>
            <h2 className="flex items-center gap-2 text-base font-semibold text-navy">
              <CircleCheck className="h-5 w-5 shrink-0 text-safe" />
              What works for real
            </h2>
            <ul className="mt-3 space-y-2.5">
              {REAL_FEATURES.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-600">
                  <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
                  <span className="min-w-0">{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className={`${cardClass} p-5 sm:p-6`}>
            <h2 className="flex items-center gap-2 text-base font-semibold text-navy">
              <Info className="h-5 w-5 shrink-0 text-warn" />
              What is only a demo
            </h2>
            <ul className="mt-3 space-y-2.5">
              {PROTOTYPE_FEATURES.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-600">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                  <span className="min-w-0">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={`${cardClass} flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:p-6`}>
          <ScamGuardAvatar className="h-16 w-16" />
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-navy">Meet ScamGuard</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
              ScamGuard is your friendly IT helper. On every result, ScamGuard explains the warning
              signs and next steps in Myanmar. On scan results, the “အသံဖြင့် နားထောင်ရန်” buttons
              currently run a temporary 7-second visual demo with a speaking
              animation and a stop control. You can try it on each of those two sections on its
              own. No audio is generated or played, and no external voice service is called during
              this demo. Real Burmese voice audio is planned for the video-recording phase.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              <span lang="my">
                မင်္ဂလာပါ။ ကျွန်တော်က ScamGuard ပါ။ သတိပေးချက်များနှင့် နောက်ထပ်လုပ်ဆောင်သင့်သည့်အချက်များကို
                မြန်မာလို ရှင်းပြပေးပါမည်။
              </span>
            </p>
          </div>
        </section>

        <section className={`${cardClass} p-5 sm:p-6`}>
          <h2 className="text-lg font-semibold text-navy">How a check works</h2>
          <ol className="mt-4 grid gap-4 sm:grid-cols-2">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-brand">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-navy">{step.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-navy">Team ScamGuard</h2>
          <p className="mt-1 text-sm text-slate-600">We built this demo for the AI Innovation Challenge.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {TEAM.map((member) => (
              <div key={member.title} className={`${cardClass} p-5`}>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-brand">
                  <Users className="h-5 w-5" />
                </span>
                <h3 className="mt-3 text-[15px] font-semibold text-navy">{member.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{member.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <p className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm leading-relaxed text-slate-600">
          ScamGuard AI is a demo. It does not replace official help from your bank, the police, or
          other trusted offices. A good result does not mean something is 100% safe. If you are not
          sure, call the organisation using the official phone number or app.
        </p>
      </div>
    </div>
  );
}
