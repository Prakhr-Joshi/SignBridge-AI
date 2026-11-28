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
  source?: string;
  schemaVersion?: '1.0.0' | '1.1.0';
}

/**
 * Generates canonical export filename: signbridge_<signerId>_<sign>_<date>.json
 */
export function generateExportFilename(
  signerId: string,
  signId: string,
  date: string | Date = new Date()
): string {
  const dateStr = typeof date === 'string' ? date : date.toISOString().slice(0, 10);
  const cleanSigner = (signerId || 'unknown').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  const cleanSign = (signId || 'sign').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
  return `signbridge_${cleanSigner}_${cleanSign}_${dateStr}.json`;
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

  const schema: ExportableDatasetSchema = {
    schemaVersion: options.schemaVersion ?? '1.0.0',
    datasetId: options.datasetId ?? `SIGNBRIDGE_ISL_DATASET_${Date.now()}`,
    vocabularyVersion: options.vocabularyVersion ?? ISL_VOCABULARY_VERSION,
    exportedAt: options.exportedAt ?? new Date().toISOString(),
    totalSequences: sequences.length,
    validSequencesCount: validCount,
    signerIds: Array.from(signersSet),
    classCounts,
    sequences
  };

  if (options.source || options.schemaVersion === '1.1.0') {
    schema.source = options.source ?? 'webcam';
  }

  return schema;
}

/**
 * Serializes the ExportableDatasetSchema object into formatted JSON string.
 */
export function serializeDatasetToJSON(dataset: ExportableDatasetSchema): string {
  return JSON.stringify(dataset, null, 2);
}
