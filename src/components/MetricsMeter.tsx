// Real-time metrics display component
import { memo, useEffect, useState, useRef } from 'react';
import type { PoseMetrics, ScenarioWeights } from '../types/pose';

interface MetricsMeterProps {
  metrics: PoseMetrics | null;
  fps: number;
  showDebug?: boolean;
  weights?: ScenarioWeights;
}

// Gauge component - available for future use
// interface GaugeProps {
//   value: number;
//   label: string;
//   color: string;
// }

function ScoreBar({
  value,
  label,
  color,
  weight
}: {
  value: number;
  label: string;
  color: string;
  weight?: number;
}) {
  const isHighWeight = weight !== undefined && weight >= 0.25;

  return (
    <div className="flex items-center gap-3">
      <span className={`text-sm w-24 flex items-center gap-1 ${isHighWeight ? 'text-white font-medium' : 'text-gray-400'}`}>
        {label}
        {isHighWeight && <span className="text-emerald-400 text-xs">★</span>}
      </span>
      <div className="flex-1 h-2 bg-gray-700 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-200"
          style={{
            width: `${Math.max(0, Math.min(100, value))}%`,
            backgroundColor: color,
          }}
        />
      </div>
      <span className="text-sm font-medium text-white w-8 text-right">
        {Math.round(value)}
      </span>
    </div>
  );
}

export const MetricsMeter = memo(function MetricsMeter({
  metrics,
  fps,
  showDebug = false,
  weights,
}: MetricsMeterProps) {
  const [isPulsing, setIsPulsing] = useState(false);
  const [pulseType, setPulseType] = useState<'up' | 'down' | null>(null);
  const prevScoreRef = useRef<number | null>(null);

  // Pulse animation when score changes significantly
  useEffect(() => {
    if (!metrics) return;

    const currentScore = metrics.overallScore;
    const prevScore = prevScoreRef.current;

    if (prevScore !== null) {
      const diff = currentScore - prevScore;
      if (Math.abs(diff) >= 10) {
        setPulseType(diff > 0 ? 'up' : 'down');
        setIsPulsing(true);
        const timer = setTimeout(() => setIsPulsing(false), 600);
        return () => clearTimeout(timer);
      }
    }

    prevScoreRef.current = currentScore;
  }, [metrics?.overallScore]);

  if (!metrics) {
    return (
      <div className="bg-gray-800/90 backdrop-blur rounded-2xl p-6 text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 relative">
            <div className="absolute inset-0 rounded-full border-2 border-emerald-500/20"></div>
            <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-emerald-500 animate-spin"></div>
          </div>
          <p className="text-gray-400">Initializing pose detection...</p>
        </div>
      </div>
    );
  }

  // Color coding based on score
  const getColor = (value: number) => {
    if (value >= 80) return '#10B981'; // Green
    if (value >= 60) return '#F59E0B'; // Yellow
    return '#EF4444'; // Red
  };

  // Get glow color for pulse effect
  const getGlowColor = () => {
    if (!isPulsing) return 'transparent';
    return pulseType === 'up' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)';
  };

  return (
    <div className="bg-gray-800/90 backdrop-blur rounded-2xl p-6 space-y-6">
      {/* Overall Score - Prominent Display */}
      <div className="text-center">
        <div
          className={`relative inline-block transition-all duration-300 ${isPulsing ? 'scale-110' : 'scale-100'}`}
          style={{ filter: isPulsing ? `drop-shadow(0 0 20px ${getGlowColor()})` : 'none' }}
        >
          <svg className="w-32 h-32 -rotate-90" viewBox="0 0 36 36">
            <circle
              cx="18"
              cy="18"
              r="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="text-gray-700"
            />
            <circle
              cx="18"
              cy="18"
              r="14"
              fill="none"
              stroke={getColor(metrics.overallScore)}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={`${metrics.overallScore * 0.88} 88`}
              className="transition-all duration-300"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-3xl font-bold transition-colors duration-300 ${isPulsing && pulseType === 'up' ? 'text-emerald-400' : isPulsing && pulseType === 'down' ? 'text-red-400' : 'text-white'}`}>
              {Math.round(metrics.overallScore)}
            </span>
            <span className="text-xs text-gray-400">SCORE</span>
          </div>
        </div>
      </div>

      {/* Individual Metrics */}
      <div className="space-y-3">
        <ScoreBar
          value={metrics.spineVerticality}
          label="Posture"
          color={getColor(metrics.spineVerticality)}
          weight={weights?.spineVerticality}
        />
        <ScoreBar
          value={metrics.openness}
          label="Openness"
          color={getColor(metrics.openness)}
          weight={weights?.openness}
        />
        <ScoreBar
          value={metrics.stability}
          label="Stability"
          color={getColor(metrics.stability)}
          weight={weights?.stability}
        />
        <ScoreBar
          value={metrics.engagement}
          label="Engagement"
          color={getColor(metrics.engagement)}
          weight={weights?.engagement}
        />
        <ScoreBar
          value={100 - metrics.fidgetEnergy}
          label="Composure"
          color={getColor(100 - metrics.fidgetEnergy)}
          weight={weights?.fidget}
        />
      </div>

      {/* Legend for weighted metrics */}
      {weights && (
        <div className="text-center">
          <p className="text-xs text-gray-500">
            <span className="text-emerald-400">★</span> Key metrics for this scenario
          </p>
        </div>
      )}

      {/* Status Indicators */}
      <div className="flex justify-center gap-4 pt-2 border-t border-gray-700">
        <div className="flex items-center gap-2">
          <div
            className={`w-2 h-2 rounded-full ${
              metrics.deadHands ? 'bg-yellow-500' : 'bg-green-500'
            }`}
          />
          <span className="text-xs text-gray-400">
            {metrics.deadHands ? 'Use hands' : 'Hands active'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500">{fps} FPS</span>
        </div>
      </div>

      {/* Debug Info */}
      {showDebug && (
        <div className="pt-3 border-t border-gray-700 text-xs text-gray-500 space-y-1">
          <p>Spine angle: {metrics.spineAngle.toFixed(1)}°</p>
          <p>Shoulder width: {metrics.shoulderWidth.toFixed(3)}</p>
          <p>Fidget energy: {metrics.fidgetEnergy.toFixed(1)}</p>
        </div>
      )}
    </div>
  );
});
