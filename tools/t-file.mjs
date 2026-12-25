// Opens the finished index.html from disk with real clicks: node tools/t-file.mjs
import puppeteer from 'puppeteer-core'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const url = pathToFileURL(path.resolve('index.html')).href, sleep = ms => new Promise(r => setTimeout(r, ms)); let bad = 0;
const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, pipe: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await br.newPage(); await p.setViewport({ width: 1280, height: 720 }); p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) { bad++; console.log('NETWORK', r.url()); } }); p.on('pageerror', e => { bad++; console.log('[pageerror]', e.stack); }); p.on('console', m => { if (['error', 'warn'].includes(m.type())) { bad++; console.log('[' + m.type() + ']', m.text()); } });
await p.goto(url); await p.waitForFunction('window.__ready');
for (let i = 0; i < 5; i++) {
  await p.click(`.story[data-i="${i}"]`); await p.waitForFunction(() => __app.ui.card, { timeout: 15000 }); const first = await p.evaluate(() => __app.ui.card.innerText.replace(/\s+/g, ' '));
  const t = Date.now(); while (!(await p.evaluate(() => __app.story.active)) && Date.now() - t < 25000) { await sleep(500); await p.keyboard.press('Space'); }
  const ok = await p.evaluate(() => !!__app.story.active && !!__app.ui.goalE); if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', i + 1, first, '->', await p.evaluate(() => __app.ui.goalE?.innerText.trim()));
  await p.keyboard.press('Escape'); await sleep(300); await p.evaluate(() => [...document.querySelectorAll('.page button')].find(b => /All stories/.test(b.textContent)).click()); await p.waitForFunction(() => document.querySelector('#menu')); await sleep(300);
}
console.log(bad ? bad + ' problems' : 'all good'); await br.close(); process.exit(bad ? 1 : 0);
