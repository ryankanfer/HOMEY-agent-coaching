# HOMEY Agent Coaching Module

*Peloton meets game tape — for listing agents.*

HOMEY Agent Coaching is a real-time training module that uses on-device pose detection (MediaPipe) to help agents look more confident, camera-ready, and composed during listing presentations.

This is **not** “AI vibes + a random number.”
The scoring is built from a small set of interpretable posture + motion metrics, normalized against a short calibration baseline, then translated into **specific coaching signals** (events + whispers).

---

## What this MVP does (today)

Phase 1 is focused on **session capture + trustworthy signals**.

### ✅ Live
- **30 FPS pose detection** (MediaPipe Pose Landmarker) running in a **Web Worker**
- **Real-time skeleton overlay** for immediate feedback
- **Calibration flow** (baseline capture) so scoring isn’t generic
- **Posture scoring** (spine angle) with **EMA smoothing**
- **Event detection** (slouch start/end, fidget spikes)
- **Coaching whispers** (short non-intrusive prompts)

### 🚫 Not yet
- Scenario-specific scoring (Listing Presentation vs Buyer Consult)
- “Game tape” timeline review UI
- Personalized long-term trend tracking
- Full coaching note generation

---

## Why scoring sometimes feels “arbitrary” (and how we fix it)

A score only feels real when it’s anchored to:
1) **a baseline** (your neutral posture)
2) **a definition of “good” vs “bad”**
3) **human-readable explanations** (what changed, by how much)
4) **confidence/quality checks** (camera angle, occlusion)

This MVP includes #1 and #2 and begins #3 via events/whispers.

---

## Quick Start

```bash
cd agent-coaching
npm install
npm run dev
