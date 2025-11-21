import emidi, { Input } from 'easymidi';

const MIDI_CLOCKS_PER_QUARTER = 24;

interface MidiInputOptions {
  virtual: boolean;
  channel: number;
  monitor: boolean;
}

export type Division =
  | '1/16'
  | '1/32'
  | '1/8'
  | '1/4'
  | '1/2'
  | '1/1'
  | '1/8d'
  | '1/16d'
  | '1/4d'
  | '1/2d'
  | '2/1'
  | '4/1'
  | '8/1'
  | '16/1'
  | '32/1';

export type ClockCallbackState = {
  start: boolean;
  continue: boolean;
  stop: boolean;
  reset: boolean;

  index: number;
  bpm: number | null;

  tick: number;
  isDownbeat: boolean;

  position: {
    raw: number | null;
    sixteenth: number | null;
    quarter: number | null;
  };

  song: number | null;
};

export type StepCallback = ((state: ClockCallbackState) => void) | null;

export interface PlayOnClockOptions {
  preCount?: number;
  loop?: boolean;
  startOnClock?: boolean;
  bpmWindow?: number;
  timeSignature?: {
    numerator: number;
    denominator: 1 | 2 | 4 | 8 | 16;
  };
  songLoop?: boolean;
  sectionLoop?: boolean;
}

type PlaybackSetting = 'ONCE' | 'LOOP' | number;

type TrackSequence = StepCallback[] | (() => StepCallback[]);

type SectionLengthValue = number | string;
type SectionLengthSpec =
  | SectionLengthValue
  | (() => SectionLengthValue);

export interface SectionConfig {
  tracks: Record<string, TrackSequence>;
  length?: SectionLengthSpec;
}

type TrackState = {
  mute: boolean;
  solo: boolean;
};

type TrackInfo<S extends string> = {
  name: string;
  sections: S[];
  mute: boolean;
  solo: boolean;
};

type TrackControl = {
  mute: (enable: boolean, on?: 'BAR' | 'TICK' | 'NOW') => void;
  solo: (enable: boolean, on?: 'BAR' | 'TICK' | 'NOW') => void;
};

type TrackActionType = 'MUTE' | 'SOLO';

type TrackAction = {
  track: string;
  type: TrackActionType;
  enable: boolean;
  when: 'BAR' | 'TICK';
};

export type SectionEditor = {
  add: (name: string, sequence: StepCallback[]) => void;
  remove: (name: string) => void;
  update: (name: string, sequence: StepCallback[]) => void;
  list: () => Record<string, StepCallback[]>;
  get: (name: string) => StepCallback[] | undefined;
};

type RuntimeSection = {
  tracks: Record<string, StepCallback[]>;
  length: number;
};

export type MidiClockSong<S extends string = string> = {
  play: (
    sectionOrSequence?: S | S[],
    on?: 'BAR' | 'TICK',
    playback?: PlaybackSetting
  ) => void;
  stop: (on?: 'BAR' | 'TICK' | 'NOW') => void;
  restart: (on?: 'BAR' | 'TICK') => void;
  next: (
    sectionOrSequence: S | S[],
    on?: 'BAR' | 'TICK',
    playback?: PlaybackSetting
  ) => void;

  onSectionChange: (
    handler: (
      section: S,
      prev: S | null,
      index: number,
      length: number,
      state: ClockCallbackState
    ) => void
  ) => void;

  add: (sections: Record<S, SectionConfig>) => void;
  addSection: (sectionName: string, sequence: StepCallback | StepCallback[]) => void;

  section: (sectionName: string) => SectionEditor;

  track: (name: string) => TrackControl;
  listTracks: () => TrackInfo<S>[];
};

export class MidiClockPlayer {
  channel: number = 0;
  options: MidiInputOptions = {
    channel: 0,
    virtual: false,
    monitor: false,
  };
  device: Input;

  private tickCount = 0;
  private ticksPerDivision = 6;
  private ticksSinceDivision = 0;
  private forceDivisionOnNextClock = false;
  private ticksUntilPreCount = 0;

  private lastTickTime: number | null = null;
  private intervals: number[] = [];
  private bpm: number | null = null;

  private songPositionRaw: number | null = null;
  private songNumber: number | null = null;

  private pendingFlags = {
    start: false,
    continue: false,
    stop: false,
    reset: false,
  };

