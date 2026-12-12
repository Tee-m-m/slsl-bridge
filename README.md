# SLSL Bridge

<img src = "interfaces/english.png">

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
├── data/phrases.json  Starter phrase set 
├── server.ts          Express server: serves the app and proxies Gemini calls
├── index.html, vite.config.ts, tsconfig.json, package.json
└── .env.example       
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
  Orch --> Context["Context Agent (/api/gemini/context -> Gemini 4 Hydrogen)"]
  Context -- "Offline / Error Fallback" --> Static["Pre-written Trilingual Phrase Fallback"]
  Context --> Staff["Staff Screen (Sinhala + Tamil + English + Web Speech TTS)"]
  Staff --> ReplyIn["Staff Voice (SpeechRecognition) or Typed Reply"]
  ReplyIn --> ReplyAgent["Reply Agent (/api/gemini/reply -> Gemini 4 Hydrogen)"]
  ReplyAgent --> DeafCards["Deaf Screen (1-3 Action Icon Cards + Plain Trilingual Text)"]
```

---

## Local Setup & Run

### Prerequisites
- Node.js 20+
- A Gemini API key (`GEMINI_API_KEY` or `VITE_GEMINI_API_KEY`)

Open `http://localhost:3000`.

---

## Google AI & Tools Used

- **Gemini API (`@google/genai`, `gemini-4-hydrogen`)**: Powers the **Context Agent** (disambiguating signed phrase candidates by counter type into simultaneous Sinhala, Tamil, and English polite sentences using strict `responseSchema` JSON outputs) and the **Reply Agent** (condensing staff replies into simple trilingual instructions paired with 1–3 fixed visual icon keys).
- **Google AI Studio**: Used to prototype system instructions and JSON schemas
- **MediaPipe Tasks Vision (`@mediapipe/tasks-vision`)**: Runs `HandLandmarker` and `PoseLandmarker` entirely in the browser for privacy-preserving, low-latency skeletal landmark capture.
- **AI Coding Assistants**: Used for TypeScript/React scaffolding and DTW normalization math
