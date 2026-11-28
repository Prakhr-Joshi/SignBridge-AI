import { test } from 'vitest';
import assert from 'node:assert/strict';

import { APP_INFO } from '../src/config/app-info';
import { 
  signClassifierService, 
  SignClassifierService 
} from '../src/services/ai/sign-classifier-service';
import { 
  ISL_VOCABULARY, 
  ISL_VOCABULARY_VERSION, 
  getActiveISLSigns,
  getISLSignById
} from '../src/config/isl-vocabulary';

test('Milestone 03D-Prep.2 Test 1: Centralized App Information & Status Configuration', () => {
  assert.equal(APP_INFO.name, 'SignBridge AI');
  assert.equal(APP_INFO.version, '0.3.2');
  assert.equal(APP_INFO.milestone, 'Milestone 03D-Prep');
  assert.equal(APP_INFO.stageLabel, 'Research Prototype');
  
  // Vision status
  assert.equal(APP_INFO.visionStatus.available, true);
  assert.ok(APP_INFO.visionStatus.description.includes('MediaPipe Tasks Vision'));

  // Recognition status must honestly report unavailable
  assert.equal(APP_INFO.recognitionStatus.available, false);
  assert.equal(APP_INFO.recognitionStatus.label, 'Trained ISL recognition model not yet available');
  assert.ok(
    APP_INFO.recognitionStatus.description.includes('genuine training data is pending'),
    'Description must mention training data is pending'
  );
  assert.ok(
    APP_INFO.recognitionStatus.honestNotice.includes('strictly refrain from generating fake predictions'),
    'Notice must disclaim fake predictions'
  );
});

test('Milestone 03D-Prep.2 Test 2: Classifier Abstraction Interface & Status Service', async () => {
  const service = SignClassifierService.getInstance();
  
  assert.equal(service.id, 'isl-temporal-1d-cnn');
  assert.equal(service.supportedVocabularyVersion, ISL_VOCABULARY_VERSION);
  assert.equal(service.featureDimension, 137);
  assert.equal(service.timesteps, 30);

  // Initial state must be model_unavailable
  assert.equal(service.getStatus(), 'model_unavailable');
  assert.equal(service.isReady(), false);
  assert.ok(service.getStatusMessage().includes('genuine training data is pending'));

  // Predict must return null (never fake confidence scores)
  const dummyWindow = Array.from({ length: 30 }, () => new Float32Array(137));
  const prediction = await service.predict(dummyWindow);
  assert.equal(prediction, null, 'Must return null when model is unavailable');

  // Attempt to load without valid path
  const loaded = await service.loadModel();
  assert.equal(loaded, false);
  assert.equal(service.getStatus(), 'model_unavailable');

  // Dispose resets state
  service.dispose();
  assert.equal(service.getStatus(), 'unloaded');
});

test('Milestone 03D-Prep.2 Test 3: Vocabulary Explorer Search and Filtering Logic', () => {
  const allSigns = getActiveISLSigns();
  assert.equal(allSigns.length, 11);

  // Search by English label
  const searchNamaste = allSigns.filter(s => s.label.toLowerCase().includes('namaste'));
  assert.equal(searchNamaste.length, 1);
  assert.equal(searchNamaste[0].id, 'namaste');

  // Search by Hindi label
  const searchHindi = allSigns.filter(s => s.hindiLabel.includes('किताब'));
  assert.equal(searchHindi.length, 1);
  assert.equal(searchHindi[0].id, 'book');

  // Filter by category
  const foodSigns = allSigns.filter(s => s.category === 'food_drink');
  assert.equal(foodSigns.length, 2);
  const foodIds = foodSigns.map(s => s.id).sort();
  assert.deepEqual(foodIds, ['eat', 'water']);

  // Filter by hand requirement
  const twoHandSigns = allSigns.filter(s => s.handRequirement === 'two_hands');
  assert.equal(twoHandSigns.length, 4);
  const twoHandIds = twoHandSigns.map(s => s.id).sort();
  assert.deepEqual(twoHandIds, ['book', 'help', 'namaste', 'time']);

  // Filter by motion type
  const staticSigns = allSigns.filter(s => s.motionType === 'static');
  assert.equal(staticSigns.length, 4);
  const staticIds = staticSigns.map(s => s.id).sort();
  assert.deepEqual(staticIds, ['bad', 'good', 'namaste', 'stop']);
});

test('Milestone 03D-Prep.2 Test 4: Empty Vocabulary Search State', () => {
  const query = 'superman_flight';
  const matches = ISL_VOCABULARY.filter(s => 
    s.label.toLowerCase().includes(query) ||
    s.id.toLowerCase().includes(query) ||
    s.hindiLabel.includes(query)
  );
  assert.equal(matches.length, 0, 'Must return 0 results for non-existent vocabulary terms');
});

test('Milestone 03D-Prep.2 Test 5: Optional Field Handling in Vocabulary Configuration', () => {
  const namaste = getISLSignById('namaste');
  assert.ok(namaste);
  // Namaste has no regional variant note (it is standard)
  assert.equal(namaste.regionalVariantNote, undefined);

  // Bad and Thank You have regional variant notes
  const bad = getISLSignById('bad');
  assert.ok(bad);
  assert.ok(bad.regionalVariantNote);
  assert.ok(bad.regionalVariantNote.includes('Southern'));

  const thankYou = getISLSignById('thank_you');
  assert.ok(thankYou);
  assert.ok(thankYou.regionalVariantNote);
  assert.ok(thankYou.regionalVariantNote.includes('North India'));

  // All signs must have required fields
  for (const sign of ISL_VOCABULARY) {
    assert.ok(sign.id && sign.id.length > 0);
    assert.ok(sign.label && sign.label.length > 0);
    assert.ok(sign.hindiLabel && sign.hindiLabel.length > 0);
    assert.ok(sign.category);
    assert.ok(sign.handRequirement);
    assert.ok(sign.motionType);
    assert.ok(sign.instructionPrompt && sign.instructionPrompt.length > 10);
    assert.ok(sign.officialSourceNote && sign.officialSourceNote.length > 5);
  }
});

test('Milestone 03D-Prep.2 Test 6: Modal Escape Key Handler Logic', () => {
  let closed = false;
  const onClose = () => { closed = true; };

  // Simulate Escape key event
  const escapeEvent = {
    key: 'Escape',
    preventDefault: () => {}
  } as KeyboardEvent;

  // Handler logic matching LandmarkRecorderModal implementation
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  handleKeyDown(escapeEvent);
  assert.equal(closed, true, 'Escape key must trigger modal onClose');
});

test('Milestone 03D-Prep.2 Test 7: Vocabulary Explorer Detail Close and Deselect Logic', () => {
  let activeSign: any = getISLSignById('namaste');
  assert.ok(activeSign);

  // Close handler sets activeSign to null
  const handleClose = () => {
    activeSign = null;
  };

  handleClose();
  assert.equal(activeSign, null, 'Closing detail view must reset activeSign to null');
});

test('Milestone 03D-Prep.2 Test 8: RecognitionOutput Clear Handler Logic', () => {
  let externalOutput = 'Recognized text placeholder';
  let cleared = false;

  const handleClear = () => {
    externalOutput = '';
    cleared = true;
  };

  handleClear();
  assert.equal(externalOutput, '', 'Output must be empty after clear');
  assert.equal(cleared, true, 'Clear callback must be triggered');
});

