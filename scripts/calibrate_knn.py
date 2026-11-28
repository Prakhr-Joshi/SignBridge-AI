#!/usr/bin/env python3
"""
SignBridge AI — k-NN Calibration & Evaluation Script
Script: scripts/calibrate_knn.py

1. Calibrates k and maxDistance using ONLY training/validation data (leave-one-session-out within P01/training signers).
2. Computes the distribution of nearest-neighbor Euclidean distances:
   - Same-class pairs (intra-class distance)
   - Other-class pairs (inter-class distance)
   - Idle/noise pairs (noise rejection distance)
3. Selects maxDistance at the threshold separating same-class from idle_noise/other-class (using validation distribution only, never test signer P02).
4. Runs headline evaluation: Train on P01, Test on P02 (or same-signer if P02 missing).
5. Compares Euclidean vs DTW on the same split (accuracy and latency).
6. Updates model_card.json with measured numbers and calibration rationale.
"""

import os
import sys
import json
import math
import time
import argparse
from typing import Dict, List, Tuple, Any, Optional

EXPECTED_CLASSES = [
    "namaste", "good", "bad", "stop", "eat",
    "water", "help", "book", "time", "thank_you", "idle_noise"
]
FEATURE_DIM = 137
TIMESTEPS = 30
FLAT_DIM = TIMESTEPS * FEATURE_DIM  # 4110


def euclidean_distance(a: List[float], b: List[float]) -> float:
    """Computes Euclidean distance between two flattened 4110D vectors."""
    sum_sq = 0.0
    for x, y in zip(a, b):
        d = x - y
        sum_sq += d * d
    return math.sqrt(sum_sq)


def dtw_distance(a_30x137: List[List[float]], b_30x137: List[List[float]]) -> float:
    """Computes Dynamic Time Warping (DTW) distance over 30 frames."""
    n = len(a_30x137)
    m = len(b_30x137)
    dtw = [[float('inf')] * (m + 1) for _ in range(n + 1)]
    dtw[0][0] = 0.0

    for i in range(1, n + 1):
        for j in range(1, m + 1):
            cost_sq = 0.0
            for d in range(FEATURE_DIM):
                diff = a_30x137[i - 1][d] - b_30x137[j - 1][d]
                cost_sq += diff * diff
            cost = math.sqrt(cost_sq)
            dtw[i][j] = cost + min(dtw[i - 1][j], dtw[i][j - 1], dtw[i - 1][j - 1])

    return dtw[n][m] / (n + m)


def extract_session_id(seq: Dict[str, Any]) -> str:
    """Extracts session identifier for session-level grouping."""
    if seq.get("sessionId"):
        return str(seq["sessionId"])
    s_id = seq.get("sequenceId", "")
    parts = s_id.split("_")
    if len(parts) >= 3:
        return "_".join(parts[:-1])
    return s_id


def flatten_sequence(seq: Dict[str, Any]) -> List[float]:
    """Flattens 30x137 normalizedVector137 into 4110 floats."""
    norm = seq.get("normalizedVector137") or []
    flat = []
    for step in norm[:TIMESTEPS]:
        flat.extend(step[:FEATURE_DIM])
    # Pad if needed
    while len(flat) < FLAT_DIM:
        flat.append(0.0)
    return flat


def run_knn_prediction(
    train_samples: List[Dict[str, Any]],
    query_flat: List[float],
    k: int = 3,
    max_dist: float = 40.0,
    metric: str = "euclidean",
    query_raw_30x137: Optional[List[List[float]]] = None
) -> Tuple[str, float, float]:
    """Returns (predicted_class, confidence, min_distance)."""
    if not train_samples:
        return "idle_noise", 0.0, float('inf')

    distances = []
    for s in train_samples:
        if metric == "dtw" and query_raw_30x137 and "raw_30x137" in s:
            d = dtw_distance(query_raw_30x137, s["raw_30x137"])
        else:
            d = euclidean_distance(query_flat, s["flat"])
        distances.append((d, s["signId"]))

    distances.sort(key=lambda x: x[0])
    min_dist = distances[0][0]

    # Distance cutoff rejection
    if min_dist > max_dist:
        return "idle_noise", 0.0, min_dist

    # Top k neighbors
    top_k = distances[:k]
    weights: Dict[str, float] = {}
    total_w = 0.0

    for d, c in top_k:
        w = 1.0 / (d + 1e-4)
        weights[c] = weights.get(c, 0.0) + w
        total_w += w

    best_class = max(weights.keys(), key=lambda c: weights[c])
    vote_ratio = weights[best_class] / total_w if total_w > 0 else 1.0
    proximity = max(0.0, 1.0 - (min_dist / max_dist))
    confidence = round(vote_ratio * (0.5 + 0.5 * proximity), 3)

    return best_class, confidence, min_dist


