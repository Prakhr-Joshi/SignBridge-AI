import { test } from 'vitest';
import assert from 'node:assert/strict';

// Import modules under test
import { 
  ISL_VOCABULARY, 
  ISL_VOCABULARY_VERSION, 
  getActiveISLSigns, 
  getISLSignById 
} from '../src/config/isl-vocabulary';

import { 
  LandmarkFrameBuffer, 
  QUALITY_THRESHOLDS 
} from '../src/services/ai/frame-buffer';

import { 
  LandmarkNormalizer, 
  FEATURE_VECTOR_DIMENSION 
} from '../src/services/ai/landmark-normalizer';

// Helper to generate a realistic synthetic hand landmark array
function createSyntheticHand(wristX: number, wristY: number, scale: number = 0.1) {
  const points = [];
  // Landmark 0: Wrist
  points.push({ x: wristX, y: wristY, z: 0.0, visibility: 1.0 });

  // Landmarks 1-4: Thumb
  for (let i = 1; i <= 4; i++) {
    points.push({ x: wristX + i * scale * 0.2, y: wristY - i * scale * 0.1, z: 0.0, visibility: 1.0 });
  }

  // Landmarks 5-8: Index
  for (let i = 1; i <= 4; i++) {
    points.push({ x: wristX + scale * 0.2, y: wristY - i * scale * 0.25, z: 0.0, visibility: 1.0 });
  }

  // Landmarks 9-12: Middle (Landmark 9 is middle MCP)
  for (let i = 1; i <= 4; i++) {
    points.push({ x: wristX, y: wristY - i * scale * 0.28, z: 0.0, visibility: 1.0 });
  }

  // Landmarks 13-16: Ring
  for (let i = 1; i <= 4; i++) {
    points.push({ x: wristX - scale * 0.2, y: wristY - i * scale * 0.25, z: 0.0, visibility: 1.0 });
  }

  // Landmarks 17-20: Pinky
  for (let i = 1; i <= 4; i++) {
    points.push({ x: wristX - scale * 0.4, y: wristY - i * scale * 0.2, z: 0.0, visibility: 1.0 });
  }

  return points;
}

test('1. Vocabulary Configuration Integrity', () => {
  const activeSigns = getActiveISLSigns();
  assert.equal(activeSigns.length, 11, 'Should have exactly 11 active classes (10 signs + 1 idle noise)');
  assert.equal(ISL_VOCABULARY_VERSION, 'ISL-10-M03B-V1');

  for (const sign of activeSigns) {
    assert.ok(sign.id, 'Sign must have machine id');
    assert.match(sign.id, /^[a-z_]+$/, `ID '${sign.id}' must be lowercase with underscores`);
    assert.ok(sign.label, 'Sign must have display label');
    assert.ok(sign.instructionPrompt, 'Sign must have recording instructions');
    assert.ok(['one_hand', 'two_hands', 'any'].includes(sign.handRequirement));
    assert.ok(['officially_sourced', 'reviewed_by_signer', 'requires_expert_review', 'provisional'].includes(sign.verificationStatus));
  }

  const namaste = getISLSignById('namaste');
  assert.ok(namaste);
  assert.equal(namaste.verificationStatus, 'officially_sourced');
  assert.equal(namaste.handRequirement, 'two_hands');

  const idle = getISLSignById('idle_noise');
  assert.ok(idle);
  assert.equal(idle.category, 'system');
});

test('2. Frame Buffer Capacity & FIFO Ordering', () => {
  const buffer = new LandmarkFrameBuffer(5);
  assert.equal(buffer.size(), 0);

  for (let i = 0; i < 7; i++) {
    buffer.push({
      timestamp: 1000 + i * 33,
      landmarks: [createSyntheticHand(0.5, 0.5)],
      handedness: ['Right'],
      confidence: 0.95
    });
  }

  assert.equal(buffer.size(), 5, 'Buffer should enforce capacity limit');
  assert.equal(buffer.isFull(), true);

  const frames = buffer.getFrames();
  // Oldest items (i=0, i=1) dropped; first item should be i=2 (timestamp 1066)
  assert.equal(frames[0].timestamp, 1066);
  assert.equal(frames[4].timestamp, 1198);

  buffer.clear();
  assert.equal(buffer.size(), 0);
});

