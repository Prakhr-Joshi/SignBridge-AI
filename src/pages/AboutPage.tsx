import React from 'react';
import { ROADMAP_MILESTONES } from '../config/roadmap';
import { StatusBadge } from '../components/common/StatusBadge';
import { 
  ShieldCheck, 
  Cpu, 
  Sparkles, 
  HeartHandshake
} from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="space-y-12 py-4 max-w-5xl mx-auto">
      {/* Header */}
      <div className="text-center space-y-4 max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-variant dark:bg-dark-surface-variant text-light-primary dark:text-dark-primary font-label text-label-sm">
          <HeartHandshake className="w-3.5 h-3.5" />
          <span>Mission & Engineering Manifesto</span>
        </div>

        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface tracking-tight">
          About Sign Bridge
        </h1>

        <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
          SignBridge AI is an accessible, client-side, two-way communication system designed to empower inclusive dialogue between the Deaf and hard-of-hearing community and the hearing society.
        </p>
      </div>

      {/* Core Principles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-6 rounded-lg border border-light-outline-variant/40 dark:border-dark-outline-variant/40 shadow-sm space-y-3">
          <div className="w-10 h-10 rounded-md bg-light-surface-variant dark:bg-dark-surface-variant text-light-primary dark:text-dark-primary flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">Privacy by Architecture</h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Video feeds never leave your browser. Landmark coordinates and computer vision inferences run locally on the client machine using WebAssembly and WebGL.
          </p>
        </div>

        <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-6 rounded-lg border border-light-outline-variant/40 dark:border-dark-outline-variant/40 shadow-sm space-y-3">
          <div className="w-10 h-10 rounded-md bg-light-surface-variant dark:bg-dark-surface-variant text-light-primary dark:text-dark-primary flex items-center justify-center">
            <Cpu className="w-5 h-5" />
          </div>
          <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">Zero-Cost Ecosystem</h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Free and open-source foundation. No paid API keys, monthly subscriptions, or expensive server infrastructure required to operate the prototype.
          </p>
        </div>

        <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-6 rounded-lg border border-light-outline-variant/40 dark:border-dark-outline-variant/40 shadow-sm space-y-3">
          <div className="w-10 h-10 rounded-md bg-light-secondary-container/30 dark:bg-dark-secondary-container/30 text-light-secondary dark:text-dark-secondary flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">Scientific Honesty</h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No simulated AI or hardcoded outputs presented as recognition. Every milestone delivers real, measurable computer vision components.
          </p>
        </div>
      </div>

      {/* Technology Stack Table */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Technology Stack Selection & Rationales
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Carefully chosen for high performance, zero licensing cost, and browser compatibility.
            </p>
          </div>
          <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-md border border-indigo-200">
            Open-Source
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="font-bold text-slate-800 text-sm">React 18 + TypeScript</span>
              <p className="text-xs text-slate-500">Component-driven architecture with compile-time type safety and strict error prevention.</p>
            </div>
            <span className="text-xs font-medium text-slate-600 bg-slate-100 px-3 py-1 rounded-lg self-start sm:self-auto">
              Frontend Core
            </span>
          </div>

          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="font-bold text-slate-800 text-sm">Vite Build Tooling</span>
              <p className="text-xs text-slate-500">Lightning-fast Hot Module Replacement (HMR) and optimized modern JavaScript bundling.</p>
            </div>
            <span className="text-xs font-medium text-slate-600 bg-slate-100 px-3 py-1 rounded-lg self-start sm:self-auto">
              Build System
            </span>
          </div>

          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="font-bold text-slate-800 text-sm">Tailwind CSS</span>
              <p className="text-xs text-slate-500">Utility-first CSS framework delivering clean, responsive, accessible, zero-runtime styling.</p>
            </div>
            <span className="text-xs font-medium text-slate-600 bg-slate-100 px-3 py-1 rounded-lg self-start sm:self-auto">
              Design System
            </span>
          </div>

          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="font-bold text-slate-800 text-sm">Lucide React</span>
              <p className="text-xs text-slate-500">Consistent, lightweight, accessible icon set with zero external fonts or stylesheets.</p>
            </div>
            <span className="text-xs font-medium text-slate-600 bg-slate-100 px-3 py-1 rounded-lg self-start sm:self-auto">
              Icon Library
            </span>
          </div>

          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="font-bold text-slate-800 text-sm">Browser MediaDevices & Web Speech API</span>
              <p className="text-xs text-slate-500">Native browser APIs for secure zero-cost webcam streaming and text-to-speech synthesis.</p>
            </div>
            <span className="text-xs font-medium text-slate-600 bg-slate-100 px-3 py-1 rounded-lg self-start sm:self-auto">
              Hardware & Speech
            </span>
          </div>
        </div>
      </section>

      {/* Project Roadmap */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div>
          <h3 className="text-xl font-bold text-slate-900">
            Incremental Development Roadmap
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            SignBridge AI is developed step by step to guarantee stability, transparency, and accuracy.
          </p>
        </div>

        <div className="space-y-4">
          {ROADMAP_MILESTONES.map((milestone) => (
            <div
              key={milestone.step}
              className={`p-4 rounded-xl border transition-all ${
                milestone.status === 'completed'
                  ? 'bg-emerald-50/50 border-emerald-200'
                  : milestone.status === 'in-progress'
                  ? 'bg-amber-50/50 border-amber-200'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs ${
                    milestone.status === 'completed'
                      ? 'bg-emerald-600 text-white'
                      : milestone.status === 'in-progress'
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-300 text-slate-700'
                  }`}>
                    {milestone.step}
                  </span>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">{milestone.title}</h4>
                    <p className="text-xs text-slate-600 mt-0.5">{milestone.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 pl-10 sm:pl-0">
                  <span className="text-[11px] font-mono text-slate-500 bg-white px-2 py-1 rounded border border-slate-200">
                    {milestone.targetTech}
                  </span>
                  <StatusBadge status={milestone.status} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
