// DP4 R0 before/after harness. Usage: node r0-measure.mjs <scratch> <out.json>
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire('/Users/strelia/projects/courses/frontend/package.json');
const { chromium, request } = require('@playwright/test');
const [S, out] = process.argv.slice(2);
const B = 'http://localhost:8080', SL = 'dp4-audit-mx61xdyc', LS = '83245626-73f4-4961-8d38-edeaba926fab';
const R = {}; const b = await chromium.launch();
const ctxFor = (role, o = {}) => b.newContext({ viewport: { width: 1440, height: 900 }, ...(role !== 'guest' ? { storageState: `${S}/auth/${role}.json` } : {}), ...o });
const zoom = (p) => p.addStyleTag({ content: 'html{font-size:200% !important}' });
const cs = (p, sel, props) => p.evaluate(([sel, props]) => [...document.querySelectorAll(sel)].slice(0, 4).map((e) => Object.fromEntries(props.map((k) => [k, getComputedStyle(e)[k]]))), [sel, props]);
const box = (p, sel) => p.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }, sel);
const overflow = (p) => p.evaluate(() => { const W = document.documentElement.clientWidth; return { W, docW: document.documentElement.scrollWidth, over: [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > W + 1; }).map((e) => `${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : ''}@${Math.round(e.getBoundingClientRect().right)}`).slice(0, 12) }; });

// 1. headings by route (1440, 16 px root)
const rows = [['guest', '/courses'], ['guest', `/courses/${SL}`], ['guest', '/courses/no-such-course-dp4'], ['guest', '/no-such-page-dp4'], ['guest', '/login'], ['guest', '/'], ['student', '/learn'], ['student', '/settings/account'], ['student', `/learn/${SL}/${LS}`], ['student', '/admin/courses'], ['admin', '/admin'], ['instructor', '/teach']];
for (const [role, url] of rows) {
  const c = await ctxFor(role); const p = await c.newPage(); await p.goto(B + url, { waitUntil: 'networkidle' });
  R[`H ${role} ${url}`] = await p.evaluate(() => [...document.querySelectorAll('h1,h2')].slice(0, 8).map((e) => `${e.tagName}${e.className ? '.' + e.className : ''} ${getComputedStyle(e).fontSize}/${getComputedStyle(e).fontWeight} «${e.textContent.trim().slice(0, 24)}»`));
  R[`btnRadius ${role} ${url}`] = (await cs(p, 'main .ui-button:not(.ui-button--quiet)', ['borderRadius']))[0] ?? null;
  await c.close();
}
// 2. header + footer geometry and type
for (const [w, h, z] of [[1440, 900], [1089, 800], [1088, 800], [1024, 768], [768, 1024], [513, 800, 1], [512, 800, 1], [390, 844], [390, 844, 1], [385, 800], [384, 800], [320, 720], [320, 720, 1], [767, 900], [768, 900, 1]]) {
  for (const role of ['guest', 'student']) {
    const c = await ctxFor(role, { viewport: { width: w, height: h } }); const p = await c.newPage(); await p.goto(`${B}/courses/${SL}`, { waitUntil: 'networkidle' }); if (z) await zoom(p); await p.waitForTimeout(150);
    R[`G ${role} ${w}${z ? '@200' : ''}`] = {
      header: await box(p, '.site-header'), wide: await p.evaluate(() => getComputedStyle(document.querySelector('.client-primary-nav')).display), loginBeside: await p.evaluate(() => { const e = document.querySelector('.header-compact-login'); return e ? getComputedStyle(e).display : 'absent'; }), wordmarkText: await p.evaluate(() => getComputedStyle(document.querySelector('.client-wordmark-text')).display),
      wordmark: (await cs(p, '.client-wordmark', ['fontSize', 'fontWeight']))[0], mark: (await cs(p, '.client-wordmark-mark', ['backgroundImage', 'backgroundColor', 'boxShadow', 'color']))[0],
      nav: await cs(p, '.client-primary-nav a', ['fontSize', 'fontWeight', 'borderBottomColor', 'borderBottomWidth', 'backgroundColor']),
      footer: await box(p, '.site-footer'), footerBrand: await box(p, '.footer-brand'), footerLinks: await box(p, '.footer-links'), footerType: (await cs(p, '.site-footer', ['fontSize', 'backgroundColor']))[0], footerWordmark: (await cs(p, '.site-footer .wordmark', ['fontSize']))[0], footerLinkH: await p.evaluate(() => [...document.querySelectorAll('.footer-links a')].map((a) => Math.round(a.getBoundingClientRect().height))),
      overflow: await overflow(p),
    };
    await c.close();
  }
}
// 3. overflow scan on other pages at 320/390 @200
for (const url of ['/courses', '/', '/login', '/courses/go-backend-foundations']) for (const w of [390, 320]) { const c = await ctxFor('guest', { viewport: { width: w, height: 800 } }); const p = await c.newPage(); await p.goto(B + url, { waitUntil: 'networkidle' }); await zoom(p); await p.waitForTimeout(150); R[`O ${url} ${w}@200`] = await overflow(p); await c.close(); }
// 4. nav states (signed-in /courses, wide) incl. forced colors
for (const fc of ['none', 'active']) {
  const c = await ctxFor('student', { forcedColors: fc }); const p = await c.newPage(); await p.goto(`${B}/courses`, { waitUntil: 'networkidle' });
  await p.locator('.client-primary-nav a', { hasText: 'Моє навчання' }).hover();
  R[`N hover fc=${fc}`] = await cs(p, '.client-primary-nav a', ['borderBottomColor', 'borderBottomWidth', 'textDecorationLine', 'backgroundColor', 'outlineStyle']);
  await p.locator('.client-primary-nav a', { hasText: 'Моє навчання' }).focus(); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab');
  R[`N focus fc=${fc}`] = await cs(p, '.client-primary-nav a', ['borderBottomColor', 'outlineStyle', 'outlineWidth']);
  await p.screenshot({ path: `${S}/r0-nav-fc-${fc}-${out.includes('after') ? 'after' : 'before'}.png`, clip: { x: 0, y: 0, width: 1440, height: 90 } });
  await c.close();
}
// 5. dialogs: admin draft delete (cancel), teach report (not submitted)
{ const c = await ctxFor('admin'); const p = await c.newPage(); await p.goto(`${B}/admin`, { waitUntil: 'networkidle' });
  const del = p.getByRole('button', { name: /^Видалити чернетку/ }).first();
  if (await del.count()) { await del.click(); await p.getByRole('dialog').waitFor();
    R['D admin delete'] = { h1: (await cs(p, 'main h1', ['fontSize']))[0], dialogH2: (await cs(p, '[role=dialog] h2', ['fontSize', 'color']))[0], dialogBtn: (await cs(p, '[role=dialog] .ui-button', ['borderRadius', 'backgroundColor']))[0], bodySurface: await p.evaluate(() => document.body.dataset.surface ?? null) };
    await p.keyboard.press('Escape'); } else R['D admin delete'] = 'no draft row';
  await c.close(); }
{ const c = await ctxFor('instructor'); const p = await c.newPage(); const ids = JSON.parse(readFileSync(`${S}/fixture.json`, 'utf8')); await p.goto(`${B}/teach/courses/${ids.id}`, { waitUntil: 'networkidle' });
  const rep = p.getByRole('button', { name: 'Поскаржитися', exact: true }).first();
  if (await rep.count()) { await rep.click(); await p.getByRole('dialog').waitFor();
    R['D teach report'] = { h1: (await cs(p, 'main h1', ['fontSize']))[0], dialogH2: (await cs(p, '[role=dialog] h2', ['fontSize', 'color']))[0], dialogBtn: (await cs(p, '[role=dialog] .ui-button', ['borderRadius', 'backgroundColor']))[0] };
    await p.keyboard.press('Escape'); } else R['D teach report'] = 'no report button';
  await c.close(); }
