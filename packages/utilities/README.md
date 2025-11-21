# @kryll/utilities

Utility functions for generative and random processes.
Designed for music tools, pattern generation, time based sequencing, and general creative coding.

Import:

```ts
import * as U from "@kryll/utilities";
```

This package contains:

* basic random helpers
* weighted choices and probability tools
* Brownian style walkers and Euclidean rhythms
* note length timing helpers
* a stable musical clock (`SimplePlayer`)
* small utilities for jittering, wrapping, and shuffling

---

## Overview

The package includes six categories of tools.

1. Basic Random Tools
2. Noise and Distribution Helpers
3. Utility Helpers
4. Pattern Generators
5. Note Length Utilities
6. SimplePlayer: stable musical clock and sequencer

Each section below has descriptions and TypeScript examples.

---

# 1. Basic Random Tools

These are small helpers you will use all the time for generative work.

---

## `choose(values)`

Pick one random item from a non empty array.

**Signature**

```ts
choose<T>(values: T[]): T;
```

**Behavior**

* Throws if the array is empty.
* Returns one of the existing items with equal probability.

**Examples**

```ts
const color = U.choose(["red", "green", "blue"]);

const root = U.choose([48, 50, 52, 53]); // MIDI roots

const pattern = U.choose<"kicks" | "hats" | "snares">([
  "kicks",
  "hats",
  "snares",
]);
```

---

## `toss(skew)`

Coin toss that can be biased.

**Signature**

```ts
toss(skew?: number): boolean;
```

**Behavior**

* `skew <= -100` always false
* `skew = 0` 50 percent chance
* `skew >= 100` always true
* Values in between are mapped to a probability from 0 to 1

**Examples**

```ts
// About 50 percent chance
if (U.toss()) {
  triggerNote();
}

// Slight bias toward true
if (U.toss(20)) {
  addExtraLayer();
}

// Strong bias toward false
if (U.toss(-80)) {
  maybeDoSomething();
}
```

---

## `randInt(a, b?)`

Random integer within an inclusive range.

**Signature**

```ts
randInt(a: number, b?: number): number;
```

**Behavior**

* `randInt(5)` gives a random integer from 0 to 5 (inclusive).
* `randInt(4, 8)` gives 4 to 8.
* Order does not matter: `randInt(8, 4)` is the same as `randInt(4, 8)`.
* Bounds must be integers. Throws if bounds are not integers.

**Examples**

```ts
const index = U.randInt(3);      // 0..3
const octave = U.randInt(3, 5);  // 3..5

// Random MIDI note in a range
const note = U.randInt(48, 72);
```

---

## `randFloat(a, b?)`

Random floating point number within a range.

**Signature**

```ts
randFloat(a: number, b?: number): number;
```

**Behavior**

* `randFloat(5)` gives 0 <= x < 5
* `randFloat(4, 8)` gives 4 <= x < 8
* Order does not matter for a and b

**Examples**

```ts
const freq = U.randFloat(200, 2000);

const pan = U.randFloat(-1, 1);  // stereo pan

const amp = U.randFloat(0.1, 0.8);
```

---

## `prob(p)`

Probability helper.

**Signature**

```ts
prob(p: number): boolean;
```

**Behavior**

* `p <= 0` always false
* `p >= 1` always true
* Between 0 and 1 it is the direct probability

**Examples**

```ts
// 20 percent chance to fire a fill
if (U.prob(0.2)) {
  playFill();
}

// 5 percent chance to throw in a glitch
if (U.prob(0.05)) {
  glitch();
}
```

---

## `wchoose(values, weights)`

Weighted random choice.

**Signature**

```ts
wchoose<T>(values: T[], weights: number[]): T;
```

**Behavior**

* `values` and `weights` must have the same length.
* Weights must sum to a positive value.
* Higher weights make a value more likely.

**Examples**

```ts
const velocity = U.wchoose(
  [40, 60, 90],
  [0.2, 0.5, 0.3]
);

const rhythm = U.wchoose(
  ["1/8", "1/16", "1/4"],
  [1, 3, 0.5]
);
```

---

## `shuffle(values)`

Return a shuffled copy of an array.

**Signature**

```ts
shuffle<T>(values: T[]): T[];
```

**Behavior**

* Uses Fisher Yates shuffle.
* Does not modify the original array.

**Examples**

```ts
const order = U.shuffle([0, 1, 2, 3, 4, 5]);

const chord = [60, 64, 67, 71];
const randomVoicing = U.shuffle(chord);
```

---

## `pickN(values, n)`

Pick `n` unique items from an array.

