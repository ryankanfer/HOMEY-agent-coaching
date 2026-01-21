// Vision Worker - Runs MediaPipe Pose Landmarker off main thread
// This prevents UI jank and enables stable 30 FPS inference

import {
  PoseLandmarker,
  FilesetResolver,
  type PoseLandmarkerResult,
} from '@mediapipe/tasks-vision';
import { PoseEMAFilter, MetricsEMAFilter, SlidingWindowVariance } from '../utils/ema';
import { calculateAllMetrics, calculateSpineAngle } from '../utils/metrics';
import type {
  WorkerInMessage,
  WorkerOutMessage,
  CalibrationBaseline,
  CoachingEvent,
  PoseMetrics,
} from '../types/pose';
import { NUM_LANDMARKS } from '../constants/poseLandmarks';

// Worker state
let poseLandmarker: PoseLandmarker | null = null;
let poseFilter: PoseEMAFilter | null = null;
let metricsFilter: MetricsEMAFilter | null = null;
let spineVariance: SlidingWindowVariance | null = null;
let motionVariance: SlidingWindowVariance | null = null;
let calibration: CalibrationBaseline | null = null;

// FPS tracking
let frameCount = 0;
let fps = 0;
let fpsUpdateTime = 0;

// Event tracking state
let currentEvents: Map<string, CoachingEvent> = new Map();
let eventHistory: CoachingEvent[] = [];

// Thresholds for event detection
const SLOUCH_THRESHOLD = 15; // degrees
const SLOUCH_DURATION = 2000; // ms
const FIDGET_THRESHOLD = 0.02; // variance threshold
const DEAD_HANDS_DURATION = 3000; // ms

// Initialize MediaPipe
async function initializePoseLandmarker(delegate: 'GPU' | 'CPU') {
  try {
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
    );

    poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task',
        delegate: delegate,
      },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
      outputSegmentationMasks: false,
    });

    // Initialize filters
    poseFilter = new PoseEMAFilter(NUM_LANDMARKS, 0.3);
    metricsFilter = new MetricsEMAFilter(0.2);
    spineVariance = new SlidingWindowVariance(60); // 2 seconds at 30fps
    motionVariance = new SlidingWindowVariance(60);

    const msg: WorkerOutMessage = { type: 'ready' };
    self.postMessage(msg);
  } catch (error) {
    const msg: WorkerOutMessage = {
      type: 'error',
      error: `Failed to initialize PoseLandmarker: ${error}`,
    };
    self.postMessage(msg);

    // Try CPU fallback if GPU fails
    if (delegate === 'GPU') {
      console.warn('GPU init failed, falling back to CPU');
      await initializePoseLandmarker('CPU');
    }
  }
}

// Convert PoseLandmarker result to Float32Array
function landmarksToFloat32Array(result: PoseLandmarkerResult): Float32Array | null {
  if (!result.landmarks || result.landmarks.length === 0) {
    return null;
  }

  const landmarks = result.landmarks[0];
  const arr = new Float32Array(NUM_LANDMARKS * 4);

  for (let i = 0; i < NUM_LANDMARKS && i < landmarks.length; i++) {
    const lm = landmarks[i];
    arr[i * 4] = lm.x;
    arr[i * 4 + 1] = lm.y;
    arr[i * 4 + 2] = lm.z;
    arr[i * 4 + 3] = lm.visibility ?? 1;
  }

  return arr;
}

