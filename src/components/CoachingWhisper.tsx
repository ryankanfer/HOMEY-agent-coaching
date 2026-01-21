// Coaching whisper component - subtle feedback notifications
import { useState, useEffect, memo, useCallback } from 'react';
import type { CoachingEvent, PoseMetrics, Scenario } from '../types/pose';

interface CoachingWhisperProps {
  events: CoachingEvent[];
  currentMetrics?: PoseMetrics | null;
  scenario?: Scenario | null;
}

interface Whisper {
  id: string;
  message: string;
  type: 'warning' | 'alert' | 'success' | 'tip';
  icon: string;
}

export const CoachingWhisper = memo(function CoachingWhisper({
  events,
  currentMetrics,
  scenario,
}: CoachingWhisperProps) {
  const [visibleWhisper, setVisibleWhisper] = useState<Whisper | null>(null);
  const [isExiting, setIsExiting] = useState(false);
  const [lastWhisperTime, setLastWhisperTime] = useState(0);
  const [lastMetricStates, setLastMetricStates] = useState<{
    slouching: boolean;
    closed: boolean;
    fidgeting: boolean;
    deadHands: boolean;
    disengaged: boolean;
  }>({
    slouching: false,
    closed: false,
    fidgeting: false,
    deadHands: false,
    disengaged: false,
  });

  // Show a whisper with auto-hide
  const showWhisper = useCallback((whisper: Whisper) => {
    const now = Date.now();
    // Minimum 2 seconds between whispers
    if (now - lastWhisperTime < 2000) return;

    setVisibleWhisper(whisper);
    setIsExiting(false);
    setLastWhisperTime(now);

    // Auto-hide after 3.5 seconds
    setTimeout(() => {
      setIsExiting(true);
      setTimeout(() => {
        setVisibleWhisper(null);
      }, 300);
    }, 3500);
  }, [lastWhisperTime]);

  // Monitor metrics for real-time coaching
  useEffect(() => {
    if (!currentMetrics) return;

    const prompts = scenario?.coachingPrompts;

    // Check posture (slouching)
    const isSlouching = currentMetrics.spineVerticality < 60;
    if (isSlouching && !lastMetricStates.slouching) {
      showWhisper({
        id: 'slouch',
        message: prompts?.slouch || 'Straighten up - stand tall!',
        type: 'warning',
        icon: '🧘',
      });
    }

    // Check openness (closed posture)
    const isClosed = currentMetrics.openness < 50;
    if (isClosed && !lastMetricStates.closed) {
      showWhisper({
        id: 'closed',
        message: prompts?.closed || 'Open up your posture',
        type: 'warning',
        icon: '🤗',
      });
    }

    // Check fidgeting
    const isFidgeting = currentMetrics.fidgetEnergy > 50;
    if (isFidgeting && !lastMetricStates.fidgeting) {
      showWhisper({
        id: 'fidget',
        message: prompts?.fidget || 'Try to stay calm and composed',
        type: 'warning',
        icon: '⚡',
      });
    }

    // Check dead hands
    if (currentMetrics.deadHands && !lastMetricStates.deadHands) {
      showWhisper({
        id: 'deadHands',
        message: prompts?.deadHands || 'Use your hands - gesture naturally',
        type: 'warning',
        icon: '👋',
      });
    }

    // Check engagement
    const isDisengaged = currentMetrics.engagement < 50;
    if (isDisengaged && !lastMetricStates.disengaged) {
      showWhisper({
        id: 'disengaged',
        message: prompts?.disengaged || 'Face forward and engage',
        type: 'warning',
        icon: '👀',
      });
    }

    // Recovery moments - when metrics improve significantly
    const wasStruggling = lastMetricStates.slouching || lastMetricStates.closed || lastMetricStates.fidgeting;
    const isNowGood = currentMetrics.overallScore >= 80;
    if (wasStruggling && isNowGood) {
      showWhisper({
        id: 'recovery',
        message: 'Great recovery! Keep it up! 💪',
        type: 'success',
        icon: '✨',
      });
    }

    // Update last states
    setLastMetricStates({
      slouching: isSlouching,
      closed: isClosed,
      fidgeting: isFidgeting,
      deadHands: currentMetrics.deadHands,
      disengaged: isDisengaged,
    });
  }, [currentMetrics, scenario, lastMetricStates, showWhisper]);

  // Also handle explicit events from the detection system
  useEffect(() => {
    if (events.length === 0) return;

    const recentEvent = events[events.length - 1];
    if (recentEvent.severity === 'low') return;

    const typeToIcon: Record<string, string> = {
      SLOUCH_START: '🧘',
      SLOUCH_END: '✨',
      FIDGET_SPIKE: '⚡',
      DEAD_HANDS_START: '👋',
      DEAD_HANDS_END: '✨',
      LOOK_AWAY_LONG: '👀',
      RECOVERY_MOMENT: '🌟',
      CROSSED_ARMS_START: '🤗',
      CROSSED_ARMS_END: '✨',
    };

    showWhisper({
      id: `event-${recentEvent.startTime}`,
      message: recentEvent.coachingPrompt,
      type: recentEvent.type.includes('END') || recentEvent.type === 'RECOVERY_MOMENT' ? 'success' : 'alert',
      icon: typeToIcon[recentEvent.type] || '💡',
    });
  }, [events, showWhisper]);

  if (!visibleWhisper) return null;

  const getTypeStyles = (type: string) => {
    switch (type) {
      case 'alert':
        return 'bg-red-500/20 border-red-500/40 text-red-100';
      case 'warning':
        return 'bg-yellow-500/20 border-yellow-500/40 text-yellow-100';
      case 'success':
        return 'bg-emerald-500/20 border-emerald-500/40 text-emerald-100';
      default:
        return 'bg-blue-500/20 border-blue-500/40 text-blue-100';
    }
  };

  return (
    <div
      className={`
        fixed bottom-8 left-1/2 -translate-x-1/2 z-40
        px-6 py-4 rounded-2xl border backdrop-blur-md
        transition-all duration-300 ease-out
        shadow-lg
        ${getTypeStyles(visibleWhisper.type)}
        ${isExiting ? 'opacity-0 translate-y-4' : 'opacity-100 translate-y-0'}
      `}
    >
      <div className="flex items-center gap-3">
        <span className="text-2xl">{visibleWhisper.icon}</span>
        <p className="text-sm font-medium">{visibleWhisper.message}</p>
      </div>
    </div>
  );
});
