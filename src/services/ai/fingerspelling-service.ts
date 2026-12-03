/**
 * SignBridge AI — Isolated Experimental Fingerspelling Service
 * File: src/services/ai/fingerspelling-service.ts
 * 
 * Features:
 * - 128-dimensional static landmark normalization with 100% parity to scripts/build_fingerspelling_samples.py
 * - Order hands by wrist x-position (NOT handedness label, since webcam mirroring can swap labels)
 * - Zero-padded second hand + presence flags for single-handed signs
 * - Client-side k-NN classification against public/data/fingerspelling_samples.json
 * - Distance threshold for unknown rejection
 * - Temporal majority voting and ~0.8s (800ms) stability filter
 * - Explicit distinction between supported letters and unsupported letters (e.g. H, J, Y)
 */

import { LandmarkPoint } from './types';

export const FINGERSPELLING_FEATURE_DIM = 128;
export const STABILITY_THRESHOLD_MS = 800; // ~0.8s stability required before confirming letter
export const DEFAULT_DISTANCE_CUTOFF = 3.5; // Euclidean distance cutoff for rejecting unknown/idle hands
export const DEFAULT_KNN_K = 5;
export const SLIDING_WINDOW_SIZE = 15; // Number of frames for majority voting

export const ALL_ENGLISH_LETTERS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J',
  'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T',
  'U', 'V', 'W', 'X', 'Y', 'Z'
];

export interface FingerspellingSample {
  letter: string;
  features: number[];
  source?: string;
  signerId?: string;
}

export interface WebcamEvaluationReport {
  overallAccuracy: number;
  totalTested: number;
  perLetterAccuracy: Record<string, { correct: number; total: number; accuracy: number }>;
  confusionMatrix: Record<string, Record<string, number>>;
  unsupportedLetters: string[];
}

export interface FramePrediction {
  rawLetter: string | null;
  confidence: number;
  distance: number;
  isUnknown: boolean;
  handsDetected: number;
}

export interface FingerspellingState {
  isModelLoaded: boolean;
  modelLoadError: string | null;
  supportedLetters: string[];
  unsupportedLetters: string[];
  sampleCount: number;
  currentLetter: string | null; // Stable confirmed letter after 0.8s
  candidateLetter: string | null; // Currently stabilizing candidate
  stabilityProgress: number; // 0.0 to 1.0
  confidence: number;
  isUnknown: boolean;
  handsCount: number;
}

/**
 * Computes the 128-dimensional static feature vector from raw MediaPipe hand landmarks.
 * Guarantees mathematical parity with Python compute_static_features in scripts/build_fingerspelling_samples.py.
 */
export function normalizeFingerspellingFrame(
  handsLandmarks: LandmarkPoint[][]
): number[] | null {
  if (!handsLandmarks || handsLandmarks.length === 0) {
    return null;
  }

  // Filter out any empty hand landmark arrays
  const validHands = handsLandmarks.filter(h => h && h.length >= 21);
  if (validHands.length === 0) {
    return null;
  }

  // Order hands strictly by wrist x-position (index 0 x), NOT by handedness
  const sortedHands = [...validHands].sort((a, b) => (a[0].x ?? 0) - (b[0].x ?? 0));

  const hand1 = sortedHands[0];
  const hand2 = sortedHands.length > 1 ? sortedHands[1] : null;

  const vector = new Array<number>(FINGERSPELLING_FEATURE_DIM).fill(0.0);

  // Process Hand 1 (indices 0..62)
  if (hand1 && hand1.length >= 21) {
    const w = hand1[0];
    const m = hand1[9];
    const dx = (m.x ?? 0) - (w.x ?? 0);
    const dy = (m.y ?? 0) - (w.y ?? 0);
    const dz = (m.z ?? 0) - (w.z ?? 0);
    const scale1 = Math.max(Math.sqrt(dx * dx + dy * dy + dz * dz), 1e-4);

    for (let i = 0; i < 21; i++) {
      const pt = hand1[i];
      vector[i * 3 + 0] = ((pt.x ?? 0) - (w.x ?? 0)) / scale1;
      vector[i * 3 + 1] = ((pt.y ?? 0) - (w.y ?? 0)) / scale1;
      vector[i * 3 + 2] = ((pt.z ?? 0) - (w.z ?? 0)) / scale1;
    }
    vector[126] = 1.0; // Hand 1 present
  }

  // Process Hand 2 (indices 63..125)
  if (hand2 && hand2.length >= 21) {
    const w = hand2[0];
    const m = hand2[9];
    const dx = (m.x ?? 0) - (w.x ?? 0);
    const dy = (m.y ?? 0) - (w.y ?? 0);
    const dz = (m.z ?? 0) - (w.z ?? 0);
    const scale2 = Math.max(Math.sqrt(dx * dx + dy * dy + dz * dz), 1e-4);

    for (let i = 0; i < 21; i++) {
      const pt = hand2[i];
      vector[63 + i * 3 + 0] = ((pt.x ?? 0) - (w.x ?? 0)) / scale2;
      vector[63 + i * 3 + 1] = ((pt.y ?? 0) - (w.y ?? 0)) / scale2;
      vector[63 + i * 3 + 2] = ((pt.z ?? 0) - (w.z ?? 0)) / scale2;
    }
    vector[127] = 1.0; // Hand 2 present
  }

  return vector;
}

