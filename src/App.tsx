import { useState, useEffect } from 'react';
import { NavigationTab } from './types';
import { Header } from './components/common/Header';
import { Footer } from './components/common/Footer';
import { HomePage } from './pages/HomePage';
import { SignToTextPage } from './pages/SignToTextPage';
import { TextToSignPage } from './pages/TextToSignPage';
import { AboutPage } from './pages/AboutPage';

export type ThemeMode = 'dark' | 'light';

export function App() {
  const [currentTab, setCurrentTab] = useState<NavigationTab>('home');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('signbridge_theme');
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    }
    return 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('signbridge_theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const renderCurrentPage = () => {
    switch (currentTab) {
      case 'home':
        return <HomePage onNavigate={setCurrentTab} />;
      case 'sign-to-text':
        return <SignToTextPage />;
      case 'text-to-sign':
        return <TextToSignPage />;
      case 'about':
        return <AboutPage />;
      default:
        return <HomePage onNavigate={setCurrentTab} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface transition-colors duration-150">
      {/* Accessible skip link for keyboard/screen reader users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 z-50 px-4 py-2 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary rounded-md shadow-lg text-sm font-semibold"
      >
        Skip to main content
      </a>

      {/* Persistent Editorial Header */}
      <Header
        currentTab={currentTab}
        onNavigate={setCurrentTab}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {/* Main Content Area */}
      <main id="main-content" className="flex-1 max-w-[1200px] w-full mx-auto px-6 md:px-page-margin py-6">
        {renderCurrentPage()}
      </main>

      {/* Persistent Editorial Footer */}
      <Footer onNavigate={setCurrentTab} />
    </div>
  );
}

export default App;
