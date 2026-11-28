import React, { useState, useEffect, useRef } from 'react';
import { Send, RotateCcw, Mic, MicOff, Lightbulb, AlertCircle } from 'lucide-react';
import { Button } from '../ui/Button';

// Browser Web Speech API type declaration
interface IWindowSpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: { results: { [key: number]: { [key: number]: { transcript: string } } } }) => void) | null;
}

interface TextInputPanelProps {
  onTranslateRequested: (text: string) => void;
  selectedLanguageName: string;
}

export const TextInputPanel: React.FC<TextInputPanelProps> = ({
  onTranslateRequested,
  selectedLanguageName
}) => {
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const recognitionRef = useRef<IWindowSpeechRecognition | null>(null);
  const maxLength = 250;

  // Verified sample phrases: each produces an honest, documented result
  const samplePhrases = [
    'Namaste',
    'Thank You',
    'Good Book',
    'Stop, Help',
    'Food & Water',
    'Thank you very much'
  ];

  // Feature detection for Web Speech API
  useEffect(() => {
    const SpeechRecognition = 
      (window as unknown as { SpeechRecognition?: new () => IWindowSpeechRecognition }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => IWindowSpeechRecognition }).webkitSpeechRecognition;

    if (SpeechRecognition) {
      setSpeechSupported(true);
    } else {
      setSpeechSupported(false);
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore teardown errors
        }
      }
    };
  }, []);

  const handleToggleVoice = () => {
    setVoiceNotice(null);

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognitionClass = 
      (window as unknown as { SpeechRecognition?: new () => IWindowSpeechRecognition }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => IWindowSpeechRecognition }).webkitSpeechRecognition;

    if (!SpeechRecognitionClass) {
      setVoiceNotice('Voice recognition is not supported in this browser. Please use Chrome, Edge, or Safari.');
      return;
    }

    try {
      const recognition = new SpeechRecognitionClass();
      recognition.continuous = false;
      recognition.interimResults = false;
      // Configure locale based on language selection
      recognition.lang = selectedLanguageName.toLowerCase().includes('hindi') ? 'hi-IN' : 'en-IN';

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceNotice(null);
      };

      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) {
          setInputText((prev) => {
            const combined = prev ? `${prev.trim()} ${transcript}` : transcript;
            return combined.slice(0, maxLength);
          });
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setVoiceNotice('Microphone permission was denied. Please allow microphone access in your browser settings.');
        } else if (event.error === 'no-speech') {
          setVoiceNotice('No speech detected. Please speak clearly into your microphone.');
        } else {
          setVoiceNotice(`Speech recognition notice: ${event.error}. You can also type text directly.`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setIsListening(false);
      setVoiceNotice('Unable to start speech recognition. Please enter text using your keyboard.');
    }
  };

  const handleClear = () => {
    setInputText('');
    setVoiceNotice(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      setIsListening(false);
    }
    onTranslateRequested(inputText.trim());
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Header & Character Count */}
        <div className="flex items-center justify-between">
          <label htmlFor="text-input" className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <span>Input Sentence / Phrase</span>
            <span className="text-[11px] font-normal lowercase text-slate-400">
              (will map to {selectedLanguageName})
            </span>
          </label>
          <span className={`text-xs ${inputText.length > maxLength * 0.9 ? 'text-amber-600 font-semibold' : 'text-slate-400'}`}>
            {inputText.length}/{maxLength}
          </span>
        </div>

        {/* Text Area */}
        <div className="relative">
          <textarea
            id="text-input"
            rows={4}
            value={inputText}
            maxLength={maxLength}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type a verified word or phrase (e.g. 'Namaste', 'Water', 'Good Book', or 'Thank you very much')..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all resize-none font-medium"
            aria-describedby={voiceNotice ? 'voice-notice' : undefined}
          />

          {isListening && (
            <div className="absolute top-2 right-2 flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-full text-xs font-semibold animate-pulse shadow-sm">
              <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping" />
              <span>Listening...</span>
            </div>
          )}
        </div>

        {/* Voice Feedback Notice */}
        {voiceNotice && (
          <div id="voice-notice" className="flex items-start gap-1.5 text-xs text-amber-700 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
            <span>{voiceNotice}</span>
          </div>
        )}

        {/* Sample Phrases Chips */}
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-2 font-medium">
            <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
            <span>Try verified sample phrases:</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {samplePhrases.map((phrase, idx) => (
              <button
                type="button"
                key={idx}
                onClick={() => setInputText(phrase)}
                className="text-xs bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-600 px-2.5 py-1 rounded-lg border border-slate-200/70 hover:border-indigo-200 transition-all font-medium"
              >
                {phrase}
              </button>
            ))}
          </div>
        </div>

        {/* Action Controls */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={handleClear}
              disabled={!inputText && !voiceNotice}
            >
              Clear
            </Button>

            {/* Voice Input Button */}
            <Button
              type="button"
              variant={isListening ? 'danger' : 'outline'}
              size="sm"
              icon={isListening ? <MicOff className="w-3.5 h-3.5 animate-pulse" /> : <Mic className="w-3.5 h-3.5 text-indigo-600" />}
              onClick={handleToggleVoice}
              title={
                speechSupported 
                  ? (isListening ? 'Stop listening' : 'Speak input using microphone (Web Speech API)')
                  : 'Voice recognition is not supported in this browser. Please use Chrome, Edge, or Safari.'
              }
              aria-label={isListening ? 'Stop speech recognition' : 'Start speech recognition'}
            >
              {isListening ? 'Stop Voice' : 'Voice Input'}
            </Button>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            icon={<Send className="w-4 h-4" />}
            disabled={!inputText.trim()}
          >
            Translate to Sign
          </Button>
        </div>
      </form>
    </div>
  );
};
