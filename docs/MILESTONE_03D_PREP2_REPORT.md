# SignBridge AI — Milestone 03D-Prep.2: Architecture Hardening & Vocabulary Explorer Handover Report

**Milestone:** Milestone 03D-Prep.2  
**Date:** November 18, 2026  
**Status:** COMPLETED — ALL TESTS PASSING, PRODUCTION BUILD SUCCEEDED  
**Mandatory Decision:** In strict adherence to project constraints, zero model training was performed, zero fake predictions or confidence values were returned, zero ISL demonstrations were invented, and the camera pipeline remains unaltered.

---

## 1. Executive Summary

Milestone 03D-Prep.2 addressed the architectural gaps, UI inconsistencies, and accessibility opportunities identified during the Milestone 03D-Prep.1 audit:

1. **Centralized Application Information & Status (`src/config/app-info.ts`):** Single source of truth for app version (`0.3.2`), milestone (`Milestone 03D-Prep`), and honest status labels. Replaced stale "M1 Prototype" badges across all core pages.
2. **Future Classifier Abstraction (`ISignClassifier` & `signClassifierService`):** Designed a decoupled, asynchronous model interface supporting `unloaded`, `loading`, `ready`, `model_unavailable`, and `error`. Defaults to `model_unavailable` with honest messaging: *"Live hand tracking is available. Sign recognition is not yet available because genuine training data is pending."*
3. **Interactive ISL Vocabulary Explorer (`src/components/text-to-sign/VocabularyExplorer.tsx`):** Built a searchable, filterable curriculum explorer for the 10 verified ISL signs + 1 idle class in `src/config/isl-vocabulary.ts`. Provides execution instructions, category filtering, handshape/movement requirements, and official ISLRTC citations. Correctly handles unsupported words without claiming automatic translation.
4. **Accessibility Enhancements:** Added keyboard focus trapping, `Escape` key dismissal, focus restoration, and dialog semantics (`role="dialog"`, `aria-modal="true"`) to `LandmarkRecorderModal.tsx`. Added a throttled polite screen reader live region (`aria-live="polite"`) to `CameraFeed.tsx` for meaningful camera and hand-tracking state changes.
5. **Output Reset & State Handling:** Wired the Clear button in `RecognitionOutput.tsx` and ensured all disabled controls communicate their state clearly.

---

## 2. Files Created

| File Path | Description |
| :--- | :--- |
| [`src/config/app-info.ts`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/config/app-info.ts) | Centralized configuration for application name, versioning, prototype stage, and honest vision/recognition capabilities. |
| [`src/services/ai/sign-classifier-service.ts`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/services/ai/sign-classifier-service.ts) | Singleton service implementing `ISignClassifier` interface with safe `model_unavailable` state and null predictions. |
| [`src/components/text-to-sign/VocabularyExplorer.tsx`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/components/text-to-sign/VocabularyExplorer.tsx) | Interactive ISL vocabulary database browser with live search, category filtering, and curriculum detail drawer. |
| [`test/milestone-03d-prep2.test.ts`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/test/milestone-03d-prep2.test.ts) | Unit tests verifying `APP_INFO`, `ISignClassifier`, vocabulary search/filtering, empty search states, and modal Escape handling. |
| [`docs/MILESTONE_03D_PREP2_REPORT.md`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/docs/MILESTONE_03D_PREP2_REPORT.md) | This comprehensive final handover report. |

---

## 3. Files Modified

