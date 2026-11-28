/**
 * SignBridge AI — Dataset Export Utility
 * 
 * Centralized, shared implementation for creating and serializing
 * ExportableDatasetSchema JSON files from recorded landmark sequences.
 * 
 * Guarantees that LandmarkRecorderModal (browser UI) and automated test suites
 * use the exact identical schema generation and serialization rules.
 */

import { ExportableDatasetSchema, RecordedSequence } from './types';
import { ISL_VOCABULARY_VERSION } from '../../config/isl-vocabulary';

export interface DatasetExportOptions {
  datasetId?: string;
  vocabularyVersion?: string;
  exportedAt?: string;
}

/**
 * Builds the canonical ExportableDatasetSchema root object.
 * The root structure is strictly a JSON OBJECT containing top-level metadata
 * and a `sequences` array containing each RecordedSequence.
 */
export function buildExportableDataset(
  sequences: RecordedSequence[],
  options: DatasetExportOptions = {}
): ExportableDatasetSchema {
  const classCounts: Record<string, number> = {};
  const signersSet = new Set<string>();
  let validCount = 0;

  sequences.forEach((s) => {
    classCounts[s.signId] = (classCounts[s.signId] || 0) + 1;
    if (s.signerId && s.signerId.trim() !== '') {
      signersSet.add(s.signerId);
    }
    if (s.qualityStatus === 'valid') {
      validCount++;
    }
  });

  return {
    schemaVersion: '1.0.0',
    datasetId: options.datasetId ?? `SIGNBRIDGE_ISL_DATASET_${Date.now()}`,
    vocabularyVersion: options.vocabularyVersion ?? ISL_VOCABULARY_VERSION,
    exportedAt: options.exportedAt ?? new Date().toISOString(),
    totalSequences: sequences.length,
    validSequencesCount: validCount,
    signerIds: Array.from(signersSet),
    classCounts,
    sequences
  };
}

/**
 * Serializes the ExportableDatasetSchema object into formatted JSON string.
 */
export function serializeDatasetToJSON(dataset: ExportableDatasetSchema): string {
  return JSON.stringify(dataset, null, 2);
}
