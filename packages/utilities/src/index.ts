export { noteLengthToMS } from './noteLengthToMS.ts';
export { SimplePlayer } from './SimplePlayer.ts';

export function choose<T>(values: T[]): T {
  if (!values.length) {
    throw new Error("choose() requires a non empty array");
  }
  const idx = Math.floor(Math.random() * values.length);
  return values[idx]!;
}

// skew: -100 -> always false, 0 -> 50/50, 100 -> always true
export function toss(skew: number = 0): boolean {
  if (skew <= -100) return false;
  if (skew >= 100) return true;

  // map [-100, 100] to [0, 1]
  const pTrue = (skew + 100) / 200;
  return Math.random() < pTrue;
}

// randInt(5)        -> 0..5
// randInt(4, 8)     -> 4..8
// randInt(-8, 2)    -> -8..2
// randInt(2, -8)    -> -8..2
export function randInt(a: number, b?: number): number {
  let min: number;
  let max: number;

  if (b === undefined) {
    min = 0;
    max = a;
  } else {
    min = Math.min(a, b);
    max = Math.max(a, b);
  }

  if (!Number.isInteger(min) || !Number.isInteger(max)) {
    throw new Error("randInt() bounds must be integers");
  }

  const span = max - min + 1;
  return min + Math.floor(Math.random() * span);
}

// randFloat(5)       -> [0, 5)
// randFloat(4, 8)    -> [4, 8)
// randFloat(-8, 2)   -> [-8, 2)
// randFloat(2, -8)   -> [-8, 2)
export function randFloat(a: number, b?: number): number {
  let min: number;
  let max: number;

  if (b === undefined) {
    min = 0;
    max = a;
  } else {
    min = Math.min(a, b);
    max = Math.max(a, b);
  }

  const span = max - min;
  return min + Math.random() * span;
}

// p in [0, 1]
export function prob(p: number): boolean {
  if (p <= 0) return false;
  if (p >= 1) return true;
  return Math.random() < p;
}

export function wchoose<T>(values: T[], weights: number[]): T {
  if (values.length === 0 || values.length !== weights.length) {
    throw new Error("wchoose() needs same-length values and weights");
  }

  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) {
    throw new Error("wchoose() needs positive weights");
  }

  const r = Math.random() * total;
  let acc = 0;
  for (let i = 0; i < values.length; i++) {
    acc += weights[i]!;
    if (r < acc) return values[i]!;
  }
  return values[values.length - 1]!;
}

export function shuffle<T>(values: T[]): T[] {
  const arr = [...values];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

export function pickN<T>(values: T[], n: number): T[] {
  if (n <= 0) return [];
  if (n >= values.length) return [...values];
  return shuffle(values).slice(0, n);
}

export function white(min: number, max: number): number {
  if (min > max) [min, max] = [max, min];
  return min + Math.random() * (max - min);
}

export function expRand(min: number, max: number): number {
  if (min <= 0 || max <= 0) {
    throw new Error("expRand needs positive min and max");
  }
  if (min > max) [min, max] = [max, min];

  const r = Math.random(); // 0..1
  const logMin = Math.log(min);
  const logMax = Math.log(max);
  const v = Math.exp(logMin + r * (logMax - logMin));
  return v;
}

export function gauss(mean: number, stdDev: number): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  const mag = Math.sqrt(-2.0 * Math.log(u));
  const z0 = mag * Math.cos(2.0 * Math.PI * v);
  return mean + z0 * stdDev;
}

export function drunkWalk(
  current: number,
  step: number,
  min: number,
  max: number
): number {
  if (min > max) [min, max] = [max, min];

  const dir = Math.random() < 0.5 ? -1 : 1;
  let next = current + dir * step;

  if (next < min) next = min;
  if (next > max) next = max;

  return next;
}

export function jitter(value: number, amount: number): number {
  const offset = (Math.random() * 2 - 1) * amount; // [-amount, amount]
  return value + offset;
}

