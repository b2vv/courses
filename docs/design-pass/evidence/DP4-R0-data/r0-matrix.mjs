import { createRequire } from 'node:module';
const require = createRequire('/Users/strelia/projects/courses/frontend/package.json');
const { chromium } = require('@playwright/test');
const [S, outDir] = process.argv.slice(2); const B = 'http://localhost:8080';
const SL = 'dp4-audit-mx61xdyc', LS = '83245626-73f4-4961-8d38-edeaba926fab';
const pages = [['catalog', 'guest', '/courses'], ['course', 'guest', `/courses/${SL}`], ['learn', 'student', '/learn'], ['account', 'student', '/settings/account'], ['lesson', 'student', `/learn/${SL}/${LS}`], ['admin', 'admin', '/admin']];
const vps = [[390, 844, 'light'], [768, 1024, 'light'], [1024, 768, 'light'], [1440, 900, 'light'], [390, 844, 'dark'], [1440, 900, 'dark'], [390, 844, 'light', 1], [1440, 900, 'light', 1], [320, 720, 'light']];
const b = await chromium.launch(); const kbd = {};
for (const [id, role, url] of pages) for (const [w, h, th, z] of vps) {
  if (id === 'admin' && th === 'light' && !z && w !== 1440) continue;
  const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: th, reducedMotion: 'reduce', ...(role !== 'guest' ? { storageState: `${S}/auth/${role}.json` } : {}) });
  const p = await c.newPage(); await p.goto(B + url, { waitUntil: 'networkidle' });
  if (z) await p.addStyleTag({ content: 'html{font-size:200% !important}' });
  await p.waitForTimeout(250); await p.evaluate(() => document.activeElement?.blur?.());
  await p.screenshot({ path: `${outDir}/${id}-${w}${z ? '-200' : ''}-${th}.png`, fullPage: true });
  if (w === 1440 && th === 'light' && !z) { const seq = []; for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); seq.push(await p.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return `${e.tagName.toLowerCase()}:${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 18)}${s.outlineStyle === 'none' ? ' [NO-RING]' : ''}`; })); } kbd[id] = seq; }
  await c.close();
}
await b.close(); console.log(JSON.stringify(kbd));
