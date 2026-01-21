// Camera capture hook with frame transfer to worker
import { useEffect, useRef, useCallback, useState } from 'react';

interface UseCameraOptions {
  width?: number;
  height?: number;
  facingMode?: 'user' | 'environment';
  targetFps?: number;
}

interface UseCameraReturn {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  isReady: boolean;
  error: string | null;
  startCapture: (onFrame: (bitmap: ImageBitmap, timestamp: number) => void) => void;
  stopCapture: () => void;
  getVideoDimensions: () => { width: number; height: number };
}

export function useCamera(options: UseCameraOptions = {}): UseCameraReturn {
  const {
    width = 640,
    height = 480,
    facingMode = 'user',
    targetFps = 30,
  } = options;

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);
  const onFrameRef = useRef<((bitmap: ImageBitmap, timestamp: number) => void) | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const frameInterval = 1000 / targetFps;

  // Initialize camera
  useEffect(() => {
    let mounted = true;

    async function initCamera() {
      try {
        const constraints: MediaStreamConstraints = {
          video: {
            width: { ideal: width },
            height: { ideal: height },
            facingMode,
            frameRate: { ideal: targetFps, max: 60 },
          },
          audio: false,
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);

        if (!mounted) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play();
            setIsReady(true);
          };
        }
      } catch (err) {
        if (mounted) {
          const message =
            err instanceof Error ? err.message : 'Failed to access camera';
          setError(message);
          console.error('Camera error:', err);
        }
      }
    }

    initCamera();

    return () => {
      mounted = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [width, height, facingMode, targetFps]);

  // Capture loop
  const captureLoop = useCallback((timestamp: number) => {
    if (!videoRef.current || !canvasRef.current || !onFrameRef.current) {
      animationRef.current = requestAnimationFrame(captureLoop);
      return;
    }

    // Throttle to target FPS
    const elapsed = timestamp - lastFrameTimeRef.current;
    if (elapsed < frameInterval) {
      animationRef.current = requestAnimationFrame(captureLoop);
      return;
    }
    lastFrameTimeRef.current = timestamp - (elapsed % frameInterval);

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: false });

    if (!ctx || video.readyState < 2) {
      animationRef.current = requestAnimationFrame(captureLoop);
      return;
    }

    // Set canvas size to match video
    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }

    // Draw video frame to canvas
    ctx.drawImage(video, 0, 0);

    // Create ImageBitmap for transfer to worker
    createImageBitmap(canvas)
      .then((bitmap) => {
        if (onFrameRef.current) {
          onFrameRef.current(bitmap, timestamp);
        }
      })
      .catch((err) => {
        console.error('Failed to create ImageBitmap:', err);
      });

    animationRef.current = requestAnimationFrame(captureLoop);
  }, [frameInterval]);

  const startCapture = useCallback(
    (onFrame: (bitmap: ImageBitmap, timestamp: number) => void) => {
      onFrameRef.current = onFrame;
      lastFrameTimeRef.current = 0;
      animationRef.current = requestAnimationFrame(captureLoop);
    },
    [captureLoop]
  );

  const stopCapture = useCallback(() => {
    onFrameRef.current = null;
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
  }, []);

  const getVideoDimensions = useCallback(() => {
    if (videoRef.current) {
      return {
        width: videoRef.current.videoWidth,
        height: videoRef.current.videoHeight,
      };
    }
    return { width, height };
  }, [width, height]);

  return {
    videoRef,
    canvasRef,
    isReady,
    error,
    startCapture,
    stopCapture,
    getVideoDimensions,
  };
}