export function wrapIndex(length: number, index: number): number {
  if (length <= 0) return 0;
  return ((index % length) + length) % length;
}

// patterns.ts

// Random walker: Brownian style between min and max
export function makeWalker(
  start: number,
  step: number,
  min: number,
  max: number
) {
  if (min > max) [min, max] = [max, min];
  let current = Math.min(max, Math.max(min, start));

  return {
    get value() {
      return current;
    },
    next(): number {
      const dir = Math.random() < 0.5 ? -1 : 1;
      let next = current + dir * step;
      if (next < min) next = min;
      if (next > max) next = max;
      current = next;
      return current;
    },
    reset(value: number) {
      current = Math.min(max, Math.max(min, value));
    },
  };
}

// Probability gate: returns true with probability p each step
export function makeProbGate(initialP: number) {
  let p = clamp01(initialP);

  return {
    get probability() {
      return p;
    },
    setProbability(nextP: number) {
      p = clamp01(nextP);
    },
    next(): boolean {
      if (p <= 0) return false;
      if (p >= 1) return true;
      return Math.random() < p;
    },
  };
}

function clamp01(v: number) {
  if (v < 0) return 0;
  if (v > 1) return 1;
  return v;
}

// Euclidean rhythm generator
// steps: length of pattern
// pulses: number of hits
// rotation: rotate pattern by this many steps
export function makeEuclid(
  steps: number,
  pulses: number,
  rotation: number = 0
) {
  if (steps <= 0) {
    throw new Error("steps must be > 0");
  }
  if (pulses < 0) {
    throw new Error("pulses must be >= 0");
  }
  if (pulses > steps) {
    pulses = steps;
  }

  const pattern = buildEuclidPattern(steps, pulses);
  const rotated = rotatePattern(pattern, rotation);
  let idx = 0;

  return {
    get pattern() {
      return [...rotated];
    },
    reset() {
      idx = 0;
    },
    next(): boolean {
      const v = rotated[idx];
      idx = (idx + 1) % rotated.length;
      return v === 1;
    },
  };
}

// Simple Euclidean pattern builder (Bjorklund style, compact version)
function buildEuclidPattern(steps: number, pulses: number): number[] {
  if (pulses === 0) return Array(steps).fill(0);
  if (pulses === steps) return Array(steps).fill(1);

  const hits: number[][] = [];
  const rests: number[][] = [];

  for (let i = 0; i < pulses; i++) hits.push([1]);
  for (let i = 0; i < steps - pulses; i++) rests.push([0]);

  // Distribute rests into hits
  while (rests.length > 0) {
    for (let i = 0; i < hits.length && rests.length > 0; i++) {
      hits[i] = hits[i].concat(rests.shift()!);
    }
  }

  return hits.flat();
}

function rotatePattern(pattern: number[], rotation: number): number[] {
  const len = pattern.length;
  if (len === 0) return [];
  const rot = ((rotation % len) + len) % len;
  if (rot === 0) return pattern.slice();
  return pattern.slice(rot).concat(pattern.slice(0, rot));
}

export function mapRange(
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number
) {
  const inRange = inMax - inMin;
  const outRange = outMax - outMin;

  return (value: number) => {
    // normalize input to 0..1
    let t = (value - inMin) / inRange;

    // clamp t
    if (t < 0) t = 0;
    if (t > 1) t = 1;

    // scale to output range
    return outMin + t * outRange;
  };
}

export function fill<T = number>(arrayLength: number, fillWith?: T): T[] {
  return Array.from({ length: arrayLength }, (_, i) =>
    fillWith === undefined ? (i as unknown as T) : fillWith
  );
}
// utils/every.ts

const everyState: Record<string, number> = {}

export function every(key: string, pattern: (number | boolean)[]) {
  const len = pattern.length
  if (!everyState[key]) everyState[key] = 0

  const i = everyState[key] % len
  const fire = Boolean(pattern[i])

  everyState[key]++
  return fire
}
