// Pose detection hook - runs MediaPipe on main thread with RAF throttling
// This is more reliable than workers since MediaPipe's WASM uses importScripts()

import { useEffect, useRef, useCallback, useState } from 'react';
import {
  PoseLandmarker,
  FilesetResolver,
} from '@mediapipe/tasks-vision';
import { PoseEMAFilter, MetricsEMAFilter, SlidingWindowVariance } from '../utils/ema';
import { calculateAllMetrics, calculateSpineAngle } from '../utils/metrics';
import { NUM_LANDMARKS } from '../constants/poseLandmarks';
import type {
  PoseMetrics,
  CoachingEvent,
  CalibrationBaseline,
  ScenarioWeights,
} from '../types/pose';

interface UsePoseDetectionOptions {
  targetFps?: number;
  onMetrics?: (metrics: PoseMetrics, landmarks: Float32Array, fps: number) => void;
  onEvents?: (events: CoachingEvent[]) => void;
  onReady?: () => void;
  onError?: (error: string) => void;
}

interface UsePoseDetectionReturn {
  isReady: boolean;
  isProcessing: boolean;
  error: string | null;
  startProcessing: (video: HTMLVideoElement) => void;
  stopProcessing: () => void;
  setCalibration: (baseline: CalibrationBaseline) => void;
  setScenarioWeights: (weights: ScenarioWeights | undefined) => void;
}

// Event detection thresholds
const SLOUCH_THRESHOLD = 15;
const SLOUCH_DURATION = 2000;
const FIDGET_THRESHOLD = 0.02;
const DEAD_HANDS_DURATION = 3000;

