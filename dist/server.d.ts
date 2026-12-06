import { type IncomingMessage, type ServerResponse } from 'node:http';
import { Store } from './store.js';
import { DocumentService, type Backend } from './service.js';
export declare function localBuildId(): string;
export declare function createApp(store: Store, backend: Backend, localAnvil?: boolean, publicOrigin?: string): {
    server: import("node:http").Server<typeof IncomingMessage, typeof ServerResponse>;
    service: DocumentService;
    listen(port?: number): Promise<string>;
    close(): Promise<void>;
};
