"""
SignBridge AI — Milestone 03C Training & Evaluation Pipeline
Architecture: Temporal 1D-Convolutional Neural Network
Input: [Batch, 30 frames, 137 features]
Output: 11 Classes (10 ISL Signs + 1 Idle/Noise Class)
"""

import sys
import os
import json
import argparse
import math
from typing import Dict, List, Tuple, Any

# Target Vocabulary Configuration
EXPECTED_CLASSES = [
    "namaste", "good", "bad", "stop", "eat",
    "water", "help", "book", "time", "thank_you", "idle_noise"
]
FEATURE_DIM = 137
TIMESTEPS = 30
SCHEMA_VERSION = "1.0.0"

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
    if schema_ver != SCHEMA_VERSION:
        issues.append(f"Schema version mismatch: '{schema_ver}' != '{SCHEMA_VERSION}'.")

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
        "missing_classes": missing_classes
    }

    is_ready = len(issues) == 0
    return is_ready, stats, issues


def main():
    parser = argparse.ArgumentParser(description="SignBridge AI — ISL Classifier Training & Audit")
    parser.add_argument("--dataset", type=str, default="data/dataset.json", help="Path to exported dataset JSON file")
    parser.add_argument("--audit-only", action="store_true", help="Only run Phase 1 dataset audit and exit")
    parser.add_argument("--seed", type=int, default=42, help="Random seed for reproducibility")
    args = parser.parse_args()

    print("=" * 70)
    print("SignBridge AI — Milestone 03C Dataset Audit & Training Pipeline")
    print("=" * 70)
    print(f"Dataset path: {args.dataset}")
    print(f"Target vocabulary: {len(EXPECTED_CLASSES)} classes")
    print(f"Input specification: [{TIMESTEPS} timesteps, {FEATURE_DIM} features]")
    print("-" * 70)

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

    print("\nPhase 1 Passed. Proceeding to Signer-Disjoint Partitioning and Model Training...")

if __name__ == "__main__":
    main()
