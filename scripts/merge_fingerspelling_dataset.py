#!/usr/bin/env python3
"""
SignBridge AI — Merge Fingerspelling Datasets
Script: scripts/merge_fingerspelling_dataset.py

Rules enforced:
1. MediaPipe IMAGE mode with min_hand_detection_confidence=0.5 and min_hand_presence_confidence=0.5.
2. Hand-count distribution check: Keep only images matching majority mode (1 or 2 hands).
   If majority mode < 60% of detections, mark letter UNRELIABLE and exclude this dataset for it.
3. Remove near-duplicates (feature distance < 0.05).
4. Cap each letter at 150 samples per source.
5. Merge into public/data/fingerspelling_samples.json with source tags ("kaggle_soumya" | "github_ayesha").
6. Round floats to 4 decimal places to keep the file compact.
"""

import os
import sys
import math
import time
import json
import tempfile
from typing import Dict, List, Any
from concurrent.futures import ProcessPoolExecutor

os.environ["MPLCONFIGDIR"] = tempfile.gettempdir()
os.environ["GLOG_minloglevel"] = "2"
os.environ["TF_CPP_MIN_LOG_LEVEL"] = "3"

NEW_DATASET_ROOT = "fingerspelling_extra/dataset_ISL"
EXISTING_SAMPLES_PATH = "public/data/fingerspelling_samples.json"
MODEL_PATH = "training/models/hand_landmarker.task"
FEATURE_VECTOR_DIM = 128
EPSILON_DUPLICATE = 0.05
MAX_PER_LETTER_PER_SOURCE = 150


def process_letter_images(letter: str) -> Dict[str, Any]:
    """Processes all images for a given letter with MediaPipe IMAGE mode at 0.5 confidence."""
    os.environ["MPLCONFIGDIR"] = tempfile.gettempdir()

    import mediapipe as mp
    from mediapipe.tasks import python
    from mediapipe.tasks.python import vision

    folder = os.path.join(NEW_DATASET_ROOT, letter.lower())
    if not os.path.exists(folder):
        return {
            "letter": letter.upper(),
            "total": 0,
            "detected_05": 0,
            "hands_1": 0,
            "hands_2": 0,
            "mode": 0,
            "mode_pct": 0.0,
            "reliable": False,
            "exclusion_reason": "Folder not found",
            "samples": []
        }

    files = sorted([f for f in os.listdir(folder) if f.lower().endswith(('.jpg', '.jpeg', '.png'))])

    base_options = python.BaseOptions(model_asset_path=MODEL_PATH)
    options = vision.HandLandmarkerOptions(
        base_options=base_options,
        running_mode=vision.RunningMode.IMAGE,
        num_hands=2,
        min_hand_detection_confidence=0.5,
        min_hand_presence_confidence=0.5
    )
    detector = vision.HandLandmarker.create_from_options(options)

    samples_1hand: List[List[float]] = []
    samples_2hand: List[List[float]] = []

    for fn in files:
        img_path = os.path.join(folder, fn)
        try:
            img = mp.Image.create_from_file(img_path)
            res = detector.detect(img)
        except Exception:
            continue

        if not res or not res.hand_landmarks:
            continue

        num_hands = len(res.hand_landmarks)
        hands_list = list(res.hand_landmarks)

        # Sort hands strictly by wrist x position (left-most first)
        sorted_hands = sorted(hands_list, key=lambda h: h[0].x)

        vector = [0.0] * FEATURE_VECTOR_DIM

        # Hand 1
        h1 = sorted_hands[0]
        w1 = h1[0]
        m1 = h1[9]
        dx1 = m1.x - w1.x
        dy1 = m1.y - w1.y
        dz1 = m1.z - w1.z
        scale1 = max(math.sqrt(dx1 * dx1 + dy1 * dy1 + dz1 * dz1), 1e-4)

        for i in range(21):
            vector[i * 3 + 0] = round((h1[i].x - w1.x) / scale1, 4)
            vector[i * 3 + 1] = round((h1[i].y - w1.y) / scale1, 4)
            vector[i * 3 + 2] = round((h1[i].z - w1.z) / scale1, 4)
        vector[126] = 1.0

        # Hand 2 (if present)
        if num_hands >= 2:
            h2 = sorted_hands[1]
            w2 = h2[0]
            m2 = h2[9]
            dx2 = m2.x - w2.x
            dy2 = m2.y - w2.y
            dz2 = m2.z - w2.z
            scale2 = max(math.sqrt(dx2 * dx2 + dy2 * dy2 + dz2 * dz2), 1e-4)

            for i in range(21):
                vector[63 + i * 3 + 0] = round((h2[i].x - w2.x) / scale2, 4)
                vector[63 + i * 3 + 1] = round((h2[i].y - w2.y) / scale2, 4)
                vector[63 + i * 3 + 2] = round((h2[i].z - w2.z) / scale2, 4)
            vector[127] = 1.0

            samples_2hand.append(vector)
        else:
            samples_1hand.append(vector)

    total_detected = len(samples_1hand) + len(samples_2hand)
    if total_detected == 0:
        return {
            "letter": letter.upper(),
            "total": len(files),
            "detected_05": 0,
            "hands_1": 0,
            "hands_2": 0,
            "mode": 0,
            "mode_pct": 0.0,
            "reliable": False,
            "exclusion_reason": "0 hands detected at confidence 0.5",
            "samples": []
        }

    mode = 1 if len(samples_1hand) >= len(samples_2hand) else 2
    mode_count = len(samples_1hand) if mode == 1 else len(samples_2hand)
    mode_pct = (mode_count / total_detected) * 100.0

    # Rule 1: Mode must be >= 60%
    if mode_pct < 60.0:
        reason = f"Ambiguous hand count: {len(samples_1hand)} 1-hand vs {len(samples_2hand)} 2-hand (majority mode {mode}-hand is only {mode_pct:.1f}% < 60%)"
        return {
            "letter": letter.upper(),
            "total": len(files),
            "detected_05": total_detected,
            "hands_1": len(samples_1hand),
            "hands_2": len(samples_2hand),
            "mode": mode,
            "mode_pct": mode_pct,
            "reliable": False,
            "exclusion_reason": reason,
            "samples": []
        }

    # Keep only samples matching the majority mode
    chosen_samples = samples_1hand if mode == 1 else samples_2hand

    # Rule 3: Remove near-duplicates
    deduped: List[List[float]] = []
    near_dupe_count = 0
    for s in chosen_samples:
        is_dup = False
        for prev in deduped:
            dist = math.sqrt(sum((a - b) ** 2 for a, b in zip(s, prev)))
            if dist < EPSILON_DUPLICATE:
                is_dup = True
                near_dupe_count += 1
                break
        if not is_dup:
            deduped.append(s)

    # Rule 3: Cap at 150 samples per letter
    capped_samples = deduped[:MAX_PER_LETTER_PER_SOURCE]

    return {
        "letter": letter.upper(),
        "total": len(files),
        "detected_05": total_detected,
        "hands_1": len(samples_1hand),
        "hands_2": len(samples_2hand),
        "mode": mode,
        "mode_pct": mode_pct,
        "reliable": True,
        "exclusion_reason": None,
        "chosen_count": len(chosen_samples),
        "near_dupes": near_dupe_count,
        "surviving": len(capped_samples),
        "samples": capped_samples
    }


