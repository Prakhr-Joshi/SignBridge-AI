import React from 'react';
import { ShieldCheck, Heart, Cpu, Code2 } from 'lucide-react';
import { APP_INFO } from '../../config/app-info';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-white border-t border-slate-200 mt-auto py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-700">{APP_INFO.name}</span>
            <span>•</span>
            <span>{APP_INFO.subtitle}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-slate-500">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              100% Client-Side Privacy (Zero Cloud Video)
            </span>
            <span className="hidden sm:inline">•</span>
            <span className="flex items-center gap-1">
              <Cpu className="w-4 h-4 text-indigo-600" />
              Free & Open-Source Stack
            </span>
            <span className="hidden sm:inline">•</span>
            <span className="flex items-center gap-1">
              <Code2 className="w-4 h-4 text-slate-500" />
              {APP_INFO.milestone} ({APP_INFO.stageLabel})
            </span>
          </div>

          <div className="flex items-center gap-1 text-slate-400">
            <span>Built with care for accessibility</span>
            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
          </div>
        </div>
      </div>
    </footer>
  );
};
