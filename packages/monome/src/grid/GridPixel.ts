import type { GridDevice } from "serialosc";
import type { Grid } from '../index.ts';


interface PixelTouchEvent {
    (this: GridPixel, cell: [x: number, y: number]): void
}

export interface GridPixelProps {
    defaultLevel: number;
    touchStart: PixelTouchEvent | null,
    touchEnd: PixelTouchEvent | null;
}

type State = 'OFF' | 'ON';

export class GridPixel {
    pos: [x: number, y: number] = [0, 0];
    value: boolean = false;
    private grid: Grid;
    device: GridDevice;
    private _level: number = 0;
    private _state: State = 'OFF';
    state: Record<string, any> = {};
    props: GridPixelProps = {
        defaultLevel: 15,
        touchEnd: null,
        touchStart: null
    };
    constructor(grid: Grid, pos: [x: number, y: number], props?: Partial<GridPixelProps>) {
        this.grid = grid;
        this.device = grid.device as GridDevice;
        this.pos = pos;
        Object.assign(this.props, props);
        if (this.props.touchEnd !== null || this.props.touchStart !== null) {
            this.touchListener();
        }
    }

    set level(value: number) {
        this.device.levelSet(this.pos[0], this.pos[1], value);
        this.value = value > 0 ? true : false;
        this._level = value;
    }

    get level() {
        return this._level;
    }

    private touchListener(): void {

        this.device.on('key', ({ x, y, s }) => {
            const [_x, _y] = this.pos;
            if (!(x === _x && y === _y)) return;
            if (this.props.touchStart && s === 1) {
                this.props.touchStart.call(this, [x, y]);
                return;
            }

            if (this.props.touchEnd) {
                this.props.touchEnd.call(this, [x, y]);
            }
        });
    }

    render() {
        this.device.levelSet(this.pos[0], this.pos[1], this.value ? this.props.defaultLevel : 0);
    }

    toggle() {
        this.value = !this.value;
        this.render();
    }

    on() {
        this.value = true;
        this.render();
    }

    off() {
        this.value = false;
        this.render();
    }

}