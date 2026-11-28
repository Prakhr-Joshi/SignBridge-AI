import { test } from 'vitest';
import assert from 'node:assert/strict';

import { 
  KnnSequenceClassifier, 
  KNN_DEFAULTS 
} from '../src/services/ai/knn-classifier';

import { 
  classifierManager 
} from '../src/services/ai/classifier-manager';

import { 
  CLASSIFIER_CONFIG 
} from '../src/config/classifier-config';

import { 
  ISL_VOCABULARY, 
  getActiveISLSigns, 
  getISLSignById 
} from '../src/config/isl-vocabulary';

import { 
  RecordedSequence, 
  ExportableDatasetSchema 
} from '../src/services/ai/types';

import { 
  LandmarkNormalizer 
} from '../src/services/ai/landmark-normalizer';

// Helper to create synthetic 30-frame landmark sequences with distinct spatial signatures
function createSyntheticSequence(
  seqId: string,
  signerId: string,
  signId: string,
  xOffset: number = 0.5,
  yOffset: number = 0.5,
  scale: number = 0.1
): RecordedSequence {
  const rawFrames = [];
  for (let t = 0; t < 30; t++) {
    const points = [];
    // Landmark 0: Wrist
    points.push({ x: xOffset + Math.sin(t * 0.1) * 0.02, y: yOffset + Math.cos(t * 0.1) * 0.02, z: 0.0, visibility: 1.0 });
    // Landmarks 1-20
    for (let i = 1; i <= 20; i++) {
      points.push({
        x: xOffset + i * scale * 0.05 + (t * 0.001),
        y: yOffset - i * scale * 0.05,
        z: 0.0,
        visibility: 1.0
      });
    }

    rawFrames.push({
      timestamp: 1000 + t * 33.33,
      landmarks: [points],
      handedness: ['Right'],
      confidence: 0.95
    });
  }

  const norm = LandmarkNormalizer.normalizeSequence(rawFrames);
  const signDef = getISLSignById(signId) || { label: signId };

  return {
    sequenceId: seqId,
    signerId,
    signId,
    signLabel: signDef.label,
    source: 'webcam',
    capturedAt: new Date().toISOString(),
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
    rawFrames,
    normalizedVector137: norm
  };
}

test('k-NN 1: Distance calculation, vector flattening, and parameters', () => {
  const classifier = new KnnSequenceClassifier({ k: 5, maxDistance: 30.0 });
  assert.equal(classifier.getK(), 5);
  assert.equal(classifier.getMaxDistance(), 30.0);
  assert.equal(classifier.getStatus(), 'model_unavailable');
  assert.equal(classifier.isReady(), false);

  // Flattening check
  const dummyWindow = Array.from({ length: 30 }, () => new Float32Array(137).fill(1.5));
  const flat = KnnSequenceClassifier.flattenWindow(dummyWindow);
  assert.equal(flat.length, 4110);
  assert.equal(flat[0], 1.5);
  assert.equal(flat[4109], 1.5);

  // Euclidean distance check
  const flatA = new Float32Array(4110).fill(1.0);
  const flatB = new Float32Array(4110).fill(2.0);
  // sqrt(4110 * (2 - 1)^2) = sqrt(4110) ≈ 64.109
  const dist = KnnSequenceClassifier.euclideanDistance(flatA, flatB);
  assert.ok(Math.abs(dist - Math.sqrt(4110)) < 1e-4);
});

test('k-NN 2: Canonical vocabulary grounding (rejects non-canonical signs)', () => {
  const classifier = new KnnSequenceClassifier();

  // 1. Valid canonical sign: namaste
  const validSeq = createSyntheticSequence('P01_NAMASTE_001', 'P01', 'namaste');
  const addedValid = classifier.addSample(validSeq);
  assert.equal(addedValid, true);
  assert.equal(classifier.getSampleCount(), 1);
  assert.equal(classifier.isReady(), true);

  // 2. Invalid hallucinated sign: drink (not in our 10 verified signs)
  const invalidSeq = createSyntheticSequence('P01_DRINK_001', 'P01', 'drink');
  const addedInvalid = classifier.addSample(invalidSeq);
  assert.equal(addedInvalid, false, 'Should reject signs not in canonical isl-vocabulary.ts');
  assert.equal(classifier.getSampleCount(), 1);

  // 3. System negative class: idle_noise
  const idleSeq = createSyntheticSequence('P01_IDLE_001', 'P01', 'idle_noise');
  const addedIdle = classifier.addSample(idleSeq);
  assert.equal(addedIdle, true, 'idle_noise is a valid canonical class');
  assert.equal(classifier.getSampleCount(), 2);
});

