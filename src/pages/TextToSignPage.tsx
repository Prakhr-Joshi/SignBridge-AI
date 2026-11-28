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
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-sky-50 text-sky-700 text-xs font-semibold mb-2">
            <span>Direction B</span>
            <span>•</span>
            <span>Text to Sign Synthesis</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Text to Sign Translation
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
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
        className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 shadow-sm"
      >
        <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <h2 className="text-sm font-bold text-amber-950">
            Still working on Text to Sign
          </h2>
          <p className="text-xs text-amber-800 leading-relaxed">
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
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-indigo-600" />
              Linguistic Note: Indian Sign Language Grammar
            </h4>

            <p className="text-xs text-slate-600 leading-relaxed">
              Indian Sign Language is an independent language with its own morphology and syntax, not an encoded transliteration of English or Hindi:
            </p>

            <div className="space-y-2 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="font-semibold text-slate-800 block mb-1">
                  Word Order: Subject - Object - Verb (SOV)
                </span>
                <p className="text-slate-500 text-[11px] leading-relaxed">
                  English uses <em>S-V-O</em> ("I drink water"), whereas ISL follows <em>S-O-V</em> ("ME WATER DRINK"). SignBridge AI will use rule-based tokenization to re-order English input into ISL grammatical sequences.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="font-semibold text-slate-800 block mb-1">
                  Non-Manual Features (NMFs)
                </span>
                <p className="text-slate-500 text-[11px] leading-relaxed">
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
