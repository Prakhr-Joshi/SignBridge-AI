"""
SignBridge AI — Milestone 03C Training & Evaluation Pipeline
Architecture: Temporal Neural Classifier
Input: [Batch, 30 frames, 137 features]
Output: 11 Classes (10 ISL Signs + 1 Idle/Noise Class)

Key Rigor & Data Leakage Rules:
1. Training may combine both INCLUDE dataset sequences and webcam recordings.
2. Evaluation is conducted STRICTLY and EXCLUSIVELY on held-out webcam recordings (source != "INCLUDE").
3. Held-out webcam accuracy and dataset breakdown are reported separately in model_card.json.
4. Dataset attribution and CC BY 4.0 licensing are recorded in model_card.json.
"""

import sys
import os
import json
import argparse
import math
import random
from datetime import datetime, timezone
from typing import Dict, List, Tuple, Any, Optional

# Target Vocabulary Configuration
EXPECTED_CLASSES = [
    "namaste", "good", "bad", "stop", "eat",
    "water", "help", "book", "time", "thank_you", "idle_noise"
]
FEATURE_DIM = 137
TIMESTEPS = 30
SUPPORTED_SCHEMA_VERSIONS = ["1.0.0", "1.1.0"]


def audit_dataset_file(filepath: str) -> Tuple[bool, Dict[str, Any], List[str]]:
    """Exhaustive Phase 1 audit of candidate dataset JSON file."""
    issues = []
    
    if not os.path.exists(filepath):
        issues.append(f"File not found: '{filepath}'.")
        return False, {}, issues

    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            data = json.load(f)
    except Exception as e:
        issues.append(f"JSON parse error: {str(e)}.")
        return False, {}, issues

    # 1. Check Schema Version
    schema_ver = data.get("schemaVersion") or data.get("schema_version")
    if schema_ver not in SUPPORTED_SCHEMA_VERSIONS:
        issues.append(f"Schema version mismatch: '{schema_ver}' not in {SUPPORTED_SCHEMA_VERSIONS}.")

    dataset_id = data.get("datasetId") or data.get("dataset_id", "")
    if "TEST_FIXTURE" in dataset_id:
        issues.append(f"Dataset ID '{dataset_id}' is flagged as a test fixture and cannot be used for training.")

    sequences = data.get("sequences", [])
    if not sequences or len(sequences) == 0:
        issues.append("Dataset contains 0 recorded sequences. (sample-isl-sequence.json cannot be used as training data).")
        return False, data, issues

    # 2. Check Class and Signer Diversity
    counts_by_class: Dict[str, int] = {}
    counts_by_signer: Dict[str, int] = {}
    counts_by_source: Dict[str, int] = {}
    valid_count = 0
    rejected_count = 0
    seq_ids = set()

    for idx, seq in enumerate(sequences):
        s_id = seq.get("sequenceId") or seq.get("sequence_id")
        if not s_id or not str(s_id).strip():
            issues.append(f"Sequence at index {idx} is missing a required sequenceId.")
            s_id = f"UNKNOWN_{idx}"
        elif s_id in seq_ids:
            issues.append(f"Duplicate sequence_id: '{s_id}'.")
        seq_ids.add(s_id)

        signer = seq.get("signerId") or seq.get("signer_id")
        if not signer or not str(signer).strip():
            issues.append(f"Sequence '{s_id}' is missing a required signerId.")
            signer = "UNKNOWN_SIGNER"
        elif "TEST_FIXTURE" in signer:
            issues.append(f"Sequence '{s_id}' belongs to test fixture signer '{signer}' and cannot be used for training.")
        counts_by_signer[signer] = counts_by_signer.get(signer, 0) + 1

        sign = seq.get("signId") or seq.get("sign_id")
        if not sign or not str(sign).strip():
            issues.append(f"Sequence '{s_id}' is missing a required signId.")
            sign = "UNKNOWN_SIGN"
        elif sign not in EXPECTED_CLASSES:
            issues.append(f"Sequence '{s_id}' has unrecognized signId: '{sign}'.")
        counts_by_class[sign] = counts_by_class.get(sign, 0) + 1

        src = seq.get("source", "webcam")
        counts_by_source[src] = counts_by_source.get(src, 0) + 1

        status = seq.get("qualityStatus") or seq.get("quality_status", "rejected")
        if status == "valid":
            valid_count += 1
        else:
            rejected_count += 1

        # Check rawFrames retention
        raw_frames = seq.get("rawFrames") or seq.get("raw_frames")
        if not raw_frames or len(raw_frames) == 0:
            issues.append(f"Sequence '{s_id}' has no rawFrames data.")

        # Check consent and metadata
        if seq.get("consentConfirmed") is not True and seq.get("consent_confirmed") is not True:
            issues.append(f"Sequence '{s_id}' is missing consent confirmation.")
        if seq.get("isAdultParticipant") is not True and seq.get("is_adult_participant") is not True:
            issues.append(f"Sequence '{s_id}' is missing adult participant confirmation.")
        if not seq.get("capturedAt") and not seq.get("captured_at"):
            issues.append(f"Sequence '{s_id}' is missing capturedAt timestamp.")

        # Check tensor shape and numeric finiteness if normalized vector exists
        norm_vec = seq.get("normalizedVector137") or seq.get("normalized_vector_137")
        if norm_vec is None:
            issues.append(f"Sequence '{s_id}' is missing normalizedVector137 representation.")
        else:
            if len(norm_vec) != TIMESTEPS:
                issues.append(f"Sequence '{s_id}' has {len(norm_vec)} timesteps (expected {TIMESTEPS}).")
            else:
                dim_err = False
                non_finite_err = False
                for step_idx, step in enumerate(norm_vec):
                    if not isinstance(step, list) or len(step) != FEATURE_DIM:
                        issues.append(f"Sequence '{s_id}' has {len(step) if isinstance(step, list) else 'invalid'} features at step {step_idx} (expected {FEATURE_DIM}).")
                        dim_err = True
                        break
                    for f_idx, val in enumerate(step):
                        if not isinstance(val, (int, float)) or not math.isfinite(val):
                            issues.append(f"Sequence '{s_id}' has non-finite feature value at step {step_idx}, feature {f_idx}: {val}.")
                            non_finite_err = True
                            break
                    if non_finite_err:
                        break

    missing_classes = [c for c in EXPECTED_CLASSES if counts_by_class.get(c, 0) == 0]
    if missing_classes:
        issues.append(f"Missing classes ({len(missing_classes)} of {len(EXPECTED_CLASSES)}): {missing_classes}")

    if len(counts_by_signer) < 3:
        issues.append(f"Insufficient signers: found {len(counts_by_signer)} ({list(counts_by_signer.keys())}). Minimum 3 required.")

    if valid_count < 100:
        issues.append(f"Insufficient valid sequences: found {valid_count} (minimum pilot threshold: 100 valid sequences).")

    stats = {
        "total_sequences": len(sequences),
        "valid_sequences": valid_count,
        "rejected_sequences": rejected_count,
        "signers": counts_by_signer,
        "classes": counts_by_class,
        "sources": counts_by_source,
        "missing_classes": missing_classes
    }

    is_ready = len(issues) == 0
    return is_ready, stats, issues


