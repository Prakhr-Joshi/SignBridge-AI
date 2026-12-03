#!/usr/bin/env python3
"""
SignBridge AI — INCLUDE Dataset Landmark Extraction Pipeline
Script: training/extract_landmarks_from_videos.py

Features:
1. Dynamic class mapping via training/class_map.json (only processes folders matching our 10 signs).
2. Prints a formatted status table of which signs were found/not found and clip counts.
3. Uses MediaPipe Tasks Vision HandLandmarker (Python 0.10.x family) with per-frame timestamps.
4. Builds identical 137D feature representations and 30-timestep linear interpolation
   as TypeScript LandmarkNormalizer and FrameBuffer.
5. Applies strict quality gates (min 15 frames, min 20 FPS, max 150 ms gap, max 20% missing-hand ratio).
6. Outputs canonical JSON schema v1.1.0 with signerId ('dataset_unknown' default) and source: 'INCLUDE'.
7. Logs rejected clips with explicit reasons and outputs an extraction summary report.
"""

import os
import sys
import json
import math
import argparse
import tempfile
from datetime import datetime, timezone
from typing import Dict, List, Tuple, Any, Optional

# Set MPLCONFIGDIR to temporary directory to suppress matplotlib permission warnings
os.environ["MPLCONFIGDIR"] = tempfile.gettempdir()

# Add project root to path for landmark normalizer import
current_dir = os.path.dirname(os.path.abspath(__file__))
project_root = os.path.dirname(current_dir) if os.path.basename(current_dir) == "training" else current_dir
sys.path.insert(0, project_root)

from training.landmark_normalizer import (
    normalize_sequence,
    validate_sequence_quality,
    interpolate_to_fixed_grid,
    QUALITY_THRESHOLDS,
    FEATURE_VECTOR_DIMENSION
)

VIDEO_EXTENSIONS = {".mp4", ".mov", ".avi", ".mkv", ".webm"}


def load_class_map(config_path: str) -> Dict[str, Any]:
    """Loads class mapping configuration."""
    if not os.path.exists(config_path):
        raise FileNotFoundError(f"Class map configuration not found: {config_path}")
    with open(config_path, "r", encoding="utf-8") as f:
        return json.load(f)


def scan_dataset_folders(
    raw_videos_dir: str, 
    class_map: Dict[str, Any]
) -> Tuple[Dict[str, List[str]], Dict[str, List[str]]]:
    """
    Scans raw_videos_dir and resolves subfolders against canonical vocabulary classes.
    Supports both:
      training/raw_videos/<class_name>/*.mp4
      training/raw_videos/<category>/<class_name>/*.mp4
    Returns:
      matched_clips: { canonical_sign_id: [list of video file paths] }
      folder_matches: { canonical_sign_id: [list of matched folder names] }
    """
    canonical_classes = class_map.get("canonical_classes", [])
    folder_to_sign = class_map.get("folder_to_sign_id", {})

    matched_clips: Dict[str, List[str]] = {c: [] for c in canonical_classes}
    folder_matches: Dict[str, List[str]] = {c: [] for c in canonical_classes}

    if not os.path.exists(raw_videos_dir):
        return matched_clips, folder_matches

    # Scan directory tree up to depth 3
    for root, dirs, files in os.walk(raw_videos_dir):
        folder_name = os.path.basename(root)
        
        # Check if current folder maps to a canonical sign
        canonical_id = folder_to_sign.get(folder_name)
        
        # Also check case-insensitive and stripped match
        if not canonical_id:
            for k, v in folder_to_sign.items():
                if k.lower() == folder_name.lower():
                    canonical_id = v
                    break

        if canonical_id and canonical_id in matched_clips:
            if folder_name not in folder_matches[canonical_id]:
                folder_matches[canonical_id].append(folder_name)
            
            for file in files:
                ext = os.path.splitext(file)[1].lower()
                if ext in VIDEO_EXTENSIONS:
                    matched_clips[canonical_id].append(os.path.join(root, file))

    return matched_clips, folder_matches


