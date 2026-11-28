import React, { useRef, useState, useEffect, useCallback } from 'react';
import { 
  Camera, 
  CameraOff, 
  AlertTriangle, 
  ShieldCheck, 
  RefreshCw, 
  Eye, 
  Activity,
  Layers,
  Sparkles
} from 'lucide-react';
import { Button } from '../ui/Button';
import { StatusBadge } from '../common/StatusBadge';
import { CameraStatus } from '../../types';
import { HandLandmarkResult, VisionModelStatus, VisionPerformanceMetrics } from '../../services/ai/types';
import { handLandmarkerService } from '../../services/ai/hand-landmarker-service';

interface CameraFeedProps {
  onStatusChange?: (status: CameraStatus) => void;
  onLandmarksDetected?: (result: HandLandmarkResult) => void;
}

export const CameraFeed: React.FC<CameraFeedProps> = ({ 
  onStatusChange,
  onLandmarksDetected
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // Stream & Camera state
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  // Visual toggles
  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [showLandmarks, setShowLandmarks] = useState<boolean>(true);
  const [trackingEnabled, setTrackingEnabled] = useState<boolean>(true);

  // Vision Pipeline & Model state
  const [modelStatus, setModelStatus] = useState<VisionModelStatus>('idle');
  const [modelError, setModelError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<VisionPerformanceMetrics>({
    fps: 0,
    inferenceTimeMs: 0,
    detectedHandsCount: 0
  });

  // Screen-reader announcement state (throttled meaningful updates only)
  const [srAnnouncement, setSrAnnouncement] = useState<string>('Webcam inactive.');
  const lastAnnouncedHandsRef = useRef<number>(-1);

  // Animation & loop synchronization refs
  const animationFrameIdRef = useRef<number | null>(null);
  const isDetectingRef = useRef<boolean>(false);
  const lastVideoTimeRef = useRef<number>(-1);
  const isMountedRef = useRef<boolean>(true);

  // FPS and inference time measurement refs
  const framesCountRef = useRef<number>(0);
  const lastFpsUpdateRef = useRef<number>(performance.now());
  const inferenceTimesRef = useRef<number[]>([]);

  const updateStatus = useCallback((newStatus: CameraStatus) => {
    setStatus(newStatus);
    if (newStatus === 'active') {
      setSrAnnouncement('Camera and hand tracking active.');
    } else if (newStatus === 'idle') {
      setSrAnnouncement('Camera stopped.');
    } else if (newStatus === 'denied') {
      setSrAnnouncement('Camera permission denied.');
    } else if (newStatus === 'requesting') {
      setSrAnnouncement('Requesting camera permission.');
    } else if (newStatus === 'error') {
      setSrAnnouncement('Camera error encountered.');
    }
    if (onStatusChange) onStatusChange(newStatus);
  }, [onStatusChange]);

  // Initializes MediaPipe model safely
  const initModel = useCallback(async () => {
    if (handLandmarkerService.isReady()) {
      setModelStatus('ready');
      return true;
    }

    setModelStatus('loading');
    setModelError(null);

    const success = await handLandmarkerService.initialize();
    if (!isMountedRef.current) return false;

    if (success) {
      setModelStatus('ready');
      setModelError(null);
      return true;
    } else {
      setModelStatus('error');
      setModelError(handLandmarkerService.getErrorMessage() || 'Failed to load MediaPipe model');
      return false;
    }
  }, []);

  // Real-time detection loop
  const processFrame = useCallback(() => {
    if (!isMountedRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (
      video &&
      canvas &&
      video.readyState >= 2 && // HTMLMediaElement.HAVE_CURRENT_DATA
      trackingEnabled &&
      handLandmarkerService.isReady()
    ) {
      // Synchronize internal canvas resolution with video stream dimensions
      if (
        video.videoWidth > 0 &&
        video.videoHeight > 0 &&
        (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)
      ) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      // Check if video has advanced to a new frame and we are not currently busy
      if (video.currentTime !== lastVideoTimeRef.current && !isDetectingRef.current) {
        lastVideoTimeRef.current = video.currentTime;
        isDetectingRef.current = true;

        const frameStartTime = performance.now();
        const detectionResult = handLandmarkerService.detectVideoFrame(video, frameStartTime);
        const frameEndTime = performance.now();
        const inferenceDuration = frameEndTime - frameStartTime;

        // Render skeleton overlay if enabled
        if (showLandmarks && detectionResult) {
          handLandmarkerService.renderLandmarks(canvas, detectionResult.raw);
        } else {
          const ctx = canvas.getContext('2d');
          if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
        }

        // Notify parent with converted domain data (decoupled from MediaPipe)
        if (detectionResult && onLandmarksDetected) {
          onLandmarksDetected(detectionResult.normalized);
        }

        // Update performance metrics
        framesCountRef.current++;
        inferenceTimesRef.current.push(inferenceDuration);

        const handsCount = detectionResult ? detectionResult.normalized.landmarks.length : 0;
        const now = performance.now();
        if (now - lastFpsUpdateRef.current >= 1000) {
          const avgInference = inferenceTimesRef.current.length > 0
            ? inferenceTimesRef.current.reduce((a, b) => a + b, 0) / inferenceTimesRef.current.length
            : 0;

          if (isMountedRef.current) {
            setMetrics({
              fps: framesCountRef.current,
              inferenceTimeMs: Math.round(avgInference),
              detectedHandsCount: handsCount
            });

            if (handsCount !== lastAnnouncedHandsRef.current) {
              lastAnnouncedHandsRef.current = handsCount;
              if (handsCount === 0) {
                setSrAnnouncement('No hands detected in camera frame.');
              } else if (handsCount === 1) {
                setSrAnnouncement('One hand detected.');
              } else {
                setSrAnnouncement('Both hands detected.');
              }
            }
          }

          framesCountRef.current = 0;
          inferenceTimesRef.current = [];
          lastFpsUpdateRef.current = now;
        }

        isDetectingRef.current = false;
      }
    } else if (canvas && !trackingEnabled) {
      // Clear canvas if tracking is paused
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    // Schedule next frame check
    animationFrameIdRef.current = requestAnimationFrame(processFrame);
  }, [trackingEnabled, showLandmarks, onLandmarksDetected]);

  // Start webcam
  const startCamera = async () => {
    setErrorMessage(null);
    updateStatus('requesting');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      updateStatus('unsupported');
      setErrorMessage('Browser does not support camera access (MediaDevices API missing or insecure context).');
      return;
    }

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        },
        audio: false
      });

      if (!isMountedRef.current) {
        mediaStream.getTracks().forEach((t) => t.stop());
        return;
      }

      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      updateStatus('active');

      // Initialize the model in parallel
      initModel();
    } catch (err: unknown) {
      const error = err as Error;
      console.warn('Camera access issue:', error);
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        updateStatus('denied');
        setErrorMessage('Camera permission was denied. Please allow camera access in your browser settings.');
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        updateStatus('error');
        setErrorMessage('No camera device was detected on your system.');
      } else {
        updateStatus('error');
        setErrorMessage(error.message || 'Unable to access the camera.');
      }
    }
  };

  // Stop webcam and cancel loops
  const stopCamera = () => {
    if (animationFrameIdRef.current !== null) {
      cancelAnimationFrame(animationFrameIdRef.current);
      animationFrameIdRef.current = null;
    }

    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }

    isDetectingRef.current = false;
    lastVideoTimeRef.current = -1;
    framesCountRef.current = 0;
    inferenceTimesRef.current = [];

    setMetrics({ fps: 0, inferenceTimeMs: 0, detectedHandsCount: 0 });
    updateStatus('idle');
    setErrorMessage(null);
  };

  // Manage detection loop when camera becomes active
  useEffect(() => {
    if (status === 'active') {
      animationFrameIdRef.current = requestAnimationFrame(processFrame);
    }

    return () => {
      if (animationFrameIdRef.current !== null) {
        cancelAnimationFrame(animationFrameIdRef.current);
        animationFrameIdRef.current = null;
      }
    };
  }, [status, processFrame]);

  // Teardown on unmount
  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      if (animationFrameIdRef.current !== null) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [stream]);

  // Sync video source if stream changes
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="flex flex-col gap-3">
      {/* Screen reader live announcement region for meaningful camera/tracking transitions */}
      <div 
        role="status" 
        aria-live="polite" 
        aria-atomic="true" 
        className="sr-only"
      >
        {srAnnouncement}
      </div>

      {/* Video & Canvas Frame Container */}
      <div className="relative aspect-[4/3] sm:aspect-video w-full bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 shadow-inner flex items-center justify-center">
        {/* Real Video Element (Mirrored via CSS) */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-cover transform -scale-x-100 ${status === 'active' ? 'block' : 'hidden'}`}
        />

        {/* Real-time Hand Landmark Canvas Overlay (Mirrored identically to video) */}
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 w-full h-full object-cover pointer-events-none transform -scale-x-100 z-10 ${
            status === 'active' && showLandmarks ? 'block' : 'hidden'
          }`}
        />

        {/* Framing Guide Overlay (active when camera is running) */}
        {status === 'active' && showGuide && (
          <div className="absolute inset-0 pointer-events-none z-20 flex flex-col items-center justify-center p-6 border-2 border-indigo-400/20 rounded-2xl">
            <div className="w-48 h-60 border-2 border-dashed border-indigo-400/50 rounded-full flex flex-col items-center justify-center text-center p-4">
              <span className="text-[11px] font-semibold text-indigo-300/80 bg-slate-900/60 px-2 py-1 rounded backdrop-blur">
                Sign Posture Guide
              </span>
            </div>
            <div className="w-72 h-32 border-2 border-dashed border-indigo-400/30 rounded-2xl mt-2 flex items-center justify-center">
              <span className="text-[10px] text-indigo-200/60">
                Keep both hands inside this zone
              </span>
            </div>
          </div>
        )}

        {/* Idle Placeholder State */}
        {status === 'idle' && (
          <div className="flex flex-col items-center justify-center p-8 text-center max-w-sm">
            <div className="w-16 h-16 rounded-2xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center mb-4 text-slate-400">
              <Camera className="w-8 h-8" />
            </div>
            <h4 className="text-white font-semibold text-base mb-1">Webcam Inactive</h4>
            <p className="text-slate-400 text-xs mb-6">
              Start your camera to enable local MediaPipe hand landmark tracking for Indian Sign Language.
            </p>
            <Button
              variant="primary"
              size="md"
              icon={<Camera className="w-4 h-4" />}
              onClick={startCamera}
            >
              Start Camera & Vision
            </Button>
          </div>
        )}

        {/* Requesting Camera Access State */}
        {status === 'requesting' && (
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <div className="w-12 h-12 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin mb-4" />
            <h4 className="text-white font-semibold text-sm">Requesting Camera Access</h4>
            <p className="text-slate-400 text-xs mt-1">Please approve the prompt in your browser...</p>
          </div>
        )}

        {/* Error / Denied Camera State */}
        {(status === 'denied' || status === 'error' || status === 'unsupported') && (
          <div className="flex flex-col items-center justify-center p-8 text-center max-w-md">
            <div className="w-16 h-16 rounded-2xl bg-rose-950/60 border border-rose-800/60 flex items-center justify-center mb-4 text-rose-400">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h4 className="text-white font-semibold text-sm mb-1">
              {status === 'denied' ? 'Permission Denied' : 'Camera Unavailable'}
            </h4>
            <p className="text-rose-200/80 text-xs mb-5">
              {errorMessage || 'Unable to access your video device.'}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="bg-slate-800 text-white border-slate-700 hover:bg-slate-700"
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={startCamera}
            >
              Try Again
            </Button>
          </div>
        )}

        {/* Live Status Badges (top bar overlay) */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-30">
          <div className="pointer-events-auto flex items-center gap-2">
            {status === 'active' && <StatusBadge status="active" label="Camera Live (Mirror)" />}
            {status === 'idle' && <StatusBadge status="idle" label="Camera Off" />}
            {status === 'requesting' && <StatusBadge status="in-progress" label="Requesting..." />}
            {(status === 'denied' || status === 'error') && <StatusBadge status="error" label="Camera Blocked" />}

            {/* Model status pill when active */}
            {status === 'active' && (
              <>
                {modelStatus === 'loading' && (
                  <span className="bg-amber-950/80 text-amber-300 border border-amber-800/60 backdrop-blur px-2.5 py-0.5 rounded-full text-xs font-medium flex items-center gap-1.5 animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                    Loading MediaPipe...
                  </span>
                )}
                {modelStatus === 'ready' && trackingEnabled && (
                  <span className="bg-indigo-950/80 text-indigo-300 border border-indigo-800/60 backdrop-blur px-2.5 py-0.5 rounded-full text-xs font-medium flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                    {metrics.detectedHandsCount === 0
                      ? 'No Hands in Frame'
                      : metrics.detectedHandsCount === 1
                      ? '1 Hand Detected'
                      : '2 Hands Detected'}
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2 pointer-events-auto">
            <div className="bg-slate-900/80 backdrop-blur px-2.5 py-1 rounded-lg border border-slate-700/60 text-[11px] font-medium text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>100% Client-Side Privacy</span>
            </div>
          </div>
        </div>
      </div>

      {/* Control Bar Below Feed */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
        <div className="flex flex-wrap items-center gap-2">
          {status === 'active' ? (
            <Button
              variant="danger"
              size="sm"
              icon={<CameraOff className="w-4 h-4" />}
              onClick={stopCamera}
            >
              Stop Camera
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              icon={<Camera className="w-4 h-4" />}
              onClick={startCamera}
              disabled={status === 'requesting'}
            >
              Start Camera
            </Button>
          )}

          {status === 'active' && (
            <>
              {/* Landmark skeleton visibility toggle */}
              <button
                onClick={() => setShowLandmarks(!showLandmarks)}
                className={`text-xs px-3 py-2 rounded-lg flex items-center gap-1.5 font-medium transition-colors ${
                  showLandmarks
                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
                }`}
                title="Toggle drawing hand skeleton connections over video"
              >
                <Layers className="w-3.5 h-3.5 text-indigo-600" />
                <span>{showLandmarks ? 'Landmarks: Visible' : 'Landmarks: Hidden'}</span>
              </button>

              {/* Hand tracking pause/resume toggle */}
              <button
                onClick={() => setTrackingEnabled(!trackingEnabled)}
                className={`text-xs px-3 py-2 rounded-lg flex items-center gap-1.5 font-medium transition-colors ${
                  trackingEnabled
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
                title="Pause or resume synchronous inference calculations"
              >
                <Activity className="w-3.5 h-3.5" />
                <span>{trackingEnabled ? 'Tracking: Active' : 'Tracking: Paused'}</span>
              </button>

              {/* Framing guide toggle */}
              <button
                onClick={() => setShowGuide(!showGuide)}
                className="text-xs text-slate-600 hover:text-slate-900 px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center gap-1.5 font-medium transition-colors"
              >
                <Eye className="w-3.5 h-3.5 text-slate-500" />
                <span>{showGuide ? 'Hide Guide' : 'Show Guide'}</span>
              </button>
            </>
          )}
        </div>

        {/* Live Performance & Model Telemetry */}
        <div className="text-xs text-slate-500 flex items-center gap-2">
          {status === 'active' ? (
            modelStatus === 'ready' ? (
              trackingEnabled ? (
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-700 flex items-center gap-1">
                    <Activity className="w-3.5 h-3.5 text-emerald-600" />
                    Tracking:
                  </span>
                  <span className="font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px] border border-slate-200">
                    {metrics.fps} FPS
                  </span>
                  <span className="font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px] border border-slate-200">
                    {metrics.inferenceTimeMs}ms inference
                  </span>
                </div>
              ) : (
                <span className="text-slate-500 font-medium">Tracking Paused</span>
              )
            ) : modelStatus === 'loading' ? (
              <span className="text-amber-700 font-medium flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-spin"></span>
                Loading MediaPipe HandLandmarker...
              </span>
            ) : (
              <span className="text-rose-600 font-medium flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                {modelError || 'Model error'}
              </span>
            )
          ) : (
            <div className="flex items-center gap-1.5 text-slate-500">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              <span>MediaPipe Tasks Vision Ready (2 Hands)</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
