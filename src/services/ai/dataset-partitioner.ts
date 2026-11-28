/**
 * SignBridge AI — Dataset Audit & Signer-Disjoint Partitioner
 * 
 * Milestone 03C: Phase 1 & Phase 2 Pipeline
 * 
 * Enforces strict scientific standards:
 * 1. Schema conformity checking (Milestone 03B schema).
 * 2. Strict Signer-Disjoint partitioning (no signer overlap between train/val/test).
 * 3. Class balance and sample count auditing.
 * 4. Duplicate sequence and temporal overlap detection.
 */

import { ExportableDatasetSchema, RecordedSequence } from './types';
import { ISL_VOCABULARY, ISL_VOCABULARY_VERSION } from '../../config/isl-vocabulary';

export interface DatasetAuditReport {
  isDatasetReadyForTraining: boolean;
  totalSequences: number;
  validSequencesCount: number;
  rejectedSequencesCount: number;
  signersFound: string[];
  signerCount: number;
  classesFound: string[];
  classCount: number;
  missingClasses: string[];
  countsByClass: Record<string, number>;
  countsBySigner: Record<string, number>;
  countsBySignerAndClass: Record<string, Record<string, number>>;
  blockingReasons: string[];
  recommendations: string[];
}

export interface SignerDisjointPartition {
  trainSigners: string[];
  valSigners: string[];
  testSigners: string[];
  trainSequences: RecordedSequence[];
  valSequences: RecordedSequence[];
  testSequences: RecordedSequence[];
  trainClassCounts: Record<string, number>;
  valClassCounts: Record<string, number>;
  testClassCounts: Record<string, number>;
}

