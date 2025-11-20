// Diatonic scale intervals in semitones relative to the root
// All arrays are ascending and values are in [0, 11]
const SCALE_INTERVALS = {
  ionian:      [0, 2, 4, 5, 7, 9, 11],
  dorian:      [0, 2, 3, 5, 7, 9, 10],
  phrygian:    [0, 1, 3, 5, 7, 8, 10],
  lydian:      [0, 2, 4, 6, 7, 9, 11],
  mixolydian:  [0, 2, 4, 5, 7, 9, 10],
  aeolian:     [0, 2, 3, 5, 7, 8, 10],
  locrian:     [0, 1, 3, 5, 6, 8, 10],
} as const;

type CanonicalScaleName = keyof typeof SCALE_INTERVALS;

export type ScaleName =
  | "ionian"
  | "major"
  | "aeolian"
  | "aolian"
  | "minor"
  | "min"
  | "dorian"
  | "phrygian"
  | "lydian"
  | "mixolydian"
  | "locrian";

const SCALE_ALIAS_MAP: Record<ScaleName, CanonicalScaleName> = {
  ionian: "ionian",
  major: "ionian",

  aeolian: "aeolian",
  aolian: "aeolian",
  minor: "aeolian",
  min: "aeolian",

  dorian: "dorian",
  phrygian: "phrygian",
  lydian: "lydian",
  mixolydian: "mixolydian",
  locrian: "locrian",
};

// Pentatonic forms
const MAJOR_PENT = [0, 2, 4, 7, 9] as const;
const MINOR_PENT = [0, 3, 5, 7, 10] as const;

function isMajorFamily(scale: CanonicalScaleName): boolean {
  return scale === "ionian" || scale === "lydian" || scale === "mixolydian";
}

function isMinorFamily(scale: CanonicalScaleName): boolean {
  return (
    scale === "aeolian" ||
    scale === "dorian" ||
    scale === "phrygian" ||
    scale === "locrian"
  );
}

function getScaleIntervals(
  scale: ScaleName,
  pentatonic: boolean
): readonly number[] {
  const canonical = SCALE_ALIAS_MAP[scale];
  if (!canonical) {
    throw new Error(`Unknown scale "${scale}"`);
  }

  if (!pentatonic) {
    return SCALE_INTERVALS[canonical] as readonly number[];
  }

  if (isMajorFamily(canonical)) return MAJOR_PENT as readonly number[];
  if (isMinorFamily(canonical)) return MINOR_PENT as readonly number[];

  return SCALE_INTERVALS[canonical] as readonly number[];
}

// Safe modulo
function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

// Note name helpers

export const SHARP_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

export const FLAT_TO_SHARP = {
  Db: "C#",
  Eb: "D#",
  Gb: "F#",
  Ab: "G#",
  Bb: "A#",
} as const;

type SharpName = (typeof SHARP_NAMES)[number];
type FlatName = keyof typeof FLAT_TO_SHARP;

export type RootNoteName = SharpName | FlatName;

function normalizeNoteName(name: RootNoteName): SharpName {
  const sharp =
    FLAT_TO_SHARP[name as FlatName] ??
    (name as SharpName);

  if (!SHARP_NAMES.includes(sharp as SharpName)) {
    throw new Error(`Invalid normalized note "${name}"`);
  }

  return sharp as SharpName;
}

export function noteNameToPitchClass(name: RootNoteName): number {
  const normalized = normalizeNoteName(name);
  return SHARP_NAMES.indexOf(normalized);
}

/**
 * snapToScale
 *
 * Treats `index` as a semitone index (for example MIDI note number).
 * `rootNoteName` defines the tonic pitch class by note name ("C", "Db", etc).
 *
 * Returned function:
 *   fn(index) -> snapped index (same units as input)
 */
export function snapToScale(
  rootNoteName: RootNoteName,
  scale: ScaleName,
  pentatonic: boolean = false
) {
  const intervals = getScaleIntervals(scale, pentatonic); // readonly number[]
  const rootPc = noteNameToPitchClass(rootNoteName);

  return (index: number): number => {
    let n = index;

    for (;;) {
      const rel = mod(n - rootPc, 12);
      if (intervals.includes(rel)) {
        return n;
      }
      n -= 1;
    }
  };
}

/**
 * scaleNotesByInterval
 *
 * Create a function that maps a scale degree offset and target octave
 * to a MIDI note in the given scale.
 *
 * - `rootNoteName` is the tonic name ("C", "Db", "F#", etc).
 * - `scale` is the mode ("min", "minor", "dorian", etc).
 * - `pentatonic` optionally reduces the mode to its pentatonic form.
 *
 * Returned function:
 *   fn(degreeOffset, targetOctave) -> MIDI note
 */
export function scaleNotesByInterval(
  rootNoteName: RootNoteName,
  scale: ScaleName,
  pentatonic: boolean = false
) {
  const intervals = getScaleIntervals(scale, pentatonic); // readonly number[]
  const stepsPerOctave = intervals.length;

  if (stepsPerOctave === 0) {
    throw new Error("scaleNotesByInterval: scale has no intervals");
  }

  const rootPc = noteNameToPitchClass(rootNoteName);

  function degreeToSemitones(degree: number): number {
    const L = stepsPerOctave;
    const wrapped = mod(degree, L);
    const octDelta = Math.floor((degree - wrapped) / L);
    return intervals[wrapped] + 12 * octDelta;
  }

  return (degreeOffset: number, targetOctave: number): number => {
    const rootAtTarget = (targetOctave + 1) * 12 + rootPc;
    const semitoneOffset = degreeToSemitones(degreeOffset);
    return rootAtTarget + semitoneOffset;
  };
}
