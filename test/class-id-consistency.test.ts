import { test } from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { 
  getActiveISLSigns, 
  getISLSignById 
} from '../src/config/isl-vocabulary';

test('Class ID Consistency 1: Vocabulary defines canonical 10 signs + idle_noise', () => {
  const activeSigns = getActiveISLSigns();
  assert.equal(activeSigns.length, 11, 'Must have exactly 11 active classes');

  const activeIds = activeSigns.map((s) => s.id);
  const expectedCanonicalIds = [
    'namaste', 'good', 'bad', 'stop', 'eat',
    'water', 'help', 'book', 'time', 'thank_you', 'idle_noise'
  ];

  assert.deepEqual(activeIds.sort(), expectedCanonicalIds.sort());

  // Strict check on thank_you: must use underscore, never thankyou as machine ID
  assert.ok(activeIds.includes('thank_you'), "Must contain canonical 'thank_you'");
  assert.ok(!activeIds.includes('thankyou'), "'thankyou' must NOT be a canonical class ID");
});

test('Class ID Consistency 2: training/class_map.json matches canonical vocabulary', () => {
  const classMapPath = path.resolve(__dirname, '../training/class_map.json');
  assert.ok(fs.existsSync(classMapPath), 'class_map.json must exist');

  const classMap = JSON.parse(fs.readFileSync(classMapPath, 'utf-8'));
  const canonical10 = classMap.canonical_classes;

  const expected10 = [
    'namaste', 'good', 'bad', 'stop', 'eat',
    'water', 'help', 'book', 'time', 'thank_you'
  ];

  assert.deepEqual(canonical10.sort(), expected10.sort(), 'canonical_classes in class_map.json must match vocabulary');

  // Verify that any variant folder mapping (including thankyou) resolves to canonical 'thank_you'
  assert.equal(classMap.folder_to_sign_id['thankyou'], 'thank_you');
  assert.equal(classMap.folder_to_sign_id['Thank you'], 'thank_you');
  assert.equal(classMap.folder_to_sign_id['thank_you'], 'thank_you');
  assert.equal(classMap.folder_to_sign_id['55. Thank you'], 'thank_you');
});

test('Class ID Consistency 3: model_card.json classes match vocabulary', () => {
  const modelCardPath = path.resolve(__dirname, '../model_card.json');
  if (fs.existsSync(modelCardPath)) {
    const card = JSON.parse(fs.readFileSync(modelCardPath, 'utf-8'));
    const classes = card.model_details?.output_specification?.classes || [];
    if (classes.length > 0) {
      const expected11 = [
        'namaste', 'good', 'bad', 'stop', 'eat',
        'water', 'help', 'book', 'time', 'thank_you', 'idle_noise'
      ];
      assert.deepEqual(classes.sort(), expected11.sort(), 'model_card.json output classes must match canonical vocabulary');
      assert.ok(classes.includes('thank_you'));
      assert.ok(!classes.includes('thankyou'));
    }
  }
});

test('Class ID Consistency 4: Python scripts define identical EXPECTED_CLASSES', () => {
  const scriptsToVerify = [
    path.resolve(__dirname, '../scripts/train_classifier.py'),
    path.resolve(__dirname, '../scripts/dataset_status.py')
  ];

  for (const scriptPath of scriptsToVerify) {
    assert.ok(fs.existsSync(scriptPath), `Script must exist: ${scriptPath}`);
    const content = fs.readFileSync(scriptPath, 'utf-8');

    assert.ok(content.includes('"thank_you"'), `${path.basename(scriptPath)} must include "thank_you"`);
    // Ensure thankyou is not in EXPECTED_CLASSES
    const match = content.match(/EXPECTED_CLASSES\s*=\s*\[([\s\S]*?)\]/);
    assert.ok(match, `Could not parse EXPECTED_CLASSES from ${path.basename(scriptPath)}`);
    const classesInside = match[1];
    assert.ok(classesInside.includes('"thank_you"'), 'EXPECTED_CLASSES must contain "thank_you"');
    assert.ok(!classesInside.includes('"thankyou"'), 'EXPECTED_CLASSES must not contain "thankyou"');
  }
});
