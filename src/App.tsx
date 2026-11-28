import { useState } from 'react';
import { NavigationTab } from './types';
import { Header } from './components/common/Header';
import { Footer } from './components/common/Footer';
import { HomePage } from './pages/HomePage';
import { SignToTextPage } from './pages/SignToTextPage';
import { TextToSignPage } from './pages/TextToSignPage';
import { AboutPage } from './pages/AboutPage';

export function App() {
  const [currentTab, setCurrentTab] = useState<NavigationTab>('home');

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
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      {/* Accessible skip link for keyboard/screen reader users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 z-50 px-4 py-2 bg-indigo-600 text-white rounded-lg shadow-lg text-sm font-semibold"
      >
        Skip to main content
      </a>

      {/* Persistent App Header */}
      <Header currentTab={currentTab} onNavigate={setCurrentTab} />

      {/* Main Content Area */}
      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {renderCurrentPage()}
      </main>

      {/* Persistent App Footer */}
      <Footer />
    </div>
  );
}

export default App;
