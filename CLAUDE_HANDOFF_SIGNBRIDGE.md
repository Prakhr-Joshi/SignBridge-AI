# SignBridge AI — Technical Handoff Document for Claude

**Document Date**: 2026-11-28  
**Project Root**: `C:\Users\prakh\Documents\personal projects\sign ai`  
**Repository Remote**: `https://github.com/Prakhr-Joshi/SignBridge-AI.git`  
**Integration Branch**: `ui-development`  
**Target Architecture**: Two-Way Indian Sign Language (ISL) Communication Platform  

---

## 1. Project Overview & Objective

**SignBridge AI** is an open-source, privacy-first, browser-native accessibility platform designed to enable two-way communication between the Deaf and hard-of-hearing community and hearing individuals using Indian Sign Language (ISL):
- **Direction A (Sign-to-Text)**: Real-time computer vision using MediaPipe Hand Landmarker (`0.10.21`) running entirely in the client browser, capturing landmark spatial coordinates, normalizing temporal frames into fixed-size feature vectors (137 dimensions), and passing them to an ISL temporal gesture classifier.
- **Direction B (Text-to-Sign)**: Deterministic, vocabulary-grounded text-to-sign engine matching natural language input (English and Hindi) against verified Indian Sign Language Research and Training Centre (ISLRTC) curriculum entries, providing structured articulation prompts, gloss sequences, and genuine video/media demonstrations where licensed assets exist, with honest missing-media fallbacks.

---

## 2. Technology Stack

- **Frontend Framework**: React 18.3.1 (React DOM 18.3.1)
- **Language**: TypeScript 5.7.2 (strict configuration, DOM and ESNext lib)
- **Build Tooling & Bundler**: Vite 6.0.1 (`@vitejs/plugin-react` 4.3.4)
- **CSS & UI Framework**: Tailwind CSS 3.4.16, PostCSS 8.4.49, Autoprefixer 10.4.20
- **Iconography**: Lucide React 1.16.0
- **Computer Vision Pipeline**: `@mediapipe/tasks-vision` 0.10.21 (WebAssembly-based HandLandmarker)
- **Audio / Speech Interface**: Browser-native Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)
- **Testing Framework**: Vitest 5.1.1 (Node/browser runner with pure strict assertions)
- **Dataset Audit Tooling**: Python 3 standard library audit scripts (`scripts/verify_dataset_quality.py`)

---

## 3. Repository Structure & Key Files