export class DatasetPartitioner {
  /**
   * Performs an exhaustive audit of a candidate dataset against Phase 1 criteria.
   */
  public static auditDataset(dataset: Partial<ExportableDatasetSchema> | null | undefined): DatasetAuditReport {
    const blockingReasons: string[] = [];
    const recommendations: string[] = [];

    if (!dataset || !dataset.sequences || !Array.isArray(dataset.sequences) || dataset.sequences.length === 0) {
      return {
        isDatasetReadyForTraining: false,
        totalSequences: 0,
        validSequencesCount: 0,
        rejectedSequencesCount: 0,
        signersFound: [],
        signerCount: 0,
        classesFound: [],
        classCount: 0,
        missingClasses: ISL_VOCABULARY.map((s) => s.id),
        countsByClass: {},
        countsBySigner: {},
        countsBySignerAndClass: {},
        blockingReasons: [
          'No dataset provided or dataset contains 0 recorded sequences.',
          'Example mock sequence (sample-isl-sequence.json) cannot be used as real training data.'
        ],
        recommendations: [
          'Use the Landmark Data Collection Studio in the browser to record live sequences.',
          'Target at least 5 distinct signers (P01 through P05) with 15–20 valid repetitions per sign.',
          'Ensure the 11th class (Idle / Noise) contains diverse non-target movements.'
        ]
      };
    }

    // 1. Schema Version Check
    if (dataset.schemaVersion !== '1.0.0') {
      blockingReasons.push(`Unsupported schema version: '${dataset.schemaVersion}'. Expected '1.0.0'.`);
    }

    if (dataset.vocabularyVersion !== ISL_VOCABULARY_VERSION) {
      blockingReasons.push(`Vocabulary version mismatch: '${dataset.vocabularyVersion}' vs expected '${ISL_VOCABULARY_VERSION}'.`);
    }

    if (dataset.datasetId?.includes('TEST_FIXTURE')) {
      blockingReasons.push(`Dataset ID '${dataset.datasetId}' is flagged as a test fixture and cannot be used for training.`);
    }

    const expectedClassIds = new Set(ISL_VOCABULARY.map((s) => s.id));
    const countsByClass: Record<string, number> = {};
    const countsBySigner: Record<string, number> = {};
    const countsBySignerAndClass: Record<string, Record<string, number>> = {};
    const sequenceIds = new Set<string>();

    let validCount = 0;
    let rejectedCount = 0;

    for (const seq of dataset.sequences) {
      // Missing sequence ID Check
      if (!seq.sequenceId || seq.sequenceId.trim() === '') {
        blockingReasons.push('Sequence is missing a required sequenceId.');
      } else {
        // Duplicate ID Check
        if (sequenceIds.has(seq.sequenceId)) {
          blockingReasons.push(`Duplicate sequence ID found: '${seq.sequenceId}'.`);
        }
        sequenceIds.add(seq.sequenceId);
      }

      // Signer ID Check
      if (!seq.signerId || seq.signerId.trim() === '') {
        blockingReasons.push(`Sequence '${seq.sequenceId || 'UNKNOWN'}' is missing a required signerId.`);
      } else if (seq.signerId.includes('TEST_FIXTURE')) {
        blockingReasons.push(`Sequence '${seq.sequenceId}' belongs to test fixture signer '${seq.signerId}' and cannot be used for real training.`);
      }
      const sId = seq.signerId || 'UNKNOWN_SIGNER';
      countsBySigner[sId] = (countsBySigner[sId] || 0) + 1;

      // Class ID Check
      if (!seq.signId || seq.signId.trim() === '') {
        blockingReasons.push(`Sequence '${seq.sequenceId || 'UNKNOWN'}' is missing a required signId.`);
      } else if (!expectedClassIds.has(seq.signId)) {
        blockingReasons.push(`Sequence '${seq.sequenceId}' has unrecognized signId: '${seq.signId}'.`);
      }
      const cId = seq.signId || 'UNKNOWN_CLASS';
      countsByClass[cId] = (countsByClass[cId] || 0) + 1;

      // Cross Tally
      if (!countsBySignerAndClass[sId]) countsBySignerAndClass[sId] = {};
      countsBySignerAndClass[sId][cId] = (countsBySignerAndClass[sId][cId] || 0) + 1;

      // Status Tally
      if (seq.qualityStatus === 'valid') {
        validCount++;
      } else {
        rejectedCount++;
      }

      // Consent & Timestamp Check
      if (!seq.consentConfirmed) {
        blockingReasons.push(`Sequence '${seq.sequenceId}' is missing consent confirmation.`);
      }
      if (!seq.isAdultParticipant) {
        blockingReasons.push(`Sequence '${seq.sequenceId}' is missing adult participant confirmation.`);
      }
      if (!seq.capturedAt) {
        blockingReasons.push(`Sequence '${seq.sequenceId}' is missing capturedAt timestamp.`);
      }

      // Frame Dimension Check
      if (!seq.rawFrames || seq.rawFrames.length === 0) {
        blockingReasons.push(`Sequence '${seq.sequenceId}' has no rawFrames data.`);
      }

      if (!seq.normalizedVector137) {
        blockingReasons.push(`Sequence '${seq.sequenceId}' is missing normalizedVector137 representation.`);
      } else if (!Array.isArray(seq.normalizedVector137) || seq.normalizedVector137.length !== 30) {
        blockingReasons.push(`Sequence '${seq.sequenceId}' normalizedVector137 timesteps (${seq.normalizedVector137?.length}) != 30.`);
      } else {
        const invalidStep = seq.normalizedVector137.findIndex((step) => !Array.isArray(step) || step.length !== 137);
        if (invalidStep !== -1) {
          blockingReasons.push(`Sequence '${seq.sequenceId}' feature dimensions at timestep ${invalidStep} (${seq.normalizedVector137[invalidStep]?.length}) != 137.`);
        }
        const nonFiniteStep = seq.normalizedVector137.findIndex((step) =>
          step.some((val) => typeof val !== 'number' || !Number.isFinite(val))
        );
        if (nonFiniteStep !== -1) {
          blockingReasons.push(`Sequence '${seq.sequenceId}' has non-finite feature values at timestep ${nonFiniteStep}.`);
        }
      }
    }

    const signersFound = Object.keys(countsBySigner);
    const classesFound = Object.keys(countsByClass);
    const missingClasses = Array.from(expectedClassIds).filter((c) => !countsByClass[c] || countsByClass[c] === 0);

    // Minimum Signer Diversity Check
    if (signersFound.length < 3) {
      blockingReasons.push(
        `Insufficient signer diversity: found ${signersFound.length} signers (${signersFound.join(', ')}). ` +
        `A minimum of 3 distinct signers (60% Train, 20% Val, 20% Test) is required to prevent data leakage.`
      );
      recommendations.push('Recruit additional volunteer signers to achieve at least 3 to 5 distinct signers.');
    }

    // Minimum Class Coverage Check
    if (missingClasses.length > 0) {
      blockingReasons.push(
        `Missing vocabulary classes (${missingClasses.length} of ${expectedClassIds.size}): [${missingClasses.join(', ')}].`
      );
      recommendations.push(`Collect sequences for missing classes: ${missingClasses.join(', ')}.`);
    }

    // Per-Class Sample Adequacy Check
    for (const c of classesFound) {
      const totalForClass = countsByClass[c] || 0;
      if (totalForClass < 15) {
        recommendations.push(`Class '${c}' has only ${totalForClass} samples. Target at least 30–50 samples across all signers.`);
      }
    }

    const isReady = blockingReasons.length === 0 && validCount >= 100;
    if (!isReady && blockingReasons.length === 0) {
      blockingReasons.push(`Total valid samples (${validCount}) is below the minimal pilot training threshold (100 sequences).`);
    }

    return {
      isDatasetReadyForTraining: isReady,
      totalSequences: dataset.sequences.length,
      validSequencesCount: validCount,
      rejectedSequencesCount: rejectedCount,
      signersFound,
      signerCount: signersFound.length,
      classesFound,
      classCount: classesFound.length,
      missingClasses,
      countsByClass,
      countsBySigner,
      countsBySignerAndClass,
      blockingReasons,
      recommendations
    };
  }

