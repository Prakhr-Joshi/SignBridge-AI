import React, { useState } from 'react';
import { CameraFeed } from '../components/sign-to-text/CameraFeed';
import { RecognitionOutput } from '../components/sign-to-text/RecognitionOutput';
import { FingerspellingPanel } from '../components/sign-to-text/FingerspellingPanel';
import { DatasetStatusPanel } from '../components/sign-to-text/DatasetStatusPanel';
import { LandmarkRecorderModal } from '../components/sign-to-text/LandmarkRecorderModal';
import { LanguageSelector } from '../components/common/LanguageSelector';
import { DEFAULT_LANGUAGE } from '../config/languages';
import { SupportedLanguage, CameraStatus } from '../types';
import { HandLandmarkResult } from '../services/ai/types';
import { Button } from '../components/ui/Button';
import { 
  Info, 
  Hand, 
  Cpu, 
  CheckCircle2,
  Database,
  ShieldCheck,
  Video
} from 'lucide-react';

export const SignToTextPage: React.FC = () => {
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>(DEFAULT_LANGUAGE);
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [latestLandmarks, setLatestLandmarks] = useState<HandLandmarkResult | null>(null);
  const [activeMode, setActiveMode] = useState<'continuous' | 'fingerspelling'>('continuous');
  
  // Milestone 03B: Data Collection Modal State
  const [isRecorderOpen, setIsRecorderOpen] = useState<boolean>(false);
  const [datasetCount, setDatasetCount] = useState<number>(0);

  const isCameraActive = cameraStatus === 'active';

  return (
    <div className="space-y-8 py-4">
      {/* Page Title & Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <span>Direction A</span>
            <span>•</span>
            <span>Vision to Text</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Sign to Text Translation
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Live webcam capture and gesture tracking pipeline for translating sign language into readable text and synthesized speech.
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

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Camera Feed Studio (7 cols on large) */}
        <div className="lg:col-span-7 space-y-4">
          <CameraFeed 
            onStatusChange={setCameraStatus}
            onLandmarksDetected={setLatestLandmarks}
          />

          {/* Guide Tips for User */}
          <div className="bg-slate-100/70 border border-slate-200 rounded-xl p-4 text-xs text-slate-600 space-y-2">
            <h4 className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Hand className="w-4 h-4 text-indigo-600" />
              Optimal Signing Setup Guide
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-600">
              <div className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>Keep your upper torso and hands clearly in frame.</span>
              </div>
              <div className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>Ensure front lighting to avoid shadows on fingers.</span>
              </div>
              <div className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>Plain, solid background improves landmark detection.</span>
              </div>
              <div className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>ISL relies on two hands and facial expressions.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Output & Controls (5 cols on large) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Mode Selector Tabs */}
          <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => setActiveMode('continuous')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                activeMode === 'continuous'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Continuous (10 Signs)
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('fingerspelling')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                activeMode === 'fingerspelling'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Fingerspelling</span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                Experimental
              </span>
            </button>
          </div>

          {activeMode === 'fingerspelling' ? (
            <FingerspellingPanel 
              latestLandmarks={latestLandmarks}
              cameraStatus={cameraStatus}
            />
          ) : (
            <>
              <RecognitionOutput 
                currentLanguageName={selectedLanguage.name}
                cameraStatus={cameraStatus}
                detectedHandsCount={latestLandmarks?.landmarks.length ?? 0}
              />

              {/* Dataset Status Mini-Panel for Demo Laptop Verification */}
              <DatasetStatusPanel />

              {/* Pilot Data Collection Studio Action Card */}
              <div className="bg-gradient-to-br from-indigo-50 via-white to-slate-50 rounded-2xl border border-indigo-200 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                      <Database className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                        Data Collection Studio
                      </h4>
                      <span className="text-[10px] font-semibold text-indigo-600">
                        Pilot Collection Active
                      </span>
                    </div>
                  </div>

                  {datasetCount > 0 && (
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                      {datasetCount} Samples
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Help build our open-source ISL dataset. Record 30-frame landmark sequences for 10 verified signs with 100% privacy (numerical coordinates only, zero video stored).
                </p>

                <div className="flex items-center justify-between pt-1">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setIsRecorderOpen(true)}
                    icon={<Video className="w-4 h-4" />}
                    className="w-full sm:w-auto"
                  >
                    Open Landmark Recorder
                  </Button>

                  <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-500">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Local Browser Export</span>
                  </div>
                </div>
              </div>

              {/* Technical Explainer Card */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Cpu className="w-4 h-4 text-indigo-600" />
                  Vision Architecture (Milestone 2 & 3B)
                </h4>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Our client-side vision pipeline is tracking landmarks and capturing structured training sequences:
                </p>

                <div className="space-y-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                    <div className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-[10px] flex-shrink-0">
                      21
                    </div>
                    <div>
                      <span className="font-semibold text-slate-800">Hand Keypoints per hand</span>
                      <p className="text-slate-500 text-[11px]">MediaPipe 3D coordinate tracking with wrist-scale normalization.</p>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                    <div className="w-6 h-6 rounded-md bg-sky-100 text-sky-700 flex items-center justify-center font-bold text-[10px] flex-shrink-0">
                      137
                    </div>
                    <div>
                      <span className="font-semibold text-slate-800">Normalized Feature Dimensions</span>
                      <p className="text-slate-500 text-[11px]">Local finger coords + presence masks + inter-hand spatial geometry.</p>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                    <div className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-[10px] flex-shrink-0">
                      30
                    </div>
                    <div>
                      <span className="font-semibold text-slate-800">Uniform Time-Series Steps</span>
                      <p className="text-slate-500 text-[11px]">Piecewise linear temporal resampling spanning exactly 1,000ms.</p>
                    </div>
                  </div>
                </div>

                <div className="pt-2 text-[11px] text-slate-400 flex items-center gap-1">
                  <Info className="w-3.5 h-3.5 text-slate-400" />
                  <span>Camera Status: <strong className="text-slate-600 capitalize">{cameraStatus}</strong></span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Milestone 03B: Data Collection Modal */}
      <LandmarkRecorderModal
        isOpen={isRecorderOpen}
        onClose={() => setIsRecorderOpen(false)}
        isCameraActive={isCameraActive}
        latestLandmarks={latestLandmarks}
        onSessionDatasetUpdated={setDatasetCount}
      />
    </div>
  );
};
