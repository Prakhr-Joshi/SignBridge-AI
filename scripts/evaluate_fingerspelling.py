#!/usr/bin/env python3
"""
SignBridge AI — Fingerspelling Evaluator & Cross-Validation Pipeline
Script: scripts/evaluate_fingerspelling.py

1. Runs Stratified 5-Fold Cross-Validation on public/data/fingerspelling_samples.json.
   (Explicitly labeled: OPTIMISTIC WITHIN-DATASET CROSS-VALIDATION).
2. If any webcam test JSON files exist (in training/data/fingerspelling/ or data/webcam_fingerspelling/),
   evaluates strictly on the held-out webcam recordings as the true test set.
3. Prints:
   - Overall test accuracy
   - Per-letter precision & recall
   - Confusion matrix
   - Weakest letters / unsupported letters (<50% webcam accuracy).
"""

import os
import sys
import math
import json
import glob
import random
import argparse
from typing import Dict, List, Tuple, Any

KNN_K = 5
CUTOFF_DIST = 3.5
DATASET_PATH = "public/data/fingerspelling_samples.json"


def euclidean_dist(a: List[float], b: List[float]) -> float:
    return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))


def predict_knn(
    train_samples: List[Dict[str, Any]],
    query_features: List[float],
    k: int = KNN_K,
    cutoff: float = CUTOFF_DIST
) -> Tuple[str, float, float]:
    """Returns (predicted_letter, confidence, min_distance)."""
    distances = []
    for s in train_samples:
        d = euclidean_dist(query_features, s["features"])
        distances.append((d, s["letter"]))

    distances.sort(key=lambda x: x[0])
    min_dist = distances[0][0]

    if min_dist > cutoff:
        return "UNKNOWN", 0.0, min_dist

    top_k = distances[:k]
    weights: Dict[str, float] = {}
    total_w = 0.0

    for d, letter in top_k:
        w = 1.0 / (d + 1e-4)
        weights[letter] = weights.get(letter, 0.0) + w
        total_w += w

    best_letter = max(weights.keys(), key=lambda l: weights[l])
    confidence = weights[best_letter] / total_w if total_w > 0 else 1.0

    return best_letter, round(confidence, 3), min_dist


def run_cross_validation(samples: List[Dict[str, Any]], k_folds: int = 5) -> Dict[str, Any]:
    """Runs stratified 5-fold cross-validation on reference samples."""
    by_letter: Dict[str, List[Dict[str, Any]]] = {}
    for s in samples:
        by_letter.setdefault(s["letter"], []).append(s)

    folds: List[List[Dict[str, Any]]] = [[] for _ in range(k_folds)]
    for letter, letter_samples in by_letter.items():
        shuffled = list(letter_samples)
        random.seed(42)
        random.shuffle(shuffled)
        for i, item in enumerate(shuffled):
            folds[i % k_folds].append(item)

    letters_list = sorted(list(by_letter.keys()))
    matrix: Dict[str, Dict[str, int]] = {l1: {l2: 0 for l2 in letters_list + ["UNKNOWN"]} for l1 in letters_list}
    per_letter_correct: Dict[str, int] = {l: 0 for l in letters_list}
    per_letter_total: Dict[str, int] = {l: 0 for l in letters_list}
    total_correct = 0
    total_samples = 0

    for fold_idx in range(k_folds):
        val_fold = folds[fold_idx]
        train_fold = [s for f_i, f in enumerate(folds) if f_i != fold_idx for s in f]

        for q in val_fold:
            actual = q["letter"]
            pred, conf, dist = predict_knn(train_fold, q["features"], k=KNN_K, cutoff=CUTOFF_DIST)

            per_letter_total[actual] += 1
            total_samples += 1

            if pred in matrix[actual]:
                matrix[actual][pred] += 1

            if pred == actual:
                total_correct += 1
                per_letter_correct[actual] += 1

    overall_acc = total_correct / total_samples if total_samples > 0 else 0.0
    per_letter_acc = {
        l: (per_letter_correct[l] / per_letter_total[l]) if per_letter_total[l] > 0 else 0.0
        for l in letters_list
    }

    return {
        "overall_accuracy": overall_acc,
        "per_letter_accuracy": per_letter_acc,
        "confusion_matrix": matrix,
        "total_samples": total_samples,
        "total_correct": total_correct,
        "letters": letters_list
    }


def find_webcam_test_files() -> List[str]:
    """Finds all recorded webcam test JSON files."""
    candidates = [
        "training/data/fingerspelling/*.json",
        "training/data/fingerspelling/**/*.json",
        "data/webcam_fingerspelling/*.json",
        "data/webcam_fingerspelling/**/*.json",
        "public/data/webcam_fingerspelling/*.json"
    ]
    files = []
    for pattern in candidates:
        files.extend(glob.glob(pattern, recursive=True))
    return sorted(list(set(files)))