test('k-NN 3: Unknown input rejection via maxDistance cutoff and idle_noise', async () => {
  const classifier = new KnnSequenceClassifier({ k: 1, maxDistance: 10.0 });
  const sample = createSyntheticSequence('P01_GOOD_001', 'P01', 'good', 0.5, 0.5);
  classifier.addSample(sample);

  // Query A: Near reference sample -> Predicted correctly
  const closeWindow = Array.from({ length: 30 }, (_, i) => new Float32Array(sample.normalizedVector137![i]));
  const predClose = await classifier.predict(closeWindow);
  assert.ok(predClose);
  assert.equal(predClose.signId, 'good');
  assert.equal(predClose.calibrated, true);
  assert.ok(predClose.confidence > 0.5);

  // Query B: Far off in feature space -> Distance cutoff rejects as unknown
  const farWindow = Array.from({ length: 30 }, () => new Float32Array(137).fill(50.0));
  const predFar = await classifier.predict(farWindow);
  assert.ok(predFar);
  assert.equal(predFar.signId, 'idle_noise');
  assert.equal(predFar.signLabel, 'No sign detected');
  assert.equal(predFar.calibrated, false);
  assert.equal(predFar.confidence, 0.0);
});

test('k-NN 4: Leave-One-Signer-Out (LOSO) Evaluation across multiple classes', async () => {
  const classes = ['namaste', 'good', 'bad', 'stop', 'idle_noise'];
  const classifier = new KnnSequenceClassifier({ k: 1, maxDistance: 50.0 });

  // Train on Signer P01 (with class-specific coordinates)
  for (let cIdx = 0; cIdx < classes.length; cIdx++) {
    const c = classes[cIdx];
    const xCoord = 0.2 + cIdx * 0.15;
    for (let rep = 1; rep <= 3; rep++) {
      const trainSeq = createSyntheticSequence(
        `P01_${c.toUpperCase()}_00${rep}`,
        'P01',
        c,
        xCoord,
        0.5
      );
      classifier.addSample(trainSeq);
    }
  }

  assert.equal(classifier.getSampleCount(), 15);
  assert.deepEqual(classifier.getSigners(), ['P01']);

  // Evaluate on Held-Out Signer P02 (strictly never seen in training)
  const yTrue: string[] = [];
  const yPred: string[] = [];
  const matrix: Record<string, Record<string, number>> = {};
  for (const c1 of classes) {
    matrix[c1] = {};
    for (const c2 of classes) {
      matrix[c1][c2] = 0;
    }
  }

  for (let cIdx = 0; cIdx < classes.length; cIdx++) {
    const c = classes[cIdx];
    const xCoord = 0.2 + cIdx * 0.15 + 0.01; // realistic signer variation
    for (let rep = 1; rep <= 2; rep++) {
      const testSeq = createSyntheticSequence(
        `P02_${c.toUpperCase()}_00${rep}`,
        'P02',
        c,
        xCoord,
        0.5
      );

      const featureWindow = testSeq.normalizedVector137!.map((arr) => new Float32Array(arr));
      const res = await classifier.predict(featureWindow);

      yTrue.push(c);
      yPred.push(res ? res.signId : 'unknown');
      if (res && matrix[c][res.signId] !== undefined) {
        matrix[c][res.signId]++;
      }
    }
  }

  // Calculate metrics
  const total = yTrue.length;
  const correct = yTrue.filter((t, i) => t === yPred[i]).length;
  const accuracy = correct / total;

  assert.equal(total, 10);
  assert.equal(accuracy, 1.0, 'LOSO evaluation should attain 100% on separated clusters');

  // Verify confusion matrix diagonal has all samples
  for (const c of classes) {
    assert.equal(matrix[c][c], 2, `Class ${c} should have 2 true positives`);
  }
});

