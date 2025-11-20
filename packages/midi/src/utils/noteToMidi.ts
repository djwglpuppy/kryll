// Build 88-key map: A0 (21) to C8 (108)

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

export const SHARP_TO_FLAT = {
  "C#": "Db",
  "D#": "Eb",
  "F#": "Gb",
  "G#": "Ab",
  "A#": "Bb",
} as const;

export const FLAT_ALIAS_NAMES = [
  "Df",
  "Ef",
  "Gf",
  "Af",
  "Bf",
] as const;

// Type-level note constraints

type SharpName = (typeof SHARP_NAMES)[number];
type FlatName = (typeof SHARP_TO_FLAT)[keyof typeof SHARP_TO_FLAT];
type FlatAliasName = (typeof FLAT_ALIAS_NAMES)[number];

// Bare note name without octave, e.g. "C", "Db", "Bf"
export type NoteName = SharpName | FlatName | FlatAliasName;

// Full note key with octave, e.g. "C4", "Db3", "Bf5"
export type NoteKey = `${NoteName}${number}`;

// Map from "C4", "Db3", "Bf5" etc to MIDI numbers
export const NOTE_NAME_TO_MIDI: Record<string, number> = (() => {
  const map: Record<string, number> = {};

  for (let midi = 21; midi <= 108; midi++) {
    const nameIndex = midi % 12;
    const sharpName = SHARP_NAMES[nameIndex];
    const octave = Math.floor(midi / 12) - 1;

    // Sharp name
    const sharpKey = `${sharpName}${octave}`;
    map[sharpKey] = midi;

    // Flat alias from sharp name
    const flatName = SHARP_TO_FLAT[sharpName as keyof typeof SHARP_TO_FLAT];
    if (flatName) {
      const flatKey = `${flatName}${octave}`;
      map[flatKey] = midi;

      // "Bf" style alias, e.g. "Bb4" -> "Bf4"
      const flatFKey = flatKey.replace(/^([A-G])b/, "$1f");
      map[flatFKey] = midi;
    }
  }

  return map;
})();

// -------------------------------------------------------
// noteToMidi("Db", 4) / noteToMidi("Bf", 3)
// -------------------------------------------------------

export default function noteToMidi(note: NoteName, octave: number = 4): number {
  let n = `${note}${octave}`.trim();

  // Normalize "Bf4" -> "Bb4" before lookup
  n = n.replace(/^([A-Ga-g])f(-?\d+)$/, (_, p1: string, p2: string) => {
    return `${p1}b${p2}`;
  });

  // Validate and normalize case/accidental
  const match = /^([A-Ga-g])(#|b)?(-?\d+)$/.exec(n);
  if (!match) {
    throw new Error("Bad");
  }

  const [, letterRaw, accidental = "", octaveRaw] = match;
  const letter = letterRaw.toUpperCase();
  const acc = accidental === "#" ? "#" : accidental === "b" ? "b" : "";
  const normalized = `${letter}${acc}${octaveRaw}`;

  const midi = NOTE_NAME_TO_MIDI[normalized];
  if (midi === undefined) {
    throw new Error(`Note out of range or unknown: "${normalized}"`);
  }

  return midi;
}