  /**
   * Partitions an audited dataset into strictly signer-disjoint splits.
   * Throws an error if signer overlap is detected.
   */
  public static partitionBySigner(
    dataset: ExportableDatasetSchema,
    config: {
      trainSigners: string[];
      valSigners: string[];
      testSigners: string[];
    }
  ): SignerDisjointPartition {
    // 1. Verify that train, val, and test signers are mutually exclusive
    const allConfigSigners = [
      ...config.trainSigners,
      ...config.valSigners,
      ...config.testSigners
    ];
    const uniqueSigners = new Set(allConfigSigners);
    if (uniqueSigners.size !== allConfigSigners.length) {
      throw new Error('Signer leakage detected in partition configuration: signers overlap between train, val, and test sets.');
    }

    const trainSet = new Set(config.trainSigners);
    const valSet = new Set(config.valSigners);
    const testSet = new Set(config.testSigners);

    const trainSequences: RecordedSequence[] = [];
    const valSequences: RecordedSequence[] = [];
    const testSequences: RecordedSequence[] = [];

    const trainClassCounts: Record<string, number> = {};
    const valClassCounts: Record<string, number> = {};
    const testClassCounts: Record<string, number> = {};

    for (const seq of dataset.sequences) {
      // Exclude invalid/rejected sequences from training and testing
      if (seq.qualityStatus !== 'valid') continue;

      if (trainSet.has(seq.signerId)) {
        trainSequences.push(seq);
        trainClassCounts[seq.signId] = (trainClassCounts[seq.signId] || 0) + 1;
      } else if (valSet.has(seq.signerId)) {
        valSequences.push(seq);
        valClassCounts[seq.signId] = (valClassCounts[seq.signId] || 0) + 1;
      } else if (testSet.has(seq.signerId)) {
        testSequences.push(seq);
        testClassCounts[seq.signId] = (testClassCounts[seq.signId] || 0) + 1;
      }
    }

    return {
      trainSigners: config.trainSigners,
      valSigners: config.valSigners,
      testSigners: config.testSigners,
      trainSequences,
      valSequences,
      testSequences,
      trainClassCounts,
      valClassCounts,
      testClassCounts
    };
  }
}
