import {
    midiChord,
    noteToMidi,
    MidiOutput,
    getMidiInputs,
    MidiClockPlayer,
    StepCallback,
    snapToScale
} from '@kryll/midi';
import { Grid } from '@kryll/monome';
import { choose, randInt, toss, mapRange, fill, every } from '@kryll/utilities';

export async function main() {
    const grid = new Grid();
    await grid.connect();
    grid.reset();
    console.log('Dub Techno Enabled');

    const pad = new MidiOutput('VirtualMidi Kryll', { channel: 0 });
    const stabs = new MidiOutput('VirtualMidi Kryll', { channel: 1 });
    const hats = new MidiOutput('VirtualMidi Kryll', { channel: 2 });
    const blips = new MidiOutput('VirtualMidi Kryll', { channel: 3 });

    pad.kill();
    stabs.kill();
    hats.kill();

    const clockPlayer = new MidiClockPlayer('VirtualMidi Kryll');
    const padPlayer = new MidiClockPlayer('VirtualMidi Kryll');

    const dMinorScale = snapToScale('D', 'minor');
    const dMinorSeventhChords = [
        midiChord(noteToMidi('D', 4), 'm7', 0),
        midiChord(noteToMidi('D', 4), 'm7', 1),
        midiChord(noteToMidi('D', 3), 'm7', 2),
        midiChord(noteToMidi('D', 3 ), 'm7', 3),
        midiChord(noteToMidi('D', 4 ), 'm7', 3)
    ];

    const playStabChord: StepCallback = () => {
        stabs.note(choose(dMinorSeventhChords)).on(randInt(1, 30), 200, 10);
    };
    

    const hatRytm = [
        () => hats.note(60).on(10, 50),
        () => hats.note(60).on(90, 50),
        () => hats.note(60).on(60, 50),
        null,
        () => hats.note(60).on(20, 50),
    ];
    let tosser = -100;
    const bar = grid.addGridBar({
        dir: 'LEFT',
        touchStart(v) {
            this.value = v;
            tosser = Math.round(mapRange(1, 15, -100, 100)(v));
            console.log(tosser);
        },
        renderOnValueChange: true
    });

    // bar.value = 8;
    // bar.render();

    const blipPattern = fill(6).map(() => randInt(60, 85)).map((r) => {
        return () => toss(tosser) ? blips.note(dMinorScale(r)).on(randInt(2, 90), 100) : null;
    });

    const song = clockPlayer.song({
        one: {
            tracks: {
                hats: hatRytm,
                blippy: blipPattern
            },
            length: 8
        },
        hits: {
            tracks: {
                synth: () => {
                    return choose([
                        [null, playStabChord, null, null],
                        [null, playStabChord, playStabChord, null],
                        [null, null, playStabChord, null],
                        []
                    ])
                },
                hats: hatRytm,
                blippy: blipPattern
            },
            length: () => choose([0, 8, 16])
        },
        two: {
            tracks: {
                blank: []
            },
            length: () => choose([4, 8])
        },
        ender: {
            tracks: {
                chords: [
                    ...fill(11, null),
                    () => {
                        every('dub', [0,1,0]) &&
                            stabs.note(choose(dMinorSeventhChords).map((i) => i + 7 + 12)).on(randInt(1, 30), 200, 10);
                    },
                    ...fill(4, null)
                ],
                blippy: blipPattern,
                hats: hatRytm,
            },
    
        }
    }, '1/16', {
        loop: true
    });

    song.play(['one', 'hits', 'two', 'ender']);

    let playHats = false;
    song.track('hats').mute(true);
    grid.addGridPixel([0, 7], {
        defaultLevel: 3,
        touchStart() {
            playHats = !playHats;
            this.level = (playHats) ? 15 : 3;
            song.track('hats').mute(!playHats);
        }
    }).on();

    song.onSectionChange((section, prev, index, len) => {
        fill(len).forEach((i) => {
            grid.device.levelSet(i, 6, (i === index) ? 10 : 3);
        });
    });

    padPlayer.play([
        () => {
            pad.note(choose(dMinorSeventhChords)).on(90, 4000);
        },
        () => {
            pad.note(choose(dMinorSeventhChords).map((d) => d + 7)).on(90, 4000);
        }
    ], '4/1');
}
