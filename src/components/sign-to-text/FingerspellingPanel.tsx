import React, { useEffect, useState, useRef, useCallback } from 'react';
import { 
  FingerspellingClassifier, 
  FingerspellingState, 
  ALL_ENGLISH_LETTERS,
  FingerspellingSample,
  WebcamEvaluationReport,
  normalizeFingerspellingFrame
} from '../../services/ai/fingerspelling-service';
import { HandLandmarkResult } from '../../services/ai/types';
import { 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  ShieldAlert, 
  Sparkles, 
  Clock,
  Camera,
  Download,
  BarChart2,
  RotateCcw,
  Layers
} from 'lucide-react';
import { Button } from '../ui/Button';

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

  // Webcam Test Capture Tool State
  const [targetLetter, setTargetLetter] = useState<string>('A');
  const [signerId, setSignerId] = useState<string>('P01');
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [countdown, setCountdown] = useState<number>(0);
  const [capturedSamples, setCapturedSamples] = useState<FingerspellingSample[]>([]);
  const [webcamReport, setWebcamReport] = useState<WebcamEvaluationReport | null>(null);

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

  // Process live camera frames for recognition and test frame capture
  useEffect(() => {
    if (!classifierRef.current) return;

    const landmarks = latestLandmarks?.landmarks ?? null;

    // Capture held frames if recording
    if (isCapturing && countdown === 0 && landmarks) {
      const feat = normalizeFingerspellingFrame(landmarks);
      if (feat) {
        setCapturedSamples(prev => {
          if (prev.length >= 20) {
            setIsCapturing(false);
            return prev;
          }
          const next = [
            ...prev,
            {
              letter: targetLetter,
              features: feat,
              source: 'webcam',
              signerId: signerId.trim() || 'P01'
            }
          ];
          if (next.length >= 20) {
            setIsCapturing(false);
          }
          return next;
        });
      }
    }

    const nextState = classifierRef.current.processLiveFrame(landmarks, Date.now());
    setState(nextState);
  }, [latestLandmarks, isCapturing, countdown, targetLetter, signerId]);

  // Handle countdown timer
  useEffect(() => {
    let timer: any = null;
    if (isCapturing && countdown > 0) {
      timer = setTimeout(() => {
        setCountdown(c => c - 1);
      }, 1000);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isCapturing, countdown]);

  const handleStartCapture = useCallback(() => {
    setCapturedSamples([]);
    setCountdown(3);
    setIsCapturing(true);
  }, []);

  const handleExportTestJson = useCallback(() => {
    if (capturedSamples.length === 0) return;
    const payload = {
      schemaVersion: '1.0.0',
      source: 'webcam',
      signerId: signerId.trim() || 'P01',
      targetLetter,
      sampleCount: capturedSamples.length,
      exportedAt: new Date().toISOString(),
      samples: capturedSamples
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fingerspelling_webcam_${signerId}_${targetLetter}_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [capturedSamples, signerId, targetLetter]);

  const handleRunEvaluation = useCallback(() => {
    if (!classifierRef.current || capturedSamples.length === 0) return;
    const report = classifierRef.current.evaluateWebcamSamples(capturedSamples);
    setWebcamReport(report);
  }, [capturedSamples]);

  const isCameraActive = cameraStatus === 'active';

  // Dynamic unsupported letters including low webcam accuracy
  const effectiveUnsupportedLetters = Array.from(new Set([
    ...state.unsupportedLetters,
    ...(webcamReport ? webcamReport.unsupportedLetters : [])
  ])).sort();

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
              Experimental static hand pose classifier. Reference samples combine Kaggle and GitHub datasets.
              Webcam test captures are evaluated separately from within-dataset benchmarks.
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

      {/* 4. Webcam Test Capture Studio (Rule 5) */}
      <div className="bg-white rounded-2xl border border-indigo-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <Camera className="w-3.5 h-3.5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Webcam Test Capture Studio
              </h4>
              <span className="text-[10px] text-slate-500">
                Capture ~20 held frames as genuine test set (tagged source: "webcam")
              </span>
            </div>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
            Test Bench
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Target Letter:
            </label>
            <select
              value={targetLetter}
              onChange={(e) => setTargetLetter(e.target.value)}
              disabled={isCapturing}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-bold bg-white text-slate-800 focus:ring-1 focus:ring-indigo-500"
            >
              {ALL_ENGLISH_LETTERS.map(l => (
                <option key={l} value={l}>Letter {l}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Signer ID:
            </label>
            <input
              type="text"
              value={signerId}
              onChange={(e) => setSignerId(e.target.value)}
              disabled={isCapturing}
              placeholder="P01"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-medium bg-white text-slate-800 focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Target Frames:
            </label>
            <input
              type="text"
              disabled
              value="20 Frames (~1.5s held)"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-500"
            />
          </div>
        </div>

        {/* Capture Action & Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            {!isCapturing ? (
              <Button
                variant="primary"
                size="sm"
                onClick={handleStartCapture}
                disabled={!isCameraActive}
                icon={<Camera className="w-3.5 h-3.5" />}
              >
                Capture 20 Frames
              </Button>
            ) : (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500 text-white font-bold text-xs animate-pulse">
                {countdown > 0 ? (
                  <span>Hold Gesture... Starting in {countdown}s</span>
                ) : (
                  <span>Capturing: {capturedSamples.length} / 20 frames</span>
                )}
              </div>
            )}

            {capturedSamples.length > 0 && !isCapturing && (
              <button
                type="button"
                onClick={() => setCapturedSamples([])}
                className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportTestJson}
              disabled={capturedSamples.length === 0}
              icon={<Download className="w-3.5 h-3.5" />}
            >
              Export JSON ({capturedSamples.length})
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRunEvaluation}
              disabled={capturedSamples.length === 0}
              icon={<BarChart2 className="w-3.5 h-3.5" />}
            >
              Evaluate Webcam
            </Button>
          </div>
        </div>

        {/* Webcam Test Evaluation Results */}
        {webcamReport && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-1.5">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <BarChart2 className="w-3.5 h-3.5 text-indigo-600" />
                <span>Webcam Test Evaluation Results (n={webcamReport.totalTested})</span>
              </span>
              <span className="font-mono font-bold text-indigo-700 text-sm">
                {(webcamReport.overallAccuracy * 100).toFixed(1)}% Accuracy
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
              {Object.entries(webcamReport.perLetterAccuracy).map(([ltr, stats]) => (
                <div key={ltr} className="p-2 rounded-lg bg-white border border-slate-200 flex items-center justify-between">
                  <span className="font-bold text-slate-800">Letter {ltr}</span>
                  <span className={`font-mono font-bold ${stats.accuracy >= 0.5 ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {(stats.accuracy * 100).toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>

            {webcamReport.unsupportedLetters.length > 0 && (
              <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] flex items-center gap-1.5">
                <XCircle className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                <span>
                  Flagged UNSUPPORTED (&lt;50% accuracy on webcam): <strong>{webcamReport.unsupportedLetters.join(', ')}</strong>
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 5. Supported vs Unsupported Letters Breakdown */}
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
            {state.supportedLetters.map(letter => {
              const isFlaggedUnsupported = webcamReport?.unsupportedLetters.includes(letter);
              return (
                <span 
                  key={letter}
                  className={`w-7 h-7 rounded-lg font-bold flex items-center justify-center text-xs transition-colors ${
                    isFlaggedUnsupported
                      ? 'bg-rose-100 text-rose-800 border border-rose-300 ring-1 ring-rose-400'
                      : state.currentLetter === letter
                      ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-300'
                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                  }`}
                  title={isFlaggedUnsupported ? `Letter ${letter}: Marked UNSUPPORTED due to low webcam accuracy` : `Letter ${letter}`}
                >
                  {letter}
                </span>
              );
            })}
          </div>
        </div>

        {effectiveUnsupportedLetters.length > 0 && (
          <div className="pt-3 border-t border-slate-100">
            <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-rose-700">
                <XCircle className="w-4 h-4 text-rose-500" />
                Unsupported Letters ({effectiveUnsupportedLetters.length})
              </span>
              <span className="text-[10px] font-semibold text-rose-500 normal-case">
                Missing from dataset / &lt;12 samples / &lt;50% webcam accuracy
              </span>
            </h4>
            <div 
              data-testid="fingerspelling-unsupported-letters"
              className="flex flex-wrap gap-1.5 mt-2"
            >
              {effectiveUnsupportedLetters.map(letter => (
                <span 
                  key={letter}
                  className="w-7 h-7 rounded-lg font-bold flex items-center justify-center text-xs bg-rose-50 text-rose-400 border border-rose-200 line-through"
                >
                  {letter}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Cross-Validation vs Webcam Evaluation Explanation */}
        <div className="pt-3 border-t border-slate-100 flex items-start gap-2 text-[11px] text-slate-500">
          <Layers className="w-4 h-4 text-indigo-500 flex-shrink-0 mt-0.5" />
          <p>
            <strong>Evaluation Disclosures:</strong> Within-dataset 5-fold cross-validation achieves <strong>79.5%</strong> across 2,579 reference samples (optimistic due to correlated lighting/subjects). Real-world webcam test captures evaluate generalization and mark inaccurate letters as UNSUPPORTED.
          </p>
        </div>
      </div>
    </div>
  );
};