export class FingerspellingClassifier {
  private samples: FingerspellingSample[] = [];
  private isLoaded: boolean = false;
  private loadError: string | null = null;
  private supportedLetters: string[] = [];
  private unsupportedLetters: string[] = [...ALL_ENGLISH_LETTERS];

  // Temporal smoothing state
  private recentPredictions: Array<{ letter: string | null; isUnknown: boolean; timestamp: number }> = [];
  private candidateLetter: string | null = null;
  private candidateFirstSeenMs: number = 0;
  private confirmedLetter: string | null = null;
  private confirmedConfidence: number = 0;

  public async loadModel(samplesUrl?: string): Promise<boolean> {
    const metaEnv = typeof import.meta !== 'undefined' ? (import.meta as any).env : undefined;
    const baseUrl = metaEnv?.BASE_URL || './';
    const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    const candidateUrls = samplesUrl 
      ? [samplesUrl] 
      : [
          `${cleanBase}/data/fingerspelling_samples.json`,
          './data/fingerspelling_samples.json',
          '/data/fingerspelling_samples.json'
        ];

    for (const url of candidateUrls) {
      try {
        const res = await fetch(url);
        if (!res.ok) {
          continue;
        }
        const data = await res.json();
        if (!Array.isArray(data) || data.length === 0) {
          continue;
        }

        this.samples = data;
        this.isLoaded = true;
        this.loadError = null;

        // Extract unique supported letters
        const uniqueLetters = Array.from(new Set(data.map(d => d.letter))).sort();
        this.supportedLetters = uniqueLetters;
        this.unsupportedLetters = ALL_ENGLISH_LETTERS.filter(l => !uniqueLetters.includes(l)).sort();

        return true;
      } catch {
        // Try next candidate URL
      }
    }

    this.isLoaded = false;
    this.loadError = 'Model not loaded: predictions are not real';
    this.samples = [];
    this.supportedLetters = [];
    this.unsupportedLetters = [...ALL_ENGLISH_LETTERS];
    return false;
  }

  public setSamplesDirectly(samples: FingerspellingSample[]): void {
    if (!samples || samples.length === 0) {
      this.isLoaded = false;
      this.loadError = 'Empty samples provided';
      this.samples = [];
      this.supportedLetters = [];
      this.unsupportedLetters = [...ALL_ENGLISH_LETTERS];
      return;
    }
    this.samples = samples;
    this.isLoaded = true;
    this.loadError = null;

    const uniqueLetters = Array.from(new Set(samples.map(d => d.letter))).sort();
    this.supportedLetters = uniqueLetters;
    this.unsupportedLetters = ALL_ENGLISH_LETTERS.filter(l => !uniqueLetters.includes(l)).sort();
  }

  public isReady(): boolean {
    return this.isLoaded && this.samples.length > 0;
  }

  public getLoadError(): string | null {
    return this.loadError;
  }

  public getSupportedLetters(): string[] {
    return this.supportedLetters;
  }

  public getUnsupportedLetters(): string[] {
    return this.unsupportedLetters;
  }

  public getSampleCount(): number {
    return this.samples.length;
  }

