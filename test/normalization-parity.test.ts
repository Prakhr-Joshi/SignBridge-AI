import { test, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { execSync } from 'node:child_process';
import { LandmarkNormalizer } from '../src/services/ai/landmark-normalizer';
import { RawLandmarkFrame } from '../src/services/ai/types';

test('Normalization Parity: TypeScript LandmarkNormalizer parity against fixture', () => {
  const fixturePath = path.resolve(__dirname, 'fixtures/normalization_parity_fixture.json');
  expect(fs.existsSync(fixturePath)).toBe(true);

  const fixtureData = JSON.parse(fs.readFileSync(fixturePath, 'utf-8'));
  const testFrames = fixtureData.test_frames;

  for (const item of testFrames) {
    const rawFrame = item.frame as RawLandmarkFrame;
    const normVec = LandmarkNormalizer.normalizeFrame(rawFrame);
    expect(normVec.length).toBe(137);

    // Verify against saved expected vector
    const expected = item.expected_ts_vector137;
    for (let i = 0; i < 137; i++) {
      expect(Math.abs(normVec[i] - expected[i])).toBeLessThan(1e-5);
    }
  }
});

test('Normalization Parity: Python landmark_normalizer parity against shared fixture', () => {
  const scriptPath = path.resolve(__dirname, 'test_normalization_parity.py');
  expect(fs.existsSync(scriptPath)).toBe(true);

  const output = execSync(`python "${scriptPath}"`, { encoding: 'utf-8' });
  expect(output).toContain('PARITY PASSED');
  expect(output).toContain('Scenario \'both_hands\'');
  expect(output).toContain('Scenario \'right_hand_only\'');
  expect(output).toContain('Scenario \'left_hand_only\'');
  expect(output).toContain('Scenario \'no_hands\'');
});