```
sign ai/
├── CLAUDE_HANDOFF_SIGNBRIDGE.md            # Technical handoff document for Claude (this file)
├── index.html                              # HTML entry point (title, viewport, root div)
├── package.json                            # Scripts, dependencies, and devDependencies
├── tsconfig.json                           # TypeScript compiler project configuration
├── tsconfig.app.json                       # App-specific TS rules
├── tsconfig.node.json                      # Node-specific TS rules
├── vite.config.ts                          # Vite configuration (port 5173, host enabled)
├── tailwind.config.js                      # Tailwind styling configuration
├── postcss.config.js                       # PostCSS plugins
│
├── src/
│   ├── main.tsx                            # React root rendering index.css and App
│   ├── App.tsx                             # Top-level shell with tab-based navigation
│   ├── index.css                           # Global Tailwind directives and base styles
│   ├── types/                              # Shared navigation and language type definitions
│   │   └── index.ts
│   │
│   ├── config/                             # Single sources of truth for configuration
│   │   ├── app-info.ts                     # Application metadata, version, links
│   │   ├── languages.ts                    # Supported languages (English, Hindi, etc.)
│   │   └── isl-vocabulary.ts               # Canonical 10-sign ISL vocabulary definition
│   │
│   ├── services/ai/                        # Core AI, CV, and translation contracts
│   │   ├── types.ts                        # Interfaces: HandLandmarker, Classifier, TextToSign
│   │   ├── text-to-sign-service.ts         # Deterministic Text-to-Sign matching engine
│   │   ├── frame-buffer.ts                 # Temporal sliding landmark window & quality checks
│   │   ├── landmark-normalizer.ts          # 137-dimensional spatial-temporal vector extraction
│   │   ├── dataset-export-service.ts       # Structured JSON dataset export and validation
│   │   └── isl-classifier.ts               # ISignClassifier interface & stub/prototype
│   │
│   ├── components/
│   │   ├── common/                         # Shared UI (Header, Navigation, StatusBadge)
│   │   ├── ui/                             # Primitive components (Button, Modal)
│   │   ├── sign-to-text/                   # Direction A components
│   │   │   ├── CameraFeed.tsx              # Webcam stream and video element wrapper
│   │   │   ├── RecognitionOutput.tsx       # Live classification prediction display
│   │   │   ├── HandLandmarkerService.ts    # MediaPipe hand tracking lifecycle
│   │   │   └── LandmarkRecorderModal.tsx   # Sign collection and quality-checking modal
│   │   └── text-to-sign/                   # Direction B components
│   │       ├── TextInputPanel.tsx          # Text input, Web Speech API mic, sample chips
│   │       ├── SignDisplayPlaceholder.tsx  # Sign sequence viewer, video player & fallback
│   │       └── VocabularyExplorer.tsx      # Interactive 10-sign curriculum browser
│   │
│   └── pages/
│       ├── HomePage.tsx                    # Landing overview and directional entry points
│       ├── SignToTextPage.tsx              # Direction A workspace
│       ├── TextToSignPage.tsx              # Direction B workspace
│       └── AboutPage.tsx                   # Project mission, ethics, and ISLRTC references
│
├── scripts/
│   ├── train_classifier.py                 # Multi-signer audit, held-out evaluation & training pipeline
│   └── verify_dataset_quality.py           # Independent Python validation audit script
│
├── training/
│   ├── class_map.json                      # Mapping of dataset folders to canonical 10 sign IDs
│   ├── extract_landmarks_from_videos.py    # MediaPipe Tasks HandLandmarker video ingestion pipeline
│   └── landmark_normalizer.py              # Exact 137D normalizer & temporal interpolator port
│
├── test/
│   ├── fixtures/
│   │   └── normalization_parity_fixture.json # 137D parity verification fixture (TS & Python)
│   ├── normalization-parity.test.ts        # Automated TS + Python 137D normalization parity test
│   ├── test_normalization_parity.py        # Python parity test script
│   ├── milestone-03b.test.ts               # Vocabulary config, normalization, buffer tests
│   ├── milestone-03c-pipeline.test.ts      # Pipeline integration & frame flow tests
│   ├── milestone-03c-readiness.test.ts     # Python audit validation & schema tests
│   ├── milestone-03d-prep2.test.ts         # Dataset schema and metadata verification tests
│   ├── milestone-phase1a.test.ts           # TextToSignService Phase 1A unit tests
│   └── milestone-phase1b-text-to-sign.test.ts # Complete Text-to-Sign Phase 1B test suite
│
├── model_card.json                         # Model card with held-out webcam evaluation policy & CC BY 4.0 attribution
└── public/
    └── examples/
        └── sample-isl-sequence.json        # Reference valid sequence fixture for schema audit
```

---

## 4. Completed Milestones

