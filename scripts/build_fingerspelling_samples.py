#!/usr/bin/env python3
"""
SignBridge AI — Fingerspelling Feature Extraction & 5-Fold k-NN Evaluator
Script: scripts/build_fingerspelling_samples.py

Extracts static 128D landmark feature vectors from fingerspelling/ISL_Dataset:
- Uses MediaPipe HandLandmarker in IMAGE mode with num_hands=2.
- Wrist-centering and wrist-to-middle-MCP scale normalization (100% parity with landmark-normalizer.ts).
- Two hands ordered strictly by wrist x-position (left-most wrist first, right-most wrist second),
  NOT by handedness label.
- Zero-padded second hand + presence flags if only 1 hand detected.
- Saves clean samples to public/data/fingerspelling_samples.json: [{ "letter": "...", "features": [...] }] only.
- Excludes letters with fewer than 12 usable samples as UNSUPPORTED.
- Performs near-duplicate sample filtering and stratified 5-fold k-NN evaluation.
- Saves comprehensive evaluation numbers to fingerspelling/eval_report.json.
"""

import os
import sys
import json
import math
import tempfile
import argparse
from pathlib import Path
from typing import Dict, List, Tuple, Any

# Suppress environment noise
os.environ["MPLCONFIGDIR"] = tempfile.gettempdir()
os.environ["GLOG_minloglevel"] = "2"
os.environ["TF_CPP_MIN_LOG_LEVEL"] = "3"

try:
    import cv2
    import mediapipe as mp
    from mediapipe.tasks import python as mp_tasks
    from mediapipe.tasks.python import vision
except ImportError as e:
    print(f"[!] Missing vision dependency: {e}")
    print("    Ensure mediapipe and opencv-python are available in the python environment.")
    sys.exit(1)

FEATURE_VECTOR_DIM = 128
MIN_USABLE_SAMPLES = 12
EPSILON_DUPLICATE = 0.05  # Near-duplicate feature distance threshold
KNN_K = 3


def compute_static_features(hands_landmarks: List[List[Dict[str, float]]]) -> List[float]:
    """
    Computes a 128-dimensional static feature vector:
    - Hand 1 (63 dims): 21 landmarks (x, y, z) wrist-centred and scaled by palm size
    - Hand 2 (63 dims): 21 landmarks (x, y, z) wrist-centred and scaled (or 0.0 if absent)
    - Presence flags (2 dims): [hand1_present, hand2_present]
    Hands are ordered strictly by wrist x-position (hand[0]['x']), NOT by handedness.
    """
    # Sort hands by wrist x coordinate (left-most hand first in image space)
    sorted_hands = sorted(hands_landmarks, key=lambda h: h[0].get("x", 0.0))

    hand1 = sorted_hands[0] if len(sorted_hands) > 0 else None
    hand2 = sorted_hands[1] if len(sorted_hands) > 1 else None

    vector = [0.0] * FEATURE_VECTOR_DIM

    # Process Hand 1
    if hand1 is not None and len(hand1) >= 21:
        w = hand1[0]
        m = hand1[9]
        dx = m.get("x", 0.0) - w.get("x", 0.0)
        dy = m.get("y", 0.0) - w.get("y", 0.0)
        dz = m.get("z", 0.0) - w.get("z", 0.0)
        scale1 = max(math.sqrt(dx * dx + dy * dy + dz * dz), 1e-4)

        for i in range(21):
            pt = hand1[i]
            vector[i * 3 + 0] = (pt.get("x", 0.0) - w.get("x", 0.0)) / scale1
            vector[i * 3 + 1] = (pt.get("y", 0.0) - w.get("y", 0.0)) / scale1
            vector[i * 3 + 2] = (pt.get("z", 0.0) - w.get("z", 0.0)) / scale1
        vector[126] = 1.0  # Hand 1 present

    # Process Hand 2
    if hand2 is not None and len(hand2) >= 21:
        w = hand2[0]
        m = hand2[9]
        dx = m.get("x", 0.0) - w.get("x", 0.0)
        dy = m.get("y", 0.0) - w.get("y", 0.0)
        dz = m.get("z", 0.0) - w.get("z", 0.0)
        scale2 = max(math.sqrt(dx * dx + dy * dy + dz * dz), 1e-4)

        for i in range(21):
            pt = hand2[i]
            vector[63 + i * 3 + 0] = (pt.get("x", 0.0) - w.get("x", 0.0)) / scale2
            vector[63 + i * 3 + 1] = (pt.get("y", 0.0) - w.get("y", 0.0)) / scale2
            vector[63 + i * 3 + 2] = (pt.get("z", 0.0) - w.get("z", 0.0)) / scale2
        vector[127] = 1.0  # Hand 2 present

    return vector


