import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  CircleAlert,
  Clipboard,
  Image as ImageIcon,
  ImagePlus,
  Info,
  Languages,
  Lightbulb,
  Link as LinkIcon,
  Lock,
  MessageSquare,
  ScanSearch,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { MessageChannel, ScanResult, ScanType } from '../types';
import { analyzeEmail, parseEmailSender } from '../lib/emailRules';
import { analyzeMessage } from '../lib/messageRules';
import { buildUrlScan, normalizeUrl } from '../lib/urlRules';
import { scanSampleImage, scanUploadedImage } from '../lib/imageAnalysis';
import {
  EMAIL_SAMPLES,
  IMAGE_SAMPLES,
  MESSAGE_SAMPLES,
  URL_SAMPLES,
  type ImageSample,
} from '../lib/samples';
import { useScanRunner } from '../hooks/useScanRunner';
import { AnalyzingPanel } from '../components/AnalyzingPanel';
import { ScanResultCard } from '../components/ScanResultCard';
import {
  cardClass,
  chipButtonClass,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../components/ui';

const MAX_SIZE_BYTES = 8 * 1024 * 1024;

const TOOL_OPTIONS: { id: ScanType; title: string; description: string; Icon: LucideIcon }[] = [
  {
    id: 'message',
    title: 'Message',
    description: 'Check SMS and email messages.',
    Icon: MessageSquare,
  },
  {
    id: 'url',
    title: 'Link',
    description: 'Check website links.',
    Icon: LinkIcon,
  },
  {
    id: 'image',
    title: 'Image',
    description: 'Check ads and screenshots.',
    Icon: ImageIcon,
  },
];

const MESSAGE_CHANNEL_OPTIONS: { id: MessageChannel; label: string }[] = [
  { id: 'sms', label: 'SMS' },
  { id: 'email', label: 'Email' },
];

const SCAN_CONFIG: Record<ScanType, { title: string; steps: string[]; duration: number }> = {
  message: {
    title: 'Checking your message…',
    steps: ['Reading your message', 'Looking for scam signs', 'Writing simple advice'],
    duration: 1400,
  },
  url: {
    title: 'Checking this link…',
    steps: ['Checking the link', 'Looking at the website name', 'Looking for scam signs'],
    duration: 1300,
  },
  image: {
    title: 'Checking this image…',
    steps: ['Preparing the image', 'Reading text (demo)', 'Looking for scam signs'],
    duration: 1800,
  },
};

const TRUST_POINTS: { Icon: LucideIcon; title: string; detail: string }[] = [
  { Icon: Languages, title: 'Myanmar + English', detail: 'Works for messages in both languages.' },
  { Icon: Zap, title: 'Fast check', detail: 'Simple results in a few seconds.' },
  { Icon: Lightbulb, title: 'Simple advice', detail: 'Easy steps on what to do next.' },
];

type Selection =
  | { kind: 'sample'; sample: ImageSample }
  | { kind: 'upload'; file: File; objectUrl: string; width: number; height: number };

interface HomePageProps {
  onScan: (result: ScanResult) => void;
}

export function HomePage({ onScan }: HomePageProps) {
  const [tool, setTool] = useState<ScanType>('message');
  const [messageChannel, setMessageChannel] = useState<MessageChannel>('sms');
  const [messageText, setMessageText] = useState('');
  const [emailSender, setEmailSender] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [urlText, setUrlText] = useState('');
  const [selection, setSelection] = useState<Selection | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [resultThumbnail, setResultThumbnail] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  const runner = useScanRunner((scanResult) => {
    setResult(scanResult);
    onScan(scanResult);
  });
  const analyzing = runner.status === 'analyzing';

  const releaseObjectUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  useEffect(() => () => releaseObjectUrl(), []);

  const handleToolChange = (next: ScanType) => {
    if (next === tool) return;
    setError(null);
    setTool(next);
  };

  const startScan = (compute: () => ScanResult, thumbnail: string | null) => {
    setError(null);
    setResult(null);
    setResultThumbnail(thumbnail);
    const config = SCAN_CONFIG[tool];
    runner.run(config.steps, compute, config.duration);
  };

  const handleCheckAnother = () => {
    runner.reset();
    setResult(null);
    setResultThumbnail(null);
    setError(null);
    setMessageText('');
    setEmailSender('');
    setEmailSubject('');
    setEmailBody('');
    setUrlText('');
    setSelection(null);
    releaseObjectUrl();
    setDragActive(false);
  };

  // --- Message ---
  const handleMessageChannelChange = (next: MessageChannel) => {
    if (next === messageChannel) return;
    setMessageChannel(next);
    setError(null);
  };

  const handleCheckMessage = () => {
    const text = messageText.trim();
    if (!text) {
      setError('Please paste or type a message first.');
      return;
    }
    startScan(() => analyzeMessage(text), null);
  };

  const clearEmailFields = () => {
    setEmailSender('');
    setEmailSubject('');
    setEmailBody('');
    setError(null);
  };

  const handleCheckEmail = () => {
    const sender = emailSender.trim();
    const subject = emailSubject.trim();
    const body = emailBody.trim();
    if (!sender) {
      setError('Please enter the sender email address.');
      return;
    }
    const parsed = parseEmailSender(sender);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    if (!subject) {
      setError('Please enter the email subject.');
      return;
    }
    if (!body) {
      setError('Please enter the email body.');
      return;
    }
    startScan(() => analyzeEmail({ sender, subject, body }), null);
    setEmailSender('');
    setEmailSubject('');
    setEmailBody('');
  };

  // --- Link ---
  const handleCheckUrl = () => {
    const trimmed = urlText.trim();
    const validation = normalizeUrl(trimmed);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }
    startScan(() => buildUrlScan(trimmed, validation.href), null);
  };

  const handlePasteLink = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        setError('There is no link in your clipboard. Copy a link first, then try again.');
        return;
      }
      setUrlText(text);
      setError(null);
    } catch {
      setError('We could not read your clipboard. Please paste the link with your keyboard instead.');
    }
  };

  // --- Image ---
  const handleFileChosen = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file: PNG, JPG, WebP, or GIF.');
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError('This image is bigger than 8 MB. Please choose a smaller one.');
      return;
    }
    setError(null);
    releaseObjectUrl();
    setSelection(null);

    const objectUrl = URL.createObjectURL(file);
    objectUrlRef.current = objectUrl;
    const probe = new Image();
    probe.onload = () => {
      if (objectUrlRef.current !== objectUrl) return;
      setSelection({
        kind: 'upload',
        file,
        objectUrl,
        width: probe.naturalWidth,
        height: probe.naturalHeight,
      });
    };
    probe.onerror = () => {
      if (objectUrlRef.current !== objectUrl) return;
      releaseObjectUrl();
      setError('We could not open this image. Please try a different image.');
    };
    probe.src = objectUrl;
  };

  const handleSample = (sample: ImageSample) => {
    setError(null);
    releaseObjectUrl();
    setSelection({ kind: 'sample', sample });
  };

  const handleRemoveImage = () => {
    setError(null);
    setDragActive(false);
    releaseObjectUrl();
    setSelection(null);
  };

  const handleCheckImage = () => {
    if (!selection) {
      setError('Please choose an image first, or try one of the examples.');
      return;
    }
    if (selection.kind === 'sample') {
      const sample = selection.sample;
      startScan(() => scanSampleImage(sample).result, sample.src);
    } else {
      const meta = {
        fileName: selection.file.name,
        width: selection.width,
        height: selection.height,
        sizeKB: selection.file.size / 1024,
      };
      startScan(() => scanUploadedImage(meta).result, selection.objectUrl);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    handleFileChosen(event.dataTransfer.files?.[0] ?? null);
  };

  const previewSrc =
    selection?.kind === 'sample'
      ? selection.sample.src
      : selection?.kind === 'upload'
        ? selection.objectUrl
        : null;
  const previewTitle =
    selection?.kind === 'sample'
      ? selection.sample.title
      : selection?.kind === 'upload'
        ? selection.file.name
        : '';
  const previewMeta =
    selection?.kind === 'sample'
      ? selection.sample.description
      : selection?.kind === 'upload'
        ? `${selection.width} × ${selection.height} px · ${Math.max(1, Math.round(selection.file.size / 1024))} KB`
        : '';

  const errorAlert = error ? (
    <p
      role="alert"
      className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm leading-relaxed text-red-700"
    >
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{error}</span>
    </p>
  ) : null;

  return (
    <div>
      {/* Hero */}
      <section className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl">
          Stay Safe from Online Scams
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
          Check messages, links, and images for scam signs before you trust them.
        </p>
      </section>

      {/* Main scanner card */}
      <section id="scanner" className={`${cardClass} mt-8 scroll-mt-24 p-5 sm:p-8`}>
        {result ? (
          <ScanResultCard
            result={result}
            thumbnail={resultThumbnail ?? undefined}
            onCheckAnother={handleCheckAnother}
          />
        ) : analyzing ? (
          <div className="py-4 sm:py-6">
            <AnalyzingPanel steps={runner.steps} activeStep={runner.stepIndex} title={SCAN_CONFIG[tool].title} />
          </div>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3" role="group" aria-label="Choose what to check">
              {TOOL_OPTIONS.map((option) => {
                const selected = tool === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleToolChange(option.id)}
                    className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 sm:flex-col sm:gap-0 ${
                      selected
                        ? 'border-brand bg-blue-50/70 ring-2 ring-brand/15'
                        : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        selected ? 'bg-brand text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <option.Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 sm:mt-3">
                      <span className={`block text-[15px] font-semibold ${selected ? 'text-brand' : 'text-navy'}`}>
                        {option.title}
                      </span>
                      <span className="mt-0.5 block text-sm leading-snug text-slate-500">
                        {option.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 border-t border-slate-100 pt-6">
              {/* Message scanner */}
              {tool === 'message' && (
                <div>
                  <div
                    className="flex flex-wrap items-center gap-2.5"
                    role="group"
                    aria-label="Choose message type"
                  >
                    <span className="text-[15px] font-medium text-navy">Message type</span>
                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                      {MESSAGE_CHANNEL_OPTIONS.map((option) => {
                        const selected = messageChannel === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => handleMessageChannelChange(option.id)}
                            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
                              selected
                                ? 'bg-white text-brand shadow-sm ring-1 ring-slate-200'
                                : 'text-slate-600 hover:text-navy'
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {messageChannel === 'email' ? (
                    <div className="mt-5">
                      <div>
                        <label htmlFor="email-sender" className="block text-[15px] font-medium text-navy">
                          Sender Email Address
                        </label>
                        <input
                          id="email-sender"
                          type="text"
                          inputMode="email"
                          autoComplete="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          value={emailSender}
                          onChange={(event) => {
                            setEmailSender(event.target.value);
                            if (error) setError(null);
                          }}
                          placeholder="name@example.com"
                          className={`${inputClass} mt-2`}
                        />
                      </div>
                      <div className="mt-4">
                        <label htmlFor="email-subject" className="block text-[15px] font-medium text-navy">
                          Email Subject
                        </label>
                        <input
                          id="email-subject"
                          type="text"
                          autoComplete="off"
                          value={emailSubject}
                          onChange={(event) => {
                            setEmailSubject(event.target.value);
                            if (error) setError(null);
                          }}
                          placeholder="What is the email about?"
                          className={`${inputClass} mt-2`}
                        />
                      </div>
                      <div className="mt-4">
                        <label htmlFor="email-body" className="block text-[15px] font-medium text-navy">
                          Email Body
                        </label>
                        <textarea
                          id="email-body"
                          rows={5}
                          value={emailBody}
                          onChange={(event) => {
                            setEmailBody(event.target.value);
                            if (error) setError(null);
                          }}
                          placeholder="Paste the email body here..."
                          className={`${inputClass} mt-2 min-h-[140px] resize-y leading-relaxed`}
                        />
                      </div>
                      <p className="mt-2 flex items-start gap-1.5 text-[13px] leading-relaxed text-slate-500">
                        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-safe" />
                        We check the email in your browser. We never open links, download
                        attachments, or save the email body.
                      </p>
                      <div className="mt-3">
                        <p className="text-[13px] font-medium text-slate-500">Or try an example:</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {EMAIL_SAMPLES.map((sample) => (
                            <button
                              key={sample.id}
                              type="button"
                              onClick={() => {
                                setEmailSender(sample.sender);
                                setEmailSubject(sample.subject);
                                setEmailBody(sample.body);
                                setError(null);
                              }}
                              className={chipButtonClass}
                            >
                              {sample.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      {errorAlert}
                      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
                        <button type="button" onClick={handleCheckEmail} className={primaryButtonClass}>
                          <ScanSearch className="h-4 w-4" />
                          Check Email
                        </button>
                        <button type="button" onClick={clearEmailFields} className={secondaryButtonClass}>
                          Clear
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-5">
                      <label htmlFor="message-input" className="block text-[15px] font-medium text-navy">
                        Your message
                      </label>
                      <textarea
                        id="message-input"
                        rows={5}
                        value={messageText}
                        onChange={(event) => {
                          setMessageText(event.target.value);
                          if (error) setError(null);
                        }}
                        placeholder="Paste a suspicious message here..."
                        className={`${inputClass} mt-2 min-h-[140px] resize-y leading-relaxed`}
                      />
                      <div className="mt-3">
                        <p className="text-[13px] font-medium text-slate-500">Or try an example:</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {MESSAGE_SAMPLES.map((sample) => (
                            <button
                              key={sample.id}
                              type="button"
                              onClick={() => {
                                setMessageText(sample.text);
                                setError(null);
                              }}
                              className={chipButtonClass}
                            >
                              {sample.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      {errorAlert}
                      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
                        <button type="button" onClick={handleCheckMessage} className={primaryButtonClass}>
                          <ScanSearch className="h-4 w-4" />
                          Check Message
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMessageText('');
                            setError(null);
                          }}
                          className={secondaryButtonClass}
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Link scanner */}
              {tool === 'url' && (
                <div>
                  <label htmlFor="url-input" className="block text-[15px] font-medium text-navy">
                    Your link
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="url-input"
                      type="text"
                      inputMode="url"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={urlText}
                      onChange={(event) => {
                        setUrlText(event.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="Paste a suspicious link here..."
                      className={`${inputClass} min-w-0 flex-1 font-mono placeholder:font-sans`}
                    />
                    <button
                      type="button"
                      onClick={handlePasteLink}
                      className={`${secondaryButtonClass} shrink-0 px-4`}
                    >
                      <Clipboard className="h-4 w-4" />
                      Paste link
                    </button>
                  </div>
                  <p className="mt-2 flex items-start gap-1.5 text-[13px] leading-relaxed text-slate-500">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-safe" />
                    We only read the link text. We never open it.
                  </p>
                  <div className="mt-3">
                    <p className="text-[13px] font-medium text-slate-500">Or try an example:</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {URL_SAMPLES.map((sample) => (
                        <button
                          key={sample.id}
                          type="button"
                          onClick={() => {
                            setUrlText(sample.url);
                            setError(null);
                          }}
                          title={sample.url}
                          className={chipButtonClass}
                        >
                          {sample.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {errorAlert}
                  <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
                    <button type="button" onClick={handleCheckUrl} className={primaryButtonClass}>
                      <ScanSearch className="h-4 w-4" />
                      Check Link
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUrlText('');
                        setError(null);
                      }}
                      className={secondaryButtonClass}
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              {/* Image scanner */}
              {tool === 'image' && (
                <div>
                  <p className="text-[15px] font-medium text-navy">Upload an image</p>
                  <div className="mt-2 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-relaxed text-amber-900">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <p>
                      <span className="font-semibold">Demo note:</span> this is a prototype. Reading
                      text from images (OCR) and image recognition are not real here. Example images
                      use text written in advance. For your own uploads, we only check the file name
                      and file details.
                    </p>
                  </div>

                  <input
                    ref={fileInputRef}
                    id="image-upload"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      event.target.value = '';
                      handleFileChosen(file);
                    }}
                  />

                  {selection && previewSrc ? (
                    <div className="mt-4">
                      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                        <img
                          src={previewSrc}
                          alt={previewTitle}
                          className="mx-auto max-h-72 w-full object-contain"
                        />
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="break-anywhere text-sm font-semibold text-navy">{previewTitle}</p>
                          <p className="mt-0.5 text-[13px] text-slate-500">{previewMeta}</p>
                        </div>
                        <button
                          type="button"
                          onClick={handleRemoveImage}
                          className={`${secondaryButtonClass} px-4 py-2 text-sm`}
                        >
                          <X className="h-4 w-4" />
                          Remove image
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onDragOver={(event) => {
                        event.preventDefault();
                        setDragActive(true);
                      }}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={handleDrop}
                      className={`mt-4 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-10 text-center transition-colors ${
                        dragActive ? 'border-brand bg-blue-50' : 'border-slate-300 bg-slate-50/70'
                      }`}
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-brand">
                        <ImagePlus className="h-6 w-6" />
                      </span>
                      <p className="mt-3 text-[15px] font-medium text-navy">
                        Drag and drop an image here
                      </p>
                      <p className="mt-1 text-sm text-slate-500">PNG, JPG, WebP, or GIF · up to 8 MB</p>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className={`${secondaryButtonClass} mt-4`}
                      >
                        <Upload className="h-4 w-4" />
                        Upload image
                      </button>
                    </div>
                  )}

                  <div className="mt-4">
                    <p className="text-[13px] font-medium text-slate-500">Or try an example image:</p>
                    <div className="mt-2 grid grid-cols-3 gap-2.5">
                      {IMAGE_SAMPLES.map((sample) => {
                        const active = selection?.kind === 'sample' && selection.sample.id === sample.id;
                        return (
                          <button
                            key={sample.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => handleSample(sample)}
                            className={`overflow-hidden rounded-xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
                              active
                                ? 'border-brand ring-2 ring-brand/20'
                                : 'border-slate-200 hover:border-blue-300'
                            }`}
                          >
                            <img src={sample.src} alt="" className="aspect-[4/3] w-full object-cover" />
                            <span className="block px-2.5 py-2 text-xs font-medium leading-snug text-navy">
                              {sample.title}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {errorAlert}
                  <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
                    <button type="button" onClick={handleCheckImage} className={primaryButtonClass}>
                      <ScanSearch className="h-4 w-4" />
                      Check Image
                    </button>
                    <button type="button" onClick={handleRemoveImage} className={secondaryButtonClass}>
                      Clear
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {/* Trust points */}
      <section className="mt-8 grid gap-3 sm:grid-cols-3" aria-label="Why you can trust this tool">
        {TRUST_POINTS.map((point) => (
          <div
            key={point.title}
            className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-brand">
              <point.Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-navy">{point.title}</p>
              <p className="text-[13px] leading-snug text-slate-500">{point.detail}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
