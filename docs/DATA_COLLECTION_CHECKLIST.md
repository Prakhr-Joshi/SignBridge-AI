# SignBridge AI — Data Collection Protocol & Checklist (Pilot Phase)

**Document Version:** 1.0.0  
**Target Milestone:** Milestone 03C.1 / 03C  
**Scope:** Browser-First ISL Prototype (10 Lexical Signs + 1 Idle/Noise Class)  
**Target Participants:** 5 Adult Signers (`P01` through `P05`)  

---

## 1. Ethical, Privacy, and Consent Standards (Mandatory)

> [!IMPORTANT]
> Strict Zero-Storage / Local-Only Architecture:  
> - No raw video, webcam imagery, or audio is ever recorded, buffered, stored to disk, or transmitted to any server.  
> - Only numerical hand landmark coordinates (21 keypoints per hand) and derived normalized geometric features are recorded.  
> - All recording occurs locally inside the volunteer's browser session.

### Pilot Participant Eligibility:
1. **Age Requirement:** Adults aged 18 or older only. Minor participation is **strictly prohibited** in this pilot.
2. **Voluntary Participation:** Volunteers must be informed of the research purpose and explicitly click **"I Agree & Consent"** in the Studio Modal.
3. **Right to Withdraw & Deletion:** 
   - A participant may abort the session or request deletion of their recorded JSON export at any time.
   - Simply clicking **"Clear Session"** in the UI wipes all in-memory recorded data immediately.
4. **Anonymization:**
   - Signer identities are strictly anonymized using IDs `P01`, `P02`, `P03`, `P04`, and `P05`.
   - Never record real names, personal contact information, or demographic metadata into sequence IDs or JSON exports.

---

## 2. Environment, Framing, and Lighting Setup

Prior to recording, ensure the physical setup meets the following conditions to avoid tracking dropouts:

| Parameter | Requirement | Why It Matters |
| :--- | :--- | :--- |
| **Lighting** | Diffuse, front-facing natural or room light | Backlighting creates hand silhouettes, causing MediaPipe landmark jitter and lost hand detections. |
| **Background** | Plain, non-cluttered, contrasting background | Complex backgrounds or flesh-toned curtains can cause false hand detection or tracking swaps. |
| **Camera Position** | Eye level or chest level, directly in front | Minimizes perspective distortion and ensures stable depth (`z`) coordinates. |
| **Signer Framing** | Upper torso and head visible; hands in clear view | Both hands must remain within the webcam frame during the entire gesture trajectory. |
| **Clothing** | Long sleeves rolled up to mid-forearm; high contrast | Bare wrists ensure unambiguous wrist landmark detection (`Landmark 0`). |
| **Distance** | 0.5 to 1.2 meters from the camera lens | Ensures hands occupy sufficient pixel resolution for accurate landmark regression. |

---

## 3. Signer Allocation & Strict Partitioning

To avoid data leakage and overoptimistic accuracy scores, SignBridge AI mandates **strict signer-disjoint partitioning**. Signers are partitioned as follows:

```
┌──────────────────────────────────────────────────────────┐
│                   TOTAL COHORT (5 Signers)                │
└──────────────────────────────────────────────────────────┘
      │                           │                    │
      ▼                           ▼                    ▼
[Train Split: 60%]          [Val Split: 20%]    [Held-out Test: 20%]
   P01, P02, P03                  P04                  P05
(Model parameter tuning)   (Early stopping/eval)   (Final generalization)
```

> [!CAUTION]
> **Strict Partitioning Rule:**  
> - `P05` is the **held-out test signer**.  
> - Sequences from `P05` must **never** be used during model training, learning-rate schedules, architecture selection, or threshold tuning.  
> - Model evaluation on `P05` reveals true unseen signer generalization.

---

## 4. Target Vocabulary & Repetition Quotas

### Target Distinctions: Pilot Goal vs. Minimum Viable Thresholds

It is essential to distinguish between the **Initial Pilot Target (the intended collection goal)** and the **Previously Specified Minimums (the absolute minimum viable threshold across all signers combined)**:

1. **Initial Pilot Target (Intended Collection Goal):**
   - **Participants:** 5 adult signers (`P01` through `P05`).
   - **Repetitions per Class per Signer:** **10 repetitions**.
   - **Classes:** 11 classes (10 lexical signs + 1 idle/noise class).
   - **Sequences per Signer:** $10 \text{ reps} \times 11 \text{ classes} = \mathbf{110\text{ sequences}}$ per signer.
   - **Total Cohort Target:** $110 \text{ sequences} \times 5 \text{ signers} = \mathbf{550\text{ sequences total}}$.
   - **Purpose:** Provides a balanced dataset yielding 330 training samples (P01–P03), 110 validation samples (P04), and 110 held-out test samples (P05) with uniform class representation.

2. **Previously Specified Minimums (Baseline Feasibility Threshold):**
   - **Lexical Signs:** At least **20 valid recordings per sign** across the entire dataset.
   - **Idle/Noise Class:** At least **30 valid idle/noise recordings** across the entire dataset.
   - **Total Minimum Threshold:** $(10 \times 20) + 30 = \mathbf{230\text{ valid sequences}}$ across all signers.
   - **Distinction:** These previously specified minimums represent the floor below which training cannot proceed with minimal statistical significance. The **initial pilot target (550 sequences total)** is the intended collection campaign goal.