test('3. Temporal Resampling & Grid Interpolation', () => {
  const buffer = new LandmarkFrameBuffer(60);
  const startTime = 1000;
  const numRawFrames = 25; // 25 frames spanning ~960ms

  for (let i = 0; i < numRawFrames; i++) {
    const t = startTime + (i * 40) + (Math.sin(i) * 3); // realistic jitter
    const xOffset = 0.5 + (i * 0.005);
    buffer.push({
      timestamp: t,
      landmarks: [createSyntheticHand(xOffset, 0.6)],
      handedness: ['Right'],
      confidence: 0.9
    });
  }

  const { resampled, error } = buffer.interpolateToFixedGrid(buffer.getFrames(), 30, 1000);
  assert.ifError(error);
  assert.equal(resampled.length, 30, 'Should resample to exactly 30 uniform time steps');

  // Verify uniform time step intervals
  const expectedStep = 1000 / 29;
  for (let k = 0; k < resampled.length; k++) {
    const expectedT = startTime + k * expectedStep;
    assert.ok(
      Math.abs(resampled[k].timestamp - expectedT) < 1e-4,
      `Step ${k} timestamp mismatch: expected ${expectedT}, got ${resampled[k].timestamp}`
    );
    assert.equal(resampled[k].landmarks.length, 1);
    assert.equal(resampled[k].landmarks[0].length, 21);
  }
});

test('4. Quality Validation & Sequence Rejection Rules', () => {
  const buffer = new LandmarkFrameBuffer(100);

  // Case A: Insufficient frames (< 15)
  const shortFrames = [];
  for (let i = 0; i < 10; i++) {
    shortFrames.push({
      timestamp: 1000 + i * 33,
      landmarks: [createSyntheticHand(0.5, 0.5)],
      handedness: ['Right'],
      confidence: 0.95
    });
  }
  const reportShort = buffer.validateSequence(shortFrames);
  assert.equal(reportShort.isValid, false);
  assert.ok(reportShort.reasons.some((r) => r.includes('Insufficient frames')));

  // Case B: Frame gap freeze (> 150ms)
  const gapFrames = [];
  for (let i = 0; i < 25; i++) {
    const t = i < 10 ? 1000 + i * 33 : 1000 + i * 33 + 200; // 200ms gap at i=10
    gapFrames.push({
      timestamp: t,
      landmarks: [createSyntheticHand(0.5, 0.5)],
      handedness: ['Right'],
      confidence: 0.95
    });
  }
  const reportGap = buffer.validateSequence(gapFrames);
  assert.equal(reportGap.isValid, false);
  assert.ok(reportGap.reasons.some((r) => r.includes('Large frame drop gap')));

  // Case C: Excessive missing hands (> 50%)
  const missingFrames = [];
  for (let i = 0; i < 30; i++) {
    missingFrames.push({
      timestamp: 1000 + i * 33,
      landmarks: i < 18 ? [] : [createSyntheticHand(0.5, 0.5)], // 18/30 = 60% missing
      handedness: i < 18 ? [] : ['Right'],
      confidence: i < 18 ? 0 : 0.95
    });
  }
  const reportMissing = buffer.validateSequence(missingFrames);
  assert.equal(reportMissing.isValid, false);
  assert.ok(reportMissing.reasons.some((r) => r.includes('Hands missing in')));

  // Case D: Valid healthy sequence
  const validFrames = [];
  for (let i = 0; i < 30; i++) {
    validFrames.push({
      timestamp: 1000 + i * 33.33,
      landmarks: [createSyntheticHand(0.5, 0.5)],
      handedness: ['Right'],
      confidence: 0.95
    });
  }
  const reportValid = buffer.validateSequence(validFrames);
  assert.equal(reportValid.isValid, true);
  assert.equal(reportValid.reasons.length, 0);
});

