import { Server } from 'node-osc';

interface SubscriptionOptions {
    onlyOnChange?: boolean;
}

interface SubItem {
    cb: (data: any) => void;
    options: SubscriptionOptions;
}

export class OSCServer {
    host: string;
    port: number;
    server: Server | null = null;
    subs: Map<string, SubItem> = new Map();
    values: Map<string, string> = new Map();
    constructor(host: string = '0.0.0.0', port: number = 3333) {
        this.host = host;
        this.port = port;
    }

    async connect(monitor: boolean = false): Promise<any> {
        return new Promise((resolve) => {
            this.server = new Server(this.port, this.host, (...args) => {
                console.log(args);
                this.server!.on('message', ([path, ...args] ) => {
                    // todo ... turn on logging of all
                    if (monitor) console.log(path, args);
                    if (this.subs.has(path)) {
                        const { cb, options: { onlyOnChange } } = this.subs.get(path)!;
                        if (onlyOnChange) {
                            const data = args.toString();
                            if (data !== this.values.get(path)) cb(args);
                            this.values.set(path, data);
                            return;
                        }
                        cb(args);
                    }
                });
                resolve(args);
            });
        });
    }

    subscribe<T>(
        path: string,
        cb: (data: T) => void,
        options: SubscriptionOptions = {}
    ) {
        this.subs.set(path, { cb, options: { onlyOnChange: false, ...options } });
        return () => {
            this.subs.delete(path);
        }
    }
}
