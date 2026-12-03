/**
 * SignBridge AI — Text-to-Sign Translation Service
 * 
 * Milestone Phase 1A: Modular, deterministic text-to-sign matching engine.
 * 
 * Strict Linguistic & Architecture Boundaries:
 * 1. Independent of React components and UI state.
 * 2. Distinguishes fully supported, template-matched, partially supported, and unsupported input.
 * 3. Never invents unsupported synonyms (e.g. does NOT map 'drink' -> 'water', 'greeting' -> 'namaste', 'thanks' -> 'thank_you').
 * 4. Recognizes verified canonical IDs, labels, Hindi labels, and documented variants (e.g. 'food' -> 'eat' from 'Eat / Food').
 * 5. Identifies unsupported tokens individually without silently discarding them.
 */

import { 
  ITextToSignService, 
  TextToSignResult, 
  TranslationMatchStatus, 
  MatchedSignItem 
} from './types';
import { 
  ISL_VOCABULARY, 
  ISLSignDefinition, 
  getISLSignById 
} from '../../config/isl-vocabulary';

export interface SupportedPhraseTemplate {
  id: string;
  name: string;
  patterns: string[]; // Normalized pattern strings
  signIds: string[];  // Ordered sequence of canonical sign IDs
  description: string;
  curriculumReference: string;
}

/**
 * Verified Phrase Templates supported by SignBridge AI's 10-sign lexicon.
 * Sourced directly from ISLRTC curriculum modules and basic phrase guidelines.
 */
export const SUPPORTED_PHRASE_TEMPLATES: SupportedPhraseTemplate[] = [
  {
    id: 'greeting_etiquette',
    name: 'Greeting & Etiquette Sequence',
    patterns: [
      'namaste thank you',
      'namaste thankyou',
      'namaste and thank you',
      'नमस्ते धन्यवाद'
    ],
    signIds: ['namaste', 'thank_you'],
    description: 'Traditional Indian greeting followed by polite acknowledgment.',
    curriculumReference: 'ISLRTC Basic Curriculum Modules 1.2 & 1.3'
  },
  {
    id: 'emergency_command',
    name: 'Emergency Command Sequence',
    patterns: [
      'stop help',
      'help stop',
      'help please stop',
      'रुको मदद',
      'मदद रुको'
    ],
    signIds: ['stop', 'help'],
    description: 'Emergency stop command coupled with distress signal.',
    curriculumReference: 'ISLRTC Module 1.3 (Emergency & Commands)'
  },
  {
    id: 'adjective_noun_book',
    name: 'Adjective-Noun Phrase (Good Book)',
    patterns: [
      'good book',
      'a good book',
      'the good book',
      'अच्छा किताब',
      'अच्छी किताब'
    ],
    signIds: ['good', 'book'],
    description: 'Positive evaluative adjective modifying educational noun.',
    curriculumReference: 'ISLRTC Module 1.3 & Educational Glossary'
  },
  {
    id: 'food_water_sustenance',
    name: 'Sustenance Pair (Food & Water)',
    patterns: [
      'eat water',
      'food water',
      'food and water',
      'eat and water',
      'खाना पानी',
      'खाना और पानी'
    ],
    signIds: ['eat', 'water'],
    description: 'Basic daily sustenance requests for nourishment and hydration.',
    curriculumReference: 'ISLRTC Module 3.2 (Food & Drink Items)'
  }
];

export class TextToSignService implements ITextToSignService {
  private static instance: TextToSignService | null = null;

  public static getInstance(): TextToSignService {
    if (!TextToSignService.instance) {
      TextToSignService.instance = new TextToSignService();
    }
    return TextToSignService.instance;
  }