| File Path | Nature of Modification | Rationale |
| :--- | :--- | :--- |
| [`src/components/common/Header.tsx`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/components/common/Header.tsx) | Replaced `"M1 PROTOTYPE"` badge with `APP_INFO.stageLabel.toUpperCase()`. Updated subtitle. | Eliminates outdated version badge. |
| [`src/components/common/Footer.tsx`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/components/common/Footer.tsx) | Replaced `"Milestone 1 Prototype"` with `APP_INFO.milestone` and `APP_INFO.stageLabel`. | Eliminates outdated milestone text. |
| [`src/pages/HomePage.tsx`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/pages/HomePage.tsx) | Replaced quick-stat `"Milestone 1 / Architecture & UI Ready"` with dynamic `APP_INFO.milestone` / `APP_INFO.stageLabel`. | Accurately represents project progress. |
| [`src/services/ai/types.ts`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/services/ai/types.ts) | Added `ClassifierModelStatus`, `ClassifierPredictionResult`, and `ISignClassifier` interface. | Provides the standard contract for future ML models. |
| [`src/components/sign-to-text/RecognitionOutput.tsx`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/components/sign-to-text/RecognitionOutput.tsx) | Added tri-state status indicators (Camera, Hand Tracking, Classifier), wired `handleClear`, and updated disclaimer copy. | Distinguishes working vision tracking from uncollected ML model; fixes dead Clear button. |
| [`src/pages/SignToTextPage.tsx`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/pages/SignToTextPage.tsx) | Passed `cameraStatus` and `detectedHandsCount` to `RecognitionOutput`. Updated action card badge. | Integrates live camera telemetry with output component. |
| [`src/components/sign-to-text/CameraFeed.tsx`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/components/sign-to-text/CameraFeed.tsx) | Added `srAnnouncement` polite live region (`aria-live="polite"`), updated only on meaningful state transitions. | WCAG accessibility compliance for screen reader users. |
| [`src/components/sign-to-text/LandmarkRecorderModal.tsx`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/components/sign-to-text/LandmarkRecorderModal.tsx) | Added keyboard focus trap, `Escape` key dismissal, focus restoration on close, and `role="dialog"` attributes. | Prevents keyboard users from navigating behind open modal dialog. |
| [`src/components/text-to-sign/TextInputPanel.tsx`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/components/text-to-sign/TextInputPanel.tsx) | Disabled the voice input button and added explicit `title` and `aria-label` stating Web Speech API is planned for Milestone 4. | Communicates disabled feature state clearly. |
| [`src/components/text-to-sign/SignDisplayPlaceholder.tsx`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/components/text-to-sign/SignDisplayPlaceholder.tsx) | Added check against `ISL_VOCABULARY`. If input matches verified sign, shows verified instruction. If not, shows honest notice. | Grounds text demonstration in verified curriculum without fake video. |
| [`src/pages/TextToSignPage.tsx`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/pages/TextToSignPage.tsx) | Integrated `VocabularyExplorer` component below the text input grid with mutual sign selection linking. | Makes Text-to-Sign immediately educational and interactive. |
| [`src/config/roadmap.ts`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/config/roadmap.ts) | Clarified Step 3 title and description (M03B/C/D-Prep data collection architecture). | Roadmap reflects reality of collection campaign. |

---

## 4. Architecture Changes

### Before (Tightly coupled UI & unrepresented ML state):
```
Camera Feed ──> MediaPipe ──> Local Landmarks ──> [No Abstraction]
                                                        │
RecognitionOutput ──> Hardcoded "Milestone 2 & 3 in development"
```

### After (Decoupled Tri-State Architecture):
```
Camera Feed (Active / Idle)
      │
      ▼
MediaPipe Vision (GPU / CPU Fallback) ──> Real-time Skeleton Overlay (Canvas)
      │
      ▼
Domain HandLandmarkResult (Left / Right Keypoints)
      │
      ▼
Canonical 137D Normalizer & Circular Frame Buffer (30 Resampled Frames)
      │
      ▼
ISignClassifier Abstraction (SignClassifierService)
      ├── Status: 'model_unavailable' (Honest: Awaiting adult deaf volunteer dataset)
      ├── Predict: Resolves to null (Strictly no fake predictions or fabricated scores)
      └── Dispose: Clean tensor/memory teardown contract
      │
      ▼
RecognitionOutput (Displays tri-state strip: Camera | Hand Tracking | Classifier Status)
```

---

## 5. Classifier Abstraction Design

The future classifier contract is defined in [`src/services/ai/types.ts`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/services/ai/types.ts) and implemented in [`src/services/ai/sign-classifier-service.ts`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/services/ai/sign-classifier-service.ts):

