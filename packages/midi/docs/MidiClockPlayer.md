# MidiClockPlayer

`MidiClockPlayer` is a clock driven sequencer for Node.js.

It does not generate MIDI clock.  
It listens to an external MIDI clock (DAW or hardware) and lets you:

- Run simple patterns that lock to musical divisions
- Build songs from named sections and tracks
- Make sections and lengths change every time they play

Import:

```ts
import { MidiClockPlayer, StepCallback } from '@kryll/midi';
````

---

## Quick start

Create a player bound to a MIDI input:

```ts
const clockPlayer = new MidiClockPlayer('Ableton In', {
  virtual: false,
  monitor: true,
});
```

When Ableton or your hardware sends MIDI clock and transport:

* `start` resets and arms the timeline
* `clock` drives time
* `stop` halts playback

Everything below runs in sync with that clock.

---

## Simple patterns with `play`

Use `play` when you want a single pattern or callback tied directly to the clock.

### One callback every quarter note

```ts
clockPlayer.play(
  (state) => {
    console.log('Quarter note', state.tick, 'bpm', state.bpm);
  },
  '1/4'
);
```

This runs the callback once per quarter note.

### Four step pattern on sixteenths

```ts
const pattern: StepCallback[] = [
  (s) => console.log('step 0'),
  null,
  (s) => console.log('step 2'),
  null,
];

clockPlayer.play(pattern, '1/16');
```

* `null` means “no event on this step”
* Pattern loops by default

### Precount before the pattern starts

Wait two beats after MIDI start before the pattern begins.

```ts
// 2 quarter notes × 24 clocks per quarter = 48 ticks
clockPlayer.play(pattern, '1/16', {
  preCount: 48,
});
```

### Using timing info inside a callback

```ts
const callback: StepCallback = (state) => {
  if (state.isDownbeat) {
    console.log('Downbeat, bpm', state.bpm);
  }

  console.log({
    tick: state.tick,
    index: state.index,
    position: state.position, // song position pointer if present
  });
};

clockPlayer.play(callback, '1/16');
```

Use `play` for:

* Metronomes
* Clock synced modulation or CC emitters
* Simple drum or arpeggiator style loops
* Timing bridges into other systems

---

## Song based sequencing with `song`

The `song` API sits on top of `play`.

It adds:

* Named sections
* Tracks inside each section
* Per section length rules
* Patterns and lengths that can change each time the section plays
* Loop and one shot behavior for sections or sequences of sections
* Track mute and solo

Basic shape:

```ts
const song = clockPlayer.song(
  {
    sectionName: {
      tracks: {
        trackName: StepCallback[] | (() => StepCallback[]),
        // more tracks...
      },
      length?: number | string | (() => number | string)
    },
    // more sections...
  },
  '1/16',
  {
    loop: true,
  }
);
```

Then:

```ts
song.play('sectionName');
```

or

```ts
song.play(['intro', 'verse', 'chorus']);
```

---

## Sections and tracks

Each section has a `tracks` object.
Each key is a track name.
Each value is either:

* A fixed sequence `StepCallback[]`
* A function `() => StepCallback[]` that builds a sequence when the section starts

Example:

```ts
const hats: StepCallback[] = [hatLow, hatHigh, hatLow, hatHigh];

const song = clockPlayer.song(
  {
    one: {
      tracks: {
        hats,                    // fixed pattern
      },
      length: 8,                 // 8 steps
    },

    hits: {
      tracks: {
        synth: () => {
          const pattern = choose([
            [null, playChord, null, null],
            [null, playChord, playChord, null],
            [null, null, null, null, null, null, playChord, null, null, null, null, null],
          ]);
          console.log('synth pattern', pattern);
          return pattern;
        },
        hats,                    // reused fixed pattern
      },
      // no length: will use the longest realized track for this entry
    },
  },
  '1/16',
  { loop: true }
);
```

Every time section `"hits"` is entered:

* The `synth` function runs again
* A new pattern can be chosen
* The section length recalculates from the current tracks

This gives time variable and pattern variable behavior per section entry.

---

## Section length behavior

`length` is optional on a section.
It controls how many **steps** that section plays before the song moves on.

You can use three forms.

### 1. Fixed number

```ts
length: 16  // 16 steps of the section’s division
```

### 2. Track based string `"trackName:multiplier"`

```ts
length: 'hats:3'
```

* Uses the length of `tracks.hats`
* Multiplies it by 3
* If `hats` has 4 steps, section length is 12

If the named track does not exist or is empty, the section falls back to the longest track.

### 3. Function that returns number or `"track:multiplier"`

```ts
length: () => choose([4, 8, 16])
```

or

```ts
length: () => 'hats:2'
```

This function runs **each time the section is entered**.
So the same section can have a different duration on each pass.

### 4. No `length` provided

If `length` is omitted, the section uses the length of the **longest track** in that section for that specific entry.

This works with dynamic tracks as well.
If a track is defined as a function, that function is evaluated when the section starts, and the section length is computed from the resulting arrays.

---

## Example: song with dynamic pattern and dynamic length

```ts
const hatRytm: StepCallback[] = [hatLow, hatHigh, hatLow, hatHigh];

