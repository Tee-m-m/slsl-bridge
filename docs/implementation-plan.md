# SLSL Bridge

SLSL Bridge is a mobile-first, high-contrast communication aid that bridges deaf Sri Lankan Sign Language (SLSL) users and counter staff at hospitals, police stations, banks, and government offices. It pairs on-device hand and pose landmark recognition with structured Gemini agents that generate simultaneous Sinhala, Tamil, and English phrasing and convert staff replies into simple trilingual text and clear visual icon cards.

## User Review & Critical Decisions

> [!IMPORTANT]
> The following architectural and UX choices were confirmed during clarification and shape the implementation below.

- **Confirmed Decision 1 — Hybrid Gemini Proxy with `VITE_GEMINI_API_KEY` Support**: A lightweight local Express server runs alongside Vite on `npm run dev` to expose structured Gemini endpoints using `GEMINI_API_KEY` (or `VITE_GEMINI_API_KEY` from `.env`), keeping the `@google/genai` SDK and key handling off the browser bundle while requiring zero external backend or database setup.
- **Confirmed Decision 2 — High-Contrast Daylight Light Theme with Dark Toggle**: The default palette is a crisp, outdoor/counter-readable light theme (`#F8FAFC` canvas, `#FFFFFF` structural cards, `#0F172A` primary ink, `#0F766E` teal primary accent, `#B45309` amber confirmation cues) paired with an explicit header toggle for high-contrast dark mode (`#090D16` canvas, `#111827` surfaces).
- **Confirmed Decision 3 — Simultaneous Trilingual Text Generation with Selectable UI Language**: Users can switch the interface chrome between English, සිංහල (Sinhala), and தமிழ் (Tamil) at any time, while every Context Agent and Reply Agent generation outputs **Sinhala, Tamil, and English simultaneously** so deaf signers and staff of any language background can read side-by-side.

---

## 1. Overview & Core Concept

- **What It Does**: Captures webcam hand and upper-body pose landmarks in the browser using MediaPipe, matches signed sequences against locally enrolled samples via Dynamic Time Warping (DTW) + k-nearest-neighbour (k-NN), passes top candidates through a confirmation-gated Gemini Context Agent to produce polite trilingual sentences with speech output, and translates spoken or typed staff replies back into plain trilingual text paired with universal action icons.
- **Target Audience / Persona**: Deaf Sri Lankan citizens visiting public service counters (hospitals, police desks, banks, divisional secretariats) and frontline counter staff who have no sign language interpreter available.
- **Key Value**: Gives the deaf signer full agency through an explicit "Yes, that's what I meant / No, try again" confirmation gate before anything is spoken to staff, works across all three national languages at once, and stores all sign samples and session logs strictly on the user's device.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Home Setup**: Select preferred UI language (English, Sinhala, Tamil) and active service counter (`Hospital`, `Police`, `Bank`, `Government`), review local enrolled-sign readiness, see the non-certified interpreter disclaimer, and launch directly into Counter Mode, Demo Mode, Sign Enrolment, Self-Test, or Session History.
  2. **Counter Mode (Split Screen — Portrait Stacked / Landscape Side-by-Side)**:
     - *Deaf Signer Pane*: Displays live mirrored webcam video with MediaPipe hand + pose skeleton overlay, an automatic hands-raised / hands-rested signing detector plus a large "Hold to Sign" fallback button, the top 3 recognised phrase candidates with confidence percentages, and oversized **Yes, that's what I meant** / **No, try again** confirmation buttons. Nothing is transmitted to the staff pane or spoken aloud until confirmed. Once the staff member replies, this pane displays the Reply Agent's simple plain-language Sinhala, Tamil, and English message alongside 1–3 oversized visual icon cards (`wait`, `sit`, `sign_here`, `pay`, `doctor`, `police`, `documents`, `water`, `yes`, `no`, `repeat`).
     - *Counter Staff Pane*: Displays the confirmed polite sentence in Sinhala, Tamil, and English simultaneously, provides one-tap `speechSynthesis` playback (`si-LK`, `ta-LK`, `en-US` with automatic fallback voice selection and an explicit warning when a local OS Sinhala/Tamil voice is unavailable), and offers **Reply by Voice** (Web Speech API) plus a fast typed-reply input field.
  3. **Demo Mode (Hospital Scripted Flow)**: Clearly labeled with a persistent **DEMO** indicator; walks step-by-step or auto-plays a realistic hospital intake scenario (`pain` + `chest` + `since morning` → Context Agent trilingual output + voice playback → Nurse reply *"Please sit and wait, the doctor will see you shortly"* → Reply Agent outputs plain Sinhala/Tamil/English + `sit`, `wait`, `doctor` icon cards) using simulated recognition so the entire workflow can be demonstrated reliably even without live signing.
  4. **Enrol a Sign Mode**: Lets users select from 12 starter high-stakes phrases (or add custom phrases), record 5 normalized 30-frame webcam samples per phrase with real-time frame/landmark quality feedback, delete individual samples, and import/export the full sign dataset as JSON.
  5. **Self-Test Mode**: Clearly labeled *"Team test, not validated with deaf signers"*; runs live recognition trials against enrolled phrases, lets the tester mark each result Correct or Incorrect, charts per-phrase accuracy with Recharts, and exports results to CSV.
  6. **Session History**: Lists locally stored Counter interactions and Self-Test summaries from IndexedDB with filtering and a prominent **Delete All Data** action.

