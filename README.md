# Myanmar ScamGuard AI — Demo

A simple demo tool for checking messages (SMS and email), links, and images for common scam warning signs. Checks run in the browser with transparent rules (no trained AI model), and results show warning signs and next steps in Myanmar. On scan results, ScamGuard's Listen buttons currently run a temporary 7-second simulated playback experience with no external TTS calls and no audio.

## Run locally

```bash
npm install
npm run dev
```

No API keys or `.env` file are required for the current demo simulation.

## Message detection: SMS and Email

The Message tool has two message-type options: **SMS** and **Email**.

- **SMS** keeps the existing single message box, examples, and behavior.
- **Email** asks for Sender Email Address, Email Subject, and Email Body. All three fields are validated and required.
- Email analysis runs the existing message and URL rules over the sender, subject, and body together, plus email-only indicators for suspicious sender addresses, bank/organization impersonation, urgent account verification requests, personal-information or credential requests, unexpected prize/job/money promises, and threatening language.
- Results use the same three risk categories, result card, ScamGuard card, and warning/next-step sections as SMS.
- Email checks are local and rule-based. The app never opens links, downloads attachments, loads remote content, calls external APIs, or stores the email body in history. History keeps only a short sender/subject preview with long numbers masked.

## Temporary simulated playback

The current demo uses a frontend-only simulation in `src/components/ScamGuardAudioPlayer.tsx`. It is temporary for the challenge demo and video-recording phase; real audio will replace it later.

- **Places:** Listen buttons appear only under the two scan-result sections: `တွေ့ရှိထားသော သတိပေးလက္ခဏာများ` (Warning Signs We Found) and `နောက်ထပ် ဘာလုပ်သင့်လဲ` (What to Do Next). The ScamGuard card and Scam Knowledge Center Q&A have no listen buttons.
- **Starting:** Press `အသံဖြင့် နားထောင်ရန်` to start a local 7-second timer. The button label changes to `ဖတ်ပြနေသည်…` and ScamGuard's speaking animation is shown.
- **Stopping:** Press `ရပ်ရန်` to stop early. The player automatically returns to idle after exactly 7 seconds.
- **Single timer:** Starting one player stops any other active player. Rapid repeated clicks are ignored while playing.
- **Cleanup:** The timer is cleared when a player unmounts or when its section text changes.
- **Honesty:** The active label clearly marks this as a demo. It does not call Azure, Gemini, Google Cloud, or any external TTS API, and it does not generate or play audio.
- **Text preserved:** All Burmese warning signs, next-step text, and the ScamGuard card remain visible.

## Real audio backend status

The server-side Gemini integration from an earlier phase remains in `server/tts.ts`, `server/geminiTts.ts`, `api/tts.ts`, and `vite.config.ts` for the future real-audio phase, but the current frontend does not call `/api/tts` or any external service. `.env.example` documents the future server-side `GEMINI_API_KEY` placeholder only; never expose server credentials through `VITE_` variables.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run typecheck` | Run TypeScript checks (`tsc --noEmit`) |
| `npm run build` | Type-check and build production assets to `dist/` |
| `npm run preview` | Preview the production build |

There is no lint or automated test script configured in this project.

## Manual testing

1. Open the home scanner, choose a sample (for example a fake OTP message), and run the check.
2. Confirm Listen buttons exist under only the Warning Signs and What to Do Next sections, with none in the ScamGuard card or Learn page.
3. Press `အသံဖြင့် နားထောင်ရန်` on one section: verify the Myanmar demo listening label and animated ScamGuard avatar.
4. Start the other section while one is running: verify the first timer stops and only one simulation runs.
5. Press `ရပ်ရန်`: verify the player returns to idle immediately.
6. Let a simulation run for 7 seconds: verify it returns to idle automatically.
7. Open browser DevTools Network tab: verify no `/api/tts` or external TTS requests are made and no audio is played.

## Limitations

- Playback on scan results is currently a visual 7-second simulation, not real speech.
- OCR and image classification remain demo-only/simulated as described on the About page.
- Scam detection uses transparent client-side rules, not a trained AI model.
- Email sender checks use built-in heuristics and a short list of known organization domains; they cannot verify every real bank or company domain.
- Simulated playback is intentionally limited to the two scan-result sections; other text is read-only.