  /**
   * Evaluates a single static 128D feature vector against the loaded samples using k-NN.
   */
  public predictSingleVector(
    features: number[],
    k: number = DEFAULT_KNN_K,
    cutoff: number = DEFAULT_DISTANCE_CUTOFF
  ): { letter: string | null; confidence: number; distance: number; isUnknown: boolean } {
    if (!this.isReady() || !features || features.length !== FINGERSPELLING_FEATURE_DIM) {
      return { letter: null, confidence: 0, distance: 999.0, isUnknown: true };
    }

    // Compute Euclidean distance to all samples
    const distances: Array<{ letter: string; dist: number }> = [];
    for (let i = 0; i < this.samples.length; i++) {
      const s = this.samples[i];
      let sumSq = 0;
      for (let j = 0; j < FINGERSPELLING_FEATURE_DIM; j++) {
        const diff = features[j] - s.features[j];
        sumSq += diff * diff;
      }
      distances.push({ letter: s.letter, dist: Math.sqrt(sumSq) });
    }

    distances.sort((a, b) => a.dist - b.dist);
    const topK = distances.slice(0, Math.min(k, distances.length));

    const minDistance = topK[0].dist;

    // Check cutoff
    if (minDistance > cutoff) {
      return {
        letter: null,
        confidence: 0,
        distance: minDistance,
        isUnknown: true
      };
    }

    // Majority vote among top K
    const votes: Record<string, number> = {};
    const distSum: Record<string, number> = {};

    for (const neighbor of topK) {
      votes[neighbor.letter] = (votes[neighbor.letter] || 0) + 1;
      distSum[neighbor.letter] = (distSum[neighbor.letter] || 0) + neighbor.dist;
    }

    let bestLetter = topK[0].letter;
    let maxVotes = -1;
    let minAvgDist = Infinity;

    for (const [letter, voteCount] of Object.entries(votes)) {
      const avgDist = distSum[letter] / voteCount;
      if (voteCount > maxVotes || (voteCount === maxVotes && avgDist < minAvgDist)) {
        maxVotes = voteCount;
        minAvgDist = avgDist;
        bestLetter = letter;
      }
    }

    // Confidence is a combination of vote ratio and proximity
    const voteRatio = maxVotes / topK.length;
    const proximity = Math.max(0.1, 1.0 - (minDistance / cutoff));
    const confidence = Math.min(0.99, Math.max(0.05, voteRatio * proximity));

    return {
      letter: bestLetter,
      confidence,
      distance: minDistance,
      isUnknown: false
    };
  }

  /**
   * Evaluates reference model against held-out webcam captures.
   */
  public evaluateWebcamSamples(testSamples: FingerspellingSample[]): WebcamEvaluationReport {
    let correct = 0;
    const perLetter: Record<string, { correct: number; total: number; accuracy: number }> = {};
    const matrix: Record<string, Record<string, number>> = {};

    for (const test of testSamples) {
      const actual = test.letter.toUpperCase();
      if (!perLetter[actual]) {
        perLetter[actual] = { correct: 0, total: 0, accuracy: 0 };
        matrix[actual] = {};
      }
      perLetter[actual].total++;

      const pred = this.predictSingleVector(test.features);
      const predicted = pred.isUnknown || !pred.letter ? 'UNKNOWN' : pred.letter;
      matrix[actual][predicted] = (matrix[actual][predicted] || 0) + 1;

      if (predicted === actual) {
        correct++;
        perLetter[actual].correct++;
      }
    }

    for (const l in perLetter) {
      perLetter[l].accuracy = perLetter[l].total > 0 ? perLetter[l].correct / perLetter[l].total : 0;
    }

    const unsupported = Object.keys(perLetter).filter(l => perLetter[l].accuracy < 0.5);

    return {
      overallAccuracy: testSamples.length > 0 ? correct / testSamples.length : 0,
      totalTested: testSamples.length,
      perLetterAccuracy: perLetter,
      confusionMatrix: matrix,
      unsupportedLetters: unsupported
    };
  }

