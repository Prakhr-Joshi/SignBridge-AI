import { test } from 'vitest';
import assert from 'node:assert/strict';

import { 
  LandmarkNormalizer, 
  FEATURE_VECTOR_DIMENSION, 
  FEATURE_SCHEMA_VERSION 
} from '../src/services/ai/landmark-normalizer';

import { 
  DatasetPartitioner, 
  DatasetAuditReport, 
  SignerDisjointPartition 
} from '../src/services/ai/dataset-partitioner';

import { 
  ISL_VOCABULARY, 
  ISL_VOCABULARY_VERSION 
} from '../src/config/isl-vocabulary';

import { 
  RawLandmarkFrame, 
  LandmarkPoint, 
  ExportableDatasetSchema, 
  RecordedSequence 
} from '../src/services/ai/types';

// Helper to generate synthetic hand landmarks
function makeHand(wx: number, wy: number, scale: number = 0.1): LandmarkPoint[] {
  const pts: LandmarkPoint[] = [];
  pts.push({ x: wx, y: wy, z: 0.0, visibility: 1.0 }); // 0: Wrist
  for (let i = 1; i <= 4; i++) pts.push({ x: wx + i * scale * 0.2, y: wy - i * scale * 0.1, z: 0.0, visibility: 1.0 }); // 1-4: Thumb
  for (let i = 1; i <= 4; i++) pts.push({ x: wx + scale * 0.2, y: wy - i * scale * 0.25, z: 0.0, visibility: 1.0 }); // 5-8: Index
  for (let i = 1; i <= 4; i++) pts.push({ x: wx, y: wy - i * scale * 0.28, z: 0.0, visibility: 1.0 }); // 9-12: Middle
  for (let i = 1; i <= 4; i++) pts.push({ x: wx - scale * 0.2, y: wy - i * scale * 0.25, z: 0.0, visibility: 1.0 }); // 13-16: Ring
  for (let i = 1; i <= 4; i++) pts.push({ x: wx - scale * 0.4, y: wy - i * scale * 0.2, z: 0.0, visibility: 1.0 }); // 17-20: Pinky
  return pts;
}

function makeMockSequence(id: string, signer: string, signId: string, status: 'valid' | 'rejected' = 'valid'): RecordedSequence {
  const frames: RawLandmarkFrame[] = [];
  for (let f = 0; f < 30; f++) {
    frames.push({
      timestamp: 1000 + f * 33.33,
      landmarks: [makeHand(0.4, 0.5), makeHand(0.6, 0.5)],
      handedness: ['Right', 'Left'],
      confidence: 0.95
    });
  }

  const norm = LandmarkNormalizer.normalizeSequence(frames);

  return {
    sequenceId: id,
    signerId: signer,
    signId,
    signLabel: signId.toUpperCase(),
    capturedAt: new Date().toISOString(),
    consentConfirmed: true,
    isAdultParticipant: true,
    qualityStatus: status,
    metadata: {
      rawFrameCount: 30,
      elapsedDurationMs: 1000,
      averageFps: 30,
      maxFrameGapMs: 33.3,
      targetResampledSteps: 30
    },
    rawFrames: frames,
    normalizedVector137: norm
  };
}

test('Pipeline Phase 3.1: Feature Vector Dimension & Ordering Exactness', () => {
  assert.equal(FEATURE_VECTOR_DIMENSION, 137);
  assert.equal(FEATURE_SCHEMA_VERSION, '137D-CANONICAL-V1');

  const frame: RawLandmarkFrame = {
    timestamp: 1000,
    landmarks: [makeHand(0.35, 0.55), makeHand(0.65, 0.55)],
    handedness: ['Right', 'Left'],
    confidence: 0.98
  };

  const vec = LandmarkNormalizer.normalizeFrame(frame);
  assert.equal(vec.length, 137);

  // Check no NaNs, Infinities, or undefined
  for (let i = 0; i < 137; i++) {
    assert.ok(Number.isFinite(vec[i]), `Feature at index ${i} is not finite: ${vec[i]}`);
  }

  // Right hand wrist origin must be zeroed
  assert.equal(vec[0], 0);
  assert.equal(vec[1], 0);
  assert.equal(vec[2], 0);

  // Left hand wrist origin must be zeroed
  assert.equal(vec[63], 0);
  assert.equal(vec[64], 0);
  assert.equal(vec[65], 0);

  // Presence flags
  assert.equal(vec[126], 1.0); // right present
  assert.equal(vec[127], 1.0); // left present

  // Screen wrist coords
  assert.ok(Math.abs(vec[128] - 0.35) < 1e-4);
  assert.ok(Math.abs(vec[129] - 0.55) < 1e-4);
  assert.ok(Math.abs(vec[130] - 0.65) < 1e-4);
  assert.ok(Math.abs(vec[131] - 0.55) < 1e-4);

  // Inter-hand distance must be positive
  assert.ok(vec[135] > 0, 'Wrist distance must be positive');
  assert.ok(vec[136] > 0, 'Index tip distance must be positive');
});

