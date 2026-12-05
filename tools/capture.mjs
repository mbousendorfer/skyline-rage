// Full-scale screenshots of the proto through headless Chrome (CDP over WebSocket, Node 22, no dependency).
// Usage: node tools/capture.mjs shots.json — a list of { file, url, js? (run before the shot), width?, height? }.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const shots = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const port = 9333;
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, '--hide-scrollbars',
    `--user-data-dir=${mkdtempSync(join(tmpdir(), 'cap-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

let target;
for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    target = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json()).then(l => l.find(t => t.type === 'page')).catch(() => null);
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0;
const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); });
const send = (method, params = {}) => new Promise(r => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });

for (const s of shots) {
    await send('Emulation.setDeviceMetricsOverride', { width: s.width ?? 1280, height: s.height ?? 800, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: s.url });
    await sleep(2500);
    if (s.js) {
        const r = await send('Runtime.evaluate', { expression: `(async () => { ${s.js} })()`, awaitPromise: true });
        if (r.result?.exceptionDetails) console.error(s.file, r.result.exceptionDetails.exception?.description);
        await sleep(600);
    }
    const { result } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
    mkdirSync(dirname(s.file), { recursive: true });
    writeFileSync(s.file, Buffer.from(result.data, 'base64'));
    console.log('ok', s.file);
}
ws.close();
chrome.kill();
