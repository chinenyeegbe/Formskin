import { Buffer } from 'node:buffer';
import process from 'node:process';

// Polyfill Node.js globals for Cloudflare Workers
// This must run before other code accesses globalThis.Buffer or globalThis.process
if (typeof globalThis.Buffer === 'undefined') {
    (globalThis as any).Buffer = Buffer;
}
if (typeof globalThis.process === 'undefined') {
    (globalThis as any).process = process;
}