def extract_sequence_features(norm_vec_30x137: List[List[float]]) -> List[float]:
    """
    Extracts a fixed 274D temporal summary vector from a (30, 137) sequence:
    - Mean coordinates across 30 timesteps (137D)
    - Dynamic range (max - min) across 30 timesteps (137D)
    """
    means = [0.0] * FEATURE_DIM
    mins = [float('inf')] * FEATURE_DIM
    maxs = [float('-inf')] * FEATURE_DIM

    for step in norm_vec_30x137:
        for d in range(FEATURE_DIM):
            val = step[d]
            means[d] += val
            if val < mins[d]:
                mins[d] = val
            if val > maxs[d]:
                maxs[d] = val

    n = len(norm_vec_30x137)
    means = [m / n for m in means]
    ranges = [maxs[d] - mins[d] for d in range(FEATURE_DIM)]
    return means + ranges


class SimpleTemporalClassifier:
    """
    Lightweight, dependency-free neural classifier using standard Python / NumPy math.
    Architecture:
    Input [274 features] -> Dense(64, ReLU) -> Dense(11, Softmax)
    """
    def __init__(self, input_dim: int = 274, hidden_dim: int = 64, num_classes: int = 11, seed: int = 42):
        random.seed(seed)
        self.input_dim = input_dim
        self.hidden_dim = hidden_dim
        self.num_classes = num_classes

        # Xavier/He uniform weight initialization
        scale1 = math.sqrt(2.0 / input_dim)
        self.W1 = [[(random.random() * 2 - 1) * scale1 for _ in range(hidden_dim)] for _ in range(input_dim)]
        self.b1 = [0.0] * hidden_dim

        scale2 = math.sqrt(2.0 / hidden_dim)
        self.W2 = [[(random.random() * 2 - 1) * scale2 for _ in range(num_classes)] for _ in range(hidden_dim)]
        self.b2 = [0.0] * num_classes

    def forward(self, x: List[float]) -> List[float]:
        # Hidden layer with ReLU
        h = [0.0] * self.hidden_dim
        for j in range(self.hidden_dim):
            s = self.b1[j]
            for i in range(self.input_dim):
                s += x[i] * self.W1[i][j]
            h[j] = max(0.0, s)

        # Output layer with Softmax
        logits = [0.0] * self.num_classes
        for k in range(self.num_classes):
            s = self.b2[k]
            for j in range(self.hidden_dim):
                s += h[j] * self.W2[j][k]
            logits[k] = s

        max_logit = max(logits)
        exp_logits = [math.exp(min(50.0, l - max_logit)) for l in logits]
        sum_exp = sum(exp_logits)
        probs = [e / sum_exp for e in exp_logits]
        return probs

    def predict(self, x: List[float]) -> int:
        probs = self.forward(x)
        return probs.index(max(probs))

    def train_epoch(self, X: List[List[float]], y: List[int], lr: float = 0.01) -> float:
        total_loss = 0.0
        n_samples = len(X)
        if n_samples == 0:
            return 0.0

        for x, target in zip(X, y):
            # Forward pass
            h = [0.0] * self.hidden_dim
            for j in range(self.hidden_dim):
                s = self.b1[j]
                for i in range(self.input_dim):
                    s += x[i] * self.W1[i][j]
                h[j] = max(0.0, s)

            logits = [0.0] * self.num_classes
            for k in range(self.num_classes):
                s = self.b2[k]
                for j in range(self.hidden_dim):
                    s += h[j] * self.W2[j][k]
                logits[k] = s

            max_l = max(logits)
            exp_l = [math.exp(min(50.0, l - max_l)) for l in logits]
            sum_exp = sum(exp_l)
            probs = [e / sum_exp for e in exp_l]

            # Cross-entropy loss
            loss = -math.log(max(1e-12, probs[target]))
            total_loss += loss

            # Backward pass (gradient computation)
            d_logits = [probs[k] - (1.0 if k == target else 0.0) for k in range(self.num_classes)]

            dh = [0.0] * self.hidden_dim
            for j in range(self.hidden_dim):
                for k in range(self.num_classes):
                    dh[j] += d_logits[k] * self.W2[j][k]
                if h[j] <= 0:
                    dh[j] = 0.0

            # Update W2 and b2
            for j in range(self.hidden_dim):
                for k in range(self.num_classes):
                    self.W2[j][k] -= lr * d_logits[k] * h[j]
            for k in range(self.num_classes):
                self.b2[k] -= lr * d_logits[k]

            # Update W1 and b1
            for i in range(self.input_dim):
                for j in range(self.hidden_dim):
                    self.W1[i][j] -= lr * dh[j] * x[i]
            for j in range(self.hidden_dim):
                self.b1[j] -= lr * dh[j]

        return total_loss / n_samples


