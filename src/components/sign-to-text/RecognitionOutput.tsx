import React, { useState } from 'react';
import { 
  RotateCcw, 
  Volume2, 
  Sparkles, 
  AlertCircle, 
  Copy, 
  Check, 
  Camera, 
  Cpu, 
  Layers 
} from 'lucide-react';
import { Button } from '../ui/Button';
import { CameraStatus } from '../../types';
import { ClassifierModelStatus } from '../../services/ai/types';
import { APP_INFO } from '../../config/app-info';
import { signClassifierService } from '../../services/ai/sign-classifier-service';

interface RecognitionOutputProps {
  currentLanguageName: string;
  output?: string;
  onClear?: () => void;
  cameraStatus?: CameraStatus;
  detectedHandsCount?: number;
  classifierStatus?: ClassifierModelStatus;
}

export const RecognitionOutput: React.FC<RecognitionOutputProps> = ({ 
  currentLanguageName,
  output: externalOutput,
  onClear,
  cameraStatus = 'idle',
  detectedHandsCount = 0,
  classifierStatus = signClassifierService.getStatus()
}) => {
  const [internalOutput, setInternalOutput] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const displayOutput = externalOutput !== undefined ? externalOutput : internalOutput;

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

      {/* Tri-State Architecture Status Strip */}
      <div className="mt-3 grid grid-cols-3 gap-2 text-[11px] font-medium">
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
          <Layers className="w-3.5 h-3.5 text-amber-600" />
          <div className="truncate">
            <span className="text-slate-400 text-[10px] block leading-tight">Classifier</span>
            <span className="text-amber-800 font-semibold" title={signClassifierService.getStatusMessage()}>
              {classifierStatus === 'ready' ? 'Ready' : 'Pending Data'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Output Box */}
      <div className="my-4 flex-1 min-h-[160px] bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex flex-col justify-center items-center text-center">
        {displayOutput ? (
          <div className="w-full text-left">
            <p className="text-base text-slate-800 font-medium leading-relaxed">{displayOutput}</p>
          </div>
        ) : (
          <div className="max-w-md py-3 space-y-3">
            <div className="inline-flex p-2.5 rounded-full bg-amber-50 text-amber-700 mb-1 border border-amber-200">
              <AlertCircle className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-semibold text-slate-800">
              {APP_INFO.recognitionStatus.label}
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed font-medium">
              {APP_INFO.recognitionStatus.description}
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
            disabled={!displayOutput}
            icon={<Volume2 className="w-3.5 h-3.5" />}
            title="Speech synthesis (disabled until recognition model is active)"
            aria-label="Speech synthesis unavailable"
          >
            Speak (TTS)
          </Button>
        </div>

        <span className="text-[11px] text-slate-400">
          Architecture: Modular 137D $\rightarrow$ CNN Interface
        </span>
      </div>
    </div>
  );
};
