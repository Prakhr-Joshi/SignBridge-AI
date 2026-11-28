#!/usr/bin/env python3
"""
SignBridge AI — Dataset Status & Quality Readiness Checker
Script: scripts/dataset_status.py

Scans training/data/, public/data/, and data/ for exported session JSON files.
Aggregates sequences, audits quality status, breaks down counts per class and per signer,
and outputs a clear READY / NOT READY verdict for model training.
"""

import os
import sys
import json
import glob
import argparse
from typing import Dict, List, Set, Any, Tuple

EXPECTED_CLASSES = [
    "namaste", "good", "bad", "stop", "eat",
    "water", "help", "book", "time", "thank_you", "idle_noise"
]

CANONICAL_SIGN_IDS = [
    "namaste", "good", "bad", "stop", "eat",
    "water", "help", "book", "time", "thank_you"
]

RECOMMENDED_MIN_REPS_P01 = 15  # Recommended min reps for P01
RECOMMENDED_MIN_REPS_P02 = 10  # Recommended min reps for P02


def find_dataset_files(data_dirs: List[str]) -> List[str]:
    """Finds all recorded session JSON dataset files across specified directories, ignoring metadata files."""
    files = []
    for d in data_dirs:
        if os.path.exists(d):
            if os.path.isfile(d) and d.endswith(".json"):
                files.append(d)
            elif os.path.isdir(d):
                files.extend(glob.glob(os.path.join(d, "*.json")))
                files.extend(glob.glob(os.path.join(d, "**", "*.json"), recursive=True))

    valid_session_files = []
    for f in set(os.path.abspath(f) for f in files):
        # Ignore include_metadata directory and files
        norm_path = f.replace("\\", "/")
        if "include_metadata" in norm_path:
            continue
        # Verify it is a valid session JSON file with 'sequences'
        try:
            with open(f, "r", encoding="utf-8") as fp:
                data = json.load(fp)
            if isinstance(data, dict) and "sequences" in data and isinstance(data["sequences"], list):
                valid_session_files.append(f)
        except Exception:
            continue

    return sorted(valid_session_files)


def parse_and_aggregate_datasets(json_files: List[str]) -> Dict[str, Any]:
    """Parses and aggregates recorded sequences across all JSON files."""
    aggregated = {
        "files_scanned": len(json_files),
        "files": json_files,
        "total_sequences": 0,
        "valid_sequences": 0,
        "rejected_sequences": 0,
        "class_counts": {c: 0 for c in EXPECTED_CLASSES},
        "signer_counts": {},
        "source_counts": {},
        "signer_class_counts": {},  # { signerId: { class: count } }
        "invalid_classes": set(),
        "duplicate_sequence_ids": set(),
        "seen_sequence_ids": set()
    }

    for fpath in json_files:
        try:
            with open(fpath, "r", encoding="utf-8") as f:
                data = json.load(f)
        except Exception:
            continue

        if not isinstance(data, dict):
            continue

        sequences = data.get("sequences", [])
        if not isinstance(sequences, list):
            continue

        for seq in sequences:
            if not isinstance(seq, dict):
                continue

            aggregated["total_sequences"] += 1
            seq_id = seq.get("sequenceId") or seq.get("sequence_id", f"anon_{aggregated['total_sequences']}")
            
            if seq_id in aggregated["seen_sequence_ids"]:
                aggregated["duplicate_sequence_ids"].add(seq_id)
            aggregated["seen_sequence_ids"].add(seq_id)

            status = seq.get("qualityStatus") or seq.get("quality_status", "rejected")
            if status != "valid":
                aggregated["rejected_sequences"] += 1
                continue

            aggregated["valid_sequences"] += 1

            sign_id = seq.get("signId") or seq.get("sign_id", "unknown")
            signer_id = seq.get("signerId") or seq.get("signer_id", "unknown_signer")
            source = seq.get("source", "webcam")

            if sign_id in aggregated["class_counts"]:
                aggregated["class_counts"][sign_id] += 1
            else:
                aggregated["invalid_classes"].add(sign_id)

            aggregated["signer_counts"][signer_id] = aggregated["signer_counts"].get(signer_id, 0) + 1
            aggregated["source_counts"][source] = aggregated["source_counts"].get(source, 0) + 1

            if signer_id not in aggregated["signer_class_counts"]:
                aggregated["signer_class_counts"][signer_id] = {c: 0 for c in EXPECTED_CLASSES}
            if sign_id in aggregated["signer_class_counts"][signer_id]:
                aggregated["signer_class_counts"][signer_id][sign_id] += 1

    return aggregated