def build_and_save_model_card(
    output_path: str,
    train_stats: Dict[str, Any],
    eval_stats: Dict[str, Any],
    class_names: List[str]
) -> None:
    """Generates the official model_card.json documenting held-out evaluation and dataset attribution."""
    model_card = {
        "model_details": {
            "name": "SignBridge AI ISL Temporal Gesture Classifier",
            "version": "1.0.0",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "framework": "Lightweight Temporal Dense Network (NumPy / Standard Library)",
            "input_specification": {
                "timesteps": TIMESTEPS,
                "spatial_features_per_frame": FEATURE_DIM,
                "extracted_temporal_representation_dim": 274
            },
            "output_specification": {
                "classes_count": len(class_names),
                "classes": class_names
            }
        },
        "training_data": {
            "total_training_samples": train_stats["total_samples"],
            "include_dataset_samples": train_stats.get("include_samples", 0),
            "webcam_training_samples": train_stats.get("webcam_train_samples", 0),
            "per_class_counts": train_stats.get("per_class", {})
        },
        "evaluation_data_and_held_out_policy": {
            "held_out_policy": "STRICT_WEBCAM_ONLY: source != 'INCLUDE'",
            "held_out_webcam_samples": eval_stats.get("total_samples", 0),
            "held_out_webcam_accuracy": eval_stats.get("accuracy", 0.0),
            "held_out_signers": eval_stats.get("signers", []),
            "per_class_accuracy": eval_stats.get("per_class_acc", {})
        },
        "dataset_attribution_and_licensing": {
            "dataset_name": "INCLUDE: A Large Scale Dataset for Indian Sign Language Recognition",
            "authors": "Advaith Sridhar, Rohith Agaram, et al. (AI4Bharat, IIT Madras)",
            "publication": "ACM Multimedia (ACM MM 2020)",
            "dataset_license": "Creative Commons Attribution 4.0 International (CC BY 4.0)",
            "attribution_statement": "SignBridge AI utilizes video samples from the INCLUDE dataset developed by AI4Bharat under the CC BY 4.0 license.",
            "leakage_prevention_note": "To ensure reliable real-world performance for Deaf users in diverse home and classroom environments, benchmark metrics are strictly computed on independent client-side webcam recordings rather than studio-collected training footage."
        }
    }

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(model_card, f, indent=2)


