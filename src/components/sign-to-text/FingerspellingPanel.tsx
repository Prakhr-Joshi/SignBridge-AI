import React, { useEffect, useState, useRef } from 'react';
import { 
  FingerspellingClassifier, 
  FingerspellingState, 
  ALL_ENGLISH_LETTERS 
} from '../../services/ai/fingerspelling-service';
import { HandLandmarkResult } from '../../services/ai/types';
import { 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  ShieldAlert, 
  Sparkles, 
  Clock
} from 'lucide-react';

interface FingerspellingPanelProps {
  latestLandmarks: HandLandmarkResult | null;
  cameraStatus: string;
}

export const FingerspellingPanel: React.FC<FingerspellingPanelProps> = ({
  latestLandmarks,
  cameraStatus
}) => {
  const classifierRef = useRef<FingerspellingClassifier | null>(null);
  const [state, setState] = useState<FingerspellingState>({
    isModelLoaded: false,
    modelLoadError: null,
    supportedLetters: [],
    unsupportedLetters: [...ALL_ENGLISH_LETTERS],
    sampleCount: 0,
    currentLetter: null,
    candidateLetter: null,
    stabilityProgress: 0,
    confidence: 0,
    isUnknown: true,
    handsCount: 0
  });

  // Initialize classifier and load samples
  useEffect(() => {
    const classifier = new FingerspellingClassifier();
    classifierRef.current = classifier;

    classifier.loadModel('/data/fingerspelling_samples.json').then((success) => {
      if (success) {
        setState(prev => ({
          ...prev,
          isModelLoaded: true,
          modelLoadError: null,
          supportedLetters: classifier.getSupportedLetters(),
          unsupportedLetters: classifier.getUnsupportedLetters(),
          sampleCount: classifier.getSampleCount()
        }));
      } else {
        setState(prev => ({
          ...prev,
          isModelLoaded: false,
          modelLoadError: classifier.getLoadError() || 'Model not loaded: predictions are not real',
          supportedLetters: [],
          unsupportedLetters: [...ALL_ENGLISH_LETTERS],
          sampleCount: 0
        }));
      }
    });

    return () => {
      classifier.reset();
    };
  }, []);

  // Process live camera frames as they arrive
  useEffect(() => {
    if (!classifierRef.current) return;

    const landmarks = latestLandmarks?.landmarks ?? null;
    const nextState = classifierRef.current.processLiveFrame(landmarks, Date.now());
    setState(nextState);
  }, [latestLandmarks]);

  const isCameraActive = cameraStatus === 'active';

  return (
    <div className="space-y-5">
      {/* 1. Mandatory Disclaimer Banner */}
      <div 
        data-testid="fingerspelling-disclaimer-banner"
        className="rounded-xl border border-amber-300 bg-amber-50/90 p-4 shadow-sm"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs text-amber-900 leading-relaxed">
            <span className="font-bold uppercase tracking-wider text-[11px] text-amber-800 flex items-center gap-1.5">
              <span>Third-Party Dataset Experiment</span>
              <span className="px-1.5 py-0.2 rounded bg-amber-200 text-amber-800 text-[10px]">UNVERIFIED LICENSE</span>
            </span>
            <p>
              Experimental. Letters come from an unverified third-party image dataset (not all letters, labels not verified against ISLRTC). Not part of the verified 10-sign vocabulary.
            </p>
          </div>
        </div>
      </div>

      {/* 2. Model Missing Warning Banner if not loaded */}
      {(!state.isModelLoaded || state.modelLoadError) && (
        <div 
          data-testid="fingerspelling-model-missing-badge"
          className="rounded-xl border border-rose-300 bg-rose-50 p-4 shadow-sm animate-pulse"
        >
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-600 flex-shrink-0" />
            <div>
              <h5 className="text-xs font-bold text-rose-900 uppercase tracking-wider">
                Model Offline
              </h5>
              <p className="text-xs text-rose-700 font-semibold">
                Model not loaded: predictions are not real
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3. Live Recognition Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-sm">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Fingerspelling Recognition
              </h3>
              <p className="text-[11px] text-slate-500">
                Static hand pose k-NN classifier (k=5, 128D features)
              </p>
            </div>
          </div>

          <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
            isCameraActive
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
              : 'bg-slate-100 text-slate-600 border-slate-200'
          }`}>
            {isCameraActive ? `${state.handsCount} Hand(s) Active` : 'Camera Off'}
          </span>
        </div>

        {/* Big Letter Display Box */}
        <div className="flex flex-col items-center justify-center py-6 px-4 bg-slate-50/70 rounded-xl border border-slate-200/80">
          {state.currentLetter ? (
            <div className="text-center space-y-2 animate-in fade-in zoom-in-95 duration-200">
              <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest block">
                Stable Prediction (~0.8s verified)
              </span>
              <div 
                data-testid="fingerspelling-detected-letter"
                className="text-7xl font-black text-slate-900 tracking-tight"
              >
                {state.currentLetter}
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100/80 text-emerald-800 text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>{(state.confidence * 100).toFixed(1)}% Confidence</span>
              </div>
            </div>
          ) : (
            <div className="text-center space-y-2 py-4">
              <div className="text-5xl font-extrabold text-slate-300">
                {state.candidateLetter ? state.candidateLetter : '—'}
              </div>
              <p className="text-xs text-slate-500 font-medium max-w-xs">
                {!isCameraActive
                  ? 'Start the camera feed to begin fingerspelling.'
                  : state.handsCount === 0
                  ? 'Position your hand clearly in the webcam frame.'
                  : state.candidateLetter
                  ? `Stabilizing candidate '${state.candidateLetter}'... hold still.`
                  : 'Waiting for recognizable hand gesture...'}
              </p>
            </div>
          )}

          {/* Stability Progress Bar (0.8s timer feedback) */}
          {state.candidateLetter && !state.currentLetter && (
            <div className="w-full max-w-xs mt-4 space-y-1">
              <div className="flex justify-between text-[10px] text-slate-500 font-medium">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-indigo-500" />
                  Stabilizing ({Math.round(state.stabilityProgress * 800)}ms / 800ms)
                </span>
                <span>{Math.round(state.stabilityProgress * 100)}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-indigo-600 rounded-full transition-all duration-75"
                  style={{ width: `${Math.max(5, state.stabilityProgress * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Reference
            </span>
            <span className="text-xs font-bold text-slate-700">
              {state.sampleCount} Samples
            </span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Vector
            </span>
            <span className="text-xs font-bold text-slate-700">
              128 Dimensions
            </span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Cutoff
            </span>
            <span className="text-xs font-bold text-slate-700">
              dist &le; 3.5
            </span>
          </div>
        </div>
      </div>

      {/* 4. Supported vs Unsupported Letters Breakdown */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 text-xs">
        <div>
          <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Supported Letters ({state.supportedLetters.length})
            </span>
            <span className="text-[10px] font-semibold text-slate-400 normal-case">
              &ge; 12 usable samples
            </span>
          </h4>
          <div 
            data-testid="fingerspelling-supported-letters"
            className="flex flex-wrap gap-1.5 mt-2"
          >
            {state.supportedLetters.map(letter => (
              <span 
                key={letter}
                className={`w-7 h-7 rounded-lg font-bold flex items-center justify-center text-xs transition-colors ${
                  state.currentLetter === letter
                    ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-300'
                    : 'bg-slate-100 text-slate-700 border border-slate-200'
                }`}
              >
                {letter}
              </span>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100">
          <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-rose-700">
              <XCircle className="w-4 h-4 text-rose-500" />
              Unsupported Letters ({state.unsupportedLetters.length})
            </span>
            <span className="text-[10px] font-semibold text-rose-500 normal-case">
              Missing from dataset / &lt; 12 samples
            </span>
          </h4>
          <div 
            data-testid="fingerspelling-unsupported-letters"
            className="flex flex-wrap gap-1.5 mt-2"
          >
            {state.unsupportedLetters.map(letter => (
              <span 
                key={letter}
                className="w-7 h-7 rounded-lg font-bold flex items-center justify-center text-xs bg-rose-50 text-rose-400 border border-rose-200 line-through"
              >
                {letter}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Letters <strong>H, J, Y</strong> were excluded by the original Kaggle dataset author because they involve dynamic motion. They cannot be recognized by this static model.
          </p>
        </div>
      </div>
    </div>
  );
};
