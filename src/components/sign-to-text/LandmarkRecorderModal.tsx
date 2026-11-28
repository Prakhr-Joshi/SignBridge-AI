import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  X, 
  ShieldCheck, 
  Video, 
  Play, 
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
import { buildExportableDataset, serializeDatasetToJSON } from '../../services/ai/dataset-exporter';

type RecorderStep = 'consent' | 'select' | 'countdown' | 'recording' | 'review' | 'session_summary';

interface LandmarkRecorderModalProps {
  isOpen: boolean;
  onClose: () => void;
  isCameraActive: boolean;
  latestLandmarks: HandLandmarkResult | null;
  onSessionDatasetUpdated?: (count: number) => void;
}

export const LandmarkRecorderModal: React.FC<LandmarkRecorderModalProps> = ({
  isOpen,
  onClose,
  isCameraActive,
  latestLandmarks,
  onSessionDatasetUpdated
}) => {
  // Session State
  const [step, setStep] = useState<RecorderStep>('consent');
  const [consentGiven, setConsentGiven] = useState<boolean>(false);
  const [signerId, setSignerId] = useState<string>('P01');
  const [selectedSign, setSelectedSign] = useState<ISLSignDefinition>(getActiveISLSigns()[0]);
  const [sessionSequences, setSessionSequences] = useState<RecordedSequence[]>([]);

  // Capture State
  const [countdown, setCountdown] = useState<number>(3);
  const [recordProgress, setRecordProgress] = useState<number>(0);
  const [captureError, setCaptureError] = useState<string | null>(null);

  // Review State
  const [currentRawFrames, setCurrentRawFrames] = useState<RawLandmarkFrame[]>([]);
  const [validationReport, setValidationReport] = useState<SequenceValidationReport | null>(null);
  const [scrubberIndex, setScrubberIndex] = useState<number>(0);
  const reviewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Buffer Refs
  const recordingBufferRef = useRef<RawLandmarkFrame[]>([]);
  const isCapturingRef = useRef<boolean>(false);
  const captureStartTimeRef = useRef<number>(0);

  // Accessibility Refs
  const modalRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocusedElementRef = useRef<HTMLElement | null>(null);

  // Keyboard accessibility: Escape key handling and focus trap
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

    // Convert to mock MP HandLandmarkerResult format for drawing
    const mockMpResult = {
      landmarks: frame.landmarks.map((h) => h.map((p) => ({ x: p.x, y: p.y, z: p.z ?? 0, visibility: p.visibility ?? 1.0 }))),
      worldLandmarks: [],
      handedness: frame.handedness.map((label) => [{ index: 0, score: 0.99, categoryName: label, displayName: label }]),
      handednesses: []
    };

    handLandmarkerService.renderLandmarks(canvas, mockMpResult);
  }, []);

  // Update scrubbed frame rendering when index changes
  useEffect(() => {
    if (step === 'review' && currentRawFrames.length > 0) {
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
      const targetDuration = QUALITY_THRESHOLDS.DEFAULT_TARGET_DURATION_MS;
      const progress = Math.min(100, Math.round((elapsed / targetDuration) * 100));
      setRecordProgress(progress);

      if (elapsed >= targetDuration) {
        // Complete capture
        isCapturingRef.current = false;
        finishCapture();
      }
    }
  });

  // Finish capture and evaluate quality
  const finishCapture = () => {
    const raw = [...recordingBufferRef.current];
    recordingBufferRef.current = [];
    isCapturingRef.current = false;

    if (raw.length < 5) {
      setCaptureError('Capture aborted: insufficient frames received from camera. Ensure camera is active.');
      setStep('select');
      return;
    }

    const frameBuffer = new LandmarkFrameBuffer(120);
    const report = frameBuffer.validateSequence(raw);

    // Resample onto fixed uniform 30-frame grid
    const { resampled, error } = frameBuffer.interpolateToFixedGrid(raw, 30, 1000);
    if (error) {
      setCaptureError(`Resampling error: ${error}`);
      setStep('select');
      return;
    }

    setCurrentRawFrames(resampled);
    setValidationReport(report);
    setScrubberIndex(0);
    setStep('review');
  };

  // Start recording workflow
  const triggerCountdown = () => {
    if (!isCameraActive) {
      setCaptureError('Please start the webcam in the main studio before capturing data.');
      return;
    }

    setCaptureError(null);
    setCountdown(3);
    setStep('countdown');

    let count = 3;
    const timer = setInterval(() => {
      count -= 1;
      if (count > 0) {
        setCountdown(count);
      } else {
        clearInterval(timer);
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

  // Save reviewed sequence into session
  const saveCurrentSequence = () => {
    if (currentRawFrames.length === 0 || !validationReport) return;

    const normalized137 = LandmarkNormalizer.normalizeSequence(currentRawFrames);
    const seqId = `${signerId}_${selectedSign.id.toUpperCase()}_${Date.now().toString().slice(-6)}`;

    const newSeq: RecordedSequence = {
      sequenceId: seqId,
      signerId,
      signId: selectedSign.id,
      signLabel: selectedSign.label,
      capturedAt: new Date().toISOString(),
      consentConfirmed: true,
      isAdultParticipant: true,
      qualityStatus: validationReport.isValid ? 'valid' : 'rejected',
      rejectionReasons: validationReport.reasons.length > 0 ? validationReport.reasons : undefined,
      metadata: {
        rawFrameCount: validationReport.frameCount,
        elapsedDurationMs: validationReport.elapsedMs,
        averageFps: validationReport.averageFps,
        maxFrameGapMs: validationReport.maxFrameGapMs,
        targetResampledSteps: 30
      },
      rawFrames: currentRawFrames,
      normalizedVector137: normalized137
    };

    const updated = [...sessionSequences, newSeq];
    setSessionSequences(updated);
    if (onSessionDatasetUpdated) {
      onSessionDatasetUpdated(updated.length);
    }

    // Return to select for next sign repetition
    setStep('select');
  };

  // Export JSON locally through browser
  const exportDatasetJSON = () => {
    if (sessionSequences.length === 0) return;

    const dataset = buildExportableDataset(sessionSequences);
    const jsonStr = serializeDatasetToJSON(dataset);

    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `isl_pilot_dataset_${signerId}_${Date.now().toString().slice(-6)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const clearSession = () => {
    if (window.confirm('Clear all recorded sequences in the current session?')) {
      setSessionSequences([]);
      if (onSessionDatasetUpdated) onSessionDatasetUpdated(0);
      setStep('select');
    }
  };

  if (!isOpen) return null;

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
        className="relative bg-white w-full max-w-3xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] focus:outline-none"
      >
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 id="landmark-recorder-title" className="font-bold text-slate-900 text-base">ISL Data Collection Studio</h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                  Pilot Collection
                </span>
              </div>
              <p id="landmark-recorder-desc" className="text-xs text-slate-500">
                10 Verified Indian Sign Language Signs • 30-Frame Landmark Sequences
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {sessionSequences.length > 0 && (
              <button
                onClick={() => setStep('session_summary')}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors flex items-center gap-1.5"
              >
                <span>Samples ({sessionSequences.length})</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
              aria-label="Close Data Collection Studio"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">

          {/* STEP 1: CONSENT */}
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
                  <span><strong>Zero Video Storage:</strong> Raw webcam images and videos are NEVER recorded or stored. Only numerical hand joint coordinates (X, Y, Z coordinates) are saved.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span><strong>100% Client-Side:</strong> Recorded coordinate data remains inside your browser session unless you choose to export it as a JSON file.</span>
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
                    setStep('select');
                  }}
                  icon={<ShieldCheck className="w-4 h-4" />}
                >
                  I Am 18+ & Agree to Participate
                </Button>
              </div>
            </div>
          )}

          {/* STEP 2: SELECT SIGN & SIGNER CONFIGURATION */}
          {step === 'select' && (
            <div className="space-y-6">
              {captureError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-500" />
                  <span>{captureError}</span>
                </div>
              )}

              {/* Signer Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1.5">
                    Signer Identifier (Pseudonym)
                  </label>
                  <select
                    value={signerId}
                    onChange={(e) => setSignerId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-100"
                  >
                    <option value="P01">Signer P01 (Training)</option>
                    <option value="P02">Signer P02 (Training)</option>
                    <option value="P03">Signer P03 (Training)</option>
                    <option value="P04">Signer P04 (Validation)</option>
                    <option value="P05">Signer P05 (Unseen Test)</option>
                  </select>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Assign a distinct signer ID to prevent test-set data leakage.
                  </p>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1.5">
                    Target ISL Vocabulary Sign
                  </label>
                  <select
                    value={selectedSign.id}
                    onChange={(e) => {
                      const found = getActiveISLSigns().find((s) => s.id === e.target.value);
                      if (found) setSelectedSign(found);
                    }}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-100"
                  >
                    {getActiveISLSigns().map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label} ({s.hindiLabel}) — {s.handRequirement === 'two_hands' ? '2 Hands' : '1 Hand'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Sign Instruction Card */}
              <div className="bg-indigo-50/60 rounded-2xl border border-indigo-100 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-lg font-bold text-slate-900">{selectedSign.label}</h4>
                    <span className="text-sm font-medium text-slate-500">({selectedSign.hindiLabel})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                      {selectedSign.handRequirement === 'two_hands' ? 'Two Hands' : 'One Hand'}
                    </span>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 capitalize">
                      {selectedSign.motionType} Sign
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-white rounded-xl border border-indigo-100 text-xs text-slate-700 leading-relaxed">
                  <span className="font-bold text-indigo-700 block mb-0.5">Recording Instructions:</span>
                  {selectedSign.instructionPrompt}
                </div>

                <div className="text-[11px] text-slate-500 flex items-center justify-between">
                  <span>Source: {selectedSign.officialSourceNote}</span>
                  <StatusBadge 
                    status={selectedSign.verificationStatus === 'officially_sourced' ? 'active' : 'in-progress'}
                    label={selectedSign.verificationStatus === 'officially_sourced' ? 'Officially Sourced' : 'Requires Expert Review'}
                  />
                </div>
              </div>

              {/* Camera Status Notification */}
              {!isCameraActive ? (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center justify-between">
                  <span>Webcam is inactive. Please close this modal and start the camera preview first.</span>
                  <Button variant="outline" size="sm" onClick={onClose}>
                    Close & Start Camera
                  </Button>
                </div>
              ) : (
                <div className="flex items-center justify-between pt-2">
                  <div className="text-xs text-slate-500">
                    Sequences recorded in session: <strong>{sessionSequences.length}</strong>
                  </div>
                  <Button 
                    variant="primary" 
                    size="lg"
                    onClick={triggerCountdown}
                    icon={<Play className="w-5 h-5 fill-current" />}
                  >
                    Start 3s Countdown & Capture
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: COUNTDOWN */}
          {step === 'countdown' && (
            <div className="flex flex-col items-center justify-center py-12 space-y-4 text-center">
              <span className="text-xs uppercase tracking-wider font-bold text-indigo-600">
                Get Ready to Sign: {selectedSign.label}
              </span>
              <div className="w-24 h-24 rounded-full bg-indigo-600 text-white font-extrabold text-5xl flex items-center justify-center shadow-xl animate-bounce">
                {countdown}
              </div>
              <p className="text-xs text-slate-500 max-w-xs">
                Position your hands inside the camera framing guide. Recording will start automatically.
              </p>
            </div>
          )}

          {/* STEP 4: RECORDING IN PROGRESS */}
          {step === 'recording' && (
            <div className="flex flex-col items-center justify-center py-10 space-y-5 text-center">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-rose-600 animate-ping"></span>
                <span className="font-bold text-slate-900 text-base">Recording Movement: {selectedSign.label}</span>
              </div>

              {/* Progress Bar */}
              <div className="w-full max-w-md bg-slate-100 rounded-full h-3 overflow-hidden border border-slate-200">
                <div 
                  className="bg-indigo-600 h-full transition-all duration-75 rounded-full"
                  style={{ width: `${recordProgress}%` }}
                />
              </div>

              <div className="text-xs text-slate-500 font-mono">
                Capturing 30 frames • Keep gesture active...
              </div>
            </div>
          )}

          {/* STEP 5: REVIEW CAPTURED SEQUENCE */}
          {step === 'review' && (
            <div className="space-y-6">
              {/* Validation Banner */}
              {validationReport && (
                <div className={`p-4 rounded-2xl border text-xs flex items-start gap-3 ${
                  validationReport.isValid 
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}>
                  {validationReport.isValid ? (
                    <Check className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <span className="font-bold block">
                      {validationReport.isValid ? 'Valid 30-Frame Sequence Captured' : 'Quality Warning: Sequence Flagged'}
                    </span>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                      <span>Duration: {validationReport.elapsedMs.toFixed(0)}ms</span>
                      <span>Raw Frames: {validationReport.frameCount}</span>
                      <span>Average FPS: {validationReport.averageFps}</span>
                      <span>Max Frame Gap: {validationReport.maxFrameGapMs}ms</span>
                    </div>
                    {validationReport.reasons.length > 0 && (
                      <ul className="list-disc list-inside mt-1 text-[11px] text-amber-700">
                        {validationReport.reasons.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              {/* Interactive Frame Scrubber & Canvas Preview */}
              <div className="bg-slate-900 rounded-2xl p-4 flex flex-col items-center justify-center border border-slate-800 relative">
                <canvas
                  ref={reviewCanvasRef}
                  width={640}
                  height={480}
                  className="w-full max-w-sm aspect-video bg-slate-950 rounded-xl transform -scale-x-100 object-cover"
                />
                
                <div className="w-full max-w-sm mt-4 space-y-1.5">
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>Frame {scrubberIndex + 1} of {currentRawFrames.length}</span>
                    <span>Scrub to inspect hand pose</span>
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

              {/* Review Actions */}
              <div className="flex items-center justify-between pt-2">
                <Button 
                  variant="outline" 
                  onClick={() => setStep('select')}
                  icon={<RotateCcw className="w-4 h-4" />}
                >
                  Discard & Re-record
                </Button>

                <Button 
                  variant="primary" 
                  onClick={saveCurrentSequence}
                  icon={<Check className="w-4 h-4" />}
                >
                  Save Sequence to Session
                </Button>
              </div>
            </div>
          )}

          {/* STEP 6: SESSION DATASET SUMMARY & EXPORT */}
          {step === 'session_summary' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-base">Session Dataset Summary</h4>
                  <p className="text-xs text-slate-500">
                    Total Sequences: <strong>{sessionSequences.length}</strong> • Signer ID: <strong>{signerId}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={clearSession}
                    icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                  >
                    Clear
                  </Button>
                  <Button 
                    variant="primary" 
                    size="sm" 
                    onClick={exportDatasetJSON}
                    icon={<Download className="w-3.5 h-3.5" />}
                    disabled={sessionSequences.length === 0}
                  >
                    Export JSON File
                  </Button>
                </div>
              </div>

              {sessionSequences.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-slate-200">
                  No sequences recorded yet in this session.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto border border-slate-200 rounded-2xl">
                  {sessionSequences.map((seq, idx) => (
                    <div key={idx} className="p-3 text-xs flex items-center justify-between bg-white hover:bg-slate-50">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[11px] text-slate-400">#{idx + 1}</span>
                        <div>
                          <span className="font-bold text-slate-800">{seq.signLabel}</span>
                          <span className="text-[11px] text-slate-400 ml-2">ID: {seq.sequenceId}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] font-mono text-slate-500">{seq.metadata.rawFrameCount} frames ({seq.metadata.elapsedDurationMs.toFixed(0)}ms)</span>
                        <StatusBadge 
                          status={seq.qualityStatus === 'valid' ? 'active' : 'in-progress'}
                          label={seq.qualityStatus === 'valid' ? 'Valid' : 'Flagged'}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end pt-2">
                <Button variant="secondary" onClick={() => setStep('select')}>
                  Back to Recording
                </Button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