test('5. Landmark Normalizer (137D Exact Specification)', () => {
  // Check total dimension constant
  assert.equal(FEATURE_VECTOR_DIMENSION, 137);

  // Construct frame with Right Hand at (0.4, 0.5) and Left Hand at (0.6, 0.5)
  const handR = createSyntheticHand(0.4, 0.5, 0.1);
  const handL = createSyntheticHand(0.6, 0.5, 0.1);

  const frameBothHands = {
    timestamp: 1000,
    landmarks: [handR, handL],
    handedness: ['Right', 'Left'],
    confidence: 0.95
  };

  const vector = LandmarkNormalizer.normalizeFrame(frameBothHands);
  assert.equal(vector.length, 137, 'Vector must be strictly 137 elements');

  // Verify presence masks
  assert.equal(vector[126], 1.0, 'Right hand presence flag must be 1.0');
  assert.equal(vector[127], 1.0, 'Left hand presence flag must be 1.0');

  // Verify screen wrist centers (with 32-bit float tolerance)
  assert.ok(Math.abs(vector[128] - 0.4) < 1e-5, 'Right wrist x');
  assert.ok(Math.abs(vector[129] - 0.5) < 1e-5, 'Right wrist y');
  assert.ok(Math.abs(vector[130] - 0.6) < 1e-5, 'Left wrist x');
  assert.ok(Math.abs(vector[131] - 0.5) < 1e-5, 'Left wrist y');

  // Wrist relative coordinate of landmark 0 (wrist) must be strictly 0.0
  assert.equal(vector[0], 0.0); // right wrist local x
  assert.equal(vector[1], 0.0); // right wrist local y
  assert.equal(vector[63], 0.0); // left wrist local x
  assert.equal(vector[64], 0.0); // left wrist local y

  // Verify inter-wrist distance
  assert.ok(vector[135] > 0.0, 'Inter-wrist distance must be > 0 when both hands present');

  // Verify Translation Invariance: Shift hand in screen space by (+0.3, +0.2)
  const handRShifted = createSyntheticHand(0.7, 0.7, 0.1);
  const frameShifted = {
    timestamp: 1000,
    landmarks: [handRShifted],
    handedness: ['Right'],
    confidence: 0.95
  };
  const vectorShifted = LandmarkNormalizer.normalizeFrame(frameShifted);

  for (let p = 0; p < 63; p++) {
    assert.ok(
      Math.abs(vector[p] - vectorShifted[p]) < 1e-5,
      `Translation invariance failed at index ${p}: ${vector[p]} vs ${vectorShifted[p]}`
    );
  }

  // Verify Missing Hand Masking: One-handed sign (Right hand only)
  const frameRightOnly = {
    timestamp: 1000,
    landmarks: [handR],
    handedness: ['Right'],
    confidence: 0.95
  };
  const vectorRightOnly = LandmarkNormalizer.normalizeFrame(frameRightOnly);

  assert.equal(vectorRightOnly[126], 1.0); // Right hand present
  assert.equal(vectorRightOnly[127], 0.0); // Left hand absent

  // Left hand indices (63..125) must be strictly 0.0
  for (let i = 63; i <= 125; i++) {
    assert.equal(vectorRightOnly[i], 0.0, `Missing left hand index ${i} must be 0.0`);
  }

  // Inter-hand metrics (132..136) must be strictly 0.0 when one hand missing
  for (let i = 132; i <= 136; i++) {
    assert.equal(vectorRightOnly[i], 0.0, `Inter-hand index ${i} must be 0.0 when one hand missing`);
  }
});

