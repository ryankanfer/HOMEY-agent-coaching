// Core pose types for the coaching module

export interface Landmark {
  x: number; // 0-1 normalized
  y: number; // 0-1 normalized
  z: number; // depth relative to hips
  visibility: number; // 0-1 confidence
}

export interface PoseResult {
  landmarks: Landmark[];
  worldLandmarks: Landmark[]; // Real-world 3D coordinates in meters
  timestamp: number;
}

// Metrics calculated from pose data
export interface PoseMetrics {
  // Core primitives (0-100 scale)
  spineVerticality: number; // How vertical the spine is
  openness: number; // Arm spread and chest openness
  stability: number; // Low sway variance
  engagement: number; // Head facing camera
  fidgetEnergy: number; // High frequency motion (lower is better)
  deadHands: boolean; // Hands below hips / inactive

  // Composite score
  overallScore: number;

  // Raw values for debugging
  spineAngle: number; // Degrees from vertical
  shoulderWidth: number; // Normalized
  swayVariance: number;
}

// Calibration baseline data
export interface CalibrationBaseline {
  shoulderWidth: number;
  baselineSpineAngle: number;
  baselineSway: number;
  baselineHandRestY: number;
  timestamp: number;
}

// Events detected during session
export type EventType =
  | 'SLOUCH_START'
  | 'SLOUCH_END'
  | 'CROSSED_ARMS_START'
  | 'CROSSED_ARMS_END'
  | 'FIDGET_SPIKE'
  | 'LOOK_AWAY_LONG'
  | 'DEAD_HANDS_START'
  | 'DEAD_HANDS_END'
  | 'RECOVERY_MOMENT';

export interface CoachingEvent {
  type: EventType;
  startTime: number;
  endTime?: number;
  severity: 'low' | 'medium' | 'high';
  coachingPrompt: string;
  scenarioTag?: string;
}

// Worker message types
export interface WorkerInitMessage {
  type: 'init';
  modelPath: string;
  delegate: 'GPU' | 'CPU';
}

export interface WorkerFrameMessage {
  type: 'frame';
  imageBitmap: ImageBitmap;
  timestamp: number;
}

export interface WorkerCalibrateMessage {
  type: 'calibrate';
  baseline: CalibrationBaseline;
}

export type WorkerInMessage =
  | WorkerInitMessage
  | WorkerFrameMessage
  | WorkerCalibrateMessage;

export interface WorkerResultMessage {
  type: 'result';
  landmarks: Float32Array; // Flattened [x, y, z, visibility] * 33
  metrics: PoseMetrics;
  events: CoachingEvent[];
  fps: number;
  timestamp: number;
}

export interface WorkerReadyMessage {
  type: 'ready';
}

export interface WorkerErrorMessage {
  type: 'error';
  error: string;
}

export type WorkerOutMessage =
  | WorkerResultMessage
  | WorkerReadyMessage
  | WorkerErrorMessage;

// Session state
export type SessionPhase = 'idle' | 'calibrating' | 'practicing' | 'reviewing';

export interface SessionState {
  phase: SessionPhase;
  calibration: CalibrationBaseline | null;
  events: CoachingEvent[];
  metricsHistory: PoseMetrics[];
  startTime: number | null;
  duration: number;
}

// Scenario configuration
export interface ScenarioWeights {
  spineVerticality: number;
  openness: number;
  stability: number;
  engagement: number;
  fidget: number;
}

export interface ScenarioPrompts {
  slouch: string;
  closed: string;
  fidget: string;
  deadHands: string;
  disengaged: string;
}

export interface Scenario {
  id: string;
  name: string;
  description: string;
  duration: number; // seconds, 0 = unlimited
  metricWeights: ScenarioWeights;
  tips: string[];
  coachingPrompts: ScenarioPrompts;
}