const song = clockPlayer.song(
  {
    one: {
      tracks: {
        hats: hatRytm,
      },
      length: 4,
    },

    hits: {
      tracks: {
        synth: () => {
          const pattern = choose([
            [null, playChord, null, null],
            [null, playChord, playChord, null],
            [null, null, null, null, null, null, playChord, null, null, null, null, null],
          ]);
          console.log('new synth pattern', pattern);
          return pattern;
        },
        hats: hatRytm,
      },
      // no length: uses the longest track for this hit
    },

    two: {
      tracks: {
        blank: [],
      },
      length: () => {
        const v = choose([4, 8]);
        console.log('two length re evaluated', v);
        return v;
      },
    },
  },
  '1/16',
  { loop: true }
);

song.play(['one', 'hits', 'two']);
```

Playback order in a loop:

* Enter `one`

  * 4 steps, fixed
* Enter `hits`

  * pick a synth pattern
  * length based on that pattern and `hats`
* Enter `two`

  * `length` function runs and chooses 4 or 8
* Loop back

  * `one` again, still always 4
  * `hits` builds a new pattern and length again
  * `two` picks another length again

Everything stays locked to incoming MIDI clock.

---

## Controlling playback

The `song` call returns a `MidiClockSong` controller.

### `play`

```ts
song.play(sectionOrSequence?: S | S[], on?: 'BAR' | 'TICK', playback?: 'ONCE' | 'LOOP' | number);
```

* `sectionOrSequence`

  * a single section name
  * or an array of section names in order
  * or omitted to just arm the clock and run nothing yet
* `on`

  * `'TICK'` starts on next step
  * `'BAR'` starts on next bar boundary (based on `timeSignature` in options)
* `playback`

  * `'ONCE'` play one time
  * `'LOOP'` loop forever
  * `number` play this many cycles, then stop

Examples:

```ts
// play intro, starting on next tick, once
song.play('intro', 'TICK', 'ONCE');

// play verse→chorus repeatedly, switching on bar boundaries
song.play(['verse', 'chorus'], 'BAR', 'LOOP');

// arm playback with no section yet (can use next later)
song.play();
```

### `next`

```ts
song.next(sectionOrSequence: S | S[], on?: 'BAR' | 'TICK', playback?: 'ONCE' | 'LOOP' | number);
```

Schedules the next section or sequence after the current one finishes.

```ts
// after current section, play chorus three times
song.next('chorus', 'BAR', 3);

// after current sequence, go into bridge → chorus loop
song.next(['bridge', 'chorus'], 'BAR', 'LOOP');
```

If a `playback` limit is in progress and you call `next`, `next` wins and takes over.

### `stop`

```ts
song.stop(on?: 'BAR' | 'TICK' | 'NOW');
```

Examples:

```ts
song.stop('NOW');  // stop immediately
song.stop('BAR');  // stop at end of current bar
```

### `restart`

```ts
song.restart(on?: 'BAR' | 'TICK');
```

Restarts from the beginning of the current configuration:

* In sequence mode: goes back to the start of the current sequence
* In single section mode: restarts that section

---

## Section callbacks

You can listen for section changes.

```ts
song.onSectionChange((section, prev, state) => {
  console.log('section changed from', prev, 'to', section, 'at tick', state.tick);
});
```

---

## Editing sections at runtime

You can add or change sections while the clock is running.

### `add`

```ts
song.add({
  newPart: {
    tracks: {
      hats: [hatLow, hatHigh],
      bass: [bassNote, null, bassNote, null],
    },
    length: 'bass:2',
  },
});
```

### `addSection`

Convenience for a simple one track section:

```ts
song.addSection('oneShot', (state) => {
  playImpact(state);
});
```

Internally this is stored as:

```ts
tracks: { default: [callback] }
```

---

## Editing a specific section: `section(name)`

```ts
const sec = song.section('hits');

// add a track
sec.add('ghost', [null, ghostHit, null, null]);

// update an existing track
sec.update('synth', [null, playChord, playChord, null]);

// remove a track
sec.remove('ghost');

// inspect realized tracks as arrays
console.log(sec.list());

// get a single track’s array
const hats = sec.get('hats');
```

`list` and `get` show the current realized pattern for that section name, using the same resolution logic that runs when a section starts.

---

## Track level mute and solo

Tracks come from your `tracks` keys:

```ts
{
  beat: {
    tracks: {
      kick:  [...],
      hats:  [...],
      bass:  [...],
    }
  }
}
```

### Mute

```ts
song.track('hats').mute(true);        // mute now
song.track('hats').mute(false, 'BAR'); // unmute on next bar
```

### Solo

```ts
song.track('kick').solo(true);        // solo kick now
song.track('kick').solo(false, 'BAR'); // unsolo kick on next bar
```

Solo logic:

* If any track is soloed, only soloed tracks play
* If no solos are active, mute states are used
* If a section does not have that track, that track simply does nothing in that section

### List all tracks

```ts
console.log(song.listTracks());
```

Example result:

```ts
[
  { name: 'hats', sections: ['one', 'hits'], mute: false, solo: false },
  { name: 'synth', sections: ['hits'],       mute: false, solo: false },
  { name: 'blank', sections: ['two'],        mute: false, solo: false },
]
```

---

## When to use `play` vs `song`

Use `play` when:

* You need a single pattern or callback
* You are building a tool that reacts to clock but does not have song structure
* You want a simple loop, metronome, or generator

Use `song` when:

* You want named musical sections
* You want to arrange sections into sequences
* You want per section and per track behavior
* You need dynamic patterns and lengths that change per pass
* You want mute / solo and bar aligned transitions

Both stay locked to the same external MIDI clock and share the same timing model.