**Signature**

```ts
pickN<T>(values: T[], n: number): T[];
```

**Behavior**

* If `n <= 0`, returns an empty array.
* If `n >= values.length`, returns a shallow copy of `values`.
* Internally shuffles and slices.

**Examples**

```ts
const notes = [60, 62, 64, 65, 67, 69, 71];
const triad = U.pickN(notes, 3);

const sampleSet = ["a.wav", "b.wav", "c.wav", "d.wav"];
const chosen = U.pickN(sampleSet, 2);
```

---

# 2. Noise and Distribution Helpers

These shape randomness into more musical forms.

---

## `white(min, max)`

Uniform random float between min and max.

```ts
white(min: number, max: number): number;
```

**Examples**

```ts
const cutoff = U.white(200, 5000);
const lfoPhase = U.white(0, Math.PI * 2);
```

---

## `expRand(min, max)`

Random value with an exponential distribution.

**Signature**

```ts
expRand(min: number, max: number): number;
```

**Behavior**

* `min` and `max` must be positive.
* Values cluster toward the lower range, good for frequencies or delays on a log scale.

**Examples**

```ts
// More short delays than long ones
const delayMs = U.expRand(10, 2000);

// More low frequencies than high
const freq = U.expRand(50, 8000);
```

---

## `gauss(mean, stdDev)`

Gaussian (normal) distribution.

**Signature**

```ts
gauss(mean: number, stdDev: number): number;
```

**Behavior**

* Uses Box Muller transform.
* Values cluster near `mean`, with spread controlled by `stdDev`.

**Examples**

```ts
// Velocities around 80 with some variation
const velocity = Math.round(U.gauss(80, 10));

// Pan around center
const pan = U.gauss(0, 0.2); // -1..1 range recommended clamp
```

---

## `drunkWalk(current, step, min, max)`

Simple random walk step.

**Signature**

```ts
drunkWalk(current: number, step: number, min: number, max: number): number;
```

**Behavior**

* Randomly adds or subtracts `step` from `current`.
* Clamps result between `min` and `max`.

**Examples**

```ts
let cutoff = 2000;

setInterval(() => {
  cutoff = U.drunkWalk(cutoff, 100, 300, 8000);
  setFilterCutoff(cutoff);
}, 50);
```

---

## `jitter(value, amount)`

Small random variation around a center value.

**Signature**

```ts
jitter(value: number, amount: number): number;
```

**Behavior**

* Returns `value + offset`, where `offset` is in `[-amount, amount]`.

**Examples**

```ts
const baseTime = 500;
const humanized = U.jitter(baseTime, 20);

const baseVelocity = 90;
const vel = Math.round(U.jitter(baseVelocity, 5));
```

---

# 3. Utility Helpers

---

## `wrapIndex(length, index)`

Wraps any integer index into `0..length - 1`.

**Signature**

```ts
wrapIndex(length: number, index: number): number;
```

**Behavior**

* Works with negative indexes.
* If `length <= 0`, returns 0.

**Examples**

```ts
const steps = ["A", "B", "C", "D"];

const i1 = U.wrapIndex(steps.length, -1); // 3
const i2 = U.wrapIndex(steps.length, 4);  // 0

const current = steps[U.wrapIndex(steps.length, index)];
```

---

# 4. Pattern Generators

These functions give you re usable pattern objects with simple APIs.

---

## `makeWalker(start, step, min, max)`

Brownian style numeric walker.

**Signature**

```ts
const w = U.makeWalker(start: number, step: number, min: number, max: number);
```

**API**

```ts
w.value;        // current value
w.next(): number;
w.reset(value: number): void;
```

**Behavior**

* On `next()` moves by `+step` or `-step` at random.
* Values are clamped between `min` and `max`.

**Example**

```ts
const walker = U.makeWalker(0, 0.1, -1, 1);

setInterval(() => {
  const v = walker.next();
  setPan(v);
}, 40);
```

---

## `makeProbGate(initialP)`

Probability gate with adjustable probability.

**Signature**

```ts
const gate = U.makeProbGate(initialP: number);
```

**API**

```ts
gate.probability;                // current probability
gate.setProbability(p: number);  // clamps to [0, 1]
gate.next(): boolean;            // returns true or false
```

**Examples**

```ts
const gate = U.makeProbGate(0.2);

for (let i = 0; i < 16; i++) {
  if (gate.next()) {
    triggerHat(i);
  }
}

// Later
gate.setProbability(0.5);
```

---

## `makeEuclid(steps, pulses, rotation?)`

Euclidean rhythm generator.

