import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Film, 
  RotateCcw, 
  Info, 
  Sparkles, 
  AlertCircle, 
  CheckCircle2, 
  ChevronLeft, 
  ChevronRight,
  Layers,
  BookOpen,
  VideoOff,
  Keyboard
} from 'lucide-react';
import { Button } from '../ui/Button';
import { ISLSignDefinition } from '../../config/isl-vocabulary';
import { textToSignService } from '../../services/ai/text-to-sign-service';
import { TextToSignResult } from '../../services/ai/types';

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
  const [currentSignIndex, setCurrentSignIndex] = useState<number>(0);
  const [videoError, setVideoError] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [isLooping, setIsLooping] = useState<boolean>(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Compute structured translation result using TextToSignService
  const translationResult = useMemo<TextToSignResult | null>(() => {
    if (!lastSubmittedText) return null;
    return textToSignService.translate(lastSubmittedText);
  }, [lastSubmittedText]);

  // Reset sequence index and video state whenever submitted text changes
  useEffect(() => {
    setCurrentSignIndex(0);
    setVideoError(false);
  }, [lastSubmittedText]);

  // Update playback speed when rate changes
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, currentSignIndex]);

  const matchedSigns = translationResult?.matchedSigns ?? [];
  const totalSigns = matchedSigns.length;
  const currentSignItem = totalSigns > 0 ? matchedSigns[currentSignIndex] : null;
  const currentSign = currentSignItem?.sign ?? null;

  const handlePrevSign = () => {
    setCurrentSignIndex((prev) => Math.max(0, prev - 1));
    setVideoError(false);
  };

  const handleNextSign = () => {
    setCurrentSignIndex((prev) => Math.min(totalSigns - 1, prev + 1));
    setVideoError(false);
  };

  // Keyboard navigation for sequence navigation (Left/Right arrows)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (totalSigns <= 1) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrevSign();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNextSign();
    }
  };

  return (
    <div 
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      role="region"
      aria-label="Indian Sign Language Demonstration View"
      className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col h-full focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
            <Film className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-800 text-sm">Sign Demonstration View</h3>
            <p className="text-[11px] text-slate-500">Target Output: {selectedLanguageName}</p>
          </div>
        </div>

        {lastSubmittedText && (
          <Button
            variant="ghost"
            size="sm"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={onClear}
            title="Reset demonstration view"
            aria-label="Reset demonstration view"
          >
            Reset
          </Button>
        )}
      </div>

      {/* Main Display Container */}
      <div className="my-4 flex-1 min-h-[340px] bg-slate-900 rounded-xl overflow-hidden border border-slate-800 relative flex flex-col justify-between p-5 text-left">
        {lastSubmittedText && translationResult ? (
          <div className="w-full space-y-4">
            {/* Input Header & Translation Status Strip */}
            <div className="p-3 bg-slate-800/90 rounded-xl border border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="truncate">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                  Input Phrase
                </span>
                <p className="text-white text-sm font-semibold truncate">
                  "{lastSubmittedText}"
                </p>
              </div>

              {/* Status Badge */}
              <div className="flex-shrink-0">
                {translationResult.status === 'fully_supported' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-900/80 text-emerald-200 border border-emerald-700/60">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Verified Lexical Match
                  </span>
                )}
                {translationResult.status === 'template_matched' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-indigo-900/80 text-indigo-200 border border-indigo-700/60">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                    Phrase Template Match
                  </span>
                )}
                {translationResult.status === 'partially_supported' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-amber-900/80 text-amber-200 border border-amber-700/60">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                    Partially Supported
                  </span>
                )}
                {translationResult.status === 'unsupported' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-rose-900/80 text-rose-200 border border-rose-700/60">
                    <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                    Unsupported Vocabulary
                  </span>
                )}
              </div>
            </div>

            {/* Sequence Gloss Strip (When multi-sign sequence exists) */}
            {totalSigns > 1 && (
              <div className="bg-slate-800/60 p-2.5 rounded-xl border border-slate-700/50 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
                  <span className="flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-indigo-400" />
                    ISL Gloss Sequence:
                  </span>
                  <span className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Keyboard className="w-3 h-3 text-slate-400" />
                    Navigate with ← / → keys
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Sign sequence tabs">
                  {matchedSigns.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      role="tab"
                      aria-selected={idx === currentSignIndex}
                      onClick={() => {
                        setCurrentSignIndex(idx);
                        setVideoError(false);
                      }}
                      className={`text-xs px-2.5 py-1 rounded-lg border font-mono font-semibold transition-all ${
                        idx === currentSignIndex
                          ? 'bg-indigo-600 text-white border-indigo-400 shadow-sm ring-2 ring-indigo-400/50'
                          : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
                      }`}
                      aria-label={`Jump to sign ${idx + 1}: ${item.sign.label}`}
                    >
                      {idx + 1}. {item.sign.id.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Active Sign Presentation Card */}
            {currentSign ? (
              <div className="p-4 bg-emerald-950/40 border border-emerald-800/60 rounded-xl text-left space-y-3">
                {/* Sign Title & Badges */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <span className="text-white text-base font-bold">
                      {currentSign.label} ({currentSign.hindiLabel})
                    </span>
                    <span className="text-[10px] bg-emerald-900/80 text-emerald-300 px-2 py-0.5 rounded border border-emerald-700/50 uppercase font-mono">
                      ID: {currentSign.id}
                    </span>
                    <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded border border-slate-700 capitalize">
                      {currentSign.category.replace('_', ' ')}
                    </span>
                  </div>

                  <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded border border-slate-700 truncate max-w-xs">
                    {currentSign.officialSourceNote}
                  </span>
                </div>

                {/* Video Demonstration or Verified Fallback */}
                {currentSign.videoUrl && !videoError ? (
                  <div className="space-y-2 bg-black/60 p-2.5 rounded-xl border border-slate-800">
                    <video
                      ref={videoRef}
                      src={currentSign.videoUrl}
                      controls
                      playsInline
                      loop={isLooping}
                      onError={() => setVideoError(true)}
                      className="w-full max-h-56 object-contain rounded-lg bg-black"
                      aria-label={`Visual demonstration video for ${currentSign.label}`}
                    />
                    <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                      <div className="flex items-center gap-2">
                        <span>Speed:</span>
                        {[0.5, 0.75, 1.0].map((speed) => (
                          <button
                            key={speed}
                            type="button"
                            onClick={() => setPlaybackSpeed(speed)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                              playbackSpeed === speed
                                ? 'bg-indigo-600 text-white border-indigo-400'
                                : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                            }`}
                          >
                            {speed}x
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsLooping(!isLooping)}
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          isLooping
                            ? 'bg-emerald-900/80 text-emerald-300 border-emerald-700'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                      >
                        {isLooping ? 'Loop: ON' : 'Loop: OFF'}
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Honest Missing-Media Fallback */
                  <div className="p-3 bg-slate-900/90 rounded-xl border border-slate-700/80 flex items-start gap-3 text-slate-300">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 flex-shrink-0 mt-0.5">
                      <VideoOff className="w-4 h-4" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-amber-300">
                        Visual demonstration unavailable for this sign.
                      </p>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Authentic video demonstration has not yet been licensed or recorded for this entry. Verified articulation instructions and curriculum standards are displayed below to avoid misleading or synthetic representations.
                      </p>
                    </div>
                  </div>
                )}

                {/* Articulation Instructions */}
                <div className="bg-slate-900/80 p-3 rounded-lg border border-emerald-900/40 text-xs text-emerald-100/90 leading-relaxed">
                  <p className="font-semibold text-emerald-300 text-[11px] uppercase tracking-wider mb-1">
                    Official ISLRTC Articulation Prompt:
                  </p>
                  <p>{currentSign.instructionPrompt}</p>
                </div>

                {/* Requirements & Dynamics */}
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-emerald-300/80">
                  <span>
                    Hand Configuration: <strong className="text-white capitalize">{currentSign.handRequirement.replace('_', ' ')}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    Motion Dynamic: <strong className="text-white capitalize">{currentSign.motionType}</strong>
                  </span>
                  {currentSign.regionalVariantNote && (
                    <>
                      <span>•</span>
                      <span className="text-amber-300">
                        Regional Variant: {currentSign.regionalVariantNote}
                      </span>
                    </>
                  )}
                </div>

                {/* Vocabulary Explorer deep link */}
                {onSelectVocabularySign && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => onSelectVocabularySign(currentSign)}
                      className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 underline inline-flex items-center gap-1 transition-colors"
                      aria-label={`Inspect ${currentSign.label} in Vocabulary Explorer`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Inspect complete sign specifications in Vocabulary Explorer →</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* Completely Unsupported Input */
              <div className="p-4 bg-amber-950/40 border border-amber-800/60 rounded-xl text-left space-y-2.5">
                <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0" />
                  <span>Vocabulary Not Included in Prototype</span>
                </div>
                <p className="text-xs text-amber-100/90 leading-relaxed">
                  None of the words in your input are part of the 10 verified lexical signs currently available.
                </p>
                <div className="p-2.5 bg-slate-900/70 rounded-lg border border-amber-900/50 text-[11px] text-amber-200/80">
                  <span>Entered tokens: </span>
                  <span className="font-mono text-white">{translationResult.normalizedText || lastSubmittedText}</span>
                </div>
              </div>
            )}

            {/* Unsupported Tokens Warning (if input was partially supported) */}
            {translationResult.unsupportedTokens.length > 0 && totalSigns > 0 && (
              <div className="p-3 bg-amber-950/30 border border-amber-800/40 rounded-xl text-left text-xs space-y-1">
                <span className="text-amber-400 font-semibold block text-[11px]">
                  Unsupported Words in Phrase (Skipped):
                </span>
                <p className="text-[11px] text-amber-200/70">
                  The following words are outside the current 10-sign vocabulary and were not translated into sign tokens:
                </p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {translationResult.unsupportedTokens.map((tok, idx) => (
                    <span key={idx} className="bg-amber-900/50 text-amber-200 px-2 py-0.5 rounded text-[10px] font-mono border border-amber-700/50">
                      "{tok}"
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Sequence Navigation Controls (When multi-sign sequence exists) */}
            {totalSigns > 1 && (
              <div className="pt-2 flex items-center justify-between border-t border-slate-800 text-xs text-slate-300">
                <button
                  type="button"
                  onClick={handlePrevSign}
                  disabled={currentSignIndex === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="Previous sign in sequence"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                <div className="flex flex-col items-center">
                  <span className="font-semibold text-white text-xs">
                    Sign {currentSignIndex + 1} of {totalSigns}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {currentSign ? currentSign.label : ''}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleNextSign}
                  disabled={currentSignIndex === totalSigns - 1}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="Next sign in sequence"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400 pt-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Zero Mock AI: Showing official ISLRTC curriculum prompts. No fabricated videos.</span>
            </div>
          </div>
        ) : (
          /* Empty / Initial State */
          <div className="max-w-sm space-y-3 mx-auto text-center my-auto">
            <div className="w-14 h-14 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mx-auto text-indigo-400">
              <BookOpen className="w-6 h-6" />
            </div>
            <h4 className="text-white font-semibold text-sm">
              Sign Articulation & Translation Display
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Enter a verified sign (e.g. <em>"Namaste"</em>, <em>"Water"</em>) or a supported phrase (e.g. <em>"Good Book"</em>, <em>"Help, Stop"</em>) on the left to inspect the structured sign sequence.
            </p>
          </div>
        )}

        {/* Footer Pipeline Info */}
        <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400">
          <span>Pipeline: Natural Language → Lexical Gloss → Curriculum Prompt</span>
          <span className="text-emerald-400 font-semibold">Verified Lexicon Active</span>
        </div>
      </div>

      {/* Honest Milestone Notice */}
      <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex items-start gap-2.5 text-xs text-slate-600">
        <Info className="w-4 h-4 text-indigo-600 flex-shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="font-semibold text-slate-800">
            About ISL Translation Architecture:
          </p>
          <p className="leading-relaxed text-[11px]">
            Indian Sign Language follows independent Subject-Object-Verb (SOV) syntax and spatial grammar. SignBridge AI provides authentic ISLRTC lexical curriculum entries without generating deepfakes or ungrounded synthetic avatars.
          </p>
        </div>
      </div>
    </div>
  );
};
