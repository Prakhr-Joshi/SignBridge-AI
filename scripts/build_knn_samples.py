#!/usr/bin/env python3
"""
SignBridge AI — Build Compact k-NN Reference Dataset
Script: scripts/build_knn_samples.py

Reads all valid recorded session JSON files from training/data/,
re-validates every sequence against quality gates,
and produces a lightweight, compact public/data/knn_samples.json
containing only (30, 137) feature vectors (floats rounded to 4 decimals)
and essential metadata (signId, signLabel, signerId, sessionId, source).

Strictly refuses to run and exits with code 1 if 0 valid sessions/samples exist.
"""

import os
import sys
import json
import glob
import math
import argparse
from datetime import datetime, timezone
from typing import Dict, List, Set, Any, Tuple

CANONICAL_SIGNS: Dict[str, str] = {
    "namaste": "Namaste",
    "good": "Good",
    "bad": "Bad",
    "stop": "Stop",
    "eat": "Eat",
    "water": "Water",
    "help": "Help",
    "book": "Book",
    "time": "Time",
    "thank_you": "Thank You",
    "idle_noise": "Idle / Background Noise"
}

QUALITY_GATES = {
    "MIN_DURATION_MS": 700,
    "MAX_DURATION_MS": 2000,
    "MAX_FRAME_GAP_MS": 150,
    "MIN_AVERAGE_FPS": 20.0,
    "MAX_MISSING_HAND_RATIO": 0.20,
    "TARGET_TIMESTEPS": 30,
    "FEATURE_DIM": 137
}


def is_test_fixture(signer_id: str, seq_id: str, dataset_id: str = "") -> bool:
    """Detects whether a sequence belongs to an automated test fixture."""
    markers = ["test_fixture", "test_p99", "fixture", "temp_test", "mock"]
    combined = f"{signer_id}_{seq_id}_{dataset_id}".lower()
    return any(m in combined for m in markers)


def validate_sequence(seq: Dict[str, Any], dataset_id: str = "") -> Tuple[bool, str]:
    """Validates a single sequence against all SignBridge quality gates."""
    seq_id = seq.get("sequenceId") or seq.get("sequence_id", "")
    signer_id = seq.get("signerId") or seq.get("signer_id", "")

    if not signer_id or not signer_id.strip():
        return False, f"Missing required signerId (seq: {seq_id})"

    if is_test_fixture(signer_id, seq_id, dataset_id):
        return False, f"Rejected test fixture sequence '{seq_id}' by signer '{signer_id}'"

    status = seq.get("qualityStatus") or seq.get("quality_status", "")
    if status != "valid":
        return False, f"qualityStatus is '{status}', expected 'valid' (seq: {seq_id})"

    sign_id = seq.get("signId") or seq.get("sign_id", "")
    if sign_id not in CANONICAL_SIGNS:
        return False, f"Unrecognized or non-canonical signId '{sign_id}' (seq: {seq_id})"

    # Validate normalizedVector137 shape
    norm = seq.get("normalizedVector137")
    if not isinstance(norm, list):
        return False, f"normalizedVector137 is not a list (seq: {seq_id})"

    if len(norm) != QUALITY_GATES["TARGET_TIMESTEPS"]:
        return False, f"Expected {QUALITY_GATES['TARGET_TIMESTEPS']} timesteps, got {len(norm)} (seq: {seq_id})"

    for t_idx, step in enumerate(norm):
        if not isinstance(step, list) or len(step) != QUALITY_GATES["FEATURE_DIM"]:
            return False, f"Step {t_idx} has {len(step) if isinstance(step, list) else 'invalid'} dims, expected {QUALITY_GATES['FEATURE_DIM']} (seq: {seq_id})"
        for val in step:
            if not isinstance(val, (int, float)) or math.isnan(val) or math.isinf(val):
                return False, f"Non-finite float value found in vector at step {t_idx} (seq: {seq_id})"

    # Check timing metadata if provided
    meta = seq.get("metadata") or {}
    fps = meta.get("averageFps")
    if fps is not None and fps < QUALITY_GATES["MIN_AVERAGE_FPS"]:
        return False, f"Average FPS {fps} below required {QUALITY_GATES['MIN_AVERAGE_FPS']} (seq: {seq_id})"

    gap = meta.get("maxFrameGapMs")
    if gap is not None and gap > QUALITY_GATES["MAX_FRAME_GAP_MS"]:
        return False, f"Max frame gap {gap}ms exceeds allowed {QUALITY_GATES['MAX_FRAME_GAP_MS']}ms (seq: {seq_id})"

    duration = meta.get("elapsedDurationMs")
    if duration is not None:
        if duration < QUALITY_GATES["MIN_DURATION_MS"] or duration > QUALITY_GATES["MAX_DURATION_MS"]:
            return False, f"Duration {duration}ms outside allowed window [{QUALITY_GATES['MIN_DURATION_MS']}, {QUALITY_GATES['MAX_DURATION_MS']}]ms (seq: {seq_id})"

    missing_hand = meta.get("missingHandRatio")
    if missing_hand is not None and missing_hand > QUALITY_GATES["MAX_MISSING_HAND_RATIO"]:
        return False, f"Missing hand ratio {missing_hand} exceeds allowed {QUALITY_GATES['MAX_MISSING_HAND_RATIO']} (seq: {seq_id})"

    return True, "OK"