### Pilot Vocabulary Breakdown Table (Target: 10 reps/signer)

| Sign ID | Sign Label | Articulation Type | Verification Level | Target Reps / Signer | Pilot Total (5 Signers) | Minimum Viable Total |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| `namaste` | Namaste / Welcome | Two-handed static/retracted | Verified (Official ISLRTC) | 10 | 50 | 20 |
| `good` | Good / Fine | One-handed (dominant thumb up) | Verified (Official ISLRTC) | 10 | 50 | 20 |
| `bad` | Bad / Dislike | One-handed (dominant thumb down) | Verified (Official ISLRTC) | 10 | 50 | 20 |
| `stop` | Stop / Halt | One/Two-handed open palm forward | Verified (Official ISLRTC) | 10 | 50 | 20 |
| `eat` | Eat / Food | One-handed fingers-to-mouth | Verified (Official ISLRTC) | 10 | 50 | 20 |
| `water` | Water / Drink | One-handed index/thumb to chin | Requires Expert Confirmation | 10 | 50 | 20 |
| `help` | Help / Assist | Two-handed fist on open palm | Requires Expert Confirmation | 10 | 50 | 20 |
| `book` | Book / Study | Two-handed palms open like book | Verified (Official ISLRTC) | 10 | 50 | 20 |
| `time` | Time / Clock | One-handed index tapping wrist | Verified (Official ISLRTC) | 10 | 50 | 20 |
| `thank_you`| Thank You | One/Two-handed chin to outward | Requires Expert Confirmation | 10 | 50 | 20 |
| `idle_noise`| Idle / Transition | Relaxed hands, scratching, resting | Background / Negative Class | 10 | 50 | 30 |
| **TOTAL** | **11 Classes** | — | — | **110 / signer** | **550 Total Target** | **230 Min Viable** |

---

## 5. Step-by-Step Recording Procedure

For each repetition, follow this exact workflow in the web UI:

1. **Launch Studio:** Open `http://localhost:5173`, go to **Sign to Text**, and click **Open Landmark Recorder**.
2. **Consent Confirmation:** Select the volunteer's assigned Signer ID (`P01`–`P05`), confirm eligibility, and click **I Agree & Consent**.
3. **Select Sign:** Choose the target sign from the dropdown list.
4. **Prepare:** Ensure both hands are positioned at resting or starting posture.
5. **Start Capture:** Click **Record Sequence**.
   - A **3-second visual countdown** (3, 2, 1) will display.
   - Perform the sign naturally and continuously during the **1,000ms capture window** (tracked by the progress bar).
6. **Automated Quality Audit:**
   - The system validates frame rate (target 30 FPS), duration (700–1500ms), frame gaps (<150ms), and hand visibility.
7. **Scrubber Review & Skeleton Replay:**
   - Use the slider to inspect the 30 resampled frames and skeleton rendering.
   - If tracking glitched or the signer made an error, click **Discard & Retake**.
   - If the sign was executed accurately, click **Accept & Save Sequence**.
8. **Repeat:** Complete the quota of 10 valid repetitions per sign before moving to the next sign.

---

## 6. Rejection Criteria & Quality Guidelines

Discard and retake any sequence that violates the following criteria:

- [ ] **Frame Gaps:** Any frame interval > 150ms (caused by browser tab throttling or CPU lag).
- [ ] **Hand Occlusion / Clipping:** One or both hands moved outside the webcam view during the sign trajectory.
- [ ] **Wrong Handedness:** Left-hand / Right-hand swap detected due to awkward camera angle.
- [ ] **Hesitation / False Start:** Signer started moving after 500ms or froze mid-gesture.
- [ ] **Premature Termination:** Signer dropped hands before the 1-second capture bar finished.
- [ ] **Idle / Noise Quality:** When recording `idle_noise`, deliberately perform natural movements: resting hands on lap, scratching chin, adjusting glasses, waving casually, or holding still.

---

## 7. JSON Export, File Naming, and Backup Protocol

### Exporting:
At the end of each signer's session:
1. Click **Export Dataset JSON** in the Recorder modal.
2. The browser automatically downloads a validated JSON file formatted as:
   ```
   isl_pilot_dataset_<SIGNER_ID>_<TIMESTAMP_SUFFIX>.json
   ```
   *(e.g., `isl_pilot_dataset_P01_849201.json`)*

### Backup & Verification:
1. Move the downloaded JSON file into the local project directory:
   ```
   data/raw_pilot/isl_pilot_dataset_P01.json
   ```
2. Verify the dataset using the audit script:
   ```powershell
   python scripts/train_classifier.py --dataset data/raw_pilot/isl_pilot_dataset_P01.json --audit-only
   ```
3. Store an encrypted or offline local backup on a secondary local drive.
4. Never commit participant dataset files to public git repositories without authorization.
