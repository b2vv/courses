import { createRequire } from 'node:module'; import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire('/Users/strelia/projects/courses/frontend/package.json'); const { chromium } = require('@playwright/test');
const [S, out] = process.argv.slice(2); const B = 'http://localhost:8080'; const SL = 'dp4-audit-mx61xdyc'; const R = {};
const b = await chromium.launch();
for (const scheme of ['light', 'dark']) for (const [w, h, z] of [[1440, 900], [320, 720, 1]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, reducedMotion: 'reduce' }); const p = await c.newPage();
  await p.goto(`${B}/courses`, { waitUntil: 'networkidle' }); if (z) await p.addStyleTag({ content: 'html{font-size:200% !important}' });
  await p.route((u) => u.pathname === `/api/v1/courses/${SL}`, async (r) => { await new Promise((res) => setTimeout(res, 3000)); await r.continue(); });
  await p.getByRole('heading', { name: 'Go: конкурентність без болю' }).getByRole('link').click();
  const st = p.getByRole('status').filter({ hasText: /^Завантажуємо курс$/ }); await st.waitFor({ timeout: 5000 });
  const bx = await st.boundingBox(); const txt = await st.textContent();
  R[`pending ${scheme} ${w}${z ? '@200' : ''}`] = { text: txt.trim(), mainH1: await p.locator('main h1').allTextContents(), statusRect: [Math.round(bx.x), Math.round(bx.x + bx.width)], W: w, docW: await p.evaluate(() => document.documentElement.scrollWidth) };
  await p.unrouteAll({ behavior: 'ignoreErrors' }); await c.close();
}
await b.close(); writeFileSync(out, JSON.stringify(R, null, 1)); console.log(JSON.stringify(R));
