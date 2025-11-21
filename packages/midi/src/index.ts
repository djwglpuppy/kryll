import emidi from 'easymidi';
import noteToMidi from './utils/noteToMidi.ts';
import midiChord from './utils/midiChord.ts';
export { scaleNotesByInterval, snapToScale } from './utils/snapToScale.ts';
export { noteToMidi, midiChord }; 
export { MidiOutput } from './MidiOutput.ts';
export { MidiClockPlayer } from './MidiClockPlayer.ts';
export type { StepCallback } from './MidiClockPlayer.ts';

export function getMidiOutputs() {
    return emidi.getOutputs();
}

export function getMidiInputs() {
    return emidi.getInputs();
}
