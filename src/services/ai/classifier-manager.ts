/**
 * SignBridge AI — Classifier Manager & Runtime Dispatcher
 * 
 * Provides unified access to the active gesture classifier (k-NN or ONNX),
 * allowing seamless switching, status monitoring, and model-card inspection.
 */

import { ISignClassifier, ClassifierModelStatus, ClassifierPredictionResult } from './types';
import { knnSequenceClassifier, KnnSequenceClassifier } from './knn-classifier';
import { signClassifierService, SignClassifierService } from './sign-classifier-service';
import { CLASSIFIER_CONFIG, ClassifierType } from '../../config/classifier-config';

export class ClassifierManager {
  private static instance: ClassifierManager | null = null;
  private activeType: ClassifierType = CLASSIFIER_CONFIG.activeClassifier;

  private constructor() {
    // Singleton
  }

  public static getInstance(): ClassifierManager {
    if (!ClassifierManager.instance) {
      ClassifierManager.instance = new ClassifierManager();
    }
    return ClassifierManager.instance;
  }

  public getActiveType(): ClassifierType {
    return this.activeType;
  }

  public setActiveType(type: ClassifierType): void {
    this.activeType = type;
  }

  public getActiveClassifier(): ISignClassifier {
    if (this.activeType === 'knn') {
      return knnSequenceClassifier;
    }
    return signClassifierService;
  }

  public getKnnClassifier(): KnnSequenceClassifier {
    return knnSequenceClassifier;
  }

  public getSignClassifierService(): SignClassifierService {
    return signClassifierService;
  }

  public getStatus(): ClassifierModelStatus {
    return this.getActiveClassifier().getStatus();
  }

  public getStatusMessage(): string {
    return this.getActiveClassifier().getStatusMessage();
  }

  public isReady(): boolean {
    const classifier = this.getActiveClassifier();
    if (this.activeType === 'knn') {
      return (classifier as KnnSequenceClassifier).isReady();
    }
    return (classifier as SignClassifierService).isReady();
  }

  public async predict(featureWindow: Float32Array[]): Promise<ClassifierPredictionResult | null> {
    return this.getActiveClassifier().predict(featureWindow);
  }
}

export const classifierManager = ClassifierManager.getInstance();
