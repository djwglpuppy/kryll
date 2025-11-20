// src/types/serialosc.d.ts

declare module "serialosc" {
    //
    // Options for serialosc.start()
    //
    interface SerialOscStartOptions {
        host?: string;          // ip/hostname to listen on
        port?: number;          // port to listen on (default random)
        serialoscHost?: string; // ip/hostname where serialosc is running
        serialoscPort?: number; // port where serialosc is running
        startDevices?: boolean; // auto-start devices (default true)
    }

    //
    // Base device info from README
    //
    interface SerialOscDeviceInfo {
        id: string;
        type: string;
        host: string;
        port: number;
        deviceHost: string;
        devicePort: number;
        connected: boolean;
    }

    //
    // Base device instance (grid or arc)
    //
    interface BaseDevice extends NodeJS.EventEmitter, SerialOscDeviceInfo {
        start(): void;

        // emitted when startDevices: false and device has finished init
        on(event: "initialized", listener: () => void): this;

        // generic overload
        on(event: string, listener: (...args: any[]) => void): this;
    }

    //
    // Grid devices
    //
    interface GridKeyPress {
        x: number;
        y: number;
        s: number; // 1 = down, 0 = up
    }

    interface GridSet {
        x: number;
        y: number;
        s: number;
    }

    interface GridLevelSet {
        x: number;
        y: number;
        l: number; // 0..15
    }

    export interface GridDevice extends BaseDevice {
        // key event
        on(event: "key", listener: (press: GridKeyPress) => void): this;

        // basic LED control
        set(x: number, y: number, s: number): void;
        set(press: GridSet): void;

        col(x: number, y: number, bits: number): void;
        row(x: number, y: number, bits: number): void;
        all(s: number): void;

        // map LEDs, either flat array of bytes or 2D array
        map(x: number, y: number, rows: number[] | number[][]): void;

        // varibright helpers
        levelSet(x: number, y: number, l: number): void;
        levelSet(level: GridLevelSet): void;

        levelCol(x: number, y: number, levels: number[]): void;
        levelRow(x: number, y: number, levels: number[]): void;

        levelAll(l: number): void;

        levelMap(x: number, y: number, levels: number[]): void;
    }

    //
    // Arc devices
    //
    interface ArcKeyPress {
        n: number; // encoder index
        s: number; // 1/0
    }

    interface ArcDelta {
        n: number; // encoder index
        d: number; // delta
    }

    interface ArcLevelSet {
        n: number;
        x: number;
        l: number; // 0..15
    }

    export interface ArcDevice extends BaseDevice {
        on(event: "key", listener: (press: ArcKeyPress) => void): this;
        on(event: "delta", listener: (delta: ArcDelta) => void): this;

        set(n: number, x: number, l: number): void;
        set(level: ArcLevelSet): void;

        range(n: number, x1: number, x2: number, l: number): void;
        all(n: number, l: number): void;
        map(n: number, levels: number[]): void;
    }

    export type MonomeDevice = GridDevice | ArcDevice;

    //
    // serialosc singleton
    //
    interface SerialOsc extends NodeJS.EventEmitter {
        devices: MonomeDevice[];

        start(options?: SerialOscStartOptions): void;

        on(event: "device:add", listener: (device: MonomeDevice) => void): this;
        on(event: "device:remove", listener: (device: MonomeDevice) => void): this;

        // specific device id, for example "m1000079:add"
        on(event: `${string}:add`, listener: (device: MonomeDevice) => void): this;
        on(event: `${string}:remove`, listener: (device: MonomeDevice) => void): this;

        // generic
        on(event: string, listener: (...args: any[]) => void): this;
    }

    const serialosc: SerialOsc;
    export = serialosc;
}
