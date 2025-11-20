// @ts-ignore
import osc from "osc";

export interface PlayBuffer {
    id: number,
    stop: () => void,
    setParam: (param: 'amp', value: number) => void
}

export interface Buffer {
    id: number;
    path: string;
}

export class SuperCollider {
    udpPort: osc.updPort;
    buffers: number[] = [];
    constructor() {
        this.udpPort = new osc.UDPPort({
            localAddress: "127.0.0.1",
            localPort: 0,
            remoteAddress: "127.0.0.1",
            remotePort: 57120
        });
    }

    async connect() {
        this.udpPort.open();

        return new Promise((resolve) => {
            this.udpPort.on("ready", resolve);
        });
    }

    async createBuffer(url: string): Promise<{ id: number, path: string }> {
        this.udpPort.send({
            address: "/buffer/create",
            args: [{ type: "s", value: url }],
        });

        return new Promise((resolve, reject) => {
            const handler = (msg: any) => {
                if (msg.address === "/buffer/created" && msg.args[1] === url) {
                    const bufId = msg.args[0] as number;
                    this.udpPort.removeListener("message", handler);
                    resolve({ id: bufId, path: url });
                }
                if (msg.address === "/buffer/loaderror" && msg.args[0] === url) {
                    this.udpPort.removeListener("message", handler);
                    reject(`[sc] Buffer load error | file not found: "${url}"`);
                }
            };
            this.udpPort.on("message", handler);
        });
    }

    async playBuffer(
        bufId: number,
        opts?: { start?: number; rate?: number; amp?: number }
    ): Promise<PlayBuffer> {
        const start = opts?.start ?? 0;
        const rate = opts?.rate ?? 1;
        const amp = opts?.amp ?? 0.5;
    
        this.udpPort.send({
            address: "/buffer/play",
            args: [bufId, start, rate, amp],
        });
    
        return new Promise((resolve) => {
            const handler = (msg: any) => {
                if (msg.address === "/loop/created" && msg.args[1] === bufId) {
                    const nodeId = msg.args[0] as number;

                    this.udpPort.removeListener("message", handler);
                    resolve({
                        id: nodeId,
                        stop: () => {
                            this.udpPort.send({
                                address: "/loop/stop",
                                args: [nodeId],
                            });
                        },
                        setParam: (param, value) => {
                            this.udpPort.send({
                                address: "/loop/set",
                                args: [nodeId, param, value],
                            });
                        }
                    });
                }
            };
    
            this.udpPort.on("message", handler);
        });
    }

    freeAll() {
        this.udpPort.send({ address: "/server/freeAll", args: [] });
    }
}