```ts
export type ClassifierModelStatus = 
  | 'unloaded' 
  | 'loading' 
  | 'ready' 
  | 'model_unavailable' 
  | 'error';

export interface ISignClassifier {
  readonly id: string;
  readonly name: string;
  readonly supportedVocabularyVersion: string;
  readonly featureDimension: number;
  readonly timesteps: number;

  getStatus(): ClassifierModelStatus;
  getStatusMessage(): string;
  loadModel(modelPath?: string): Promise<boolean>;
  predict(featureWindow: Float32Array[]): Promise<ClassifierPredictionResult | null>;
  dispose(): void;
}
```

### Key Design Safeguards:
- **Zero Prediction Fabrication:** `predict()` strictly returns `null` unless a valid trained model is loaded (`isReady() === true`).
- **Honest Status by Default:** Initialized to `model_unavailable` with description: *"Live hand tracking is available. Sign recognition is not yet available because genuine training data is pending."*
- **Async Compatible:** Designed to support asynchronous inference using future `@tensorflow/tfjs` or `onnxruntime-web` execution backends.

---

## 6. Vocabulary Explorer Functionality

The new `VocabularyExplorer` component in [`src/components/text-to-sign/VocabularyExplorer.tsx`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/src/components/text-to-sign/VocabularyExplorer.tsx) provides:

1. **Curriculum Index:** Renders all 11 verified configuration entries (10 lexical signs + 1 idle noise class) from `src/config/isl-vocabulary.ts`.
2. **Search Capability:** Instant filtering across English label (`label`), Hindi label (`hindiLabel`), machine ID (`id`), category (`category`), and articulation instructions (`instructionPrompt`).
3. **Category Filtering:** Pill buttons allow filtering by category (`greetings`, `adjectives`, `commands`, `food_drink`, `emergency`, `education`, `time`, `etiquette`, `system`).
4. **Execution Details:** Clicking any sign reveals its verified articulation prompt, handshape requirements (`one_hand` vs `two_hands`), motion type (`static` vs `dynamic`), and official curriculum citation (e.g., *"ISLRTC Basic Curriculum Module 1.2"*).
5. **Empty Search Handling:** If a user searches for an unverified term (e.g., *"superman"*), displays an informative empty state explaining that the prototype currently indexes 10 verified lexical signs, and offers a one-click "Clear Filters" button.
6. **Cross-Component Linking:** When a user enters a phrase in `TextInputPanel` (e.g., *"Namaste"*), `SignDisplayPlaceholder` detects the verified sign match and surfaces a link to jump directly to its entry in the explorer.

---

## 7. Accessibility Improvements

1. **Modal Focus Trap (`LandmarkRecorderModal.tsx`):**
   - Intercepts `Tab` and `Shift+Tab` keydown events. When the user reaches the first or last focusable element in the modal, focus automatically wraps around, preventing keyboard focus from escaping into background page elements.
   - Saves `document.activeElement` when opened and automatically restores focus to the triggering element on close.
2. **Modal Escape Dismissal:**
   - Pressing the `Escape` key immediately closes the modal.
3. **Dialog Semantics:**
   - Added `role="dialog"`, `aria-modal="true"`, `aria-labelledby="landmark-recorder-title"`, and `aria-describedby="landmark-recorder-desc"`.
   - Close button explicitly labelled with `aria-label="Close Data Collection Studio"`.
4. **Polite Screen Reader Announcements (`CameraFeed.tsx`):**
   - Implemented an `<div role="status" aria-live="polite" className="sr-only">`.
   - Announces meaningful events only: *"Camera and hand tracking active"*, *"Camera stopped"*, *"Camera permission denied"*, *"One hand detected"*, *"Both hands detected"*, and *"No hands detected in camera frame"*.
   - Avoids repetitive spam by throttling hand detection announcements to once per second on state transitions only.
5. **Form & Button Labeling:**
   - Added `aria-label` to clear buttons, search inputs, and explicitly disabled voice/TTS controls.

---

## 8. Privacy and Safety Considerations