def print_status_report(stats: Dict[str, Any]) -> bool:
    """Prints a formatted ASCII status table and returns True if READY, False if NOT READY."""
    print("=" * 78)
    print("SignBridge AI — Dataset Ingestion & Training Readiness Status")
    print("=" * 78)
    print(f"JSON Files Scanned: {stats['files_scanned']}")
    for f in stats['files']:
        rel = os.path.relpath(f) if os.path.isabs(f) else f
        print(f"  - {rel}")
    print(f"Total Sequences:    {stats['total_sequences']}")
    print(f"Valid Sequences:    {stats['valid_sequences']}")
    print(f"Rejected Sequences: {stats['rejected_sequences']}")
    print("-" * 78)

    # Signer Table
    print("\n[1] SAMPLES PER SIGNER:")
    print("Signer ID".ljust(20) + "Valid Sequences".rjust(18) + "Share".rjust(12))
    print("-" * 50)
    if not stats["signer_counts"]:
        print("  (No signers found)")
    else:
        for signer, count in sorted(stats["signer_counts"].items()):
            pct = (count / stats["valid_sequences"] * 100) if stats["valid_sequences"] > 0 else 0
            print(f"{signer.ljust(20)}{str(count).rjust(18)}{f'{pct:.1f}%'.rjust(12)}")

    # Class Breakdown Table
    print("\n[2] PER-CLASS SAMPLE COUNTS (10 ISL Signs + 1 Idle/Noise Class):")
    print("Sign ID".ljust(18) + "Total".rjust(8) + "P01 (Train)".rjust(14) + "P02 (Test)".rjust(14) + "Status".rjust(12))
    print("-" * 68)

    missing_classes = []
    under_represented = []

    p01_counts = stats["signer_class_counts"].get("P01", {})
    p02_counts = stats["signer_class_counts"].get("P02", {})

    for c in EXPECTED_CLASSES:
        tot = stats["class_counts"].get(c, 0)
        p01_c = p01_counts.get(c, 0)
        p02_c = p02_counts.get(c, 0)

        if tot == 0:
            c_status = "MISSING"
            missing_classes.append(c)
        elif tot < 5:
            c_status = "LOW"
            under_represented.append(c)
        else:
            c_status = "OK"

        print(f"{c.ljust(18)}{str(tot).rjust(8)}{str(p01_c).rjust(14)}{str(p02_c).rjust(14)}{c_status.rjust(12)}")

    print("-" * 68)

    # Readiness Assessment
    missing_signers = []
    if "P01" not in stats["signer_counts"]:
        missing_signers.append("P01 (Training Signer)")
    if "P02" not in stats["signer_counts"]:
        missing_signers.append("P02 (Held-Out Test Signer)")

    is_ready = True
    blockers = []

    if stats["valid_sequences"] == 0:
        is_ready = False
        blockers.append("0 valid sequences found across all scanned directories.")

    if missing_classes:
        is_ready = False
        blockers.append(f"Missing {len(missing_classes)} of {len(EXPECTED_CLASSES)} classes: {missing_classes}")

    if len(stats["signer_counts"]) < 2:
        is_ready = False
        blockers.append(f"Need at least 2 distinct signers (P01 and P02). Found: {list(stats['signer_counts'].keys()) or 'None'}")

    print("\n" + "=" * 78)
    if is_ready:
        print("VERDICT: READY FOR TRAINING")
        print("All 11 classes present with multi-signer coverage (P01 training + P02 held-out test).")
    else:
        print("VERDICT: NOT READY")
        print("Model training cannot commence until genuine recordings are provided.")
        print("\nBLOCKING PREREQUISITES:")
        for idx, b in enumerate(blockers, 1):
            print(f"  {idx}. {b}")
        print("\nHOW TO RESOLVE:")
        print("  1. Open SignBridge AI Studio in browser: http://localhost:5173/")
        print("  2. Open Landmark Recorder modal on 'Sign to Text' page.")
        print("  3. For Signer P01: Record ~30 repetitions per sign + ~60 idle_noise.")
        print("  4. For Signer P02: Record ~10-15 repetitions per sign + ~20 idle_noise.")
        print("  5. Place the exported JSON files into 'training/data/'.")
    print("=" * 78 + "\n")

    return is_ready


def main():
    parser = argparse.ArgumentParser(description="SignBridge AI — Dataset Status & Quality Checker")
    parser.add_argument(
        "--data-dirs", 
        nargs="+", 
        default=["training/data", "public/data"],
        help="Directories to scan for session JSON files"
    )
    args = parser.parse_args()

    files = find_dataset_files(args.data_dirs)
    stats = parse_and_aggregate_datasets(files)
    is_ready = print_status_report(stats)
    sys.exit(0 if is_ready else 1)


if __name__ == "__main__":
    main()
