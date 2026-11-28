import { SupportedLanguage } from '../types';

export const SUPPORTED_LANGUAGES: SupportedLanguage[] = [
  {
    id: 'isl',
    name: 'Indian Sign Language',
    nativeName: 'भारतीय सांकेतिक भाषा (ISL)',
    code: 'ISL',
    status: 'active',
    description: 'Initial primary focus of SignBridge AI, serving the Deaf and hard-of-hearing community across India.'
  },
  {
    id: 'asl',
    name: 'American Sign Language',
    nativeName: 'American Sign Language (ASL)',
    code: 'ASL',
    status: 'planned',
    description: 'Planned for future expansion once ISL milestone recognition benchmarks are established.'
  },
  {
    id: 'bsl',
    name: 'British Sign Language',
    nativeName: 'British Sign Language (BSL)',
    code: 'BSL',
    status: 'planned',
    description: 'Planned for future multi-lingual vocabulary expansion.'
  }
];

export const DEFAULT_LANGUAGE = SUPPORTED_LANGUAGES[0];
