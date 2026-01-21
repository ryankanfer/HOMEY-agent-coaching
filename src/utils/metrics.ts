// Pose metrics calculation utilities
// These compute the core coaching primitives from landmark data

import { LM } from '../constants/poseLandmarks';
import type { Landmark, PoseMetrics, CalibrationBaseline, ScenarioWeights } from '../types/pose';

// Helper to get landmark from flat array
function getLandmark(landmarks: Float32Array, index: number): Landmark {
  const baseIdx = index * 4;
  return {
    x: landmarks[baseIdx],
    y: landmarks[baseIdx + 1],
    z: landmarks[baseIdx + 2],
    visibility: landmarks[baseIdx + 3],
  };
}

// Calculate midpoint between two landmarks
function midpoint(a: Landmark, b: Landmark): { x: number; y: number; z: number } {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    z: (a.z + b.z) / 2,
  };
}

// Calculate distance between two points
function distance2D(
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  return Math.sqrt(Math.pow(b.x - a.x, 2) + Math.pow(b.y - a.y, 2));
}

// Calculate angle from vertical (0 = perfectly vertical)
function angleFromVertical(
  bottom: { x: number; y: number },
  top: { x: number; y: number }
): number {
  // In screen coordinates, Y increases downward
  // A vertical spine has dx=0
  const dx = top.x - bottom.x;
  const dy = bottom.y - top.y; // Flip so positive is upward

  const angleRad = Math.atan2(dx, dy);
  return Math.abs(angleRad * (180 / Math.PI));
}

/**
 * Primitive A: Spine Verticality
 * Measures how vertical the spine is (mid-hips to mid-shoulders)
 * Returns angle in degrees from vertical
 */
export function calculateSpineAngle(landmarks: Float32Array): number {
  const leftShoulder = getLandmark(landmarks, LM.LEFT_SHOULDER);
  const rightShoulder = getLandmark(landmarks, LM.RIGHT_SHOULDER);
  const leftHip = getLandmark(landmarks, LM.LEFT_HIP);
  const rightHip = getLandmark(landmarks, LM.RIGHT_HIP);

  const midShoulders = midpoint(leftShoulder, rightShoulder);
  const midHips = midpoint(leftHip, rightHip);

  return angleFromVertical(midHips, midShoulders);
}

/**
 * Convert spine angle to 0-100 score
 * Uses baseline-relative scoring when available
 * More forgiving thresholds: 0-5° = 100, 20°+ = poor
 */
export function spineAngleToScore(angle: number, baseline?: number): number {
  // If we have a baseline, score relative to it
  // This accounts for natural posture variations and sitting vs standing
  const effectiveAngle = baseline !== undefined
    ? Math.abs(angle - baseline)
    : angle;

  // More forgiving scoring curve:
  // 0-5° deviation = 100 (excellent)
  // 5-10° = 80-100 (good)
  // 10-15° = 60-80 (fair)
  // 15-25° = 30-60 (needs work)
  // 25°+ = 0-30 (poor)

  if (effectiveAngle <= 5) {
    return 100;
  } else if (effectiveAngle <= 10) {
    return Math.round(100 - (effectiveAngle - 5) * 4); // 100 -> 80
  } else if (effectiveAngle <= 15) {
    return Math.round(80 - (effectiveAngle - 10) * 4); // 80 -> 60
  } else if (effectiveAngle <= 25) {
    return Math.round(60 - (effectiveAngle - 15) * 3); // 60 -> 30
  } else {
    return Math.max(0, Math.round(30 - (effectiveAngle - 25) * 1.5)); // 30 -> 0
  }
}

/**
 * Primitive B: Openness
 * Measures arm spread, hand height, and overall body openness
 * Rewards active gesturing and open body language
 */
