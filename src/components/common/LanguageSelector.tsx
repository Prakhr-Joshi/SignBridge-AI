import React from 'react';
import { SUPPORTED_LANGUAGES } from '../../config/languages';
import { SupportedLanguage } from '../../types';
import { Globe, Check, AlertCircle } from 'lucide-react';

interface LanguageSelectorProps {
  selectedLanguage: SupportedLanguage;
  onSelectLanguage: (lang: SupportedLanguage) => void;
  className?: string;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  selectedLanguage,
  onSelectLanguage,
  className = ''
}) => {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
        <Globe className="w-3.5 h-3.5 text-indigo-600" />
        Sign Language Standard
      </label>

      <div className="relative">
        <select
          value={selectedLanguage.id}
          onChange={(e) => {
            const found = SUPPORTED_LANGUAGES.find((l) => l.id === e.target.value);
            if (found && found.status === 'active') {
              onSelectLanguage(found);
            }
          }}
          className="w-full bg-white border border-slate-300 hover:border-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-800 transition-all cursor-pointer shadow-sm appearance-none pr-10"
          aria-label="Select Sign Language"
        >
          {SUPPORTED_LANGUAGES.map((lang) => (
            <option
              key={lang.id}
              value={lang.id}
              disabled={lang.status !== 'active'}
            >
              {lang.name} ({lang.code}) {lang.status === 'active' ? '— Active' : '— (Planned)'}
            </option>
          ))}
        </select>

        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-500">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>

      <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
        {selectedLanguage.status === 'active' ? (
          <span className="flex items-center gap-1 text-emerald-700 font-medium">
            <Check className="w-3.5 h-3.5 text-emerald-600" />
            ISL vocabulary mapping selected
          </span>
        ) : (
          <span className="flex items-center gap-1 text-amber-700">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
            Language planned for future milestone
          </span>
        )}
      </div>
    </div>
  );
};
