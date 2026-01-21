// Session Summary / Game Tape Review component
import { memo, useMemo } from 'react';
import type { PoseMetrics, CoachingEvent, Scenario } from '../types/pose';

interface SessionSummaryProps {
  duration: number; // seconds
  events: CoachingEvent[];
  metricsHistory: PoseMetrics[];
  scenario: Scenario | null;
  onNewSession: () => void;
  onShare?: () => void;
  onGetCoaching?: () => void;
}

interface MetricSummary {
  label: string;
  average: number;
  min: number;
  max: number;
  trend: 'improving' | 'declining' | 'stable';
  weight?: number;
}

export const SessionSummary = memo(function SessionSummary({
  duration,
  events,
  metricsHistory,
  scenario,
  onNewSession,
  onShare,
  onGetCoaching,
}: SessionSummaryProps) {
  // Calculate metric summaries
  const metricSummaries = useMemo<MetricSummary[]>(() => {
    if (metricsHistory.length === 0) return [];

    const calculateSummary = (
      values: number[],
      label: string,
      weight?: number
    ): MetricSummary => {
      const avg = values.reduce((a, b) => a + b, 0) / values.length;
      const min = Math.min(...values);
      const max = Math.max(...values);

      // Trend: compare first third vs last third
      const third = Math.floor(values.length / 3);
      if (third < 5) return { label, average: avg, min, max, trend: 'stable', weight };

      const firstThirdAvg = values.slice(0, third).reduce((a, b) => a + b, 0) / third;
      const lastThirdAvg = values.slice(-third).reduce((a, b) => a + b, 0) / third;
      const diff = lastThirdAvg - firstThirdAvg;

      let trend: 'improving' | 'declining' | 'stable' = 'stable';
      if (diff > 5) trend = 'improving';
      else if (diff < -5) trend = 'declining';

      return { label, average: avg, min, max, trend, weight };
    };

    const weights = scenario?.metricWeights;

    return [
      calculateSummary(
        metricsHistory.map((m) => m.overallScore),
        'Overall Score'
      ),
      calculateSummary(
        metricsHistory.map((m) => m.spineVerticality),
        'Posture',
        weights?.spineVerticality
      ),
      calculateSummary(
        metricsHistory.map((m) => m.openness),
        'Openness',
        weights?.openness
      ),
      calculateSummary(
        metricsHistory.map((m) => m.stability),
        'Stability',
        weights?.stability
      ),
      calculateSummary(
        metricsHistory.map((m) => m.engagement),
        'Engagement',
        weights?.engagement
      ),
      calculateSummary(
        metricsHistory.map((m) => 100 - m.fidgetEnergy),
        'Composure',
        weights?.fidget
      ),
    ];
  }, [metricsHistory, scenario]);

  // Event statistics
  const eventStats = useMemo(() => {
    const slouchEvents = events.filter(
      (e) => e.type === 'SLOUCH_START' || e.type === 'SLOUCH_END'
    );
    const fidgetEvents = events.filter((e) => e.type === 'FIDGET_SPIKE');
    const deadHandsEvents = events.filter(
      (e) => e.type === 'DEAD_HANDS_START' || e.type === 'DEAD_HANDS_END'
    );
    const recoveryEvents = events.filter((e) => e.type === 'RECOVERY_MOMENT');

    return {
      slouchCount: Math.ceil(slouchEvents.length / 2),
      fidgetCount: fidgetEvents.length,
      deadHandsCount: Math.ceil(deadHandsEvents.length / 2),
      recoveryCount: recoveryEvents.length,
      totalIssues:
        Math.ceil(slouchEvents.length / 2) +
        fidgetEvents.length +
        Math.ceil(deadHandsEvents.length / 2),
    };
  }, [events]);

  // Format duration
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Get color for score
  const getScoreColor = (value: number) => {
    if (value >= 80) return 'text-emerald-400';
    if (value >= 60) return 'text-yellow-400';
    return 'text-red-400';
  };

  // Get trend icon
  const getTrendIcon = (trend: 'improving' | 'declining' | 'stable') => {
    switch (trend) {
      case 'improving':
        return <span className="text-emerald-400">↑</span>;
      case 'declining':
        return <span className="text-red-400">↓</span>;
      default:
        return <span className="text-gray-400">→</span>;
    }
  };

  // Overall score
  const overallAvg =
    metricSummaries.find((m) => m.label === 'Overall Score')?.average ?? 0;

  return (
    <div className="bg-gray-900 rounded-3xl p-6 space-y-6 max-w-2xl mx-auto">
      {/* Header */}
      <div className="text-center">
        <div className="text-5xl mb-3">🎬</div>
        <h2 className="text-2xl font-bold text-white">Session Complete</h2>
        {scenario && (
          <p className="text-gray-400 mt-1">{scenario.name}</p>
        )}
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-gray-800 rounded-xl p-4 text-center">
          <p className="text-2xl font-bold text-white">
            {formatDuration(duration)}
          </p>
          <p className="text-xs text-gray-500">Duration</p>
        </div>
        <div className="bg-gray-800 rounded-xl p-4 text-center">
          <p className={`text-2xl font-bold ${getScoreColor(overallAvg)}`}>
            {Math.round(overallAvg)}
          </p>
          <p className="text-xs text-gray-500">Avg Score</p>
        </div>
        <div className="bg-gray-800 rounded-xl p-4 text-center">
          <p className="text-2xl font-bold text-white">
            {eventStats.recoveryCount}
          </p>
          <p className="text-xs text-gray-500">Recoveries</p>
        </div>
      </div>

      {/* Metric Breakdown */}
      <div className="space-y-3">
        <h3 className="text-sm font-medium text-gray-400">Performance Breakdown</h3>
        {metricSummaries.slice(1).map((metric) => (
          <div
            key={metric.label}
            className="flex items-center justify-between p-3 bg-gray-800 rounded-xl"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm text-white">
                {metric.label}
                {metric.weight !== undefined && metric.weight >= 0.25 && (
                  <span className="text-emerald-400 ml-1">★</span>
                )}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-gray-500">
                {Math.round(metric.min)}-{Math.round(metric.max)}
              </span>
              <span className={`font-medium ${getScoreColor(metric.average)}`}>
                {Math.round(metric.average)}
              </span>
              {getTrendIcon(metric.trend)}
            </div>
          </div>
        ))}
      </div>

      {/* Issues Summary */}
      {eventStats.totalIssues > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-gray-400">Areas to Work On</h3>
          <div className="grid grid-cols-3 gap-3">
            {eventStats.slouchCount > 0 && (
              <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-3 text-center">
                <p className="text-lg font-bold text-yellow-400">
                  {eventStats.slouchCount}
                </p>
                <p className="text-xs text-yellow-400/70">Slouch</p>
              </div>
            )}
            {eventStats.fidgetCount > 0 && (
              <div className="bg-orange-500/10 border border-orange-500/20 rounded-xl p-3 text-center">
                <p className="text-lg font-bold text-orange-400">
                  {eventStats.fidgetCount}
                </p>
                <p className="text-xs text-orange-400/70">Fidget</p>
              </div>
            )}
            {eventStats.deadHandsCount > 0 && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 text-center">
                <p className="text-lg font-bold text-red-400">
                  {eventStats.deadHandsCount}
                </p>
                <p className="text-xs text-red-400/70">Dead Hands</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Event Timeline */}
      {events.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-gray-400">Session Timeline</h3>
          <div className="max-h-48 overflow-y-auto space-y-2">
            {events.map((event, i) => (
              <div
                key={`${event.type}-${event.startTime}-${i}`}
                className={`flex items-center gap-3 p-2 rounded-lg ${
                  event.type === 'RECOVERY_MOMENT'
                    ? 'bg-emerald-500/10'
                    : event.severity === 'high'
                    ? 'bg-red-500/10'
                    : event.severity === 'medium'
                    ? 'bg-yellow-500/10'
                    : 'bg-gray-800'
                }`}
              >
                <span className="text-xs text-gray-500 font-mono w-12">
                  {formatDuration(event.startTime / 1000)}
                </span>
                <span
                  className={`text-sm ${
                    event.type === 'RECOVERY_MOMENT'
                      ? 'text-emerald-400'
                      : 'text-gray-300'
                  }`}
                >
                  {event.coachingPrompt}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Coaching Insights */}
      <div className="bg-gradient-to-br from-emerald-500/10 to-cyan-500/10 rounded-xl p-4">
        <h3 className="text-sm font-medium text-white mb-2">Key Insight</h3>
        <p className="text-sm text-gray-300">
          {overallAvg >= 80
            ? "Excellent session! Your body language projected confidence and openness. Keep up the great work!"
            : overallAvg >= 60
            ? "Good effort! Focus on maintaining consistent posture throughout your presentations. Try to be aware of fidgeting during key moments."
            : "Room for improvement. Practice power poses before your presentations and be mindful of crossing your arms or looking away."}
        </p>
      </div>

      {/* Action Buttons */}
      <div className="space-y-3">
        {/* Primary CTA - Get More Coaching */}
        {onGetCoaching && (
          <button
            onClick={onGetCoaching}
            className="w-full py-4 bg-gradient-to-r from-emerald-500 to-cyan-500 rounded-xl font-semibold text-white hover:shadow-lg hover:shadow-emerald-500/25 transition-all flex items-center justify-center gap-2"
          >
            <span>🚀</span>
            Get Personalized Coaching
          </button>
        )}

        {/* Secondary actions row */}
        <div className="flex gap-3">
          {onShare && (
            <button
              onClick={onShare}
              className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 rounded-xl font-medium text-white transition-colors flex items-center justify-center gap-2"
            >
              <span>📱</span>
              Share Results
            </button>
          )}
          <button
            onClick={onNewSession}
            className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 rounded-xl font-medium text-white transition-colors flex items-center justify-center gap-2"
          >
            <span>🔄</span>
            New Session
          </button>
        </div>
      </div>

      {/* HOMEY Branding */}
      <div className="pt-4 border-t border-gray-800 text-center">
        <p className="text-xs text-gray-600">
          Powered by <span className="text-emerald-500 font-medium">HOMEY</span> • AI Coaching for Real Estate Pros
        </p>
      </div>
    </div>
  );
});