// 6. surface crossings: exit link reload; sign-out same-document (fresh admin session)
for (const scheme of ['light', 'dark']) {
  const api = await request.newContext({ baseURL: B, extraHTTPHeaders: { Origin: B } });
  const src = readFileSync('/Users/strelia/projects/courses/frontend/e2e/auth.ts', 'utf8'); const blk = src.match(/admin:\s*\{([^}]*)\}/)[1];
  await api.post('/api/v1/auth/login', { data: { email: blk.match(/email:\s*'([^']+)'/)[1], password: blk.match(/password:\s*'([^']+)'/)[1] } });
  const st = await api.storageState(); await api.dispose();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, storageState: st }); const p = await c.newPage();
  await p.goto(`${B}/admin`, { waitUntil: 'networkidle' }); await p.evaluate(() => { window.__dp4 = 1; });
  const menuBtn = p.getByRole('button', { name: /Меню|Відкрити меню/ }).first(); if (await menuBtn.count()) await menuBtn.click().catch(() => {});
  await p.getByRole('button', { name: 'Вийти' }).first().click(); await p.waitForURL(/\/courses/); await p.waitForTimeout(500);
  const sentinel = await p.evaluate(() => window.__dp4 ?? null); const bodySurface = await p.evaluate(() => document.body.dataset.surface ?? null);
  await p.getByRole('button', { name: 'Меню' }).click(); await p.getByRole('dialog').waitFor();
  R[`X signout ${scheme}`] = { sentinel, bodySurface, menuH2: (await cs(p, '.ui-menu-card-head h2', ['fontSize']))[0], menuBtn: (await cs(p, '.ui-menu-card .ui-button', ['borderRadius', 'backgroundColor', 'color']))[0], inShellBtn: (await cs(p, '.site-header .ui-button', ['borderRadius']))[0] };
  await c.close();
}
await b.close();
writeFileSync(out, JSON.stringify(R, null, 1)); console.log('keys', Object.keys(R).length);