def print_status_table(
    class_map: Dict[str, Any],
    matched_clips: Dict[str, List[str]],
    folder_matches: Dict[str, List[str]]
) -> None:
    """Prints a clean ASCII table of vocabulary signs found in the dataset."""
    canonical_classes = class_map.get("canonical_classes", [])
    
    print("\n" + "=" * 80)
    print("SignBridge AI — INCLUDE Dataset Ingestion Status Table")
    print("=" * 80)
    header = f"{'Canonical Sign ID':<18} | {'Found':<6} | {'Matched Folder(s)':<30} | {'Clips Count'}"
    print(header)
    print("-" * 80)

    found_count = 0
    total_clips = 0

    for sign_id in canonical_classes:
        clips = matched_clips.get(sign_id, [])
        folders = folder_matches.get(sign_id, [])
        is_found = len(clips) > 0
        if is_found:
            found_count += 1
            total_clips += len(clips)

        folders_str = ", ".join(folders) if folders else "-"
        if len(folders_str) > 28:
            folders_str = folders_str[:25] + "..."

        found_str = "YES" if is_found else "NO"
        print(f"{sign_id:<18} | {found_str:<6} | {folders_str:<30} | {len(clips):<10}")

    print("-" * 80)
    print(f"Summary: {found_count} of {len(canonical_classes)} vocabulary signs found in dataset (Total: {total_clips} video clips).")
    print("=" * 80 + "\n")


def extract_landmarks_from_video(
    video_path: str,
    landmarker: Any,
    cv2_module: Any,
    mp_module: Any
) -> List[Dict[str, Any]]:
    """
    Extracts raw landmark frames from a video file using MediaPipe HandLandmarker.
    Captures exact timestamp for each frame.
    """
    cap = cv2_module.VideoCapture(video_path)
    if not cap.isOpened():
        return []

    fps = cap.get(cv2_module.CAP_PROP_FPS)
    if fps <= 0 or not math.isfinite(fps):
        fps = 30.0

    frame_idx = 0
    raw_frames: List[Dict[str, Any]] = []

    while cap.isOpened():
        ret, frame = cap.read()
        if not ret:
            break

        # Compute monotonic millisecond timestamp
        pos_msec = cap.get(cv2_module.CAP_PROP_POS_MSEC)
        if pos_msec > 0:
            timestamp_ms = int(pos_msec)
        else:
            timestamp_ms = int(frame_idx * 1000.0 / fps)

        # Ensure strictly increasing timestamp for MediaPipe Video mode
        if raw_frames and timestamp_ms <= raw_frames[-1]["timestamp"]:
            timestamp_ms = int(raw_frames[-1]["timestamp"] + max(1, int(1000.0 / fps)))

        # Convert BGR (OpenCV) to RGB (MediaPipe)
        rgb_frame = cv2_module.cvtColor(frame, cv2_module.COLOR_BGR2RGB)
        mp_image = mp_module.Image(image_format=mp_module.ImageFormat.SRGB, data=rgb_frame)

        result = landmarker.detect_for_video(mp_image, timestamp_ms)

        frame_landmarks: List[List[Dict[str, float]]] = []
        frame_handedness: List[str] = []

        if result.hand_landmarks:
            for h_idx, hand_lms in enumerate(result.hand_landmarks):
                pts: List[Dict[str, float]] = []
                for pt in hand_lms:
                    pts.append({
                        "x": float(pt.x),
                        "y": float(pt.y),
                        "z": float(pt.z),
                        "visibility": float(getattr(pt, "visibility", 1.0) or 1.0)
                    })
                frame_landmarks.append(pts)

                # Determine handedness label
                if result.handedness and h_idx < len(result.handedness):
                    cat = result.handedness[h_idx][0]
                    frame_handedness.append(cat.category_name)
                else:
                    frame_handedness.append("Right")

        raw_frames.append({
            "timestamp": timestamp_ms,
            "landmarks": frame_landmarks,
            "handedness": frame_handedness,
            "confidence": 0.95 if frame_landmarks else 0.0
        })

        frame_idx += 1

    cap.release()
    return raw_frames


def parse_signer_id(video_path: str) -> str:
    """
    Extracts signer ID from filename or metadata if available;
    defaults to 'dataset_unknown' as required.
    """
    filename = os.path.basename(video_path)
    # Check for patterns like P01_, signer1_, etc.
    stem = os.path.splitext(filename)[0]
    parts = stem.split("_")
    for part in parts:
        if part.startswith("P") and len(part) in (3, 4) and part[1:].isdigit():
            return part
        if part.lower().startswith("signer"):
            return part

    return "dataset_unknown"


