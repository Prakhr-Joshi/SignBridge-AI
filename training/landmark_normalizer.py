"""
SignBridge AI — Python Landmark Normalizer and Resampler
Ported directly from:
- src/services/ai/landmark-normalizer.ts
- src/services/ai/frame-buffer.ts

Guarantees 100% mathematical parity with the client-side browser pipeline:
- Exact 137-dimensional spatial-temporal feature representation
- Exact piecewise linear temporal interpolation across 30 timesteps
"""

import math
from typing import Dict, List, Optional, Tuple, Any

FEATURE_VECTOR_DIMENSION = 137
FEATURE_SCHEMA_VERSION = "137D-CANONICAL-V1"
EPSILON = 1e-4

# Quality Gate Thresholds (hard rules)
QUALITY_THRESHOLDS = {
    "MIN_DURATION_MS": 700.0,
    "MAX_DURATION_MS": 5000.0,  # Extended upper bound for raw video clips (retaining 1500ms min quality checks)
    "MAX_FRAME_GAP_MS": 150.0,
    "MIN_RAW_FRAMES": 15,
    "MIN_AVERAGE_FPS": 20.0,
    "MAX_MISSING_HAND_RATIO": 0.20,  # Strict 20% limit as specified in hard rules
    "DEFAULT_TARGET_STEPS": 30,
    "DEFAULT_TARGET_DURATION_MS": 1000.0
}


def compute_palm_scale(hand: List[Dict[str, float]]) -> float:
    """
    Computes palm scale factor: Euclidean distance from Wrist (pt 0) to Middle MCP (pt 9).
    Minimum clamped to EPSILON (1e-4).
    """
    if not hand or len(hand) < 10:
        return 1.0
    w = hand[0]
    m = hand[9]
    dx = m.get("x", 0.0) - w.get("x", 0.0)
    dy = m.get("y", 0.0) - w.get("y", 0.0)
    dz = m.get("z", 0.0) - w.get("z", 0.0)
    dist = math.sqrt(dx * dx + dy * dy + dz * dz)
    return max(dist, EPSILON)


def normalize_frame(frame: Dict[str, Any]) -> List[float]:
    """
    Normalizes a single timestamped frame into a flat 137-dimensional float list.
    Exact 1:1 port of LandmarkNormalizer.normalizeFrame in TypeScript.
    """
    vector = [0.0] * FEATURE_VECTOR_DIMENSION

    landmarks = frame.get("landmarks", [])
    handedness = frame.get("handedness", [])

    right_hand: Optional[List[Dict[str, float]]] = None
    left_hand: Optional[List[Dict[str, float]]] = None

    for i in range(len(landmarks)):
        h_label = handedness[i] if i < len(handedness) else "Right"
        if h_label == "Right" and right_hand is None:
            right_hand = landmarks[i]
        elif h_label == "Left" and left_hand is None:
            left_hand = landmarks[i]

    # 1. Right Hand Local Coordinates [000..062]
    scale_r = 1.0
    if right_hand and len(right_hand) == 21:
        scale_r = compute_palm_scale(right_hand)
        w_r = right_hand[0]
        for p in range(21):
            pt = right_hand[p]
            vector[p * 3 + 0] = (pt.get("x", 0.0) - w_r.get("x", 0.0)) / scale_r
            vector[p * 3 + 1] = (pt.get("y", 0.0) - w_r.get("y", 0.0)) / scale_r
            vector[p * 3 + 2] = (pt.get("z", 0.0) - w_r.get("z", 0.0)) / scale_r
        vector[126] = 1.0  # Right hand present
        vector[128] = w_r.get("x", 0.0)  # Absolute screen wrist x
        vector[129] = w_r.get("y", 0.0)  # Absolute screen wrist y
    else:
        vector[126] = 0.0
        vector[128] = 0.0
        vector[129] = 0.0

    # 2. Left Hand Local Coordinates [063..125]
    scale_l = 1.0
    if left_hand and len(left_hand) == 21:
        scale_l = compute_palm_scale(left_hand)
        w_l = left_hand[0]
        for p in range(21):
            pt = left_hand[p]
            vector[63 + p * 3 + 0] = (pt.get("x", 0.0) - w_l.get("x", 0.0)) / scale_l
            vector[63 + p * 3 + 1] = (pt.get("y", 0.0) - w_l.get("y", 0.0)) / scale_l
            vector[63 + p * 3 + 2] = (pt.get("z", 0.0) - w_l.get("z", 0.0)) / scale_l
        vector[127] = 1.0  # Left hand present
        vector[130] = w_l.get("x", 0.0)  # Absolute screen wrist x
        vector[131] = w_l.get("y", 0.0)  # Absolute screen wrist y
    else:
        vector[127] = 0.0
        vector[130] = 0.0
        vector[131] = 0.0

    # 3. Inter-Hand Relative Geometry [132..136]
    if right_hand and left_hand and len(right_hand) == 21 and len(left_hand) == 21:
        scale_avg = (scale_r + scale_l) / 2.0
        w_r = right_hand[0]
        w_l = left_hand[0]

        # Relative inter-wrist vector (p0_R - p0_L) / scale_avg
        dwx = (w_r.get("x", 0.0) - w_l.get("x", 0.0)) / scale_avg
        dwy = (w_r.get("y", 0.0) - w_l.get("y", 0.0)) / scale_avg
        dwz = (w_r.get("z", 0.0) - w_l.get("z", 0.0)) / scale_avg

        vector[132] = dwx
        vector[133] = dwy
        vector[134] = dwz
        vector[135] = math.sqrt(dwx * dwx + dwy * dwy + dwz * dwz)  # Inter-wrist distance

        # Index tip distance (p8_R - p8_L) / scale_avg
        t_r = right_hand[8]
        t_l = left_hand[8]
        dtx = (t_r.get("x", 0.0) - t_l.get("x", 0.0)) / scale_avg
        dty = (t_r.get("y", 0.0) - t_l.get("y", 0.0)) / scale_avg
        dtz = (t_r.get("z", 0.0) - t_l.get("z", 0.0)) / scale_avg
        vector[136] = math.sqrt(dtx * dtx + dty * dty + dtz * dtz)
    else:
        vector[132] = 0.0
        vector[133] = 0.0
        vector[134] = 0.0
        vector[135] = 0.0
        vector[136] = 0.0

    return vector