export function calculateOpenness(
  landmarks: Float32Array,
  _baselineShoulderWidth?: number
): number {
  const leftShoulder = getLandmark(landmarks, LM.LEFT_SHOULDER);
  const rightShoulder = getLandmark(landmarks, LM.RIGHT_SHOULDER);
  const leftWrist = getLandmark(landmarks, LM.LEFT_WRIST);
  const rightWrist = getLandmark(landmarks, LM.RIGHT_WRIST);
  const leftElbow = getLandmark(landmarks, LM.LEFT_ELBOW);
  const rightElbow = getLandmark(landmarks, LM.RIGHT_ELBOW);
  const leftHip = getLandmark(landmarks, LM.LEFT_HIP);
  const rightHip = getLandmark(landmarks, LM.RIGHT_HIP);

  const shoulderWidth = distance2D(leftShoulder, rightShoulder);
  const wristDistance = distance2D(leftWrist, rightWrist);
  const elbowDistance = distance2D(leftElbow, rightElbow);

  // Normalize by shoulder width
  const normalizedWristSpread = wristDistance / (shoulderWidth || 0.1);
  const normalizedElbowSpread = elbowDistance / (shoulderWidth || 0.1);

  // Check if arms are crossed (wrists close together AND in front)
  const midShoulder = midpoint(leftShoulder, rightShoulder);
  const leftWristZ = leftWrist.z - midShoulder.z;
  const rightWristZ = rightWrist.z - midShoulder.z;

  // Arms crossed = both wrists in front AND close together
  const armsInFront = leftWristZ < -0.05 && rightWristZ < -0.05;
  const wristsTogether = normalizedWristSpread < 0.4;
  const armsCrossed = armsInFront && wristsTogether;

  if (armsCrossed) {
    return 20; // Low for crossed arms - closed body language
  }

  // Calculate hand height factor (hands up = more open/engaging)
  const shoulderY = (leftShoulder.y + rightShoulder.y) / 2;
  const hipY = (leftHip.y + rightHip.y) / 2;
  const torsoHeight = hipY - shoulderY;

  // How high are hands relative to torso? (0 = at hip, 1 = at shoulder, >1 = above shoulder)
  const leftHandHeight = Math.max(0, (hipY - leftWrist.y) / torsoHeight);
  const rightHandHeight = Math.max(0, (hipY - rightWrist.y) / torsoHeight);

  // Use the higher hand - one hand gesturing is enough
  const maxHandHeight = Math.max(leftHandHeight, rightHandHeight);

  // Hand height scoring:
  // Hand above shoulder (height > 1) = excellent gesturing = 90-100
  // Hand at chest level (0.5-1) = good = 70-90
  // Hand at waist (0.3-0.5) = okay = 50-70
  // Hands at sides (<0.3) = neutral = 40-50
  let handHeightScore: number;
  if (maxHandHeight > 1.2) {
    handHeightScore = Math.min(100, 90 + (maxHandHeight - 1.2) * 25);
  } else if (maxHandHeight > 0.7) {
    handHeightScore = 70 + (maxHandHeight - 0.7) * 40; // 70 -> 90
  } else if (maxHandHeight > 0.3) {
    handHeightScore = 50 + (maxHandHeight - 0.3) * 50; // 50 -> 70
  } else {
    handHeightScore = 40 + maxHandHeight * 33; // 40 -> 50
  }

  // Horizontal spread scoring (arms out = open)
  let spreadScore: number;
  if (normalizedWristSpread >= 1.5) {
    spreadScore = 100;
  } else if (normalizedWristSpread >= 1.0) {
    spreadScore = 80 + (normalizedWristSpread - 1.0) * 40;
  } else if (normalizedWristSpread >= 0.6) {
    spreadScore = 60 + (normalizedWristSpread - 0.6) * 50;
  } else {
    spreadScore = Math.max(30, normalizedWristSpread * 100);
  }

  // Elbow position bonus
  const elbowBonus = Math.min(10, Math.max(0, (normalizedElbowSpread - 0.8) * 20));

  // Combined score: weight hand height heavily since raised hands = open/engaging
  const combinedScore = handHeightScore * 0.6 + spreadScore * 0.3 + elbowBonus;

  return Math.round(Math.max(0, Math.min(100, combinedScore)));
}

/**
 * Primitive C: Stability (computed externally via variance)
 */
export function calculateInstantStability(
  _landmarks: Float32Array,
  _previousLandmarks?: Float32Array
): number {
  return 100;
}

/**
 * Primitive D: Engagement
 * Measures if head is facing the camera
 * More forgiving for natural head movements
 */
