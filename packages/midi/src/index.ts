import emidi, { Output } from 'easymidi';
import noteToMidi from './utils/noteToMidi.ts';
import midiChord from './utils/midiChord.ts';
import { strumPosition, StrumType } from './utils/strum.ts';
export { scaleNotesByInterval, snapToScale } from './utils/snapToScale.ts';
export { noteToMidi, midiChord }; 


export class Midi {
    constructor() {
    }

    static getOutputs() {
        return emidi.getOutputs();
    }

    static getInputs() {
        return emidi.getInputs();
    }
}


interface MidiOutputOptions {
    virtual: boolean;
    channel: number;
    monitor: boolean
}

export class MidiOutput {
    channel: number = 0;
    activeNotes: Set<number> = new Set();
    options: MidiOutputOptions = {
        channel: 0,
        virtual: false,
        monitor: false
    };
    device: Output;
    constructor(name: string, options?: Partial<MidiOutputOptions>) {
        Object.assign(this.options, options);
        this.channel = this.options.channel;
        this.device = new emidi.Output(name, this.options.virtual);
    }

   note(
    note: number | number[],
    velocity: number = 100
    ): {
    on: (
        velocity?: number,
        time?: number,
        strum?: number,
        strumType?: StrumType
    ) => void;
    off: () => void;
    } {
    if (note === undefined) {
        throw new Error('[@kryll/midi] note is not defined');
    }

    const notes = Array.isArray(note) ? note : [note];

    if (notes.length === 0) {
        throw new Error('[@kryll/midi] notes array is empty');
    }

    const device = this.device;
    const channel = this.channel;
    const monitor = this.monitor.bind(this);
    const activeNotes = this.activeNotes;

    return {
        on(
        newVelocity?: number,
        time: number = 0,
        strum: number = 0,
        strumType: StrumType = "linear"
        ) {
        const vel = newVelocity ?? velocity;
        const absStrum = Math.abs(strum);

        const playOrder =
            strum >= 0
            ? notes
            : [...notes].sort((a, b) => b - a); // down strum is high to low

        playOrder.forEach((n, index) => {
            // If no strum, everything fires at once
            let delay = 0;
            if (absStrum > 0 && playOrder.length > 1) {
            const pos = strumPosition(index, playOrder.length, strumType);
            const totalSpan = (playOrder.length - 1) * absStrum;
            delay = pos * totalSpan;
            }

            setTimeout(() => {
            // If already active, send noteoff first
            if (activeNotes.has(n)) {
                (device as any).send(
                "noteoff",
                monitor("noteoff", {
                    note: n,
                    velocity: 0,
                    channel,
                })
                );
                activeNotes.delete(n);
            }

            // Now send noteon
            (device as any).send(
                "noteon",
                monitor("noteon", {
                note: n,
                velocity: vel,
                channel,
                })
            );
            activeNotes.add(n);

            // Auto-off timer per note
            if (time > 0) {
                setTimeout(() => {
                (device as any).send(
                    "noteoff",
                    monitor("noteoff", {
                    note: n,
                    velocity: 0,
                    channel,
                    })
                );
                activeNotes.delete(n);
                }, time);
            }
            }, delay);
        });
        },

        off() {
        notes.forEach((n) => {
            (device as any).send(
            "noteoff",
            monitor("noteoff", {
                note: n,
                velocity: 0,
                channel,
            })
            );
            activeNotes.delete(n);
        });
        },
    };
    }


    kill() {
        this.device.send("cc", {
            controller: 123,
            value: 0,
            channel: this.channel as any
        });
    }

    monitor(type: 'noteon' | 'noteoff' | 'cc', args: any) {
        if (this.options.monitor) {
            console.log({ 
                type: 'send',
                action: type,
                args
            });
        }
        return args;
    }
}