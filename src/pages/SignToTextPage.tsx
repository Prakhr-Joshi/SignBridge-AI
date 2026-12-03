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
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-variant dark:bg-dark-surface-variant text-light-primary dark:text-dark-primary font-label text-label-sm mb-3">
            <span>Direction A</span>
            <span>•</span>
            <span>Vision to Text</span>
          </div>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface tracking-tight">
            Sign to Text Translation
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1 max-w-2xl">
            Live webcam capture and hand landmark tracking for translating Indian Sign Language into readable text directly in your browser.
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
          <div className="bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant space-y-3">
            <h4 className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface flex items-center gap-2 uppercase tracking-wider">
              <Hand className="w-4 h-4 text-light-primary dark:text-dark-primary" />
              Optimal Signing Setup Guide
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-success dark:text-dark-primary flex-shrink-0 mt-0.5" />
                <span>Keep your upper torso and hands clearly in frame.</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-success dark:text-dark-primary flex-shrink-0 mt-0.5" />
                <span>Ensure front lighting to avoid shadows on fingers.</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-success dark:text-dark-primary flex-shrink-0 mt-0.5" />
                <span>Plain, solid background improves landmark detection.</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-success dark:text-dark-primary flex-shrink-0 mt-0.5" />
                <span>Hold each sign steadily for stability confirmation.</span>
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
