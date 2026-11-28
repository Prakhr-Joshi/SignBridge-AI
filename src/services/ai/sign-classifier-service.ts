/**
 * SignBridge AI — Future Classifier Service Abstraction
 * 
 * Milestone 03D-Prep.2: Architecture Hardening
 * 
 * Provides a clean, replaceable abstraction for future TensorFlow.js / ONNX
 * sign recognition models without fabricating predictions or confidence values.
 * 
 * Enforces scientific honesty:
 * - When trained weights are unavailable, explicitly reports `model_unavailable`.
 * - Does not return mock predictions or placeholder confidence scores.
 */

import { 
  ISignClassifier, 
  ClassifierModelStatus, 
  ClassifierPredictionResult 
} from './types';
import { ISL_VOCABULARY_VERSION } from '../../config/isl-vocabulary';
import { FEATURE_VECTOR_DIMENSION } from './landmark-normalizer';
import { QUALITY_THRESHOLDS } from './frame-buffer';

export class SignClassifierService implements ISignClassifier {
  private static instance: SignClassifierService | null = null;

  public readonly id = 'isl-temporal-1d-cnn';
  public readonly name = 'ISL Temporal 1D-CNN Gesture Classifier';
  public readonly supportedVocabularyVersion = ISL_VOCABULARY_VERSION;
  public readonly featureDimension = FEATURE_VECTOR_DIMENSION;
  public readonly timesteps = QUALITY_THRESHOLDS.DEFAULT_TARGET_STEPS;

  private status: ClassifierModelStatus = 'model_unavailable';
  private statusMessage = 'Live hand tracking is available. Sign recognition is not yet available because genuine training data is pending.';
  private modelWeightsLoaded = false;

  private constructor() {
    // Singleton
  }

  public static getInstance(): SignClassifierService {
    if (!SignClassifierService.instance) {
      SignClassifierService.instance = new SignClassifierService();
    }
    return SignClassifierService.instance;
  }

  public getStatus(): ClassifierModelStatus {
    return this.status;
  }

  public getStatusMessage(): string {
    return this.statusMessage;
  }

  public isReady(): boolean {
    return this.status === 'ready' && this.modelWeightsLoaded;
  }

  /**
   * Asynchronously attempts to load trained model weights.
   * If model path is missing or points to a non-existent file,
   * safely transitions to `model_unavailable` with honest messaging.
   */
  public async loadModel(modelPath?: string): Promise<boolean> {
    if (!modelPath) {
      this.status = 'model_unavailable';
      this.statusMessage = 'Live hand tracking is available. Sign recognition is not yet available because genuine training data is pending.';
      this.modelWeightsLoaded = false;
      return false;
    }

    this.status = 'loading';
    this.statusMessage = 'Loading gesture classifier weights...';

    try {
      // Future: When TF.js or ONNX model files exist in public/models/,
      // real loading logic will execute here.
      // In Milestone 03D-Prep, no weights exist yet.
      this.status = 'model_unavailable';
      this.statusMessage = `Trained model asset at '${modelPath}' is not yet available. Model training is halted pending real multi-signer dataset collection.`;
      this.modelWeightsLoaded = false;
      return false;
    } catch (err: unknown) {
      const error = err as Error;
      this.status = 'error';
      this.statusMessage = `Failed to load classifier: ${error.message}`;
      this.modelWeightsLoaded = false;
      return false;
    }
  }

  /**
   * Future asynchronous inference interface.
   * In Milestone 03D-Prep, returns `null` because no model is loaded.
   * Strictly refrains from returning fake predictions or fabricated scores.
   */
  public async predict(
    _featureWindow: Float32Array[]
  ): Promise<ClassifierPredictionResult | null> {
    if (!this.isReady()) {
      return null;
    }

    // Future inference implementation will evaluate tensor here
    return null;
  }

  /**
   * Disposes of loaded model weights and WebGL/WASM tensors.
   */
  public dispose(): void {
    this.status = 'unloaded';
    this.statusMessage = 'Classifier unloaded.';
    this.modelWeightsLoaded = false;
  }
}

export const signClassifierService = SignClassifierService.getInstance();
