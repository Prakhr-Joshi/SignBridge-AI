import React, { useState } from 'react';
import { TextInputPanel } from '../components/text-to-sign/TextInputPanel';
import { SignDisplayPlaceholder } from '../components/text-to-sign/SignDisplayPlaceholder';
import { VocabularyExplorer } from '../components/text-to-sign/VocabularyExplorer';
import { LanguageSelector } from '../components/common/LanguageSelector';
import { DEFAULT_LANGUAGE } from '../config/languages';
import { SupportedLanguage } from '../types';
import { ISLSignDefinition } from '../config/isl-vocabulary';
import { BookOpen, AlertTriangle } from 'lucide-react';

export const TextToSignPage: React.FC = () => {
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>(DEFAULT_LANGUAGE);
  const [submittedText, setSubmittedText] = useState<string | null>(null);
  const [selectedSignId, setSelectedSignId] = useState<string | null>(null);

  const handleTranslateRequested = (text: string) => {
    setSubmittedText(text);
  };

  const handleClear = () => {
    setSubmittedText(null);
  };

  const handleSelectSign = (sign: ISLSignDefinition) => {
    setSelectedSignId(sign.id);
  };

  return (
    <div className="space-y-8 py-4">
      {/* Page Title & Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-variant dark:bg-dark-surface-variant text-light-primary dark:text-dark-primary font-label text-label-sm mb-3">
            <span>Direction B</span>
            <span>•</span>
            <span>Text to Sign Synthesis</span>
          </div>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface tracking-tight">
            Text to Sign Translation
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1 max-w-2xl">
            Convert written text or spoken words into grammatically mapped Indian Sign Language glosses and visual sign demonstrations.
          </p>
        </div>

        {/* Language selector in top right */}
        <div className="w-full md:w-72">
          <LanguageSelector
            selectedLanguage={selectedLanguage}
            onSelectLanguage={setSelectedLanguage}
          />
        </div>
      </div>

      {/* Work in Progress Notice */}
      <div
        role="alert"
        className="flex items-start gap-3 p-4 rounded-lg bg-light-secondary-container/20 dark:bg-dark-secondary-container/20 border border-light-secondary/40 dark:border-dark-secondary/40 text-light-on-surface dark:text-dark-on-surface shadow-sm"
      >
        <AlertTriangle className="w-5 h-5 text-light-secondary dark:text-dark-secondary flex-shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
            Still working on Text to Sign
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            This feature is still under active development. Sign demonstrations and full sentence synthesis are incomplete and may show missing-media fallbacks.
          </p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Text Input (6 cols) */}
        <div className="lg:col-span-6 space-y-6">
          <TextInputPanel
            onTranslateRequested={handleTranslateRequested}
            selectedLanguageName={selectedLanguage.name}
          />

          {/* Educational Card: Understanding ISL Grammar */}
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-lg border border-light-outline-variant/40 dark:border-dark-outline-variant/40 p-5 shadow-sm space-y-4">
            <h4 className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface uppercase tracking-wider flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-light-primary dark:text-dark-primary" />
              Linguistic Note: Indian Sign Language Grammar
            </h4>

            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Indian Sign Language is an independent language with its own morphology and syntax, not an encoded transliteration of English or Hindi:
            </p>

            <div className="space-y-2.5 text-xs">
              <div className="p-3.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40">
                <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface block mb-1">
                  Word Order: Subject - Object - Verb (SOV)
                </span>
                <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant text-xs leading-relaxed">
                  English uses <em>S-V-O</em> ("I drink water"), whereas ISL follows <em>S-O-V</em> ("ME WATER DRINK"). SignBridge AI uses rule-based tokenization to re-order English input into ISL grammatical sequences.
                </p>
              </div>

              <div className="p-3.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40">
                <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface block mb-1">
                  Non-Manual Features (NMFs)
                </span>
                <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant text-xs leading-relaxed">
                  Head tilts, raised eyebrows, and mouth shapes change statements into questions ("Are you hungry?" vs "You are hungry").
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Sign Display Placeholder (6 cols) */}
        <div className="lg:col-span-6 space-y-6">
          <SignDisplayPlaceholder
            lastSubmittedText={submittedText}
            selectedLanguageName={selectedLanguage.name}
            onClear={handleClear}
            onSelectVocabularySign={handleSelectSign}
          />
        </div>
      </div>

      {/* Interactive ISL Vocabulary Explorer Section */}
      <section className="pt-2">
        <VocabularyExplorer
          selectedSignId={selectedSignId}
          onSelectSign={handleSelectSign}
        />
      </section>
    </div>
  );
};