export function calculateEngagement(landmarks: Float32Array): number {
  const nose = getLandmark(landmarks, LM.NOSE);
  const leftEar = getLandmark(landmarks, LM.LEFT_EAR);
  const rightEar = getLandmark(landmarks, LM.RIGHT_EAR);
  const leftShoulder = getLandmark(landmarks, LM.LEFT_SHOULDER);
  const rightShoulder = getLandmark(landmarks, LM.RIGHT_SHOULDER);

  // Check visibility - if we can see both ears well, person is facing camera
  const earVisibility = (leftEar.visibility + rightEar.visibility) / 2;

  // Check if nose is roughly centered between ears (facing forward)
  const earMidX = (leftEar.x + rightEar.x) / 2;
  const noseOffset = Math.abs(nose.x - earMidX);

  // Check nose Z depth relative to ears (should be in front when facing camera)
  const earMidZ = (leftEar.z + rightEar.z) / 2;
  const noseFront = earMidZ - nose.z;

  // Check if head is centered over shoulders
  const shoulderMidX = (leftShoulder.x + rightShoulder.x) / 2;
  const headCentered = Math.abs(nose.x - shoulderMidX);

  // Scoring - more forgiving
  // Facing score: small offset is fine
  const facingScore = noseOffset < 0.02 ? 100 : Math.max(0, 100 - (noseOffset - 0.02) * 300);

  // Depth score: nose should be in front of ears
  const depthScore = noseFront > 0 ? 100 : Math.max(50, 100 + noseFront * 100);

  // Center score: head roughly over shoulders
  const centerScore = headCentered < 0.05 ? 100 : Math.max(50, 100 - (headCentered - 0.05) * 200);

  // Ear visibility bonus (can see both ears = facing forward)
  const visibilityScore = earVisibility > 0.7 ? 100 : earVisibility * 143;

  const combined =
    facingScore * 0.3 +
    depthScore * 0.2 +
    centerScore * 0.2 +
    visibilityScore * 0.3;

  return Math.round(Math.max(0, Math.min(100, combined)));
}

/**
 * Primitive F: Dead Hands
 * Checks if hands are below hips or inactive
 * For sitting, check relative to torso instead of hips
 * Returns true if BOTH hands are in a passive/low position
 */
export function checkDeadHands(
  landmarks: Float32Array,
  isSitting?: boolean
): boolean {
  const leftWrist = getLandmark(landmarks, LM.LEFT_WRIST);
  const rightWrist = getLandmark(landmarks, LM.RIGHT_WRIST);
  const leftHip = getLandmark(landmarks, LM.LEFT_HIP);
  const rightHip = getLandmark(landmarks, LM.RIGHT_HIP);
  const leftShoulder = getLandmark(landmarks, LM.LEFT_SHOULDER);
  const rightShoulder = getLandmark(landmarks, LM.RIGHT_SHOULDER);

  const shoulderY = (leftShoulder.y + rightShoulder.y) / 2;
  const hipY = (leftHip.y + rightHip.y) / 2;

  if (isSitting) {
    // For sitting, hands on lap/desk is fine
    // Only flag if hands are completely out of frame or very low
    const torsoHeight = hipY - shoulderY;

    // Hands are "dead" if they're way below the torso
    const threshold = hipY + torsoHeight * 0.5;
    const leftHandVeryLow = leftWrist.y > threshold;
    const rightHandVeryLow = rightWrist.y > threshold;

    return leftHandVeryLow && rightHandVeryLow;
  }

  // Standing: hands in the hip/waist zone or below are considered less active
  // Hands above shoulder level or actively gesturing are NOT dead
  const leftHandAboveShoulder = leftWrist.y < shoulderY + 0.1;
  const rightHandAboveShoulder = rightWrist.y < shoulderY + 0.1;

  // If either hand is above shoulder, definitely not dead hands
  if (leftHandAboveShoulder || rightHandAboveShoulder) {
    return false;
  }

  // Hands below hips + 3% is less engaged
  const leftHandLow = leftWrist.y > hipY + 0.03;
  const rightHandLow = rightWrist.y > hipY + 0.03;

  return leftHandLow && rightHandLow;
}

/**
 * Calculate hand activity score (0-100)
 * Higher = more active/gesturing, Lower = passive
 */