- **Local Execution Invariant:** 100% preserved. No webcam frames, audio, or landmark data leave the browser.
- **Adult-Only Safeguard:** `LandmarkRecorderModal` continues to mandate explicit adult participant confirmation ($18+$) and informed consent before any recording can occur.
- **Data Anonymization:** Signer IDs remain anonymized (`P01`–`P05`). Real names or biometric identifiers are never collected.

---

## 9. Tests Added & Modified

Created [`test/milestone-03d-prep2.test.ts`](file:///c:/Users/prakh/Documents/personal%20projects/sign%20ai/test/milestone-03d-prep2.test.ts) containing 6 comprehensive test suites:
- **Test 1:** Validates `APP_INFO` constants, version strings, and honest recognition disclaimers.
- **Test 2:** Validates `SignClassifierService` singleton, `model_unavailable` initial status, null predictions, and resource disposal.
- **Test 3:** Tests vocabulary search and filtering logic by English label, Hindi label, category, hand requirement, and motion type.
- **Test 4:** Verifies empty search handling for non-existent vocabulary terms.
- **Test 5:** Verifies optional field handling (e.g. `regionalVariantNote`) across all 11 signs.
- **Test 6:** Tests modal `Escape` key event handling logic.

---

## 10. Actual Test Execution Results (`npm test`)

```powershell
> signbridge-ai@0.1.0 test
> vitest run

 RUN  v5.1.1 C:/Users/prakh/Documents/personal projects/sign ai

 ✓ test/milestone-03b.test.ts (7 tests) 15ms
 ✓ test/milestone-03d-prep2.test.ts (6 tests) 8ms
 ✓ test/milestone-03c-pipeline.test.ts (4 tests) 86ms
 ✓ test/milestone-03c-readiness.test.ts (5 tests) 2294ms
   ✓ Milestone 03C.2 Verification 4: End-to-end Python audit on exported JSON file 908ms
   ✓ Milestone 03C.2 Verification 5: Python audit script rejects invalid schemas, 136D, duplicates, unknown classes, test fixtures 1287ms

 Test Files  4 passed (4)
      Tests  22 passed (22)
   Duration  3.71s (tests 88%, import 6%, transform 4%, worker 3%)
```
**Outcome:** All 22 tests across 4 test suites passed with 100% success.

---

## 11. Actual Production Build Results (`npm run build`)

```powershell
> signbridge-ai@0.1.0 build
> tsc -b && vite build

vite v6.4.6 building for production...
transforming...
✓ 2121 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   1.10 kB │ gzip:   0.59 kB
dist/assets/index-ZP4EfB0j.css   41.96 kB │ gzip:   7.48 kB
dist/assets/index-B3CGre7j.js   410.05 kB │ gzip: 119.80 kB
✓ built in 9.01s
```
**Outcome:** TypeScript compiler (`tsc -b`) and Vite production bundle generation completed cleanly with exit code 0 and zero errors.

---

## 12. Known Limitations

1. **Training Dataset Unavailability:** Genuine ISL recordings from adult deaf signers have not yet been collected; model weights remain unavailable.
2. **Text-to-Sign Digital Assets:** Digital video demonstrations and 3D signing avatars are planned for Milestone 4; only textual curriculum instructions are rendered.
3. **URL Routing:** Page navigation uses React state rather than HTML5 URL history routing (deliberately kept out of scope for this milestone).

---

## 13. Features Deliberately Left Unimplemented

In strict compliance with Milestone 03D-Prep.2 instructions, the following items were not implemented:
- No model training or simulated prediction generation.
- No live connection between the camera feed and classifier.
- No installation of `@tensorflow/tfjs` or `onnxruntime-web`.
- No URL/hash navigation.
- No offline MediaPipe asset bundling.
- No synthetic video or avatar animation playback.
- No automated continuous sentence translation.

---

## 14. Recommended Next Milestone

**Recommended Next Step:** **Volunteer Pilot Data Collection Campaign (Adult Volunteers `P01`–`P05`)**
- Use the verified **Landmark Recorder Modal** to collect 10 repetitions per sign across 5 adult signers ($550$ sequences total).
- Once collected, pass the JSON exports to `scripts/train_classifier.py` to train the first genuine ISL gesture classification model for Milestone 03D.
