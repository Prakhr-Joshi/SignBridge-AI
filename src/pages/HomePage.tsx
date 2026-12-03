import React from 'react';
import { NavigationTab } from '../types';
import { APP_INFO } from '../config/app-info';
import {
  Video,
  MessageSquareText,
  ShieldCheck,
  ArrowRight,
  PlayCircle,
  Cpu
} from 'lucide-react';

interface HomePageProps {
  onNavigate: (tab: NavigationTab) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-12 py-4">
      {/* Asymmetric Editorial Hero */}
      <section className="pt-4 pb-8 md:pt-8 md:pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
          {/* Left Column: Value Prop + CTAs */}
          <div className="lg:col-span-6 flex flex-col items-start gap-6">
            <span
              role="status"
              className="inline-flex items-center gap-2 rounded-full bg-light-surface-variant dark:bg-dark-surface-variant text-light-on-surface-variant dark:text-dark-on-surface-variant px-3.5 py-1.5"
            >
              <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
              <span className="font-label text-label-sm">
                {APP_INFO.milestone} • 100% Client-Side ISL
              </span>
            </span>

            <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
              Every Deaf signer understood on the first visit.
            </h1>

            <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose text-pretty">
              Real-time, privacy-first Indian Sign Language (ISL) translation running directly in your browser. Track 21-point hand landmarks and fingerspell live—zero cloud video or paid APIs required.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('sign-to-text')}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-6 py-3 font-label text-label-lg transition-transform duration-state-change ease-state-change hover:opacity-90 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus-visible:ring-offset-2"
              >
                <Video className="w-4 h-4" />
                <span>Sign to Text (Webcam)</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('text-to-sign')}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant px-6 py-3 font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus-visible:ring-offset-2"
              >
                <PlayCircle className="w-4 h-4" />
                <span>Text to Sign</span>
              </button>
            </div>

            <div className="pt-2 flex items-center gap-3 text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <ShieldCheck className="w-5 h-5 text-light-primary dark:text-dark-primary flex-shrink-0" aria-hidden="true" />
              <p className="font-body text-body-md">
                {APP_INFO.ethicsNotice}
              </p>
            </div>
          </div>

          {/* Right Column: Live Pipeline Preview Card */}
          <div className="lg:col-span-6">
            <div className="rounded-lg overflow-hidden bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 shadow-lg">
              <div className="p-6 md:p-8 bg-gradient-to-br from-light-primary/10 via-light-surface-container-low to-light-surface-container dark:from-dark-primary-container/30 dark:via-dark-surface-container-low dark:to-dark-surface-container space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-block w-2.5 h-2.5 rounded-full bg-accent animate-pulse" aria-hidden="true" />
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      MediaPipe HandLandmarker • 128D Static k-NN
                    </span>
                  </div>
                  <span className="inline-flex items-center justify-center rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-2.5 py-0.5 font-label text-label-sm tabular-nums">
                    Client-Side
                  </span>
                </div>

                <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant/40 dark:border-dark-outline-variant/40 p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <span>Direction A • Vision → Text</span>
                    <span className="text-light-primary dark:text-dark-primary">Active</span>
                  </div>
                  <p className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                    Live dual-hand 21-keypoint tracking with real-time ISL fingerspelling inference.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-4 border border-light-outline-variant/30 dark:border-dark-outline-variant/30">
                    <span className="font-mono text-mono-md text-light-primary dark:text-dark-primary block">21 × 2</span>
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      3D Hand Keypoints
                    </span>
                  </div>
                  <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-4 border border-light-outline-variant/30 dark:border-dark-outline-variant/30">
                    <span className="font-mono text-mono-md text-light-primary dark:text-dark-primary block">0 Bytes</span>
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Video Sent to Cloud
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-4 md:p-5 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex items-center justify-between gap-3">
                <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Ready to test with your webcam?
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('sign-to-text')}
                  className="inline-flex items-center gap-1.5 font-label text-label-lg text-light-primary dark:text-dark-primary hover:opacity-80 transition-opacity"
                >
                  <span>Launch Studio</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics / Architecture Strip */}
      <section className="py-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
          <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant/40 dark:border-dark-outline-variant/40 p-6 shadow-sm flex flex-col gap-2">
            <header className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary dark:text-dark-primary tabular-nums">
                100%
              </h2>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                On-Device
              </span>
            </header>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              MediaPipe WebAssembly &amp; WebGL inference runs locally in your browser with zero server round-trips.
            </p>
          </article>

          <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant/40 dark:border-dark-outline-variant/40 p-6 shadow-sm flex flex-col gap-2">
            <header className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary dark:text-dark-primary tabular-nums">
                128D
              </h2>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                k-NN Features
              </span>
            </header>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Wrist-normalized spatial hand geometry for real-time static ISL fingerspelling classification.
            </p>
          </article>

          <article className="h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant/40 dark:border-dark-outline-variant/40 p-6 shadow-sm flex flex-col gap-2">
            <header className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary dark:text-dark-primary tabular-nums">
                Zero
              </h2>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Mock AI
              </span>
            </header>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Scientific honesty: no fabricated predictions or placeholder accuracy metrics anywhere in the app.
            </p>
          </article>
        </div>
      </section>

      {/* Two-Way Communication Channels */}
      <section className="py-4 space-y-6">
        <div className="flex flex-col gap-2">
          <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Two-Way Communication Channels
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose">
            Choose a translation direction or inspect the open-source roadmap.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          {/* Direction A Card */}
          <article className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant/40 dark:border-dark-outline-variant/40 p-6 shadow-sm flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-primary dark:text-dark-primary bg-light-surface-variant/60 dark:bg-dark-surface-variant/60 px-2.5 py-1 rounded-full">
                  <Video className="w-3.5 h-3.5" />
                  Direction A
                </span>
                <span className="font-mono text-mono-md text-success dark:text-dark-primary">Active</span>
              </div>
              <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                Sign to Text (Live Webcam)
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Direct webcam hand tracking with MediaPipe and real-time ISL fingerspelling recognition with stability gating.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sign-to-text')}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-5 py-2.5 font-label text-label-lg hover:opacity-90 transition-opacity"
            >
              <span>Open Sign to Text</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </article>

          {/* Direction B Card */}
          <article className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant/40 dark:border-dark-outline-variant/40 p-6 shadow-sm flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-secondary dark:text-dark-secondary bg-light-surface-container dark:bg-dark-surface-container px-2.5 py-1 rounded-full">
                  <MessageSquareText className="w-3.5 h-3.5" />
                  Direction B
                </span>
                <span className="font-mono text-mono-md text-accent dark:text-dark-secondary">In Progress</span>
              </div>
              <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                Text to Sign Translation
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Deterministic ISL gloss mapping and curriculum explorer. Still under active development for full sign media synthesis.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('text-to-sign')}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant px-5 py-2.5 font-label text-label-lg hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors"
            >
              <span>Explore Text to Sign</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </article>
        </div>
      </section>

      {/* About / Roadmap Callout */}
      <section className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 font-label text-label-sm text-light-primary dark:text-dark-primary">
            <Cpu className="w-4 h-4" />
            <span>Open-Source Architecture &amp; Roadmap</span>
          </div>
          <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Built with INCLUDE &amp; ISLRTC standards
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Inspect our milestone roadmap, privacy guarantees, and dataset attribution.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('about')}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant px-5 py-2.5 font-label text-label-lg hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors flex-shrink-0"
        >
          <span>View About &amp; Roadmap</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
};
