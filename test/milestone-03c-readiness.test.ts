import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { execSync } from 'node:child_process';

import { 
  DatasetPartitioner, 
  DatasetAuditReport 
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

import { LandmarkNormalizer } from '../src/services/ai/landmark-normalizer';
import { buildExportableDataset, serializeDatasetToJSON } from '../src/services/ai/dataset-exporter';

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

function createSyntheticSequence(
  id: string,
  signer: string,
  signId: string,
  featureDim: number = 137,
  timeSteps: number = 30
): RecordedSequence {
  const frames: RawLandmarkFrame[] = [];
  for (let f = 0; f < timeSteps; f++) {
    frames.push({
      timestamp: 1000 + f * 33.33,
      landmarks: [makeHand(0.4, 0.5), makeHand(0.6, 0.5)],
      handedness: ['Right', 'Left'],
      confidence: 0.95
    });
  }

  // Generate normalized features
  let norm = LandmarkNormalizer.normalizeSequence(frames);
  if (featureDim !== 137) {
    // Deliberately corrupt feature dimension for testing
    norm = norm.map((step) => step.slice(0, featureDim));
  }

  return {
    sequenceId: id,
    signerId: signer,
    signId,
    signLabel: signId.toUpperCase(),
    capturedAt: new Date().toISOString(),
    consentConfirmed: true,
    isAdultParticipant: true,
    qualityStatus: 'valid',
    metadata: {
      rawFrameCount: timeSteps,
      elapsedDurationMs: 1000,
      averageFps: 30,
      maxFrameGapMs: 33.3,
      targetResampledSteps: timeSteps
    },
    rawFrames: frames,
    normalizedVector137: norm
  };
}

test('Milestone 03C.2 Verification 1: Browser export function builds exact JSON OBJECT root', () => {
  const seq1 = createSyntheticSequence('P01_NAMASTE_001', 'P01', 'namaste');
  const seq2 = createSyntheticSequence('P01_GOOD_001', 'P01', 'good');
  
  // Exercise the exact shared export function
  const dataset: ExportableDatasetSchema = buildExportableDataset([seq1, seq2], {
    datasetId: 'TEST_DATASET_ROOT_CHECK',
    exportedAt: '2026-11-18T18:00:00.000Z'
  });

  const jsonStr = serializeDatasetToJSON(dataset);
  const parsed = JSON.parse(jsonStr);

  // 1. Root must be a JSON object, NOT an array
  assert.equal(typeof parsed, 'object');
  assert.equal(Array.isArray(parsed), false);

  // 2. Exact root-level fields
  const rootKeys = Object.keys(parsed).sort();
  const expectedKeys = [
    'classCounts',
    'datasetId',
    'exportedAt',
    'schemaVersion',
    'sequences',
    'signerIds',
    'totalSequences',
    'validSequencesCount',
    'vocabularyVersion'
  ].sort();
  assert.deepEqual(rootKeys, expectedKeys);

  // 3. Metadata and signer IDs stored at root level
  assert.equal(parsed.schemaVersion, '1.0.0');
  assert.equal(parsed.datasetId, 'TEST_DATASET_ROOT_CHECK');
  assert.equal(parsed.vocabularyVersion, ISL_VOCABULARY_VERSION);
  assert.equal(parsed.totalSequences, 2);
  assert.equal(parsed.validSequencesCount, 2);
  assert.deepEqual(parsed.signerIds, ['P01']);
  assert.deepEqual(parsed.classCounts, { namaste: 1, good: 1 });

  // 4. Individual sequences stored inside sequences array
  assert.equal(Array.isArray(parsed.sequences), true);
  assert.equal(parsed.sequences.length, 2);
  assert.equal(parsed.sequences[0].sequenceId, 'P01_NAMASTE_001');
  assert.equal(parsed.sequences[0].signerId, 'P01');
  assert.equal(parsed.sequences[0].signId, 'namaste');
  assert.equal(parsed.sequences[0].consentConfirmed, true);
  assert.equal(parsed.sequences[0].isAdultParticipant, true);
  assert.ok(parsed.sequences[0].capturedAt);
  assert.equal(parsed.sequences[0].rawFrames.length, 30);
  assert.equal(parsed.sequences[0].normalizedVector137.length, 30);
  assert.equal(parsed.sequences[0].normalizedVector137[0].length, 137);
});

test('Milestone 03C.2 Verification 2: Full multi-signer dataset passes TS audit with 0 blocking reasons', () => {
  const sequences: RecordedSequence[] = [];
  const signers = ['P01', 'P02', 'P03', 'P04', 'P05'];
  
  // 5 signers x 11 classes x 2 reps = 110 sequences
  let counter = 1;
  for (const signer of signers) {
    for (const sign of ISL_VOCABULARY) {
      for (let rep = 0; rep < 2; rep++) {
        sequences.push(createSyntheticSequence(`SEQ_${counter++}`, signer, sign.id, 137, 30));
      }
    }
  }

  const dataset = buildExportableDataset(sequences, { datasetId: 'REAL_PILOT_MOCK_AUDIT' });
  const report: DatasetAuditReport = DatasetPartitioner.auditDataset(dataset);

  assert.equal(report.isDatasetReadyForTraining, true);
  assert.equal(report.blockingReasons.length, 0);
  assert.equal(report.validSequencesCount, 110);
  assert.equal(report.signerCount, 5);
  assert.equal(report.classCount, 11);
  assert.equal(report.missingClasses.length, 0);
});

test('Milestone 03C.2 Verification 3: Rejection rules for invalid dimensions, duplicates, unknown classes', () => {
  // Invalid 136D dimension
  const badDimSeq = createSyntheticSequence('SEQ_136', 'P01', 'namaste', 136, 30);
  const badDimDataset = buildExportableDataset([badDimSeq]);
  const repDim = DatasetPartitioner.auditDataset(badDimDataset);
  assert.ok(repDim.blockingReasons.some((r) => r.includes('feature dimensions at timestep 0 (136) != 137')));

  // Duplicate sequence ID
  const dup1 = createSyntheticSequence('DUP_ID', 'P01', 'namaste');
  const dup2 = createSyntheticSequence('DUP_ID', 'P02', 'good');
  const dupDataset = buildExportableDataset([dup1, dup2]);
  const repDup = DatasetPartitioner.auditDataset(dupDataset);
  assert.ok(repDup.blockingReasons.some((r) => r.includes("Duplicate sequence ID found: 'DUP_ID'")));

  // Unknown class
  const unknownClassSeq = createSyntheticSequence('UNKNOWN_CLASS_SEQ', 'P01', 'nonexistent_sign');
  const unknownDataset = buildExportableDataset([unknownClassSeq]);
  const repUnknown = DatasetPartitioner.auditDataset(unknownDataset);
  assert.ok(repUnknown.blockingReasons.some((r) => r.includes("unrecognized signId: 'nonexistent_sign'")));

  // Missing signer ID
  const noSignerSeq = createSyntheticSequence('NO_SIGNER_SEQ', '', 'namaste');
  const noSignerDataset = buildExportableDataset([noSignerSeq]);
  const repNoSigner = DatasetPartitioner.auditDataset(noSignerDataset);
  assert.ok(repNoSigner.blockingReasons.some((r) => r.includes('missing a required signerId')));

  // Test fixture quarantine
  const fixtureSeq = createSyntheticSequence('FIXTURE_SEQ', 'TEST_FIXTURE_P99', 'namaste');
  const fixtureDataset = buildExportableDataset([fixtureSeq], { datasetId: 'TEST_FIXTURE_DO_NOT_USE' });
  const repFixture = DatasetPartitioner.auditDataset(fixtureDataset);
  assert.ok(repFixture.blockingReasons.some((r) => r.includes('TEST_FIXTURE_DO_NOT_USE')));
  assert.ok(repFixture.blockingReasons.some((r) => r.includes('TEST_FIXTURE_P99')));
});

test('Milestone 03C.2 Verification 4: End-to-end Python audit on exported JSON file', () => {
  const fixturesDir = path.resolve(__dirname, 'fixtures');
  if (!fs.existsSync(fixturesDir)) {
    fs.mkdirSync(fixturesDir, { recursive: true });
  }

  // 1. Build a synthetic 110-sequence dataset across P01-P05 using the exact exporter
  const sequences: RecordedSequence[] = [];
  const signers = ['P01', 'P02', 'P03', 'P04', 'P05'];
  let counter = 1;
  for (const signer of signers) {
    for (const sign of ISL_VOCABULARY) {
      for (let rep = 0; rep < 2; rep++) {
        sequences.push(createSyntheticSequence(`E2E_SEQ_${counter++}`, signer, sign.id, 137, 30));
      }
    }
  }

  const dataset = buildExportableDataset(sequences, { datasetId: 'E2E_EXPORT_AUDIT_VERIFICATION' });
  const jsonContent = serializeDatasetToJSON(dataset);

  const testFilePath = path.join(fixturesDir, 'temp_test_export_for_python.json');
  fs.writeFileSync(testFilePath, jsonContent, 'utf-8');

  try {
    // 2. Invoke python scripts/train_classifier.py --dataset ... --audit-only
    const scriptPath = path.resolve(__dirname, '../scripts/train_classifier.py');
    const cmd = `python "${scriptPath}" --dataset "${testFilePath}" --audit-only`;
    const output = execSync(cmd, { encoding: 'utf-8' });

    assert.ok(output.includes('Dataset Ready For Training: YES'), 'Python did not report Ready: YES');
    assert.ok(output.includes('Total Sequences: 110'), 'Python did not find 110 sequences');
    assert.ok(output.includes('Valid Sequences: 110'), 'Python did not find 110 valid sequences');
    assert.ok(output.includes('Classes Found: 11 of 11'), 'Python did not find 11 classes');
    assert.ok(output.includes('Phase 1 Passed.'), 'Python audit did not pass Phase 1');
  } finally {
    // Clean up temporary test file
    if (fs.existsSync(testFilePath)) {
      fs.unlinkSync(testFilePath);
    }
  }
});

test('Milestone 03C.2 Verification 5: Python audit script rejects invalid schemas, 136D, duplicates, unknown classes, test fixtures', () => {
  const fixturesDir = path.resolve(__dirname, 'fixtures');
  const scriptPath = path.resolve(__dirname, '../scripts/train_classifier.py');

  const runPythonAudit = (datasetObj: any): { exitCode: number; output: string } => {
    const tempFile = path.join(fixturesDir, `temp_test_${Date.now()}_${Math.random().toString(36).substring(7)}.json`);
    fs.writeFileSync(tempFile, JSON.stringify(datasetObj, null, 2), 'utf-8');
    try {
      const output = execSync(`python "${scriptPath}" --dataset "${tempFile}" --audit-only`, { 
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe']
      });
      return { exitCode: 0, output };
    } catch (err: any) {
      return { exitCode: err.status ?? 1, output: err.stdout?.toString() || err.message };
    } finally {
      if (fs.existsSync(tempFile)) {
        fs.unlinkSync(tempFile);
      }
    }
  };

  // 1. Invalid feature dimension (136D)
  const badDimSeq = createSyntheticSequence('P01_NAMASTE_001', 'P01', 'namaste', 136, 30);
  const badDimDataset = buildExportableDataset([badDimSeq]);
  const resDim = runPythonAudit(badDimDataset);
  assert.equal(resDim.exitCode, 1);
  assert.ok(resDim.output.includes('136 features at step 0 (expected 137)'));

  // 2. Duplicate sequence IDs
  const dup1 = createSyntheticSequence('DUP_SEQ_ID', 'P01', 'namaste');
  const dup2 = createSyntheticSequence('DUP_SEQ_ID', 'P02', 'good');
  const dupDataset = buildExportableDataset([dup1, dup2]);
  const resDup = runPythonAudit(dupDataset);
  assert.equal(resDup.exitCode, 1);
  assert.ok(resDup.output.includes("Duplicate sequence_id: 'DUP_SEQ_ID'"));

  // 3. Unknown class ID
  const unknownSeq = createSyntheticSequence('UNKNOWN_SEQ', 'P01', 'invented_sign');
  const unknownDataset = buildExportableDataset([unknownSeq]);
  const resUnknown = runPythonAudit(unknownDataset);
  assert.equal(resUnknown.exitCode, 1);
  assert.ok(resUnknown.output.includes("unrecognized signId: 'invented_sign'"));

  // 4. Missing signer ID
  const noSignerSeq = createSyntheticSequence('NO_SIGNER_SEQ', '', 'namaste');
  const noSignerDataset = buildExportableDataset([noSignerSeq]);
  const resNoSigner = runPythonAudit(noSignerDataset);
  assert.equal(resNoSigner.exitCode, 1);
  assert.ok(resNoSigner.output.includes('missing a required signerId'));

  // 5. Test fixture rejection
  const fixtureSeq = createSyntheticSequence('FIXTURE_SEQ', 'TEST_FIXTURE_P99', 'namaste');
  const fixtureDataset = buildExportableDataset([fixtureSeq], { datasetId: 'TEST_FIXTURE_DO_NOT_USE' });
  const resFixture = runPythonAudit(fixtureDataset);
  assert.equal(resFixture.exitCode, 1);
  assert.ok(resFixture.output.includes("flagged as a test fixture"));
  assert.ok(resFixture.output.includes("belongs to test fixture signer"));
});

