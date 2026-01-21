// 30-second calibration sequence component
import { useState, useEffect, useCallback, memo } from 'react';
import type { CalibrationBaseline, PoseMetrics } from '../types/pose';

export type PostureMode = 'sitting' | 'standing';

interface CalibrationStep {
  id: string;
  instruction: string;
  duration: number; // ms
  icon: string;
}

const SITTING_STEPS: CalibrationStep[] = [
  {
    id: 'natural',
    instruction: 'Sit naturally',
    duration: 6000,
    icon: '🪑',
  },
  {
    id: 'professional',
    instruction: 'Sit up straight',
    duration: 6000,
    icon: '💼',
  },
  {
    id: 'relax',
    instruction: 'Relax your shoulders',
    duration: 5000,
    icon: '😌',
  },
  {
    id: 'hands',
    instruction: 'Show your hands',
    duration: 5000,
    icon: '🤲',
  },
];

const STANDING_STEPS: CalibrationStep[] = [
  {
    id: 'natural',
    instruction: 'Stand naturally',
    duration: 6000,
    icon: '🧍',
  },
  {
    id: 'professional',
    instruction: 'Professional posture',
    duration: 6000,
    icon: '💼',
  },
  {
    id: 'relax',
    instruction: 'Relax your shoulders',
    duration: 5000,
    icon: '😌',
  },
  {
    id: 'hands',
    instruction: 'Show your hands',
    duration: 5000,
    icon: '🤲',
  },
];

interface CalibrationSequenceProps {
  onComplete: (baseline: CalibrationBaseline, mode: PostureMode) => void;
  onCancel: () => void;
  currentMetrics: PoseMetrics | null;
}