  constructor(name: string, options?: Partial<MidiInputOptions>) {
    Object.assign(this.options, options);
    this.channel = this.options.channel;
    this.device = new Input(name, this.options.virtual);
  }

  private getTicksPerDivision(division: Division): number {
    const quarter = MIDI_CLOCKS_PER_QUARTER;
    const eighth = quarter / 2;
    const sixteenth = quarter / 4;
    const thirtySecond = quarter / 8;
    const half = quarter * 2;
    const whole = quarter * 4;

    switch (division) {
      case '1/32':
        return thirtySecond;
      case '1/16':
        return sixteenth;
      case '1/8':
        return eighth;
      case '1/4':
        return quarter;
      case '1/2':
        return half;
      case '1/1':
        return whole;
      case '1/8d':
        return Math.round(eighth * 1.5);
      case '1/16d':
        return Math.round(sixteenth * 1.5);
      case '1/4d':
        return Math.round(quarter * 1.5);
      case '1/2d':
        return Math.round(half * 1.5);
      case '2/1':
        return whole * 2;
      case '4/1':
        return whole * 4;
      case '8/1':
        return whole * 8;
      case '16/1':
        return whole * 16;
      case '32/1':
        return whole * 32;
    }
  }

  play(
    callbacks: StepCallback | StepCallback[] | null,
    division: Division = '1/16',
    options: PlayOnClockOptions = {}
  ) {
    const sequence: StepCallback[] = Array.isArray(callbacks)
      ? callbacks.length > 0
        ? callbacks
        : [null]
      : callbacks
        ? [callbacks]
        : [null];

    const monitor = this.options.monitor;
    const loop = options.loop ?? true;
    const startOnClock = options.startOnClock ?? true;
    const bpmWindow = options.bpmWindow ?? 8;

    let stepIndex = 0;

    this.ticksPerDivision = this.getTicksPerDivision(division);
    this.tickCount = 0;
    this.ticksSinceDivision = 0;
    this.forceDivisionOnNextClock = startOnClock;
    this.ticksUntilPreCount = options.preCount ?? 0;

    this.lastTickTime = null;
    this.intervals = [];
    this.bpm = null;

    this.songPositionRaw = null;
    this.songNumber = null;

    this.pendingFlags = {
      start: false,
      continue: false,
      stop: false,
      reset: false,
    };

    const nowMs = () =>
      typeof performance !== 'undefined' ? performance.now() : Date.now();

    const updateBpmFromTick = (now: number) => {
      if (this.lastTickTime != null) {
        const delta = now - this.lastTickTime;
        if (delta > 0) {
          this.intervals.push(delta);
          if (this.intervals.length > bpmWindow) {
            this.intervals.shift();
          }
          if (this.intervals.length >= bpmWindow) {
            const sum = this.intervals.reduce((acc, v) => acc + v, 0);
            const avgMsPerClock = sum / this.intervals.length;
            const msPerQuarter = avgMsPerClock * MIDI_CLOCKS_PER_QUARTER;
            this.bpm = 60000 / msPerQuarter;
          } else {
            this.bpm = null;
          }
        }
      }
      this.lastTickTime = now;
    };

    const emitStep = () => {
      const positionRaw = this.songPositionRaw;
      const positionSixteenth = positionRaw != null ? positionRaw : null;
      const positionQuarter = positionRaw != null ? positionRaw / 4 : null;

      const state: ClockCallbackState = {
        start: this.pendingFlags.start,
        continue: this.pendingFlags.continue,
        stop: this.pendingFlags.stop,
        reset: this.pendingFlags.reset,
        index: stepIndex,
        bpm: this.bpm,
        tick: this.tickCount,
        isDownbeat:
          this.tickCount > 0 &&
          this.tickCount % MIDI_CLOCKS_PER_QUARTER === 0,
        position: {
          raw: positionRaw,
          sixteenth: positionSixteenth,
          quarter: positionQuarter,
        },
        song: this.songNumber,
      };

      const cb = sequence[stepIndex];
      if (typeof cb === 'function') {
        cb(state);
      }

      this.pendingFlags.start = false;
      this.pendingFlags.continue = false;
      this.pendingFlags.stop = false;
      this.pendingFlags.reset = false;
    };

    this.device.removeAllListeners('start');
    this.device.removeAllListeners('stop');
    this.device.removeAllListeners('continue');
    this.device.removeAllListeners('reset');
    this.device.removeAllListeners('position');
    this.device.removeAllListeners('select');
    this.device.removeAllListeners('clock');

    this.device.on('start', () => {
      if (monitor) console.log('[MIDI] start');
      this.tickCount = 0;
      this.ticksSinceDivision = 0;
      this.forceDivisionOnNextClock = startOnClock;
      this.ticksUntilPreCount = options.preCount ?? 0;

      this.lastTickTime = null;
      this.intervals = [];
      this.bpm = null;

      this.pendingFlags.start = true;
      this.pendingFlags.stop = false;

      stepIndex = 0;
    });

    this.device.on('stop', () => {
      if (monitor) console.log('[MIDI] stop');
      this.pendingFlags.stop = true;
      emitStep();
    });

    this.device.on('continue', () => {
      if (monitor) console.log('[MIDI] continue');
      this.pendingFlags.continue = true;
    });

    this.device.on('reset', () => {
      if (monitor) console.log('[MIDI] reset');
      this.pendingFlags.reset = true;
      this.tickCount = 0;
      this.ticksSinceDivision = 0;
      this.forceDivisionOnNextClock = startOnClock;
      this.ticksUntilPreCount = options.preCount ?? 0;
      this.lastTickTime = null;
      this.intervals = [];
      this.bpm = null;
      stepIndex = 0;
    });

    this.device.on('position', (msg: { value: number }) => {
      if (monitor) console.log('[MIDI] position', msg.value);
      this.songPositionRaw = msg.value;
    });

    this.device.on('select', (msg: { song: number }) => {
      if (monitor) console.log('[MIDI] song select', msg.song);
      this.songNumber = msg.song;
    });

    this.device.on('clock', () => {
      const now = nowMs();
      updateBpmFromTick(now);

      this.tickCount++;

      if (monitor) {
        console.log('[MIDI] clock', {
          tick: this.tickCount,
          bpm: this.bpm,
        });
      }

      if (this.ticksUntilPreCount > 0) {
        this.ticksUntilPreCount--;
        return;
      }

      if (this.forceDivisionOnNextClock) {
        this.forceDivisionOnNextClock = false;
        this.ticksSinceDivision = 0;
        emitStep();

        if (loop) {
          stepIndex = (stepIndex + 1) % sequence.length;
        } else if (stepIndex < sequence.length - 1) {
          stepIndex++;
        }
        return;
      }

      this.ticksSinceDivision++;

      if (this.ticksSinceDivision >= this.ticksPerDivision) {
        this.ticksSinceDivision = 0;
        emitStep();

        if (loop) {
          stepIndex = (stepIndex + 1) % sequence.length;
        } else if (stepIndex < sequence.length - 1) {
          stepIndex++;
        }
      }
    });
  }

