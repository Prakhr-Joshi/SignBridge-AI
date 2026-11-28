import {
  FilesetResolver,
  HandLandmarker,
  DrawingUtils,
  HandLandmarkerResult as MpHandLandmarkerResult
} from '@mediapipe/tasks-vision';
import { HandLandmarkResult, VisionModelStatus } from './types';

/**
 * Pinned asset locations for reproducible, zero-cost client-side execution.
 * - WASM: Hosted on jsDelivr, pinned exactly to package version 0.10.21
 * - Model: Hosted on Google Cloud Storage, pinned to version 1 float16 model
 */
export const MEDIAPIPE_WASM_PATH = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm';
export const HAND_LANDMARKER_MODEL_PATH = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export class HandLandmarkerService {
  private static instance: HandLandmarkerService | null = null;
  private landmarker: HandLandmarker | null = null;
  private status: VisionModelStatus = 'idle';
  private errorMessage: string | null = null;
  private initPromise: Promise<boolean> | null = null;

  private constructor() {
    // Singleton
  }

  public static getInstance(): HandLandmarkerService {
    if (!HandLandmarkerService.instance) {
      HandLandmarkerService.instance = new HandLandmarkerService();
    }
    return HandLandmarkerService.instance;
  }

  public getStatus(): VisionModelStatus {
    return this.status;
  }

  public getErrorMessage(): string | null {
    return this.errorMessage;
  }

  public isReady(): boolean {
    return this.status === 'ready' && this.landmarker !== null;
  }

  /**
   * Initializes the MediaPipe FilesetResolver and HandLandmarker.
   * Safe against concurrent calls: reuses in-flight promise.
   */
  public async initialize(): Promise<boolean> {
    if (this.isReady()) {
      return true;
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.status = 'loading';
    this.errorMessage = null;

    this.initPromise = (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_PATH);

        // Attempt GPU acceleration first, fallback to CPU if GPU delegate fails
        try {
          this.landmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: HAND_LANDMARKER_MODEL_PATH,
              delegate: 'GPU'
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.5,
            minHandPresenceConfidence: 0.5,
            minTrackingConfidence: 0.5
          });
        } catch (gpuError) {
          console.warn('MediaPipe GPU delegate initialization failed, falling back to CPU:', gpuError);
          this.landmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: HAND_LANDMARKER_MODEL_PATH,
              delegate: 'CPU'
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.5,
            minHandPresenceConfidence: 0.5,
            minTrackingConfidence: 0.5
          });
        }

        this.status = 'ready';
        this.errorMessage = null;
        return true;
      } catch (err: unknown) {
        const error = err as Error;
        console.error('Failed to initialize MediaPipe HandLandmarker:', error);
        this.status = 'error';
        this.errorMessage = error?.message || 'Failed to download or initialize hand detection models.';
        this.landmarker = null;
        return false;
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  /**
   * Synchronously detects hand landmarks in a given video frame.
   * NOTE: detectForVideo is blocking on the calling thread during execution.
   */
  public detectVideoFrame(
    video: HTMLVideoElement,
    timestamp: number
  ): { raw: MpHandLandmarkerResult; normalized: HandLandmarkResult } | null {
    if (!this.landmarker || this.status !== 'ready') {
      return null;
    }

    try {
      const rawResult = this.landmarker.detectForVideo(video, timestamp);

      // Convert MediaPipe specific structures to our decoupled domain interface
      const handedness: ('Left' | 'Right')[] = rawResult.handedness.map((cats) => {
        const firstCat = cats[0];
        return firstCat && firstCat.categoryName === 'Left' ? 'Left' : 'Right';
      });

      const totalConfidence = rawResult.handedness.reduce((sum, cats) => {
        return sum + (cats[0]?.score ?? 0);
      }, 0);

      const confidence = rawResult.handedness.length > 0
        ? totalConfidence / rawResult.handedness.length
        : 0;

      const normalized: HandLandmarkResult = {
        landmarks: rawResult.landmarks.map((handPoints) =>
          handPoints.map((pt) => ({
            x: pt.x,
            y: pt.y,
            z: pt.z,
            visibility: pt.visibility
          }))
        ),
        handedness,
        confidence,
        timestamp
      };

      return {
        raw: rawResult,
        normalized
      };
    } catch (err) {
      console.warn('Frame detection error:', err);
      return null;
    }
  }

  /**
   * Renders the hand skeleton connectors and landmarks onto a canvas
   * using MediaPipe's official HAND_CONNECTIONS and DrawingUtils.
   */
  public renderLandmarks(
    canvas: HTMLCanvasElement,
    result: MpHandLandmarkerResult
  ): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!result.landmarks || result.landmarks.length === 0) {
      return;
    }

    const drawingUtils = new DrawingUtils(ctx);

    for (let i = 0; i < result.landmarks.length; i++) {
      const landmarks = result.landmarks[i];
      const handedness = result.handedness[i]?.[0]?.categoryName ?? 'Hand';

      // Distinguish hands visually: Left hand (Indigo), Right hand (Teal/Emerald)
      const isLeft = handedness === 'Left';
      const connectorColor = isLeft ? '#6366f1' : '#06b6d4';
      const landmarkColor = isLeft ? '#f43f5e' : '#10b981';

      // Official MediaPipe hand connections (21 joints connected anatomically)
      drawingUtils.drawConnectors(landmarks, HandLandmarker.HAND_CONNECTIONS, {
        color: connectorColor,
        lineWidth: 3
      });

      // Individual landmark vertices
      drawingUtils.drawLandmarks(landmarks, {
        color: landmarkColor,
        lineWidth: 1,
        radius: 4
      });
    }
  }

  /**
   * Releases WebAssembly memory and closes the landmarker pipeline.
   */
  public dispose(): void {
    if (this.landmarker) {
      try {
        this.landmarker.close();
      } catch (e) {
        console.warn('Error while closing HandLandmarker:', e);
      }
      this.landmarker = null;
    }
    this.status = 'idle';
    this.errorMessage = null;
    this.initPromise = null;
  }
}

export const handLandmarkerService = HandLandmarkerService.getInstance();
