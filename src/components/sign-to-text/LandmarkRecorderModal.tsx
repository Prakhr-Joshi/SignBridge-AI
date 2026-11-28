import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  X, 
  ShieldCheck, 
  Video, 
  Play, 
  Pause,
  RotateCcw, 
  Check, 
  AlertTriangle, 
  Download, 
  Trash2
} from 'lucide-react';
import { Button } from '../ui/Button';
import { StatusBadge } from '../common/StatusBadge';
import { 
  ISLSignDefinition, 
  getActiveISLSigns 
} from '../../config/isl-vocabulary';
import { 
  HandLandmarkResult, 
  RawLandmarkFrame, 
  RecordedSequence, 
  SequenceValidationReport 
} from '../../services/ai/types';
import { LandmarkFrameBuffer, QUALITY_THRESHOLDS } from '../../services/ai/frame-buffer';
import { LandmarkNormalizer } from '../../services/ai/landmark-normalizer';
import { handLandmarkerService } from '../../services/ai/hand-landmarker-service';
import { 
  buildExportableDataset, 
  serializeDatasetToJSON, 
  generateExportFilename 
} from '../../services/ai/dataset-exporter';

export type RecorderStep = 
  | 'consent' 
  | 'batch_setup' 
  | 'countdown' 
  | 'recording' 
  | 'rep_feedback' 
  | 'paused' 
  | 'session_summary';

export interface LandmarkRecorderModalProps {
  isOpen: boolean;
  onClose: () => void;
  isCameraActive: boolean;
  latestLandmarks: HandLandmarkResult | null;
  onSessionDatasetUpdated?: (count: number) => void;
}

export function generateSessionId(signer: string, sign: string): string {
  const cleanSigner = (signer || 'p01').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
  const cleanSign = (sign || 'sign').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
  const timestamp = Date.now().toString(36);
  const randomSuffix = Math.random().toString(36).slice(2, 6);
  return `sess_${cleanSigner}_${cleanSign}_${timestamp}_${randomSuffix}`;
}