test('Pipeline Phase 3.2: Missing-Hand Masking & Numerical Zero Padding', () => {
  // Case A: Left Hand Missing (One-handed sign)
  const frameRightOnly: RawLandmarkFrame = {
    timestamp: 1000,
    landmarks: [makeHand(0.5, 0.5)],
    handedness: ['Right'],
    confidence: 0.95
  };
  const vecR = LandmarkNormalizer.normalizeFrame(frameRightOnly);
  assert.equal(vecR[126], 1.0); // Right hand present
  assert.equal(vecR[127], 0.0); // Left hand absent

  // Left hand coordinates must be strictly 0.0
  for (let i = 63; i <= 125; i++) {
    assert.equal(vecR[i], 0.0);
  }
  // Inter-hand features must be strictly 0.0
  for (let i = 132; i <= 136; i++) {
    assert.equal(vecR[i], 0.0);
  }

  // Case B: Both Hands Missing
  const frameNoHands: RawLandmarkFrame = {
    timestamp: 1000,
    landmarks: [],
    handedness: [],
    confidence: 0.0
  };
  const vecNone = LandmarkNormalizer.normalizeFrame(frameNoHands);
  for (let i = 0; i < 137; i++) {
    assert.equal(vecNone[i], 0.0);
  }
});

test('Pipeline Phase 1: Dataset Audit Logic on Incomplete / Empty Data', () => {
  // Test with null
  const auditNull = DatasetPartitioner.auditDataset(null);
  assert.equal(auditNull.isDatasetReadyForTraining, false);
  assert.ok(auditNull.blockingReasons.length > 0);

  // Test with empty sequences
  const auditEmpty = DatasetPartitioner.auditDataset({
    schemaVersion: '1.0.0',
    vocabularyVersion: ISL_VOCABULARY_VERSION,
    totalSequences: 0,
    sequences: []
  });
  assert.equal(auditEmpty.isDatasetReadyForTraining, false);
  assert.ok(auditEmpty.blockingReasons.some((r) => r.includes('0 recorded sequences')));

  // Test with single signer and missing classes
  const singleSignerSeq = makeMockSequence('P01_NAM_001', 'P01', 'namaste');
  const auditSingle = DatasetPartitioner.auditDataset({
    schemaVersion: '1.0.0',
    vocabularyVersion: ISL_VOCABULARY_VERSION,
    totalSequences: 1,
    sequences: [singleSignerSeq]
  });
  assert.equal(auditSingle.isDatasetReadyForTraining, false);
  assert.ok(auditSingle.blockingReasons.some((r) => r.includes('Insufficient signer diversity')));
  assert.ok(auditSingle.blockingReasons.some((r) => r.includes('Missing vocabulary classes')));
});

test('Pipeline Phase 2: Signer-Disjoint Partitioning & Leakage Prevention', () => {
  const sequences: RecordedSequence[] = [];
  const signers = ['P01', 'P02', 'P03', 'P04', 'P05'];
  const classes = ISL_VOCABULARY.map((s) => s.id);

  // Generate synthetic multi-signer dataset
  signers.forEach((s) => {
    classes.forEach((c) => {
      for (let rep = 1; rep <= 2; rep++) {
        sequences.push(makeMockSequence(`${s}_${c}_${rep}`, s, c, 'valid'));
      }
    });
  });

  const dataset: ExportableDatasetSchema = {
    schemaVersion: '1.0.0',
    datasetId: 'TEST_MULTI_SIGNER',
    vocabularyVersion: ISL_VOCABULARY_VERSION,
    exportedAt: new Date().toISOString(),
    totalSequences: sequences.length,
    validSequencesCount: sequences.length,
    signerIds: signers,
    classCounts: {},
    sequences
  };

  // Attempt partition with signer leakage (P01 in both train and test)
  assert.throws(
    () => {
      DatasetPartitioner.partitionBySigner(dataset, {
        trainSigners: ['P01', 'P02'],
        valSigners: ['P03'],
        testSigners: ['P01', 'P04'] // Leakage!
      });
    },
    /Signer leakage detected/,
    'Should throw error when same signer is placed in multiple splits'
  );

  // Valid Signer-Disjoint Partition
  const partition = DatasetPartitioner.partitionBySigner(dataset, {
    trainSigners: ['P01', 'P02', 'P03'], // 3 signers = 60%
    valSigners: ['P04'],                 // 1 signer  = 20%
    testSigners: ['P05']                  // 1 signer  = 20%
  });

  // Verify non-overlapping signer sets
  const trainSignersInSplit = new Set(partition.trainSequences.map((s) => s.signerId));
  const valSignersInSplit = new Set(partition.valSequences.map((s) => s.signerId));
  const testSignersInSplit = new Set(partition.testSequences.map((s) => s.signerId));

  for (const s of trainSignersInSplit) {
    assert.equal(valSignersInSplit.has(s), false, `Signer ${s} leaked into validation set`);
    assert.equal(testSignersInSplit.has(s), false, `Signer ${s} leaked into test set`);
  }

  for (const s of valSignersInSplit) {
    assert.equal(testSignersInSplit.has(s), false, `Signer ${s} leaked into test set`);
  }

  assert.equal(partition.trainSequences.length, 3 * 11 * 2); // 66 sequences
  assert.equal(partition.valSequences.length, 1 * 11 * 2);   // 22 sequences
  assert.equal(partition.testSequences.length, 1 * 11 * 2);  // 22 sequences
});
