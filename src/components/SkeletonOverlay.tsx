// Skeleton overlay component - draws pose landmarks on canvas
import { useEffect, useRef, memo } from 'react';
import { UPPER_BODY_CONNECTIONS, LM } from '../constants/poseLandmarks';

interface SkeletonOverlayProps {
  landmarks: Float32Array | null;
  width: number;
  height: number;
  showConnections?: boolean;
  showPoints?: boolean;
  primaryColor?: string;
  secondaryColor?: string;
  overallScore?: number; // 0-100, will override colors based on score
}

// Helper to get landmark from flat array
function getLandmark(
  landmarks: Float32Array,
  index: number
): { x: number; y: number; z: number; visibility: number } {
  const baseIdx = index * 4;
  return {
    x: landmarks[baseIdx],
    y: landmarks[baseIdx + 1],
    z: landmarks[baseIdx + 2],
    visibility: landmarks[baseIdx + 3],
  };
}

// Get color based on score
function getScoreColor(score: number): { primary: string; secondary: string } {
  if (score >= 80) return { primary: '#10B981', secondary: '#6366F1' }; // Green/Indigo - great
  if (score >= 60) return { primary: '#F59E0B', secondary: '#F97316' }; // Yellow/Orange - okay
  return { primary: '#EF4444', secondary: '#DC2626' }; // Red - needs work
}

export const SkeletonOverlay = memo(function SkeletonOverlay({
  landmarks,
  width,
  height,
  showConnections = true,
  showPoints = true,
  primaryColor: propPrimaryColor,
  secondaryColor: propSecondaryColor,
  overallScore,
}: SkeletonOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Determine colors based on score or props
  const { primary: primaryColor, secondary: secondaryColor } = overallScore !== undefined
    ? getScoreColor(overallScore)
    : { primary: propPrimaryColor ?? '#10B981', secondary: propSecondaryColor ?? '#6366F1' };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !landmarks) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Scale landmarks to canvas size
    const scaleX = width;
    const scaleY = height;

    // Draw connections first (behind points)
    if (showConnections) {
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';

      for (const [startIdx, endIdx] of UPPER_BODY_CONNECTIONS) {
        const start = getLandmark(landmarks, startIdx);
        const end = getLandmark(landmarks, endIdx);

        // Skip if either point has low visibility
        if (start.visibility < 0.5 || end.visibility < 0.5) continue;

        ctx.beginPath();
        ctx.moveTo(start.x * scaleX, start.y * scaleY);
        ctx.lineTo(end.x * scaleX, end.y * scaleY);
        ctx.stroke();
      }
    }

    // Draw landmark points
    if (showPoints) {
      const keyLandmarks = [
        LM.NOSE,
        LM.LEFT_SHOULDER,
        LM.RIGHT_SHOULDER,
        LM.LEFT_ELBOW,
        LM.RIGHT_ELBOW,
        LM.LEFT_WRIST,
        LM.RIGHT_WRIST,
        LM.LEFT_HIP,
        LM.RIGHT_HIP,
      ];

      for (const idx of keyLandmarks) {
        const lm = getLandmark(landmarks, idx);
        if (lm.visibility < 0.5) continue;

        const x = lm.x * scaleX;
        const y = lm.y * scaleY;

        // Outer glow
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.fillStyle = `${secondaryColor}40`; // 25% opacity
        ctx.fill();

        // Inner point
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fillStyle = secondaryColor;
        ctx.fill();
      }
    }
  }, [landmarks, width, height, showConnections, showPoints, primaryColor, secondaryColor]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="absolute inset-0 pointer-events-none"
      style={{ width: '100%', height: '100%' }}
    />
  );
});