def remove_near_duplicates(
    samples: List[List[float]],
    epsilon: float = EPSILON_DUPLICATE
) -> Tuple[List[List[float]], int]:
    """
    Filters out near-duplicate samples within a class whose Euclidean distance < epsilon.
    """
    unique = []
    for s in samples:
        is_dup = False
        for u in unique:
            dist = math.sqrt(sum((a - b) ** 2 for a, b in zip(s, u)))
            if dist < epsilon:
                is_dup = True
                break
        if not is_dup:
            unique.append(s)
    return unique, len(samples) - len(unique)


def run_stratified_5fold_knn(
    class_samples: Dict[str, List[List[float]]],
    k: int = KNN_K
) -> Dict[str, Any]:
    """
    Runs stratified 5-fold cross validation with k-NN classifier.
    Returns overall accuracy, per-class accuracy, and confusion matrix.
    """
    classes = sorted(class_samples.keys())
    num_folds = 5

    # Split each class into 5 stratified folds
    folds_per_class: Dict[str, List[List[List[float]]]] = {c: [[] for _ in range(num_folds)] for c in classes}
    for c in classes:
        for idx, sample in enumerate(class_samples[c]):
            fold_idx = idx % num_folds
            folds_per_class[c][fold_idx].append(sample)

    confusion_matrix: Dict[str, Dict[str, int]] = {
        true_c: {pred_c: 0 for pred_c in classes} for true_c in classes
    }

    total_evaluated = 0
    total_correct = 0

    for test_fold_idx in range(num_folds):
        # Build training set
        train_features = []
        train_labels = []
        for c in classes:
            for f_idx in range(num_folds):
                if f_idx != test_fold_idx:
                    for s in folds_per_class[c][f_idx]:
                        train_features.append(s)
                        train_labels.append(c)

        # Evaluate test fold
        for true_label in classes:
            test_samples = folds_per_class[true_label][test_fold_idx]
            for test_s in test_samples:
                total_evaluated += 1
                # Find k nearest neighbors
                distances = []
                for train_s, train_l in zip(train_features, train_labels):
                    dist = math.sqrt(sum((a - b) ** 2 for a, b in zip(test_s, train_s)))
                    distances.append((dist, train_l))

                distances.sort(key=lambda x: x[0])
                k_neighbors = distances[:k]

                # Majority vote
                vote_counts: Dict[str, int] = {}
                vote_dist_sum: Dict[str, float] = {}
                for dist, l in k_neighbors:
                    vote_counts[l] = vote_counts.get(l, 0) + 1
                    vote_dist_sum[l] = vote_dist_sum.get(l, 0.0) + dist

                # Pick winner: max votes, break tie with lower average distance
                sorted_votes = sorted(
                    vote_counts.items(),
                    key=lambda item: (-item[1], vote_dist_sum[item[0]])
                )
                pred_label = sorted_votes[0][0]

                confusion_matrix[true_label][pred_label] += 1
                if pred_label == true_label:
                    total_correct += 1

    overall_accuracy = (total_correct / total_evaluated * 100.0) if total_evaluated > 0 else 0.0

    per_class_accuracy = {}
    for c in classes:
        c_total = sum(confusion_matrix[c].values())
        c_correct = confusion_matrix[c][c]
        per_class_accuracy[c] = {
            "total": c_total,
            "correct": c_correct,
            "accuracy": (c_correct / c_total * 100.0) if c_total > 0 else 0.0
        }

    return {
        "k": k,
        "num_folds": num_folds,
        "total_evaluated": total_evaluated,
        "total_correct": total_correct,
        "overall_accuracy": overall_accuracy,
        "per_class_accuracy": per_class_accuracy,
        "confusion_matrix": confusion_matrix
    }


