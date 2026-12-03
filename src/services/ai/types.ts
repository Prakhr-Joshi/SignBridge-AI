/**
 * AI & Computer Vision Service Contracts
 * 
 * These types establish the future integration boundary between the UI
 * and the actual machine learning / landmark detection pipelines.
 */

import type { ISLSignDefinition } from '../../config/isl-vocabulary';

export interface LandmarkPoint {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

export interface HandLandmarkResult {
  landmarks: LandmarkPoint[][]; // Left and right hands
  handedness: ('Left' | 'Right')[];
  confidence: number;
  timestamp?: number;
}

/**
 * Raw timestamped frame captured from MediaPipe during recording
 */
export interface RawLandmarkFrame {
  timestamp: number; // performance.now() in milliseconds
  landmarks: LandmarkPoint[][];
  handedness: ('Left' | 'Right')[];
  confidence: number;
}

/**
 * Quality validation report for a recorded sequence
 */
export interface SequenceValidationReport {
  isValid: boolean;
  reasons: string[];
  elapsedMs: number;
  frameCount: number;
  averageFps: number;
  maxFrameGapMs: number;
  missingHandRatio: number;
}

/**
 * Metadata recorded for each sequence
 */
export interface SequenceCaptureMetadata {
  rawFrameCount: number;
  elapsedDurationMs: number;
  averageFps: number;
  maxFrameGapMs: number;
  targetResampledSteps: number;
}

/**
 * Stored sequence of landmark frames for one sign repetition
 */
export interface RecordedSequence {
  sequenceId: string;
  signerId: string;
  signId: string;
  signLabel: string;
  source?: 'webcam' | 'INCLUDE' | string;
  capturedAt: string;
  consentConfirmed: boolean;
  isAdultParticipant: boolean;
  metadata: SequenceCaptureMetadata;
  qualityStatus: 'valid' | 'rejected';
  rejectionReasons?: string[];
  rawFrames: RawLandmarkFrame[];
  normalizedVector137?: number[][];
}

/**
 * Exportable versioned dataset schema
 */
export interface ExportableDatasetSchema {
  schemaVersion: '1.0.0' | '1.1.0';
  datasetId: string;
  vocabularyVersion: string;
  source?: string;
  exportedAt: string;
  totalSequences: number;
  validSequencesCount: number;
  signerIds: string[];
  classCounts: Record<string, number>;
  qualityThresholds?: Record<string, number>;
  sequences: RecordedSequence[];
}

export type VisionModelStatus = 'idle' | 'loading' | 'ready' | 'error';

export type ClassifierModelStatus = 
  | 'unloaded' 
  | 'loading' 
  | 'ready' 
  | 'model_unavailable' 
  | 'error';

export interface VisionPerformanceMetrics {
  fps: number;
  inferenceTimeMs: number;
  detectedHandsCount: number;
}

export interface SignRecognitionPrediction {
  label: string;
  confidence: number;
  languageId: string;
  timestamp: number;
}

export interface ClassifierPredictionResult {
  signId: string;
  signLabel: string;
  confidence: number;
  calibrated: boolean;
  timestamp: number;
}

export interface ISignClassifier {
  readonly id: string;
  readonly name: string;
  readonly supportedVocabularyVersion: string;
  readonly featureDimension: number;
  readonly timesteps: number;

  getStatus(): ClassifierModelStatus;
  getStatusMessage(): string;
  loadModel(modelPath?: string): Promise<boolean>;
  predict(featureWindow: Float32Array[]): Promise<ClassifierPredictionResult | null>;
  dispose(): void;
}

export interface ISignRecognitionService {
  initialize(): Promise<boolean>;
  isReady(): boolean;
  processFrame(videoElement: HTMLVideoElement): Promise<SignRecognitionPrediction | null>;
  dispose(): void;
}

export type TranslationMatchStatus = 
  | 'fully_supported'
  | 'template_matched'
  | 'partially_supported'
  | 'unsupported'
  | 'empty';

export interface MatchedSignItem {
  sign: ISLSignDefinition;
  matchedToken: string;
  sourceType: 'canonical_id' | 'canonical_label' | 'hindi_label' | 'verified_variant' | 'template';
}

export interface TextToSignResult {
  originalText: string;
  normalizedText: string;
  status: TranslationMatchStatus;
  statusLabel: string;
  statusNotice: string;
  matchedSigns: MatchedSignItem[];
  glossSequence: string[];
  unsupportedTokens: string[];
  templateName?: string;
  templateReference?: string;
  mediaUrls?: string[];
  timestamp: number;
}

export interface ITextToSignService {
  translateText(text: string, targetLanguageId?: string): Promise<TextToSignResult>;
}
