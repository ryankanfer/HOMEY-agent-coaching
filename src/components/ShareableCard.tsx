// Shareable Results Card - designed for social media screenshots
import { memo, useRef } from 'react';
import type { PoseMetrics, Scenario } from '../types/pose';

interface ShareableCardProps {
  score: number;
  duration: number;
  scenario: Scenario | null;
  metricsHistory: PoseMetrics[];
  onClose: () => void;
}

export const ShareableCard = memo(function ShareableCard({
  score,
  duration,
  scenario,
  metricsHistory,
  onClose,
}: ShareableCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  // Calculate averages
  const avgMetrics = metricsHistory.length > 0 ? {
    posture: Math.round(metricsHistory.reduce((a, m) => a + m.spineVerticality, 0) / metricsHistory.length),
    openness: Math.round(metricsHistory.reduce((a, m) => a + m.openness, 0) / metricsHistory.length),
    stability: Math.round(metricsHistory.reduce((a, m) => a + m.stability, 0) / metricsHistory.length),
    engagement: Math.round(metricsHistory.reduce((a, m) => a + m.engagement, 0) / metricsHistory.length),
  } : { posture: 0, openness: 0, stability: 0, engagement: 0 };

  // Format duration
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Get score tier
  const getTier = (score: number) => {
    if (score >= 90) return { name: 'Elite', emoji: '👑', color: 'from-yellow-400 to-amber-500' };
    if (score >= 80) return { name: 'Pro', emoji: '⭐', color: 'from-emerald-400 to-cyan-500' };
    if (score >= 70) return { name: 'Rising Star', emoji: '🌟', color: 'from-blue-400 to-indigo-500' };
    if (score >= 60) return { name: 'Solid', emoji: '💪', color: 'from-purple-400 to-pink-500' };
    return { name: 'Rookie', emoji: '🎯', color: 'from-gray-400 to-gray-500' };
  };

  const tier = getTier(score);

  // Get date
  const today = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="max-w-lg w-full">
        {/* Instructions */}
        <div className="text-center mb-4">
          <p className="text-gray-400 text-sm">📱 Screenshot and share your results!</p>
        </div>

        {/* The shareable card */}
        <div
          ref={cardRef}
          className="bg-gradient-to-br from-gray-900 via-gray-900 to-gray-800 rounded-3xl p-6 shadow-2xl border border-gray-700"
        >
          {/* Header with branding */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gradient-to-br from-emerald-400 to-cyan-500 rounded-lg flex items-center justify-center">
                <span className="text-sm">🎯</span>
              </div>
              <span className="font-bold text-white">HOMEY</span>
              <span className="text-gray-500 text-sm">Coaching</span>
            </div>
            <span className="text-xs text-gray-500">{today}</span>
          </div>

          {/* Score display */}
          <div className="text-center mb-6">
            <div className={`inline-flex items-center gap-2 px-4 py-1 rounded-full bg-gradient-to-r ${tier.color} mb-3`}>
              <span>{tier.emoji}</span>
              <span className="font-semibold text-white text-sm">{tier.name}</span>
            </div>
            <div className="relative">
              <span className="text-7xl font-bold text-white">{Math.round(score)}</span>
              <span className="text-2xl text-gray-400 ml-1">/100</span>
            </div>
            {scenario && (
              <p className="text-gray-400 text-sm mt-2">{scenario.name}</p>
            )}
          </div>

          {/* Metrics grid */}
          <div className="grid grid-cols-4 gap-3 mb-6">
            <div className="bg-gray-800/50 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-white">{avgMetrics.posture}</p>
              <p className="text-xs text-gray-500">Posture</p>
            </div>
            <div className="bg-gray-800/50 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-white">{avgMetrics.openness}</p>
              <p className="text-xs text-gray-500">Openness</p>
            </div>
            <div className="bg-gray-800/50 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-white">{avgMetrics.stability}</p>
              <p className="text-xs text-gray-500">Stability</p>
            </div>
            <div className="bg-gray-800/50 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-white">{avgMetrics.engagement}</p>
              <p className="text-xs text-gray-500">Engage</p>
            </div>
          </div>

          {/* Session info */}
          <div className="flex justify-center gap-6 text-sm text-gray-400 mb-6">
            <div className="flex items-center gap-1">
              <span>⏱</span>
              <span>{formatDuration(duration)}</span>
            </div>
            <div className="flex items-center gap-1">
              <span>📊</span>
              <span>{metricsHistory.length} frames analyzed</span>
            </div>
          </div>

          {/* CTA */}
          <div className="bg-gradient-to-r from-emerald-500/10 to-cyan-500/10 rounded-xl p-4 text-center border border-emerald-500/20">
            <p className="text-sm text-gray-300">
              Train your presentation skills with AI
            </p>
            <p className="text-emerald-400 font-semibold mt-1">
              homey.app/coaching
            </p>
          </div>

          {/* Watermark */}
          <div className="mt-4 text-center">
            <p className="text-xs text-gray-600">
              Powered by HOMEY AI • The Future of Real Estate
            </p>
          </div>
        </div>

        {/* Close button */}
        <div className="mt-4 flex justify-center gap-4">
          <button
            onClick={onClose}
            className="px-6 py-3 bg-gray-800 hover:bg-gray-700 rounded-xl text-white transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
});
