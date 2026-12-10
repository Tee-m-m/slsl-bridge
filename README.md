# SLSL Bridge

**SLSL Bridge** is an on-device Sri Lankan Sign Language (SLSL) communication aid built for public service counters — hospitals, police desks, banks, and government offices — where no sign language interpreter is present.

> **Disclaimer:** SLSL Bridge is a communication aid only and is **not** a certified SLSL interpreter. All recognition outputs require explicit signer confirmation before being shown or spoken to counter staff.

---

## Repository Structure

```
slsl-bridge/
├── src/
│   ├── agents/        Gemini agents (context, reply, orchestrator, prompts, service)
│   ├── components/    Shared UI (webcam capture, action icon cards)
│   ├── recognition/   MediaPipe landmark normalisation + DTW k-NN matcher
│   ├── screens/       Home, Counter, Enrol, Demo, Self-Test, History
│   ├── speech/        Web Speech API (TTS and speech recognition)
│   ├── storage/       IndexedDB persistence
│   ├── i18n/          Sinhala / Tamil / English UI strings
│   ├── App.tsx, main.tsx, index.css
├── data/phrases.json  Starter phrase set (edit to add phrases)
├── server.ts          Express server: serves the app and proxies Gemini calls
├── docs/              Implementation plan, submission checklist, GitHub guide
├── index.html, vite.config.ts, tsconfig.json, package.json
└── .env.example       Copy to .env and add your Gemini API key
```

---

## Architecture

```mermaid
flowchart LR
  Cam["Webcam (Browser)"] --> MP["MediaPipe HandLandmarker + PoseLandmarker"]
  MP --> Norm["Shoulder-Midpoint Normalization + 30-Frame Resampling"]
  Norm --> DTW["DTW + k-NN Matcher vs IndexedDB Samples"]
  DTW --> Gate{"Signer Confirms? (Yes / No)"}
  Gate -- "Confidence < 0.6" --> Repeat["Trilingual Repeat Prompt"]
  Gate -- "Confirmed" --> Orch["Agent Orchestrator"]
  Orch --> Context["Context Agent (/api/gemini/context -> Gemini Flash)"]
  Context -- "Offline / Error Fallback" --> Static["Pre-written Trilingual Phrase Fallback"]
  Context --> Staff["Staff Screen (Sinhala + Tamil + English + Web Speech TTS)"]
  Staff --> ReplyIn["Staff Voice (SpeechRecognition) or Typed Reply"]
  ReplyIn --> ReplyAgent["Reply Agent (/api/gemini/reply -> Gemini Flash)"]
  ReplyAgent --> DeafCards["Deaf Screen (1-3 Action Icon Cards + Plain Trilingual Text)"]
```

---

## Local Setup & Run

### Prerequisites
- Node.js 20+
- A Gemini API key (`GEMINI_API_KEY` or `VITE_GEMINI_API_KEY`)

### Quick Start

```bash
npm install
cp .env.example .env
# Add your GEMINI_API_KEY (or VITE_GEMINI_API_KEY) inside .env
npm run dev
```

Open `http://localhost:3000`.

### Adding More Signs
Edit `/data/phrases.json` to add new high-stakes phrases (`id`, `english`, `sinhala`, `tamil`, `category`, `fallbackSentences`), or add custom phrases directly inside **Enrol** mode and export/import them as JSON.

---

## Deployment Guide

### Option A: Google Cloud Run (Recommended — Full Stack with Server Proxy)
1. Build the production frontend bundle:
   ```bash
   npm run build
   ```
2. Deploy from source to Cloud Run:
   ```bash
   gcloud run deploy slsl-bridge \
     --source . \
     --region asia-south1 \
     --allow-unauthenticated \
     --set-env-vars NODE_ENV=production \
     --set-secrets GEMINI_API_KEY=gemini-api-key:latest
   ```
   Cloud Run runs `npm start` (`NODE_ENV=production tsx server.ts`) on port `3000`/`$PORT`, serving both the static Vite bundle and the `/api/gemini/*` endpoints.