| Milestone | Status | Description | Verification Details |
| :--- | :--- | :--- | :--- |
| **Initial Git & Scaffolding** | Verified & Committed | Repository initialization, `.gitignore`, TypeScript/Vite setup. | Commit `4efe932` |
| **Milestone 03B** | Verified & Committed | Canonical 10-sign ISL vocabulary configuration (`isl-vocabulary.ts`), landmark sliding frame buffer (`frame-buffer.ts`), spatial-temporal 137D feature normalizer (`landmark-normalizer.ts`). | 15 tests passing |
| **Milestone 03C** | Verified & Committed | MediaPipe Hand Landmarker integration in browser, dataset recording modal with quality thresholds, Python dataset schema audit tool. | 9 tests passing |
| **Milestone 03D** | Verified & Committed | Dataset export schema v1.0.0, per-frame gap & missing-hand ratio metrics, resampled temporal vectors. | 8 tests passing |
| **Phase 1A (Text-to-Sign Engine)** | Verified & Committed | Initial `TextToSignService`, phrase template matching, basic sequence display, Web Speech mic integration. | Commit `5d6fbb1` |
| **Phase 1B (Complete Text-to-Sign)** | Verified & Committed | Hindi danda punctuation normalization, video player architecture with playback controls, honest missing-media fallbacks, sequence gloss pills, keyboard navigation (Left/Right arrows), speech recognition concurrency guards, live transcript preview, and privacy disclosure. | Commit `855ddcb`, 70 tests passing, build passing, live browser QA verified |
| **A11y & Contrast Fix** | Verified & Committed | HomePage hero secondary CTA contrast fix meeting WCAG AA/AAA (16.9:1). | Commit `984dc7c` |
| **Dataset Ingestion Pipeline** | Verified & Ready | `training/extract_landmarks_from_videos.py` with dynamic `class_map.json`, MediaPipe Tasks HandLandmarker 0.10.x, quality gates, schema v1.1.0, 137D parity tests (TS & Python), held-out webcam evaluation in `train_classifier.py`, model card, and attribution. | 72 tests passing, build passing |

---

## 5. Summary of Latest Development Changes

### 1. `src/services/ai/text-to-sign-service.ts`
- Added comprehensive normalization for Hindi danda (`।`) and double danda (`॥`) alongside Latin punctuation marks.
- Refined template matching output to include structured `templateName` and `templateReference`.
- Updated status notices to explicitly state that sequences are *"Prototype vocabulary sequences, not continuous autonomous ISL grammatical translations."*
- Updated token filtering so non-lexical words like `"please"` are reported in `unsupportedTokens`.

### 2. `src/services/ai/types.ts`
- Added `'empty'` to `TranslationMatchStatus`.
- Added optional `templateName` and `templateReference` fields to `TextToSignResult`.

### 3. `src/config/isl-vocabulary.ts`
- Added optional `videoUrl?: string;` property to `ISLSignDefinition`.
- Kept all 10 verified lexical signs without unverified video URLs, ensuring honest missing-media fallbacks.

### 4. `src/components/text-to-sign/SignDisplayPlaceholder.tsx`
- Complete visual presentation view with active sign title, English & Hindi labels, category, hand requirement, motion dynamics, and official ISLRTC articulation prompt.
- Video playback container with speed toggles (`0.5x`, `0.75x`, `1.0x`), loop toggle, loading state, and error handling.
- **Honest Missing-Media Fallback**: Displays *"Visual demonstration unavailable for this sign."* when no video is present.
- Sequence navigation: Previous/Next buttons with high contrast (`bg-slate-800 text-white`), sequential counter (`Sign X of Y`), clickable gloss pill list, and keyboard arrow key navigation.
- Deep link to inspect the sign in the Vocabulary Explorer.

### 5. `src/components/text-to-sign/TextInputPanel.tsx`
- Speech recognition lifecycle management: aborts prior instances before starting a new session; cleans up on unmount.
- Dual-locale support (`hi-IN` for Hindi, `en-IN` for English).
- Live transcript bar displaying interim speech results.
- Comprehensive error handling for microphone denial (`not-allowed`), silence (`no-speech`), and network errors.
- One-click sample phrase translation.
- Honest Web Speech API cloud vendor privacy disclosure.

### 6. `test/milestone-phase1b-text-to-sign.test.ts`
- 24 new automated unit tests covering normalization, English/Hindi matching, multi-word 2-grams, phrase templates, partial matches, missing media integrity, and async contracts.

