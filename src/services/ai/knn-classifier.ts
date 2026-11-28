/**
 * SignBridge AI — k-NN ISL Sequence Classifier
 * 
 * Implements ISignClassifier for real-time temporal gesture classification
 * on 30-frame x 137-dimension landmark feature windows from LandmarkNormalizer.
 * 
 * Hard Rules & Architectural Guarantees:
 * 1. Single source of truth: ISL_VOCABULARY from isl-vocabulary.ts (10 signs + idle_noise).
 * 2. Input: (30, 137) window normalized exactly as LandmarkNormalizer outputs.
 * 3. Distance: Euclidean distance on flattened 4110-element vectors (with optional DTW support).
 * 4. Configurable k (default 3) and maxDistance cutoff threshold.
 * 5. Unknown rejection: Any window with nearest-neighbor distance > maxDistance or winning
 *    idle_noise class is rejected ("No sign detected").
 * 6. Loads samples from session JSON files (public/data/, training/data/), NOT localStorage alone.
 */

import { 
  ISignClassifier, 
  ClassifierModelStatus, 
  ClassifierPredictionResult,
  RecordedSequence,
  ExportableDatasetSchema
} from './types';
import { 
  ISL_VOCABULARY_VERSION, 
  getISLSignById 
} from '../../config/isl-vocabulary';
import { FEATURE_VECTOR_DIMENSION } from './landmark-normalizer';
import { QUALITY_THRESHOLDS } from './frame-buffer';

export interface KnnSample {
  signId: string;
  signLabel: string;
  signerId: string;
  sessionId?: string;
  source?: string;
  flatVector: Float32Array; // Flattened 30 x 137 = 4110 elements
}

export interface KnnClassifierOptions {
  k?: number;
  maxDistance?: number;
  distanceMetric?: 'euclidean' | 'dtw';
  weighting?: 'inverse_distance' | 'uniform';
}

export const KNN_DEFAULTS = {
  K: 3,
  MAX_DISTANCE: 40.0,
  DISTANCE_METRIC: 'euclidean' as const,
  WEIGHTING: 'inverse_distance' as const
} as const;

export class KnnSequenceClassifier implements ISignClassifier {
  public readonly id = 'knn-sequence-classifier';
  public readonly name = 'k-NN ISL Sequence Classifier (30x137)';
  public readonly supportedVocabularyVersion = ISL_VOCABULARY_VERSION;
  public readonly featureDimension = FEATURE_VECTOR_DIMENSION; // 137
  public readonly timesteps = QUALITY_THRESHOLDS.DEFAULT_TARGET_STEPS; // 30
  public readonly flatDimension = FEATURE_VECTOR_DIMENSION * QUALITY_THRESHOLDS.DEFAULT_TARGET_STEPS; // 4110

  private samples: KnnSample[] = [];
  private k: number;
  private maxDistance: number;
  private distanceMetric: 'euclidean' | 'dtw';
  private weighting: 'inverse_distance' | 'uniform';

  private status: ClassifierModelStatus = 'model_unavailable';
  private statusMessage = 'No training samples loaded. Genuine ISL dataset required.';

  constructor(options: KnnClassifierOptions = {}) {
    this.k = options.k ?? KNN_DEFAULTS.K;
    this.maxDistance = options.maxDistance ?? KNN_DEFAULTS.MAX_DISTANCE;
    this.distanceMetric = options.distanceMetric ?? KNN_DEFAULTS.DISTANCE_METRIC;
    this.weighting = options.weighting ?? KNN_DEFAULTS.WEIGHTING;
  }

  public getStatus(): ClassifierModelStatus {
    return this.status;
  }

  public getStatusMessage(): string {
    return this.statusMessage;
  }

  public isReady(): boolean {
    return this.status === 'ready' && this.samples.length > 0;
  }

  public getK(): number {
    return this.k;
  }

  public setK(k: number): void {
    this.k = Math.max(1, k);
  }

  public getMaxDistance(): number {
    return this.maxDistance;
  }

  public setMaxDistance(maxDist: number): void {
    this.maxDistance = Math.max(0.1, maxDist);
  }

  public getSampleCount(): number {
    return this.samples.length;
  }