  song<S extends string>(
    sections: Record<S, SectionConfig>,
    division: Division = '1/16',
    options: PlayOnClockOptions = {}
  ): MidiClockSong<S> {
    const sectionConfigs: Record<string, SectionConfig> = { ...sections };

    const buildRuntimeSection = (name: string): RuntimeSection => {
      const cfg = sectionConfigs[name];
      if (!cfg) {
        return {
          tracks: {},
          length: 1,
        };
      }

      const realizedTracks: Record<string, StepCallback[]> = {};
      for (const trackName in cfg.tracks) {
        const seqOrFn = cfg.tracks[trackName];
        let arr: StepCallback[];
        if (typeof seqOrFn === 'function') {
          arr = (seqOrFn as () => StepCallback[])() || [];
        } else {
          arr = seqOrFn || [];
        }
        realizedTracks[trackName] = arr;
      }

      let length: number;

      const lenSpec = cfg.length;
      let lenValue: SectionLengthValue | undefined;

      if (typeof lenSpec === 'function') {
        lenValue = (lenSpec as () => SectionLengthValue)();
      } else {
        lenValue = lenSpec;
      }

      if (lenValue == null) {
        let maxLen = 0;
        for (const trackName in realizedTracks) {
          const l = realizedTracks[trackName].length;
          if (l > maxLen) maxLen = l;
        }
        length = maxLen > 0 ? maxLen : 1;
      } else if (typeof lenValue === 'number') {
        length = lenValue > 0 ? lenValue : 1;
      } else if (typeof lenValue === 'string') {
        const [trackNameRaw, multRaw] = lenValue.split(':');
        const trackName = trackNameRaw.trim();
        const mult = parseInt(multRaw?.trim() ?? '1', 10) || 1;
        const baseLen = realizedTracks[trackName]?.length ?? 0;

        if (baseLen > 0) {
          length = baseLen * mult;
        } else {
          let maxLen = 0;
          for (const tName in realizedTracks) {
            const l = realizedTracks[tName].length;
            if (l > maxLen) maxLen = l;
          }
          length = maxLen > 0 ? maxLen : 1;
        }
      } else {
        length = 1;
      }

      return {
        tracks: realizedTracks,
        length,
      };
    };

    const sectionNames = Object.keys(sectionConfigs) as S[];
    const defaultSection = sectionNames[0] ?? null;

    const ts = options.timeSignature ?? { numerator: 4, denominator: 4 };
    const quarterPerBar = ts.numerator * (4 / ts.denominator);
    const ticksPerBar = quarterPerBar * MIDI_CLOCKS_PER_QUARTER;

    const defaultSongLoopFlag =
      (options.songLoop ?? options.loop) ?? false;

    let currentSection: S | null = null;
    let prevSection: S | null = null;
    let sectionStepIndex = 0;
    let isRunning = false;
    let hasSeenStart = false;

    let currentSectionRuntime: RuntimeSection | null = null;

    let sequence: S[] | null = null;
    let sequenceIndex = 0;
    type LoopMode = 'LOOP' | 'COUNT';
    let sequenceLoopMode: LoopMode = defaultSongLoopFlag ? 'LOOP' : 'COUNT';
    let sequenceLoopRemaining: number | null =
      defaultSongLoopFlag ? null : 1;

    let singleLoopMode: LoopMode = defaultSongLoopFlag ? 'LOOP' : 'COUNT';
    let singleLoopRemaining: number | null =
      defaultSongLoopFlag ? null : 1;

    type PendingActionType = 'PLAY' | 'RESTART' | 'NEXT' | 'STOP';
    type PendingAction = {
      type: PendingActionType;
      when: 'BAR' | 'TICK';
      section?: S;
      sequence?: S[];
      playback?: PlaybackSetting;
    };

    type LastConfig = {
      mode: 'sequence' | 'single';
      sequence?: S[];
      section?: S;
      playback?: PlaybackSetting;
    };

    let pendingAction: PendingAction | null = null;
    let lastConfig: LastConfig | null = null;

    let sectionChangeHandler:
      | ((
          section: S,
          prev: S | null,
          index: number,
          length: number,
          state: ClockCallbackState
        ) => void)
      | null = null;

    const trackState: Record<string, TrackState> = {};
    let anySoloActive = false;
    let pendingTrackActions: TrackAction[] = [];

    const ensureTrack = (name: string) => {
      if (!trackState[name]) {
        trackState[name] = { mute: false, solo: false };
        recomputeAnySolo();
      }
    };

    const recomputeAnySolo = () => {
      anySoloActive = Object.values(trackState).some((t) => t.solo);
    };

    for (const secKey in sectionConfigs) {
      const cfg = sectionConfigs[secKey];
      for (const trackName in cfg.tracks) {
        ensureTrack(trackName);
      }
    }

    const inSequenceMode = () =>
      sequence != null && sequence.length > 0;

    const maybeFireSectionChange = (state: ClockCallbackState) => {
      if (currentSection !== prevSection && currentSection != null) {
        const index = inSequenceMode() && sequence ? sequenceIndex : 0;
        const length = inSequenceMode() && sequence ? sequence.length : 1;

        if (typeof sectionChangeHandler === 'function') {
          sectionChangeHandler(
            currentSection,
            prevSection,
            index,
            length,
            state
          );
        }

        prevSection = currentSection;
      }
    };

    const setSequencePlayback = (playback?: PlaybackSetting) => {
      let p = playback;

      if (p === undefined) {
        p = defaultSongLoopFlag ? 'LOOP' : 'ONCE';
      }

      if (p === 'LOOP') {
        sequenceLoopMode = 'LOOP';
        sequenceLoopRemaining = null;
      } else if (p === 'ONCE') {
        sequenceLoopMode = 'COUNT';
        sequenceLoopRemaining = 1;
      } else if (typeof p === 'number' && p > 0) {
        sequenceLoopMode = 'COUNT';
        sequenceLoopRemaining = p;
      } else {
        sequenceLoopMode = 'COUNT';
        sequenceLoopRemaining = 1;
      }
    };

    const setSinglePlayback = (playback?: PlaybackSetting) => {
      let p = playback;

      if (p === undefined) {
        p = defaultSongLoopFlag ? 'LOOP' : 'ONCE';
      }

      if (p === 'LOOP') {
        singleLoopMode = 'LOOP';
        singleLoopRemaining = null;
      } else if (p === 'ONCE') {
        singleLoopMode = 'COUNT';
        singleLoopRemaining = 1;
      } else if (typeof p === 'number' && p > 0) {
        singleLoopMode = 'COUNT';
        singleLoopRemaining = p;
      } else {
        singleLoopMode = 'COUNT';
        singleLoopRemaining = 1;
      }
    };

    const setCurrentSection = (section: S | null) => {
      currentSection = section;
      sectionStepIndex = 0;
      currentSectionRuntime = section ? buildRuntimeSection(section as string) : null;
    };

    const onSingleCycleComplete = () => {
      if (singleLoopMode === 'LOOP') {
        sectionStepIndex = 0;
        currentSectionRuntime = currentSection
          ? buildRuntimeSection(currentSection as string)
          : null;
        return;
      }

      if (singleLoopRemaining == null) {
        singleLoopRemaining = 1;
      }
      singleLoopRemaining--;

      if (singleLoopRemaining <= 0) {
        isRunning = false;
      } else {
        sectionStepIndex = 0;
        currentSectionRuntime = currentSection
          ? buildRuntimeSection(currentSection as string)
          : null;
      }
    };

    const onSequenceSectionCycleComplete = (state: ClockCallbackState) => {
      if (!sequence || sequence.length === 0) {
        isRunning = false;
        return;
      }

      sequenceIndex++;

      if (sequenceIndex < sequence.length) {
        setCurrentSection(sequence[sequenceIndex]);
        maybeFireSectionChange(state);
        return;
      }

      if (sequenceLoopMode === 'LOOP') {
        sequenceIndex = 0;
        setCurrentSection(sequence[0]);
        maybeFireSectionChange(state);
        return;
      }

      if (sequenceLoopRemaining == null) {
        sequenceLoopRemaining = 1;
      }
      sequenceLoopRemaining--;

      if (sequenceLoopRemaining <= 0) {
        isRunning = false;
      } else {
        sequenceIndex = 0;
        setCurrentSection(sequence[0]);
        maybeFireSectionChange(state);
      }
    };

    const applyPendingIfReady = (state: ClockCallbackState) => {
      if (!pendingAction) return;

      const onBar =
        ticksPerBar > 0 &&
        state.tick > 0 &&
        state.tick % ticksPerBar === 0;

      const ready =
        pendingAction.when === 'TICK' ? true : onBar;

      if (!ready) return;

      switch (pendingAction.type) {
        case 'PLAY': {
          if (
            pendingAction.sequence &&
            pendingAction.sequence.length > 0
          ) {
            sequence = pendingAction.sequence.slice();
            sequenceIndex = 0;
            setCurrentSection(sequence[0]);
            setSequencePlayback(pendingAction.playback);
            isRunning = true;

            lastConfig = {
              mode: 'sequence',
              sequence: sequence.slice(),
              playback: pendingAction.playback,
            };
          } else if (pendingAction.section) {
            sequence = null;
            setCurrentSection(pendingAction.section);
            setSinglePlayback(pendingAction.playback);
            isRunning = true;

            lastConfig = {
              mode: 'single',
              section: pendingAction.section,
              playback: pendingAction.playback,
            };
          } else {
            isRunning = true;
          }
          break;
        }

        case 'RESTART': {
          if (inSequenceMode()) {
            if (sequence && sequence.length > 0) {
              sequenceIndex = 0;
              setCurrentSection(sequence[0]);
              isRunning = true;
            }
          } else {
            const base =
              pendingAction.section ??
              currentSection ??
              defaultSection;
            if (!base) {
              pendingAction = null;
              return;
            }
            sequence = null;
            setCurrentSection(base);
            isRunning = true;
          }
          break;
        }

        case 'NEXT': {
          if (
            pendingAction.sequence &&
            pendingAction.sequence.length > 0
          ) {
            sequence = pendingAction.sequence.slice();
            sequenceIndex = 0;
            setCurrentSection(sequence[0]);
            setSequencePlayback(pendingAction.playback);
            isRunning = true;

            lastConfig = {
              mode: 'sequence',
              sequence: sequence.slice(),
              playback: pendingAction.playback,
            };
          } else if (pendingAction.section) {
            sequence = null;
            setCurrentSection(pendingAction.section);
            setSinglePlayback(pendingAction.playback);
            isRunning = true;

            lastConfig = {
              mode: 'single',
              section: pendingAction.section,
              playback: pendingAction.playback,
            };
          }
          break;
        }

        case 'STOP': {
          isRunning = false;
          break;
        }
      }

      pendingAction = null;
    };

    const applyTrackActionsIfReady = (state: ClockCallbackState) => {
      if (pendingTrackActions.length === 0) return;

      const onBar =
        ticksPerBar > 0 &&
        state.tick > 0 &&
        state.tick % ticksPerBar === 0;

      const remaining: TrackAction[] = [];

      for (const action of pendingTrackActions) {
        const ready =
          action.when === 'TICK' ? true : onBar;

        if (!ready) {
          remaining.push(action);
          continue;
        }

        ensureTrack(action.track);
        const tsLocal = trackState[action.track];

        if (action.type === 'MUTE') {
          tsLocal.mute = action.enable;
        } else if (action.type === 'SOLO') {
          tsLocal.solo = action.enable;
        }
      }

      pendingTrackActions = remaining;
      recomputeAnySolo();
    };

    this.play(
      (state) => {
        if (state.start) {
          hasSeenStart = true;

          if (!pendingAction && lastConfig && !isRunning) {
            if (
              lastConfig.mode === 'sequence' &&
              lastConfig.sequence &&
              lastConfig.sequence.length > 0
            ) {
              pendingAction = {
                type: 'PLAY',
                when: 'TICK',
                sequence: lastConfig.sequence.slice(),
                playback: lastConfig.playback,
              };
            } else if (
              lastConfig.mode === 'single' &&
              lastConfig.section
            ) {
              pendingAction = {
                type: 'PLAY',
                when: 'TICK',
                section: lastConfig.section,
                playback: lastConfig.playback,
              };
            }
          }
        }

        if (state.stop) {
          isRunning = false;
        }

        if (pendingTrackActions.length) {
          applyTrackActionsIfReady(state);
        }

        if (pendingAction && hasSeenStart) {
          applyPendingIfReady(state);
        }

        if (!isRunning || !currentSection) {
          return;
        }

        if (!currentSectionRuntime) {
          currentSectionRuntime = buildRuntimeSection(currentSection as string);
          sectionStepIndex = 0;
        }

        const sectionLength = currentSectionRuntime.length;
        const tracks = currentSectionRuntime.tracks;

        const trackNames = Object.keys(tracks);
        if (trackNames.length === 0) {
          if (inSequenceMode()) {
            onSequenceSectionCycleComplete(state);
          } else {
            onSingleCycleComplete();
          }
          return;
        }

        maybeFireSectionChange(state);

        for (const trackName of trackNames) {
          ensureTrack(trackName);
          const track = trackState[trackName];

          if (anySoloActive) {
            if (!track.solo) continue;
          } else {
            if (track.mute) continue;
          }

          const seq = tracks[trackName];
          const len = seq.length;
          if (len === 0) continue;

          const idx = sectionStepIndex % len;
          const cb = seq[idx];

          if (typeof cb === 'function') {
            cb({
              ...state,
              index: idx,
            });
          }
        }

        sectionStepIndex++;

        const completed = sectionStepIndex >= sectionLength;

        if (!completed) return;

        if (inSequenceMode()) {
          onSequenceSectionCycleComplete(state);
        } else {
          onSingleCycleComplete();
        }
      },
      division,
      {
        ...options,
        loop: true,
      }
    );

    const controller: MidiClockSong<S> = {
      play: (
        sectionOrSequence?: S | S[],
        on: 'BAR' | 'TICK' = 'TICK',
        playback?: PlaybackSetting
      ) => {
        let section: S | undefined;
        let seq: S[] | undefined;

        if (Array.isArray(sectionOrSequence)) {
          seq = sectionOrSequence;
        } else if (sectionOrSequence) {
          section = sectionOrSequence;
        }

        pendingAction = {
          type: 'PLAY',
          when: on,
          section,
          sequence: seq,
          playback,
        };
      },

      stop: (on: 'BAR' | 'TICK' | 'NOW' = 'NOW') => {
        if (on === 'NOW') {
          isRunning = false;
          pendingAction = null;
          return;
        }
        pendingAction = {
          type: 'STOP',
          when: on,
        };
      },

      restart: (on: 'BAR' | 'TICK' = 'TICK') => {
        pendingAction = {
          type: 'RESTART',
          when: on,
        };
      },

      next: (
        sectionOrSequence: S | S[],
        on: 'BAR' | 'TICK' = 'BAR',
        playback?: PlaybackSetting
      ) => {
        let section: S | undefined;
        let seq: S[] | undefined;

        if (Array.isArray(sectionOrSequence)) {
          seq = sectionOrSequence;
        } else {
          section = sectionOrSequence;
        }

        pendingAction = {
          type: 'NEXT',
          when: on,
          section,
          sequence: seq,
          playback,
        };
      },

      onSectionChange: (
        handler: (
          section: S,
          prev: S | null,
          index: number,
          length: number,
          state: ClockCallbackState
        ) => void
      ) => {
        sectionChangeHandler = handler;
      },

      add: (newSections: Record<S, SectionConfig>) => {
        for (const key in newSections) {
          sectionConfigs[key] = newSections[key];
          const cfg = newSections[key];
          for (const trackName in cfg.tracks) {
            ensureTrack(trackName);
          }
        }
      },

      addSection: (
        sectionName: string,
        sequence: StepCallback | StepCallback[]
      ) => {
        const arr = Array.isArray(sequence) ? sequence : [sequence];
        sectionConfigs[sectionName] = {
          tracks: {
            default: arr,
          },
        };
        ensureTrack('default');
      },

      section: (sectionName: string): SectionEditor => {
        const key = sectionName as string;

        if (!sectionConfigs[key]) {
          sectionConfigs[key] = {
            tracks: {},
          };
        }

        const cfg = sectionConfigs[key];

        return {
          add: (name: string, sequence: StepCallback[]) => {
            cfg.tracks[name] = sequence;
            ensureTrack(name);
          },

          remove: (name: string) => {
            delete cfg.tracks[name];
          },

          update: (name: string, sequence: StepCallback[]) => {
            cfg.tracks[name] = sequence;
            ensureTrack(name);
          },

          list: () => {
            const rt = buildRuntimeSection(key);
            return { ...rt.tracks };
          },

          get: (name: string) => {
            const rt = buildRuntimeSection(key);
            return rt.tracks[name];
          },
        };
      },

      track: (name: string): TrackControl => {
        const setMuteNow = (enable: boolean) => {
          ensureTrack(name);
          trackState[name].mute = enable;
          recomputeAnySolo();
        };

        const setSoloNow = (enable: boolean) => {
          ensureTrack(name);
          trackState[name].solo = enable;
          recomputeAnySolo();
        };

        const scheduleTrackAction = (
          type: TrackActionType,
          enable: boolean,
          on: 'BAR' | 'TICK'
        ) => {
          pendingTrackActions.push({
            track: name,
            type,
            enable,
            when: on,
          });
        };

        return {
          mute: (
            enable: boolean,
            on: 'BAR' | 'TICK' | 'NOW' = 'NOW'
          ) => {
            if (on === 'NOW') {
              setMuteNow(enable);
            } else {
              scheduleTrackAction('MUTE', enable, on);
            }
          },

          solo: (
            enable: boolean,
            on: 'BAR' | 'TICK' | 'NOW' = 'NOW'
          ) => {
            if (on === 'NOW') {
              setSoloNow(enable);
            } else {
              scheduleTrackAction('SOLO', enable, on);
            }
          },
        };
      },

      listTracks: (): TrackInfo<S>[] => {
        const result: TrackInfo<S>[] = [];

        for (const secKey in sectionConfigs) {
          const cfg = sectionConfigs[secKey];
          for (const trackName in cfg.tracks) {
            ensureTrack(trackName);
          }
        }

        const trackNames = Object.keys(trackState);

        for (const tName of trackNames) {
          const sectionsWithTrack: S[] = [];

          for (const secKey in sectionConfigs) {
            const cfg = sectionConfigs[secKey];
            if (cfg.tracks[tName]) {
              sectionsWithTrack.push(secKey as S);
            }
          }

          const tsLocal = trackState[tName];
          result.push({
            name: tName,
            sections: sectionsWithTrack,
            mute: tsLocal.mute,
            solo: tsLocal.solo,
          });
        }

        return result;
      },
    };

    return controller;
  }
}