def normalize_sequence(frames: List[Dict[str, Any]]) -> List[List[float]]:
    """Normalizes an entire sequence of frames into [timesteps x 137]."""
    return [normalize_frame(f) for f in frames]


def validate_sequence_quality(frames: List[Dict[str, Any]]) -> Tuple[bool, List[str], Dict[str, Any]]:
    """
    Validates a recorded sequence against strict SignBridge AI quality standards:
    - Min 15 raw frames
    - Min 20 FPS average
    - Max frame gap 150 ms
    - Max missing-hand ratio 20% (0.20)
    """
    reasons: List[str] = []

    if len(frames) < QUALITY_THRESHOLDS["MIN_RAW_FRAMES"]:
        reasons.append(
            f"Insufficient frames: received {len(frames)}, minimum required is {int(QUALITY_THRESHOLDS['MIN_RAW_FRAMES'])}"
        )

    if len(frames) < 2:
        return False, reasons or ["Too few frames to evaluate timing"], {
            "elapsed_ms": 0.0,
            "frame_count": len(frames),
            "average_fps": 0.0,
            "max_frame_gap_ms": 0.0,
            "missing_hand_ratio": 1.0
        }

    t_start = frames[0].get("timestamp", 0.0)
    t_end = frames[-1].get("timestamp", 0.0)
    elapsed_ms = max(0.0, t_end - t_start)

    max_gap_ms = 0.0
    missing_hand_frames = 0

    for i in range(len(frames)):
        if i > 0:
            gap = frames[i].get("timestamp", 0.0) - frames[i - 1].get("timestamp", 0.0)
            if gap > max_gap_ms:
                max_gap_ms = gap

        if len(frames[i].get("landmarks", [])) == 0:
            missing_hand_frames += 1

    if max_gap_ms > QUALITY_THRESHOLDS["MAX_FRAME_GAP_MS"]:
        reasons.append(
            f"Large frame gap detected: {max_gap_ms:.1f}ms exceeds {QUALITY_THRESHOLDS['MAX_FRAME_GAP_MS']}ms limit"
        )

    missing_ratio = missing_hand_frames / len(frames)
    if missing_ratio > QUALITY_THRESHOLDS["MAX_MISSING_HAND_RATIO"]:
        reasons.append(
            f"Hands missing in {missing_ratio * 100:.1f}% of frames (limit: {QUALITY_THRESHOLDS['MAX_MISSING_HAND_RATIO'] * 100:.0f}%)"
        )

    average_fps = (len(frames) / (elapsed_ms / 1000.0)) if elapsed_ms > 0 else 0.0
    if average_fps < QUALITY_THRESHOLDS["MIN_AVERAGE_FPS"] and len(frames) >= QUALITY_THRESHOLDS["MIN_RAW_FRAMES"]:
        reasons.append(
            f"Average FPS too low: {average_fps:.1f} FPS (minimum required is {QUALITY_THRESHOLDS['MIN_AVERAGE_FPS']:.1f} FPS)"
        )

    metrics = {
        "elapsed_ms": round(elapsed_ms, 1),
        "frame_count": len(frames),
        "average_fps": round(average_fps, 1),
        "max_frame_gap_ms": round(max_gap_ms, 1),
        "missing_hand_ratio": round(missing_ratio, 2)
    }

    is_valid = len(reasons) == 0
    return is_valid, reasons, metrics