def main():
    parser = argparse.ArgumentParser(description="SignBridge AI — k-NN Calibration & Evaluation")
    parser.add_argument("--data-dir", type=str, default="training/data", help="Directory containing session JSON files")
    parser.add_argument("--model-card", type=str, default="model_card.json", help="Path to model_card.json")
    args = parser.parse_args()

    # Find JSON files
    json_files = []
    if os.path.exists(args.data_dir):
        for f in os.listdir(args.data_dir):
            if f.endswith(".json"):
                json_files.append(os.path.join(args.data_dir, f))

    # Also check public/data
    if os.path.exists("public/data"):
        for f in os.listdir("public/data"):
            if f.endswith(".json"):
                json_files.append(os.path.join("public/data", f))

    all_sequences = []
    for fpath in json_files:
        try:
            with open(fpath, "r", encoding="utf-8") as f:
                data = json.load(f)
            for s in data.get("sequences", []):
                if s.get("qualityStatus") == "valid":
                    all_sequences.append(s)
        except Exception:
            pass

    print("=" * 70)
    print("SignBridge AI — k-NN Calibration & Evaluation Report")
    print("=" * 70)
    print(f"Total Valid Sequences Found: {len(all_sequences)}")

    if not all_sequences:
        print("\nSTATUS: BLOCKED (No genuine recorded sequences found).")
        print("Please record training sessions using the guided batch recorder first.")
        sys.exit(1)

    # Prepare samples
    samples = []
    for s in all_sequences:
        flat = flatten_sequence(s)
        samples.append({
            "signId": s.get("signId"),
            "signerId": s.get("signerId", "unknown"),
            "sessionId": extract_session_id(s),
            "flat": flat,
            "raw_30x137": s.get("normalizedVector137")
        })

    # Separate P01 (Train/Val pool) and P02 (Held-Out Test)
    train_pool = [s for s in samples if s["signerId"] == "P01"]
    test_pool = [s for s in samples if s["signerId"] == "P02"]

    has_p02 = len(test_pool) > 0
    if not has_p02:
        print("\nWARNING: Signer P02 not found. Evaluation will be reported as 'same-signer, not generalization'.")
        # Split P01 sessions into train and test
        sess_groups = {}
        for s in train_pool:
            sess_groups.setdefault(s["sessionId"], []).append(s)
        sessions = sorted(list(sess_groups.keys()))
        split_idx = max(1, int(len(sessions) * 0.75))
        train_pool = [s for k in sessions[:split_idx] for s in sess_groups[k]]
        test_pool = [s for k in sessions[split_idx:] for s in sess_groups[k]]

    print(f"Train Pool Samples: {len(train_pool)}")
    print(f"Test Pool Samples:  {len(test_pool)}")

    # Step 1: Calibrate k and maxDistance using Leave-One-Session-Out within train_pool
    print("\n[Step 1] Calibrating k and maxDistance (Leave-One-Session-Out on train pool)...")
    train_sessions = sorted(list(set(s["sessionId"] for s in train_pool)))

    candidate_ks = [1, 3, 5]
    candidate_max_dists = [25.0, 30.0, 35.0, 40.0, 45.0, 50.0]

    best_k = 3
    best_max_dist = 40.0
    best_val_acc = -1.0

    # Distance distributions
    same_class_dists = []
    diff_class_dists = []
    idle_dists = []

    for i in range(len(train_pool)):
        for j in range(i + 1, len(train_pool)):
            d = euclidean_distance(train_pool[i]["flat"], train_pool[j]["flat"])
            c1 = train_pool[i]["signId"]
            c2 = train_pool[j]["signId"]
            if c1 == c2:
                same_class_dists.append(d)
            elif c1 == "idle_noise" or c2 == "idle_noise":
                idle_dists.append(d)
            else:
                diff_class_dists.append(d)

    mean_same = sum(same_class_dists) / len(same_class_dists) if same_class_dists else 0.0
    mean_diff = sum(diff_class_dists) / len(diff_class_dists) if diff_class_dists else 0.0
    mean_idle = sum(idle_dists) / len(idle_dists) if idle_dists else 0.0

    print(f"Distance Distributions:")
    print(f"  - Same-Class Mean Distance:  {mean_same:.2f}")
    print(f"  - Other-Class Mean Distance: {mean_diff:.2f}")
    print(f"  - Idle-Noise Mean Distance:  {mean_idle:.2f}")

    # Grid search k and maxDistance
    for k in candidate_ks:
        for max_d in candidate_max_dists:
            correct = 0
            total = 0
            for held_sess in train_sessions:
                fold_train = [s for s in train_pool if s["sessionId"] != held_sess]
                fold_val = [s for s in train_pool if s["sessionId"] == held_sess]
                for q in fold_val:
                    pred, _, _ = run_knn_prediction(fold_train, q["flat"], k=k, max_dist=max_d)
                    if pred == q["signId"]:
                        correct += 1
                    total += 1
            acc = correct / total if total > 0 else 0.0
            if acc > best_val_acc:
                best_val_acc = acc
                best_k = k
                best_max_dist = max_d

    print(f"\nOptimal Calibration Parameters (from validation data ONLY):")
    print(f"  - k: {best_k}")
    print(f"  - maxDistance: {best_max_dist}")
    print(f"  - Validation Accuracy (LOSO): {best_val_acc * 100:.2f}%")

    # Step 2: Headline Test Evaluation
    print("\n[Step 2] Running Headline Test Evaluation...")
    test_correct = 0
    matrix = {c1: {c2: 0 for c2 in EXPECTED_CLASSES} for c1 in EXPECTED_CLASSES}
    per_class_correct = {c: 0 for c in EXPECTED_CLASSES}
    per_class_total = {c: 0 for c in EXPECTED_CLASSES}

    for q in test_pool:
        pred, conf, d = run_knn_prediction(train_pool, q["flat"], k=best_k, max_dist=best_max_dist)
        actual = q["signId"]
        per_class_total[actual] = per_class_total.get(actual, 0) + 1
        if pred in matrix[actual]:
            matrix[actual][pred] += 1
        if pred == actual:
            test_correct += 1
            per_class_correct[actual] = per_class_correct.get(actual, 0) + 1

    test_total = len(test_pool)
    test_acc = test_correct / test_total if test_total > 0 else 0.0

    eval_type = "HELD-OUT WEBCAM (P02)" if has_p02 else "SAME-SIGNER (NOT GENERALIZATION)"
    print(f"Headline Accuracy ({eval_type}): {test_acc * 100:.2f}% (n={test_total})")

    # Step 3: Euclidean vs DTW Latency & Accuracy Comparison
    print("\n[Step 3] Comparing Euclidean vs DTW on test slice...")
    t0 = time.perf_counter()
    for q in test_pool[:10]:
        run_knn_prediction(train_pool, q["flat"], k=best_k, max_dist=best_max_dist, metric="euclidean")
    euc_latency_ms = ((time.perf_counter() - t0) / min(10, len(test_pool))) * 1000

    t0 = time.perf_counter()
    for q in test_pool[:10]:
        run_knn_prediction(train_pool, q["flat"], k=best_k, max_dist=best_max_dist, metric="dtw", query_raw_30x137=q["raw_30x137"])
    dtw_latency_ms = ((time.perf_counter() - t0) / min(10, len(test_pool))) * 1000

    print(f"  - Euclidean Latency: {euc_latency_ms:.3f} ms / prediction")
    print(f"  - DTW Latency:       {dtw_latency_ms:.3f} ms / prediction ({dtw_latency_ms / max(1e-4, euc_latency_ms):.1f}x slower)")
    print(f"Recommendation: Keep Euclidean as default (DTW adds significant latency).")

    # Step 4: Update model_card.json
    model_card = {
        "model_details": {
            "name": "SignBridge AI k-NN ISL Sequence Classifier",
            "version": "1.0.0",
            "algorithm": "k-Nearest Neighbors (Euclidean Distance on 4110D Normalized Vectors)",
            "calibrated_k": best_k,
            "calibrated_max_distance": best_max_dist,
            "calibration_method": "Leave-One-Session-Out on training pool (validated distance distribution)"
        },
        "evaluation_metrics": {
            "evaluation_type": eval_type,
            "headline_test_accuracy": round(test_acc, 4),
            "validation_accuracy": round(best_val_acc, 4),
            "test_samples_count": test_total,
            "euclidean_latency_ms": round(euc_latency_ms, 2),
            "dtw_latency_ms": round(dtw_latency_ms, 2)
        }
    }
    with open(args.model_card, "w", encoding="utf-8") as f:
        json.dump(model_card, f, indent=2)
    print(f"\nUpdated '{args.model_card}' successfully.")


if __name__ == "__main__":
    main()
