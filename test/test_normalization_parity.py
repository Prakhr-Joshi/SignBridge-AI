"""
SignBridge AI — Normalization Parity Test
Verifies 1:1 mathematical parity between TypeScript LandmarkNormalizer
and Python landmark_normalizer on shared test fixtures.
"""

import json
import math
import os
import sys

# Ensure training directory is on path
current_dir = os.path.dirname(os.path.abspath(__file__))
project_root = os.path.dirname(current_dir)
sys.path.insert(0, project_root)

from training.landmark_normalizer import normalize_frame, FEATURE_VECTOR_DIMENSION

def test_normalization_parity():
    fixture_path = os.path.join(current_dir, "fixtures", "normalization_parity_fixture.json")
    assert os.path.exists(fixture_path), f"Fixture not found at {fixture_path}"

    with open(fixture_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    test_frames = data.get("test_frames", [])
    assert len(test_frames) > 0, "No test frames found in fixture"

    print(f"Testing parity across {len(test_frames)} test frame scenarios...")

    total_checked = 0
    max_diff = 0.0

    for idx, item in enumerate(test_frames):
        scenario = item.get("name", f"frame_{idx}")
        raw_frame = item["frame"]
        expected_ts = item.get("expected_ts_vector137")

        assert expected_ts is not None, f"Scenario '{scenario}' missing expected_ts_vector137"
        assert len(expected_ts) == FEATURE_VECTOR_DIMENSION, f"Expected vector has {len(expected_ts)} dims"

        # Compute with Python implementation
        py_vector = normalize_frame(raw_frame)
        assert len(py_vector) == FEATURE_VECTOR_DIMENSION, f"Python vector has {len(py_vector)} dims"

        # Compare element by element
        for d in range(FEATURE_VECTOR_DIMENSION):
            ts_val = expected_ts[d]
            py_val = py_vector[d]
            diff = abs(ts_val - py_val)
            if diff > max_diff:
                max_diff = diff

            # Floating-point tolerance threshold (single precision float vs python float)
            assert diff < 1e-4, (
                f"Parity mismatch in scenario '{scenario}' at dim {d}: "
                f"TS={ts_val}, Python={py_val}, diff={diff}"
            )
            total_checked += 1

        print(f"  ✓ Scenario '{scenario}': 137 features verified matching TypeScript exactly.")

    print(f"\nPARITY PASSED: {total_checked} features verified across all scenarios. Max diff: {max_diff:.8f}")

if __name__ == "__main__":
    test_normalization_parity()