**Signature**

```ts
const e = U.makeEuclid(
  steps: number,
  pulses: number,
  rotation?: number
);
```

**API**

```ts
e.pattern;      // array of 0 and 1
e.reset(): void;
e.next(): boolean;
```

**Behavior**

* `steps` is the length of the pattern.
* `pulses` is how many hits.
* `rotation` rotates the pattern.
* `next()` walks through the pattern in a loop.

**Example**

```ts
const kickPattern = U.makeEuclid(16, 4, 0); // 4 hits in 16 steps

for (let step = 0; step < 16; step++) {
  if (kickPattern.next()) {
    triggerKick(step);
  }
}
```

---

# 5. Note Length Utilities

Convert symbolic musical note values into millisecond durations.

**Import**

```ts
import { noteLengthToMS, NoteLength } from "@kryll/utils";
```

---

## Supported Note Types

### Long values

Useful for long phrases and slow envelopes.

```
"2/1"
"3/1"
"4/1"
"8/1"
"12/1"
"16/1"
"32/1"
"48/1"
"64/1"
```

### Standard notes

```
"1/1"
"1/2"
"1/4"
"1/8"
"1/16"
"1/32"
"1/64"
```

### Dotted notes

```
"1/2 dotted"
"1/4 dotted"
"1/8 dotted"
"1/16 dotted"
```

### Triplets

```
"1/4 triplet"
"1/8 triplet"
"1/16 triplet"
```

---

## `noteLengthToMS(bpm, note)`

Convert a symbolic note length and BPM to milliseconds.

**Signature**

```ts
noteLengthToMS(bpm: number, note: NoteLength): number;
```

**Examples**

```ts
// Simple quarter at 120 BPM
const quarterMs = U.noteLengthToMS(120, "1/4");   // 500

// Dotted eighth delay time
const delayMs = U.noteLengthToMS(100, "1/8 dotted");

// Triplet feel
const hatInterval = U.noteLengthToMS(130, "1/8 triplet");

// Very long swell
const swellMs = U.noteLengthToMS(60, "16/1");
```

---

# 6. SimplePlayer: Stable Musical Clock and Sequencer

`SimplePlayer` is a simple clock for musical timing.
You specify a tempo, a tick length (like `"1/16"`), a time signature, and an optional loop length.
On every tick it calls your callback with position info such as bar starts and restarts.

It supports:

* real time tempo changes
* different tick lengths using `NoteLength`
* optional looping after N steps
* optional manual start, so you can wire it to transport or external control

**Import**

```ts
import { SimplePlayer } from "@kryll/utils";
```

---

## `SimplePlayerOptions`

```ts
interface SimplePlayerOptions {
  bpm: number;
  tickLength: NoteLength;
  timeSignature: "4/4" | "2/2" | "6/4" | "8/4" | "12/4" | "5/4";
  steps: number;          // 0 = no automatic reset
  manualStart?: boolean;  // true = do not auto start when calling play()
}
```

* `bpm`: tempo in beats per minute.
* `tickLength`: how often the callback fires, as a musical value (for example `"1/16"`).
* `timeSignature`: used to detect bar boundaries.
* `steps`: loop length in ticks. If `steps` is `0` the clock never loops on its own.
* `manualStart`:

  * `false` or omitted: `play()` stores the callback and starts the clock right away.
  * `true`: `play()` only stores the callback, you start the clock with `start()` or `resume()`.

---

## `RollData`

This object is passed into your callback on every tick.

```ts
interface RollData {
  index: number;     // current tick index within the loop
  onStart: number;   // 1 on the first tick after a start or restart, else 0
  onBar: number;     // 1 on bar boundaries, else 0
  onRestart: number; // 1 on the first tick after the loop resets, else 0
}
```

You can treat these flags as simple booleans (`if (onBar) { ... }`).

---

## Creating a SimplePlayer

Basic example:

```ts
const player = new SimplePlayer({
  bpm: 120,
  tickLength: "1/16",
  timeSignature: "4/4",
  steps: 0
});
```

Manual start example:

```ts
const player = new SimplePlayer({
  bpm: 120,
  tickLength: "1/16",
  timeSignature: "4/4",
  steps: 64,
  manualStart: true
});
```

---

## `play(callback)`

Register the callback.
By default this also starts the clock.

**Signature**

```ts
play(cb: (data: RollData) => void): void;
```

**Behavior**

* If `manualStart` is `false` or not set:

  * stores the callback
  * resets internal index
  * starts ticking immediately
* If `manualStart` is `true`:

  * stores the callback
  * does not start the clock
  * you must call `start()` or `resume()` later

