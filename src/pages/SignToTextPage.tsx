import React, { useState } from 'react';
import { CameraFeed } from '../components/sign-to-text/CameraFeed';
import { FingerspellingPanel } from '../components/sign-to-text/FingerspellingPanel';
import { LanguageSelector } from '../components/common/LanguageSelector';
import { DEFAULT_LANGUAGE } from '../config/languages';
import { SupportedLanguage, CameraStatus } from '../types';
import { HandLandmarkResult } from '../services/ai/types';
import { Hand, CheckCircle2 } from 'lucide-react';

export const SignToTextPage: React.FC = () => {
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>(DEFAULT_LANGUAGE);
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [latestLandmarks, setLatestLandmarks] = useState<HandLandmarkResult | null>(null);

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

        {/* Right Column: Direct Sign-to-Text Output & Controls (5 cols on large) */}
        <div className="lg:col-span-5 space-y-6">
          <FingerspellingPanel 
            latestLandmarks={latestLandmarks}
            cameraStatus={cameraStatus}
          />
        </div>
      </div>
    </div>
  );
};
