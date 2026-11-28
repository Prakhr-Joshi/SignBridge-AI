/**
 * SignBridge AI — Centralized Application Information & Status Configuration
 * 
 * Source of truth for versioning, milestone definitions, prototype status,
 * and honest communication regarding AI recognition capabilities.
 */

export interface AppInfoConfig {
  name: string;
  version: string;
  milestone: string;
  stageLabel: string;
  subtitle: string;
  statusTag: string;
  visionStatus: {
    available: boolean;
    label: string;
    description: string;
  };
  recognitionStatus: {
    available: boolean;
    label: string;
    description: string;
    honestNotice: string;
  };
  ethicsNotice: string;
}

export const APP_INFO: AppInfoConfig = {
  name: 'SignBridge AI',
  version: '0.3.2',
  milestone: 'Milestone 03D-Prep',
  stageLabel: 'Research Prototype',
  subtitle: 'Two-way Indian Sign Language (ISL) Communication & Accessibility Platform',
  statusTag: 'PRE-RELEASE PROTOTYPE',
  visionStatus: {
    available: true,
    label: 'Vision Tracking Available',
    description: 'Real-time 21-point dual-hand landmark detection running client-side via MediaPipe Tasks Vision.'
  },
  recognitionStatus: {
    available: false,
    label: 'Trained ISL recognition model not yet available',
    description: 'Live hand tracking is available. Sign recognition is not yet available because genuine training data is pending.',
    honestNotice: 'We strictly refrain from generating fake predictions, synthetic accuracy metrics, or mocked recognition outputs.'
  },
  ethicsNotice: '100% Free, open-source, and privacy-preserving. Zero webcam frames, audio, or participant data ever leave your device.'
};
