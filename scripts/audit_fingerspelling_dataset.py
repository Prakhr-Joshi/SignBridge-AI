#!/usr/bin/env python3
"""
SignBridge AI — MediaPipe IMAGE-Mode Fingerspelling Dataset Audit
Script: scripts/audit_fingerspelling_dataset.py

Performs MediaPipe HandLandmarker IMAGE-mode audit across all 26 letters (a-z)
in fingerspelling_extra/dataset_ISL/:
1. Counts total images per letter.
2. Identifies detected hands (0-hand, 1-hand, 2-hand).
3. Computes normalized feature vectors and identifies near-duplicates
   (feature Euclidean distance < epsilon = 0.10 to any previously seen sample).
"""

import os
import sys
import math
import time
from typing import Dict, List, Any
from concurrent.futures import ProcessPoolExecutor

DATASET_ROOT = "fingerspelling_extra/dataset_ISL"
MODEL_PATH = "training/models/hand_landmarker.task"
EPSILON = 0.10


def audit_letter(letter: str) -> Dict[str, Any]:
    """Audits all images for a single letter folder using MediaPipe in IMAGE mode."""
    # Ensure temporary cache is writable
    os.environ['MPLCONFIGDIR'] = os.environ.get('TEMP', '.')

    import mediapipe as mp
    from mediapipe.tasks import python
    from mediapipe.tasks.python import vision

    folder = os.path.join(DATASET_ROOT, letter)
    if not os.path.exists(folder):
        return {
            "letter": letter,
            "total": 0,
            "detected": 0,
            "hands_1": 0,
            "hands_2": 0,
            "hands_0": 0,
            "near_duplicates": 0
        }

    files = sorted([f for f in os.listdir(folder) if f.lower().endswith(('.jpg', '.jpeg', '.png'))])
    
    base_options = python.BaseOptions(model_asset_path=MODEL_PATH)
    options = vision.HandLandmarkerOptions(
        base_options=base_options,
        running_mode=vision.RunningMode.IMAGE,
        num_hands=2,
        min_hand_detection_confidence=0.3,
        min_hand_presence_confidence=0.3
    )
    detector = vision.HandLandmarker.create_from_options(options)

    total = len(files)
    hands_0 = 0
    hands_1 = 0
    hands_2 = 0
    near_duplicates = 0

    seen_features: List[Dict[str, Any]] = []

    for fn in files:
        img_path = os.path.join(folder, fn)
        try:
            mp_image = mp.Image.create_from_file(img_path)
            res = detector.detect(mp_image)
        except Exception:
            hands_0 += 1
            continue

        num_hands = len(res.hand_landmarks) if res and res.hand_landmarks else 0

        if num_hands == 0:
            hands_0 += 1
            continue

        if num_hands == 1:
            hands_1 += 1
        else:
            hands_2 += 1

        # Extract normalized feature vector
        # Order hands left-to-right by wrist x position for 2-hand stability
        hands_list = list(res.hand_landmarks)
        if len(hands_list) >= 2 and hands_list[0][0].x > hands_list[1][0].x:
            hands_list = [hands_list[1], hands_list[0]]

        vector: List[float] = []
        for hand in hands_list[:2]:
            for pt in hand:
                vector.extend([pt.x, pt.y, pt.z])

        # Check near-duplicate against previously seen samples with same hand count
        is_duplicate = False
        for prev in seen_features:
            if prev["num_hands"] == num_hands and len(prev["vector"]) == len(vector):
                dist = math.sqrt(sum((a - b) ** 2 for a, b in zip(vector, prev["vector"])))
                if dist < EPSILON:
                    is_duplicate = True
                    break

        if is_duplicate:
            near_duplicates += 1
        else:
            seen_features.append({
                "num_hands": num_hands,
                "vector": vector
            })

    detected = hands_1 + hands_2

    return {
        "letter": letter,
        "total": total,
        "detected": detected,
        "hands_1": hands_1,
        "hands_2": hands_2,
        "hands_0": hands_0,
        "near_duplicates": near_duplicates
    }


def main():
    letters = [chr(c) for c in range(ord('a'), ord('z') + 1)]
    print(f"Starting MediaPipe IMAGE-mode audit on {len(letters)} letters ({DATASET_ROOT})...")
    print(f"Near-duplicate distance threshold: epsilon = {EPSILON}\n")

    t0 = time.time()
    # Use max 6 workers to balance CPU and memory
    max_workers = min(6, os.cpu_count() or 4)

    results: List[Dict[str, Any]] = []
    with ProcessPoolExecutor(max_workers=max_workers) as executor:
        for res in executor.map(audit_letter, letters):
            results.append(res)
            sys.stdout.write(f"[{res['letter'].upper()}: {res['detected']}/{res['total']} detected, {res['near_duplicates']} near-dupes] ")
            sys.stdout.flush()

    elapsed = time.time() - t0
    print(f"\n\nAudit completed in {elapsed:.1f}s ({elapsed/len(letters):.1f}s per letter).\n")

    # Print formatted table
    print("=" * 86)
    print("SignBridge AI — MediaPipe IMAGE-Mode Fingerspelling Dataset Audit")
    print(f"Source: {DATASET_ROOT} (Near-Duplicate Epsilon: {EPSILON})")
    print("=" * 86)
    header = (
        "Letter".ljust(8) +
        "Total".rjust(8) +
        "Detected".rjust(12) +
        "1-Hand".rjust(10) +
        "2-Hand".rjust(10) +
        "0-Hand".rjust(10) +
        "Det Rate".rjust(12) +
        "Near-Dupes".rjust(14)
    )
    print(header)
    print("-" * 86)

    tot_images = 0
    tot_detected = 0
    tot_hands_1 = 0
    tot_hands_2 = 0
    tot_hands_0 = 0
    tot_near_dupes = 0

    for r in sorted(results, key=lambda x: x["letter"]):
        tot_images += r["total"]
        tot_detected += r["detected"]
        tot_hands_1 += r["hands_1"]
        tot_hands_2 += r["hands_2"]
        tot_hands_0 += r["hands_0"]
        tot_near_dupes += r["near_duplicates"]

        det_rate = (r["detected"] / r["total"] * 100) if r["total"] > 0 else 0.0

        row = (
            r["letter"].upper().ljust(8) +
            str(r["total"]).rjust(8) +
            str(r["detected"]).rjust(12) +
            str(r["hands_1"]).rjust(10) +
            str(r["hands_2"]).rjust(10) +
            str(r["hands_0"]).rjust(10) +
            f"{det_rate:.1f}%".rjust(12) +
            str(r["near_duplicates"]).rjust(14)
        )
        print(row)

    print("-" * 86)
    overall_det_rate = (tot_detected / tot_images * 100) if tot_images > 0 else 0.0
    summary_row = (
        "TOTAL".ljust(8) +
        str(tot_images).rjust(8) +
        str(tot_detected).rjust(12) +
        str(tot_hands_1).rjust(10) +
        str(tot_hands_2).rjust(10) +
        str(tot_hands_0).rjust(10) +
        f"{overall_det_rate:.1f}%".rjust(12) +
        str(tot_near_dupes).rjust(14)
    )
    print(summary_row)
    print("=" * 86)


if __name__ == "__main__":
    main()