def main():
    letters = [chr(c) for c in range(ord('a'), ord('z') + 1)]
    print("=" * 86)
    print("SignBridge AI — Fingerspelling Dataset Merge Pipeline")
    print(f"Source 1: {EXISTING_SAMPLES_PATH} (kaggle_soumya)")
    print(f"Source 2: {NEW_DATASET_ROOT} (github_ayesha)")
    print("=" * 86)
    print("\n[Step 1 & 2] Extracting features at confidence 0.5 and evaluating hand-count reliability...")

    t0 = time.time()
    max_workers = min(6, os.cpu_count() or 4)
    with ProcessPoolExecutor(max_workers=max_workers) as executor:
        results = list(executor.map(process_letter_images, letters))
    elapsed = time.time() - t0
    print(f"Extraction completed in {elapsed:.1f}s.")

    # 1. Print Hand-Count Distribution & Reliability Table
    print("\n" + "=" * 96)
    print("NEW DATASET (github_ayesha) — AUDIT & RELIABILITY AT CONFIDENCE 0.5")
    print("=" * 96)
    header = (
        "Letter".ljust(8) +
        "Total".rjust(8) +
        "Det@0.5".rjust(10) +
        "1-Hand".rjust(9) +
        "2-Hand".rjust(9) +
        "Mode".rjust(8) +
        "Mode %".rjust(10) +
        "Reliability".rjust(14) +
        "Surviving".rjust(12)
    )
    print(header)
    print("-" * 96)

    excluded_letters = []
    reliable_letters = []

    for r in sorted(results, key=lambda x: x["letter"]):
        mode_str = f"{r['mode']}-hand" if r['mode'] > 0 else "None"
        rel_str = "RELIABLE" if r["reliable"] else "EXCLUDED"
        surv_str = str(len(r["samples"])) if r["reliable"] else "0"

        row = (
            r["letter"].ljust(8) +
            str(r["total"]).rjust(8) +
            str(r["detected_05"]).rjust(10) +
            str(r["hands_1"]).rjust(9) +
            str(r["hands_2"]).rjust(9) +
            mode_str.rjust(8) +
            f"{r['mode_pct']:.1f}%".rjust(10) +
            rel_str.rjust(14) +
            surv_str.rjust(12)
        )
        print(row)

        if not r["reliable"]:
            excluded_letters.append((r["letter"], r["exclusion_reason"]))
        else:
            reliable_letters.append(r["letter"])

    print("-" * 96)

    # Print Exclusions
    print("\n[EXCLUSION REPORT (Rule 1)]")
    if excluded_letters:
        print(f"Excluded {len(excluded_letters)} of 26 letters from github_ayesha dataset:")
        for let, reason in excluded_letters:
            print(f"  - Letter {let}: {reason}")
    else:
        print("  None. All 26 letters passed the 60% majority mode threshold.")

    # Load existing Kaggle samples
    existing_samples_raw = []
    if os.path.exists(EXISTING_SAMPLES_PATH):
        with open(EXISTING_SAMPLES_PATH, "r", encoding="utf-8") as fp:
            existing_samples_raw = json.load(fp)

    print(f"\nExisting Kaggle samples: {len(existing_samples_raw)} samples across {len(set(s['letter'] for s in existing_samples_raw))} letters.")

    # Format Kaggle samples with source: "kaggle_soumya" and round to 4 decimals
    merged_dataset: List[Dict[str, Any]] = []
    kaggle_counts: Dict[str, int] = {}

    for s in existing_samples_raw:
        let = s["letter"].upper()
        if kaggle_counts.get(let, 0) >= MAX_PER_LETTER_PER_SOURCE:
            continue
        feat = [round(float(v), 4) for v in s["features"]]
        merged_dataset.append({
            "letter": let,
            "source": "kaggle_soumya",
            "features": feat
        })
        kaggle_counts[let] = kaggle_counts.get(let, 0) + 1

    # Add surviving Ayesha samples with source: "github_ayesha"
    ayesha_counts: Dict[str, int] = {}
    for r in results:
        if not r["reliable"]:
            continue
        let = r["letter"]
        for feat in r["samples"][:MAX_PER_LETTER_PER_SOURCE]:
            merged_dataset.append({
                "letter": let,
                "source": "github_ayesha",
                "features": feat
            })
            ayesha_counts[let] = ayesha_counts.get(let, 0) + 1

    # Sort merged dataset alphabetically by letter
    merged_dataset.sort(key=lambda x: (x["letter"], x["source"]))

    # Save to public/data/fingerspelling_samples.json and dist/data/fingerspelling_samples.json
    out_paths = [EXISTING_SAMPLES_PATH, "dist/data/fingerspelling_samples.json"]
    for out_p in out_paths:
        os.makedirs(os.path.dirname(out_p), exist_ok=True)
        with open(out_p, "w", encoding="utf-8") as fp:
            json.dump(merged_dataset, fp, separators=(',', ':'))

    file_size_kb = os.path.getsize(EXISTING_SAMPLES_PATH) / 1024

    # Print Final Summary Table
    print("\n" + "=" * 78)
    print("FINAL MERGED DATASET SUMMARY (public/data/fingerspelling_samples.json)")
    print(f"File Size: {file_size_kb:.1f} KB | Total Samples: {len(merged_dataset)}")
    print("=" * 78)
    print("Letter".ljust(8) + "kaggle_soumya".rjust(16) + "github_ayesha".rjust(16) + "Total Samples".rjust(16) + "Status".rjust(14))
    print("-" * 78)

    all_alphabet = [chr(c) for c in range(ord('A'), ord('Z') + 1)]
    for let in all_alphabet:
        k_c = kaggle_counts.get(let, 0)
        a_c = ayesha_counts.get(let, 0)
        tot = k_c + a_c
        status = "ACTIVE" if tot >= 12 else "UNSUPPORTED"
        print(f"{let.ljust(8)}{str(k_c).rjust(16)}{str(a_c).rjust(16)}{str(tot).rjust(16)}{status.rjust(14)}")

    print("-" * 78)
    print(f"{'TOTAL'.ljust(8)}{str(sum(kaggle_counts.values())).rjust(16)}{str(sum(ayesha_counts.values())).rjust(16)}{str(len(merged_dataset)).rjust(16)}")
    print("=" * 78 + "\n")


if __name__ == "__main__":
    main()