  public getSamples(): readonly KnnSample[] {
    return this.samples;
  }

  public getSigners(): string[] {
    return Array.from(new Set(this.samples.map((s) => s.signerId)));
  }

  public getClassDistribution(): Record<string, number> {
    const dist: Record<string, number> = {};
    for (const s of this.samples) {
      dist[s.signId] = (dist[s.signId] || 0) + 1;
    }
    return dist;
  }

  /**
   * Flattens a (30, 137) window into a single 4110-element Float32Array.
   */
  public static flattenWindow(featureWindow: Float32Array[] | number[][]): Float32Array {
    const flat = new Float32Array(QUALITY_THRESHOLDS.DEFAULT_TARGET_STEPS * FEATURE_VECTOR_DIMENSION);
    let offset = 0;
    const numSteps = Math.min(QUALITY_THRESHOLDS.DEFAULT_TARGET_STEPS, featureWindow.length);

    for (let t = 0; t < numSteps; t++) {
      const frame = featureWindow[t];
      const numDims = Math.min(FEATURE_VECTOR_DIMENSION, frame.length);
      for (let d = 0; d < numDims; d++) {
        flat[offset + d] = frame[d];
      }
      offset += FEATURE_VECTOR_DIMENSION;
    }
    return flat;
  }

  /**
   * Computes Euclidean distance between two flattened 4110-dimensional vectors.
   */
  public static euclideanDistance(a: Float32Array, b: Float32Array): number {
    let sumSq = 0.0;
    const len = Math.min(a.length, b.length);
    for (let i = 0; i < len; i++) {
      const diff = a[i] - b[i];
      sumSq += diff * diff;
    }
    return Math.sqrt(sumSq);
  }