test('k-NN 5: Leave-One-Session-Out Evaluation for Single-Signer Dataset', async () => {
  const classifier = new KnnSequenceClassifier({ k: 1, maxDistance: 50.0 });

  // Simulate single signer P01 with 2 sessions: Session 1 (Train) and Session 2 (Held-Out Test)
  const signId = 'namaste';

  // Session 1: Reps 1, 2, 3
  const seq1 = createSyntheticSequence('P01_NAMASTE_SESS1_1', 'P01', signId, 0.4, 0.5);
  const seq2 = createSyntheticSequence('P01_NAMASTE_SESS1_2', 'P01', signId, 0.4, 0.5);
  const seq3 = createSyntheticSequence('P01_NAMASTE_SESS1_3', 'P01', signId, 0.4, 0.5);

  classifier.addSample(seq1);
  classifier.addSample(seq2);
  classifier.addSample(seq3);

  // Session 2: Rep 1 (Held-out session)
  const heldOutSessionSeq = createSyntheticSequence('P01_NAMASTE_SESS2_1', 'P01', signId, 0.41, 0.5);
  const featureWindow = heldOutSessionSeq.normalizedVector137!.map((arr) => new Float32Array(arr));

  const pred = await classifier.predict(featureWindow);
  assert.ok(pred);
  assert.equal(pred.signId, 'namaste');
  assert.equal(pred.calibrated, true);
});

test('k-NN 6: Classifier Selector & Honest Fallback Status', () => {
  // 1. Default classifier is knn
  assert.equal(CLASSIFIER_CONFIG.defaultClassifier, 'knn');
  assert.equal(classifierManager.getActiveType(), 'knn');

  // 2. Switch to onnx
  classifierManager.setActiveType('onnx');
  assert.equal(classifierManager.getActiveType(), 'onnx');
  assert.equal(classifierManager.getActiveClassifier().id, 'isl-temporal-1d-cnn');
  assert.equal(classifierManager.isReady(), false, 'ONNX without loaded weights is not ready');
  assert.equal(classifierManager.getStatus(), 'model_unavailable');

  // 3. Switch back to knn
  classifierManager.setActiveType('knn');
  assert.equal(classifierManager.getActiveType(), 'knn');
  assert.equal(classifierManager.getActiveClassifier().id, 'knn-sequence-classifier');
});

test('k-NN 7: Ingestion of compact knn_samples.json schema and missing file error handling', async () => {
  const classifier = new KnnSequenceClassifier();

  // Test 1: Missing file handling
  const loadResult = await classifier.loadModel('/non_existent_file_path.json');
  assert.equal(loadResult, false);
  assert.equal(classifier.getStatus(), 'model_unavailable');
  assert.equal(classifier.isReady(), false);
  assert.ok(classifier.getStatusMessage().includes('missing or empty'));

  // Test 2: Ingest compact knn_samples schema
  const dummyVector = Array.from({ length: 30 }, () => Array.from({ length: 137 }, () => 0.1234));
  const compactPayload = {
    schemaVersion: '1.0.0',
    totalSamples: 2,
    signers: ['P01', 'P02'],
    classCounts: { namaste: 1, good: 1 },
    samples: [
      {
        signId: 'namaste',
        signLabel: 'Namaste',
        signerId: 'P01',
        sessionId: 'P01_NAMASTE_001',
        source: 'webcam',
        vector: dummyVector
      },
      {
        signId: 'good',
        signLabel: 'Good',
        signerId: 'P02',
        sessionId: 'P02_GOOD_001',
        source: 'webcam',
        vector: dummyVector
      }
    ]
  };

  const loadedCount = classifier.loadFromKnnSamples(compactPayload);
  assert.equal(loadedCount, 2);
  assert.equal(classifier.getSampleCount(), 2);
  assert.deepEqual(classifier.getSigners().sort(), ['P01', 'P02']);
  assert.equal(classifier.isReady(), true);
  assert.equal(classifier.getStatus(), 'ready');

  // Test 3: Clear samples restores model_unavailable
  classifier.clearSamples();
  assert.equal(classifier.getSampleCount(), 0);
  assert.equal(classifier.isReady(), false);
  assert.equal(classifier.getStatus(), 'model_unavailable');
});
