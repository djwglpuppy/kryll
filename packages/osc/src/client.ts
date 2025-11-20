import { Client } from "node-osc";

export class OSCClient {
        host: string;
        port: number;
        client: Client;
        constructor(host: string = '0.0.0.0', port: number = 3334) {
            this.host = host;
            this.port = port;
            this.client = new Client(host, port);
        }

        close() {
            this.client.close();
        }

    
        send(address: string, ...args: any) {
            this.client.send(address, ...args, (error: any) => {
                if (error) console.error("Error sending OSC:", error);
            });
        }
}