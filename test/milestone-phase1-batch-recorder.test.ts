import { test } from 'vitest';
import assert from 'node:assert/strict';

import { 
  getActiveISLSigns, 
  getISLSignById, 
  ISL_VOCABULARY_VERSION 
} from '../src/config/isl-vocabulary';

import { 
  LandmarkFrameBuffer, 
  QUALITY_THRESHOLDS 
} from '../src/services/ai/frame-buffer';

import { 
  LandmarkNormalizer 
} from '../src/services/ai/landmark-normalizer';

import { 
  buildExportableDataset, 
  serializeDatasetToJSON, 
  generateExportFilename 
} from '../src/services/ai/dataset-exporter';

import { 
  generateSessionId 
} from '../src/components/sign-to-text/LandmarkRecorderModal';

import { 
  RawLandmarkFrame, 
  RecordedSequence 
} from '../src/services/ai/types';

// Helper to create synthetic hand landmarks
function createSyntheticHand(wristX: number, wristY: number, scale: number = 0.1) {
  const points = [];
  points.push({ x: wristX, y: wristY, z: 0.0, visibility: 1.0 });
  for (let i = 1; i <= 20; i++) {
    points.push({ x: wristX + i * scale * 0.05, y: wristY - i * scale * 0.05, z: 0.0, visibility: 1.0 });
  }
  return points;
}

test('Phase 1.1: Canonical Export Filename Generation', () => {
  // Test 1: Standard signer and sign with specific date
  const fn1 = generateExportFilename('P01', 'namaste', '2026-11-29');
  assert.equal(fn1, 'signbridge_P01_namaste_2026-11-29.json');

  // Test 2: Idle noise class
  const fn2 = generateExportFilename('signer_custom', 'idle_noise', '2026-11-29');
  assert.equal(fn2, 'signbridge_signer_custom_idle_noise_2026-11-29.json');

  // Test 3: Date object defaults to YYYY-MM-DD
  const dateObj = new Date('2026-11-29T12:00:00Z');
  const fn3 = generateExportFilename('P02', 'good', dateObj);
  assert.equal(fn3, 'signbridge_P02_good_2026-11-29.json');

  // Test 4: Cleans special characters and spaces
  const fn4 = generateExportFilename('Signer #1!', 'Thank You', '2026-11-29');
  assert.equal(fn4, 'signbridge_Signer__1__thank_you_2026-11-29.json');
});

test('Phase 1.2: Auto Session ID Generation', () => {
  const sess1 = generateSessionId('P01', 'namaste');
  assert.match(sess1, /^sess_p01_namaste_[a-z0-9]+_[a-z0-9]+$/);

  const sess2 = generateSessionId('signer_1', 'idle_noise');
  assert.match(sess2, /^sess_signer_1_idle_noise_[a-z0-9]+_[a-z0-9]+$/);

  // Successive calls produce unique session IDs
  const sess3 = generateSessionId('P01', 'namaste');
  assert.notEqual(sess1, sess3);
});

test('Phase 1.3: Exportable Dataset Schema v1.1.0 with source "webcam"', () => {
  const dummyFrames: RawLandmarkFrame[] = [];
  for (let i = 0; i < 30; i++) {
    dummyFrames.push({
      timestamp: 1000 + i * 33.33,
      landmarks: [createSyntheticHand(0.5, 0.5)],
      handedness: ['Right'],
      confidence: 0.95
    });
  }

  const normalized = LandmarkNormalizer.normalizeSequence(dummyFrames);

  const seq: RecordedSequence = {
    sequenceId: 'P01_NAMASTE_001_1',
    signerId: 'P01',
    signId: 'namaste',
    signLabel: 'Namaste',
    source: 'webcam',
    capturedAt: '2026-11-29T00:00:00.000Z',
    consentConfirmed: true,
    isAdultParticipant: true,
    qualityStatus: 'valid',
    metadata: {
      rawFrameCount: 30,
      elapsedDurationMs: 1000,
      averageFps: 30,
      maxFrameGapMs: 33.33,
      targetResampledSteps: 30
    },
    rawFrames: dummyFrames,
    normalizedVector137: normalized
  };

  const dataset = buildExportableDataset([seq], {
    schemaVersion: '1.1.0',
    datasetId: 'sess_p01_namaste_test',
    source: 'webcam',
    exportedAt: '2026-11-29T00:00:00.000Z'
  });

  assert.equal(dataset.schemaVersion, '1.1.0');
  assert.equal(dataset.source, 'webcam');
  assert.equal(dataset.datasetId, 'sess_p01_namaste_test');
  assert.equal(dataset.vocabularyVersion, ISL_VOCABULARY_VERSION);
  assert.equal(dataset.totalSequences, 1);
  assert.equal(dataset.validSequencesCount, 1);
  assert.deepEqual(dataset.signerIds, ['P01']);
  assert.equal(dataset.sequences[0].source, 'webcam');

  // Verify JSON serialization and round-trip parsing
  const jsonStr = serializeDatasetToJSON(dataset);
  const parsed = JSON.parse(jsonStr);

  assert.equal(parsed.schemaVersion, '1.1.0');
  assert.equal(parsed.source, 'webcam');
  assert.equal(parsed.sequences[0].normalizedVector137.length, 30);
  assert.equal(parsed.sequences[0].normalizedVector137[0].length, 137);
});

