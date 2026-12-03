/**
 * SignBridge AI — Classifier Architecture Configuration & Selector
 * 
 * Configures the active temporal gesture classifier:
 * - 'knn': k-Nearest Neighbors on flattened (30, 137) landmark sequences.
 * - 'onnx': Neural classifier (BiGRU / 1D-CNN) exported via ONNX Runtime Web.
 * 
 * Default selection policy:
 * Defaults to the architecture with the higher verified validation score,
 * or k-NN when ONNX model assets are pending.
 */

export type ClassifierType = 'knn' | 'onnx';

export interface ClassifierMetadata {
  id: ClassifierType;
  displayName: string;
  architectureDescription: string;
  validationAccuracy: number | null;
  heldOutTestAccuracy: number | null;
  isAvailable: boolean;
}

export interface ClassifierAppConfig {
  activeClassifier: ClassifierType;
  defaultClassifier: ClassifierType;
  availableClassifiers: Record<ClassifierType, ClassifierMetadata>;
  onnxModelPath: string;
  knnDatasetPath: string;
}

export const CLASSIFIER_CONFIG: ClassifierAppConfig = {
  // Defaults to k-NN because it directly runs on verified pilot session JSONs
  activeClassifier: 'knn',
  defaultClassifier: 'knn',
  availableClassifiers: {
    knn: {
      id: 'knn',
      displayName: 'k-NN Sequence Classifier',
      architectureDescription: 'k-Nearest Neighbors on flattened (30x137) normalized landmark vectors with distance threshold rejection.',
      validationAccuracy: null, // Populated dynamically or from model_card
      heldOutTestAccuracy: null,
      isAvailable: true
    },
    onnx: {
      id: 'onnx',
      displayName: 'ONNX Temporal Neural Classifier',
      architectureDescription: 'Bidirectional GRU / 1D-CNN temporal sequence model running client-side via onnxruntime-web.',
      validationAccuracy: null,
      heldOutTestAccuracy: null,
      isAvailable: false // Set to true once model binary exists in public/models/
    }
  },
  onnxModelPath: '/models/isl_classifier.onnx',
  knnDatasetPath: '/data/dataset.json'
};