def main():
    parser = argparse.ArgumentParser(description="Extract fingerspelling features and evaluate with k-NN")
    parser.add_argument(
        "--dataset-dir",
        type=str,
        default="fingerspelling/ISL_Dataset",
        help="Path to extracted ISL_Dataset"
    )
    parser.add_argument(
        "--model-path",
        type=str,
        default="training/models/hand_landmarker.task",
        help="Path to hand_landmarker.task"
    )
    parser.add_argument(
        "--output-samples",
        type=str,
        default="public/data/fingerspelling_samples.json",
        help="Path to output public/data/fingerspelling_samples.json"
    )
    parser.add_argument(
        "--eval-report",
        type=str,
        default="fingerspelling/eval_report.json",
        help="Path to output fingerspelling/eval_report.json"
    )
    args = parser.parse_args()

    dataset_dir = Path(args.dataset_dir)
    model_path = Path(args.model_path)
    output_samples_path = Path(args.output_samples)
    eval_report_path = Path(args.eval_report)

    if not dataset_dir.exists():
        print(f"[!] Dataset directory not found: {dataset_dir}")
        sys.exit(1)
    if not model_path.exists():
        print(f"[!] MediaPipe task model not found: {model_path}")
        sys.exit(1)

    print("\n" + "=" * 80)
    print("SignBridge AI — Fingerspelling Sample Builder & Evaluator")
    print("=" * 80)
    print(f"Dataset path:      {dataset_dir.resolve()}")
    print(f"Model path:        {model_path.resolve()}")
    print(f"Feature dimension: {FEATURE_VECTOR_DIM}")
    print(f"Min sample cutoff: {MIN_USABLE_SAMPLES}")
    print("-" * 80)

    # Initialize HandLandmarker
    base_options = mp_tasks.BaseOptions(model_asset_path=str(model_path))
    options = vision.HandLandmarkerOptions(
        base_options=base_options,
        running_mode=vision.RunningMode.IMAGE,
        num_hands=2,
        min_hand_detection_confidence=0.5,
        min_hand_presence_confidence=0.5,
        min_tracking_confidence=0.5
    )
    landmarker = vision.HandLandmarker.create_from_options(options)

    letter_subdirs = sorted([d for d in dataset_dir.iterdir() if d.is_dir()])
    raw_class_samples: Dict[str, List[List[float]]] = {}
    class_stats: Dict[str, Dict[str, Any]] = {}

    print("[*] Extracting 128D static landmark features from images...")
    for sdir in letter_subdirs:
        letter = sdir.name.upper()
        img_files = sorted([
            f for f in sdir.iterdir() 
            if f.is_file() and f.suffix.lower() in {".jpg", ".jpeg", ".png"}
        ])

        valid_features = []
        zero_hands_count = 0

        for img_p in img_files:
            img = cv2.imread(str(img_p))
            if img is None:
                zero_hands_count += 1
                continue

            rgb_frame = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)

            try:
                res = landmarker.detect(mp_image)
                if res.hand_landmarks and len(res.hand_landmarks) > 0:
                    hands = []
                    for hand_lms in res.hand_landmarks:
                        pts = []
                        for pt in hand_lms:
                            pts.append({
                                "x": float(pt.x),
                                "y": float(pt.y),
                                "z": float(pt.z)
                            })
                        hands.append(pts)
                    feat = compute_static_features(hands)
                    valid_features.append(feat)
                else:
                    zero_hands_count += 1
            except Exception:
                zero_hands_count += 1

        raw_class_samples[letter] = valid_features
        class_stats[letter] = {
            "total_images": len(img_files),
            "detected_usable": len(valid_features),
            "zero_hands_skipped": zero_hands_count
        }

    # Identify supported vs unsupported classes based on sample cutoff (< 12)
    supported_letters = []
    unsupported_letters = []

    print("\n" + "-" * 80)
    print(f"{'Letter':<8} | {'Total Imgs':<12} | {'Usable Samples':<16} | {'Status'}")
    print("-" * 80)

    for letter, stats in class_stats.items():
        usable = stats["detected_usable"]
        if usable >= MIN_USABLE_SAMPLES:
            status = "SUPPORTED"
            supported_letters.append(letter)
        else:
            status = f"UNSUPPORTED (<{MIN_USABLE_SAMPLES})"
            unsupported_letters.append(letter)

        print(f"{letter:<8} | {stats['total_images']:<12} | {usable:<16} | {status}")
    print("-" * 80)

    # Missing letters of the English alphabet
    all_alphabet = [chr(c) for c in range(ord('A'), ord('Z') + 1)]
    missing_letters = [c for c in all_alphabet if c not in class_stats]
    unsupported_letters.extend(missing_letters)
    unsupported_letters.sort()

    print(f"Supported classes ({len(supported_letters)}):   {', '.join(supported_letters)}")
    print(f"Unsupported classes ({len(unsupported_letters)}): {', '.join(unsupported_letters)}")

    # 1. Save public/data/fingerspelling_samples.json (ONLY [{letter, features}])
    output_samples_path.parent.mkdir(parents=True, exist_ok=True)
    clean_sample_records = []
    for letter in supported_letters:
        for feat in raw_class_samples[letter]:
            clean_sample_records.append({
                "letter": letter,
                "features": [round(v, 6) for v in feat]
            })

    with open(output_samples_path, "w", encoding="utf-8") as f:
        json.dump(clean_sample_records, f, indent=2)

    print(f"\n[✓] Saved {len(clean_sample_records)} clean samples to {output_samples_path}")

    # 2. Near-duplicate removal & 5-fold k-NN Evaluation
    print("\n[*] Removing near-duplicate samples (distance < 0.05) within each letter...")
    dedup_class_samples: Dict[str, List[List[float]]] = {}
    dedup_counts = {}

    for letter in supported_letters:
        unique_samples, removed = remove_near_duplicates(raw_class_samples[letter])
        dedup_class_samples[letter] = unique_samples
        dedup_counts[letter] = {
            "original": len(raw_class_samples[letter]),
            "deduplicated": len(unique_samples),
            "duplicates_removed": removed
        }
        print(f"  - Letter {letter}: {len(raw_class_samples[letter])} -> {len(unique_samples)} ({removed} near-duplicates dropped)")

    print(f"\n[*] Running stratified 5-fold cross-validation k-NN (k={KNN_K})...")
    eval_results = run_stratified_5fold_knn(dedup_class_samples, k=KNN_K)

    print("\n" + "=" * 80)
    print(f"STRATIFIED 5-FOLD k-NN EVALUATION RESULTS (k={KNN_K}):")
    print("=" * 80)
    print(f"Overall Accuracy: {eval_results['overall_accuracy']:.2f}% "
          f"({eval_results['total_correct']} / {eval_results['total_evaluated']} samples correct)")
    print("-" * 80)
    print(f"{'Letter':<8} | {'Deduplicated Total':<20} | {'Correct':<10} | {'Accuracy':<10}")
    print("-" * 80)
    for c in supported_letters:
        c_res = eval_results["per_class_accuracy"][c]
        print(f"{c:<8} | {c_res['total']:<20} | {c_res['correct']:<10} | {c_res['accuracy']:.1f}%")
    print("-" * 80)

    # Print Confusion Matrix
    print("\nConfusion Matrix (Rows: True, Columns: Predicted):")
    header_str = "    " + " ".join(f"{c:>3}" for c in supported_letters)
    print(header_str)
    print("    " + "-" * (len(supported_letters) * 4))
    for true_c in supported_letters:
        row_str = f"{true_c:>2} |"
        for pred_c in supported_letters:
            val = eval_results["confusion_matrix"][true_c][pred_c]
            row_str += f"{val:>3} " if val > 0 else "  . "
        print(row_str)

    # Mandatory Honest Disclaimer
    disclaimer = (
        "IMPORTANT NOTICE: This evaluation is optimistic because the dataset has no signer "
        "information and may contain near-duplicates, and the real test is live webcam. "
        "These images are 126x126 third-party photos with artificial noise and are not certified by ISLRTC."
    )
    print("\n" + "#" * 80)
    print(disclaimer)
    print("#" * 80 + "\n")

    # Save to eval_report.json
    report_data = {
        "dataset_source": "Kaggle soumyakushwaha/indian-sign-language-dataset",
        "license": "UNVERIFIED",
        "islrtc_verified": False,
        "disclaimer": disclaimer,
        "feature_vector_dimension": FEATURE_VECTOR_DIM,
        "min_sample_cutoff": MIN_USABLE_SAMPLES,
        "supported_letters": supported_letters,
        "unsupported_letters": unsupported_letters,
        "class_statistics": class_stats,
        "deduplication": dedup_counts,
        "evaluation": {
            "model": "Stratified 5-Fold k-NN",
            "k": KNN_K,
            "total_evaluated": eval_results["total_evaluated"],
            "total_correct": eval_results["total_correct"],
            "overall_accuracy_percent": round(eval_results["overall_accuracy"], 2),
            "per_class_accuracy": eval_results["per_class_accuracy"],
            "confusion_matrix": eval_results["confusion_matrix"]
        }
    }

    eval_report_path.parent.mkdir(parents=True, exist_ok=True)
    with open(eval_report_path, "w", encoding="utf-8") as f:
        json.dump(report_data, f, indent=2)

    print(f"[✓] Saved comprehensive evaluation report to {eval_report_path}")


if __name__ == "__main__":
    main()
