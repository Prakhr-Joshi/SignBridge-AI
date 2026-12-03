import React, { useState } from 'react';
import { 
  RotateCcw, 
  Volume2, 
  Sparkles, 
  AlertCircle, 
  AlertTriangle,
  Copy, 
  Check, 
  Camera, 
  Cpu, 
  Layers,
  Settings2
} from 'lucide-react';
import { Button } from '../ui/Button';
import { CameraStatus } from '../../types';
import { ClassifierModelStatus, ClassifierPredictionResult } from '../../services/ai/types';
import { APP_INFO } from '../../config/app-info';
import { ClassifierType } from '../../config/classifier-config';
import { classifierManager } from '../../services/ai/classifier-manager';

interface RecognitionOutputProps {
  currentLanguageName: string;
  output?: string;
  onClear?: () => void;
  cameraStatus?: CameraStatus;
  detectedHandsCount?: number;
  classifierStatus?: ClassifierModelStatus;
  latestPrediction?: ClassifierPredictionResult | null;
  onSelectClassifier?: (type: ClassifierType) => void;
}

export const RecognitionOutput: React.FC<RecognitionOutputProps> = ({ 
  currentLanguageName,
  output: externalOutput,
  onClear,
  cameraStatus = 'idle',
  detectedHandsCount = 0,
  classifierStatus: propClassifierStatus,
  latestPrediction,
  onSelectClassifier
}) => {
  const [internalOutput, setInternalOutput] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeClassifierType, setActiveClassifierType] = useState<ClassifierType>(
    classifierManager.getActiveType()
  );
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const activeClassifier = classifierManager.getActiveClassifier();
  const classifierStatus = propClassifierStatus ?? activeClassifier.getStatus();
  const isClassifierReady = classifierStatus === 'ready';

  const displayOutput = externalOutput !== undefined ? externalOutput : internalOutput;

  const handleClassifierChange = (type: ClassifierType) => {
    setActiveClassifierType(type);
    classifierManager.setActiveType(type);
    if (onSelectClassifier) {
      onSelectClassifier(type);
    }
  };

  const handleClear = () => {
    if (onClear) {
      onClear();
    } else {
      setInternalOutput('');
    }
  };

  const handleCopy = () => {
    if (!displayOutput) return;
    navigator.clipboard.writeText(displayOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSpeak = () => {
    if (!displayOutput || !speechSupported) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(displayOutput);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col h-full shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-800 text-sm">Recognized Text Output</h3>
            <p className="text-[11px] text-slate-500">Language: {currentLanguageName}</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            disabled={!displayOutput}
            onClick={handleClear}
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            title="Reset Output"
            aria-label="Clear recognized text"
          >
            Clear
          </Button>
        </div>
      </div>

      {/* Architecture & Model Selector Bar */}
      <div className="mt-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Settings2 className="w-3.5 h-3.5 text-slate-500" />
          <span className="text-[11px] font-bold text-slate-700">Classifier Engine:</span>
        </div>
        <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => handleClassifierChange('knn')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
              activeClassifierType === 'knn'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            k-NN Sequence
          </button>
          <button
            type="button"
            onClick={() => handleClassifierChange('onnx')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
              activeClassifierType === 'onnx'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ONNX Neural
          </button>
        </div>
      </div>

      {/* Tri-State Architecture Status Strip */}
      <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11px] font-medium">
        {/* 1. Camera Status */}
        <div className="flex items-center gap-1.5 p-2 rounded-lg bg-slate-50 border border-slate-200/70">
          <Camera className={`w-3.5 h-3.5 ${cameraStatus === 'active' ? 'text-emerald-600' : 'text-slate-400'}`} />
          <div className="truncate">
            <span className="text-slate-400 text-[10px] block leading-tight">Camera</span>
            <span className={cameraStatus === 'active' ? 'text-emerald-700 font-semibold' : 'text-slate-600'}>
              {cameraStatus === 'active' ? 'Running' : 'Inactive'}
            </span>
          </div>
        </div>

        {/* 2. MediaPipe Hand Tracking Status */}
        <div className="flex items-center gap-1.5 p-2 rounded-lg bg-slate-50 border border-slate-200/70">
          <Cpu className={`w-3.5 h-3.5 ${cameraStatus === 'active' && detectedHandsCount > 0 ? 'text-indigo-600' : 'text-slate-400'}`} />
          <div className="truncate">
            <span className="text-slate-400 text-[10px] block leading-tight">Hand Tracking</span>
            <span className={detectedHandsCount > 0 ? 'text-indigo-700 font-semibold' : 'text-slate-600'}>
              {cameraStatus === 'active' 
                ? (detectedHandsCount === 1 ? '1 Hand' : detectedHandsCount === 2 ? '2 Hands' : 'Searching...')
                : 'Offline'}
            </span>
          </div>
        </div>

        {/* 3. Classifier Status */}
        <div className="flex items-center gap-1.5 p-2 rounded-lg bg-slate-50 border border-slate-200/70">
          <Layers className={`w-3.5 h-3.5 ${isClassifierReady ? 'text-emerald-600' : 'text-amber-600'}`} />
          <div className="truncate">
            <span className="text-slate-400 text-[10px] block leading-tight">
              {activeClassifierType === 'knn' ? 'k-NN' : 'ONNX'} Status
            </span>
            <span className={isClassifierReady ? 'text-emerald-700 font-semibold' : 'text-amber-800 font-semibold'}>
              {isClassifierReady ? 'Model Ready' : 'Pending Data'}
            </span>
          </div>
        </div>
      </div>

      {/* Unloaded Model Honesty Banner */}
      {!isClassifierReady && (
        <div className="mt-3 p-2.5 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span className="text-[11px] font-bold text-amber-900">
              Model not loaded: predictions are not real
            </span>
          </div>
          <span className="text-[10px] text-amber-700 font-medium hidden sm:inline">
            Zero Mock AI Rule
          </span>
        </div>
      )}

      {/* Main Output Box */}
      <div className="my-3 flex-1 min-h-[160px] bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex flex-col justify-center items-center text-center">
        {displayOutput ? (
          <div className="w-full text-left space-y-2">
            <p className="text-base text-slate-800 font-medium leading-relaxed">{displayOutput}</p>
            {latestPrediction && latestPrediction.signId !== 'idle_noise' && (
              <div className="flex items-center gap-2 pt-2 border-t border-slate-200 text-xs">
                <span className="font-semibold text-slate-700">Latest gesture:</span>
                <span className="font-bold text-indigo-700">{latestPrediction.signLabel}</span>
                <div className="flex items-center gap-1 text-[11px] text-slate-500 ml-auto">
                  <span>Confidence:</span>
                  <span className="font-mono font-bold text-slate-800">
                    {(latestPrediction.confidence * 100).toFixed(0)}%
                  </span>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="max-w-md py-3 space-y-3">
            <div className="inline-flex p-2.5 rounded-full bg-amber-50 text-amber-700 mb-1 border border-amber-200">
              <AlertCircle className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-semibold text-slate-800">
              {isClassifierReady ? 'Ready for Signing' : APP_INFO.recognitionStatus.label}
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed font-medium">
              {isClassifierReady 
                ? 'Position your hands in the camera framing guide and perform an ISL sign steadily.'
                : APP_INFO.recognitionStatus.description}
            </p>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-600 font-normal text-left shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 flex-shrink-0 text-indigo-500" />
              <span>{APP_INFO.recognitionStatus.honestNotice}</span>
            </div>
          </div>
        )}
      </div>

      {/* Footer Controls */}
      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!displayOutput}
            icon={copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            onClick={handleCopy}
            title={displayOutput ? 'Copy text to clipboard' : 'Output is empty'}
            aria-label="Copy recognized text to clipboard"
          >
            {copied ? 'Copied' : 'Copy Text'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            disabled={!displayOutput || !speechSupported}
            onClick={handleSpeak}
            icon={<Volume2 className={`w-3.5 h-3.5 ${isSpeaking ? 'text-indigo-600 animate-pulse' : ''}`} />}
            title={
              !speechSupported
                ? 'Speech synthesis is not supported in this browser'
                : displayOutput
                ? isSpeaking
                  ? 'Stop speaking'
                  : 'Speak recognized text'
                : 'Output is empty'
            }
            aria-label={isSpeaking ? 'Stop speech synthesis' : 'Speak recognized text'}
          >
            {isSpeaking ? 'Stop TTS' : 'Speak (TTS)'}
          </Button>
        </div>

        <span className="text-[11px] text-slate-400">
          Engine: {activeClassifierType === 'knn' ? 'k-NN (30x137)' : 'ONNX Neural'}
        </span>
      </div>
    </div>
  );
};