  /**
   * Processes a live camera frame:
   * 1. Normalizes landmarks into 128D static feature vector.
   * 2. Runs single-frame k-NN.
   * 3. Applies temporal sliding window majority vote.
   * 4. Enforces ~0.8s (800ms) stability threshold before confirming letter output.
   */
  public processLiveFrame(
    handsLandmarks: LandmarkPoint[][] | null,
    nowMs: number = Date.now()
  ): FingerspellingState {
    const handsCount = handsLandmarks ? handsLandmarks.filter(h => h && h.length >= 21).length : 0;

    if (!this.isReady()) {
      return {
        isModelLoaded: false,
        modelLoadError: this.loadError || 'Model not loaded: predictions are not real',
        supportedLetters: this.supportedLetters,
        unsupportedLetters: this.unsupportedLetters,
        sampleCount: this.samples.length,
        currentLetter: null,
        candidateLetter: null,
        stabilityProgress: 0,
        confidence: 0,
        isUnknown: true,
        handsCount
      };
    }

    if (handsCount === 0 || !handsLandmarks) {
      // Hands removed from frame: clear recent window
      this.recentPredictions.push({ letter: null, isUnknown: true, timestamp: nowMs });
      if (this.recentPredictions.length > SLIDING_WINDOW_SIZE) {
        this.recentPredictions.shift();
      }

      // If no hands seen for > 600ms, reset stable confirmation
      const lastHandPrediction = [...this.recentPredictions].reverse().find(p => !p.isUnknown);
      if (!lastHandPrediction || (nowMs - lastHandPrediction.timestamp > 600)) {
        this.candidateLetter = null;
        this.candidateFirstSeenMs = 0;
        this.confirmedLetter = null;
        this.confirmedConfidence = 0;
      }

      return {
        isModelLoaded: true,
        modelLoadError: null,
        supportedLetters: this.supportedLetters,
        unsupportedLetters: this.unsupportedLetters,
        sampleCount: this.samples.length,
        currentLetter: this.confirmedLetter,
        candidateLetter: this.candidateLetter,
        stabilityProgress: 0,
        confidence: this.confirmedConfidence,
        isUnknown: true,
        handsCount: 0
      };
    }

    const vector = normalizeFingerspellingFrame(handsLandmarks);
    if (!vector) {
      return {
        isModelLoaded: true,
        modelLoadError: null,
        supportedLetters: this.supportedLetters,
        unsupportedLetters: this.unsupportedLetters,
        sampleCount: this.samples.length,
        currentLetter: this.confirmedLetter,
        candidateLetter: this.candidateLetter,
        stabilityProgress: 0,
        confidence: this.confirmedConfidence,
        isUnknown: true,
        handsCount
      };
    }

    const framePred = this.predictSingleVector(vector);

    // Append to sliding window
    this.recentPredictions.push({
      letter: framePred.letter,
      isUnknown: framePred.isUnknown,
      timestamp: nowMs
    });
    if (this.recentPredictions.length > SLIDING_WINDOW_SIZE) {
      this.recentPredictions.shift();
    }

    // Sliding window majority vote
    const windowVotes: Record<string, number> = {};
    let unknownVotes = 0;

    for (const p of this.recentPredictions) {
      if (p.isUnknown || !p.letter) {
        unknownVotes++;
      } else {
        windowVotes[p.letter] = (windowVotes[p.letter] || 0) + 1;
      }
    }

    // Find dominant candidate in recent window
    let windowCandidate: string | null = null;
    let maxCount = 0;
    for (const [ltr, count] of Object.entries(windowVotes)) {
      if (count > maxCount) {
        maxCount = count;
        windowCandidate = ltr;
      }
    }

    // If more than 50% of the window is unknown, candidate is null
    const minRequiredVotes = Math.min(2, this.recentPredictions.length);
    if (unknownVotes > this.recentPredictions.length / 2 || maxCount < minRequiredVotes) {
      windowCandidate = null;
    }

    // Check candidate stability over time (~800ms)
    let stabilityProgress = 0;

    if (windowCandidate !== null) {
      if (this.candidateLetter === windowCandidate) {
        const elapsed = nowMs - this.candidateFirstSeenMs;
        stabilityProgress = Math.min(1.0, elapsed / STABILITY_THRESHOLD_MS);

        if (elapsed >= STABILITY_THRESHOLD_MS) {
          this.confirmedLetter = windowCandidate;
          this.confirmedConfidence = framePred.confidence;
        }
      } else {
        // New candidate emerged
        this.candidateLetter = windowCandidate;
        this.candidateFirstSeenMs = nowMs;
        stabilityProgress = 0.05;
      }
    } else {
      // Candidate lost
      this.candidateLetter = null;
      this.candidateFirstSeenMs = 0;
      stabilityProgress = 0;
    }

    return {
      isModelLoaded: true,
      modelLoadError: null,
      supportedLetters: this.supportedLetters,
      unsupportedLetters: this.unsupportedLetters,
      sampleCount: this.samples.length,
      currentLetter: this.confirmedLetter,
      candidateLetter: this.candidateLetter,
      stabilityProgress,
      confidence: this.confirmedLetter ? this.confirmedConfidence : framePred.confidence,
      isUnknown: framePred.isUnknown,
      handsCount
    };
  }

  public reset(): void {
    this.recentPredictions = [];
    this.candidateLetter = null;
    this.candidateFirstSeenMs = 0;
    this.confirmedLetter = null;
    this.confirmedConfidence = 0;
  }
}