def main():
    parser = argparse.ArgumentParser(description="SignBridge AI — ISL Classifier Training & Audit")
    parser.add_argument("--dataset", type=str, default="data/dataset.json", help="Path to primary dataset JSON file")
    parser.add_argument("--include-dataset", type=str, default=None, help="Optional path to INCLUDE landmark dataset JSON")
    parser.add_argument("--audit-only", action="store_true", help="Only run Phase 1 dataset audit and exit")
    parser.add_argument("--model-card", type=str, default="model_card.json", help="Path to output model_card.json")
    parser.add_argument("--epochs", type=int, default=25, help="Number of training epochs")
    parser.add_argument("--seed", type=int, default=42, help="Random seed for reproducibility")
    args = parser.parse_args()

    print("=" * 70)
    print("SignBridge AI — Milestone 03C Dataset Audit & Training Pipeline")
    print("=" * 70)
    print(f"Dataset path: {args.dataset}")
    if args.include_dataset:
        print(f"INCLUDE dataset path: {args.include_dataset}")
    print(f"Target vocabulary: {len(EXPECTED_CLASSES)} classes")
    print(f"Input specification: [{TIMESTEPS} timesteps, {FEATURE_DIM} features]")
    print("-" * 70)

    # Phase 1: Audit primary dataset
    is_ready, stats, issues = audit_dataset_file(args.dataset)

    print("PHASE 1: DATASET AUDIT RESULTS:")
    print(f"Dataset Ready For Training: {'YES' if is_ready else 'NO (BLOCKED)'}")
    print(f"Total Sequences: {stats.get('total_sequences', 0)}")
    print(f"Valid Sequences: {stats.get('valid_sequences', 0)}")
    print(f"Rejected Sequences: {stats.get('rejected_sequences', 0)}")
    print(f"Signers: {stats.get('signers', {})}")
    print(f"Classes Found: {len(stats.get('classes', {}))} of {len(EXPECTED_CLASSES)}")
    
    if issues:
        print("\nBLOCKING ISSUES IDENTIFIED:")
        for idx, issue in enumerate(issues, 1):
            print(f"  {idx}. {issue}")

    if not is_ready:
        print("\n" + "=" * 70)
        print("PHASE 1 AUDIT DECISION: STOPPING BEFORE MODEL TRAINING.")
        print("Reason: In strict compliance with Milestone 03C instructions, training cannot")
        print("commence without a real, validated multi-signer dataset.")
        print("RECOMMENDED ACTION:")
        print("1. Open the application in the browser (http://localhost:5173).")
        print("2. Navigate to 'Sign to Text' -> 'Open Landmark Recorder'.")
        print("3. Record pilot sequences across 5 signers (P01 through P05) for all 10 signs + Idle.")
        print("4. Click 'Export Dataset JSON' and save to 'data/dataset.json'.")
        print("=" * 70)
        sys.exit(1)

    if args.audit_only:
        print("\nPhase 1 Passed. (--audit-only flag present, exiting).")
        sys.exit(0)

    print("\nPhase 1 Passed. Proceeding to Signer-Disjoint Partitioning and Model Training...")

    # Load primary dataset sequences
    with open(args.dataset, "r", encoding="utf-8") as f:
        primary_data = json.load(f)
    all_sequences = [s for s in primary_data.get("sequences", []) if s.get("qualityStatus") == "valid"]

    # Load optional INCLUDE dataset sequences if provided
    if args.include_dataset and os.path.exists(args.include_dataset):
        with open(args.include_dataset, "r", encoding="utf-8") as f:
            inc_data = json.load(f)
        for s in inc_data.get("sequences", []):
            if s.get("qualityStatus") == "valid":
                s["source"] = "INCLUDE"
                all_sequences.append(s)

    # Strict Data Partitioning:
    # 1. Training set gets: all INCLUDE sequences + webcam_train sequences
    # 2. Evaluation set gets: STRICTLY held-out webcam recordings (source != "INCLUDE")
    include_sequences = [s for s in all_sequences if s.get("source") == "INCLUDE"]
    webcam_sequences = [s for s in all_sequences if s.get("source") != "INCLUDE"]

    # Partition webcam sequences by signer (e.g. hold out 1 signer or 20% clips)
    webcam_signers = sorted(list(set(s.get("signerId", "unknown") for s in webcam_sequences)))
    
    if len(webcam_signers) >= 2:
        # Hold out the last signer strictly for evaluation
        eval_signer = webcam_signers[-1]
        eval_webcam_seqs = [s for s in webcam_sequences if s.get("signerId") == eval_signer]
        train_webcam_seqs = [s for s in webcam_sequences if s.get("signerId") != eval_signer]
    else:
        # If single signer, split deterministically 80% train / 20% eval
        random.seed(args.seed)
        shuffled = list(webcam_sequences)
        random.shuffle(shuffled)
        split_point = max(1, int(len(shuffled) * 0.8))
        train_webcam_seqs = shuffled[:split_point]
        eval_webcam_seqs = shuffled[split_point:]

    train_sequences = include_sequences + train_webcam_seqs
    eval_sequences = eval_webcam_seqs

    print(f"\nDataset Partitioning Summary:")
    print(f"  - Training sequences: {len(train_sequences)} (INCLUDE: {len(include_sequences)}, Webcam: {len(train_webcam_seqs)})")
    print(f"  - Evaluation sequences: {len(eval_sequences)} (Strictly Webcam Held-Out, source != 'INCLUDE')")

    # Map class IDs to indices
    class_to_idx = {c: i for i, c in enumerate(EXPECTED_CLASSES)}

    # Extract feature representations
    X_train = [extract_sequence_features(s["normalizedVector137"]) for s in train_sequences]
    y_train = [class_to_idx[s["signId"]] for s in train_sequences]

    X_eval = [extract_sequence_features(s["normalizedVector137"]) for s in eval_sequences]
    y_eval = [class_to_idx[s["signId"]] for s in eval_sequences]

    # Initialize and train classifier
    classifier = SimpleTemporalClassifier(input_dim=274, hidden_dim=64, num_classes=len(EXPECTED_CLASSES), seed=args.seed)

    print(f"\nTraining Temporal Classifier for {args.epochs} epochs...")
    for epoch in range(1, args.epochs + 1):
        loss = classifier.train_epoch(X_train, y_train, lr=0.02)
        if epoch % 5 == 0 or epoch == args.epochs:
            train_preds = [classifier.predict(x) for x in X_train]
            train_acc = sum(1 for p, y in zip(train_preds, y_train) if p == y) / len(y_train) if y_train else 0.0
            print(f"  Epoch {epoch:2d}/{args.epochs}: Loss = {loss:.4f}, Train Accuracy = {train_acc * 100:.1f}%")

    # Evaluate STRICTLY on held-out webcam recordings
    eval_acc = 0.0
    per_class_eval_acc: Dict[str, float] = {}
    if eval_sequences:
        eval_preds = [classifier.predict(x) for x in X_eval]
        correct = sum(1 for p, y in zip(eval_preds, y_eval) if p == y)
        eval_acc = correct / len(y_eval)

        # Per class accuracy
        for c in EXPECTED_CLASSES:
            idx = class_to_idx[c]
            c_indices = [i for i, y in enumerate(y_eval) if y == idx]
            if c_indices:
                c_correct = sum(1 for i in c_indices if eval_preds[i] == idx)
                per_class_eval_acc[c] = round(c_correct / len(c_indices), 4)

        print("\n" + "=" * 70)
        print("HELD-OUT WEBCAM EVALUATION RESULTS (source != 'INCLUDE'):")
        print(f"  Held-Out Webcam Samples:  {len(eval_sequences)}")
        print(f"  Held-Out Webcam Accuracy: {eval_acc * 100:.2f}%")
        print(f"  Per-Class Accuracy:       {per_class_eval_acc}")
        print("=" * 70)

    # Save model_card.json
    train_stats = {
        "total_samples": len(train_sequences),
        "include_samples": len(include_sequences),
        "webcam_train_samples": len(train_webcam_seqs),
        "per_class": {c: sum(1 for s in train_sequences if s["signId"] == c) for c in EXPECTED_CLASSES}
    }
    eval_stats = {
        "total_samples": len(eval_sequences),
        "accuracy": round(eval_acc, 4),
        "signers": list(set(s.get("signerId", "unknown") for s in eval_sequences)),
        "per_class_acc": per_class_eval_acc
    }

    build_and_save_model_card(args.model_card, train_stats, eval_stats, EXPECTED_CLASSES)
    print(f"\nModel Card Saved To: {os.path.abspath(args.model_card)}")


if __name__ == "__main__":
    main()
