import React from 'react';
import { Hand } from 'lucide-react';
import { APP_INFO } from '../../config/app-info';
import { NavigationTab } from '../../types';

interface FooterProps {
  onNavigate?: (tab: NavigationTab) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 bg-light-surface dark:bg-dark-surface mt-auto transition-colors duration-150">
      <div className="max-w-[1200px] mx-auto px-6 md:px-page-margin py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="w-6 h-6 rounded-sm bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center">
            <Hand className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
            Sign Bridge
          </span>
          <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            • 100% Client-Side Privacy • {APP_INFO.milestone}
          </span>
        </div>

        <div className="flex items-center gap-6 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {onNavigate ? (
            <>
              <button type="button" onClick={() => onNavigate('sign-to-text')} className="hover:text-light-primary dark:hover:text-dark-primary transition-colors">
                Sign to Text
              </button>
              <button type="button" onClick={() => onNavigate('text-to-sign')} className="hover:text-light-primary dark:hover:text-dark-primary transition-colors">
                Text to Sign
              </button>
              <button type="button" onClick={() => onNavigate('about')} className="hover:text-light-primary dark:hover:text-dark-primary transition-colors">
                About &amp; Roadmap
              </button>
            </>
          ) : (
            <span>Open-Source ISL Accessibility Platform</span>
          )}
        </div>
      </div>
    </footer>
  );
};
