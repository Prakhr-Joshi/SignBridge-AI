import { RoadmapMilestone } from '../types';

export const ROADMAP_MILESTONES: RoadmapMilestone[] = [
  {
    step: 1,
    title: 'Project Foundation & Accessible UI',
    description: 'Modern, responsive interface with dual-direction communication layout, camera preview controls, and modular architecture.',
    status: 'completed',
    targetTech: 'React, TypeScript, Tailwind CSS, Vite'
  },
  {
    step: 2,
    title: 'Vision Pipeline & Landmark Tracking',
    description: 'Real-time two-hand landmark extraction running 100% locally in the browser with zero cloud costs.',
    status: 'completed',
    targetTech: '@mediapipe/tasks-vision (WASM + WebGL)'
  },
  {
    step: 3,
    title: 'Data Collection & Preprocessing Architecture (M03B/C/D-Prep)',
    description: 'In-browser recording studio, 137D canonical normalization, export validation, and anti-leakage audit pipeline (model training paused pending adult deaf volunteer dataset).',
    status: 'in-progress',
    targetTech: 'TypeScript, Landmark Normalizer, Frame Buffer, Python Auditor'
  },
  {
    step: 4,
    title: 'Text-to-Sign Demonstration & Dictionary',
    description: 'Lexical parsing of natural text into ISL grammatical sequences and visual sign demonstrations (video/illustration bank).',
    status: 'planned',
    targetTech: 'Rule-based NLP + Open ISL Dictionary'
  },
  {
    step: 5,
    title: 'Speech Synthesis & 3D Signing Avatar',
    description: 'Voice output for recognized signs (Web Speech API) and 3D avatar rendering for continuous sign generation.',
    status: 'planned',
    targetTech: 'Three.js / Web Speech Synthesis'
  }
];