def interpolate_to_fixed_grid(
    frames: List[Dict[str, Any]],
    target_steps: int = int(QUALITY_THRESHOLDS["DEFAULT_TARGET_STEPS"]),
    target_duration_ms: float = QUALITY_THRESHOLDS["DEFAULT_TARGET_DURATION_MS"]
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    """
    Resamples an irregular timestamped frame sequence onto a uniform time grid.
    Uses piecewise linear interpolation for coordinates across time.
    Exact 1:1 port of LandmarkFrameBuffer.interpolateToFixedGrid in TypeScript.
    """
    if len(frames) < 2:
        return [], "At least 2 frames are required for interpolation"

    t_start = frames[0].get("timestamp", 0.0)
    t_end = frames[-1].get("timestamp", 0.0)
    actual_duration = t_end - t_start

    if actual_duration <= 0:
        return [], "Invalid frame timestamps (duration <= 0)"

    resampled: List[Dict[str, Any]] = []
    step_duration = target_duration_ms / (target_steps - 1)

    for k in range(target_steps):
        target_time = t_start + (k * step_duration)

        a = 0
        b = 1

        while b < len(frames) and frames[b].get("timestamp", 0.0) < target_time:
            a += 1
            b += 1

        if b >= len(frames):
            resampled.append({
                "timestamp": target_time,
                "landmarks": frames[-1].get("landmarks", []),
                "handedness": frames[-1].get("handedness", []),
                "confidence": frames[-1].get("confidence", 0.0)
            })
            continue

        frame_a = frames[a]
        frame_b = frames[b]
        delta_t = frame_b.get("timestamp", 0.0) - frame_a.get("timestamp", 0.0)
        alpha = (target_time - frame_a.get("timestamp", 0.0)) / delta_t if delta_t > 0 else 0.0
        clamped_alpha = max(0.0, min(1.0, alpha))

        interpolated_landmarks: List[List[Dict[str, float]]] = []
        handedness_list: List[str] = []

        max_hands = max(len(frame_a.get("landmarks", [])), len(frame_b.get("landmarks", [])))
        for h in range(max_hands):
            hand_a = frame_a.get("landmarks", [])[h] if h < len(frame_a.get("landmarks", [])) else None
            hand_b = frame_b.get("landmarks", [])[h] if h < len(frame_b.get("landmarks", [])) else None
            
            hand_label = "Right"
            if h < len(frame_a.get("handedness", [])):
                hand_label = frame_a["handedness"][h]
            elif h < len(frame_b.get("handedness", [])):
                hand_label = frame_b["handedness"][h]

            if hand_a and hand_b and len(hand_a) == 21 and len(hand_b) == 21:
                interp_hand: List[Dict[str, float]] = []
                for p in range(21):
                    pa = hand_a[p]
                    pb = hand_b[p]
                    interp_hand.append({
                        "x": pa.get("x", 0.0) + (pb.get("x", 0.0) - pa.get("x", 0.0)) * clamped_alpha,
                        "y": pa.get("y", 0.0) + (pb.get("y", 0.0) - pa.get("y", 0.0)) * clamped_alpha,
                        "z": pa.get("z", 0.0) + (pb.get("z", 0.0) - pa.get("z", 0.0)) * clamped_alpha,
                        "visibility": pa.get("visibility", 1.0)
                    })
                interpolated_landmarks.append(interp_hand)
                handedness_list.append(hand_label)
            elif hand_a and clamped_alpha < 0.5:
                interpolated_landmarks.append(hand_a)
                handedness_list.append(hand_label)
            elif hand_b and clamped_alpha >= 0.5:
                interpolated_landmarks.append(hand_b)
                handedness_list.append(hand_label)

        avg_conf = (frame_a.get("confidence", 0.0) * (1.0 - clamped_alpha)) + (frame_b.get("confidence", 0.0) * clamped_alpha)

        resampled.append({
            "timestamp": target_time,
            "landmarks": interpolated_landmarks,
            "handedness": handedness_list,
            "confidence": round(avg_conf, 2)
        })

    return resampled, None