- **Visual Identity & Theme**:
  - *Aesthetic Direction*: High-legibility civic accessibility utility—calm, uncluttered, daylight-ready surfaces with strong typographic contrast and large tactile controls designed for stressful public counter environments.
  - *Color Palette & Mood*: Uses a 60-30-10 balance across Tailwind semantic tokens (`--background`: `#F8FAFC` light / `#090D16` dark; `--surface`: `#FFFFFF` light / `#111827` dark; `--foreground`: `#0F172A` light / `#F8FAFC` dark; `--primary`: `#0F766E` civic teal; `--accent`: `#D97706` confirmation amber; semantic `#16A34A` confirm green and `#DC2626` retry/alert crimson paired with explicit icons and text labels).
  - *Typography & Hierarchy*: `Plus Jakarta Sans` for crisp Latin UI display/body, paired natively with `Noto Sans Sinhala` and `Noto Sans Tamil` from Google Fonts for balanced trilingual rendering, plus `JetBrains Mono` (`tabular-nums`) for confidence scores, frame counters, and test accuracy metrics.
  - *Component Styling & Layout*: Clean 3-zone top bar (Brand wordmark, concise single-line navigation links, and Theme + UI Language quick action) with a mobile bottom navigation bar respecting the 15% sticky height cap, minimum `44px × 44px` touch hitboxes (`56px+` for Deaf-side primary actions), single-level hairline-bordered containers, and zero pill-badge clutter.

- **Interactive Feedback & Motion**: Smooth `150ms–200ms` compositor-only transitions (`transform`, `opacity`), explicit permission-denied recovery guides for camera and microphone, MediaPipe WASM/model download progress states, and clear inline banners when offline fallback sentences or missing system TTS voices are active.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Client-Side Normalised Landmark DTW + k-NN Recognition**:
  - *Chosen Approach*: Extract 21 landmarks per hand plus upper-body pose landmarks (shoulders, elbows, wrists) via MediaPipe Tasks Vision in the browser, normalize coordinates relative to the shoulder midpoint and scale by shoulder width, resample each gesture to 30 frames, and classify via multivariate Dynamic Time Warping with k-NN ($k=3$).
  - *Why*: Runs 100% locally in the browser with zero video uploaded to any server, works immediately after recording just 5 samples per phrase, and produces honest top-3 candidate distances and calibrated confidences.
  - *Alternatives Considered*: Training an in-browser neural classifier (requires dozens of samples per class and brittle training delays) or sending raw video frames to an LLM (high latency, bandwidth cost, and privacy risk).

- **Decision 2 — Confidence Threshold Orchestration (`< 0.6` Repeat Gate) + Offline Phrase Fallback**:
  - *Chosen Approach*: The Orchestrator routes confirmed phrase candidates to the Context Agent only when top confidence $\ge 0.6$; below `0.6`, it returns a polite "please repeat" prompt in Sinhala, Tamil, and English without guessing. Gemini calls use exponential-backoff retries and fall back to pre-written trilingual polite sentences stored per phrase if offline or unreachable.
  - *Why*: Prevents dangerous misinterpretation at medical, legal, or financial counters while ensuring the aid still functions in low-connectivity Sri Lankan public offices.
  - *Alternatives Considered*: Always letting the LLM guess low-confidence signs (unacceptable safety risk at hospital/police counters).

- **Decision 3 — Local IndexedDB Persistence Only**:
  - *Chosen Approach*: Store all enrolled landmark sequences, custom phrases, self-test trials, and session history strictly in browser IndexedDB, paired with JSON import/export and a single-click **Delete All Data** wipe.
  - *Why*: Eliminates server storage and privacy compliance overhead for sensitive medical or police counter interactions while surviving page refreshes.

---

## 4. Technical Architecture & Data Strategy

