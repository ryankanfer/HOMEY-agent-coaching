// Session Timer component - shows countdown for timed scenarios
import { memo, useEffect, useState } from 'react';

interface SessionTimerProps {
  scenarioDuration: number; // Total duration in seconds (0 = unlimited)
  sessionDuration: number; // Current elapsed time in seconds
  onTimeUp?: () => void;
}

export const SessionTimer = memo(function SessionTimer({
  scenarioDuration,
  sessionDuration,
  onTimeUp,
}: SessionTimerProps) {
  const [hasCalledTimeUp, setHasCalledTimeUp] = useState(false);

  // Calculate remaining time
  const remaining = scenarioDuration > 0 ? Math.max(0, scenarioDuration - sessionDuration) : 0;
  const isUnlimited = scenarioDuration === 0;
  const isLowTime = !isUnlimited && remaining <= 30;
  const isVeryLowTime = !isUnlimited && remaining <= 10;

  // Trigger onTimeUp when time reaches 0
  useEffect(() => {
    if (!isUnlimited && remaining <= 0 && !hasCalledTimeUp && onTimeUp) {
      setHasCalledTimeUp(true);
      onTimeUp();
    }
  }, [remaining, isUnlimited, hasCalledTimeUp, onTimeUp]);

  // Reset hasCalledTimeUp when session restarts
  useEffect(() => {
    if (sessionDuration < 1) {
      setHasCalledTimeUp(false);
    }
  }, [sessionDuration]);

  // Format time as MM:SS
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Progress percentage
  const progress = isUnlimited ? 0 : Math.min(100, (sessionDuration / scenarioDuration) * 100);

  return (
    <div className="flex flex-col items-center gap-2">
      {/* Timer Display */}
      <div
        className={`
          flex items-center gap-2 px-4 py-2 rounded-full transition-all duration-300
          ${isVeryLowTime
            ? 'bg-red-500/30 animate-pulse'
            : isLowTime
            ? 'bg-yellow-500/20'
            : 'bg-gray-800/80 backdrop-blur'
          }
        `}
      >
        {/* Recording indicator */}
        <div className={`w-2 h-2 rounded-full ${isVeryLowTime ? 'bg-red-500' : 'bg-red-500 animate-pulse'}`} />

        {/* Time display */}
        <span
          className={`
            font-mono font-medium tabular-nums
            ${isVeryLowTime
              ? 'text-red-400 text-lg'
              : isLowTime
              ? 'text-yellow-400'
              : 'text-white'
            }
          `}
        >
          {isUnlimited ? formatTime(sessionDuration) : formatTime(remaining)}
        </span>

        {/* Unlimited indicator */}
        {isUnlimited && (
          <span className="text-xs text-gray-500">elapsed</span>
        )}
      </div>

      {/* Progress bar (only for timed scenarios) */}
      {!isUnlimited && (
        <div className="w-32 h-1 bg-gray-700 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isVeryLowTime
                ? 'bg-red-500'
                : isLowTime
                ? 'bg-yellow-500'
                : 'bg-emerald-500'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
});
