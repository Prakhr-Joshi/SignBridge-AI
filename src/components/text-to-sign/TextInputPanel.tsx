import React, { useState } from 'react';
import { Send, RotateCcw, Mic, Lightbulb } from 'lucide-react';
import { Button } from '../ui/Button';

interface TextInputPanelProps {
  onTranslateRequested: (text: string) => void;
  selectedLanguageName: string;
}

export const TextInputPanel: React.FC<TextInputPanelProps> = ({
  onTranslateRequested,
  selectedLanguageName
}) => {
  const [inputText, setInputText] = useState('');
  const maxLength = 250;

  const samplePhrases = [
    'Namaste',
    'How are you?',
    'Thank you very much',
    'Nice to meet you',
    'Welcome to India'
  ];

  const handleClear = () => {
    setInputText('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    onTranslateRequested(inputText.trim());
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Header & Character Count */}
        <div className="flex items-center justify-between">
          <label htmlFor="text-input" className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <span>Input Sentence / Phrase</span>
            <span className="text-[11px] font-normal lowercase text-slate-400">
              (will map to {selectedLanguageName})
            </span>
          </label>
          <span className={`text-xs ${inputText.length > maxLength * 0.9 ? 'text-amber-600 font-semibold' : 'text-slate-400'}`}>
            {inputText.length}/{maxLength}
          </span>
        </div>

        {/* Text Area */}
        <div className="relative">
          <textarea
            id="text-input"
            rows={4}
            value={inputText}
            maxLength={maxLength}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type a sentence in plain English or Hindi (e.g. 'How are you?' or 'Namaste')..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all resize-none font-medium"
          />
        </div>

        {/* Sample Phrases Chips */}
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-2 font-medium">
            <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
            <span>Try sample phrases:</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {samplePhrases.map((phrase, idx) => (
              <button
                type="button"
                key={idx}
                onClick={() => setInputText(phrase)}
                className="text-xs bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-600 px-2.5 py-1 rounded-lg border border-slate-200/70 hover:border-indigo-200 transition-all"
              >
                {phrase}
              </button>
            ))}
          </div>
        </div>

        {/* Action Controls */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={handleClear}
              disabled={!inputText}
            >
              Clear
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={<Mic className="w-3.5 h-3.5 text-slate-400" />}
              title="Voice input will be integrated in Milestone 4 via Web Speech API"
              aria-label="Voice input unavailable in this prototype"
              disabled
            >
              Voice
            </Button>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            icon={<Send className="w-4 h-4" />}
            disabled={!inputText.trim()}
          >
            Translate to Sign
          </Button>
        </div>
      </form>
    </div>
  );
};