// Detect coaching events from metrics
function detectEvents(
  metrics: PoseMetrics,
  timestamp: number
): CoachingEvent[] {
  const newEvents: CoachingEvent[] = [];

  // Slouch detection
  const isSlouchingNow = metrics.spineAngle > SLOUCH_THRESHOLD;
  const slouchEvent = currentEvents.get('slouch');

  if (isSlouchingNow && !slouchEvent) {
    // Start slouch tracking
    currentEvents.set('slouch', {
      type: 'SLOUCH_START',
      startTime: timestamp,
      severity: 'low',
      coachingPrompt: 'Straighten your posture',
    });
  } else if (isSlouchingNow && slouchEvent) {
    // Update slouch severity
    const duration = timestamp - slouchEvent.startTime;
    if (duration > SLOUCH_DURATION && slouchEvent.severity === 'low') {
      slouchEvent.severity = 'medium';
      slouchEvent.coachingPrompt = 'Your posture has been slouched for a while';
      newEvents.push({ ...slouchEvent });
    }
  } else if (!isSlouchingNow && slouchEvent) {
    // End slouch
    slouchEvent.type = 'SLOUCH_END';
    slouchEvent.endTime = timestamp;
    eventHistory.push({ ...slouchEvent });
    currentEvents.delete('slouch');

    // Check for recovery moment
    if (metrics.spineVerticality > 80) {
      newEvents.push({
        type: 'RECOVERY_MOMENT',
        startTime: timestamp,
        severity: 'low',
        coachingPrompt: 'Great posture recovery!',
      });
    }
  }

  // Fidget spike detection
  if (metrics.fidgetEnergy > FIDGET_THRESHOLD * 100) {
    const lastFidget = eventHistory.filter((e) => e.type === 'FIDGET_SPIKE').pop();
    if (!lastFidget || timestamp - lastFidget.startTime > 2000) {
      newEvents.push({
        type: 'FIDGET_SPIKE',
        startTime: timestamp,
        severity: metrics.fidgetEnergy > FIDGET_THRESHOLD * 200 ? 'high' : 'medium',
        coachingPrompt: 'Try to stay still and composed',
      });
      eventHistory.push(newEvents[newEvents.length - 1]);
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
}

// Process a video frame
function processFrame(imageBitmap: ImageBitmap, timestamp: number) {
  if (!poseLandmarker || !poseFilter || !metricsFilter || !spineVariance || !motionVariance) {
    return;
  }

  // Run inference
  const result = poseLandmarker.detectForVideo(imageBitmap, timestamp);

  // Convert to array
  const rawLandmarks = landmarksToFloat32Array(result);

  if (!rawLandmarks) {
    // No pose detected
    return;
  }

  // Apply EMA smoothing
  const smoothedLandmarks = poseFilter.update(rawLandmarks);

  // Calculate spine angle for variance tracking
  const spineAngle = calculateSpineAngle(smoothedLandmarks);
  spineVariance.add(spineAngle);

  // Calculate motion energy (sum of position changes)
  // This is simplified - could track per-landmark motion
  let motionSum = 0;
  for (let i = 0; i < NUM_LANDMARKS; i++) {
    const x = smoothedLandmarks[i * 4];
    const y = smoothedLandmarks[i * 4 + 1];
    motionSum += x + y;
  }
  motionVariance.add(motionSum);

  // Calculate stability score from variance (lower variance = higher stability)
  const swayVar = spineVariance.getVariance();
  const stabilityScore = Math.max(0, 100 - swayVar * 50);

  // Calculate fidget energy from motion variance
  const fidgetEnergy = Math.min(100, motionVariance.getRMS() * 1000);

  // Calculate all metrics
  const metrics = calculateAllMetrics(
    smoothedLandmarks,
    calibration ?? undefined,
    metricsFilter.update('stability', stabilityScore),
    metricsFilter.update('fidget', fidgetEnergy)
  );

  // Smooth the main metrics
  metrics.spineVerticality = metricsFilter.update('spine', metrics.spineVerticality);
  metrics.openness = metricsFilter.update('openness', metrics.openness);
  metrics.engagement = metricsFilter.update('engagement', metrics.engagement);
  metrics.overallScore = metricsFilter.update('overall', metrics.overallScore);

  // Detect events
  const events = detectEvents(metrics, timestamp);

  // Calculate FPS
  frameCount++;
  const now = performance.now();
  if (now - fpsUpdateTime > 1000) {
    fps = Math.round((frameCount * 1000) / (now - fpsUpdateTime));
    frameCount = 0;
    fpsUpdateTime = now;
  }

  // Send results back to main thread
  const msg: WorkerOutMessage = {
    type: 'result',
    landmarks: smoothedLandmarks,
    metrics,
    events,
    fps,
    timestamp,
  };

  self.postMessage(msg, { transfer: [] }); // Landmarks are copied, not transferred
}

// Handle messages from main thread
self.onmessage = async (event: MessageEvent<WorkerInMessage>) => {
  const message = event.data;

  switch (message.type) {
    case 'init':
      await initializePoseLandmarker(message.delegate);
      break;

    case 'frame':
      processFrame(message.imageBitmap, message.timestamp);
      // Close the ImageBitmap after use
      message.imageBitmap.close();
      break;

    case 'calibrate':
      calibration = message.baseline;
      // Reset filters with new baseline
      poseFilter?.reset();
      metricsFilter?.reset();
      spineVariance?.reset();
      motionVariance?.reset();
      currentEvents.clear();
      eventHistory = [];
      break;
  }
};

// Export for TypeScript
export {};
