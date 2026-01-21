// Hook to manage the Vision Worker lifecycle
import { useEffect, useRef, useCallback, useState } from 'react';
import type {
  WorkerInMessage,
  WorkerOutMessage,
  CalibrationBaseline,
  PoseMetrics,
  CoachingEvent,
} from '../types/pose';

interface UseVisionWorkerOptions {
  onMetrics?: (metrics: PoseMetrics, landmarks: Float32Array, fps: number) => void;
  onEvents?: (events: CoachingEvent[]) => void;
  onReady?: () => void;
  onError?: (error: string) => void;
}

interface UseVisionWorkerReturn {
  isReady: boolean;
  error: string | null;
  sendFrame: (bitmap: ImageBitmap, timestamp: number) => void;
  setCalibration: (baseline: CalibrationBaseline) => void;
  terminate: () => void;
}

export function useVisionWorker(
  options: UseVisionWorkerOptions = {}
): UseVisionWorkerReturn {
  const { onMetrics, onEvents, onReady, onError } = options;

  const workerRef = useRef<Worker | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Store callbacks in refs to avoid recreating worker on callback changes
  const callbacksRef = useRef({ onMetrics, onEvents, onReady, onError });
  callbacksRef.current = { onMetrics, onEvents, onReady, onError };

  // Initialize worker
  useEffect(() => {
    // Create worker from module
    const worker = new Worker(
      new URL('../workers/vision.worker.ts', import.meta.url),
      { type: 'module' }
    );

    workerRef.current = worker;

    // Handle messages from worker
    worker.onmessage = (event: MessageEvent<WorkerOutMessage>) => {
      const message = event.data;

      switch (message.type) {
        case 'ready':
          setIsReady(true);
          setError(null);
          callbacksRef.current.onReady?.();
          break;

        case 'result':
          callbacksRef.current.onMetrics?.(
            message.metrics,
            message.landmarks,
            message.fps
          );
          if (message.events.length > 0) {
            callbacksRef.current.onEvents?.(message.events);
          }
          break;

        case 'error':
          setError(message.error);
          callbacksRef.current.onError?.(message.error);
          break;
      }
    };

    worker.onerror = (event) => {
      const errMsg = `Worker error: ${event.message}`;
      setError(errMsg);
      callbacksRef.current.onError?.(errMsg);
    };

    // Detect GPU capability and initialize
    const hasGPU = 'gpu' in navigator;
    const delegate = hasGPU ? 'GPU' : 'CPU';

    const initMessage: WorkerInMessage = {
      type: 'init',
      modelPath: '', // Not used, hardcoded in worker
      delegate,
    };

    worker.postMessage(initMessage);

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const sendFrame = useCallback((bitmap: ImageBitmap, timestamp: number) => {
    if (!workerRef.current || !isReady) return;

    const message: WorkerInMessage = {
      type: 'frame',
      imageBitmap: bitmap,
      timestamp,
    };

    // Transfer the ImageBitmap to the worker (zero-copy)
    workerRef.current.postMessage(message, [bitmap]);
  }, [isReady]);

  const setCalibration = useCallback((baseline: CalibrationBaseline) => {
    if (!workerRef.current) return;

    const message: WorkerInMessage = {
      type: 'calibrate',
      baseline,
    };

    workerRef.current.postMessage(message);
  }, []);

  const terminate = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
      setIsReady(false);
    }
  }, []);

  return {
    isReady,
    error,
    sendFrame,
    setCalibration,
    terminate,
  };
}