export function calculateHandActivity(landmarks: Float32Array): number {
  const leftWrist = getLandmark(landmarks, LM.LEFT_WRIST);
  const rightWrist = getLandmark(landmarks, LM.RIGHT_WRIST);
  const leftShoulder = getLandmark(landmarks, LM.LEFT_SHOULDER);
  const rightShoulder = getLandmark(landmarks, LM.RIGHT_SHOULDER);
  const leftHip = getLandmark(landmarks, LM.LEFT_HIP);
  const rightHip = getLandmark(landmarks, LM.RIGHT_HIP);

  const shoulderY = (leftShoulder.y + rightShoulder.y) / 2;
  const hipY = (leftHip.y + rightHip.y) / 2;
  const torsoHeight = hipY - shoulderY;

  // Calculate how high each hand is relative to torso
  // 1.0 = at shoulder, 0 = at hip, >1 = above shoulder
  const leftHandHeight = (hipY - leftWrist.y) / torsoHeight;
  const rightHandHeight = (hipY - rightWrist.y) / torsoHeight;

  // Score based on hand height - higher hands = more active
  const leftScore = Math.min(100, Math.max(0, leftHandHeight * 80 + 20));
  const rightScore = Math.min(100, Math.max(0, rightHandHeight * 80 + 20));

  // Use the more active hand's score (if one hand is gesturing, that's good)
  return Math.max(leftScore, rightScore);
}

/**
 * Calculate shoulder width (for calibration)
 */
export function calculateShoulderWidth(landmarks: Float32Array): number {
  const leftShoulder = getLandmark(landmarks, LM.LEFT_SHOULDER);
  const rightShoulder = getLandmark(landmarks, LM.RIGHT_SHOULDER);
  return distance2D(leftShoulder, rightShoulder);
}

// Default balanced weights
const DEFAULT_WEIGHTS: ScenarioWeights = {
  spineVerticality: 0.25,
  openness: 0.20,
  stability: 0.20,
  engagement: 0.20,
  fidget: 0.15,
};

/**
 * Calculate weighted overall score based on scenario
 */
export function calculateWeightedScore(
  metrics: {
    spineVerticality: number;
    openness: number;
    stability: number;
    engagement: number;
    fidgetEnergy: number;
    deadHands: boolean;
  },
  weights: ScenarioWeights = DEFAULT_WEIGHTS
): number {
  const deadHandsPenalty = metrics.deadHands ? 5 : 0;

  // Fidget is inverse - lower is better, so we use (100 - fidget)
  const score =
    metrics.spineVerticality * weights.spineVerticality +
    metrics.openness * weights.openness +
    metrics.stability * weights.stability +
    metrics.engagement * weights.engagement +
    (100 - metrics.fidgetEnergy) * weights.fidget -
    deadHandsPenalty;

  return Math.max(0, Math.min(100, Math.round(score)));
}

/**
 * Calculate all metrics from landmarks
 */
export function calculateAllMetrics(
  landmarks: Float32Array,
  baseline?: CalibrationBaseline,
  stabilityScore?: number,
  fidgetEnergy?: number,
  isSitting?: boolean,
  scenarioWeights?: ScenarioWeights
): PoseMetrics {
  const spineAngle = calculateSpineAngle(landmarks);
  const spineVerticality = spineAngleToScore(
    spineAngle,
    baseline?.baselineSpineAngle
  );
  const openness = calculateOpenness(landmarks, baseline?.shoulderWidth);
  const engagement = calculateEngagement(landmarks);
  const deadHands = checkDeadHands(landmarks, isSitting);

  // Stability and fidget come from external variance calculations
  const stability = stabilityScore ?? 80; // Default to good stability
  const fidget = fidgetEnergy ?? 10; // Default to low fidget

  // Calculate weighted overall score
  const overallScore = calculateWeightedScore(
    { spineVerticality, openness, stability, engagement, fidgetEnergy: fidget, deadHands },
    scenarioWeights
  );

  return {
    spineVerticality,
    openness,
    stability,
    engagement,
    fidgetEnergy: fidget,
    deadHands,
    overallScore,
    spineAngle,
    shoulderWidth: calculateShoulderWidth(landmarks),
    swayVariance: 0,
  };
}