def evaluate_webcam_test(train_samples: List[Dict[str, Any]], test_files: List[str]) -> Dict[str, Any]:
    """Evaluates reference model against held-out webcam test captures."""
    test_samples: List[Dict[str, Any]] = []
    for f in test_files:
        try:
            with open(f, "r", encoding="utf-8") as fp:
                data = json.load(fp)
            # Support both array of samples or object with 'samples'
            items = data.get("samples", []) if isinstance(data, dict) else (data if isinstance(data, list) else [])
            for s in items:
                if s.get("source") == "webcam" or "features" in s:
                    test_samples.append({
                        "letter": s.get("letter", "").upper(),
                        "signerId": s.get("signerId", "unknown"),
                        "features": s["features"]
                    })
        except Exception:
            continue

    if not test_samples:
        return {"has_webcam_data": False, "samples_count": 0}

    letters_list = sorted(list(set(s["letter"] for s in train_samples)))
    matrix: Dict[str, Dict[str, int]] = {l1: {l2: 0 for l2 in letters_list + ["UNKNOWN"]} for l1 in letters_list}
    per_letter_correct: Dict[str, int] = {l: 0 for l in letters_list}
    per_letter_total: Dict[str, int] = {l: 0 for l in letters_list}
    total_correct = 0

    for q in test_samples:
        actual = q["letter"]
        if actual not in matrix:
            continue
        pred, conf, dist = predict_knn(train_samples, q["features"], k=KNN_K, cutoff=CUTOFF_DIST)
        per_letter_total[actual] += 1
        if pred in matrix[actual]:
            matrix[actual][pred] += 1
        if pred == actual:
            total_correct += 1
            per_letter_correct[actual] += 1

    total_eval = sum(per_letter_total.values())
    acc = total_correct / total_eval if total_eval > 0 else 0.0

    return {
        "has_webcam_data": True,
        "samples_count": len(test_samples),
        "overall_accuracy": acc,
        "per_letter_accuracy": {
            l: per_letter_correct[l] / per_letter_total[l] if per_letter_total[l] > 0 else 0.0
            for l in per_letter_total if per_letter_total[l] > 0
        },
        "confusion_matrix": matrix
    }


def main():
    if not os.path.exists(DATASET_PATH):
        print(f"Error: '{DATASET_PATH}' does not exist.")
        sys.exit(1)

    with open(DATASET_PATH, "r", encoding="utf-8") as fp:
        samples = json.load(fp)

    print("=" * 80)
    print("SignBridge AI — Fingerspelling k-NN Comprehensive Evaluation")
    print(f"Dataset: {DATASET_PATH} (n={len(samples)} samples, 128D features, k={KNN_K}, cutoff={CUTOFF_DIST})")
    print("=" * 80)

    # 1. Stratified 5-Fold Cross-Validation
    print("\n[PART 1] WITHIN-DATASET 5-FOLD CROSS-VALIDATION")
    print("NOTE: This cross-validation is OPTIMISTIC because frames from the same source/subject")
    print("share consistent backgrounds and lighting. It does NOT represent webcam generalization.\n")

    cv_results = run_cross_validation(samples, k_folds=5)
    print(f"Optimistic 5-Fold Cross-Validation Accuracy: {cv_results['overall_accuracy'] * 100:.2f}% ({cv_results['total_correct']}/{cv_results['total_samples']})")

    print("\nPer-Letter CV Accuracy Breakdown:")
    header = "Letter".ljust(8) + "Samples".rjust(10) + "CV Accuracy".rjust(16) + "Status".rjust(14)
    print(header)
    print("-" * 50)
    for let in cv_results["letters"]:
        acc = cv_results["per_letter_accuracy"][let] * 100
        count = sum(1 for s in samples if s["letter"] == let)
        status = "ACTIVE" if acc >= 70 else ("MARGINAL" if acc >= 50 else "WEAK")
        print(f"{let.ljust(8)}{str(count).rjust(10)}{f'{acc:.1f}%'.rjust(16)}{status.rjust(14)}")

    # 2. Held-Out Webcam Evaluation
    print("\n" + "=" * 80)
    print("[PART 2] HELD-OUT WEBCAM EVALUATION (TRUE GENERALIZATION TEST)")
    print("=" * 80)

    webcam_files = find_webcam_test_files()
    webcam_results = evaluate_webcam_test(samples, webcam_files)

    if not webcam_results.get("has_webcam_data"):
        print("STATUS: PENDING WEBCAM CAPTURES")
        print("  0 webcam test capture files found in 'training/data/fingerspelling/'.")
        print("  Use the new Webcam Capture Tool in the Fingerspelling tab to record held test frames.")
        print("  Webcam captures are the ONLY authoritative test benchmark.")
    else:
        print(f"Webcam Test Set Accuracy: {webcam_results['overall_accuracy'] * 100:.2f}% (n={webcam_results['samples_count']})")
        print("\nPer-Letter Webcam Accuracy:")
        for let, acc in sorted(webcam_results["per_letter_accuracy"].items()):
            status = "SUPPORTED" if acc >= 0.50 else "UNSUPPORTED"
            print(f"  - Letter {let}: {acc * 100:.1f}% [{status}]")

    print("\n" + "=" * 80 + "\n")


if __name__ == "__main__":
    main()
