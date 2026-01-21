// Main Training Page component
import { useCallback, useEffect, useState, useRef } from 'react';
import { usePoseDetection } from '../hooks/usePoseDetection';
import { useAudioCues } from '../hooks/useAudioCues';
import { useCoachingStore } from '../stores/coachingStore';
import { SkeletonOverlay } from './SkeletonOverlay';
import { MetricsMeter } from './MetricsMeter';
import { CalibrationSequence } from './CalibrationSequence';
import { CoachingWhisper } from './CoachingWhisper';
import { ScenarioSelector } from './ScenarioSelector';
import { SessionSummary } from './SessionSummary';
import { SessionTimer } from './SessionTimer';
import { LeadCapture, type LeadData } from './LeadCapture';
import { ShareableCard } from './ShareableCard';
import { OnboardingFlow, hasCompletedOnboarding } from './OnboardingFlow';
import type { CalibrationBaseline, CoachingEvent, PoseMetrics, Scenario } from '../types/pose';
import type { PostureMode } from './CalibrationSequence';

export function TrainingPage() {
  const [showDebug, setShowDebug] = useState(false);
  const [videoDimensions, setVideoDimensions] = useState({ width: 640, height: 480 });
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Store state
  const {
    phase,
    currentMetrics,
    currentLandmarks,
    fps,
    events,
    calibration,
    postureMode,
    selectedScenario,
    sessionDuration,
    metricsHistory,
    setPhase,
    setWorkerReady,
    setCalibration,
    setScenario,
    updateMetrics,
    addEvents,
    startSession,
    endSession,
    reset,
    error,
    setError,
  } = useCoachingStore();

  const [showScenarioSelector, setShowScenarioSelector] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(!hasCompletedOnboarding());
  const [showLeadCapture, setShowLeadCapture] = useState(false);
  const [showShareCard, setShowShareCard] = useState(false);

  // Audio cues hook
  const { playWarning, playSuccess } = useAudioCues();

  // Track previous score for audio cues
  const prevScoreRef = useRef<number | null>(null);

  // Play audio cues based on score changes
  useEffect(() => {
    if (!soundEnabled || !currentMetrics || phase !== 'practicing') return;

    const currentScore = currentMetrics.overallScore;
    const prevScore = prevScoreRef.current;

    if (prevScore !== null) {
      // Score dropped significantly
      if (currentScore < 60 && prevScore >= 60) {
        playWarning();
      }
      // Score recovered to good
      else if (currentScore >= 80 && prevScore < 70) {
        playSuccess();
      }
    }

    prevScoreRef.current = currentScore;
  }, [currentMetrics, phase, soundEnabled, playWarning, playSuccess]);

  // Pose detection hook (runs on main thread, more reliable than worker)
  const {
    isReady: isPoseReady,
    error: poseError,
    startProcessing,
    stopProcessing,
    setCalibration: setPoseCalibration,
    setScenarioWeights,
  } = usePoseDetection({
    targetFps: 30,
    onMetrics: useCallback(
      (metrics: PoseMetrics, landmarks: Float32Array, detectedFps: number) => {
        updateMetrics(metrics, landmarks, detectedFps);
      },
      [updateMetrics]
    ),
    onEvents: useCallback(
      (newEvents: CoachingEvent[]) => {
        addEvents(newEvents);
      },
      [addEvents]
    ),
    onReady: useCallback(() => {
      setWorkerReady(true);
    }, [setWorkerReady]),
    onError: useCallback(
      (err: string) => {
        setError(err);
      },
      [setError]
    ),
  });

  // Initialize camera
  useEffect(() => {
    let mounted = true;
    let stream: MediaStream | null = null;

    async function initCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: 'user',
            frameRate: { ideal: 30 },
          },
          audio: false,
        });

        if (!mounted || !videoRef.current) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }

        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          if (videoRef.current) {
            videoRef.current.play();
            setVideoDimensions({
              width: videoRef.current.videoWidth,
              height: videoRef.current.videoHeight,
            });
            setIsCameraReady(true);
          }
        };
      } catch (err) {
        if (mounted) {
          const msg = err instanceof Error ? err.message : 'Camera access denied';
          setCameraError(msg);
        }
      }
    }

    initCamera();

    return () => {
      mounted = false;
      if (stream) {
        stream.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  // Start/stop pose processing based on phase
  useEffect(() => {
    if (isCameraReady && isPoseReady && videoRef.current && phase !== 'idle') {
      startProcessing(videoRef.current);
    } else {
      stopProcessing();
    }

    return () => {
      stopProcessing();
    };
  }, [isCameraReady, isPoseReady, phase, startProcessing, stopProcessing]);

  // Handle calibration complete
  const handleCalibrationComplete = useCallback(
    (baseline: CalibrationBaseline, mode: PostureMode) => {
      setCalibration(baseline, mode);
      setPoseCalibration(baseline);
      startSession();
    },
    [setCalibration, setPoseCalibration, startSession]
  );

  // Select scenario first, then start calibration
  const handleStartTraining = useCallback(() => {
    setShowScenarioSelector(true);
  }, []);

  // Handle scenario selection
  const handleScenarioSelect = useCallback(
    (scenario: Scenario) => {
      setScenario(scenario);
      setScenarioWeights(scenario.metricWeights);
      setShowScenarioSelector(false);
      setPhase('calibrating');
    },
    [setScenario, setScenarioWeights, setPhase]
  );

  // Cancel scenario selection
  const handleScenarioCancel = useCallback(() => {
    setShowScenarioSelector(false);
  }, []);

  // Cancel calibration
  const handleCancelCalibration = useCallback(() => {
    setPhase('idle');
  }, [setPhase]);

  // End session
  const handleEndSession = useCallback(() => {
    stopProcessing();
    endSession();
  }, [stopProcessing, endSession]);

  // Reset everything
  const handleReset = useCallback(() => {
    stopProcessing();
    reset();
    setShowLeadCapture(false);
    setShowShareCard(false);
  }, [stopProcessing, reset]);

  // Handle onboarding complete
  const handleOnboardingComplete = useCallback(() => {
    setShowOnboarding(false);
  }, []);

  // Handle share button
  const handleShare = useCallback(() => {
    setShowShareCard(true);
  }, []);

  // Handle get coaching CTA
  const handleGetCoaching = useCallback(() => {
    setShowLeadCapture(true);
  }, []);

  // Handle lead submission
  const handleLeadSubmit = useCallback((data: LeadData) => {
    // In production, send to your CRM/email service
    console.log('Lead captured:', data);
    // Could send to webhook, API, etc.
  }, []);

  // Calculate average score for lead capture
  const averageScore = metricsHistory.length > 0
    ? Math.round(metricsHistory.reduce((a, m) => a + m.overallScore, 0) / metricsHistory.length)
    : 0;

  // Combined ready state
  const isReady = isCameraReady && isPoseReady;

  // Error display
  const displayError = cameraError || poseError || error;

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-30 bg-gray-950/80 backdrop-blur border-b border-gray-800">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-emerald-400 to-cyan-500 rounded-xl flex items-center justify-center">
              <span className="text-xl">🎯</span>
            </div>
            <div>
              <h1 className="text-lg font-bold">HOMEY Coaching</h1>
              <p className="text-xs text-gray-500">Agent Training Module</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {phase === 'practicing' && selectedScenario && (
              <SessionTimer
                scenarioDuration={selectedScenario.duration}
                sessionDuration={sessionDuration}
                onTimeUp={handleEndSession}
              />
            )}

            {/* Sound toggle */}
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-2 transition-colors ${soundEnabled ? 'text-emerald-400' : 'text-gray-500 hover:text-white'}`}
              title={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
            >
              {soundEnabled ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                </svg>
              )}
            </button>

            {/* Debug toggle */}
            <button
              onClick={() => setShowDebug(!showDebug)}
              className={`p-2 transition-colors ${showDebug ? 'text-emerald-400' : 'text-gray-500 hover:text-white'}`}
              title="Toggle debug info"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="pt-20 pb-8 px-4">
        <div className="max-w-7xl mx-auto">
          {/* Error Banner */}
          {displayError && (
            <div className="mb-4 p-4 bg-red-500/20 border border-red-500/40 rounded-xl">
              <p className="text-red-200">{displayError}</p>
            </div>
          )}

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Video Feed */}
            <div className="lg:col-span-2">
              <div className="relative bg-gray-900 rounded-2xl overflow-hidden aspect-video">
                {/* Video Element */}
                <video
                  ref={videoRef}
                  className="absolute inset-0 w-full h-full object-cover"
                  autoPlay
                  playsInline
                  muted
                  style={{ transform: 'scaleX(-1)' }}
                />

                {/* Skeleton Overlay */}
                {currentLandmarks && phase === 'practicing' && (
                  <div
                    className="absolute inset-0"
                    style={{ transform: 'scaleX(-1)' }}
                  >
                    <SkeletonOverlay
                      landmarks={currentLandmarks}
                      width={videoDimensions.width}
                      height={videoDimensions.height}
                      overallScore={currentMetrics?.overallScore}
                    />
                  </div>
                )}

                {/* Status Overlay - Enhanced Landing */}
                {phase === 'idle' && (
                  <div className="absolute inset-0 bg-gradient-to-br from-black/80 via-gray-900/90 to-black/80 flex items-center justify-center">
                    <div className="text-center space-y-6 max-w-md px-4">
                      {/* Animated logo */}
                      <div className="w-24 h-24 mx-auto bg-gradient-to-br from-emerald-400 to-cyan-500 rounded-3xl flex items-center justify-center shadow-lg shadow-emerald-500/20 animate-pulse">
                        <span className="text-5xl">🎯</span>
                      </div>

                      {/* Headline */}
                      <div>
                        <h2 className="text-3xl font-bold bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">
                          Presentation Coaching
                        </h2>
                        <p className="text-gray-400 mt-2 text-sm">
                          AI-powered body language feedback for real estate professionals
                        </p>
                      </div>

                      {/* Feature pills */}
                      <div className="flex flex-wrap justify-center gap-2">
                        <span className="px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full text-xs text-emerald-400">
                          Real-time coaching
                        </span>
                        <span className="px-3 py-1 bg-cyan-500/10 border border-cyan-500/20 rounded-full text-xs text-cyan-400">
                          7 scenarios
                        </span>
                        <span className="px-3 py-1 bg-purple-500/10 border border-purple-500/20 rounded-full text-xs text-purple-400">
                          Instant feedback
                        </span>
                      </div>

                      {/* CTA */}
                      <button
                        onClick={handleStartTraining}
                        disabled={!isReady}
                        className="px-10 py-4 bg-gradient-to-r from-emerald-500 to-cyan-500 rounded-2xl font-semibold text-lg
                                 disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-xl hover:shadow-emerald-500/30
                                 hover:scale-105 active:scale-100 transition-all duration-200"
                      >
                        {isReady ? (
                          <span className="flex items-center gap-2">
                            Start Training
                            <span>→</span>
                          </span>
                        ) : (
                          <span className="flex items-center gap-2">
                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            Initializing...
                          </span>
                        )}
                      </button>

                      {/* Subtle trust indicator */}
                      <p className="text-xs text-gray-600">
                        100% private • Runs locally in your browser
                      </p>
                    </div>
                  </div>
                )}

                {/* Practicing Overlay */}
                {phase === 'practicing' && (
                  <>
                    {/* Live indicator */}
                    <div className="absolute top-4 left-4 flex items-center gap-2 px-3 py-1.5 bg-black/50 backdrop-blur rounded-full">
                      <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                      <span className="text-sm font-medium">LIVE</span>
                    </div>

                    {/* FPS indicator */}
                    <div className="absolute top-4 right-4 px-3 py-1.5 bg-black/50 backdrop-blur rounded-full">
                      <span className="text-sm font-mono">{fps} FPS</span>
                    </div>

                    {/* End Session Button */}
                    <button
                      onClick={handleEndSession}
                      className="absolute bottom-4 right-4 px-4 py-2 bg-gray-900/80 backdrop-blur border border-gray-700
                               rounded-xl text-sm font-medium hover:bg-gray-800 transition-colors"
                    >
                      End Session
                    </button>
                  </>
                )}

                {/* Review Overlay - Full Session Summary */}
                {phase === 'reviewing' && !showLeadCapture && (
                  <div className="absolute inset-0 bg-black/90 flex items-center justify-center overflow-y-auto py-8">
                    <SessionSummary
                      duration={sessionDuration}
                      events={events}
                      metricsHistory={metricsHistory}
                      scenario={selectedScenario}
                      onNewSession={handleReset}
                      onShare={handleShare}
                      onGetCoaching={handleGetCoaching}
                    />
                  </div>
                )}

                {/* Lead Capture Overlay */}
                {phase === 'reviewing' && showLeadCapture && (
                  <div className="absolute inset-0 bg-black/90 flex items-center justify-center overflow-y-auto py-8">
                    <LeadCapture
                      score={averageScore}
                      onSkip={() => setShowLeadCapture(false)}
                      onSubmit={handleLeadSubmit}
                    />
                  </div>
                )}
              </div>

                          </div>

            {/* Metrics Panel */}
            <div className="space-y-4">
              {phase === 'calibrating' ? (
                <div className="bg-gray-800/90 backdrop-blur rounded-2xl p-6 text-center">
                  <div className="text-4xl mb-3">📊</div>
                  <p className="text-gray-400">Calibrating baseline...</p>
                  <p className="text-xs text-gray-500 mt-2">
                    Metrics will appear after calibration
                  </p>
                </div>
              ) : (
                <MetricsMeter
                  metrics={currentMetrics}
                  fps={fps}
                  showDebug={showDebug}
                  weights={selectedScenario?.metricWeights}
                />
              )}

              {/* Scenario Info & Tips */}
              {phase === 'practicing' && selectedScenario && (
                <div className="bg-gray-800/50 rounded-2xl p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <h3 className="text-sm font-medium text-white">{selectedScenario.name}</h3>
                  </div>
                  <p className="text-xs text-gray-500 mb-3">{selectedScenario.description}</p>
                  <h4 className="text-xs font-medium text-gray-400 mb-2">Tips</h4>
                  <ul className="space-y-2 text-sm text-gray-300">
                    {selectedScenario.tips.slice(0, 4).map((tip, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-emerald-400">•</span>
                        {tip}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Calibration Info */}
              {calibration && (
                <div className="bg-gray-800/50 rounded-2xl p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span>{postureMode === 'sitting' ? '🪑' : '🧍'}</span>
                    <h3 className="text-sm font-medium text-gray-400">
                      {postureMode === 'sitting' ? 'Sitting' : 'Standing'} Mode
                    </h3>
                  </div>
                  <p className="text-xs text-gray-500">
                    Calibrated at {new Date(calibration.timestamp).toLocaleTimeString()}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Calibration Modal */}
      {phase === 'calibrating' && (
        <CalibrationSequence
          onComplete={handleCalibrationComplete}
          onCancel={handleCancelCalibration}
          currentMetrics={currentMetrics}
        />
      )}

      {/* Coaching Whispers */}
      {phase === 'practicing' && (
        <CoachingWhisper
          events={events}
          currentMetrics={currentMetrics}
          scenario={selectedScenario}
        />
      )}

      {/* Scenario Selector Modal */}
      {showScenarioSelector && (
        <ScenarioSelector
          onSelect={handleScenarioSelect}
          onCancel={handleScenarioCancel}
        />
      )}

      {/* Shareable Results Card */}
      {showShareCard && (
        <ShareableCard
          score={averageScore}
          duration={sessionDuration}
          scenario={selectedScenario}
          metricsHistory={metricsHistory}
          onClose={() => setShowShareCard(false)}
        />
      )}

      {/* Onboarding Flow */}
      {showOnboarding && (
        <OnboardingFlow onComplete={handleOnboardingComplete} />
      )}
    </div>
  );
}
