/* Prints the CV pages to PDF with Firefox. Usage: npm run cv, with the dev server running. */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cvs } from '../src/content.js';

const base = process.argv[2] ?? 'http://localhost:4321', port = 9377;
const out = new URL('../public', import.meta.url).pathname;
const profile = mkdtempSync(join(tmpdir(), 'cv-'));
const firefox = spawn('firefox', ['--headless', '--no-remote', '--profile', profile, `--remote-debugging-port=${port}`], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const giveUp = setTimeout(() => { console.error('Firefox did not answer.'); firefox.kill('SIGKILL'); process.exit(1); }, 40000);

let ws;
for (;;) {
  try { ws = new WebSocket(`ws://127.0.0.1:${port}/session`); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; }); break; } catch { await sleep(200); }
}
let id = 0; const waiting = new Map();
ws.onmessage = ({ data }) => { const m = JSON.parse(data); waiting.get(m.id)?.(m); waiting.delete(m.id); };
const send = async (method, params) => {
  const m = await new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  if (m.type === 'error') throw new Error(`${method}: ${m.message}`);
  return m.result;
};
try {
  await send('session.new', { capabilities: {} });
  const context = (await send('browsingContext.getTree', {})).contexts[0].context;
  for (const cv of cvs) {
    await send('browsingContext.navigate', { context, url: `${base}/print/${cv.id}`, wait: 'complete' });
    const { data } = await send('browsingContext.print', {
      context, background: true, shrinkToFit: false,
      page: { width: 21, height: 29.7 }, // margins come from the page's own CSS
    });
    writeFileSync(out + cv.file, Buffer.from(data, 'base64'));
    console.log('printed', cv.file);
  }
} finally {
  clearTimeout(giveUp); ws.close(); firefox.kill(); await sleep(500); rmSync(profile, { recursive: true, force: true });
}
process.exit(0);
