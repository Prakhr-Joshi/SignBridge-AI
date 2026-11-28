import React from 'react';
import { NavigationTab } from '../types';
import { APP_INFO } from '../config/app-info';
import { 
  Video, 
  MessageSquareText, 
  Sparkles, 
  ShieldCheck, 
  Cpu, 
  ArrowRight, 
  CheckCircle2
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/common/StatusBadge';

interface HomePageProps {
  onNavigate: (tab: NavigationTab) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-12 py-4">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-indigo-900 via-indigo-950 to-slate-950 text-white p-8 sm:p-12 lg:p-16 border border-indigo-800/40 shadow-2xl">
        {/* Subtle grid and glow effects */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-500/20 via-transparent to-transparent pointer-events-none" />
        
        <div className="relative max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-800/60 border border-indigo-700/60 text-xs font-semibold text-indigo-200">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Open-Source Accessibility Innovation</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.15]">
            Bridging Worlds with <span className="bg-gradient-to-r from-indigo-400 via-sky-300 to-indigo-200 bg-clip-text text-transparent">Two-Way AI Sign Translation</span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300 font-normal leading-relaxed">
            <strong>SignBridge AI</strong> is an open-source, privacy-preserving communication platform designed to enable seamless dialogue between the Deaf and hard-of-hearing community and the hearing world, starting with <strong>Indian Sign Language (ISL)</strong>.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              variant="primary"
              size="lg"
              icon={<Video className="w-5 h-5" />}
              onClick={() => onNavigate('sign-to-text')}
              className="bg-indigo-500 hover:bg-indigo-600 text-white font-semibold"
            >
              Sign to Text (Webcam)
            </Button>

            <Button
              variant="secondary"
              size="lg"
              icon={<MessageSquareText className="w-5 h-5 text-indigo-600" />}
              onClick={() => onNavigate('text-to-sign')}
              className="bg-white text-slate-900 hover:bg-slate-100 hover:text-slate-950 border border-slate-200 font-semibold shadow-sm focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-indigo-950"
            >
              Text to Sign
            </Button>

            <Button
              variant="ghost"
              size="lg"
              onClick={() => onNavigate('about')}
              className="text-slate-300 hover:text-white hover:bg-white/10"
            >
              Learn More & Roadmap
            </Button>
          </div>
        </div>

        {/* Floating Quick Stats */}
        <div className="mt-12 pt-8 border-t border-indigo-800/50 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <div className="text-xl font-bold text-white">ISL Focused</div>
            <div className="text-slate-400 mt-0.5">Indian Sign Language core</div>
          </div>
          <div>
            <div className="text-xl font-bold text-white">100% Free</div>
            <div className="text-slate-400 mt-0.5">Zero paid APIs or subs</div>
          </div>
          <div>
            <div className="text-xl font-bold text-white">Zero Cloud Video</div>
            <div className="text-slate-400 mt-0.5">Edge browser processing</div>
          </div>
          <div>
            <div className="text-xl font-bold text-white">{APP_INFO.milestone}</div>
            <div className="text-slate-400 mt-0.5">{APP_INFO.stageLabel}</div>
          </div>
        </div>
      </section>

      {/* Two-Way Core Channels */}
      <section className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Two-Way Communication Engine
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Communication requires both listening and speaking. SignBridge is built to facilitate both directions.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card A */}
          <div 
            onClick={() => onNavigate('sign-to-text')}
            className="group bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 hover:shadow-xl hover:border-indigo-300 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 group-hover:scale-110 transition-transform">
                  <Video className="w-6 h-6" />
                </div>
                <StatusBadge status="active" label="Milestone 2 Active" />
              </div>

              <div>
                <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Direction A</span>
                <h3 className="text-xl font-bold text-slate-900 mt-1 group-hover:text-indigo-600 transition-colors">
                  Sign Language → Text / Speech
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Capture sign language through your webcam. Hand landmarks and facial expressions are tracked locally and translated into readable sentences and spoken audio.
                </p>
              </div>

              <ul className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>Real-time webcam preview with framing guideline</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>MediaPipe hand, pose, and face landmark pipeline</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>Text output with Web Speech API text-to-speech option</span>
                </li>
              </ul>
            </div>

            <div className="pt-6 flex items-center text-sm font-semibold text-indigo-600 group-hover:translate-x-1 transition-transform">
              <span>Open Sign-to-Text Studio</span>
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </div>
          </div>

          {/* Card B */}
          <div 
            onClick={() => onNavigate('text-to-sign')}
            className="group bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 hover:shadow-xl hover:border-indigo-300 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-600 group-hover:scale-110 transition-transform">
                  <MessageSquareText className="w-6 h-6" />
                </div>
                <StatusBadge status="planned" label="Milestone 4" />
              </div>

              <div>
                <span className="text-xs font-bold text-sky-600 uppercase tracking-wider">Direction B</span>
                <h3 className="text-xl font-bold text-slate-900 mt-1 group-hover:text-sky-600 transition-colors">
                  Text / Speech → Sign Language
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Type sentences or speak using your microphone. The platform translates your words into Indian Sign Language grammar and displays visual demonstrations.
                </p>
              </div>

              <ul className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>Quick text input with sample conversation phrases</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>ISL grammatical syntax parser (SOV ordering)</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>Sign video demonstrations & 3D avatar animations</span>
                </li>
              </ul>
            </div>

            <div className="pt-6 flex items-center text-sm font-semibold text-sky-600 group-hover:translate-x-1 transition-transform">
              <span>Open Text-to-Sign Studio</span>
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </div>
          </div>
        </div>
      </section>

      {/* Core Architectural Pillars */}
      <section className="bg-slate-100/80 rounded-2xl p-6 sm:p-8 border border-slate-200">
        <h3 className="text-lg font-bold text-slate-900 mb-6">
          Core Engineering Principles
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-2">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h4 className="font-semibold text-slate-900 text-sm">Client-Side Privacy</h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              Camera feeds never leave your personal computer. Vision landmark extraction executes directly on your machine using browser WebAssembly.
            </p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-2">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
            <h4 className="font-semibold text-slate-900 text-sm">Zero-Cost & Open Stack</h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              Built 100% with free, open-source technologies (React, Vite, MediaPipe). No subscriptions or paywalled proprietary APIs.
            </p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-2">
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <h4 className="font-semibold text-slate-900 text-sm">Zero Fake AI</h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              We never mock random predictions or fake translations. Real computer vision and gesture models will be plugged in step by step.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
