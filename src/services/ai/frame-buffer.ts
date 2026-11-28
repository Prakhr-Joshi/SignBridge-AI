import { 
  RawLandmarkFrame, 
  SequenceValidationReport, 
  LandmarkPoint 
} from './types';

/**
 * Configuration limits for data quality validation
 */
export const QUALITY_THRESHOLDS = {
  MIN_DURATION_MS: 700,
  MAX_DURATION_MS: 2000,
  MAX_FRAME_GAP_MS: 150,
  MIN_RAW_FRAMES: 15,
  MIN_AVERAGE_FPS: 20,
  MAX_MISSING_HAND_RATIO: 0.20,
  DEFAULT_TARGET_STEPS: 30,
  DEFAULT_TARGET_DURATION_MS: 1500
} as const;

export class LandmarkFrameBuffer {
  private buffer: RawLandmarkFrame[] = [];
  private readonly maxCapacity: number;

  constructor(maxCapacity: number = 120) {
    this.maxCapacity = maxCapacity;
  }

  /**
   * Pushes a frame into the buffer, discarding oldest if capacity exceeded.
   */
  public push(frame: RawLandmarkFrame): void {
    if (this.buffer.length >= this.maxCapacity) {
      this.buffer.shift();
    }
    this.buffer.push(frame);
  }

  /**
   * Returns a copy of all frames currently stored.
   */
  public getFrames(): RawLandmarkFrame[] {
    return [...this.buffer];
  }

  public size(): number {
    return this.buffer.length;
  }

  public isFull(): boolean {
    return this.buffer.length >= this.maxCapacity;
  }

  public clear(): void {
    this.buffer = [];
  }

  /**
   * Validates the recorded sequence against strict quality standards.
   */
  public validateSequence(frames: RawLandmarkFrame[] = this.buffer): SequenceValidationReport {
    const reasons: string[] = [];

    if (frames.length < QUALITY_THRESHOLDS.MIN_RAW_FRAMES) {
      reasons.push(`Insufficient frames: received ${frames.length}, minimum required is ${QUALITY_THRESHOLDS.MIN_RAW_FRAMES}`);
    }

    if (frames.length < 2) {
      return {
        isValid: false,
        reasons: reasons.length > 0 ? reasons : ['Too few frames to evaluate timing'],
        elapsedMs: 0,
        frameCount: frames.length,
        averageFps: 0,
        maxFrameGapMs: 0,
        missingHandRatio: 1.0
      };
    }

    const tStart = frames[0].timestamp;
    const tEnd = frames[frames.length - 1].timestamp;
    const elapsedMs = Math.max(0, tEnd - tStart);

    if (elapsedMs < QUALITY_THRESHOLDS.MIN_DURATION_MS) {
      reasons.push(`Duration too short: ${elapsedMs.toFixed(1)}ms (min: ${QUALITY_THRESHOLDS.MIN_DURATION_MS}ms)`);
    } else if (elapsedMs > QUALITY_THRESHOLDS.MAX_DURATION_MS) {
      reasons.push(`Duration too long: ${elapsedMs.toFixed(1)}ms (max: ${QUALITY_THRESHOLDS.MAX_DURATION_MS}ms)`);
    }

    let maxGapMs = 0;
    let missingHandFrames = 0;

    for (let i = 0; i < frames.length; i++) {
      if (i > 0) {
        const gap = frames[i].timestamp - frames[i - 1].timestamp;
        if (gap > maxGapMs) {
          maxGapMs = gap;
        }
      }

      if (frames[i].landmarks.length === 0) {
        missingHandFrames++;
      }
    }

    if (maxGapMs > QUALITY_THRESHOLDS.MAX_FRAME_GAP_MS) {
      reasons.push(`Large frame drop gap detected: ${maxGapMs.toFixed(1)}ms exceeds ${QUALITY_THRESHOLDS.MAX_FRAME_GAP_MS}ms limit`);
    }

    const missingRatio = missingHandFrames / frames.length;
    if (missingRatio > QUALITY_THRESHOLDS.MAX_MISSING_HAND_RATIO) {
      reasons.push(`Hands missing in ${(missingRatio * 100).toFixed(0)}% of frames (limit: ${QUALITY_THRESHOLDS.MAX_MISSING_HAND_RATIO * 100}%)`);
    }

    const averageFps = elapsedMs > 0 ? (frames.length / (elapsedMs / 1000)) : 0;
    if (averageFps < QUALITY_THRESHOLDS.MIN_AVERAGE_FPS) {
      reasons.push(`Average FPS too low: ${averageFps.toFixed(1)} FPS (minimum: ${QUALITY_THRESHOLDS.MIN_AVERAGE_FPS} FPS)`);
    }

    return {
      isValid: reasons.length === 0,
      reasons,
      elapsedMs,
      frameCount: frames.length,
      averageFps: Math.round(averageFps * 10) / 10,
      maxFrameGapMs: Math.round(maxGapMs * 10) / 10,
      missingHandRatio: Math.round(missingRatio * 100) / 100
    };
  }