def round_vector(norm: List[List[float]], decimals: int = 4) -> List[List[float]]:
    """Rounds every float in a (30, 137) vector to specified decimal places."""
    return [[round(float(v), decimals) for v in step] for step in norm]


def build_compact_dataset(input_dirs: List[str], output_file: str, dry_run: bool = False) -> int:
    """Finds, validates, compacts, and exports k-NN samples."""
    json_files: List[str] = []
    for d in input_dirs:
        if os.path.exists(d):
            if os.path.isfile(d) and d.endswith(".json"):
                json_files.append(d)
            elif os.path.isdir(d):
                json_files.extend(glob.glob(os.path.join(d, "*.json")))
                json_files.extend(glob.glob(os.path.join(d, "**", "*.json"), recursive=True))

    # Filter out include_metadata
    json_files = [
        os.path.abspath(f) for f in set(json_files)
        if "include_metadata" not in f.replace("\\", "/")
    ]

    print(f"Scanning for session files across {input_dirs}...")
    print(f"Found {len(json_files)} candidate JSON files.")

    seen_sequence_ids: Set[str] = set()
    valid_samples: List[Dict[str, Any]] = []
    rejection_reasons: List[str] = []
    signers_found: Set[str] = set()
    class_counts: Dict[str, int] = {c: 0 for c in CANONICAL_SIGNS}

    for fpath in sorted(json_files):
        try:
            with open(fpath, "r", encoding="utf-8") as fp:
                data = json.load(fp)
        except Exception as e:
            rejection_reasons.append(f"Failed to parse JSON '{fpath}': {e}")
            continue

        if not isinstance(data, dict):
            continue

        dataset_id = str(data.get("datasetId", ""))
        sequences = data.get("sequences", [])
        if not isinstance(sequences, list):
            continue

        for seq in sequences:
            if not isinstance(seq, dict):
                continue

            seq_id = seq.get("sequenceId") or seq.get("sequence_id", "")
            if seq_id and seq_id in seen_sequence_ids:
                rejection_reasons.append(f"Duplicate sequenceId '{seq_id}' in {fpath}")
                continue
            if seq_id:
                seen_sequence_ids.add(seq_id)

            is_valid, reason = validate_sequence(seq, dataset_id)
            if not is_valid:
                rejection_reasons.append(reason)
                continue

            sign_id = seq.get("signId") or seq.get("sign_id", "")
            signer_id = seq.get("signerId") or seq.get("signer_id", "")
            session_id = seq.get("sessionId") or (
                "_".join(seq_id.split("_")[:-1]) if "_" in seq_id else "session_unknown"
            )
            source = seq.get("source", "webcam")
            rounded_norm = round_vector(seq["normalizedVector137"], decimals=4)

            compact_sample = {
                "signId": sign_id,
                "signLabel": CANONICAL_SIGNS[sign_id],
                "signerId": signer_id,
                "sessionId": session_id,
                "source": source,
                "vector": rounded_norm
            }

            valid_samples.append(compact_sample)
            signers_found.add(signer_id)
            class_counts[sign_id] = class_counts.get(sign_id, 0) + 1

    print(f"Total Valid Sequences Processed: {len(valid_samples)}")
    if rejection_reasons:
        print(f"Total Rejections / Exclusions:   {len(rejection_reasons)}")
        for r in rejection_reasons[:5]:
            print(f"  - {r}")
        if len(rejection_reasons) > 5:
            print(f"  ... and {len(rejection_reasons) - 5} more.")

    # Refuse to run if 0 valid sessions/samples exist
    if len(valid_samples) == 0:
        print("\n" + "!" * 70)
        print("ERROR: REFUSING TO BUILD KNN SAMPLES.")
        print("Found 0 valid session sequences across scanned directories.")
        print("Cannot build public/data/knn_samples.json without genuine recorded data.")
        print("!" * 70 + "\n")
        return 1

    compact_dataset = {
        "schemaVersion": "1.0.0",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "totalSamples": len(valid_samples),
        "signerCount": len(signers_found),
        "signers": sorted(list(signers_found)),
        "classCounts": class_counts,
        "samples": valid_samples
    }

    if dry_run:
        print("\nDRY RUN completed. Output file not written.")
        return 0

    out_dir = os.path.dirname(os.path.abspath(output_file))
    os.makedirs(out_dir, exist_ok=True)

    with open(output_file, "w", encoding="utf-8") as fp:
        json.dump(compact_dataset, fp, separators=(',', ':'))

    file_size_kb = os.path.getsize(output_file) / 1024
    print(f"\nSuccessfully generated '{output_file}' ({file_size_kb:.1f} KB).")
    print(f"Included {len(valid_samples)} samples across {len(signers_found)} signers and {len([c for c, count in class_counts.items() if count > 0])} classes.")
    return 0


def main():
    parser = argparse.ArgumentParser(description="SignBridge AI — Build Compact k-NN Reference Dataset")
    parser.add_argument(
        "--input-dirs",
        nargs="+",
        default=["training/data"],
        help="Directories containing recorded session JSON files (default: training/data)"
    )
    parser.add_argument(
        "--output-file",
        type=str,
        default="public/data/knn_samples.json",
        help="Destination path for compact knn_samples.json (default: public/data/knn_samples.json)"
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Perform validation without writing the output file"
    )
    args = parser.parse_args()

    exit_code = build_compact_dataset(args.input_dirs, args.output_file, dry_run=args.dry_run)
    sys.exit(exit_code)


if __name__ == "__main__":
    main()
