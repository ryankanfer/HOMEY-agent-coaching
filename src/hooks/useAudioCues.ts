// Audio cues hook - plays subtle sounds for coaching feedback
import { useCallback, useRef, useEffect } from 'react';

// Generate tones using Web Audio API (no external files needed)
function createAudioContext() {
  return new (window.AudioContext || (window as any).webkitAudioContext)();
}

interface UseAudioCuesReturn {
  playWarning: () => void;
  playSuccess: () => void;
  playAlert: () => void;
  playTick: () => void;
  setEnabled: (enabled: boolean) => void;
}

export function useAudioCues(): UseAudioCuesReturn {
  const audioContextRef = useRef<AudioContext | null>(null);
  const enabledRef = useRef(true);
  const lastPlayTimeRef = useRef<Record<string, number>>({});

  // Initialize audio context lazily (requires user interaction first)
  const getAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      try {
        audioContextRef.current = createAudioContext();
      } catch (e) {
        console.warn('Web Audio API not supported');
        return null;
      }
    }
    // Resume if suspended (browser policy)
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
    return audioContextRef.current;
  }, []);

  // Rate limit sounds (min 500ms between same type)
  const shouldPlay = useCallback((type: string) => {
    if (!enabledRef.current) return false;
    const now = Date.now();
    const lastTime = lastPlayTimeRef.current[type] || 0;
    if (now - lastTime < 500) return false;
    lastPlayTimeRef.current[type] = now;
    return true;
  }, []);

  // Play a tone with specific frequency and duration
  const playTone = useCallback((
    frequency: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume: number = 0.15
  ) => {
    const ctx = getAudioContext();
    if (!ctx) return;

    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);

    // Fade in/out for smoother sound
    gainNode.gain.setValueAtTime(0, ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.02);
    gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + duration);

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + duration);
  }, [getAudioContext]);

  // Warning sound - gentle descending tone
  const playWarning = useCallback(() => {
    if (!shouldPlay('warning')) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(440, ctx.currentTime);
    oscillator.frequency.linearRampToValueAtTime(330, ctx.currentTime + 0.2);

    gainNode.gain.setValueAtTime(0, ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.02);
    gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.2);

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.2);
  }, [shouldPlay, getAudioContext]);

  // Success sound - pleasant ascending ding
  const playSuccess = useCallback(() => {
    if (!shouldPlay('success')) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    // Two-tone ding
    [523, 659].forEach((freq, i) => {
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.1);

      gainNode.gain.setValueAtTime(0, ctx.currentTime + i * 0.1);
      gainNode.gain.linearRampToValueAtTime(0.1, ctx.currentTime + i * 0.1 + 0.02);
      gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + i * 0.1 + 0.15);

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.start(ctx.currentTime + i * 0.1);
      oscillator.stop(ctx.currentTime + i * 0.1 + 0.15);
    });
  }, [shouldPlay, getAudioContext]);

  // Alert sound - sharper attention-getting tone
  const playAlert = useCallback(() => {
    if (!shouldPlay('alert')) return;
    playTone(880, 0.1, 'triangle', 0.15);
  }, [shouldPlay, playTone]);

  // Tick sound - subtle click for timer
  const playTick = useCallback(() => {
    if (!shouldPlay('tick')) return;
    playTone(1000, 0.03, 'square', 0.05);
  }, [shouldPlay, playTone]);

  // Enable/disable sounds
  const setEnabled = useCallback((enabled: boolean) => {
    enabledRef.current = enabled;
  }, []);

  // Cleanup
  useEffect(() => {
    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  return {
    playWarning,
    playSuccess,
    playAlert,
    playTick,
    setEnabled,
  };
}
