export type NoteLength =
  // long values
  | "2/1"
  | "3/1"
  | "4/1"
  | "8/1"
  | "12/1"
  | "16/1"
  | "32/1"
  | "48/1"
  | "64/1"

  // straight common notes
  | "1/1"
  | "1/2"
  | "1/4"
  | "1/8"
  | "1/16"
  | "1/32"
  | "1/64"

  // dotted
  | "1/2 dotted"
  | "1/4 dotted"
  | "1/8 dotted"
  | "1/16 dotted"

  // triplets
  | "1/4 triplet"
  | "1/8 triplet"
  | "1/16 triplet";

const NOTE_MULTIPLIERS: Record<NoteLength, number> = {
  // long values (relative to quarter note)
  "2/1": 8,       // two whole notes
  "3/1": 12,
  "4/1": 16,
  "8/1": 32,
  "12/1": 48,
  "16/1": 64,
  "32/1": 128,
  "48/1": 192,
  "64/1": 256,

  // base values
  "1/1": 4,
  "1/2": 2,
  "1/4": 1,
  "1/8": 0.5,
  "1/16": 0.25,
  "1/32": 0.125,
  "1/64": 0.0625,

  // dotted (1.5x)
  "1/2 dotted": 2 * 1.5,
  "1/4 dotted": 1 * 1.5,
  "1/8 dotted": 0.5 * 1.5,
  "1/16 dotted": 0.25 * 1.5,

  // triplets (2/3 of the base duration)
  "1/4 triplet": 1 * (2 / 3),
  "1/8 triplet": 0.5 * (2 / 3),
  "1/16 triplet": 0.25 * (2 / 3),
};

/**
 * noteLengthToMS
 *
 * bpm: quarter notes per minute
 * note: symbolic note duration
 */
export function noteLengthToMS(bpm: number, note: NoteLength): number {
  if (bpm <= 0) {
    throw new Error("bpm must be > 0");
  }

  const mult = NOTE_MULTIPLIERS[note];
  if (mult === undefined) {
    throw new Error(`Unsupported note length "${note}"`);
  }

  const quarterMs = 60000 / bpm;
  return quarterMs * mult;
}