---

## 6. Git Branches & Commit History

- **`master` Branch**: Locked to the initial commit `4efe932`. Must remain untouched until full integration testing and user sign-off.
- **`ui-development` Branch**: The active development and integration branch.
  - Commit `4efe932`: `feat: initial commit for SignBridge AI Indian Sign Language platform`
  - Commit `5d6fbb1`: `feat: implement Text-to-Sign translation engine`
  - Latest commit: Ready to commit and push the completed Text-to-Sign feature and this technical handoff.

---

## 7. Architecture & Data Flow

```mermaid
flowchart TD
    subgraph Direction_A["Direction A: Sign to Text"]
        Camera["Webcam Video Stream"] --> MP["MediaPipe HandLandmarker (0.10.21)"]
        MP --> FrameBuffer["Sliding Landmark Frame Buffer (30-60 fps)"]
        FrameBuffer --> Normalizer["Landmark Normalizer (137-dim vector)"]
        Normalizer --> Classifier["ISignClassifier (Model/Prototype)"]
        Classifier --> PredictionOutput["Live Prediction & Confidence UI"]
    end

    subgraph Direction_B["Direction B: Text to Sign"]
        UserInput["Text Area or Voice Input (Web Speech API)"] --> Normalization["Text Normalization (English + Hindi)"]
        Normalization --> TemplateMatcher["Phrase Template Matcher"]
        TemplateMatcher -->|Match| TemplateResult["Template Gloss Sequence"]
        Normalization -->|No Template| Tokenizer["2-Gram & Token Scanner"]
        Tokenizer --> VocabMatch["ISL Vocabulary Matcher (10 Signs)"]
        VocabMatch --> SequenceResult["Ordered Gloss Sequence + Unsupported Words"]
        TemplateResult --> Display["Sign Demonstration View (SignDisplayPlaceholder)"]
        SequenceResult --> Display
        Display --> Articulation["ISLRTC Articulation Prompt"]
        Display --> FallbackNotice["'Visual demonstration unavailable' Fallback"]
    end
```

---

## 8. Text-to-Sign: Implementation & Limitations

### Status: Implemented & Verified
- Complete normalization, 2-gram matching, phrase template sequencing, and unsupported word tracking.
- All 10 canonical lexical signs matched in both English and Hindi.
- Multi-sign sequence navigation with responsive UI and keyboard shortcuts.
- Honest missing-media fallback and Web Speech API error handling.

### Known Limitations:
1. **Lexical Scope**: Restricted to the 10 verified prototype signs and 4 phrase templates.
2. **Grammar Synthesis**: Indian Sign Language has independent morphology (SOV, spatial classifiers, Non-Manual Features). The current engine outputs *vocabulary sequences* or *template matches*; it is **not** an autonomous generative ISL translation model.
3. **Absence of Local Video Assets**: No verified MP4 files have been added to the repository yet. All 10 signs correctly fall back to text articulation instructions.

---

## 9. Sign-to-Text: Implementation & Remaining Work

### Status:
- **Implemented & Verified**:
  - `CameraFeed.tsx`: Webcam activation, permission handling, canvas overlay rendering.
  - `HandLandmarkerService.ts`: `@mediapipe/tasks-vision` initialization, hand tracking, 21 landmark coordinate extraction per hand.
  - `frame-buffer.ts`: Landmark sliding buffer, FPS tracking, frame gap validation, missing hand ratio.
  - `landmark-normalizer.ts`: Normalizes raw landmarks into 137-dimensional spatial vectors (wrist-relative translation, scale normalization, inter-hand distance).
  - `LandmarkRecorderModal.tsx`: Visual feedback and dataset sequence recording.
  - `dataset-export-service.ts`: Schema v1.0.0 JSON dataset export.
- **Implemented as Stub / Prototype**:
  - `isl-classifier.ts`: Contains the `ISignClassifier` contract, but returns placeholder predictions pending actual model weights.
