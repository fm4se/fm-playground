import WebSocket from 'ws';
import { WebsocketProvider } from 'y-websocket';
import * as Y from 'yjs';

const [base, room] = process.argv.slice(2);
const TIMEOUT_MS = 5000;
const TEXT = 'hello from A';

function client() {
    const doc = new Y.Doc();
    const provider = new WebsocketProvider(base, room, doc, { WebSocketPolyfill: WebSocket });
    return { doc, provider };
}

function within(ms, what, promise) {
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms: ${what}`)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function synced(provider) {
    return new Promise((resolve) => {
        if (provider.synced) resolve();
        provider.on('sync', (isSynced) => isSynced && resolve());
    });
}

const a = client();
const b = client();
let exitCode = 1;
try {
    await within(TIMEOUT_MS, 'both clients synced', Promise.all([synced(a.provider), synced(b.provider)]));
    const received = new Promise((resolve) => {
        const text = b.doc.getText('monaco');
        text.observe(() => text.toString() === TEXT && resolve());
    });
    a.doc.getText('monaco').insert(0, TEXT);
    await within(TIMEOUT_MS, "client B received A's edit", received);
    console.log('ok: the edit reached the other client');
    exitCode = 0;
} catch (error) {
    console.log(`failed: ${error.message}`);
} finally {
    a.provider.destroy();
    b.provider.destroy();
    process.exit(exitCode);
}