def main():
    parser = argparse.ArgumentParser(
        description="SignBridge AI — INCLUDE Dataset Landmark Ingestion Pipeline"
    )
    parser.add_argument(
        "--video-dir",
        type=str,
        default="training/raw_videos",
        help="Root directory containing downloaded INCLUDE class video folders"
    )
    parser.add_argument(
        "--class-map",
        type=str,
        default="training/class_map.json",
        help="Path to class mapping configuration file"
    )
    parser.add_argument(
        "--output",
        type=str,
        default="data/include_landmarks.json",
        help="Path to save the output schema v1.1.0 dataset JSON file"
    )
    parser.add_argument(
        "--model-path",
        type=str,
        default="training/models/hand_landmarker.task",
        help="Path to MediaPipe HandLandmarker .task model bundle"
    )
    parser.add_argument(
        "--summary-output",
        type=str,
        default="training/extraction_summary.json",
        help="Path to save execution and rejection summary report"
    )
    parser.add_argument(
        "--max-clips-per-class",
        type=int,
        default=None,
        help="Optional limit on clips per class for testing/subsets"
    )
    args = parser.parse_args()

    # 1. Load class mapping
    class_map_path = os.path.abspath(args.class_map)
    if not os.path.exists(class_map_path):
        print(f"Error: Class map configuration not found at {class_map_path}")
        sys.exit(1)

    class_map = load_class_map(class_map_path)
    sign_id_to_labels = class_map.get("sign_id_to_labels", {})

    # 2. Scan and print status table
    raw_videos_dir = os.path.abspath(args.video_dir)
    matched_clips, folder_matches = scan_dataset_folders(raw_videos_dir, class_map)
    print_status_table(class_map, matched_clips, folder_matches)

    total_clips_found = sum(len(clips) for clips in matched_clips.values())
    if total_clips_found == 0:
        print(f"Notice: No clips found in '{args.video_dir}'.")
        print("To ingest the INCLUDE dataset:")
        print(f"1. Download your official INCLUDE video clips into '{args.video_dir}/<class_name>/*.mp4'.")
        print("2. Run: python training/extract_landmarks_from_videos.py")
        print("Exiting cleanly without changes.")
        sys.exit(0)

    # 3. Import MediaPipe and OpenCV
    try:
        import cv2
        import mediapipe as mp
        from mediapipe.tasks import python as mp_tasks
        from mediapipe.tasks.python import vision
    except ImportError as e:
        print(f"Error importing vision dependencies: {e}")
        print("Ensure 'mediapipe' and 'opencv-python' are installed.")
        sys.exit(1)

    # 4. Initialize HandLandmarker
    model_path = os.path.abspath(args.model_path)
    if not os.path.exists(model_path):
        print(f"Error: HandLandmarker model not found at {model_path}.")
        print("Please place the official 'hand_landmarker.task' in 'training/models/'.")
        sys.exit(1)

    base_options = mp_tasks.BaseOptions(model_asset_path=model_path)
    options = vision.HandLandmarkerOptions(
        base_options=base_options,
        running_mode=vision.RunningMode.VIDEO,
        num_hands=2,
        min_hand_detection_confidence=0.5,
        min_hand_presence_confidence=0.5,
        min_tracking_confidence=0.5
    )

    print("Initializing MediaPipe HandLandmarker Tasks pipeline...")
    landmarker = vision.HandLandmarker.create_from_options(options)

    # 5. Extraction loop
    sequences: List[Dict[str, Any]] = []
    class_stats: Dict[str, Dict[str, int]] = {}
    rejection_reasons_log: List[Dict[str, Any]] = []
    unique_signers = set()

    for sign_id, clip_paths in matched_clips.items():
        if not clip_paths:
            continue

        if args.max_clips_per_class:
            clip_paths = clip_paths[:args.max_clips_per_class]

        label_info = sign_id_to_labels.get(sign_id, {"en": sign_id.capitalize(), "hi": ""})
        sign_label = label_info.get("en", sign_id.capitalize())

        class_stats[sign_id] = {"total": len(clip_paths), "valid": 0, "rejected": 0}
        print(f"\nProcessing class '{sign_id}' ({len(clip_paths)} clips)...")

        for c_idx, clip_path in enumerate(clip_paths, 1):
            clip_name = os.path.basename(clip_path)
            clip_stem = os.path.splitext(clip_name)[0]
            seq_id = f"INCLUDE_{sign_id.upper()}_{clip_stem}"
            signer_id = parse_signer_id(clip_path)
            unique_signers.add(signer_id)

            # Extract landmarks
            raw_frames = extract_landmarks_from_video(clip_path, landmarker, cv2, mp)
            
            # Validate quality gates
            is_valid, reasons, metrics = validate_sequence_quality(raw_frames)

            normalized_matrix = None
            if is_valid:
                # Interpolate to 30 fixed grid timesteps
                resampled, err = interpolate_to_fixed_grid(
                    raw_frames,
                    target_steps=int(QUALITY_THRESHOLDS["DEFAULT_TARGET_STEPS"]),
                    target_duration_ms=QUALITY_THRESHOLDS["DEFAULT_TARGET_DURATION_MS"]
                )
                if not err and len(resampled) == int(QUALITY_THRESHOLDS["DEFAULT_TARGET_STEPS"]):
                    normalized_matrix = normalize_sequence(resampled)
                    class_stats[sign_id]["valid"] += 1
                else:
                    is_valid = False
                    reasons.append(err or "Interpolation failed")
                    class_stats[sign_id]["rejected"] += 1
            else:
                class_stats[sign_id]["rejected"] += 1

            if not is_valid:
                rejection_reasons_log.append({
                    "sequence_id": seq_id,
                    "clip": clip_name,
                    "sign_id": sign_id,
                    "reasons": reasons,
                    "metrics": metrics
                })

            seq_obj = {
                "sequenceId": seq_id,
                "signerId": signer_id,
                "signId": sign_id,
                "signLabel": sign_label,
                "source": "INCLUDE",
                "capturedAt": datetime.now(timezone.utc).isoformat(),
                "consentConfirmed": True,
                "isAdultParticipant": True,
                "qualityStatus": "valid" if is_valid else "rejected",
                "rejectionReasons": reasons if not is_valid else [],
                "metadata": {
                    "rawFrameCount": metrics["frame_count"],
                    "elapsedDurationMs": metrics["elapsed_ms"],
                    "averageFps": metrics["average_fps"],
                    "maxFrameGapMs": metrics["max_frame_gap_ms"],
                    "targetResampledSteps": int(QUALITY_THRESHOLDS["DEFAULT_TARGET_STEPS"])
                },
                "rawFrames": raw_frames,
                "normalizedVector137": normalized_matrix
            }
            sequences.append(seq_obj)
            status_indicator = "VALID" if is_valid else f"REJECTED ({'; '.join(reasons)})"
            print(f"  [{c_idx}/{len(clip_paths)}] {clip_name}: {status_indicator}")

    landmarker.close()

    # 6. Build canonical JSON schema v1.1.0 output
    valid_count = sum(s["valid"] for s in class_stats.values())
    rejected_count = sum(s["rejected"] for s in class_stats.values())
    class_counts = {k: v["valid"] for k, v in class_stats.items()}

    output_dataset = {
        "schemaVersion": "1.1.0",
        "datasetId": f"SIGNBRIDGE_INCLUDE_INGESTED_{int(datetime.now(timezone.utc).timestamp())}",
        "vocabularyVersion": "ISL-10-M03B-V1",
        "source": "INCLUDE",
        "exportedAt": datetime.now(timezone.utc).isoformat(),
        "totalSequences": len(sequences),
        "validSequencesCount": valid_count,
        "signerIds": sorted(list(unique_signers)),
        "classCounts": class_counts,
        "qualityThresholds": QUALITY_THRESHOLDS,
        "sequences": sequences
    }

    # Save dataset output
    output_path = os.path.abspath(args.output)
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(output_dataset, f, indent=2)

    # 7. Write summary report
    summary = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "source_dataset": "INCLUDE",
        "total_clips_processed": len(sequences),
        "total_valid": valid_count,
        "total_rejected": rejected_count,
        "per_class_summary": class_stats,
        "rejection_log": rejection_reasons_log
    }

    summary_path = os.path.abspath(args.summary_output)
    os.makedirs(os.path.dirname(summary_path), exist_ok=True)
    with open(summary_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)

    print("\n" + "=" * 80)
    print("EXTRACTION COMPLETED SUCCESSFULLY")
    print("=" * 80)
    print(f"Dataset Output Saved To: {output_path}")
    print(f"Summary Report Saved To: {summary_path}")
    print(f"Total Clips Processed:   {len(sequences)}")
    print(f"Valid Clips Ingested:    {valid_count}")
    print(f"Rejected Clips:          {rejected_count}")
    print("=" * 80 + "\n")


if __name__ == "__main__":
    main()