- **Remaining Work**:
  1. Train a lightweight temporal classifier (e.g., 1D-CNN, GRU, or LSTM in ONNX/TensorFlow.js) on the 137D feature vectors.
  2. Load the trained model in `isl-classifier.ts` and connect predictions to `RecognitionOutput.tsx`.
  3. Calibrate detection confidence thresholds for the `idle_noise` rejection class.

---

## 10. MediaPipe Landmark Representation & Preprocessing

- **Input**: 21 3D hand landmarks per hand $(x, y, z)$ from MediaPipe Tasks Vision.
- **Feature Vector Structure (137 dimensions)**:
  - Dominant hand: 21 landmarks $\times$ 3 coordinates $(x, y, z) = 63$ features.
  - Secondary hand: 21 landmarks $\times$ 3 coordinates $(x, y, z) = 63$ features.
  - Hand presence flags: 2 features (dominant present, secondary present).
  - Spatial inter-wrist vector: 3 features $(\Delta x, \Delta y, \Delta z)$.
  - Dominant hand scale: 1 feature (wrist-to-MCP distance).
  - Secondary hand scale: 1 feature.
  - Temporal timestep delta: 1 feature.
  - Additional movement dynamics metrics: 3 features.
  - **Total**: Exactly 137 floating-point values per resampled frame.
- **Quality Gates**:
  - Minimum frames: 15 frames per sign repetition.
  - Minimum frame rate: 20 FPS.
  - Maximum allowable frame gap: 150 ms.
  - Maximum missing-hand ratio: 20%.

---

## 11. Dataset Research, INCLUDE Integration Findings & Access

### Status: Research Complete / Access Blocked
- **INCLUDE Dataset (AI4Bharat)**:
  - Indian Sign Language dataset consisting of 4,287 videos across 263 signs.
  - Contains signs matching our vocabulary (`namaste`, `good`, `bad`, `stop`, `eat`, `water`, `help`, `book`, `time`, `thankyou`).
  - **Access Blocker**: Raw video archives are hosted behind Google Drive authentication and institutional request forms. Sandboxed automated downloads and unauthenticated curl requests are blocked.
  - **Constraint**: Under no circumstances should unverified third-party mirror URLs or synthetic scraping workarounds be used.

---

## 12. Model Architecture & Training Status

- **Status**: Not Implemented / Planned.
- **Design Target**:
  - Target input: Window of 30 temporal frames $\times$ 137 features $= (30, 137)$.
  - Architecture: Lightweight 2-layer Bidirectional GRU (64 units) with Dropout (0.3) followed by a Dense layer with Softmax over 11 classes (10 signs + `idle_noise`).
  - Runtime: ONNX Runtime Web or TensorFlow.js running in client WebAssembly/WebGL.
  - Accuracy: Not measured (no weights loaded).

---

## 13. Tests & Build Status

- **Unit & Integration Tests**: **84 / 84 tests passed (100% pass rate)**:
  ```bash
  cmd /c "npm.cmd test"
  ```
  - `test/milestone-phase1b-text-to-sign.test.ts`: 24 passed
  - `test/milestone-phase1a.test.ts`: 22 passed
  - `test/milestone-03d-prep2.test.ts`: 8 passed
  - `test/milestone-03b.test.ts`: 7 passed
  - `test/knn-evaluation.test.ts`: 6 passed
  - `test/milestone-phase1-batch-recorder.test.ts`: 6 passed
  - `test/milestone-03c-readiness.test.ts`: 5 passed
  - `test/milestone-03c-pipeline.test.ts`: 4 passed
  - `test/normalization-parity.test.ts`: 2 passed
- **Production Build**: **Clean pass**:
  ```bash
  cmd /c "npm.cmd run build"
  ```
  - Compiles TypeScript via `tsc -b` and bundles via Vite in ~5.6 seconds.
  - Output files in `dist/` total ~493 kB uncompressed (~138 kB gzipped).

