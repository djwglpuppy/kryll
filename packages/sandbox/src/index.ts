import { midiChord, noteToMidi, MidiOutput, Midi } from '@kryll/midi';


// for (let i = 0; i < 30; i++) {
//     console.log(s(i, 4));
// }

console.log(Midi.getOutputs());

console.log(midiChord(noteToMidi('D', 4), 'm7', 0));
console.log(midiChord(noteToMidi('D', 4), 'm7', 1));
console.log(midiChord(noteToMidi('D', 3), 'm7', 2));
console.log(midiChord(noteToMidi('D', 3), 'm7', 3));