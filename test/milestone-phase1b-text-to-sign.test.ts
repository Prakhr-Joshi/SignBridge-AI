import { describe, it, expect } from 'vitest';
import { 
  TextToSignService, 
  textToSignService, 
  SUPPORTED_PHRASE_TEMPLATES 
} from '../src/services/ai/text-to-sign-service';
import { ISL_VOCABULARY, getISLSignById } from '../src/config/isl-vocabulary';

describe('SignBridge AI — Complete Text-to-Sign Feature Tests (Milestone Phase 1B)', () => {
  const service = TextToSignService.getInstance();

  describe('1. English & Hindi Normalization and Punctuation Handling', () => {
    it('normalizes Latin casing and trims whitespace', () => {
      expect(service.normalizeInput('   NAMASTE   ')).toBe('namaste');
      expect(service.normalizeInput('WATER  BOOK')).toBe('water book');
    });

    it('strips English punctuation while preserving word boundaries', () => {
      expect(service.normalizeInput('“Namaste!” How are you?')).toBe('namaste how are you');
      expect(service.normalizeInput('"Good", "Bad", Stop.')).toBe('good bad stop');
      expect(service.normalizeInput('Food & Water / Sustenance')).toBe('food water sustenance');
    });

    it('cleans Hindi / Devanagari punctuation (danda ।, double danda ॥) while preserving letters', () => {
      expect(service.normalizeInput('नमस्ते। धन्यवाद॥')).toBe('नमस्ते धन्यवाद');
      expect(service.normalizeInput('खाना, पानी!')).toBe('खाना पानी');
      expect(service.normalizeInput('  समय  ')).toBe('समय');
    });

    it('handles empty, null, or whitespace-only inputs safely', () => {
      expect(service.normalizeInput('')).toBe('');
      expect(service.normalizeInput('   \t\n  ')).toBe('');
      expect(service.normalizeInput(null as unknown as string)).toBe('');
      expect(service.normalizeInput(undefined as unknown as string)).toBe('');
    });
  });

  describe('2. Canonical English & Variant Lexical Matching', () => {
    const canonicalSigns = [
      'namaste', 'good', 'bad', 'stop', 'eat',
      'water', 'help', 'book', 'time', 'thank_you'
    ];

    it('matches each of the 10 canonical signs by ID', () => {
      for (const id of canonicalSigns) {
        const match = service.matchSingleToken(id);
        expect(match).not.toBeNull();
        expect(match?.sign.id).toBe(id);
      }
    });

    it('matches each canonical sign by its English label case-insensitively', () => {
      expect(service.matchSingleToken('Good')?.sign.id).toBe('good');
      expect(service.matchSingleToken('BAD')?.sign.id).toBe('bad');
      expect(service.matchSingleToken('Water')?.sign.id).toBe('water');
      expect(service.matchSingleToken('Help')?.sign.id).toBe('help');
      expect(service.matchSingleToken('Book')?.sign.id).toBe('book');
      expect(service.matchSingleToken('Time')?.sign.id).toBe('time');
      expect(service.matchSingleToken('Stop')?.sign.id).toBe('stop');
    });

    it('matches verified lexical variants (food -> eat, thankyou -> thank_you)', () => {
      const foodMatch = service.matchSingleToken('food');
      expect(foodMatch).not.toBeNull();
      expect(foodMatch?.sign.id).toBe('eat');
      expect(foodMatch?.sourceType).toBe('verified_variant');

      const thankyouMatch = service.matchSingleToken('thankyou');
      expect(thankyouMatch).not.toBeNull();
      expect(thankyouMatch?.sign.id).toBe('thank_you');
      expect(thankyouMatch?.sourceType).toBe('verified_variant');
    });

    it('rejects unverified synonyms strictly without guessing', () => {
      // Must NOT guess drink -> water, hello -> namaste, thanks -> thank_you, quit -> stop
      expect(service.matchSingleToken('drink')).toBeNull();
      expect(service.matchSingleToken('hello')).toBeNull();
      expect(service.matchSingleToken('thanks')).toBeNull();
      expect(service.matchSingleToken('quit')).toBeNull();
      expect(service.matchSingleToken('halt')).toBeNull();
    });
  });

  describe('3. Hindi Lexical Matching', () => {
    it('matches all 10 lexical signs by exact Hindi label', () => {
      const hindiPairs: [string, string][] = [
        ['नमस्ते', 'namaste'],
        ['अच्छा', 'good'],
        ['बुरा', 'bad'],
        ['रुको', 'stop'],
        ['खाना', 'eat'],
        ['पानी', 'water'],
        ['मदद', 'help'],
        ['किताब', 'book'],
        ['समय', 'time'],
        ['धन्यवाद', 'thank_you']
      ];

      for (const [hindi, expectedId] of hindiPairs) {
        const match = service.matchSingleToken(hindi);
        expect(match).not.toBeNull();
        expect(match?.sign.id).toBe(expectedId);
        expect(match?.sourceType).toBe('hindi_label');
      }
    });
  });

  describe('4. Multi-Word 2-Gram Scanning and Order Preservation', () => {
    it('matches "thank you" as a single sign before individual tokens', () => {
      const result = service.translate('Thank you');
      expect(result.status).toBe('fully_supported');
      expect(result.matchedSigns.length).toBe(1);
      expect(result.matchedSigns[0].sign.id).toBe('thank_you');
      expect(result.glossSequence).toEqual(['THANK_YOU']);
      expect(result.unsupportedTokens).toEqual([]);
    });

    it('preserves exact token sequence order in multi-sign queries', () => {
      const result = service.translate('time book');
      expect(result.status).toBe('fully_supported');
      expect(result.glossSequence).toEqual(['TIME', 'BOOK']);
      expect(result.matchedSigns[0].sign.id).toBe('time');
      expect(result.matchedSigns[1].sign.id).toBe('book');
    });

    it('preserves reverse order when requested', () => {
      const result = service.translate('book time');
      expect(result.status).toBe('fully_supported');
      expect(result.glossSequence).toEqual(['BOOK', 'TIME']);
      expect(result.matchedSigns[0].sign.id).toBe('book');
      expect(result.matchedSigns[1].sign.id).toBe('time');
    });
  });

  describe('5. Phrase Template Matching (ISLRTC Curriculum)', () => {
    it('matches Greeting & Etiquette template in English and Hindi', () => {
      const enResult = service.translate('namaste thank you');
      expect(enResult.status).toBe('template_matched');
      expect(enResult.glossSequence).toEqual(['NAMASTE', 'THANK_YOU']);
      expect(enResult.templateName).toContain('Greeting & Etiquette');

      const hiResult = service.translate('नमस्ते धन्यवाद');
      expect(hiResult.status).toBe('template_matched');
      expect(hiResult.glossSequence).toEqual(['NAMASTE', 'THANK_YOU']);
    });

    it('matches Emergency Command template', () => {
      const result = service.translate('stop help');
      expect(result.status).toBe('template_matched');
      expect(result.glossSequence).toEqual(['STOP', 'HELP']);
      expect(result.templateName).toContain('Emergency Command');
    });

    it('matches Adjective-Noun template (good book)', () => {
      const result = service.translate('good book');
      expect(result.status).toBe('template_matched');
      expect(result.glossSequence).toEqual(['GOOD', 'BOOK']);
      expect(result.templateName).toContain('Good Book');
    });

    it('matches Food & Water sustenance pair', () => {
      const result = service.translate('food water');
      expect(result.status).toBe('template_matched');
      expect(result.glossSequence).toEqual(['EAT', 'WATER']);
    });
  });

  describe('6. Partial Matches and Unsupported Word Tracking', () => {
    it('tracks unsupported words individually when mixed with supported signs', () => {
      const result = service.translate('Water please');
      expect(result.status).toBe('partially_supported');
      expect(result.glossSequence).toEqual(['WATER']);
      expect(result.unsupportedTokens).toEqual(['please']);
    });

    it('handles "Thank you very much" reporting very and much as unsupported', () => {
      const result = service.translate('Thank you very much');
      expect(result.status).toBe('partially_supported');
      expect(result.glossSequence).toEqual(['THANK_YOU']);
      expect(result.unsupportedTokens).toEqual(['very', 'much']);
    });

    it('reports fully unsupported input without generating any mock data', () => {
      const result = service.translate('satellite galaxy orbit');
      expect(result.status).toBe('unsupported');
      expect(result.matchedSigns).toEqual([]);
      expect(result.glossSequence).toEqual([]);
      expect(result.unsupportedTokens).toEqual(['satellite', 'galaxy', 'orbit']);
    });

    it('reports empty input gracefully', () => {
      const result = service.translate('');
      expect(result.status).toBe('unsupported');
      expect(result.statusLabel).toBe('Empty Input');
      expect(result.matchedSigns).toHaveLength(0);
      expect(result.glossSequence).toHaveLength(0);
      expect(result.unsupportedTokens).toHaveLength(0);
    });
  });

  describe('7. Media Fallback & Articulation Metadata Integrity', () => {
    it('ensures all 10 lexical signs in ISL_VOCABULARY have verified curriculum instruction prompts', () => {
      const lexicalSigns = ISL_VOCABULARY.filter((s) => s.isActive && s.id !== 'idle_noise');
      expect(lexicalSigns).toHaveLength(10);

      for (const sign of lexicalSigns) {
        expect(sign.instructionPrompt).toBeTruthy();
        expect(sign.instructionPrompt.length).toBeGreaterThan(15);
        expect(sign.officialSourceNote).toBeTruthy();
        expect(sign.hindiLabel).toBeTruthy();
      }
    });

    it('verifies that signs currently lack unverified/fake video URLs (honest missing-media fallback)', () => {
      const lexicalSigns = ISL_VOCABULARY.filter((s) => s.isActive && s.id !== 'idle_noise');
      for (const sign of lexicalSigns) {
        // Must be undefined or empty string until genuinely licensed video is recorded
        expect(sign.videoUrl).toBeUndefined();
      }
    });

    it('verifies regional variant notes exist where linguistically appropriate', () => {
      const badSign = getISLSignById('bad');
      expect(badSign).toBeDefined();
      expect(badSign?.regionalVariantNote).toContain('pinky');
      expect(badSign?.regionalVariantNote).toContain('thumbs-down');
    });
  });

  describe('8. Asynchronous Service Interface Contract', () => {
    it('fulfills translateText promise for single and multi-word inputs', async () => {
      const result = await textToSignService.translateText('Good Book');
      expect(result.glossSequence).toEqual(['GOOD', 'BOOK']);
      expect(result.status).toBe('template_matched');
    });
  });
});
