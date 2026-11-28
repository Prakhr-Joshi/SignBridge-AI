# SignBridge AI — AI4Bharat INCLUDE Dataset Integration & Model Evaluation Report

**Project:** SignBridge AI  
**Milestone:** INCLUDE Dataset Integration & Recognition Feasibility  
**Date:** November 2026  
**Status:** DATASET AUDIT COMPLETE — VOCABULARY MAPPING ESTABLISHED — ACCESS CONSTRAINTS DOCUMENTED  

---

## Executive Summary

As part of the SignBridge AI roadmap toward a genuine, browser-first Indian Sign Language (ISL) recognition system, we conducted an exhaustive technical audit of the official **AI4Bharat INCLUDE** dataset ([Sridhar et al., ACM Multimedia 2020](https://doi.org/10.1145/3394171.3413528)). The objective was to assess its accessibility, verify licensing and format compatibility, evaluate vocabulary overlap against the approved SignBridge AI lexicon, and determine the feasibility of training or adapting an isolated-sign recognition model.

### Key Conclusions

1. **Licensing & Authenticity:** The INCLUDE dataset is released under the **Creative Commons Attribution 4.0 International (CC-BY-4.0)** license. The license applies to both the metadata and the underlying video files.
2. **Vocabulary Overlap:** Out of SignBridge AI's 10 approved lexical signs, exactly **5 signs** (`good`, `bad`, `book`, `time`, `thank_you`) exist in INCLUDE, representing **149 genuine video recordings** (92 in the official train/val/test splits). The remaining 5 signs (`namaste`, `stop`, `eat`, `water`, `help`) are **completely absent** from INCLUDE's 263-class lexicon.
3. **Feature Pipeline Divergence:** SignBridge AI employs a client-side **137-dimensional hand-only** feature representation sampled across **30 timesteps** ($30 \times 137$). The official AI4Bharat pipeline relies on a **134-dimensional feature vector** sampled across **200 frames** ($200 \times 134$), requiring 25 BlazePose upper-body keypoints ($50$ features, $37.3\%$ of the feature vector) alongside dual hands ($42 + 42 = 84$ features).
4. **Data Hosting & Download Bottlenecks:** The raw video corpus is hosted on Zenodo (Record 4010759) as 46 monolithic category ZIP files totaling **52.85 GB**. Zenodo does not support HTTP Range requests for partial extraction, and connections are throttled to ~400 kB/s (~50 minutes per 1.2 GB ZIP archive). Zenodo's automated rate limits also triggered HTTP 403 Forbidden during script querying.
5. **Pretrained Checkpoint Audit:** We successfully retrieved and inspected the official AI4Bharat pretrained weights (`include50_augs_lstm.pth`, 85.6 MB). The model is a 5-layer bidirectional LSTM targeting 50 classes. However, because it strictly requires upper-body pose inputs that the browser HandLandmarker does not track, it cannot be naively executed against SignBridge AI's hand-only 137D stream without retraining.
6. **Scientific Integrity Decision:** In accordance with project instructions, **no model training on synthetic data has been performed, no fake predictions are served, and no fabricated confidence scores are displayed**. `SignClassifierService` remains in its verified `model_unavailable` state with transparent user-facing explanations.

---

## 1. Dataset Provenance, Hosting & Licensing

| Attribute | Official Specification |
| :--- | :--- |
| **Dataset Title** | INCLUDE: A Large Scale Dataset for Indian Sign Language Recognition |
| **Authors** | Advaith Sridhar, Rohith Gandhi Ganesan, Pratyush Kumar, Mitesh Khapra (AI4Bharat / IIT Madras) |
| **Publication** | Proceedings of the 28th ACM International Conference on Multimedia (MM '20), Oct 2020 |
| **DOI** | [10.1145/3394171.3413528](https://doi.org/10.1145/3394171.3413528) |
| **License** | Creative Commons Attribution 4.0 International (CC-BY-4.0) |
| **Official Repository** | `https://github.com/AI4Bharat/INCLUDE` |
| **Hugging Face Hub** | `https://huggingface.co/datasets/ai4bharat/INCLUDE` (Metadata only) |
| **Zenodo Archive** | `https://zenodo.org/records/4010759` (DOI: 10.5281/zenodo.4010759) |
| **Total Archive Size** | 52.85 GB across 46 ZIP files |
| **Total Video Count** | 4,292 videos (4,287 reported in paper + 5 supplemental) |
| **Metadata Rows** | 5,250 rows across Hugging Face Parquet splits (`train`: 3,816, `val`: 425, `test`: 1,009) |

### License Verification

The CC-BY-4.0 license permits commercial and non-commercial sharing, adaptation, and integration into open-source software, provided appropriate credit is given and any modifications are indicated. The license covers both the metadata tables and the actual video binary files. There are no proprietary API barriers, non-disclosure agreements, or commercial usage fees attached to the original dataset.

---

## 2. Dataset Structure, Video Specifications & Splits

### Video Capture Characteristics

* **Signers:** Recorded with 7 experienced ISL signers (native and certified deaf practitioners).
* **Environment:** Controlled and semi-natural indoor lighting conditions in Chennai, Tamil Nadu.
* **Recording Specifications:**
  * Resolution: $1920 \times 1080$ Full HD.
  * Container / Codec: QuickTime `.MOV` and MPEG-4 `.MP4` (H.264 video encoding).
  * Framerate: Standard 30 frames per second (FPS).
  * Framing: Frontal view showing the upper body from waist up, including face, shoulders, arms, and full hand range of motion.

### Zenodo Archive Structure (52.85 GB)

The videos are partitioned across 15 semantic category archives:

| Category | Parts | Total Compressed Size |
| :--- | :---: | :--- |
| **Adjectives** | 8 ZIPs | ~9.7 GB |
| **Animals** | 2 ZIPs | ~2.75 GB |
| **Clothes** | 2 ZIPs | ~2.65 GB |
| **Colours** | 2 ZIPs | ~2.59 GB |
| **Days and Time** | 3 ZIPs | ~2.97 GB |
| **Electronics** | 2 ZIPs | ~1.67 GB |
| **Greetings** | 2 ZIPs | ~2.65 GB |
| **Home** | 4 ZIPs | ~4.33 GB |
| **Jobs** | 2 ZIPs | ~3.00 GB |
| **Means of Transportation** | 2 ZIPs | ~3.29 GB |
| **People** | 5 ZIPs | ~6.45 GB |
| **Places** | 4 ZIPs | ~5.03 GB |
| **Pronouns** | 2 ZIPs | ~2.25 GB |
| **Seasons** | 1 ZIP | ~1.19 GB |
| **Society** | 3 ZIPs | ~3.72 GB |
| **Documentation / Scripts** | 2 files | `README.md`, `download_data.sh` |
| **Total** | **46 files** | **52.85 GB** |

---

## 3. Vocabulary Mapping & Overlap Analysis

SignBridge AI currently defines **10 active lexical signs** and **1 system class** (`idle_noise`), based on ISLRTC (Indian Sign Language Research and Training Centre) curriculum guidelines. We compared this lexicon against all 263 classes in INCLUDE:

### Concrete Mapping Table

| SignBridge AI ID | Display Label | INCLUDE Class Label | INCLUDE Category | In INCLUDE-50? | Total Videos | Official Split (Train / Val / Test) | Match Classification |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| `good` | Good (अच्छा) | `94. good` | `Adjectives` | Yes | 42 | 15 / 2 / 4 | **Exact conceptual match** |
| `bad` | Bad (बुरा) | `95. bad` | `Adjectives` | No | 21 | 15 / 2 / 4 | **Exact conceptual match** |
| `book` | Book (किताब) | `37. Book` | `Home` | No | 14 | 10 / 1 / 3 | **Exact conceptual match** |
| `time` | Time (समय) | `86. Time` | `Days_and_Time` | Yes | 30 | 13 / 1 / 1 | **Exact conceptual match** |
| `thank_you` | Thank You (धन्यवाद) | `55. Thank you` | `Greetings` | Yes | 42 | 15 / 2 / 4 | **Exact conceptual match** |
| `namaste` | Namaste (नमस्ते) | *None* | — | No | 0 | 0 / 0 / 0 | **Completely Absent** (INCLUDE has `Hello`, but no two-handed palms-pressed `Namaste`) |
| `stop` | Stop (रुको) | *None* | — | No | 0 | 0 / 0 / 0 | **Completely Absent** |
| `eat` | Eat (खाना) | *None* | — | No | 0 | 0 / 0 / 0 | **Completely Absent** |
| `water` | Water (पानी) | *None* | — | No | 0 | 0 / 0 / 0 | **Completely Absent** |
| `help` | Help (मदद) | *None* | — | No | 0 | 0 / 0 / 0 | **Completely Absent** |
| `idle_noise` | Idle / Neutral | *None* | — | No | 0 | 0 / 0 / 0 | **System Baseline** (Generated during non-signing transitions) |

### Overlap Statistics

* **Matching Classes:** 5 / 10 lexical signs ($50.0\%$).
* **Total Videos for Matching Signs in Metadata:** 149 videos.
* **Total Videos for Matching Signs in Official Split Lists:** 92 videos (68 train, 8 val, 16 test).
* **Absent Classes:** 5 / 10 lexical signs ($50.0\%$) — specifically the core functional and emergency signs `namaste`, `stop`, `eat`, `water`, and `help`.

### Candidate Additional Signs from INCLUDE

If SignBridge AI expands its lexicon in future iterations, INCLUDE contains high-quality recordings for the following standardized signs:

* `hello` (Greetings; 42 videos; INCLUDE-50)
* `happy` (Adjectives; 42 videos; INCLUDE-50)
* `monday`, `year` (Days_and_Time; INCLUDE-50)
* `car`, `bus`, `bicycle` (Means_of_Transportation)
* `father`, `mother`, `brother`, `sister` (People)
* `black`, `red`, `white` (Colours; INCLUDE-50)

---

## 4. Architectural & Feature Comparison

A critical finding from inspecting `generate_keypoints.py`, `models/lstm.py`, and `configs.py` is the profound difference between SignBridge AI's feature pipeline and the AI4Bharat pipeline:

```
+----------------------------------------------------------------------------------------------------+
|                                    FEATURE PIPELINE COMPARISON                                      |
+--------------------------------------------------+-------------------------------------------------+
| SignBridge AI (Browser-First Canonical Schema)   | AI4Bharat INCLUDE Official Pipeline             |
+--------------------------------------------------+-------------------------------------------------+
| Extractor: @mediapipe/tasks-vision HandLandmarker| Extractor: MediaPipe Hands + BlazePose          |
| Features: 137 floats per frame                   | Features: 134 floats per frame                  |
|   - Right Hand 63D local coords (scaled by palm) |   - Pose 50D (25 keypoints * (x, y))            |
|   - Left Hand 63D local coords (scaled by palm)  |   - Hand 1 42D (21 keypoints * (x, y))          |
|   - Presence masks: 2D [m_R, m_L]                |   - Hand 2 42D (21 keypoints * (x, y))          |
|   - Absolute wrist coordinates: 4D               |   - No wrist centering                          |
|   - Inter-wrist vector: 3D                       |   - No palm-scale normalization                 |
|   - Inter-wrist scalar distance: 1D              |   - No inter-hand distance geometry             |
|   - Inter-index tip scalar distance: 1D          |                                                 |
| Temporal length: 30 resampled timesteps          | Temporal length: 200 padded frames              |
| Total sequence size: 30 * 137 = 4,110 floats     | Total sequence size: 200 * 134 = 26,800 floats  |
| Camera constraint: Hands in frame (close/desk)   | Camera constraint: Upper body (face to waist)   |
| Dependencies: None (zero body pose required)     | Dependencies: Full upper-body pose tracker      |
+--------------------------------------------------+-------------------------------------------------+
```

### Why Pretrained AI4Bharat Weights Cannot Run Directly in SignBridge AI

1. **Dimensionality Incompatibility:** AI4Bharat's `include50_augs_lstm.pth` model has an `input_size` of 134, of which 50 features represent body pose ($x, y$ coordinates of nose, shoulders, elbows, wrists, hips). SignBridge AI's pipeline intentionally tracks only hands (137D) to safeguard user privacy, reduce WASM load, and permit natural desktop webcam usage.
2. **Missing Normalization:** The AI4Bharat pipeline does not perform palm-scale or wrist-relative centering; it relies on absolute screen-space coordinate interpolation. SignBridge AI relies on strict wrist-relative invariant coordinates.
3. **Temporal Sampling:** AI4Bharat pads sequences up to 200 frames. SignBridge AI resamples sequences uniformly to 30 frames.

---

## 5. Inspection of Official Pretrained Model Checkpoint

We downloaded and audited the official AI4Bharat model checkpoint from their Weights & Biases storage:

* **File:** `include50_augs_lstm.pth` (downloaded to `data/include_metadata/include50_augs_lstm.pth`)
* **Size:** 85,669,566 bytes (~85.7 MB)
* **Archive Type:** PyTorch ZIP Container (`archive/data.pkl` with 88 tensor storage entries)
* **Model Topology:**
  * Recurrent Backbone: 5-layer bidirectional LSTM (`hidden_size: 256`, `dropout: 0.2`).
  * Feature Input: `input_size: 134`.
  * Feature Aggregation: Temporal max pooling across sequence dimension (`torch.max(x, dim=1).values`).
  * Classification Head: Dropout ($p=0.3$) followed by Linear projection ($512 \rightarrow 50$).
* **Classes:** 50 classes matching `label_map_include50.json`.

---

## 6. Data Access Bottlenecks & Execution Blockers

When evaluating the path to downloading and extracting raw INCLUDE videos for our 5 matching signs:

1. **Monolithic ZIP Packaging on Zenodo:**
   * The 149 matching videos are scattered across 4 distinct categories: `Adjectives` (8 parts, ~9.7 GB), `Days_and_Time` (3 parts, ~2.97 GB), `Home` (4 parts, ~4.33 GB), and `Greetings` (2 parts, ~2.65 GB).
   * Total download required to extract only the 5 matching signs: **~19.65 GB**.
2. **Zenodo HTTP Range Incompatibility:**
   * Zenodo's Nginx reverse proxy does not honor HTTP `Range: bytes=...` headers on archive endpoints. Requesting byte ranges returns the full file stream with HTTP 200 OK.
   * Partial extraction of individual video files without downloading multi-gigabyte ZIP archives is impossible via the Zenodo API.
3. **Severe Download Throttling & Network Restrictions:**
   * Zenodo's download throughput in testing measured ~400 kB/s.
   * Downloading 19.65 GB at ~400 kB/s requires approximately **14 hours of continuous network transfer**.
   * Zenodo triggered automated rate limits (`HTTP 403 Forbidden: Access to this resource has been restricted due to unusual traffic from your network`).
4. **Third-Party Kaggle Mirrors:**
   * Precomputed MediaPipe Holistic Parquet files on Kaggle (`swapniltripathi/indian-sign-language-mediapipe-holistic-landmarks`) require private user authentication (`kaggle.json`), which cannot be automated without user credentials.

---

## 7. Application State & Architectural Hardening Verification

In strict accordance with the project guidelines:
* **No fake or synthetic data** has been generated to simulate model training.
* **No mock predictions** are emitted by `SignClassifierService`.
* `ISignClassifier.isReady()` returns `false`.
* `APP_INFO.recognitionStatus.available` remains `false` with the honest description:
  > *"Live hand tracking is available. Sign recognition is not yet available because genuine training data is pending."*
* `APP_INFO.recognitionStatus.honestNotice`:
  > *"We strictly refrain from generating fake predictions, synthetic accuracy metrics, or mocked recognition outputs."*

### Test & Build Verification

The application continues to operate with complete integrity:

* **Vitest Suite:** 4 test files, 24 unit tests passing cleanly in 3.31s (`npm test`).
* **Vite Production Build:** Completed in 6.83s with 0 errors (`npm run build`). Output chunks:
  * `dist/index.html`: 1.10 kB (gzip: 0.59 kB)
  * `dist/assets/index-*.css`: 42.01 kB (gzip: 7.49 kB)
  * `dist/assets/index-*.js`: 410.42 kB (gzip: 119.86 kB)
* **Dev Server:** Active and responding on `http://localhost:5173/`.

---

## 8. Recommendations & Next Steps

1. **Targeted Video Extraction Strategy:**
   If a high-bandwidth environment or external download worker is provisioned, download only the 3 specific ZIP files that contain our 5 target signs:
   * `Greetings_1of2.zip` (~1.5 GB) or `Greetings_2of2.zip` (~1.15 GB) for `thank_you`.
   * `Days_and_Time_1of3.zip` (~1.18 GB) for `time`.
   * `Adjectives_4of8.zip` (~1.15 GB) for `good` and `bad`.
2. **Hand-Only Preprocessing Pipeline:**
   Develop a dedicated converter (`scripts/extract_include_137d.py`) that processes raw videos with `@mediapipe/tasks-vision` HandLandmarker, directly producing canonical 137D feature vectors without needing BlazePose.
3. **Vocabulary Harmonization:**
   Formally decide whether SignBridge AI should adopt `hello` (to complement or proxy `namaste` in initial benchmarks) or maintain `namaste` and record genuine multi-signer samples using the built-in recorder modal.
4. **Lightweight ONNX / TF.js Training:**
   Once 137D features are extracted for the 5 overlapping signs, train a lightweight 1D-CNN or temporal GRU directly in Python, export the weights to ONNX / TF.js format, and place them in `public/models/`.

---

## 9. Reproducibility Commands

To reproduce the findings in this report, run the following commands:

```bash
# 1. Inspect AI4Bharat label maps and metadata
python scripts/inspect_include.py

# 2. Match cleaned INCLUDE labels against SignBridge AI vocabulary
python scripts/match_cleaned_labels.py

# 3. Analyze Parquet metadata splits and video path distribution
python scripts/analyze_hf_metadata.py
python scripts/analyze_matched_videos.py

# 4. Inspect official splits from AI4Bharat GitHub repository
python scripts/check_official_paths.py

# 5. Verify official pretrained PyTorch checkpoint structure
python scripts/inspect_pth.py

# 6. Run unit test suite
cmd /c "npm.cmd test"

# 7. Run production build
cmd /c "npm.cmd run build"
```
