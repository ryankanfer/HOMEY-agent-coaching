// Lead Capture component - CTA after session completion
import { memo, useState } from 'react';

interface LeadCaptureProps {
  score: number;
  onSkip: () => void;
  onSubmit: (data: LeadData) => void;
}

export interface LeadData {
  email: string;
  name: string;
  brokerage?: string;
  experience?: string;
}

export const LeadCapture = memo(function LeadCapture({
  score,
  onSkip,
  onSubmit,
}: LeadCaptureProps) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [brokerage, setBrokerage] = useState('');
  const [experience, setExperience] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !name) return;

    setIsSubmitting(true);

    // Simulate API call - replace with actual endpoint
    await new Promise((resolve) => setTimeout(resolve, 800));

    onSubmit({ email, name, brokerage, experience });
    setShowSuccess(true);

    setTimeout(() => {
      onSkip();
    }, 2000);
  };

  // Get personalized message based on score
  const getMessage = () => {
    if (score >= 80) {
      return {
        headline: "You're a Natural! 🌟",
        subtext: "Your presentation skills are already impressive. Imagine what you could do with HOMEY's full suite of AI coaching tools.",
      };
    } else if (score >= 60) {
      return {
        headline: "Great Potential! 📈",
        subtext: "You've got solid fundamentals. HOMEY's personalized coaching can help you reach the next level.",
      };
    } else {
      return {
        headline: "Everyone Starts Somewhere! 💪",
        subtext: "The best agents invest in themselves. Let HOMEY help you build confidence that wins listings.",
      };
    }
  };

  const message = getMessage();

  if (showSuccess) {
    return (
      <div className="bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 rounded-3xl p-8 text-center max-w-md mx-auto">
        <div className="text-6xl mb-4">✅</div>
        <h3 className="text-2xl font-bold text-white mb-2">You're In!</h3>
        <p className="text-gray-300">Check your inbox for exclusive coaching tips and early access to HOMEY.</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-900 rounded-3xl p-6 max-w-md mx-auto">
      {/* Header */}
      <div className="text-center mb-6">
        <div className="text-4xl mb-3">🏆</div>
        <h3 className="text-xl font-bold text-white">{message.headline}</h3>
        <p className="text-sm text-gray-400 mt-2">{message.subtext}</p>
      </div>

      {/* Value Props */}
      <div className="bg-gray-800/50 rounded-xl p-4 mb-6 space-y-3">
        <div className="flex items-center gap-3">
          <span className="text-emerald-400">✓</span>
          <span className="text-sm text-gray-300">AI-powered listing presentation coaching</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-emerald-400">✓</span>
          <span className="text-sm text-gray-300">Personalized improvement plans</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-emerald-400">✓</span>
          <span className="text-sm text-gray-300">Track your progress over time</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-emerald-400">✓</span>
          <span className="text-sm text-gray-300">Early access to new HOMEY features</span>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <input
            type="text"
            placeholder="Your Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
            required
          />
        </div>
        <div>
          <input
            type="email"
            placeholder="Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
            required
          />
        </div>
        <div>
          <input
            type="text"
            placeholder="Brokerage (Optional)"
            value={brokerage}
            onChange={(e) => setBrokerage(e.target.value)}
            className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500 transition-colors"
          />
        </div>
        <div>
          <select
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
            className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-xl text-white focus:outline-none focus:border-emerald-500 transition-colors"
          >
            <option value="" className="text-gray-500">Years in Real Estate (Optional)</option>
            <option value="0-1">Less than 1 year</option>
            <option value="1-3">1-3 years</option>
            <option value="3-5">3-5 years</option>
            <option value="5-10">5-10 years</option>
            <option value="10+">10+ years</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={isSubmitting || !email || !name}
          className="w-full py-4 bg-gradient-to-r from-emerald-500 to-cyan-500 rounded-xl font-semibold text-white
                   disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-lg hover:shadow-emerald-500/25
                   transition-all flex items-center justify-center gap-2"
        >
          {isSubmitting ? (
            <>
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Joining...
            </>
          ) : (
            <>
              Get Free Coaching Tips
              <span>→</span>
            </>
          )}
        </button>
      </form>

      <button
        onClick={onSkip}
        className="w-full mt-4 py-3 text-gray-500 hover:text-gray-300 text-sm transition-colors"
      >
        Maybe later
      </button>

      {/* Trust indicators */}
      <div className="mt-6 pt-4 border-t border-gray-800 text-center">
        <p className="text-xs text-gray-600">
          🔒 We respect your privacy. Unsubscribe anytime.
        </p>
      </div>
    </div>
  );
});