  /**
   * Resamples an irregular timestamped frame sequence onto a uniform time grid.
   * Uses piecewise linear interpolation for coordinates across time.
   */
  public interpolateToFixedGrid(
    frames: RawLandmarkFrame[] = this.buffer,
    targetSteps: number = QUALITY_THRESHOLDS.DEFAULT_TARGET_STEPS,
    targetDurationMs: number = QUALITY_THRESHOLDS.DEFAULT_TARGET_DURATION_MS
  ): { resampled: RawLandmarkFrame[]; error?: string } {
    if (frames.length < 2) {
      return { resampled: [], error: 'At least 2 frames are required for interpolation' };
    }

    const tStart = frames[0].timestamp;
    const tEnd = frames[frames.length - 1].timestamp;
    const actualDuration = tEnd - tStart;

    if (actualDuration <= 0) {
      return { resampled: [], error: 'Invalid frame timestamps (duration <= 0)' };
    }

    const resampled: RawLandmarkFrame[] = [];
    const stepDuration = targetDurationMs / (targetSteps - 1);

    for (let k = 0; k < targetSteps; k++) {
      const targetTime = tStart + (k * stepDuration);

      // Locate surrounding actual frames: a and b such that a.timestamp <= targetTime <= b.timestamp
      let a = 0;
      let b = 1;

      while (b < frames.length && frames[b].timestamp < targetTime) {
        a++;
        b++;
      }

      if (b >= frames.length) {
        // Clamp to final frame
        resampled.push({
          timestamp: targetTime,
          landmarks: frames[frames.length - 1].landmarks,
          handedness: frames[frames.length - 1].handedness,
          confidence: frames[frames.length - 1].confidence
        });
        continue;
      }

      const frameA = frames[a];
      const frameB = frames[b];
      const deltaT = frameB.timestamp - frameA.timestamp;
      const alpha = deltaT > 0 ? (targetTime - frameA.timestamp) / deltaT : 0;
      const clampedAlpha = Math.max(0, Math.min(1, alpha));

      // Interpolate landmarks between frameA and frameB
      const interpolatedLandmarks: LandmarkPoint[][] = [];
      const handedness: ('Left' | 'Right')[] = [];

      // Determine hands present in both or either frame
      const maxHands = Math.max(frameA.landmarks.length, frameB.landmarks.length);
      for (let h = 0; h < maxHands; h++) {
        const handA = frameA.landmarks[h];
        const handB = frameB.landmarks[h];
        const handLabel = frameA.handedness[h] || frameB.handedness[h] || 'Right';

        if (handA && handB && handA.length === 21 && handB.length === 21) {
          const interpHand: LandmarkPoint[] = [];
          for (let p = 0; p < 21; p++) {
            const pa = handA[p];
            const pb = handB[p];
            interpHand.push({
              x: pa.x + (pb.x - pa.x) * clampedAlpha,
              y: pa.y + (pb.y - pa.y) * clampedAlpha,
              z: (pa.z !== undefined && pb.z !== undefined)
                ? pa.z + (pb.z - pa.z) * clampedAlpha
                : (pa.z ?? pb.z ?? 0),
              visibility: (pa.visibility !== undefined && pb.visibility !== undefined)
                ? pa.visibility + (pb.visibility - pa.visibility) * clampedAlpha
                : undefined
            });
          }
          interpolatedLandmarks.push(interpHand);
          handedness.push(handLabel);
        } else if (handA && clampedAlpha < 0.5) {
          interpolatedLandmarks.push(handA);
          handedness.push(handLabel);
        } else if (handB && clampedAlpha >= 0.5) {
          interpolatedLandmarks.push(handB);
          handedness.push(handLabel);
        }
      }

      const avgConfidence = (frameA.confidence * (1 - clampedAlpha)) + (frameB.confidence * clampedAlpha);

      resampled.push({
        timestamp: targetTime,
        landmarks: interpolatedLandmarks,
        handedness,
        confidence: Math.round(avgConfidence * 100) / 100
      });
    }

    return { resampled };
  }
}
