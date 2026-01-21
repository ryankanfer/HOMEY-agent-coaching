// Zustand store for coaching session state
import { create } from 'zustand';
import type {
  SessionPhase,
  CalibrationBaseline,
  PoseMetrics,
  CoachingEvent,
  Scenario,
} from '../types/pose';
import type { PostureMode } from '../components/CalibrationSequence';
// Scenarios are imported where needed

interface CoachingState {
  // Session state
  phase: SessionPhase;
  isWorkerReady: boolean;
  error: string | null;

  // Calibration
  calibration: CalibrationBaseline | null;
  calibrationProgress: number; // 0-100
  postureMode: PostureMode | null;

  // Scenario
  selectedScenario: Scenario | null;

  // Live metrics
  currentMetrics: PoseMetrics | null;
  currentLandmarks: Float32Array | null;
  fps: number;

  // Session history
  events: CoachingEvent[];
  metricsHistory: PoseMetrics[];
  sessionStartTime: number | null;
  sessionDuration: number;

  // Actions
  setPhase: (phase: SessionPhase) => void;
  setWorkerReady: (ready: boolean) => void;
  setError: (error: string | null) => void;
  setCalibration: (calibration: CalibrationBaseline | null, mode?: PostureMode) => void;
  setCalibrationProgress: (progress: number) => void;
  setScenario: (scenario: Scenario) => void;
  updateMetrics: (metrics: PoseMetrics, landmarks: Float32Array, fps: number) => void;
  addEvent: (event: CoachingEvent) => void;
  addEvents: (events: CoachingEvent[]) => void;
  startSession: () => void;
  endSession: () => void;
  reset: () => void;
}

// Initial metrics template (used for reference)
// const initialMetrics: PoseMetrics = {
//   spineVerticality: 0, openness: 0, stability: 0, engagement: 0,
//   fidgetEnergy: 0, deadHands: false, overallScore: 0,
//   spineAngle: 0, shoulderWidth: 0, swayVariance: 0,
// };

export const useCoachingStore = create<CoachingState>((set, get) => ({
  // Initial state
  phase: 'idle',
  isWorkerReady: false,
  error: null,
  calibration: null,
  calibrationProgress: 0,
  postureMode: null,
  selectedScenario: null,
  currentMetrics: null,
  currentLandmarks: null,
  fps: 0,
  events: [],
  metricsHistory: [],
  sessionStartTime: null,
  sessionDuration: 0,

  // Actions
  setPhase: (phase) => set({ phase }),

  setWorkerReady: (ready) => set({ isWorkerReady: ready }),

  setError: (error) => set({ error }),

  setCalibration: (calibration, mode) => set({ calibration, postureMode: mode ?? null }),

  setCalibrationProgress: (progress) => set({ calibrationProgress: progress }),

  setScenario: (scenario) => set({ selectedScenario: scenario }),

  updateMetrics: (metrics, landmarks, fps) => {
    const state = get();
    const newHistory = [...state.metricsHistory, metrics];

    // Keep last 5 minutes of metrics (30fps * 60s * 5min = 9000)
    if (newHistory.length > 9000) {
      newHistory.shift();
    }

    // Update session duration
    let sessionDuration = state.sessionDuration;
    if (state.sessionStartTime) {
      sessionDuration = (Date.now() - state.sessionStartTime) / 1000;
    }

    set({
      currentMetrics: metrics,
      currentLandmarks: landmarks,
      fps,
      metricsHistory: newHistory,
      sessionDuration,
    });
  },

  addEvent: (event) =>
    set((state) => ({
      events: [...state.events, event],
    })),

  addEvents: (events) =>
    set((state) => ({
      events: [...state.events, ...events],
    })),

  startSession: () =>
    set({
      phase: 'practicing',
      sessionStartTime: Date.now(),
      sessionDuration: 0,
      events: [],
      metricsHistory: [],
    }),

  endSession: () =>
    set((state) => ({
      phase: 'reviewing',
      sessionDuration: state.sessionStartTime
        ? (Date.now() - state.sessionStartTime) / 1000
        : 0,
    })),

  reset: () =>
    set({
      phase: 'idle',
      calibration: null,
      calibrationProgress: 0,
      postureMode: null,
      selectedScenario: null,
      currentMetrics: null,
      currentLandmarks: null,
      fps: 0,
      events: [],
      metricsHistory: [],
      sessionStartTime: null,
      sessionDuration: 0,
      error: null,
    }),
}));

// Selectors for common derived state
export const selectIsCalibrated = (state: CoachingState) =>
  state.calibration !== null;

export const selectAverageScore = (state: CoachingState) => {
  if (state.metricsHistory.length === 0) return 0;
  const sum = state.metricsHistory.reduce((acc, m) => acc + m.overallScore, 0);
  return Math.round(sum / state.metricsHistory.length);
};

export const selectRecentEvents = (state: CoachingState) =>
  state.events.slice(-10);
