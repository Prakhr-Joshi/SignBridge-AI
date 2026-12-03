/**
 * SignBridge AI — Indian Sign Language (ISL) Vocabulary Configuration
 * 
 * Milestone 03B: Data Collection & Preprocessing
 * 
 * Strict Configuration Rules:
 * 1. Stable, machine-readable alphanumeric IDs.
 * 2. Display labels separate from IDs.
 * 3. Explicit verification status (officially_sourced | reviewed_by_signer | requires_expert_review | provisional).
 * 4. Instructional notes for signers during data collection.
 * 5. Configuration-driven: adding or disabling signs requires editing only this file.
 */

export type ISLVerificationStatus = 
  | 'officially_sourced'
  | 'reviewed_by_signer'
  | 'requires_expert_review'
  | 'provisional';

export type ISLHandRequirement = 'one_hand' | 'two_hands' | 'any';
export type ISLMotionType = 'static' | 'dynamic';

export interface ISLSignDefinition {
  id: string;
  label: string;
  hindiLabel: string;
  category: 'greetings' | 'etiquette' | 'food_drink' | 'emergency' | 'commands' | 'education' | 'time' | 'adjectives' | 'system';
  handRequirement: ISLHandRequirement;
  motionType: ISLMotionType;
  verificationStatus: ISLVerificationStatus;
  instructionPrompt: string;
  officialSourceNote: string;
  regionalVariantNote?: string;
  videoUrl?: string;
  isActive: boolean;
}

export const ISL_VOCABULARY_VERSION = 'ISL-10-M03B-V1';

export const ISL_VOCABULARY: ISLSignDefinition[] = [
  {
    id: 'namaste',
    label: 'Namaste',
    hindiLabel: 'नमस्ते',
    category: 'greetings',
    handRequirement: 'two_hands',
    motionType: 'static',
    verificationStatus: 'officially_sourced',
    instructionPrompt: 'Bring both flat hands together palms touching at chest level with fingers upright. Hold steadily.',
    officialSourceNote: 'ISLRTC Basic Curriculum Module 1.2 (Greetings & Salutations).',
    isActive: true
  },
  {
    id: 'good',
    label: 'Good',
    hindiLabel: 'अच्छा',
    category: 'adjectives',
    handRequirement: 'one_hand',
    motionType: 'static',
    verificationStatus: 'officially_sourced',
    instructionPrompt: 'Dominant hand in a compact fist with thumb pointing straight up at chest level. Hold steadily.',
    officialSourceNote: 'ISLRTC Basic Dictionary & Module 1.3 (Useful Phrases).',
    isActive: true
  },
  {
    id: 'bad',
    label: 'Bad',
    hindiLabel: 'बुरा',
    category: 'adjectives',
    handRequirement: 'one_hand',
    motionType: 'static',
    verificationStatus: 'requires_expert_review',
    instructionPrompt: 'Dominant hand forms a closed fist with only the pinky finger extended vertically upward.',
    officialSourceNote: 'ISLRTC Basic Vocabulary (Adjectives). Regional Southern forms use thumbs-down.',
    regionalVariantNote: 'Standard Northern/Central pinky handshape selected; Southern schools use inverted thumbs-down.',
    isActive: true
  },
  {
    id: 'stop',
    label: 'Stop',
    hindiLabel: 'रुको',
    category: 'commands',
    handRequirement: 'one_hand',
    motionType: 'static',
    verificationStatus: 'officially_sourced',
    instructionPrompt: 'Dominant hand held vertically, palm facing outward toward camera, fingers together.',
    officialSourceNote: 'ISLRTC Verbs / Daily Commands Glossary.',
    isActive: true
  },
  {
    id: 'eat',
    label: 'Eat / Food',
    hindiLabel: 'खाना',
    category: 'food_drink',
    handRequirement: 'one_hand',
    motionType: 'dynamic',
    verificationStatus: 'officially_sourced',
    instructionPrompt: 'Dominant hand brings all 5 fingertips together touching thumb tip, tapped twice toward the lips.',
    officialSourceNote: 'ISLRTC Curriculum Module 3.2 (Food Items).',
    isActive: true
  },
  {
    id: 'water',
    label: 'Water',
    hindiLabel: 'पानी',
    category: 'food_drink',
    handRequirement: 'one_hand',
    motionType: 'dynamic',
    verificationStatus: 'officially_sourced',
    instructionPrompt: 'Dominant hand forms open curved cup shape (C-shape) and tilts upward bringing thumb-edge toward mouth.',
    officialSourceNote: 'ISLRTC Curriculum Module 3.2 (Food & Drinks).',
    isActive: true
  },
  {
    id: 'help',
    label: 'Help',
    hindiLabel: 'मदद',
    category: 'emergency',
    handRequirement: 'two_hands',
    motionType: 'dynamic',
    verificationStatus: 'officially_sourced',
    instructionPrompt: 'Non-dominant hand flat palm up. Dominant hand in thumbs-up fist rests on palm; lift both together.',
    officialSourceNote: 'ISLRTC Module 1.3 (Polite & Useful Phrases).',
    isActive: true
  },
  {
    id: 'book',
    label: 'Book',
    hindiLabel: 'किताब',
    category: 'education',
    handRequirement: 'two_hands',
    motionType: 'dynamic',
    verificationStatus: 'officially_sourced',
    instructionPrompt: 'Both flat palms pressed together vertically, then opened outward like a book, pinky edges touching.',
    officialSourceNote: 'NCERT DIKSHA & ISLRTC Educational Glossary.',
    isActive: true
  },
  {
    id: 'time',
    label: 'Time',
    hindiLabel: 'समय',
    category: 'time',
    handRequirement: 'two_hands',
    motionType: 'dynamic',
    verificationStatus: 'officially_sourced',
    instructionPrompt: 'Non-dominant forearm horizontal across chest. Dominant index finger taps wrist twice (watch position).',
    officialSourceNote: 'ISLRTC Days & Time Glossary.',
    isActive: true
  },
  {
    id: 'thank_you',
    label: 'Thank You',
    hindiLabel: 'धन्यवाद',
    category: 'etiquette',
    handRequirement: 'one_hand',
    motionType: 'dynamic',
    verificationStatus: 'requires_expert_review',
    instructionPrompt: 'Dominant flat open hand touches fingers to chin/lips, then moves smoothly forward and slightly downward.',
    officialSourceNote: 'ISLRTC Module 1.3. Northern convention also accepts forehead touch with slight bow.',
    regionalVariantNote: 'Chin-to-forward movement selected for pilot consistency; forehead touch is common in North India.',
    isActive: true
  },
  {
    id: 'idle_noise',
    label: 'Idle / Noise',
    hindiLabel: 'विश्राम / अन्य',
    category: 'system',
    handRequirement: 'any',
    motionType: 'dynamic',
    verificationStatus: 'officially_sourced',
    instructionPrompt: 'Perform natural non-signing movements: resting hands on lap, face touching, adjusting glasses, or transitional gestures.',
    officialSourceNote: 'System Negative Rejection Class (Class 11). Required to reject false positives.',
    isActive: true
  }
];

/**
 * Returns all active vocabulary signs for data collection.
 */
export function getActiveISLSigns(): ISLSignDefinition[] {
  return ISL_VOCABULARY.filter((sign) => sign.isActive);
}

/**
 * Finds a sign definition by its machine ID.
 */
export function getISLSignById(id: string): ISLSignDefinition | undefined {
  return ISL_VOCABULARY.find((sign) => sign.id === id);
}