- **Architecture & Component Diagram**:

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                        Browser Application (React + Vite)                   │
│                                                                             │
│  ┌──────────────────────┐   ┌────────────────────┐   ┌───────────────────┐  │
│  │   Camera & Landmarks │   │  Recognition Engine │   │   Web Speech API  │  │
│  │  MediaPipe Hand +    │──▶│  Shoulder-Midpoint │   │  speechSynthesis  │  │
│  │  Pose Landmarker     │   │  Norm + 30-Frame   │   │  (si-LK / ta-LK)  │  │
│  └──────────────────────┘   │  Resample + DTW/kNN│   │  SpeechRecognition│  │
│                             └─────────┬──────────┘   └─────────▲─────────┘  │
│                                       │ Top-3 Candidates       │            │
│                                       ▼                        │            │
│  ┌─────────────────────────────────────────────────────────────┴─────────┐  │
│  │                     UI Screens & Confirmation Gate                    │  │
│  │   Home · Counter Mode (Deaf ↔ Staff) · Demo · Enrol · Self-Test · Log │  │
│  └───────────────┬─────────────────────────────────────────┬─────────────┘  │
│                  │ Confirmed Signs / Staff Reply           │ Persist        │
│                  ▼                                         ▼                │
│  ┌───────────────────────────────┐         ┌─────────────────────────────┐  │
│  │   Agent Orchestrator & Retry  │         │     IndexedDB Local Store   │  │
│  │  (Confidence < 0.6 Gate +     │         │  Samples · Phrases · Logs · │  │
│  │   Offline Phrase Fallback)    │         │  Self-Test Trials + Wipe    │  │
│  └───────────────┬───────────────┘         └─────────────────────────────┘  │
└──────────────────┼──────────────────────────────────────────────────────────┘
                   │ POST /api/gemini/context & /api/gemini/reply
                   ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                    Local Dev Proxy (Express + Vite Middleware)              │
│                                                                             │
│  Reads GEMINI_API_KEY / VITE_GEMINI_API_KEY ──▶ @google/genai (Gemini Flash)│
│  Enforces structured JSON schemas for Context Agent & Reply Agent           │
└─────────────────────────────────────────────────────────────────────────────┘
```

- **Data Model & State**:
  - **Starter & Custom Phrases**: Static metadata seed of 12 high-stakes phrases (`pain`, `chest`, `head`, `stomach`, `medicine`, `doctor`, `help`, `since morning`, `complaint`, `form`, `payment`, `water`) containing English label, Sinhala label, Tamil label, counter category, and pre-written polite trilingual fallback sentences.
  - **Enrolled Sign Sample**: `{ id, phraseId, frames: number[30][featureDim], createdAt, source }` stored in IndexedDB (`samples` object store).
  - **Session Exchange Log**: `{ id, timestamp, counterType, mode ('live' | 'demo'), recognisedPhrases, confirmedSentence: { sinhala, tamil, english, gloss }, staffReplyTranscript, simplifiedReply: { sinhala, tamil, english, icons } }` stored in IndexedDB (`sessions` object store).
  - **Self-Test Run**: `{ id, timestamp, phraseId, predictedPhraseId, confidence, isCorrect }` stored in IndexedDB (`selfTests` object store).

- **Interactive Component & State Mapping**:
  - **MediaPipe Capture Loop**: Initializes `HandLandmarker` and `PoseLandmarker` on mount with graceful loading progress and camera permission-denied error states; renders live mirrored skeleton overlay on `<canvas>`, tracks wrist-to-shoulder elevation to auto-start/auto-stop signing segments (plus manual Hold-to-Sign override), and emits normalized 30-frame feature sequences.
  - **Confirmation Gate**: Holds top-3 DTW + k-NN candidates inside Deaf Pane state; user taps **Yes, that's what I meant** (on #1 or any of the top 3 candidates) to invoke the Agent Orchestrator, or **No, try again** to discard and re-record cleanly.
  - **Agent Orchestrator**: Checks `topConfidence >= 0.6`; calls Context Agent (`/api/gemini/context` using `gemini-4-hydrogen` with strict JSON `responseSchema`) or returns the trilingual repeat prompt; on network/API failure, retries with backoff and falls back seamlessly to the phrase's local trilingual sentence. Staff replies route through Reply Agent (`/api/gemini/reply`) to yield simultaneous plain Sinhala/Tamil/English text and 1–3 validated icon keys.
  - **Self-Test & History**: Live test runner computes per-phrase accuracy and renders a responsive Recharts bar chart with CSV download; History view renders searchable session logs and clears all IndexedDB object stores on confirmed **Delete All Data**.
