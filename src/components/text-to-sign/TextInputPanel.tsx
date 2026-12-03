import React, { useState, useEffect, useRef } from 'react';
import { Send, RotateCcw, Mic, MicOff, Lightbulb, AlertCircle, Info, Radio } from 'lucide-react';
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
  onresult: ((event: { 
    resultIndex: number;
    results: { 
      length: number;
      [key: number]: { 
        isFinal?: boolean;
        [key: number]: { transcript: string };
      };
    };
  }) => void) | null;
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
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [speechSupported, setSpeechSupported] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<{ type: 'error' | 'info'; message: string } | null>(null);
  const recognitionRef = useRef<IWindowSpeechRecognition | null>(null);
  const maxLength = 250;

  // Verified sample phrases: each produces an honest, documented result
  const samplePhrases = [
    'Namaste',
    'Thank You',
    'Good Book',
    'Stop, Help',
    'Food & Water',
    'नमस्ते धन्यवाद'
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
        recognitionRef.current = null;
      }
    };
  }, []);

  const stopActiveRecognition = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    setLiveTranscript('');
  };

  const handleToggleVoice = () => {
    setVoiceNotice(null);

    // If currently listening, stop session
    if (isListening) {
      stopActiveRecognition();
      return;
    }

    const SpeechRecognitionClass = 
      (window as unknown as { SpeechRecognition?: new () => IWindowSpeechRecognition }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => IWindowSpeechRecognition }).webkitSpeechRecognition;

    if (!SpeechRecognitionClass) {
      setVoiceNotice({
        type: 'error',
        message: 'Voice recognition (Web Speech API) is not supported in this browser. Please use Chrome, Edge, or Safari, or enter text with your keyboard.'
      });
      return;
    }

    // Abort any existing instance before starting a new one
    stopActiveRecognition();

    try {
      const recognition = new SpeechRecognitionClass();
      recognition.continuous = false;
      recognition.interimResults = true;
      // Configure locale based on language selection
      recognition.lang = selectedLanguageName.toLowerCase().includes('hindi') ? 'hi-IN' : 'en-IN';

      recognition.onstart = () => {
        setIsListening(true);
        setLiveTranscript('');
        setVoiceNotice(null);
      };

      recognition.onresult = (event) => {
        let interimText = '';
        let finalText = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const res = event.results[i];
          if (res.isFinal) {
            finalText += res[0].transcript;
          } else {
            interimText += res[0].transcript;
          }
        }

        if (interimText) {
          setLiveTranscript(interimText);
        }

        if (finalText) {
          setInputText((prev) => {
            const combined = prev ? `${prev.trim()} ${finalText.trim()}` : finalText.trim();
            return combined.slice(0, maxLength);
          });
          setLiveTranscript('');
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        setLiveTranscript('');
        recognitionRef.current = null;

        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceNotice({
            type: 'error',
            message: 'Microphone permission was denied. Please allow microphone access in your browser address bar settings to use voice input.'
          });
        } else if (event.error === 'no-speech') {
          setVoiceNotice({
            type: 'info',
            message: 'No speech was detected. Please speak closer to your microphone and try again.'
          });
        } else if (event.error === 'network') {
          setVoiceNotice({
            type: 'error',
            message: 'Speech recognition network error. Web Speech API requires connectivity to your browser vendor speech service.'
          });
        } else if (event.error !== 'aborted') {
          setVoiceNotice({
            type: 'info',
            message: `Speech recognition status: ${event.error}. You can also type your text directly.`
          });
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        setLiveTranscript('');
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setLiveTranscript('');
      recognitionRef.current = null;
      setVoiceNotice({
        type: 'error',
        message: 'Unable to start speech recognition. Please enter text using your keyboard.'
      });
    }
  };

  const handleClear = () => {
    stopActiveRecognition();
    setInputText('');
    setVoiceNotice(null);
    setLiveTranscript('');
  };

  const handleSelectSample = (phrase: string) => {
    stopActiveRecognition();
    setInputText(phrase);
    setVoiceNotice(null);
    onTranslateRequested(phrase);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    stopActiveRecognition();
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

        {/* Text Area Container */}
        <div className="relative">
          <textarea
            id="text-input"
            rows={4}
            value={inputText}
            maxLength={maxLength}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type a verified word or phrase (e.g. 'Namaste', 'Water', 'Good Book', or 'Stop, Help')..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all resize-none font-medium"
            aria-describedby={voiceNotice ? 'voice-notice' : undefined}
          />

          {/* Listening State Overlay Badge */}
          {isListening && (
            <div className="absolute top-2 right-2 flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-full text-xs font-semibold shadow-sm animate-pulse">
              <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping" />
              <Radio className="w-3.5 h-3.5 text-rose-600" />
              <span>Listening ({selectedLanguageName.toLowerCase().includes('hindi') ? 'Hindi' : 'English'})...</span>
            </div>
          )}

          {/* Live Transcript Preview Bar */}
          {liveTranscript && (
            <div className="mt-1 p-2 bg-indigo-50 border border-indigo-100 rounded-lg text-xs text-indigo-800 flex items-center gap-2">
              <span className="font-semibold text-indigo-600 uppercase text-[10px] tracking-wide">Live Transcript:</span>
              <span className="italic truncate">"{liveTranscript}"</span>
            </div>
          )}
        </div>

        {/* Voice Feedback Notice */}
        {voiceNotice && (
          <div 
            id="voice-notice" 
            role="status"
            className={`flex items-start gap-1.5 text-xs p-2.5 rounded-lg border ${
              voiceNotice.type === 'error'
                ? 'text-rose-800 bg-rose-50 border-rose-200'
                : 'text-amber-800 bg-amber-50 border-amber-200'
            }`}
          >
            <AlertCircle className={`w-4 h-4 flex-shrink-0 mt-0.5 ${voiceNotice.type === 'error' ? 'text-rose-600' : 'text-amber-600'}`} />
            <span>{voiceNotice.message}</span>
          </div>
        )}

        {/* Sample Phrases Chips */}
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-2 font-medium">
            <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
            <span>Try verified sample phrases (click to translate):</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {samplePhrases.map((phrase, idx) => (
              <button
                type="button"
                key={idx}
                onClick={() => handleSelectSample(phrase)}
                className="text-xs bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-600 px-2.5 py-1 rounded-lg border border-slate-200/70 hover:border-indigo-200 transition-all font-medium"
                aria-label={`Select sample phrase: ${phrase}`}
              >
                {phrase}
              </button>
            ))}
          </div>
        </div>

        {/* Action Controls */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={handleClear}
              disabled={!inputText && !voiceNotice && !liveTranscript}
              aria-label="Clear input and translation"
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

        {/* Honest Privacy & Service Disclosure */}
        <div className="pt-2 text-[11px] text-slate-400 flex items-start gap-1.5 border-t border-slate-100/60">
          <Info className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
          <p className="leading-tight">
            Voice input uses the browser Web Speech API. Depending on your browser (Chrome/Edge/Safari), audio may be transcribed via the browser vendor's cloud service and is not processed 100% locally.
          </p>
        </div>
      </form>
    </div>
  );
};