export const LandmarkRecorderModal: React.FC<LandmarkRecorderModalProps> = ({
  isOpen,
  onClose,
  isCameraActive,
  latestLandmarks,
  onSessionDatasetUpdated
}) => {
  // Session Configuration State
  const [step, setStep] = useState<RecorderStep>('consent');
  const [consentGiven, setConsentGiven] = useState<boolean>(false);
  const [signerId, setSignerId] = useState<string>('P01');
  const [selectedSign, setSelectedSign] = useState<ISLSignDefinition>(getActiveISLSigns()[0]);
  const [targetReps, setTargetReps] = useState<number>(30);
  const [sessionId, setSessionId] = useState<string>(() => generateSessionId('P01', getActiveISLSigns()[0].id));

  // Batch Session Progress
  const [sessionSequences, setSessionSequences] = useState<RecordedSequence[]>([]);
  const [rejectedAttempts, setRejectedAttempts] = useState<number>(0);

  // Per-Repetition Execution State
  const [countdown, setCountdown] = useState<number>(3);
  const [recordProgress, setRecordProgress] = useState<number>(0);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [lastRepResult, setLastRepResult] = useState<'accepted' | 'rejected' | null>(null);
  const [lastRepReport, setLastRepReport] = useState<SequenceValidationReport | null>(null);
  const [autoAdvanceTimer, setAutoAdvanceTimer] = useState<number>(0);

  // Review / Inspection State
  const [currentRawFrames, setCurrentRawFrames] = useState<RawLandmarkFrame[]>([]);
  const [scrubberIndex, setScrubberIndex] = useState<number>(0);
  const reviewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Capture Buffer Refs
  const recordingBufferRef = useRef<RawLandmarkFrame[]>([]);
  const isCapturingRef = useRef<boolean>(false);
  const captureStartTimeRef = useRef<number>(0);
  const autoAdvanceIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Accessibility Refs
  const modalRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocusedElementRef = useRef<HTMLElement | null>(null);

  // Refresh Session ID when signerId or selectedSign changes
  const refreshSessionId = useCallback((signer: string, sign: string) => {
    setSessionId(generateSessionId(signer, sign));
  }, []);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (autoAdvanceIntervalRef.current) clearInterval(autoAdvanceIntervalRef.current);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    };
  }, []);

  // Keyboard accessibility: Escape handling and focus trapping
  useEffect(() => {
    if (isOpen) {
      previouslyFocusedElementRef.current = document.activeElement as HTMLElement;

      const timer = setTimeout(() => {
        if (modalRef.current) {
          const focusables = modalRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          );
          if (focusables.length > 0) {
            focusables[0].focus();
          } else {
            modalRef.current.focus();
          }
        }
      }, 50);

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
          return;
        }

        if (e.key === 'Tab' && modalRef.current) {
          const focusables = Array.from(
            modalRef.current.querySelectorAll<HTMLElement>(
              'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
          ).filter((el) => el.offsetParent !== null);

          if (focusables.length === 0) return;

          const first = focusables[0];
          const last = focusables[focusables.length - 1];

          if (e.shiftKey) {
            if (document.activeElement === first) {
              e.preventDefault();
              last.focus();
            }
          } else {
            if (document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
        }
      };

      window.addEventListener('keydown', handleKeyDown);

      return () => {
        clearTimeout(timer);
        window.removeEventListener('keydown', handleKeyDown);
        if (previouslyFocusedElementRef.current && typeof previouslyFocusedElementRef.current.focus === 'function') {
          previouslyFocusedElementRef.current.focus();
        }
      };
    }
  }, [isOpen, onClose]);

  // Render skeleton for preview scrubber
  const renderScrubbedFrame = useCallback((frame: RawLandmarkFrame) => {
    const canvas = reviewCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!frame.landmarks || frame.landmarks.length === 0) {
      return;
    }

    const mockMpResult = {
      landmarks: frame.landmarks.map((h) => h.map((p) => ({ x: p.x, y: p.y, z: p.z ?? 0, visibility: p.visibility ?? 1.0 }))),
      worldLandmarks: [],
      handedness: frame.handedness.map((label) => [{ index: 0, score: 0.99, categoryName: label, displayName: label }]),
      handednesses: []
    };

    handLandmarkerService.renderLandmarks(canvas, mockMpResult);
  }, []);

  // Update scrubber canvas
  useEffect(() => {
    if (step === 'session_summary' && currentRawFrames.length > 0) {
      const idx = Math.min(scrubberIndex, currentRawFrames.length - 1);
      renderScrubbedFrame(currentRawFrames[idx]);
    }
  }, [step, scrubberIndex, currentRawFrames, renderScrubbedFrame]);

  // Frame listener during active recording
  useEffect(() => {
    if (isCapturingRef.current && latestLandmarks) {
      const now = performance.now();
      const frame: RawLandmarkFrame = {
        timestamp: latestLandmarks.timestamp ?? now,
        landmarks: latestLandmarks.landmarks,
        handedness: latestLandmarks.handedness,
        confidence: latestLandmarks.confidence
      };

      recordingBufferRef.current.push(frame);

      const elapsed = now - captureStartTimeRef.current;
      const targetDuration = QUALITY_THRESHOLDS.DEFAULT_TARGET_DURATION_MS; // ~1500ms
      const progress = Math.min(100, Math.round((elapsed / targetDuration) * 100));
      setRecordProgress(progress);

      if (elapsed >= targetDuration) {
        // Complete capture for current repetition
        isCapturingRef.current = false;
        finishRepCapture();
      }
    }
  });

  // Finish capture and evaluate quality against quality gates
  const finishRepCapture = () => {
    const raw = [...recordingBufferRef.current];
    recordingBufferRef.current = [];
    isCapturingRef.current = false;

    const frameBuffer = new LandmarkFrameBuffer(120);
    const report = frameBuffer.validateSequence(raw);
    setLastRepReport(report);

    if (report.isValid) {
      // Interpolate onto fixed 30-step uniform grid
      const { resampled, error } = frameBuffer.interpolateToFixedGrid(raw, 30, 1000);
      if (error) {
        handleRepRejection(['Resampling error: ' + error]);
        return;
      }

      // Compute 137D feature vector
      const normalized137 = LandmarkNormalizer.normalizeSequence(resampled);
      const repSeqNumber = sessionSequences.length + 1;
      const seqId = `${signerId}_${selectedSign.id.toUpperCase()}_${Date.now().toString().slice(-6)}_${repSeqNumber}`;

      const newSeq: RecordedSequence = {
        sequenceId: seqId,
        signerId,
        signId: selectedSign.id,
        signLabel: selectedSign.label,
        source: 'webcam',
        capturedAt: new Date().toISOString(),
        consentConfirmed: true,
        isAdultParticipant: true,
        qualityStatus: 'valid',
        metadata: {
          rawFrameCount: report.frameCount,
          elapsedDurationMs: report.elapsedMs,
          averageFps: report.averageFps,
          maxFrameGapMs: report.maxFrameGapMs,
          targetResampledSteps: 30
        },
        rawFrames: resampled,
        normalizedVector137: normalized137
      };

      const updated = [...sessionSequences, newSeq];
      setSessionSequences(updated);
      setCurrentRawFrames(resampled);
      setLastRepResult('accepted');
      setStep('rep_feedback');

      if (onSessionDatasetUpdated) {
        onSessionDatasetUpdated(updated.length);
      }

      // Check if target repetitions completed
      if (updated.length >= targetReps) {
        // Batch successfully completed!
        setTimeout(() => {
          setStep('session_summary');
        }, 1200);
      } else {
        // Automatically start next repetition countdown after brief feedback pause
        scheduleAutoAdvance(1.2);
      }
    } else {
      // Quality Gate Failed: Auto-retry rejected repetition
      handleRepRejection(report.reasons);
    }
  };

  const handleRepRejection = (_reasons: string[]) => {
    setRejectedAttempts((prev) => prev + 1);
    setLastRepResult('rejected');
    setStep('rep_feedback');

    // Auto-retry rejected rep after 2 seconds
    scheduleAutoAdvance(2.0);
  };

  const scheduleAutoAdvance = (delaySeconds: number) => {
    if (autoAdvanceIntervalRef.current) clearInterval(autoAdvanceIntervalRef.current);

    let remaining = Math.round(delaySeconds);
    setAutoAdvanceTimer(remaining);

    autoAdvanceIntervalRef.current = setInterval(() => {
      remaining -= 1;
      setAutoAdvanceTimer(remaining);
      if (remaining <= 0) {
        if (autoAdvanceIntervalRef.current) clearInterval(autoAdvanceIntervalRef.current);
        triggerCountdown();
      }
    }, 1000);
  };

  // Start 3-2-1 Countdown for current rep
  const triggerCountdown = () => {
    if (autoAdvanceIntervalRef.current) clearInterval(autoAdvanceIntervalRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);

    if (!isCameraActive) {
      setCaptureError('Webcam is not active. Please start camera preview in the studio.');
      setStep('batch_setup');
      return;
    }

    setCaptureError(null);
    setCountdown(3);
    setStep('countdown');

    let count = 3;
    countdownIntervalRef.current = setInterval(() => {
      count -= 1;
      if (count > 0) {
        setCountdown(count);
      } else {
        if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
        startRecording();
      }
    }, 1000);
  };

  const startRecording = () => {
    recordingBufferRef.current = [];
    captureStartTimeRef.current = performance.now();
    isCapturingRef.current = true;
    setRecordProgress(0);
    setStep('recording');
  };

  const pauseBatch = () => {
    if (autoAdvanceIntervalRef.current) clearInterval(autoAdvanceIntervalRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    isCapturingRef.current = false;
    setStep('paused');
  };

  const resumeBatch = () => {
    triggerCountdown();
  };

  const exportDatasetJSON = () => {
    if (sessionSequences.length === 0) return;

    const dataset = buildExportableDataset(sessionSequences, {
      schemaVersion: '1.1.0',
      datasetId: sessionId,
      source: 'webcam'
    });

    const jsonStr = serializeDatasetToJSON(dataset);
    const fileName = generateExportFilename(signerId, selectedSign.id);

    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const clearSession = () => {
    if (window.confirm('Reset all collected repetitions in this session?')) {
      setSessionSequences([]);
      setRejectedAttempts(0);
      setLastRepResult(null);
      setLastRepReport(null);
      if (onSessionDatasetUpdated) onSessionDatasetUpdated(0);
      refreshSessionId(signerId, selectedSign.id);
      setStep('batch_setup');
    }
  };

  if (!isOpen) return null;

  const acceptedCount = sessionSequences.length;
  const progressPercent = Math.min(100, Math.round((acceptedCount / Math.max(1, targetReps)) * 100));

  return (
    <div 
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="landmark-recorder-title"
      aria-describedby="landmark-recorder-desc"
    >
      <div 
        ref={modalRef}
        tabIndex={-1}
        className="relative bg-white w-full max-w-3xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[94vh] focus:outline-none"
      >
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 id="landmark-recorder-title" className="font-bold text-slate-900 text-base">
                  Guided Batch Landmark Recorder
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                  Schema v1.1.0 • Client Only
                </span>
              </div>
              <p id="landmark-recorder-desc" className="text-xs text-slate-500">
                Fast Repetition Capture • Quality-Gated Client-Side Normalization
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {acceptedCount > 0 && (
              <button
                onClick={() => {
                  if (autoAdvanceIntervalRef.current) clearInterval(autoAdvanceIntervalRef.current);
                  if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
                  setStep('session_summary');
                }}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors flex items-center gap-1.5"
              >
                <span>Accepted ({acceptedCount}/{targetReps})</span>
              </button>
            )}
            <button
              onClick={() => {
                if (autoAdvanceIntervalRef.current) clearInterval(autoAdvanceIntervalRef.current);
                if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
                onClose();
              }}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
              aria-label="Close Data Collection Studio"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Global Progress Bar (Active during recording/countdown/rep_feedback) */}
        {step !== 'consent' && step !== 'batch_setup' && (
          <div className="bg-slate-100 border-b border-slate-200 px-6 py-2.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1">
              <div className="flex items-baseline gap-1.5">
                <span className="text-sm font-extrabold text-indigo-700">{acceptedCount}</span>
                <span className="text-xs font-medium text-slate-500">/ {targetReps} accepted</span>
              </div>
              <div className="flex-1 max-w-xs bg-slate-200 rounded-full h-2 overflow-hidden">
                <div 
                  className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
            
            <div className="flex items-center gap-3 text-xs text-slate-500">
              {rejectedAttempts > 0 && (
                <span className="text-amber-600 font-medium">
                  {rejectedAttempts} retried
                </span>
              )}
              <span className="font-mono text-[11px] bg-slate-200 px-2 py-0.5 rounded text-slate-700">
                {selectedSign.label}
              </span>
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">

          {/* STEP 1: INFORMED CONSENT */}
          {step === 'consent' && !consentGiven && (
            <div className="space-y-6 max-w-xl mx-auto py-4">
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-start gap-3">
                <ShieldCheck className="w-6 h-6 text-emerald-600 flex-shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="font-bold text-emerald-900 text-sm">Privacy & Informed Consent</h4>
                  <p className="text-xs text-emerald-800 leading-relaxed">
                    SignBridge AI respects your privacy. Before recording sign movements, please review these principles:
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-xs text-slate-600 border border-slate-200 rounded-2xl p-5 bg-slate-50">
                <div className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span><strong>Zero Video Storage:</strong> Raw webcam images and videos are NEVER stored or transmitted. Only numerical hand joint coordinates (X, Y, Z coordinates) are processed.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span><strong>100% Client-Side:</strong> Coordinate data remains inside your browser session until you export it as a JSON file.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span><strong>Adult Pilot Requirement:</strong> This initial research pilot is strictly restricted to adult participants (18 years or older).</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span><strong>Open-Source Purpose:</strong> Exported coordinate datasets are used exclusively to train open-source accessibility models.</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button variant="ghost" onClick={onClose}>
                  Cancel
                </Button>
                <Button 
                  variant="primary" 
                  onClick={() => {
                    setConsentGiven(true);
                    setStep('batch_setup');
                  }}
                  icon={<ShieldCheck className="w-4 h-4" />}
                >
                  I Am 18+ & Agree to Participate
                </Button>
              </div>
            </div>
          )}

          {/* STEP 2: BATCH SETUP */}
          {(step === 'batch_setup' || (step === 'consent' && consentGiven)) && (
            <div className="space-y-6">
              {captureError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-500" />
                  <span>{captureError}</span>
                </div>
              )}

              {/* Grid: Signer ID & Auto Session ID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1.5">
                    Signer Identifier
                  </label>
                  <input
                    type="text"
                    value={signerId}
                    onChange={(e) => {
                      const val = e.target.value.trim();
                      setSignerId(val);
                      refreshSessionId(val, selectedSign.id);
                    }}
                    placeholder="e.g. P01, signer_1"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
                  />
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <span className="text-[10px] text-slate-400">Presets:</span>
                    {['P01', 'P02', 'P03', 'signer_1'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setSignerId(preset);
                          refreshSessionId(preset, selectedSign.id);
                        }}
                        className={`text-[10px] px-2 py-0.5 rounded-md font-semibold transition-colors ${
                          signerId === preset 
                            ? 'bg-indigo-100 text-indigo-700' 
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1.5">
                    Target Repetitions (Default 30)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={targetReps}
                      onChange={(e) => setTargetReps(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className="w-28 bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
                    />
                    <div className="flex items-center gap-1">
                      {[10, 20, 30, 50].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setTargetReps(num)}
                          className={`text-xs px-2.5 py-1.5 rounded-lg font-semibold transition-colors ${
                            targetReps === num 
                              ? 'bg-indigo-600 text-white' 
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Auto-retries any rejected repetitions until {targetReps} valid reps are collected.
                  </p>
                </div>
              </div>

              {/* Sign Selection & Session ID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1.5">
                    Choose Target Sign or Idle Noise
                  </label>
                  <select
                    value={selectedSign.id}
                    onChange={(e) => {
                      const found = getActiveISLSigns().find((s) => s.id === e.target.value);
                      if (found) {
                        setSelectedSign(found);
                        refreshSessionId(signerId, found.id);
                      }
                    }}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
                  >
                    <optgroup label="10 Verified Vocabulary Signs">
                      {getActiveISLSigns().filter(s => s.id !== 'idle_noise').map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label} ({s.hindiLabel}) — {s.handRequirement === 'two_hands' ? '2 Hands' : '1 Hand'}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="System Negative Class">
                      {getActiveISLSigns().filter(s => s.id === 'idle_noise').map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label} ({s.hindiLabel}) — Negative Noise Class
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1.5">
                    Auto Session ID
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={sessionId}
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-600 select-all cursor-default"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Auto-generated session tracking ID included in dataset metadata.
                  </p>
                </div>
              </div>

              {/* Sign Instruction Card */}
              <div className={`rounded-2xl border p-5 space-y-3 ${
                selectedSign.id === 'idle_noise' 
                  ? 'bg-amber-50/70 border-amber-200' 
                  : 'bg-indigo-50/60 border-indigo-100'
              }`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-lg font-bold text-slate-900">{selectedSign.label}</h4>
                    <span className="text-sm font-medium text-slate-500">({selectedSign.hindiLabel})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                      {selectedSign.handRequirement === 'two_hands' ? 'Two Hands' : selectedSign.handRequirement === 'one_hand' ? 'One Hand' : 'Any Movement'}
                    </span>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 capitalize">
                      {selectedSign.motionType} Sign
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-white rounded-xl border border-slate-200/80 text-xs text-slate-700 leading-relaxed">
                  <span className="font-bold text-indigo-700 block mb-0.5">Prompt & Instructions:</span>
                  {selectedSign.instructionPrompt}
                </div>

                <div className="text-[11px] text-slate-500 flex items-center justify-between">
                  <span>Export Filename: <strong className="font-mono text-slate-700">{generateExportFilename(signerId, selectedSign.id)}</strong></span>
                  <StatusBadge 
                    status={selectedSign.verificationStatus === 'officially_sourced' ? 'active' : 'in-progress'}
                    label={selectedSign.id === 'idle_noise' ? 'Negative Class' : selectedSign.verificationStatus === 'officially_sourced' ? 'Officially Sourced' : 'Requires Review'}
                  />
                </div>
              </div>

              {/* Camera Status Notification & Actions */}
              {!isCameraActive ? (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center justify-between">
                  <span>Webcam is inactive. Please close this modal and start the studio camera first.</span>
                  <Button variant="outline" size="sm" onClick={onClose}>
                    Close & Start Camera
                  </Button>
                </div>
              ) : (
                <div className="flex items-center justify-between pt-2">
                  <div className="text-xs text-slate-500">
                    Target: <strong>{targetReps} reps</strong> of <strong>{selectedSign.label}</strong> (~1.5s per rep)
                  </div>
                  <Button 
                    variant="primary" 
                    size="lg"
                    onClick={() => {
                      setRejectedAttempts(0);
                      setSessionSequences([]);
                      triggerCountdown();
                    }}
                    icon={<Play className="w-5 h-5 fill-current" />}
                  >
                    Start Guided Batch ({targetReps} Reps)
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: COUNTDOWN */}
          {step === 'countdown' && (
            <div className="flex flex-col items-center justify-center py-10 space-y-4 text-center">
              <span className="text-xs uppercase tracking-wider font-bold text-indigo-600">
                Repetition #{acceptedCount + 1} of {targetReps}: {selectedSign.label}
              </span>
              <div className="w-24 h-24 rounded-full bg-indigo-600 text-white font-extrabold text-5xl flex items-center justify-center shadow-xl animate-bounce">
                {countdown}
              </div>
              <p className="text-xs text-slate-600 max-w-sm">
                Position your hands in frame. Gesture recording starts automatically.
              </p>
              <div className="pt-2">
                <Button variant="outline" size="sm" onClick={pauseBatch} icon={<Pause className="w-3.5 h-3.5" />}>
                  Pause Batch
                </Button>
              </div>
            </div>
          )}

          {/* STEP 4: RECORDING IN PROGRESS (~1.5s) */}
          {step === 'recording' && (
            <div className="flex flex-col items-center justify-center py-8 space-y-5 text-center">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-full bg-rose-600 animate-ping"></span>
                <span className="font-bold text-slate-900 text-base">
                  Recording Gesture: {selectedSign.label} (Rep #{acceptedCount + 1})
                </span>
              </div>

              {/* 1.5s Progress Bar */}
              <div className="w-full max-w-md bg-slate-100 rounded-full h-4 overflow-hidden border border-slate-200">
                <div 
                  className="bg-rose-500 h-full transition-all duration-75 rounded-full"
                  style={{ width: `${recordProgress}%` }}
                />
              </div>

              <div className="text-xs text-slate-500 font-mono">
                Capturing movement (~1.5s) • Keep motion natural & active...
              </div>

              <div className="pt-2">
                <Button variant="ghost" size="sm" onClick={pauseBatch}>
                  Pause
                </Button>
              </div>
            </div>
          )}

          {/* STEP 5: PER-REPETITION FEEDBACK & AUTO-RETRY / AUTO-ADVANCE */}
          {step === 'rep_feedback' && (
            <div className="space-y-6 max-w-lg mx-auto py-4 text-center">
              {lastRepResult === 'accepted' ? (
                <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-3">
                  <div className="w-12 h-12 bg-emerald-600 text-white rounded-full flex items-center justify-center mx-auto shadow-md">
                    <Check className="w-6 h-6 stroke-[3]" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-emerald-900">
                      Repetition Accepted! ({acceptedCount}/{targetReps})
                    </h4>
                    <p className="text-xs text-emerald-700 mt-1">
                      Validated: {lastRepReport?.frameCount} frames • {lastRepReport?.averageFps} FPS • {lastRepReport?.elapsedMs.toFixed(0)}ms
                    </p>
                  </div>
                  <div className="pt-2 flex items-center justify-center gap-3">
                    <span className="text-xs font-semibold text-emerald-800">
                      Next rep starting in {autoAdvanceTimer}s...
                    </span>
                    <Button 
                      variant="primary" 
                      size="sm" 
                      onClick={triggerCountdown}
                      icon={<Play className="w-3.5 h-3.5 fill-current" />}
                    >
                      Next Rep Now
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="p-6 bg-amber-50 border border-amber-200 rounded-2xl space-y-3">
                  <div className="w-12 h-12 bg-amber-500 text-white rounded-full flex items-center justify-center mx-auto shadow-md">
                    <AlertTriangle className="w-6 h-6 stroke-[2.5]" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-amber-900">
                      Repetition Rejected (Quality Gate)
                    </h4>
                    <p className="text-xs text-amber-800 mt-1">
                      Accepted: {acceptedCount}/{targetReps} • Still on rep #{acceptedCount + 1}
                    </p>
                  </div>

                  {lastRepReport?.reasons && lastRepReport.reasons.length > 0 && (
                    <div className="bg-white/80 p-3 rounded-xl border border-amber-200 text-left text-xs text-amber-900 space-y-1">
                      <span className="font-bold block text-amber-800">Rejection Reason:</span>
                      <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                        {lastRepReport.reasons.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-2 flex items-center justify-center gap-3">
                    <span className="text-xs font-semibold text-amber-800">
                      Auto-retrying in {autoAdvanceTimer}s...
                    </span>
                    <Button 
                      variant="primary" 
                      size="sm" 
                      onClick={triggerCountdown}
                      icon={<RotateCcw className="w-3.5 h-3.5" />}
                    >
                      Retry Now
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-center gap-3 pt-2">
                <Button variant="ghost" size="sm" onClick={pauseBatch}>
                  Pause Batch
                </Button>
                {acceptedCount > 0 && (
                  <Button variant="outline" size="sm" onClick={() => setStep('session_summary')}>
                    Finish & Export ({acceptedCount} Reps)
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* STEP 6: PAUSED STATE */}
          {step === 'paused' && (
            <div className="py-8 text-center space-y-4 max-w-md mx-auto">
              <div className="w-12 h-12 bg-slate-200 text-slate-700 rounded-full flex items-center justify-center mx-auto">
                <Pause className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-slate-900">Batch Recording Paused</h4>
              <p className="text-xs text-slate-500">
                Current progress: <strong>{acceptedCount} / {targetReps} accepted</strong> for {selectedSign.label}.
                Adjust your lighting or position, then resume.
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <Button variant="primary" onClick={resumeBatch} icon={<Play className="w-4 h-4 fill-current" />}>
                  Resume Batch
                </Button>
                {acceptedCount > 0 && (
                  <Button variant="outline" onClick={() => setStep('session_summary')}>
                    Finish & Review ({acceptedCount})
                  </Button>
                )}
                <Button variant="ghost" onClick={() => setStep('batch_setup')}>
                  Exit Batch
                </Button>
              </div>
            </div>
          )}

          {/* STEP 7: SESSION SUMMARY & EXPORT */}
          {step === 'session_summary' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div>
                  <h4 className="font-bold text-slate-900 text-base">Session Completed: {selectedSign.label}</h4>
                  <p className="text-xs text-slate-500">
                    Signer: <strong>{signerId}</strong> • Total Accepted: <strong>{acceptedCount}</strong> • Retried: <strong>{rejectedAttempts}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={clearSession}
                    icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                  >
                    Reset
                  </Button>
                  <Button 
                    variant="primary" 
                    size="sm" 
                    onClick={exportDatasetJSON}
                    icon={<Download className="w-3.5 h-3.5" />}
                    disabled={acceptedCount === 0}
                  >
                    Export JSON ({generateExportFilename(signerId, selectedSign.id)})
                  </Button>
                </div>
              </div>

              {acceptedCount === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-slate-200">
                  No valid sequences recorded yet in this session.
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Inspection Canvas Scrubber */}
                  {currentRawFrames.length > 0 && (
                    <div className="bg-slate-900 rounded-2xl p-4 flex flex-col items-center justify-center border border-slate-800 relative">
                      <canvas
                        ref={reviewCanvasRef}
                        width={640}
                        height={480}
                        className="w-full max-w-xs aspect-video bg-slate-950 rounded-xl transform -scale-x-100 object-cover"
                      />
                      <div className="w-full max-w-xs mt-3 space-y-1">
                        <div className="flex justify-between text-[11px] text-slate-400">
                          <span>Frame {scrubberIndex + 1} of {currentRawFrames.length}</span>
                          <span>Pose inspection</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={Math.max(0, currentRawFrames.length - 1)}
                          value={scrubberIndex}
                          onChange={(e) => setScrubberIndex(parseInt(e.target.value, 10))}
                          className="w-full accent-indigo-500 cursor-pointer"
                        />
                      </div>
                    </div>
                  )}

                  {/* List of captured repetitions */}
                  <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto border border-slate-200 rounded-2xl">
                    {sessionSequences.map((seq, idx) => (
                      <div 
                        key={idx} 
                        onClick={() => {
                          setCurrentRawFrames(seq.rawFrames);
                          setScrubberIndex(0);
                        }}
                        className="p-3 text-xs flex items-center justify-between bg-white hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-[11px] text-slate-400">#{idx + 1}</span>
                          <div>
                            <span className="font-bold text-slate-800">{seq.signLabel}</span>
                            <span className="text-[11px] text-slate-400 ml-2 font-mono">{seq.sequenceId}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-[11px] font-mono text-slate-500">
                            {seq.metadata.rawFrameCount} frames ({seq.metadata.averageFps} FPS)
                          </span>
                          <StatusBadge status="active" label="Valid (137D)" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <Button variant="secondary" onClick={() => setStep('batch_setup')}>
                  Back to Setup / Record Another Sign
                </Button>
                {acceptedCount < targetReps && (
                  <Button variant="primary" onClick={triggerCountdown} icon={<Play className="w-4 h-4 fill-current" />}>
                    Continue Recording ({acceptedCount}/{targetReps})
                  </Button>
                )}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};