  /**
   * Optional Dynamic Time Warping (DTW) distance over 30 timesteps.
   */
  public static dtwDistance(aWindow: Float32Array[], bWindow: Float32Array[]): number {
    const n = aWindow.length;
    const m = bWindow.length;
    if (n === 0 || m === 0) return Infinity;

    const dtw: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(Infinity));
    dtw[0][0] = 0;

    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= m; j++) {
        // Frame-level Euclidean distance across 137 dims
        let frameDistSq = 0.0;
        const frameA = aWindow[i - 1];
        const frameB = bWindow[j - 1];
        const dims = Math.min(frameA.length, frameB.length);
        for (let d = 0; d < dims; d++) {
          const diff = frameA[d] - frameB[d];
          frameDistSq += diff * diff;
        }
        const cost = Math.sqrt(frameDistSq);
        dtw[i][j] = cost + Math.min(dtw[i - 1][j], dtw[i][j - 1], dtw[i - 1][j - 1]);
      }
    }
    return dtw[n][m] / (n + m);
  }

  /**
   * Adds a valid recorded sequence into the k-NN reference library.
   * Only accepts signs belonging to the canonical 10 signs + idle_noise.
   */
  public addSample(seq: RecordedSequence): boolean {
    if (!seq || seq.qualityStatus !== 'valid') return false;
    if (!seq.normalizedVector137 || seq.normalizedVector137.length !== this.timesteps) return false;

    // Verify against canonical vocabulary
    const validSign = getISLSignById(seq.signId);
    if (!validSign) return false;

    const flat = KnnSequenceClassifier.flattenWindow(seq.normalizedVector137);

    this.samples.push({
      signId: validSign.id,
      signLabel: validSign.label,
      signerId: seq.signerId || 'unknown',
      sessionId: seq.sequenceId ? seq.sequenceId.split('_').slice(0, -1).join('_') : undefined,
      source: seq.source || 'webcam',
      flatVector: flat
    });

    this.status = 'ready';
    this.statusMessage = `k-NN ready with ${this.samples.length} reference samples across ${new Set(this.samples.map(s => s.signId)).size} classes.`;
    return true;
  }

  /**
   * Ingests an entire ExportableDatasetSchema object in memory.
   */
  public loadFromDataset(dataset: ExportableDatasetSchema): number {
    if (!dataset || !Array.isArray(dataset.sequences)) return 0;

    let added = 0;
    for (const seq of dataset.sequences) {
      if (this.addSample(seq)) {
        added++;
      }
    }
    return added;
  }

  /**
   * Ingests compact samples from knn_samples.json format.
   */
  public loadFromKnnSamples(data: any): number {
    if (!data) return 0;
    const samplesList = Array.isArray(data) ? data : (Array.isArray(data.samples) ? data.samples : null);
    if (!samplesList) return 0;

    let added = 0;
    for (const item of samplesList) {
      if (!item || !item.signId) continue;
      const validSign = getISLSignById(item.signId);
      if (!validSign) continue;

      let flat: Float32Array;
      if (item.flatVector instanceof Float32Array) {
        flat = item.flatVector;
      } else if (Array.isArray(item.flatVector)) {
        flat = new Float32Array(item.flatVector);
      } else if (Array.isArray(item.vector)) {
        flat = KnnSequenceClassifier.flattenWindow(item.vector);
      } else {
        continue;
      }

      this.samples.push({
        signId: validSign.id,
        signLabel: validSign.label,
        signerId: item.signerId || 'unknown',
        sessionId: item.sessionId,
        source: item.source || 'webcam',
        flatVector: flat
      });
      added++;
    }

    if (added > 0) {
      this.status = 'ready';
      this.statusMessage = `k-NN ready with ${this.samples.length} reference samples across ${new Set(this.samples.map(s => s.signId)).size} classes.`;
    }
    return added;
  }

  /**
   * Clears all reference samples and resets status.
   */
  public clearSamples(): void {
    this.samples = [];
    this.status = 'model_unavailable';
    this.statusMessage = 'Model not loaded: /data/knn_samples.json missing or empty. Genuine ISL dataset required.';
  }

  /**
   * Loads reference samples from /data/knn_samples.json runtime URL or candidate paths.
   */
  public async loadModel(datasetUrlOrPath?: string): Promise<boolean> {
    const metaEnv = typeof import.meta !== 'undefined' ? (import.meta as any).env : undefined;
    const baseUrl = metaEnv?.BASE_URL || './';
    const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    const candidatePaths = datasetUrlOrPath
      ? [datasetUrlOrPath]
      : [
          `${cleanBase}/data/knn_samples.json`,
          './data/knn_samples.json',
          '/data/knn_samples.json',
          'public/data/knn_samples.json',
          '/public/data/knn_samples.json',
          '/data/dataset.json',
          'training/data/dataset.json'
        ];

    this.status = 'loading';
    this.statusMessage = 'Loading k-NN reference dataset from /data/knn_samples.json...';

    for (const path of candidatePaths) {
      try {
        let dataset: any = null;

        // Browser fetch or Node environment
        if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
          const res = await fetch(path);
          if (res.ok) {
            dataset = await res.json();
          }
        } else if (typeof globalThis !== 'undefined' && typeof (globalThis as any).process !== 'undefined') {
          // Node test environment
          try {
            const req = typeof require !== 'undefined' ? require : (new Function('m', 'return import(m)'));
            const nodeFs = await req('fs');
            if (nodeFs && typeof nodeFs.existsSync === 'function' && nodeFs.existsSync(path)) {
              const raw = nodeFs.readFileSync(path, 'utf-8');
              dataset = JSON.parse(raw);
            }
          } catch {
            // Ignore in browser
          }
        }

        if (dataset) {
          // Check for compact knn_samples format first
          if (dataset.samples || (Array.isArray(dataset) && dataset.length > 0 && dataset[0]?.vector)) {
            const count = this.loadFromKnnSamples(dataset);
            if (count > 0) {
              this.status = 'ready';
              this.statusMessage = `Loaded ${count} genuine k-NN samples from '${path}'.`;
              return true;
            }
          }

          // Fallback to full ExportableDatasetSchema format
          if (Array.isArray(dataset.sequences)) {
            const count = this.loadFromDataset(dataset);
            if (count > 0) {
              this.status = 'ready';
              this.statusMessage = `Loaded ${count} genuine k-NN samples from '${path}'.`;
              return true;
            }
          }
        }
      } catch {
        // Try next candidate path
      }
    }

    if (this.samples.length === 0) {
      this.status = 'model_unavailable';
      this.statusMessage = 'Model not loaded: /data/knn_samples.json missing or empty. Genuine ISL dataset required.';
      return false;
    }

    return true;
  }

  /**
   * Performs k-Nearest Neighbors prediction on a (30, 137) feature window.
   * Enforces distance cutoff threshold and idle_noise rejection.
   */
  public async predict(
    featureWindow: Float32Array[]
  ): Promise<ClassifierPredictionResult | null> {
    if (!this.isReady() || this.samples.length === 0) {
      return null;
    }

    if (!featureWindow || featureWindow.length < this.timesteps) {
      return null;
    }

    const inputFlat = KnnSequenceClassifier.flattenWindow(featureWindow);

    // Compute distance to all reference samples
    const distances: { sample: KnnSample; distance: number }[] = [];

    for (let i = 0; i < this.samples.length; i++) {
      const s = this.samples[i];
      let dist: number;
      if (this.distanceMetric === 'dtw') {
        dist = KnnSequenceClassifier.dtwDistance(featureWindow, this.unflattenWindow(s.flatVector));
      } else {
        dist = KnnSequenceClassifier.euclideanDistance(inputFlat, s.flatVector);
      }
      distances.push({ sample: s, distance: dist });
    }

    // Sort ascending by distance
    distances.sort((a, b) => a.distance - b.distance);

    const nearestDist = distances[0].distance;

    // 1. Distance Cutoff Rejection: if input is farther than maxDistance, reject as unknown
    if (nearestDist > this.maxDistance) {
      return {
        signId: 'idle_noise',
        signLabel: 'No sign detected',
        confidence: 0.0,
        calibrated: false,
        timestamp: Date.now()
      };
    }

    // 2. Select top k neighbors
    const actualK = Math.min(this.k, distances.length);
    const topK = distances.slice(0, actualK);

    // 3. Compute weighted votes per class
    const classWeights: Record<string, number> = {};
    const classLabels: Record<string, string> = {};
    let totalWeight = 0.0;

    for (const neighbor of topK) {
      const signId = neighbor.sample.signId;
      classLabels[signId] = neighbor.sample.signLabel;

      let w = 1.0;
      if (this.weighting === 'inverse_distance') {
        w = 1.0 / (neighbor.distance + 1e-4);
      }
      classWeights[signId] = (classWeights[signId] || 0.0) + w;
      totalWeight += w;
    }

    // Find class with highest weight
    let bestSignId = topK[0].sample.signId;
    let maxWeight = -1.0;

    for (const [signId, weight] of Object.entries(classWeights)) {
      if (weight > maxWeight) {
        maxWeight = weight;
        bestSignId = signId;
      }
    }

    // Proportion of votes
    const voteRatio = totalWeight > 0 ? maxWeight / totalWeight : 1.0;
    // Proximity factor: 1.0 when distance is 0, drops to 0 at maxDistance
    const proximity = Math.max(0.0, 1.0 - (nearestDist / this.maxDistance));
    const confidence = Math.round(voteRatio * (0.5 + 0.5 * proximity) * 1000) / 1000;

    // 4. Idle/Noise Rejection: if winning class is idle_noise, return as idle
    if (bestSignId === 'idle_noise') {
      return {
        signId: 'idle_noise',
        signLabel: 'Idle / Noise',
        confidence,
        calibrated: false,
        timestamp: Date.now()
      };
    }

    const signDef = getISLSignById(bestSignId);

    return {
      signId: bestSignId,
      signLabel: signDef ? signDef.label : (classLabels[bestSignId] || bestSignId),
      confidence,
      calibrated: true,
      timestamp: Date.now()
    };
  }

  private unflattenWindow(flat: Float32Array): Float32Array[] {
    const window: Float32Array[] = [];
    for (let t = 0; t < this.timesteps; t++) {
      const frame = new Float32Array(this.featureDimension);
      const start = t * this.featureDimension;
      for (let d = 0; d < this.featureDimension; d++) {
        frame[d] = flat[start + d];
      }
      window.push(frame);
    }
    return window;
  }

  public dispose(): void {
    this.clearSamples();
    this.status = 'unloaded';
    this.statusMessage = 'Classifier unloaded.';
  }
}

export const knnSequenceClassifier = new KnnSequenceClassifier();
