import { describe, it, expect } from 'vitest';
import { 
  normalizeFingerspellingFrame, 
  FingerspellingClassifier, 
  FINGERSPELLING_FEATURE_DIM,
  STABILITY_THRESHOLD_MS,
  ALL_ENGLISH_LETTERS,
  FingerspellingSample
} from '../src/services/ai/fingerspelling-service';
import { LandmarkPoint } from '../src/services/ai/types';

// Helper to generate a synthetic 21-landmark hand centered at wrist (x, y, z)
function makeSyntheticHand(wristX: number, wristY: number, wristZ: number, scale: number = 0.1): LandmarkPoint[] {
  const points: LandmarkPoint[] = [];
  for (let i = 0; i < 21; i++) {
    points.push({
      x: wristX + i * 0.005 * (scale / 0.1),
      y: wristY + i * 0.005 * (scale / 0.1),
      z: wristZ + i * 0.001 * (scale / 0.1)
    });
  }
  return points;
}

describe('Fingerspelling Service & Feature Normalizer', () => {
  it('Requirement: Feature vector length must be exactly 128 dimensions', () => {
    const singleHand = [makeSyntheticHand(0.4, 0.5, 0.0)];
    const vector1 = normalizeFingerspellingFrame(singleHand);
    
    expect(vector1).not.toBeNull();
    expect(vector1!.length).toBe(FINGERSPELLING_FEATURE_DIM);
    expect(vector1!.length).toBe(128);

    // Single hand: Hand 1 present (1.0), Hand 2 absent (0.0)
    expect(vector1![126]).toBe(1.0);
    expect(vector1![127]).toBe(0.0);

    // Hand 2 indices (63..125) must be zero-padded
    for (let i = 63; i <= 125; i++) {
      expect(vector1![i]).toBe(0.0);
    }

    // Two hands: both present
    const twoHands = [
      makeSyntheticHand(0.2, 0.5, 0.0),
      makeSyntheticHand(0.7, 0.5, 0.0)
    ];
    const vector2 = normalizeFingerspellingFrame(twoHands);
    expect(vector2).not.toBeNull();
    expect(vector2!.length).toBe(128);
    expect(vector2![126]).toBe(1.0);
    expect(vector2![127]).toBe(1.0);

    // Hand 2 coordinates must be populated (wrist at 0,0,0)
    expect(vector2![63]).toBe(0.0);
    expect(vector2![64]).toBe(0.0);
    expect(vector2![65]).toBe(0.0);
  });

  it('Requirement: Hand ordering must be sorted strictly by wrist x-position, NOT by handedness', () => {
    // Hand A at x = 0.8, Hand B at x = 0.2
    const handA = makeSyntheticHand(0.8, 0.5, 0.0, 0.1);
    const handB = makeSyntheticHand(0.2, 0.5, 0.0, 0.2); // larger scale

    // Case 1: [handA, handB] -> handB has smaller x (0.2), so handB must become Hand 1 (indices 0..62)
    const vec1 = normalizeFingerspellingFrame([handA, handB])!;
    
    // Case 2: [handB, handA] -> order in array reversed, output must be IDENTICAL
    const vec2 = normalizeFingerspellingFrame([handB, handA])!;

    expect(vec1.length).toBe(128);
    expect(vec2.length).toBe(128);

    for (let i = 0; i < 128; i++) {
      expect(Math.abs(vec1[i] - vec2[i])).toBeLessThan(1e-6);
    }
  });

  it('Requirement: Empty or zero-hand frames return null without error', () => {
    expect(normalizeFingerspellingFrame([])).toBeNull();
    expect(normalizeFingerspellingFrame([[]])).toBeNull();
  });

  it('Requirement: Unsupported letter handling (<12 samples and missing letters excluded)', () => {
    const classifier = new FingerspellingClassifier();

    // Mock samples with only 3 supported letters: A, B, C
    const mockSamples: FingerspellingSample[] = [
      ...Array(15).fill(0).map(() => ({ letter: 'A', features: new Array(128).fill(0.1) })),
      ...Array(14).fill(0).map(() => ({ letter: 'B', features: new Array(128).fill(0.2) })),
      ...Array(12).fill(0).map(() => ({ letter: 'C', features: new Array(128).fill(0.3) })),
    ];

    classifier.setSamplesDirectly(mockSamples);

    expect(classifier.isReady()).toBe(true);
    expect(classifier.getSupportedLetters()).toEqual(['A', 'B', 'C']);

    // H, J, Y and all other letters must be in unsupportedLetters
    const unsupported = classifier.getUnsupportedLetters();
    expect(unsupported).toContain('H');
    expect(unsupported).toContain('J');
    expect(unsupported).toContain('Y');
    expect(unsupported).toContain('D');
    expect(unsupported.length).toBe(23); // 26 - 3 = 23
  });

  it('Requirement: Missing-file badge and error handling when samples not loaded', async () => {
    const classifier = new FingerspellingClassifier();
    
    // Attempt loading from non-existent URL
    const success = await classifier.loadModel('/non_existent_file.json');
    expect(success).toBe(false);
    expect(classifier.isReady()).toBe(false);
    expect(classifier.getLoadError()).toBeDefined();

    // Live frame returns state indicating model is offline
    const state = classifier.processLiveFrame(null, 1000);
    expect(state.isModelLoaded).toBe(false);
    expect(state.modelLoadError).toContain('Model not loaded: predictions are not real');
  });

  it('Requirement: Letter output requires stability for ~0.8s (800ms) before confirmation', () => {
    const classifier = new FingerspellingClassifier();
    
    // Synthetic hand matching 'A'
    const handA = [makeSyntheticHand(0.5, 0.5, 0.0)];
    const mockA = normalizeFingerspellingFrame(handA)!;
    
    // Synthetic hand matching 'B'
    const handB = [makeSyntheticHand(0.1, 0.8, 0.2, 0.5)];
    const mockB = normalizeFingerspellingFrame(handB)!;

    classifier.setSamplesDirectly([
      ...Array(15).fill(0).map(() => ({ letter: 'A', features: mockA })),
      ...Array(15).fill(0).map(() => ({ letter: 'B', features: mockB })),
    ]);

    // Frame at t = 0ms: candidate 'A' begins, confirmed is null
    const state1 = classifier.processLiveFrame(handA, 0);
    expect(state1.candidateLetter).toBe('A');
    expect(state1.currentLetter).toBeNull(); // Not confirmed yet
    expect(state1.stabilityProgress).toBeLessThan(1.0);

    // Frame at t = 400ms: candidate 'A' still stabilizing (0.5 progress)
    const state2 = classifier.processLiveFrame(handA, 400);
    expect(state2.candidateLetter).toBe('A');
    expect(state2.currentLetter).toBeNull(); // Still not confirmed
    expect(state2.stabilityProgress).toBeCloseTo(0.5, 1);

    // Frame at t = 850ms (> 800ms threshold): candidate 'A' confirmed!
    const state3 = classifier.processLiveFrame(handA, 850);
    expect(state3.currentLetter).toBe('A');
    expect(state3.stabilityProgress).toBe(1.0);
  });

  it('Requirement: Webcam evaluation marks letters with <50% test accuracy as UNSUPPORTED', () => {
    const classifier = new FingerspellingClassifier();
    
    const handA = [makeSyntheticHand(0.5, 0.5, 0.0)];
    const mockA = normalizeFingerspellingFrame(handA)!;

    const handB = [makeSyntheticHand(0.1, 0.8, 0.2, 0.5)];
    const mockB = normalizeFingerspellingFrame(handB)!;

    // Train with A and B
    classifier.setSamplesDirectly([
      ...Array(15).fill(0).map(() => ({ letter: 'A', source: 'kaggle_soumya', features: mockA })),
      ...Array(15).fill(0).map(() => ({ letter: 'B', source: 'github_ayesha', features: mockB })),
    ]);

    // Test with webcam captures:
    // Letter A: 4/4 correct (100%)
    // Letter B: 1/4 correct, 3 wrong (25% < 50% -> unsupported)
    const webcamTestSet: FingerspellingSample[] = [
      { letter: 'A', source: 'webcam', signerId: 'P01', features: mockA },
      { letter: 'A', source: 'webcam', signerId: 'P01', features: mockA },
      { letter: 'A', source: 'webcam', signerId: 'P01', features: mockA },
      { letter: 'A', source: 'webcam', signerId: 'P01', features: mockA },
      { letter: 'B', source: 'webcam', signerId: 'P01', features: mockB }, // 1 correct
      { letter: 'B', source: 'webcam', signerId: 'P01', features: mockA }, // wrong (predicted A)
      { letter: 'B', source: 'webcam', signerId: 'P01', features: mockA }, // wrong (predicted A)
      { letter: 'B', source: 'webcam', signerId: 'P01', features: mockA }, // wrong (predicted A)
    ];

    const report = classifier.evaluateWebcamSamples(webcamTestSet);
    expect(report.totalTested).toBe(8);
    expect(report.overallAccuracy).toBe(5 / 8); // 62.5%
    expect(report.perLetterAccuracy['A'].accuracy).toBe(1.0);
    expect(report.perLetterAccuracy['B'].accuracy).toBe(0.25);
    expect(report.unsupportedLetters).toContain('B');
    expect(report.unsupportedLetters).not.toContain('A');
  });
});
