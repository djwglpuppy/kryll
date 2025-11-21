import { NoteLength, noteLengthToMS } from './noteLengthToMS.ts';

export interface SimplePlayerOptions {
    bpm: number;
    tickLength: NoteLength;
    timeSignature: '4/4' | '2/2' | '6/4' | '8/4' | '12/4' | '5/4';
    steps: number;           // 0 = no reset
    manualStart?: boolean;   // if true, play() does not auto start
}

export interface RollData {
    index: number;
    onStart: number;
    onBar: number;
    onRestart: number;
}

export class SimplePlayer {
    private _bpm: number = 120;
    private _tickLength: NoteLength = '1/16';
    private _callback: ((data: RollData) => void) | null = null;

    options: SimplePlayerOptions = {
        bpm: 120,
        tickLength: '1/16',
        timeSignature: '4/4',
        steps: 0,
        manualStart: false
    };

    private _isRunning = false;
    private _timerId: any = null;
    private _lastTickTime = 0;
    private _tickIndex = 0;
    private _ticksPerBar = 16;
    private _hasStarted = false;

    constructor(options: Partial<SimplePlayerOptions>) {
        Object.assign(this.options, options);
        this._bpm = this.options.bpm;
        this._tickLength = this.options.tickLength;
        this._recomputeTicksPerBar();
    }

    // Register callback and optionally start clock
    play(cb: (data: RollData) => void) {
        this._callback = cb;

        if (this.options.manualStart) {
            return;
        }

        this._startClock();
    }

    // Explicit start, useful when manualStart is true
    start() {
        if (this._isRunning) return;
        this._startClock();
    }

    stop() {
        this._isRunning = false;
        if (this._timerId !== null) {
            clearTimeout(this._timerId);
            this._timerId = null;
        }
    }

    reset() {
        this._tickIndex = 0;
        this._hasStarted = false;
    }

    resume() {
        if (!this._callback) return;
        if (this._isRunning) return;
        this._startClock(false);
    }

    set bpm(value: number) {
        if (value <= 0) {
            throw new Error('bpm must be > 0');
        }
        this._bpm = value;
        this.options.bpm = value;
        if (this._isRunning) {
            this._lastTickTime = this._now();
        }
    }

    get bpm() {
        return this._bpm;
    }

    set tickLength(value: NoteLength) {
        this._tickLength = value;
        this.options.tickLength = value;
        this._recomputeTicksPerBar();
        if (this._isRunning) {
            this._lastTickTime = this._now();
        }
    }

    get tickLength() {
        return this._tickLength;
    }

    set timeSignature(value: SimplePlayerOptions['timeSignature']) {
        this.options.timeSignature = value;
        this._recomputeTicksPerBar();
    }

    get timeSignature() {
        return this.options.timeSignature;
    }

    set steps(value: number) {
        this.options.steps = value;
    }

    get steps() {
        return this.options.steps;
    }

    set manualStart(value: boolean) {
        this.options.manualStart = value;
    }

    get manualStart() {
        return !!this.options.manualStart;
    }

    get isRunning() {
        return this._isRunning;
    }

    // Internal helpers

    private _now(): number {
        if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
            return performance.now();
        }
        return Date.now();
    }

    // CHANGED: fire first tick immediately instead of waiting one interval
    private _startClock(resetIndex: boolean = true) {
        if (!this._callback) {
            throw new Error('SimplePlayer: no callback provided');
        }
        if (resetIndex) {
            this._tickIndex = 0;
            this._hasStarted = false;
        }
        this._isRunning = true;
        this._onTick(); // immediate first tick
    }

    // Drift corrected scheduler
    private _scheduleNextTick() {
        if (!this._isRunning) return;

        const interval = noteLengthToMS(this._bpm, this._tickLength);
        const now = this._now();
        const elapsed = now - this._lastTickTime;
        const delay = Math.max(0, interval - elapsed);

        this._timerId = setTimeout(() => {
            this._onTick();
        }, delay);
    }

    private _onTick() {
        if (!this._isRunning || !this._callback) return;

        const now = this._now();
        this._lastTickTime = now;

        const stepsLimit = this.options.steps;
        let index = this._tickIndex;
        let onRestart = 0;

        if (stepsLimit > 0 && index >= stepsLimit) {
            index = 0;
            this._tickIndex = 0;
            this._hasStarted = false;
            onRestart = 1;
        }

        const onStart = this._hasStarted ? 0 : 1;
        if (!this._hasStarted) {
            this._hasStarted = true;
        }

        const onBar = this._ticksPerBar > 0 && (index % this._ticksPerBar === 0) ? 1 : 0;

        const data: RollData = {
            index,
            onStart,
            onBar,
            onRestart
        };

        this._callback(data);

        this._tickIndex = index + 1;

        this._scheduleNextTick();
    }

    private _recomputeTicksPerBar() {
        let quartersPerBar: number;
        switch (this.options.timeSignature) {
            case '4/4':
                quartersPerBar = 4;
                break;
            case '2/2':
                quartersPerBar = 4;
                break;
            case '6/4':
                quartersPerBar = 6;
                break;
            case '8/4':
                quartersPerBar = 8;
                break;
            case '12/4':
                quartersPerBar = 12;
                break;
            case '5/4':
                quartersPerBar = 5;
                break;
            default:
                quartersPerBar = 4;
        }

        const bpmForRatio = this._bpm > 0 ? this._bpm : 120;
        const quarterMs = noteLengthToMS(bpmForRatio, '1/4');
        const barMs = quarterMs * quartersPerBar;
        const tickMs = noteLengthToMS(bpmForRatio, this._tickLength);

        const ticks = Math.max(1, Math.round(barMs / tickMs));
        this._ticksPerBar = ticks;
    }
}