---

## 14. Known Bugs & Technical Debt

1. **High Contrast on Home Page Hero CTA**: Resolved — The secondary CTA button on `src/pages/HomePage.tsx` now uses `variant="secondary"` with `bg-white text-slate-900 hover:bg-slate-100` (16.9:1 contrast ratio, exceeding WCAG AA/AAA in default, hover, and focus states).
2. **Missing Media Files**: No local video demonstration files exist in `public/`.
3. **Web Speech API Browser Compatibility**: Native speech recognition does not work out-of-the-box on Firefox without toggling internal flags; the UI provides a clear notice recommending Chrome, Edge, or keyboard entry.
4. **Classifier Stub**: `isl-classifier.ts` is currently a structural stub without loaded neural network weights.

---

## 15. Licensing & Authenticity Constraints

1. **Zero Mock AI**: Never generate fake sign videos, random animations, or misleading illustrations.
2. **Explicit Fallback Requirement**: If a sign has no verified visual asset, display verified text information and state:
   > *"Visual demonstration unavailable for this sign."*
3. **Authentic Linguistic Grounding**: All 10 sign definitions are grounded in official ISLRTC curriculum specifications. Never invent gestures or guess translations.
4. **Attribution & Regional Differences**: Where regional variations exist (e.g. `bad` using pinky handshape in Northern/Central regions vs. inverted thumbs-down in Southern schools), note the regional context honestly.
5. **No Hallucinated Synonyms**: Do not map unverified words into signs (e.g., do NOT map `drink` $\rightarrow$ `water`, `hello` $\rightarrow$ `namaste`, `thanks` $\rightarrow$ `thank_you`).

---

## 16. Immediate Next Steps in Priority Order

1. **Sign-to-Text Model Training & Integration**:
   - Collect or convert landmark sequences for the 10 ISL vocabulary classes into `(30, 137)` training tensors.
   - Train a lightweight GRU/LSTM model in Python and export to ONNX (`model.onnx`).
   - Implement `ONNXClassifier` in `src/services/ai/isl-classifier.ts` using `onnxruntime-web`.
2. **Licensed Visual Demonstrations**:
   - Source or film authentic, high-resolution ISL demonstrations for the 10 signs in collaboration with verified ISL signers.
   - Stage approved MP4 files in `public/videos/signs/<sign-id>.mp4` and configure `videoUrl` in `isl-vocabulary.ts`.
3. **ISL Grammar Rule Expansion**:
   - Add rule-based Subject-Object-Verb (SOV) reordering for basic English sentence inputs prior to gloss lookup.

---

## 17. Exact Commands for Running & Testing

```powershell
# 1. Install dependencies
cmd /c "npm.cmd install"

# 2. Run test suite
cmd /c "npm.cmd test"

# 3. Run production build
cmd /c "npm.cmd run build"

# 4. Start local development server
cmd /c "npm.cmd run dev -- --host"

# 5. Run Python dataset schema audit
python scripts/verify_dataset_quality.py public/examples/sample-isl-sequence.json
```

---

## 18. Explicit Instructions to Claude: What NOT to Change

1. **DO NOT touch branch `master`**: All ongoing work must remain strictly isolated on `ui-development`.
2. **DO NOT invent fake video players or stock graphics**: Preserve the honest missing-media fallback.
3. **DO NOT weaken dataset quality gates**: Keep minimum 20 FPS, 150 ms maximum gap, and 137-dimensional vector constraints.
4. **DO NOT invent unverified vocabulary**: Only the 10 verified lexical signs in `src/config/isl-vocabulary.ts` are active.
5. **DO NOT claim voice input is 100% local**: Maintain the Web Speech API vendor privacy disclosure.
6. **DO NOT claim Text-to-Sign is a deep learning model**: It is a deterministic vocabulary matcher and phrase template engine.
