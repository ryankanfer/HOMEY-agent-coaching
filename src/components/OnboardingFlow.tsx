// Onboarding flow for first-time users
import { memo, useState } from 'react';

interface OnboardingFlowProps {
  onComplete: () => void;
}

const STEPS = [
  {
    id: 'welcome',
    emoji: '👋',
    title: 'Welcome to HOMEY Coaching',
    subtitle: 'AI-powered presentation training for real estate professionals',
    description: 'Practice your listing presentations, buyer consultations, and more with real-time feedback on your body language.',
    tip: null,
  },
  {
    id: 'camera',
    emoji: '📷',
    title: 'Position Your Camera',
    subtitle: 'For best results, follow these tips',
    description: null,
    tip: [
      'Stand or sit 3-6 feet from your camera',
      'Ensure your upper body is fully visible',
      'Face good lighting (avoid backlighting)',
      'Keep the background uncluttered',
    ],
  },
  {
    id: 'metrics',
    emoji: '📊',
    title: 'What We Measure',
    subtitle: 'Five key aspects of your presentation presence',
    description: null,
    tip: [
      'Posture - Stand tall and confident',
      'Openness - Keep body language welcoming',
      'Stability - Minimize distracting movement',
      'Engagement - Face your audience directly',
      'Composure - Stay calm under pressure',
    ],
  },
  {
    id: 'scenarios',
    emoji: '🎯',
    title: 'Practice Real Scenarios',
    subtitle: 'Each scenario has different coaching priorities',
    description: 'From listing presentations to video calls, practice the situations you face every day with weighted scoring that matches what matters most.',
    tip: null,
  },
  {
    id: 'ready',
    emoji: '🚀',
    title: "You're Ready!",
    subtitle: "Let's start your first session",
    description: 'Select a scenario, calibrate your baseline, and get real-time coaching as you practice.',
    tip: null,
  },
];

export const OnboardingFlow = memo(function OnboardingFlow({
  onComplete,
}: OnboardingFlowProps) {
  const [currentStep, setCurrentStep] = useState(0);

  const step = STEPS[currentStep];
  const isLastStep = currentStep === STEPS.length - 1;
  const isFirstStep = currentStep === 0;

  const handleNext = () => {
    if (isLastStep) {
      // Mark onboarding as complete in localStorage
      localStorage.setItem('homey-coaching-onboarded', 'true');
      onComplete();
    } else {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    if (!isFirstStep) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleSkip = () => {
    localStorage.setItem('homey-coaching-onboarded', 'true');
    onComplete();
  };

  return (
    <div className="fixed inset-0 bg-gray-950 flex items-center justify-center z-50 p-4">
      <div className="max-w-lg w-full">
        {/* Progress dots */}
        <div className="flex justify-center gap-2 mb-8">
          {STEPS.map((_, i) => (
            <div
              key={i}
              className={`w-2 h-2 rounded-full transition-all ${
                i === currentStep
                  ? 'w-6 bg-emerald-500'
                  : i < currentStep
                  ? 'bg-emerald-500/50'
                  : 'bg-gray-700'
              }`}
            />
          ))}
        </div>

        {/* Card */}
        <div className="bg-gray-900 rounded-3xl p-8 text-center">
          {/* Emoji */}
          <div className="text-6xl mb-6">{step.emoji}</div>

          {/* Title */}
          <h2 className="text-2xl font-bold text-white mb-2">{step.title}</h2>
          <p className="text-gray-400 mb-6">{step.subtitle}</p>

          {/* Description or Tips */}
          {step.description && (
            <p className="text-gray-300 text-sm mb-6">{step.description}</p>
          )}

          {step.tip && (
            <div className="bg-gray-800/50 rounded-xl p-4 mb-6 text-left space-y-3">
              {step.tip.map((item, i) => (
                <div key={i} className="flex items-start gap-3">
                  <span className="text-emerald-400 mt-0.5">✓</span>
                  <span className="text-sm text-gray-300">{item}</span>
                </div>
              ))}
            </div>
          )}

          {/* Navigation */}
          <div className="flex gap-3">
            {!isFirstStep && (
              <button
                onClick={handleBack}
                className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 rounded-xl font-medium text-white transition-colors"
              >
                Back
              </button>
            )}
            <button
              onClick={handleNext}
              className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-cyan-500 rounded-xl font-semibold text-white
                       hover:shadow-lg hover:shadow-emerald-500/25 transition-all"
            >
              {isLastStep ? "Let's Go!" : 'Next'}
            </button>
          </div>

          {/* Skip link */}
          {!isLastStep && (
            <button
              onClick={handleSkip}
              className="mt-4 text-gray-500 hover:text-gray-300 text-sm transition-colors"
            >
              Skip intro
            </button>
          )}
        </div>

        {/* HOMEY branding */}
        <div className="mt-6 text-center">
          <div className="flex items-center justify-center gap-2">
            <div className="w-6 h-6 bg-gradient-to-br from-emerald-400 to-cyan-500 rounded-lg flex items-center justify-center">
              <span className="text-xs">🎯</span>
            </div>
            <span className="text-gray-500 text-sm">HOMEY Coaching</span>
          </div>
        </div>
      </div>
    </div>
  );
});

// Helper to check if user has completed onboarding
export function hasCompletedOnboarding(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem('homey-coaching-onboarded') === 'true';
}

// Helper to reset onboarding (for testing)
export function resetOnboarding(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('homey-coaching-onboarded');
  }
}
