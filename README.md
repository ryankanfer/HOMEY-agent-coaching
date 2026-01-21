# HOMEY Agent Coaching Module

*Peloton meets Game Tape… for listing agents.*

A premium agent training module that provides real-time posture and presentation coaching using AI-powered pose detection.

## Quick Start

```bash
cd agent-coaching
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

## Features (Phase 1: Session Capture)

- **30 FPS pose detection** - Runs MediaPipe Pose Landmarker in a Web Worker (off main thread)
- **Real-time skeleton overlay** - Visual feedback of detected pose
- **Spine verticality metric** - Live posture score with EMA smoothing
- **30-second calibration** - Captures user baseline for personalized scoring
- **Coaching whispers** - Non-intrusive feedback notifications

## Architecture

```
Main Thread               Vision Worker
┌──────────────┐         ┌──────────────┐
│ Camera       │         │ MediaPipe    │
│ Capture      │────────▶│ Pose         │
│              │ImageBit │ Landmarker   │
│ UI Render    │◀────────│              │
│              │Float32  │ EMA Filter   │
│ Skeleton     │Metrics  │              │
│ Overlay      │Events   │ Metrics Calc │
└──────────────┘         └──────────────┘
```

### Key Design Decisions

1. **Web Worker for inference** - Keeps UI at 60fps while running ML at 30fps
2. **ImageBitmap transfer** - Zero-copy frame transfer to worker
3. **EMA smoothing** - Prevents jittery metrics display
4. **Event-based analytics** - Tracks SLOUCH_START/END, FIDGET_SPIKE, etc.
5. **Calibration first** - Premium feel, avoids false scoring

## Metrics Explained

| Metric | What it measures |
|--------|-----------------|
| Posture | Spine angle from vertical (mid-hips → mid-shoulders) |
| Openness | Arm spread normalized by shoulder width |
| Stability | Spine angle variance over 2-second window |
| Engagement | Head facing camera (nose position relative to ears) |
| Composure | Inverse of high-frequency motion energy |

## Tech Stack

- React 19 + TypeScript
- Vite 7
- Tailwind CSS 4
- Zustand (state management)
- MediaPipe Tasks Vision (pose landmarker)

## Project Structure

```
src/
├── components/        # React components
│   ├── TrainingPage.tsx
│   ├── SkeletonOverlay.tsx
│   ├── MetricsMeter.tsx
│   ├── CalibrationSequence.tsx
│   └── CoachingWhisper.tsx
├── workers/           # Web Workers
│   └── vision.worker.ts
├── hooks/             # Custom React hooks
│   ├── useCamera.ts
│   └── useVisionWorker.ts
├── stores/            # Zustand stores
│   └── coachingStore.ts
├── constants/         # Constants
│   └── poseLandmarks.ts
├── types/             # TypeScript types
│   └── pose.ts
└── utils/             # Utilities
    ├── ema.ts
    └── metrics.ts
```

## Next Steps (Phase 2 & 3)

- [ ] Scenario library (Listing Presentation, Buyer Consult, Objection Handling)
- [ ] Game Tape review with event timeline
- [ ] AI coaching notes from event log
- [ ] Progress tracking & streak system
- [ ] Brokerage leaderboards

## Browser Requirements

- Chrome 88+ (WebGPU support preferred)
- Camera permission required
- Desktop recommended for heavy model