**Example**

```ts
player.play(({ index, onStart, onBar, onRestart }) => {
  if (onStart) {
    console.log("Sequence started");
  }

  if (onRestart) {
    console.log("Loop restart");
  }

  if (onBar) {
    console.log("Bar start");
  }

  console.log("Tick index:", index);
});
```

---

## `start()`

Explicitly start the clock from the beginning.

**Signature**

```ts
start(): void;
```

**Behavior**

* Requires a callback to already be registered with `play()`.
* Resets `index` to `0` and sets `onStart = 1` on the first tick.
* Does nothing if already running.

**Example**

```ts
const player = new SimplePlayer({
  bpm: 120,
  tickLength: "1/16",
  timeSignature: "4/4",
  steps: 32,
  manualStart: true
});

player.play(({ index }) => {
  console.log("Tick", index);
});

// later, when ready to start:
player.start();
```

---

## `stop()`

Stop the clock.
No more ticks are scheduled until `start()` or `resume()` is called.

```ts
player.stop();
```

Use this when you want the transport stopped without losing position information (if you plan to call `resume()`).

---

## `reset()`

Reset internal state without starting or stopping the clock.

```ts
player.reset();
```

**Behavior**

* Sets `index` back to `0`.
* The next tick after a restart will have `onStart = 1`.
* Does not change `bpm`, `tickLength`, `timeSignature`, or `steps`.

Common use:

```ts
player.stop();
player.reset();
player.start();
```

---

## `resume()`

Resume the clock without resetting the index.
Useful for pause and continue behavior.

```ts
player.resume();
```

**Behavior**

* Requires a callback to have been set with `play()`.
* Does nothing if already running.
* Keeps `index` and bar position, so the next tick continues from where it left off.

---

## Live Tempo and Tick Changes

All timing fields can be changed while the player is running.
The scheduler adjusts from the next tick onward and keeps the clock steady.

```ts
player.bpm = 100;             // slow down
player.tickLength = "1/8";    // coarser ticks
player.timeSignature = "5/4"; // change bar length
player.steps = 64;            // loop every 64 ticks
player.manualStart = true;    // future play() calls will not auto start
```

You can drive these from UI, MIDI, OSC, or any other control source.

---

## Example: Step Sequencer

16 step pattern that loops each bar of 4/4, with 16th note ticks.

```ts
const seqPlayer = new SimplePlayer({
  bpm: 120,
  tickLength: "1/16",
  timeSignature: "4/4",
  steps: 16
});

const pattern = [
  1, 0, 0, 0,
  1, 0, 0, 0,
  1, 0, 0, 0,
  1, 0, 0, 0
];

seqPlayer.play(({ index, onBar }) => {
  const step = index % pattern.length;

  if (pattern[step]) {
    triggerKick();
  }

  if (onBar) {
    console.log("New bar");
  }
});
```

---

## Example: Manual Start Transport

Use `manualStart` to sync start with a button or external trigger.

```ts
const player = new SimplePlayer({
  bpm: 128,
  tickLength: "1/16",
  timeSignature: "4/4",
  steps: 0,
  manualStart: true
});

player.play(({ index }) => {
  const step = index % 16;
  if (step === 0) {
    console.log("Bar edge");
  }
  driveSequencer(step);
});

// later, called from UI or external event
function onPlayButton() {
  player.start();
}

function onStopButton() {
  player.stop();
}
```

---

## Example: Multiple Layers Using One Clock

Drive several rhythmic layers from one `SimplePlayer`.

```ts
const player = new SimplePlayer({
  bpm: 128,
  tickLength: "1/16",
  timeSignature: "4/4",
  steps: 0
});

player.play(({ index, onBar }) => {
  const step16 = index;
  const step8 = Math.floor(index / 2);
  const step4 = Math.floor(index / 4);

  // 16th hats
  if (step16 % 1 === 0) {
    triggerClosedHat();
  }

  // 8th snares
  if (step8 % 4 === 0) {
    triggerSnare();
  }

  // quarter kicks
  if (step4 % 4 === 0) {
    triggerKick();
  }

  if (onBar) {
    maybeChangePattern();
  }
});
```

---

## How the Clock Stays Stable

Internally the player:

* computes the ideal tick length from `bpm` and `tickLength`
* records the actual time of each tick
* subtracts the elapsed time from the ideal interval and uses the difference for the next `setTimeout`

This drift correction keeps the long running clock more stable than a simple fixed interval loop.


---

# Installation

```bash
npm install @kryll/utils
```

---

# License

MIT