  /**
   * Cleans and normalizes raw user input:
   * - Trims leading/trailing whitespace
   * - Normalizes multiple spaces to single spaces
   * - Removes non-alphanumeric punctuation while preserving Devanagari and Latin letters
   * - Converts Latin text to lowercase
   */
  public normalizeInput(text: string): string {
    if (!text) return '';
    return text
      .trim()
      .toLowerCase()
      // Replace Latin and Hindi punctuation with spaces while preserving Latin/Devanagari letters
      .replace(/[.,/#!$%^&*;:{}=\-_`~()?"'–—।॥“”‘’<>@+]/g, ' ')
      // Collapse multiple whitespace
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Tokenizes normalized text into distinct words.
   */
  public tokenize(normalizedText: string): string[] {
    if (!normalizedText) return [];
    return normalizedText.split(' ').filter(Boolean);
  }

  /**
   * Matches a single token against verified vocabulary entries.
   * Checks:
   * 1. Machine ID exact match (e.g. 'namaste', 'water')
   * 2. Canonical English label exact match (e.g. 'good', 'bad')
   * 3. Hindi label exact match (e.g. 'नमस्ते', 'पानी')
   * 4. Documented label components (e.g. 'food' from 'Eat / Food', 'eat' from 'Eat / Food')
   * 5. Documented single-token variants (e.g. 'thankyou' -> 'thank_you')
   * 
   * Strictly refrains from ungrounded synonyms (e.g. does NOT map 'drink' -> 'water').
   */
  public matchSingleToken(token: string): { sign: ISLSignDefinition; sourceType: MatchedSignItem['sourceType'] } | null {
    const clean = token.toLowerCase();

    // 1. Direct ID match
    const byId = ISL_VOCABULARY.find((s) => s.isActive && s.id.toLowerCase() === clean);
    if (byId && byId.id !== 'idle_noise') {
      return { sign: byId, sourceType: 'canonical_id' };
    }

    // 2. Canonical label match (ignoring case)
    const byLabel = ISL_VOCABULARY.find((s) => s.isActive && s.label.toLowerCase() === clean);
    if (byLabel && byLabel.id !== 'idle_noise') {
      return { sign: byLabel, sourceType: 'canonical_label' };
    }

    // 3. Hindi label match
    const byHindi = ISL_VOCABULARY.find((s) => s.isActive && s.hindiLabel.toLowerCase() === clean);
    if (byHindi && byHindi.id !== 'idle_noise') {
      return { sign: byHindi, sourceType: 'hindi_label' };
    }

    // 4. Documented multi-label components (e.g. Sign 'eat' has label 'Eat / Food')
    if (clean === 'food' || clean === 'eat') {
      const eatSign = getISLSignById('eat');
      if (eatSign) return { sign: eatSign, sourceType: 'verified_variant' };
    }

    // 5. Documented single-word variant for Thank You ('thankyou' from INCLUDE dataset)
    if (clean === 'thankyou') {
      const thankSign = getISLSignById('thank_you');
      if (thankSign) return { sign: thankSign, sourceType: 'verified_variant' };
    }

    return null;
  }

  /**
   * Checks if normalized input matches an approved multi-sign phrase template.
   */
  public matchPhraseTemplate(normalizedText: string): SupportedPhraseTemplate | null {
    if (!normalizedText) return null;
    for (const tmpl of SUPPORTED_PHRASE_TEMPLATES) {
      if (tmpl.patterns.includes(normalizedText)) {
        return tmpl;
      }
    }
    return null;
  }

  /**
   * Synchronously translates a text string into a structured ISL translation result.
   */
  public translate(rawText: string): TextToSignResult {
    const timestamp = Date.now();
    const originalText = rawText || '';
    const normalizedText = this.normalizeInput(originalText);

    // Empty input handling
    if (!normalizedText) {
      return {
        originalText,
        normalizedText: '',
        status: 'unsupported',
        statusLabel: 'Empty Input',
        statusNotice: 'Please enter a word or sentence to translate.',
        matchedSigns: [],
        glossSequence: [],
        unsupportedTokens: [],
        timestamp
      };
    }

    // 1. Check for explicit phrase template match first
    const templateMatch = this.matchPhraseTemplate(normalizedText);
    if (templateMatch) {
      const matchedSigns: MatchedSignItem[] = [];
      const glossSequence: string[] = [];

      for (const signId of templateMatch.signIds) {
        const sign = getISLSignById(signId);
        if (sign) {
          matchedSigns.push({
            sign,
            matchedToken: sign.label,
            sourceType: 'template'
          });
          glossSequence.push(sign.id.toUpperCase());
        }
      }

      return {
        originalText,
        normalizedText,
        status: 'template_matched',
        statusLabel: `Template Matched: ${templateMatch.name}`,
        statusNotice: `Prototype phrase template match. Verified against ${templateMatch.curriculumReference}. Note: Experimental phrase template match, not complete autonomous ISL grammatical synthesis.`,
        matchedSigns,
        glossSequence,
        unsupportedTokens: [],
        templateName: templateMatch.name,
        templateReference: templateMatch.curriculumReference,
        timestamp
      };
    }

    // 2. Tokenize and perform sequence scanning with 2-gram multi-word lookahead
    // This allows "thank you" to be matched as a single sign before individual words are checked.
    const tokens = this.tokenize(normalizedText);
    const matchedSigns: MatchedSignItem[] = [];
    const glossSequence: string[] = [];
    const unsupportedTokens: string[] = [];
    
    // Stop words that are grammatical connectors in English but not lexical signs
    const grammaticalConnectors = new Set(['and', 'the', 'a', 'an', 'to', 'is', 'are', 'am']);

    let i = 0;
    while (i < tokens.length) {
      // Check 2-gram (e.g. "thank you")
      if (i + 1 < tokens.length) {
        const bigram = `${tokens[i]} ${tokens[i + 1]}`;
        if (bigram === 'thank you') {
          const thankSign = getISLSignById('thank_you');
          if (thankSign) {
            matchedSigns.push({
              sign: thankSign,
              matchedToken: 'thank you',
              sourceType: 'canonical_label'
            });
            glossSequence.push(thankSign.id.toUpperCase());
            i += 2;
            continue;
          }
        }
      }

      // Check single token
      const token = tokens[i];
      const match = this.matchSingleToken(token);

      if (match) {
        matchedSigns.push({
          sign: match.sign,
          matchedToken: token,
          sourceType: match.sourceType
        });
        glossSequence.push(match.sign.id.toUpperCase());
      } else {
        // Check if it's a minor grammatical connector
        if (!grammaticalConnectors.has(token)) {
          unsupportedTokens.push(token);
        }
      }
      i++;
    }

    // 3. Determine status classification
    let status: TranslationMatchStatus;
    let statusLabel: string;
    let statusNotice: string;

    if (matchedSigns.length > 0 && unsupportedTokens.length === 0) {
      status = 'fully_supported';
      statusLabel = matchedSigns.length === 1 
        ? 'Verified Vocabulary Sign Matched' 
        : 'All Tokens Matched to Verified Signs';
      statusNotice = 'All matched signs are traced to official ISLRTC curriculum specifications. Prototype phrase match, not continuous autonomous ISL translation.';
    } else if (matchedSigns.length > 0 && unsupportedTokens.length > 0) {
      status = 'partially_supported';
      statusLabel = `Partially Supported (${matchedSigns.length} sign${matchedSigns.length > 1 ? 's' : ''} matched, ${unsupportedTokens.length} unsupported)`;
      statusNotice = `Supported sign(s) matched: [${glossSequence.join(', ')}]. Unsupported word(s) in this prototype: [${unsupportedTokens.join(', ')}].`;
    } else {
      status = 'unsupported';
      statusLabel = 'Vocabulary Not Found in Prototype';
      statusNotice = `The entered words [${tokens.join(', ')}] are not currently part of the 10 verified lexical signs in this prototype. Zero mock data is generated.`;
    }

    return {
      originalText,
      normalizedText,
      status,
      statusLabel,
      statusNotice,
      matchedSigns,
      glossSequence,
      unsupportedTokens,
      timestamp
    };
  }

  /**
   * Asynchronous interface method adhering to ITextToSignService contract.
   */
  public async translateText(text: string, _targetLanguageId?: string): Promise<TextToSignResult> {
    return Promise.resolve(this.translate(text));
  }
}

export const textToSignService = TextToSignService.getInstance();