### Option B: Firebase Hosting + Cloud Run Backend Rewrite
1. Initialize Firebase Hosting (`firebase init hosting`) with `"public": "dist"`.
2. Add a rewrite in `firebase.json` routing `/api/**` to your Cloud Run service `slsl-bridge`:
   ```json
   {
     "hosting": {
       "public": "dist",
       "rewrites": [
         { "source": "/api/**", "run": { "serviceId": "slsl-bridge", "region": "asia-south1" } },
         { "source": "**", "destination": "/index.html" }
       ]
     }
   }
   ```
3. Run `npm run build && firebase deploy --only hosting`.

---

## Google AI and Tools Used

- **Gemini API (`@google/genai`, `gemini-4-hydrogen`)**: Powers the **Context Agent** (disambiguating signed phrase candidates by counter type into simultaneous Sinhala, Tamil, and English polite sentences using strict `responseSchema` JSON outputs) and the **Reply Agent** (condensing staff replies into simple trilingual instructions paired with 1–3 fixed visual icon keys).
- **Google AI Studio**: Used to prototype system instructions, JSON schemas, and build/test the full-stack application.
- **MediaPipe Tasks Vision (`@mediapipe/tasks-vision`)**: Runs `HandLandmarker` and `PoseLandmarker` entirely in the browser for privacy-preserving, low-latency skeletal landmark capture.
- **AI Coding Assistants**: Used for TypeScript/React scaffolding, DTW normalization math, and trilingual UI layout refinement.

---

## Limitations and Future Work

1. **Not Yet Validated with Deaf SLSL Signers**: All self-test tools are explicitly labeled *"Team test, not validated with deaf signers"*. Co-design and field testing with the Sri Lankan Deaf community and certified SLSL interpreters is required before real-world clinical or legal deployment.
2. **Small Starter Vocabulary**: Ships with 12 high-stakes starter phrases and relies on per-user 5-sample enrolment. Continuous SLSL grammar, facial expressions (non-manual markers), and fingerspelling are not yet modeled.
3. **Environmental & Signer Variation**: Rapid camera motion, poor counter lighting, occlusions, or signing outside shoulder-width framing degrade DTW + k-NN accuracy.
4. **Device Voice Availability (`si-LK` / `ta-LK`)**: Web Speech `speechSynthesis` depends on OS-installed Sinhala and Tamil voices; the app displays an explicit warning and falls back gracefully when a device lacks native `si-LK` or `ta-LK` voices.

---

## 3-Minute Demo Script

- **0:00 – 0:30 | Problem & Setup (Home Screen)**: Introduce the communication gap at Sri Lankan hospital, police, bank, and government counters. Show the UI language switcher (English / සිංහල / தமிழ்), select **Hospital**, and point out the non-certified interpreter disclaimer.
- **0:30 – 1:15 | Enrol & On-Device Privacy (Enrol Screen)**: Show the 12 starter phrases in `/data/phrases.json`, record a live webcam sign showing MediaPipe Hand + Pose landmarks normalized to shoulder midpoint/width (30 frames) stored strictly in IndexedDB, and highlight JSON import/export.
- **1:15 – 2:00 | Scripted Hospital Demo (Demo Mode)**: Open **DEMO MODE** so judges see the uninterrupted end-to-end flow: simulated SLSL signs (`Pain` + `Chest` + `Since morning`) -> Deaf user taps **Yes, that's what I meant** -> Gemini Context Agent generates simultaneous Sinhala, Tamil, and English sentences -> spoken aloud -> Nurse replies *"Please sit down and wait in Room 3. The doctor will examine you in 10 minutes."* -> Gemini Reply Agent displays `sit`, `wait`, and `doctor` icon cards with plain trilingual text.
- **2:00 – 2:35 | Live Counter Mode & Safety Gate**: Open **Counter Mode**, demonstrate the confirmation gate (`Nothing goes to staff until confirmed`), voice/typed reply fallback, and show what happens when confidence drops below `0.6` (Orchestrator refuses to guess and asks to repeat).
- **2:35 – 3:00 | Honest Evaluation & Local Control (Self-Test & History)**: Open **Self-Test** to show the Recharts accuracy chart, CSV export, and *"Team test, not validated with deaf signers"* notice, then open **History** and demonstrate **Delete All Data**.
