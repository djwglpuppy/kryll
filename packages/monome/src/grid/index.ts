import serialOsc from "serialosc";
import type { MonomeDevice, GridDevice } from "serialosc";

import { GridBar, GridBarProps } from "./GridBar.ts";
import { GridPixel, GridPixelProps } from "./GridPixel.ts";

export type KeyListenerEvent = (data: { x: number; y: number; s: number }) => void;

type KeySubscription = {
  ownerRef: WeakRef<object>;
  cb: KeyListenerEvent;
};

export class Grid {
  device: GridDevice | null = null;
  animations: any[] = [];
  gridBars: Set<GridBar> = new Set();
  gridPixels: GridPixel[] = [];

  private keyListenerSubscriptions = new Set<KeySubscription>();

  async connect(): Promise<GridDevice> {
    serialOsc.start();

    return new Promise((resolve) => {
      serialOsc.on("device:add", (device: MonomeDevice) => {
        if (device.type === "grid") {
          this.device = device as GridDevice;
          this.keyListener();
          resolve(this.device);
        }
      });
    });
  }

  addGridBar(props?: Partial<GridBarProps>): GridBar {
    const barInstance = new GridBar(this, props);
    this.gridBars.add(barInstance);
    return barInstance;
  }

  addGridPixel(pos: [number, number], props?: Partial<GridPixelProps>): GridPixel {
    const pixelInstance = new GridPixel(this, pos, props);
    this.gridPixels.push(pixelInstance);
    return pixelInstance;
  }

  reset(): void {
    if (!this.device) return;
    this.device.levelAll(0);
  }

  // owner = object whose lifetime controls the subscription (GridBar, GridPixel, etc.)
  keyListenerSubscribe(owner: object, cb: KeyListenerEvent): () => void {
    const sub: KeySubscription = {
      ownerRef: new WeakRef(owner),
      cb,
    };

    this.keyListenerSubscriptions.add(sub);

    return () => {
      this.keyListenerSubscriptions.delete(sub);
    };
  }

  private keyListener(): void {
    if (!this.device) return;

    // serialosc typings for .on('key') are loose, cast to any
    (this.device as any).on("key", (data: { x: number, y: number, s: number }) => {

      // Copy to array so deletes during iteration are safe
      for (const sub of Array.from(this.keyListenerSubscriptions)) {
        const owner = sub.ownerRef.deref();
        if (!owner) {
          // Owner has been GC'ed, drop subscription
          this.keyListenerSubscriptions.delete(sub);
          continue;
        }

        sub.cb(data);
      }
    });
  }
}