test('6. Exportable Dataset Schema & JSON Integrity', () => {
  const dummyFrames = [];
  for (let i = 0; i < 30; i++) {
    dummyFrames.push({
      timestamp: 1000 + i * 33.33,
      landmarks: [createSyntheticHand(0.5, 0.5)],
      handedness: ['Right'],
      confidence: 0.95
    });
  }

  const normalized = LandmarkNormalizer.normalizeSequence(dummyFrames);
  assert.equal(normalized.length, 30);
  assert.equal(normalized[0].length, 137);

  const sampleSequence = {
    sequenceId: 'P01_NAMASTE_001',
    signerId: 'P01',
    signId: 'namaste',
    signLabel: 'Namaste',
    capturedAt: new Date().toISOString(),
    consentConfirmed: true,
    isAdultParticipant: true,
    qualityStatus: 'valid',
    metadata: {
      rawFrameCount: 30,
      elapsedDurationMs: 999.9,
      averageFps: 30.0,
      maxFrameGapMs: 33.3,
      targetResampledSteps: 30
    },
    rawFrames: dummyFrames,
    normalizedVector137: normalized
  };

  const datasetSchema = {
    schemaVersion: '1.0.0',
    datasetId: 'SIGNBRIDGE_ISL_DATASET_TEST',
    vocabularyVersion: ISL_VOCABULARY_VERSION,
    exportedAt: new Date().toISOString(),
    totalSequences: 1,
    validSequencesCount: 1,
    signerIds: ['P01'],
    classCounts: { namaste: 1 },
    sequences: [sampleSequence]
  };

  const jsonStr = JSON.stringify(datasetSchema);
  const parsed = JSON.parse(jsonStr);

  assert.equal(parsed.schemaVersion, '1.0.0');
  assert.equal(parsed.totalSequences, 1);
  assert.equal(parsed.sequences[0].signerId, 'P01');
  assert.equal(parsed.sequences[0].normalizedVector137.length, 30);
  assert.equal(parsed.sequences[0].normalizedVector137[0].length, 137);

  // Ensure no PII keys exist
  assert.equal(parsed.sequences[0].name, undefined);
  assert.equal(parsed.sequences[0].email, undefined);
  assert.equal(parsed.sequences[0].ip, undefined);
});

test('7. Recorder State Transitions & Workflow Logic', () => {
  type RecorderStep = 'consent' | 'select' | 'countdown' | 'recording' | 'review' | 'session_summary';

  class MockRecorderStateMachine {
    public step: RecorderStep = 'consent';
    public consentGiven: boolean = false;
    public cameraActive: boolean = false;
    public capturedSequencesCount: number = 0;
    public error: string | null = null;

    grantConsent() {
      this.consentGiven = true;
      this.step = 'select';
    }

    startRecording() {
      if (!this.consentGiven) {
        this.error = 'Consent required';
        return;
      }
      if (!this.cameraActive) {
        this.error = 'Camera must be active';
        return;
      }
      this.error = null;
      this.step = 'countdown';
    }

    onCountdownFinished() {
      this.step = 'recording';
    }

    onCaptureFinished(isValid: boolean) {
      if (isValid) {
        this.step = 'review';
      } else {
        this.error = 'Invalid sequence';
        this.step = 'select';
      }
    }

    saveSequence() {
      this.capturedSequencesCount++;
      this.step = 'select';
    }

    discardSequence() {
      this.step = 'select';
    }

    openSummary() {
      this.step = 'session_summary';
    }
  }

  const sm = new MockRecorderStateMachine();
  assert.equal(sm.step, 'consent');

  // Must not start recording without consent
  sm.startRecording();
  assert.equal(sm.error, 'Consent required');
  assert.equal(sm.step, 'consent');

  // Grant consent
  sm.grantConsent();
  assert.equal(sm.step, 'select');
  assert.equal(sm.consentGiven, true);

  // Fails if camera inactive
  sm.startRecording();
  assert.equal(sm.error, 'Camera must be active');
  assert.equal(sm.step, 'select');

  // Activate camera and start countdown
  sm.cameraActive = true;
  sm.startRecording();
  assert.equal(sm.step, 'countdown');

  // Transition to recording
  sm.onCountdownFinished();
  assert.equal(sm.step, 'recording');

  // Complete capture with valid sequence
  sm.onCaptureFinished(true);
  assert.equal(sm.step, 'review');

  // Save sequence
  sm.saveSequence();
  assert.equal(sm.capturedSequencesCount, 1);
  assert.equal(sm.step, 'select');

  // Open summary
  sm.openSummary();
  assert.equal(sm.step, 'session_summary');
});
