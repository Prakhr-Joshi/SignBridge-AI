import { describe, it, expect } from 'vitest';
import { 
  TextToSignService, 
  textToSignService, 
  SUPPORTED_PHRASE_TEMPLATES 
} from '../src/services/ai/text-to-sign-service';
import { ISL_VOCABULARY, getISLSignById } from '../src/config/isl-vocabulary';

describe('Milestone Phase 1A: TextToSignService Unit Tests', () => {
  const service = TextToSignService.getInstance();

  describe('1. Input Normalization', () => {
    it('normalizes casing and trims whitespace', () => {
      expect(service.normalizeInput('   NAMASTE   ')).toBe('namaste');
      expect(service.normalizeInput('Water  Book')).toBe('water book');
    });

    it('strips common punctuation marks while preserving letters', () => {
      expect(service.normalizeInput('Namaste! How are you?')).toBe('namaste how are you');
      expect(service.normalizeInput('"Good", "Bad", Stop.')).toBe('good bad stop');
      expect(service.normalizeInput('food & water')).toBe('food water');
    });

    it('preserves Hindi / Devanagari script characters', () => {
      expect(service.normalizeInput('नमस्ते, धन्यवाद!')).toBe('नमस्ते धन्यवाद');
      expect(service.normalizeInput('  पानी  ')).toBe('पानी');
    });

    it('handles empty, null, or whitespace-only strings safely', () => {
      expect(service.normalizeInput('')).toBe('');
      expect(service.normalizeInput('    ')).toBe('');
      expect(service.normalizeInput(null as unknown as string)).toBe('');
    });
  });

  describe('2. Tokenization', () => {
    it('tokenizes normalized words correctly', () => {
      expect(service.tokenize('namaste good water')).toEqual(['namaste', 'good', 'water']);
      expect(service.tokenize('')).toEqual([]);
      expect(service.tokenize('single')).toEqual(['single']);
    });
  });

  describe('3. Single Token & Canonical Vocabulary Matching', () => {
    it('matches all 10 lexical signs by canonical ID case-insensitively', () => {
      const lexicalSignIds = [
        'namaste', 'good', 'bad', 'stop', 'eat', 
        'water', 'help', 'book', 'time', 'thank_you'
      ];

      for (const id of lexicalSignIds) {
        const match = service.matchSingleToken(id.toUpperCase());
        expect(match).not.toBeNull();
        expect(match?.sign.id).toBe(id);
      }
    });

    it('matches by canonical English label', () => {
      const match = service.matchSingleToken('Water');
      expect(match).not.toBeNull();
      expect(match?.sign.id).toBe('water');
    });

    it('matches by Hindi label', () => {
      expect(service.matchSingleToken('नमस्ते')?.sign.id).toBe('namaste');
      expect(service.matchSingleToken('पानी')?.sign.id).toBe('water');
      expect(service.matchSingleToken('किताब')?.sign.id).toBe('book');
      expect(service.matchSingleToken('मदद')?.sign.id).toBe('help');
    });

    it('does NOT match the negative rejection class idle_noise as a conversational sign', () => {
      expect(service.matchSingleToken('idle_noise')).toBeNull();
      expect(service.matchSingleToken('idle / noise')).toBeNull();
    });
  });

  describe('4. Verified Synonyms vs Unverified Synonyms Enforcement', () => {
    it('matches verified label component food to sign eat (sourced from Eat / Food)', () => {
      const match = service.matchSingleToken('food');
      expect(match).not.toBeNull();
      expect(match?.sign.id).toBe('eat');
      expect(match?.sourceType).toBe('verified_variant');
    });

    it('matches verified single-word variant thankyou to sign thank_you (from INCLUDE dataset)', () => {
      const match = service.matchSingleToken('thankyou');
      expect(match).not.toBeNull();
      expect(match?.sign.id).toBe('thank_you');
      expect(match?.sourceType).toBe('verified_variant');
    });

    it('STRICTLY REFRAINS from ungrounded synonyms (drink -> water, greeting -> namaste, thanks -> thank_you)', () => {
      // Must NOT automatically map drink to water
      expect(service.matchSingleToken('drink')).toBeNull();
      const resDrink = service.translate('drink');
      expect(resDrink.status).toBe('unsupported');
      expect(resDrink.unsupportedTokens).toContain('drink');

      // Must NOT automatically map greeting to namaste
      expect(service.matchSingleToken('greeting')).toBeNull();
      const resGreeting = service.translate('greeting');
      expect(resGreeting.status).toBe('unsupported');

      // Must NOT automatically map thanks to thank_you without documented verification
      expect(service.matchSingleToken('thanks')).toBeNull();
      const resThanks = service.translate('thanks');
      expect(resThanks.status).toBe('unsupported');
    });
  });

  describe('5. Supported Phrase Templates', () => {
    it('correctly identifies and translates the Greeting & Etiquette template', () => {
      const result = service.translate('Namaste, Thank You!');
      expect(result.status).toBe('template_matched');
      expect(result.glossSequence).toEqual(['NAMASTE', 'THANK_YOU']);
      expect(result.matchedSigns.length).toBe(2);
      expect(result.unsupportedTokens).toEqual([]);
      expect(result.statusNotice).toContain('ISLRTC Basic Curriculum');
    });

    it('correctly identifies and translates the Emergency Command template', () => {
      const result = service.translate('Stop, Help!');
      expect(result.status).toBe('template_matched');
      expect(result.glossSequence).toEqual(['STOP', 'HELP']);
      expect(result.status).toBe('template_matched');
    });

    it('correctly identifies and translates the Good Book template', () => {
      const result = service.translate('Good Book');
      expect(result.status).toBe('template_matched');
      expect(result.glossSequence).toEqual(['GOOD', 'BOOK']);
    });

    it('correctly identifies and translates the Sustenance template', () => {
      const result = service.translate('Food and Water');
      expect(result.status).toBe('template_matched');
      expect(result.glossSequence).toEqual(['EAT', 'WATER']);
    });
  });

  describe('6. Sequence Parsing & Unsupported Token Identification', () => {
    it('handles multi-word "thank you" as a single canonical sign', () => {
      const result = service.translate('Thank you');
      expect(result.status).toBe('fully_supported');
      expect(result.glossSequence).toEqual(['THANK_YOU']);
      expect(result.unsupportedTokens).toEqual([]);
    });

    it('handles mixed partially supported input (Thank you very much)', () => {
      const result = service.translate('Thank you very much');
      expect(result.status).toBe('partially_supported');
      expect(result.glossSequence).toEqual(['THANK_YOU']);
      expect(result.unsupportedTokens).toEqual(['very', 'much']);
    });

    it('identifies completely unsupported sentences without crashing or faking translations', () => {
      const result = service.translate('The quick brown fox jumps over the lazy dog');
      expect(result.status).toBe('unsupported');
      expect(result.matchedSigns.length).toBe(0);
      expect(result.glossSequence.length).toBe(0);
      expect(result.unsupportedTokens.length).toBeGreaterThan(0);
    });

    it('handles empty input gracefully', () => {
      const result = service.translate('');
      expect(result.status).toBe('unsupported');
      expect(result.statusLabel).toBe('Empty Input');
      expect(result.matchedSigns.length).toBe(0);
    });
  });

  describe('7. Sample Phrase Chips Validation', () => {
    const verifiedSampleChips = [
      'Namaste',
      'Thank You',
      'Good Book',
      'Stop, Help',
      'Food & Water',
      'Thank you very much'
    ];

    it('verifies every sample chip produces an honest, documented result', () => {
      for (const phrase of verifiedSampleChips) {
        const result = service.translate(phrase);
        // Every sample chip must match at least one sign
        expect(result.matchedSigns.length).toBeGreaterThan(0);
        // Status must be either fully_supported, template_matched, or partially_supported (for demonstrative honesty)
        expect(['fully_supported', 'template_matched', 'partially_supported']).toContain(result.status);
      }
    });
  });

  describe('8. Asynchronous Interface Contract', () => {
    it('resolves translateText async promise matching ITextToSignService interface', async () => {
      const result = await textToSignService.translateText('Namaste');
      expect(result.glossSequence).toEqual(['NAMASTE']);
      expect(result.status).toBe('fully_supported');
    });
  });
});
