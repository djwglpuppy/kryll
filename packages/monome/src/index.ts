import serialOsc from 'serialosc';
import type { MonomeDevice, GridDevice } from "serialosc";
import { GridPixel, PixelProps } from './grid/pixel.ts';

interface GridTouchEvent {
    (this: GridBar, cellValue: number, cell: [x: number, y: number]): void
}

interface BarProps {
    dir: 'TOP' | 'BOTTOM' | 'LEFT' | 'RIGHT';
    length: number;
    offset: number;
    maxValue: number;
    index: number;
    ledLevel: number;
    touchStart: GridTouchEvent | null;
    touchEnd: GridTouchEvent | null;
    onValueChange: ((this: GridBar, value?: number, prev?: number) => void) | null;
    renderOnValueChange: boolean;
}

type BarOrientation = 'VERTICAL' | 'HORIZONTAL';

export class GridBar {
    private grid: Grid;
    device: GridDevice;
    state: Record<string, any> = {};
    props: BarProps = {
        dir: 'BOTTOM',
        index: 0,
        length: 0,
        offset: 0,
        maxValue: 0,
        ledLevel: 7,
        touchEnd: null,
        touchStart: null,
        onValueChange: null,
        renderOnValueChange: false
    };
    private _value: number = 0;
    private _preValue: number = 0;
    constructor(grid: Grid, props: Partial<BarProps> = {}) {
        this.grid = grid;
        this.device = grid.device;
        Object.assign(this.props, props);
        if (this.props.length === 0) {
            this.props.length = this.orientation === 'HORIZONTAL' ? 16 : 8;
        }
        if (this.props.maxValue === 0) {
            this.props.maxValue = this.props.length;
        }
        if (this.props.touchEnd !== null || this.props.touchStart !== null) {
            this.touchListener();
        }
    }

    set value(data: number) {
        this._preValue = this._value;
        this._value = data;
        if (this.props.onValueChange) this.props.onValueChange.call(this, this.value, this._preValue);
        if (this.props.renderOnValueChange) this.render()
    }

    get value(): number {
        return this._value;
    }

    get gridValue(): number {
        const value = Math.ceil((this.value / this.props.maxValue) * this.props.length);
        if (value > this.props.maxValue) return this.props.maxValue;
        if (value < 0) return 0;
        return value;
    }

    render() {
        const [x, y] = this.getStartPosition();
        const gridValue = this.gridValue;

        for (let i = 0; i < this.props.length; i++) {
            const level = (i < gridValue) ? this.props.ledLevel : 0;
            if (this.orientation === 'VERTICAL') {
                this.device.levelSet(
                    x,
                    (this.dir === 'TOP' ? (y + i) : (y - i)),
                    level
                );
                continue;
            }
            this.device.levelSet(
                (this.dir === 'LEFT' ? (x + i) : (x - i)),
                y,
                level
            );
        }
    }

    private getStartPosition(): [x: number, y: number] {
        if (this.orientation === 'VERTICAL') {
            return [
                this.props.index,
                (this.dir === 'BOTTOM' ? 7 - this.props.offset: 0 + this.props.offset)
            ]
        }
        return [
            (this.dir === 'LEFT' ? 0 + this.props.offset: 15 - this.props.offset),
            this.props.index,
        ]
    }

    private getEndPosition(): [x: number, y: number] {
        const len = (this.props.length - 1);
        if (this.orientation === 'VERTICAL') {
            const [,startY] = this.getStartPosition();
            return [
                this.props.index,
                (this.dir === 'BOTTOM' ? startY - len: 0 + startY + len)
            ]
        }
        const [startY] = this.getStartPosition();
        return [
            (this.dir === 'LEFT' ? startY + len: 0 + startY - len),
            this.props.index,
        ]
    }

    get dir(): BarProps['dir'] {
        return this.props.dir;
    }

    get orientation(): BarOrientation {
        return (this.dir === 'BOTTOM' || this.dir === 'TOP') ?
            'VERTICAL' :
            'HORIZONTAL';
    }

    getTouchRange(): [x: { min: number, max: number }, y: { min: number, max: number }] {
        const[startX, startY] = this.getStartPosition();
        const [endX, endY] = this.getEndPosition();
        if (this.orientation === 'VERTICAL') {
            return [
                { min: this.props.index, max: this.props.index },
                {
                    min: Math.min(startY, endY),
                    max: Math.max(startY, endY),
                }
            ];
        }
        return [
            {
                min: Math.min(startX, endX),
                max: Math.max(startX, endX),
            },
            { min: this.props.index, max: this.props.index },
        ];
    }

    getCellValue(x:number, y: number): number {
        const [startX, startY] = this.getStartPosition();
        let rawValue = 0;
        if (this.dir === 'BOTTOM') {
            rawValue = (startY - y + 1);
        } else if (this.dir === 'TOP') {
            rawValue = (startY + y + 1);
        } else if (this.dir === 'RIGHT') {
            rawValue = (startX - x + 1);
        } else {
            rawValue = (startX + x + 1);
        }
        return Math.ceil((rawValue / this.props.length) * this.props.maxValue);
    }

    private touchListener(): void {
        const [xRange, yRange] = this.getTouchRange();
        // This calls it too much.   Have jusrt a global key listener and then go from there
        this.device.on('key', ({ x, y, s }) => {
            if (!(
                x >= xRange.min &&
                x <= xRange.max &&
                y >= yRange.min &&
                y <= yRange.max
            )) {
                return;
            }

            const cellValue = this.getCellValue(x, y);

            if (s === 1 && this.props.touchStart) {
                this.props.touchStart.call(this, cellValue, [x, y]);
                return;
            }

            if (this.props.touchEnd) {
                this.props.touchEnd.call(this, cellValue, [x, y]);
            }
        });
    }
}

export class Grid {
    device: GridDevice = null as any;
    animations: any[] = [];
    gridBars: GridBar[] = [];
    gridPixels: GridPixel[] = [];
    async connect() {
        serialOsc.start();
        return new Promise((resolve) => {
            serialOsc.on('device:add', (device) => {
                if (device.type === 'grid') {
                    this.device = device as GridDevice;
                    resolve(device);
                }
            });
        });
    }

    addGridBar(props?: Partial<BarProps>) {
        const barInstance = new GridBar(this, props);
        this.gridBars.push(barInstance);
        return barInstance;
    }

    addGridPixel(pos: [x: number, y: number], props?: Partial<PixelProps>) {
        const pixelInstance = new GridPixel(this, pos, props);
        this.gridPixels.push(pixelInstance);
        return pixelInstance;
    }

    reset() {
        this.device.levelAll(0);
    }

    
}
