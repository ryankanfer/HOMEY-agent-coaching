// Scenario Library - Different presentation contexts with weighted scoring
import type { Scenario } from '../types/pose';

export const SCENARIOS: Scenario[] = [
  {
    id: 'listing-presentation',
    name: 'Listing Presentation',
    description: 'Presenting to homeowners to win a listing agreement',
    duration: 300, // 5 minutes
    metricWeights: {
      spineVerticality: 0.25,  // Confidence matters
      openness: 0.30,          // Welcoming, trustworthy
      stability: 0.15,         // Some movement OK
      engagement: 0.25,        // Eye contact crucial
      fidget: 0.05,            // Minor concern
    },
    tips: [
      'Maintain open body language to build trust',
      'Make consistent eye contact with all decision makers',
      'Use purposeful hand gestures when highlighting key points',
      'Stand tall to project confidence in your market expertise',
    ],
    coachingPrompts: {
      slouch: 'Project confidence - your posture shows expertise',
      closed: 'Open up - show them you\'re approachable and trustworthy',
      fidget: 'Stay composed - sellers want a calm, confident agent',
      deadHands: 'Use gestures to emphasize your marketing plan',
      disengaged: 'Maintain eye contact - connect with your clients',
    },
  },
  {
    id: 'buyer-consultation',
    name: 'Buyer Consultation',
    description: 'Initial meeting with potential buyers',
    duration: 300,
    metricWeights: {
      spineVerticality: 0.20,
      openness: 0.35,          // Very welcoming
      stability: 0.15,
      engagement: 0.25,        // Listening is key
      fidget: 0.05,
    },
    tips: [
      'Lean in slightly to show active listening',
      'Keep arms uncrossed and welcoming',
      'Nod to acknowledge their needs',
      'Mirror their energy level appropriately',
    ],
    coachingPrompts: {
      slouch: 'Stay engaged - buyers need to feel heard',
      closed: 'Open your posture - make them feel comfortable sharing',
      fidget: 'Be present - focus on their home search story',
      deadHands: 'Show engagement with natural hand movements',
      disengaged: 'Look at them - they\'re telling you their dream home',
    },
  },
  {
    id: 'property-tour',
    name: 'Property Showing',
    description: 'Walking buyers through a property',
    duration: 600, // 10 minutes
    metricWeights: {
      spineVerticality: 0.20,
      openness: 0.25,
      stability: 0.10,         // Movement expected
      engagement: 0.35,        // Watching their reactions
      fidget: 0.10,
    },
    tips: [
      'Position yourself to see their reactions',
      'Use gestures to highlight features',
      'Give them space to explore',
      'Stay animated and enthusiastic',
    ],
    coachingPrompts: {
      slouch: 'Stay energetic as you showcase features',
      closed: 'Keep open stance when presenting rooms',
      fidget: 'Channel energy into purposeful movements',
      deadHands: 'Point out features and amenities',
      disengaged: 'Watch their reactions to each room',
    },
  },
  {
    id: 'video-call',
    name: 'Video Call',
    description: 'Virtual meeting with clients',
    duration: 300,
    metricWeights: {
      spineVerticality: 0.30,  // Very visible on camera
      openness: 0.20,
      stability: 0.25,         // Distracting on video
      engagement: 0.20,        // Camera = eye contact
      fidget: 0.05,
    },
    tips: [
      'Position camera at eye level',
      'Keep upper body well-framed',
      'Minimize background movement',
      'Look at camera, not screen, when speaking',
    ],
    coachingPrompts: {
      slouch: 'Sit up straight - you\'re on camera',
      closed: 'Keep shoulders back and visible',
      fidget: 'Stay still - movement is amplified on video',
      deadHands: 'Keep hands visible in the frame',
      disengaged: 'Look at the camera when speaking',
    },
  },
  {
    id: 'open-house',
    name: 'Open House',
    description: 'Greeting and engaging visitors at an open house',
    duration: 900, // 15 minutes
    metricWeights: {
      spineVerticality: 0.25,
      openness: 0.30,          // Welcoming strangers
      stability: 0.10,         // Moving around
      engagement: 0.30,        // Working the room
      fidget: 0.05,
    },
    tips: [
      'Position yourself to greet arrivals',
      'Move purposefully between groups',
      'Maintain approachable body language',
      'Be ready to engage or give space as needed',
    ],
    coachingPrompts: {
      slouch: 'Stay energetic - you\'re the host',
      closed: 'Keep open stance to welcome visitors',
      fidget: 'Move with purpose between conversations',
      deadHands: 'Gesture toward features when highlighting',
      disengaged: 'Scan the room - who needs attention?',
    },
  },
  {
    id: 'negotiation-call',
    name: 'Negotiation Call',
    description: 'Phone/video negotiation with other agents or clients',
    duration: 300,
    metricWeights: {
      spineVerticality: 0.35,  // Power posture
      openness: 0.15,
      stability: 0.30,         // Composed under pressure
      engagement: 0.15,
      fidget: 0.05,
    },
    tips: [
      'Power pose even on phone calls',
      'Keep breathing steady and deep',
      'Stay physically grounded',
      'Project calm confidence',
    ],
    coachingPrompts: {
      slouch: 'Power posture - even they can\'t see you',
      closed: 'Stay open and confident',
      fidget: 'Stay calm and composed',
      deadHands: 'Ground yourself with purposeful gestures',
      disengaged: 'Focus on the conversation',
    },
  },
  {
    id: 'free-practice',
    name: 'Free Practice',
    description: 'General practice session with balanced scoring',
    duration: 0, // Unlimited
    metricWeights: {
      spineVerticality: 0.25,
      openness: 0.20,
      stability: 0.20,
      engagement: 0.20,
      fidget: 0.15,
    },
    tips: [
      'Focus on your weakest metric',
      'Try different postures and positions',
      'Practice transitioning between styles',
      'Experiment with gesture patterns',
    ],
    coachingPrompts: {
      slouch: 'Straighten your spine',
      closed: 'Open up your posture',
      fidget: 'Try to stay still',
      deadHands: 'Activate your hands',
      disengaged: 'Face forward',
    },
  },
];

export function getScenarioById(id: string): Scenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}

export function getDefaultScenario(): Scenario {
  return SCENARIOS.find((s) => s.id === 'free-practice')!;
}