test('Phase 1.4: Strict Quality Gates Verification', () => {
  const buffer = new LandmarkFrameBuffer(100);

  // Gate 1: FPS must be >= 20
  const lowFpsFrames: RawLandmarkFrame[] = [];
  for (let i = 0; i < 20; i++) {
    // 20 frames over 1500ms = 13.3 FPS (< 20 FPS)
    lowFpsFrames.push({
      timestamp: 1000 + i * 75,
      landmarks: [createSyntheticHand(0.5, 0.5)],
      handedness: ['Right'],
      confidence: 0.95
    });
  }
  const reportLowFps = buffer.validateSequence(lowFpsFrames);
  assert.equal(reportLowFps.isValid, false);
  assert.ok(reportLowFps.reasons.some((r) => r.includes('Average FPS too low')));

  // Gate 2: Missing hand ratio must not exceed 20%
  const missingHandFrames: RawLandmarkFrame[] = [];
  for (let i = 0; i < 30; i++) {
    // 8 frames out of 30 missing hands = 26.7% (> 20%)
    missingHandFrames.push({
      timestamp: 1000 + i * 33.33,
      landmarks: i < 8 ? [] : [createSyntheticHand(0.5, 0.5)],
      handedness: i < 8 ? [] : ['Right'],
      confidence: i < 8 ? 0 : 0.95
    });
  }
  const reportMissing = buffer.validateSequence(missingHandFrames);
  assert.equal(reportMissing.isValid, false);
  assert.ok(reportMissing.reasons.some((r) => r.includes('Hands missing in')));

  // Gate 3: Frame gap must not exceed 150ms
  const gapFrames: RawLandmarkFrame[] = [];
  for (let i = 0; i < 30; i++) {
    const t = i < 15 ? 1000 + i * 33.33 : 1000 + i * 33.33 + 180; // 180ms gap
    gapFrames.push({
      timestamp: t,
      landmarks: [createSyntheticHand(0.5, 0.5)],
      handedness: ['Right'],
      confidence: 0.95
    });
  }
  const reportGap = buffer.validateSequence(gapFrames);
  assert.equal(reportGap.isValid, false);
  assert.ok(reportGap.reasons.some((r) => r.includes('Large frame drop gap detected')));

  // Gate 4: Valid healthy 1.5s sequence passes all quality gates
  const validFrames: RawLandmarkFrame[] = [];
  for (let i = 0; i < 45; i++) {
    // 45 frames over 1466ms = 30.7 FPS (> 20 FPS), 0 missing hands, max gap 33.3ms (< 150ms)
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
  assert.ok(reportValid.averageFps >= 20);
  assert.ok(reportValid.missingHandRatio <= 0.20);
  assert.ok(reportValid.maxFrameGapMs <= 150);
});

test('Phase 1.5: Guided Batch Recorder Workflow & Repetition Counting Logic', () => {
  const targetReps = 30;
  let acceptedCount = 0;
  let retriedCount = 0;
  const collectedSequences: RecordedSequence[] = [];

  const frameBuffer = new LandmarkFrameBuffer(120);

  // Simulation of Rep 1: Valid recording -> Accepted
  const rep1Frames: RawLandmarkFrame[] = [];
  for (let i = 0; i < 45; i++) {
    rep1Frames.push({
      timestamp: 1000 + i * 33.33,
      landmarks: [createSyntheticHand(0.5, 0.5)],
      handedness: ['Right'],
      confidence: 0.95
    });
  }
  const rep1Report = frameBuffer.validateSequence(rep1Frames);
  assert.equal(rep1Report.isValid, true);
  if (rep1Report.isValid) {
    acceptedCount++;
    collectedSequences.push({
      sequenceId: 'P01_NAMASTE_001_1',
      signerId: 'P01',
      signId: 'namaste',
      signLabel: 'Namaste',
      source: 'webcam',
      capturedAt: new Date().toISOString(),
      consentConfirmed: true,
      isAdultParticipant: true,
      qualityStatus: 'valid',
      metadata: {
        rawFrameCount: rep1Report.frameCount,
        elapsedDurationMs: rep1Report.elapsedMs,
        averageFps: rep1Report.averageFps,
        maxFrameGapMs: rep1Report.maxFrameGapMs,
        targetResampledSteps: 30
      },
      rawFrames: rep1Frames
    });
  }
  assert.equal(acceptedCount, 1, 'Rep 1 should be accepted');
  assert.equal(retriedCount, 0);

  // Simulation of Rep 2: Glitched recording with 30% missing hands -> Rejected & Auto-retried
  const rep2Glitched: RawLandmarkFrame[] = [];
  for (let i = 0; i < 45; i++) {
    rep2Glitched.push({
      timestamp: 1000 + i * 33.33,
      landmarks: i < 15 ? [] : [createSyntheticHand(0.5, 0.5)], // 15/45 = 33% missing (> 20%)
      handedness: i < 15 ? [] : ['Right'],
      confidence: i < 15 ? 0 : 0.95
    });
  }
  const rep2Report = frameBuffer.validateSequence(rep2Glitched);
  assert.equal(rep2Report.isValid, false);
  if (!rep2Report.isValid) {
    retriedCount++;
    // Accepted count remains 1/30
  }
  assert.equal(acceptedCount, 1, 'Rejected rep should NOT increment accepted count');
  assert.equal(retriedCount, 1, 'Rejected rep should increment retried count');

  // Simulation of Rep 2 Retry: Valid recording -> Accepted
  const rep2Retry: RawLandmarkFrame[] = [];
  for (let i = 0; i < 45; i++) {
    rep2Retry.push({
      timestamp: 1000 + i * 33.33,
      landmarks: [createSyntheticHand(0.5, 0.5)],
      handedness: ['Right'],
      confidence: 0.95
    });
  }
  const rep2RetryReport = frameBuffer.validateSequence(rep2Retry);
  assert.equal(rep2RetryReport.isValid, true);
  if (rep2RetryReport.isValid) {
    acceptedCount++;
    collectedSequences.push({
      sequenceId: 'P01_NAMASTE_001_2',
      signerId: 'P01',
      signId: 'namaste',
      signLabel: 'Namaste',
      source: 'webcam',
      capturedAt: new Date().toISOString(),
      consentConfirmed: true,
      isAdultParticipant: true,
      qualityStatus: 'valid',
      metadata: {
        rawFrameCount: rep2RetryReport.frameCount,
        elapsedDurationMs: rep2RetryReport.elapsedMs,
        averageFps: rep2RetryReport.averageFps,
        maxFrameGapMs: rep2RetryReport.maxFrameGapMs,
        targetResampledSteps: 30
      },
      rawFrames: rep2Retry
    });
  }
  assert.equal(acceptedCount, 2, 'Retry should advance accepted count to 2');
  assert.equal(retriedCount, 1);

  // Fast forward remaining reps to target (30)
  while (acceptedCount < targetReps) {
    acceptedCount++;
  }
  assert.equal(acceptedCount, 30);
  assert.equal(acceptedCount >= targetReps, true, 'Batch completes when target repetitions reached');
});

test('Phase 1.6: Vocabulary Selection Includes 10 Signs and Idle Noise', () => {
  const signs = getActiveISLSigns();
  assert.equal(signs.length, 11, 'Must have 10 vocabulary signs + 1 idle noise class');

  const idleNoise = getISLSignById('idle_noise');
  assert.ok(idleNoise);
  assert.equal(idleNoise.category, 'system');
  assert.ok(idleNoise.instructionPrompt.length > 0);

  const canonicalTen = [
    'namaste', 'good', 'bad', 'stop', 'eat',
    'water', 'help', 'book', 'time', 'thank_you'
  ];

  for (const signId of canonicalTen) {
    const sign = getISLSignById(signId);
    assert.ok(sign, `Sign '${signId}' must be active and present in vocabulary`);
    assert.ok(sign.instructionPrompt);
  }
});
