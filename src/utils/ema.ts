// Exponential Moving Average smoothing utilities
// Prevents UI twitching from noisy pose data

export class EMAFilter {
  private alpha: number;
  private value: number | null = null;

  constructor(alpha: number = 0.3) {
    // Alpha controls smoothing: lower = smoother but more lag
    // 0.3 is good balance for 30fps
    this.alpha = Math.max(0, Math.min(1, alpha));
  }

  update(newValue: number): number {
    if (this.value === null) {
      this.value = newValue;
    } else {
      this.value = this.alpha * newValue + (1 - this.alpha) * this.value;
    }
    return this.value;
  }

  getValue(): number | null {
    return this.value;
  }

  reset(): void {
    this.value = null;
  }
}

// EMA filter for 3D landmarks
export class LandmarkEMAFilter {
  private xFilter: EMAFilter;
  private yFilter: EMAFilter;
  private zFilter: EMAFilter;
  private visibilityFilter: EMAFilter;

  constructor(alpha: number = 0.3) {
    this.xFilter = new EMAFilter(alpha);
    this.yFilter = new EMAFilter(alpha);
    this.zFilter = new EMAFilter(alpha);
    this.visibilityFilter = new EMAFilter(alpha);
  }

  update(x: number, y: number, z: number, visibility: number): {
    x: number;
    y: number;
    z: number;
    visibility: number;
  } {
    return {
      x: this.xFilter.update(x),
      y: this.yFilter.update(y),
      z: this.zFilter.update(z),
      visibility: this.visibilityFilter.update(visibility),
    };
  }

  reset(): void {
    this.xFilter.reset();
    this.yFilter.reset();
    this.zFilter.reset();
    this.visibilityFilter.reset();
  }
}

// Batch filter for all 33 landmarks
export class PoseEMAFilter {
  private filters: LandmarkEMAFilter[];
  private numLandmarks: number;

  constructor(numLandmarks: number = 33, alpha: number = 0.3) {
    this.numLandmarks = numLandmarks;
    this.filters = Array(numLandmarks)
      .fill(null)
      .map(() => new LandmarkEMAFilter(alpha));
  }

  // Input: Float32Array of [x, y, z, visibility] * numLandmarks
  // Output: Smoothed Float32Array
  update(rawLandmarks: Float32Array): Float32Array {
    const smoothed = new Float32Array(rawLandmarks.length);

    for (let i = 0; i < this.numLandmarks; i++) {
      const baseIdx = i * 4;
      const result = this.filters[i].update(
        rawLandmarks[baseIdx],
        rawLandmarks[baseIdx + 1],
        rawLandmarks[baseIdx + 2],
        rawLandmarks[baseIdx + 3]
      );

      smoothed[baseIdx] = result.x;
      smoothed[baseIdx + 1] = result.y;
      smoothed[baseIdx + 2] = result.z;
      smoothed[baseIdx + 3] = result.visibility;
    }

    return smoothed;
  }

  reset(): void {
    this.filters.forEach((f) => f.reset());
  }
}

// Metric EMA filter with configurable alpha per metric
export class MetricsEMAFilter {
  private filters: Map<string, EMAFilter>;
  private defaultAlpha: number;

  constructor(defaultAlpha: number = 0.2) {
    this.filters = new Map();
    this.defaultAlpha = defaultAlpha;
  }

  update(metricName: string, value: number, alpha?: number): number {
    if (!this.filters.has(metricName)) {
      this.filters.set(metricName, new EMAFilter(alpha ?? this.defaultAlpha));
    }
    return this.filters.get(metricName)!.update(value);
  }

  reset(): void {
    this.filters.clear();
  }
}

// Sliding window variance calculator for stability metrics
export class SlidingWindowVariance {
  private values: number[] = [];
  private windowSize: number;

  constructor(windowSize: number = 60) {
    // 60 frames = 2 seconds at 30fps
    this.windowSize = windowSize;
  }

  add(value: number): number {
    this.values.push(value);
    if (this.values.length > this.windowSize) {
      this.values.shift();
    }
    return this.getVariance();
  }

  getVariance(): number {
    if (this.values.length < 2) return 0;

    const mean = this.values.reduce((a, b) => a + b, 0) / this.values.length;
    const squaredDiffs = this.values.map((v) => Math.pow(v - mean, 2));
    return squaredDiffs.reduce((a, b) => a + b, 0) / this.values.length;
  }

  getRMS(): number {
    return Math.sqrt(this.getVariance());
  }

  reset(): void {
    this.values = [];
  }
}