export function usePoseDetection(
  options: UsePoseDetectionOptions = {}
): UsePoseDetectionReturn {
  const { targetFps = 30, onMetrics, onEvents, onReady, onError } = options;

  const [isReady, setIsReady] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Refs for mutable state
  const poseLandmarkerRef = useRef<PoseLandmarker | null>(null);
  const poseFilterRef = useRef<PoseEMAFilter | null>(null);
  const metricsFilterRef = useRef<MetricsEMAFilter | null>(null);
  const spineVarianceRef = useRef<SlidingWindowVariance | null>(null);
  const motionVarianceRef = useRef<SlidingWindowVariance | null>(null);
  const calibrationRef = useRef<CalibrationBaseline | null>(null);
  const scenarioWeightsRef = useRef<ScenarioWeights | undefined>(undefined);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const animationRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);
  const frameCountRef = useRef<number>(0);
  const fpsUpdateTimeRef = useRef<number>(0);
  const fpsRef = useRef<number>(0);

  // Event tracking
  const currentEventsRef = useRef<Map<string, CoachingEvent>>(new Map());
  const eventHistoryRef = useRef<CoachingEvent[]>([]);

  // Store callbacks in refs
  const callbacksRef = useRef({ onMetrics, onEvents, onReady, onError });
  callbacksRef.current = { onMetrics, onEvents, onReady, onError };

  const frameInterval = 1000 / targetFps;

  // Initialize MediaPipe
  useEffect(() => {
    let mounted = true;

    async function init() {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );

        if (!mounted) return;

        const landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
          outputSegmentationMasks: false,
        });

        if (!mounted) {
          landmarker.close();
          return;
        }

        poseLandmarkerRef.current = landmarker;
        poseFilterRef.current = new PoseEMAFilter(NUM_LANDMARKS, 0.3);
        metricsFilterRef.current = new MetricsEMAFilter(0.2);
        spineVarianceRef.current = new SlidingWindowVariance(60);
        motionVarianceRef.current = new SlidingWindowVariance(60);

        setIsReady(true);
        setError(null);
        callbacksRef.current.onReady?.();
      } catch (err) {
        if (!mounted) return;
        const message = err instanceof Error ? err.message : 'Failed to initialize pose detection';
        setError(message);
        callbacksRef.current.onError?.(message);
      }
    }

    init();

    return () => {
      mounted = false;
      if (poseLandmarkerRef.current) {
        poseLandmarkerRef.current.close();
        poseLandmarkerRef.current = null;
      }
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  // Event detection logic
  const detectEvents = useCallback(
    (metrics: PoseMetrics, timestamp: number): CoachingEvent[] => {
      const newEvents: CoachingEvent[] = [];
      const currentEvents = currentEventsRef.current;
      const eventHistory = eventHistoryRef.current;

      // Slouch detection
      const isSlouchingNow = metrics.spineAngle > SLOUCH_THRESHOLD;
      const slouchEvent = currentEvents.get('slouch');

      if (isSlouchingNow && !slouchEvent) {
        currentEvents.set('slouch', {
          type: 'SLOUCH_START',
          startTime: timestamp,
          severity: 'low',
          coachingPrompt: 'Straighten your posture',
        });
      } else if (isSlouchingNow && slouchEvent) {
        const duration = timestamp - slouchEvent.startTime;
        if (duration > SLOUCH_DURATION && slouchEvent.severity === 'low') {
          slouchEvent.severity = 'medium';
          slouchEvent.coachingPrompt = 'Your posture has been slouched for a while';
          newEvents.push({ ...slouchEvent });
        }
      } else if (!isSlouchingNow && slouchEvent) {
        slouchEvent.type = 'SLOUCH_END';
        slouchEvent.endTime = timestamp;
        eventHistory.push({ ...slouchEvent });
        currentEvents.delete('slouch');

        if (metrics.spineVerticality > 80) {
          newEvents.push({
            type: 'RECOVERY_MOMENT',
            startTime: timestamp,
            severity: 'low',
            coachingPrompt: 'Great posture recovery!',
          });
        }
      }

      // Fidget detection
      if (metrics.fidgetEnergy > FIDGET_THRESHOLD * 100) {
        const lastFidget = eventHistory.filter((e) => e.type === 'FIDGET_SPIKE').pop();
        if (!lastFidget || timestamp - lastFidget.startTime > 2000) {
          const event: CoachingEvent = {
            type: 'FIDGET_SPIKE',
            startTime: timestamp,
            severity: metrics.fidgetEnergy > FIDGET_THRESHOLD * 200 ? 'high' : 'medium',
            coachingPrompt: 'Try to stay still and composed',
          };
          newEvents.push(event);
          eventHistory.push(event);
        }
      }

      // Dead hands detection
      const deadHandsEvent = currentEvents.get('deadHands');
      if (metrics.deadHands && !deadHandsEvent) {
        currentEvents.set('deadHands', {
          type: 'DEAD_HANDS_START',
          startTime: timestamp,
          severity: 'low',
          coachingPrompt: 'Bring your hands up and use gestures',
        });
      } else if (metrics.deadHands && deadHandsEvent) {
        const duration = timestamp - deadHandsEvent.startTime;
        if (duration > DEAD_HANDS_DURATION && deadHandsEvent.severity === 'low') {
          deadHandsEvent.severity = 'medium';
          newEvents.push({ ...deadHandsEvent });
        }
      } else if (!metrics.deadHands && deadHandsEvent) {
        deadHandsEvent.type = 'DEAD_HANDS_END';
        deadHandsEvent.endTime = timestamp;
        eventHistory.push({ ...deadHandsEvent });
        currentEvents.delete('deadHands');
      }

      return newEvents;
    },
    []
  );

  // Process a single frame
  const processFrame = useCallback(
    (timestamp: number) => {
      const video = videoRef.current;
      const landmarker = poseLandmarkerRef.current;
      const poseFilter = poseFilterRef.current;
      const metricsFilter = metricsFilterRef.current;
      const spineVariance = spineVarianceRef.current;
      const motionVariance = motionVarianceRef.current;

      if (!video || !landmarker || !poseFilter || !metricsFilter || !spineVariance || !motionVariance) {
        animationRef.current = requestAnimationFrame(processFrame);
        return;
      }

      // Throttle to target FPS
      const elapsed = timestamp - lastFrameTimeRef.current;
      if (elapsed < frameInterval) {
        animationRef.current = requestAnimationFrame(processFrame);
        return;
      }
      lastFrameTimeRef.current = timestamp - (elapsed % frameInterval);

      if (video.readyState < 2) {
        animationRef.current = requestAnimationFrame(processFrame);
        return;
      }

      try {
        // Run inference
        const result = landmarker.detectForVideo(video, timestamp);

        if (result.landmarks && result.landmarks.length > 0) {
          const landmarks = result.landmarks[0];
          const rawLandmarks = new Float32Array(NUM_LANDMARKS * 4);

          for (let i = 0; i < NUM_LANDMARKS && i < landmarks.length; i++) {
            const lm = landmarks[i];
            rawLandmarks[i * 4] = lm.x;
            rawLandmarks[i * 4 + 1] = lm.y;
            rawLandmarks[i * 4 + 2] = lm.z;
            rawLandmarks[i * 4 + 3] = lm.visibility ?? 1;
          }

          // Apply smoothing
          const smoothedLandmarks = poseFilter.update(rawLandmarks);

          // Calculate variance metrics
          const spineAngle = calculateSpineAngle(smoothedLandmarks);
          spineVariance.add(spineAngle);

          let motionSum = 0;
          for (let i = 0; i < NUM_LANDMARKS; i++) {
            motionSum += smoothedLandmarks[i * 4] + smoothedLandmarks[i * 4 + 1];
          }
          motionVariance.add(motionSum);

          const swayVar = spineVariance.getVariance();
          const stabilityScore = Math.max(0, 100 - swayVar * 50);
          const fidgetEnergy = Math.min(100, motionVariance.getRMS() * 1000);

          // Calculate metrics with scenario weights
          const metrics = calculateAllMetrics(
            smoothedLandmarks,
            calibrationRef.current ?? undefined,
            metricsFilter.update('stability', stabilityScore),
            metricsFilter.update('fidget', fidgetEnergy),
            undefined, // isSitting - could be passed from calibration
            scenarioWeightsRef.current
          );

          // Smooth metrics
          metrics.spineVerticality = metricsFilter.update('spine', metrics.spineVerticality);
          metrics.openness = metricsFilter.update('openness', metrics.openness);
          metrics.engagement = metricsFilter.update('engagement', metrics.engagement);
          metrics.overallScore = metricsFilter.update('overall', metrics.overallScore);

          // Calculate FPS
          frameCountRef.current++;
          const now = performance.now();
          if (now - fpsUpdateTimeRef.current > 1000) {
            fpsRef.current = Math.round(
              (frameCountRef.current * 1000) / (now - fpsUpdateTimeRef.current)
            );
            frameCountRef.current = 0;
            fpsUpdateTimeRef.current = now;
          }

          // Detect events
          const events = detectEvents(metrics, timestamp);

          // Send to callbacks
          callbacksRef.current.onMetrics?.(metrics, smoothedLandmarks, fpsRef.current);
          if (events.length > 0) {
            callbacksRef.current.onEvents?.(events);
          }
        }
      } catch (err) {
        console.error('Frame processing error:', err);
      }

      animationRef.current = requestAnimationFrame(processFrame);
    },
    [frameInterval, detectEvents]
  );

  const startProcessing = useCallback(
    (video: HTMLVideoElement) => {
      if (!isReady) return;
      videoRef.current = video;
      setIsProcessing(true);
      lastFrameTimeRef.current = 0;
      frameCountRef.current = 0;
      fpsUpdateTimeRef.current = performance.now();
      animationRef.current = requestAnimationFrame(processFrame);
    },
    [isReady, processFrame]
  );

  const stopProcessing = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    videoRef.current = null;
    setIsProcessing(false);
  }, []);

  const setCalibration = useCallback((baseline: CalibrationBaseline) => {
    calibrationRef.current = baseline;
    poseFilterRef.current?.reset();
    metricsFilterRef.current?.reset();
    spineVarianceRef.current?.reset();
    motionVarianceRef.current?.reset();
    currentEventsRef.current.clear();
    eventHistoryRef.current = [];
  }, []);

  const setScenarioWeights = useCallback((weights: ScenarioWeights | undefined) => {
    scenarioWeightsRef.current = weights;
  }, []);

  return {
    isReady,
    isProcessing,
    error,
    startProcessing,
    stopProcessing,
    setCalibration,
    setScenarioWeights,
  };
}
