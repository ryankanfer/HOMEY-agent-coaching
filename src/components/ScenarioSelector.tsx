// Scenario selection component
import { memo } from 'react';
import { SCENARIOS } from '../data/scenarios';
import type { Scenario } from '../types/pose';

interface ScenarioSelectorProps {
  onSelect: (scenario: Scenario) => void;
  onCancel: () => void;
}

const SCENARIO_ICONS: Record<string, string> = {
  'listing-presentation': '🏠',
  'buyer-consultation': '🤝',
  'property-tour': '🚶',
  'video-call': '💻',
  'open-house': '🚪',
  'negotiation-call': '📞',
  'free-practice': '🎯',
};

export const ScenarioSelector = memo(function ScenarioSelector({
  onSelect,
  onCancel,
}: ScenarioSelectorProps) {
  const formatDuration = (seconds: number) => {
    if (seconds === 0) return 'Unlimited';
    const mins = Math.floor(seconds / 60);
    return `${mins} min`;
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-800">
          <h2 className="text-2xl font-bold text-white">Choose Your Scenario</h2>
          <p className="text-gray-400 text-sm mt-1">
            Each scenario has different scoring weights based on what matters most
          </p>
        </div>

        {/* Scenario Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid md:grid-cols-2 gap-4">
            {SCENARIOS.map((scenario) => (
              <button
                key={scenario.id}
                onClick={() => onSelect(scenario)}
                className="group text-left p-5 bg-gray-800 hover:bg-gray-750 border-2 border-transparent hover:border-emerald-500/50 rounded-2xl transition-all"
              >
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 bg-gray-700 group-hover:bg-emerald-500/20 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors">
                    <span className="text-3xl">
                      {SCENARIO_ICONS[scenario.id] || '📋'}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-semibold text-white truncate">
                        {scenario.name}
                      </h3>
                      <span className="text-xs text-gray-500 flex-shrink-0">
                        {formatDuration(scenario.duration)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-400 mt-1 line-clamp-2">
                      {scenario.description}
                    </p>

                    {/* Weight indicators */}
                    <div className="flex gap-2 mt-3 flex-wrap">
                      {scenario.metricWeights.spineVerticality >= 0.25 && (
                        <span className="text-xs px-2 py-0.5 bg-emerald-500/20 text-emerald-400 rounded-full">
                          Posture
                        </span>
                      )}
                      {scenario.metricWeights.openness >= 0.25 && (
                        <span className="text-xs px-2 py-0.5 bg-cyan-500/20 text-cyan-400 rounded-full">
                          Openness
                        </span>
                      )}
                      {scenario.metricWeights.stability >= 0.25 && (
                        <span className="text-xs px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded-full">
                          Stability
                        </span>
                      )}
                      {scenario.metricWeights.engagement >= 0.25 && (
                        <span className="text-xs px-2 py-0.5 bg-purple-500/20 text-purple-400 rounded-full">
                          Engagement
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-800">
          <button
            onClick={onCancel}
            className="w-full py-3 text-gray-400 hover:text-white transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
});
