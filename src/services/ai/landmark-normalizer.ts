import { RawLandmarkFrame, LandmarkPoint } from './types';

/**
 * SignBridge AI — Landmark Feature Normalizer
 * 
 * Milestone 03B Specification: Exact 137-Dimensional Feature Vector
 * 
 * Dimensions:
 * [000..062] (63D): Right Hand local coordinates (wrist-centered, scaled by L_R)
 * [063..125] (63D): Left Hand local coordinates (wrist-centered, scaled by L_L)
 * [126..127] (02D): Presence mask [m_right, m_left] (1.0 = present, 0.0 = absent)
 * [128..131] (04D): Screen-space absolute wrist coordinates [x_w_R, y_w_R, x_w_L, y_w_L]
 * [132..134] (03D): Relative inter-wrist vector (p0_R - p0_L) / L_avg
 * [135]      (01D): Scalar inter-wrist distance ||p0_R - p0_L|| / L_avg
 * [136]      (01D): Scalar inter-index tip distance ||p8_R - p8_L|| / L_avg
 * 
 * TOTAL: 137 FLOATS
 */

export const FEATURE_VECTOR_DIMENSION = 137;
export const FEATURE_SCHEMA_VERSION = '137D-CANONICAL-V1';

const EPSILON = 1e-4;

export class LandmarkNormalizer {
  /**
   * Computes the palm scale factor: distance from Wrist (pt 0) to Middle MCP (pt 9).
   */
  public static computePalmScale(hand: LandmarkPoint[]): number {
    if (!hand || hand.length < 10) return 1.0;
    const w = hand[0];
    const m = hand[9];
    const dx = m.x - w.x;
    const dy = m.y - w.y;
    const dz = (m.z ?? 0) - (w.z ?? 0);
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    return Math.max(dist, EPSILON);
  }

  /**
   * Normalizes a single timestamped frame into a flat 137-dimensional float array.
   */
  public static normalizeFrame(frame: RawLandmarkFrame): Float32Array {
    const vector = new Float32Array(FEATURE_VECTOR_DIMENSION);

    // Identify Right and Left hands deterministically by MediaPipe handedness
    let rightHand: LandmarkPoint[] | null = null;
    let leftHand: LandmarkPoint[] | null = null;

    for (let i = 0; i < frame.landmarks.length; i++) {
      const hLabel = frame.handedness[i];
      if (hLabel === 'Right' && !rightHand) {
        rightHand = frame.landmarks[i];
      } else if (hLabel === 'Left' && !leftHand) {
        leftHand = frame.landmarks[i];
      }
    }

    // 1. Right Hand Local Coordinates [000..062]
    let scaleR = 1.0;
    if (rightHand && rightHand.length === 21) {
      scaleR = this.computePalmScale(rightHand);
      const wR = rightHand[0];
      for (let p = 0; p < 21; p++) {
        const pt = rightHand[p];
        vector[p * 3 + 0] = (pt.x - wR.x) / scaleR;
        vector[p * 3 + 1] = (pt.y - wR.y) / scaleR;
        vector[p * 3 + 2] = ((pt.z ?? 0) - (wR.z ?? 0)) / scaleR;
      }
      vector[126] = 1.0; // Right hand present
      vector[128] = wR.x; // Absolute screen wrist x
      vector[129] = wR.y; // Absolute screen wrist y
    } else {
      vector[126] = 0.0; // Right hand absent
      vector[128] = 0.0;
      vector[129] = 0.0;
    }

    // 2. Left Hand Local Coordinates [063..125]
    let scaleL = 1.0;
    if (leftHand && leftHand.length === 21) {
      scaleL = this.computePalmScale(leftHand);
      const wL = leftHand[0];
      for (let p = 0; p < 21; p++) {
        const pt = leftHand[p];
        vector[63 + p * 3 + 0] = (pt.x - wL.x) / scaleL;
        vector[63 + p * 3 + 1] = (pt.y - wL.y) / scaleL;
        vector[63 + p * 3 + 2] = ((pt.z ?? 0) - (wL.z ?? 0)) / scaleL;
      }
      vector[127] = 1.0; // Left hand present
      vector[130] = wL.x; // Absolute screen wrist x
      vector[131] = wL.y; // Absolute screen wrist y
    } else {
      vector[127] = 0.0; // Left hand absent
      vector[130] = 0.0;
      vector[131] = 0.0;
    }

    // 3. Inter-Hand Relative Geometry [132..136]
    if (rightHand && leftHand && rightHand.length === 21 && leftHand.length === 21) {
      const scaleAvg = (scaleR + scaleL) / 2;
      const wR = rightHand[0];
      const wL = leftHand[0];

      // Relative inter-wrist vector (p0_R - p0_L) / scaleAvg
      const dwx = (wR.x - wL.x) / scaleAvg;
      const dwy = (wR.y - wL.y) / scaleAvg;
      const dwz = ((wR.z ?? 0) - (wL.z ?? 0)) / scaleAvg;

      vector[132] = dwx;
      vector[133] = dwy;
      vector[134] = dwz;
      vector[135] = Math.sqrt(dwx * dwx + dwy * dwy + dwz * dwz); // Inter-wrist distance

      // Index tip distance (p8_R - p8_L) / scaleAvg
      const tR = rightHand[8];
      const tL = leftHand[8];
      const dtx = (tR.x - tL.x) / scaleAvg;
      const dty = (tR.y - tL.y) / scaleAvg;
      const dtz = ((tR.z ?? 0) - (tL.z ?? 0)) / scaleAvg;
      vector[136] = Math.sqrt(dtx * dtx + dty * dty + dtz * dtz);
    } else {
      // Zeroed when only one or zero hands are visible
      vector[132] = 0.0;
      vector[133] = 0.0;
      vector[134] = 0.0;
      vector[135] = 0.0;
      vector[136] = 0.0;
    }

    return vector;
  }

  /**
   * Normalizes a sequence of resampled frames into a 2D float array [timesteps x 137].
   */
  public static normalizeSequence(frames: RawLandmarkFrame[]): number[][] {
    return frames.map((f) => Array.from(this.normalizeFrame(f)));
  }
}
