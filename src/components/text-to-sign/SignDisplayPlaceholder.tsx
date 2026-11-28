import React from 'react';
import { Film, Play, RotateCcw, Info, Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { ISL_VOCABULARY, ISLSignDefinition } from '../../config/isl-vocabulary';

interface SignDisplayPlaceholderProps {
  lastSubmittedText: string | null;
  selectedLanguageName: string;
  onClear: () => void;
  onSelectVocabularySign?: (sign: ISLSignDefinition) => void;
}

export const SignDisplayPlaceholder: React.FC<SignDisplayPlaceholderProps> = ({
  lastSubmittedText,
  selectedLanguageName,
  onClear,
  onSelectVocabularySign
}) => {
  // Check if submitted text directly matches any verified sign
  const matchedSign = React.useMemo<ISLSignDefinition | null>(() => {
    if (!lastSubmittedText) return null;
    const clean = lastSubmittedText.trim().toLowerCase();
    return (
      ISL_VOCABULARY.find(
        (s) =>
          s.id.toLowerCase() === clean ||
          s.label.toLowerCase() === clean ||
          s.hindiLabel.toLowerCase() === clean ||
          clean.includes(s.label.toLowerCase()) ||
          clean.includes(s.id.toLowerCase())
      ) || null
    );
  }, [lastSubmittedText]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
            <Film className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-800 text-sm">Sign Demonstration View</h3>
            <p className="text-[11px] text-slate-500">Output: {selectedLanguageName}</p>
          </div>
        </div>

        {lastSubmittedText && (
          <Button
            variant="ghost"
            size="sm"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={onClear}
            title="Reset demonstration view"
          >
            Reset
          </Button>
        )}
      </div>

      {/* Main Display Container */}
      <div className="my-4 flex-1 min-h-[260px] bg-slate-900 rounded-xl overflow-hidden border border-slate-800 relative flex flex-col items-center justify-center p-6 text-center">
        {lastSubmittedText ? (
          <div className="max-w-md w-full space-y-4">
            <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700/60 text-left">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Submitted Input:
              </span>
              <p className="text-white text-sm font-semibold mt-0.5">
                "{lastSubmittedText}"
              </p>
            </div>

            {matchedSign ? (
              /* Verified Sign Match Found */
              <div className="p-4 bg-emerald-950/40 border border-emerald-800/60 rounded-xl text-left space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-300 text-xs font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Verified Sign Matched: {matchedSign.label} ({matchedSign.hindiLabel})</span>
                  </div>
                  <span className="text-[10px] bg-emerald-900/60 text-emerald-200 px-2 py-0.5 rounded border border-emerald-700/50">
                    Official ISLRTC
                  </span>
                </div>
                <p className="text-xs text-emerald-100/90 leading-relaxed">
                  <strong>Instruction:</strong> {matchedSign.instructionPrompt}
                </p>
                <div className="text-[11px] text-emerald-300/80">
                  <span>Requirement: </span>
                  <span className="capitalize font-semibold">{matchedSign.handRequirement.replace('_', ' ')}</span>
                  <span> • </span>
                  <span className="capitalize font-semibold">{matchedSign.motionType} Motion</span>
                </div>
                {onSelectVocabularySign && (
                  <button
                    type="button"
                    onClick={() => onSelectVocabularySign(matchedSign)}
                    className="mt-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 underline"
                  >
                    View full curriculum entry in Explorer $\rightarrow$
                  </button>
                )}
              </div>
            ) : (
              /* Unsupported Word Notice */
              <div className="p-4 bg-amber-950/40 border border-amber-800/60 rounded-xl text-left space-y-2">
                <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0" />
                  <span>Verified Vocabulary Notice</span>
                </div>
                <p className="text-xs text-amber-100/90 leading-relaxed">
                  This word or phrase is not currently included in the verified vocabulary available in this prototype.
                </p>
                <p className="text-[11px] text-amber-200/70 leading-relaxed">
                  Indian Sign Language follows distinct grammar (SOV) and morphology. Continuous automatic fingerspelling and sign synthesis are planned for Milestone 4.
                </p>
              </div>
            )}

            <div className="flex items-center justify-center gap-2 text-xs text-slate-400 pt-1">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Zero Mock AI: No simulated fake video or avatar animation is generated.</span>
            </div>
          </div>
        ) : (
          <div className="max-w-sm space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mx-auto text-slate-400">
              <Play className="w-6 h-6 text-indigo-400 ml-0.5" />
            </div>
            <h4 className="text-white font-semibold text-sm">
              Sign Video / Avatar Display
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Enter a sentence on the left or select an entry from the Vocabulary Explorer below to inspect verified ISL sign demonstrations.
            </p>
          </div>
        )}

        {/* Milestone Indicator Badge */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] text-slate-400 pointer-events-none">
          <span className="bg-slate-800/80 backdrop-blur px-2.5 py-1 rounded-md border border-slate-700">
            Pipeline: Natural Language $\rightarrow$ ISL Gloss $\rightarrow$ Sign Visuals
          </span>
          <span className="bg-indigo-900/60 text-indigo-300 px-2 py-0.5 rounded border border-indigo-700/50">
            Planned: Milestone 4
          </span>
        </div>
      </div>

      {/* Honest Milestone Notice */}
      <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex items-start gap-2.5 text-xs text-slate-600">
        <Info className="w-4 h-4 text-indigo-600 flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-slate-800">
            About Text-to-Sign Implementation:
          </p>
          <p className="leading-relaxed">
            SignBridge AI strictly avoids synthetic deepfake videos or ungrounded translations. Milestone 4 will integrate verified video clips and 3D avatar keyframes based on authentic ISLRTC lexical resources.
          </p>
        </div>
      </div>
    </div>
  );
};