export const CalibrationSequence = memo(function CalibrationSequence({
  onComplete,
  onCancel,
  currentMetrics,
}: CalibrationSequenceProps) {
  const [postureMode, setPostureMode] = useState<PostureMode | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [stepProgress, setStepProgress] = useState(0);
  const [collectedData, setCollectedData] = useState<{
    spineAngles: number[];
    shoulderWidths: number[];
    swayValues: number[];
    handYPositions: number[];
  }>({
    spineAngles: [],
    shoulderWidths: [],
    swayValues: [],
    handYPositions: [],
  });

  const calibrationSteps = postureMode === 'sitting' ? SITTING_STEPS : STANDING_STEPS;
  const currentStep = postureMode ? calibrationSteps[currentStepIndex] : null;
  const totalSteps = calibrationSteps.length;
  const overallProgress = postureMode
    ? ((currentStepIndex + stepProgress / 100) / totalSteps) * 100
    : 0;

  // Collect metrics during calibration
  useEffect(() => {
    if (!currentMetrics || !postureMode) return;

    setCollectedData((prev) => ({
      spineAngles: [...prev.spineAngles, currentMetrics.spineAngle],
      shoulderWidths: [...prev.shoulderWidths, currentMetrics.shoulderWidth],
      swayValues: [...prev.swayValues, currentMetrics.swayVariance],
      handYPositions: [...prev.handYPositions, 0],
    }));
  }, [currentMetrics, postureMode]);

  // Progress through steps
  useEffect(() => {
    if (!currentStep || !postureMode) return;

    const stepDuration = currentStep.duration;
    const intervalMs = 100;
    const incrementPerInterval = (intervalMs / stepDuration) * 100;

    const interval = setInterval(() => {
      setStepProgress((prev) => {
        const next = prev + incrementPerInterval;
        if (next >= 100) {
          if (currentStepIndex < totalSteps - 1) {
            setCurrentStepIndex((i) => i + 1);
            return 0;
          } else {
            clearInterval(interval);
            finishCalibration();
            return 100;
          }
        }
        return next;
      });
    }, intervalMs);

    return () => clearInterval(interval);
  }, [currentStepIndex, currentStep, postureMode, totalSteps]);

  const finishCalibration = useCallback(() => {
    const average = (arr: number[]) =>
      arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

    const baseline: CalibrationBaseline = {
      shoulderWidth: average(collectedData.shoulderWidths),
      baselineSpineAngle: average(collectedData.spineAngles),
      baselineSway: average(collectedData.swayValues),
      baselineHandRestY: average(collectedData.handYPositions),
      timestamp: Date.now(),
    };

    onComplete(baseline, postureMode!);
  }, [collectedData, onComplete, postureMode]);

  const selectMode = (mode: PostureMode) => {
    setPostureMode(mode);
    setCurrentStepIndex(0);
    setStepProgress(0);
    setCollectedData({
      spineAngles: [],
      shoulderWidths: [],
      swayValues: [],
      handYPositions: [],
    });
  };

  // Mode Selection Screen
  if (!postureMode) {
    return (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
        <div className="bg-gray-900 rounded-3xl p-8 max-w-md w-full mx-4 space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-white mb-2">How are you presenting?</h2>
            <p className="text-gray-400 text-sm">
              This helps us calibrate the right posture baseline
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 py-4">
            <button
              onClick={() => selectMode('sitting')}
              className="group flex flex-col items-center gap-3 p-6 bg-gray-800 hover:bg-gray-750 border-2 border-transparent hover:border-emerald-500/50 rounded-2xl transition-all"
            >
              <div className="w-20 h-20 bg-gray-700 group-hover:bg-emerald-500/20 rounded-2xl flex items-center justify-center transition-colors">
                <span className="text-5xl">🪑</span>
              </div>
              <div className="text-center">
                <p className="font-semibold text-white">Sitting</p>
                <p className="text-xs text-gray-500 mt-1">Desk / Video call</p>
              </div>
            </button>

            <button
              onClick={() => selectMode('standing')}
              className="group flex flex-col items-center gap-3 p-6 bg-gray-800 hover:bg-gray-750 border-2 border-transparent hover:border-emerald-500/50 rounded-2xl transition-all"
            >
              <div className="w-20 h-20 bg-gray-700 group-hover:bg-emerald-500/20 rounded-2xl flex items-center justify-center transition-colors">
                <span className="text-5xl">🧍</span>
              </div>
              <div className="text-center">
                <p className="font-semibold text-white">Standing</p>
                <p className="text-xs text-gray-500 mt-1">Presentation / Stage</p>
              </div>
            </button>
          </div>

          <button
            onClick={onCancel}
            className="w-full py-3 text-gray-400 hover:text-white transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  // Calibration Steps Screen
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-gray-900 rounded-3xl p-8 max-w-md w-full mx-4 space-y-6">
        {/* Header */}
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="text-lg">{postureMode === 'sitting' ? '🪑' : '🧍'}</span>
            <h2 className="text-2xl font-bold text-white">
              {postureMode === 'sitting' ? 'Sitting' : 'Standing'} Calibration
            </h2>
          </div>
          <p className="text-gray-400 text-sm">
            Follow the prompts to calibrate your baseline
          </p>
        </div>

        {/* Overall Progress */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Progress</span>
            <span className="text-white">{Math.round(overallProgress)}%</span>
          </div>
          <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-cyan-500 rounded-full transition-all duration-200"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
        </div>

        {/* Current Step */}
        {currentStep && (
          <div className="text-center space-y-4 py-8">
            <div className="text-6xl">{currentStep.icon}</div>
            <div className="space-y-2">
              <p className="text-xl font-medium text-white">{currentStep.instruction}</p>
              <p className="text-gray-500 text-sm">
                Step {currentStepIndex + 1} of {totalSteps}
              </p>
            </div>

            {/* Step Progress Ring */}
            <div className="flex justify-center mt-4">
              <svg className="w-16 h-16 -rotate-90" viewBox="0 0 36 36">
                <circle
                  cx="18"
                  cy="18"
                  r="14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  className="text-gray-700"
                />
                <circle
                  cx="18"
                  cy="18"
                  r="14"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={`${stepProgress * 0.88} 88`}
                  className="transition-all duration-100"
                />
              </svg>
            </div>
          </div>
        )}

        {/* Detection Status */}
        <div className="flex justify-center">
          <div
            className={`flex items-center gap-2 px-4 py-2 rounded-full ${
              currentMetrics
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'bg-yellow-500/20 text-yellow-400'
            }`}
          >
            <div
              className={`w-2 h-2 rounded-full ${
                currentMetrics ? 'bg-emerald-400' : 'bg-yellow-400 animate-pulse'
              }`}
            />
            <span className="text-sm">
              {currentMetrics ? 'Pose detected' : 'Looking for pose...'}
            </span>
          </div>
        </div>

        {/* Back / Cancel Buttons */}
        <div className="flex gap-3">
          <button
            onClick={() => setPostureMode(null)}
            className="flex-1 py-3 text-gray-400 hover:text-white transition-colors border border-gray-700 rounded-xl"
          >
            ← Back
          </button>
          <button
            onClick={onCancel}
            className="flex-1 py-3 text-gray-400 hover:text-white transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
});
