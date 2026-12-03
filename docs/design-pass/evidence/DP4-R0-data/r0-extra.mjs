// DP4 R0 supplementary evidence (review R0-01/03/04). Usage: node r0-extra.mjs <scratch> <out.json> <shotsDir>
import { createRequire } from 'node:module'; import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire('/Users/strelia/projects/courses/frontend/package.json'); const { chromium, request } = require('@playwright/test');
const [S, out, shots] = process.argv.slice(2); const B = 'http://localhost:8080';
const SL = 'dp4-audit-mx61xdyc', LS = '83245626-73f4-4961-8d38-edeaba926fab'; const order = JSON.parse(readFileSync(`${S}/fixture-order.json`, 'utf8'));
const R = {}; const b = await chromium.launch();
const ctxFor = (role, o = {}) => b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', ...(role !== 'guest' ? { storageState: `${S}/auth/${role}.json` } : {}), ...o });
const zoom = (p) => p.addStyleTag({ content: 'html{font-size:200% !important}' });
// focused element: its rect, ring extent from computed outline, and whether the ring is inside the viewport and the shell
const focusInfo = (p) => p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e); const r = e.getBoundingClientRect(); const ext = (parseFloat(s.outlineWidth) || 0) + (parseFloat(s.outlineOffset) || 0); const shell = e.closest('.shell')?.getBoundingClientRect(); const W = document.documentElement.clientWidth;
  return { el: `${e.tagName.toLowerCase()}«${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 22)}»`, rect: [r.left, r.top, r.width, r.height].map(Math.round), ring: s.outlineStyle !== 'none' ? `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} +${s.outlineOffset}` : 'NONE', ringInViewport: r.left - ext >= 0 && r.right + ext <= W, ringInShell: shell ? (r.left - ext >= shell.left - 0.5 && r.right + ext <= shell.right + 0.5) : null }; });
async function tabTo(p, pred, max = 60) { for (let i = 0; i < max; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(pred)) return true; } return false; }

// A. Tab walks (1440 light): 12 stops per page, with ring paint
for (const [id, role, url] of [['catalog', 'guest', '/courses'], ['course', 'guest', `/courses/${SL}`], ['learn', 'student', '/learn'], ['account', 'student', '/settings/account'], ['lesson', 'student', `/learn/${SL}/${LS}`], ['order', 'student', order.orderUrl]]) {
  const c = await ctxFor(role); const p = await c.newPage(); await p.goto(B + url, { waitUntil: 'networkidle' }); const seq = [];
  for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); const f = await focusInfo(p); seq.push(f ? `${f.el} ${f.ring}` : 'BODY'); }
  R[`A tab ${id}`] = seq; await c.close();
}
// B. Footer: computed values; every footer link focused by keyboard, UA/EN, guest/student, widths
for (const role of ['guest', 'student']) for (const lang of ['UA', 'EN']) for (const [w, h, z] of [[1440, 900], [768, 1024], [390, 844], [320, 720, 1], [768, 1024, 1]]) {
  const c = await ctxFor(role, { viewport: { width: w, height: h } }); const p = await c.newPage(); await p.goto(`${B}/courses`, { waitUntil: 'networkidle' });
  if (lang === 'EN') { const en = p.getByRole('button', { name: 'EN' }).first(); if (await en.isVisible()) await en.click(); else { await p.getByRole('button', { name: /Меню|Menu/ }).click(); await p.getByRole('button', { name: 'EN' }).last().click(); await p.keyboard.press('Escape'); } await p.waitForTimeout(300); }
  if (z) await zoom(p); await p.waitForTimeout(150);
  const rows = []; let n = 0;
  while (n < 4 && await tabTo(p, () => !!document.activeElement?.closest('.footer-links'), 80)) { rows.push(await focusInfo(p)); n++; if (!(await p.evaluate(() => !!document.activeElement?.closest('.footer-links')?.querySelectorAll('a')[[...document.activeElement.closest('.footer-links').querySelectorAll('a')].indexOf(document.activeElement) + 1]))) break; }
  R[`B footer ${role} ${lang} ${w}${z ? '@200' : ''}`] = { links: rows, oneBand: await p.evaluate(() => { const a = document.querySelector('.footer-brand').getBoundingClientRect(), b = document.querySelector('.footer-links').getBoundingClientRect(); return Math.abs(a.top - b.top) < 2 && a.right <= b.left; }), docW: await p.evaluate(() => document.documentElement.scrollWidth) };
  if (role === 'guest' && lang === 'UA' && w === 1440) R['B footer computed'] = await p.evaluate(() => { const g = (s, k) => getComputedStyle(document.querySelector(s))[k]; return { size: g('.site-footer', 'fontSize'), borderTop: g('.site-footer', 'borderTopColor'), bg: g('.site-footer', 'backgroundColor'), linkWeight: g('.footer-links a', 'fontWeight'), headingWeight: g('.footer-links strong', 'fontWeight'), wordmark: `${g('.site-footer .wordmark', 'fontSize')}/${g('.site-footer .wordmark', 'fontWeight')}`, tile: g('.site-footer .wordmark > span', 'backgroundColor') }; });
  await c.close();
}
// C. Nav states: light and dark, current hovered and other hovered
for (const scheme of ['light', 'dark']) for (const target of ['Каталог', 'Моє навчання']) {
  const c = await ctxFor('student', { colorScheme: scheme }); const p = await c.newPage(); await p.goto(`${B}/courses`, { waitUntil: 'networkidle' });
  await p.locator('.client-primary-nav a', { hasText: target }).hover(); await p.waitForTimeout(100);
  R[`C nav ${scheme} hover=${target}`] = await p.evaluate(() => [...document.querySelectorAll('.client-primary-nav a')].map((a) => { const s = getComputedStyle(a); return `${a.textContent}${a.getAttribute('aria-current') ? '[current]' : ''}: border ${s.borderBottomWidth} ${s.borderBottomColor}, deco ${s.textDecorationLine}, color ${s.color}`; }));
  await c.close();
}
// D. Compact header: controls, menu inset, Escape, focus return (390, guest+student, light/dark, forced colors at 390@200)
for (const [role, scheme, fc, z] of [['guest', 'light', 'none'], ['student', 'dark', 'none'], ['guest', 'light', 'active', 1]]) {
  const c = await ctxFor(role, { viewport: { width: 390, height: 844 }, colorScheme: scheme, forcedColors: fc }); const p = await c.newPage(); await p.goto(`${B}/courses`, { waitUntil: 'networkidle' }); if (z) await zoom(p); await p.waitForTimeout(150);
  const ctrls = await p.evaluate(() => [...document.querySelectorAll('.site-header a, .site-header button')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && e.offsetParent !== null).map((e) => { const r = e.getBoundingClientRect(); return `${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 20)} ${Math.round(r.width)}x${Math.round(r.height)}`; }));
  const menu = p.getByRole('button', { name: 'Меню' }); await menu.focus(); await p.keyboard.press('Enter'); await p.getByRole('dialog').waitFor();
  const card = await p.evaluate(() => { const r = document.querySelector('.ui-menu-card').getBoundingClientRect(); return { top: Math.round(r.top), rightInset: Math.round(document.documentElement.clientWidth - r.right) }; });
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  R[`D compact ${role} ${scheme} fc=${fc}${z ? ' @200' : ''}`] = { ctrls, card, closed: (await p.getByRole('dialog').count()) === 0, focusBack: await p.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 12)), mark: await p.evaluate(() => { const s = getComputedStyle(document.querySelector('.client-wordmark-mark')); return `${s.backgroundColor} / ${s.color} / ${s.borderTopColor}`; }) };
  if (fc === 'active') await p.screenshot({ path: `${shots}/compact-forced-colors-390-200.png`, clip: { x: 0, y: 0, width: 390, height: 120 } });
  await c.close();
}
// E. Exit link («На клієнт»): reload proven by a sentinel, then client menu styles
{ const c = await ctxFor('admin', { viewport: { width: 390, height: 844 } }); const p = await c.newPage(); await p.goto(`${B}/admin`, { waitUntil: 'networkidle' }); await p.evaluate(() => { window.__dp4 = 1; });
  const drawer = p.getByRole('button', { name: /меню|Меню|навігац/i }).first(); if (await drawer.count()) await drawer.click().catch(() => {});
  await p.getByRole('link', { name: /На клієнт/ }).first().click(); await p.waitForLoadState('networkidle');
  const sentinel = await p.evaluate(() => window.__dp4 ?? null); const bodySurface = await p.evaluate(() => document.body.dataset.surface ?? null);
  await p.getByRole('button', { name: 'Меню' }).click(); await p.getByRole('dialog').waitFor();
  R['E exit link'] = { url: p.url().replace(B, ''), sentinel, bodySurface, menuH2: await p.evaluate(() => getComputedStyle(document.querySelector('.ui-menu-card-head h2')).fontSize), menuBtnRadius: await p.evaluate(() => getComputedStyle(document.querySelector('.ui-menu-card .ui-button')).borderRadius), inShellBtnRadius: await p.evaluate(() => getComputedStyle(document.querySelector('.site-header .ui-button')).borderRadius) };
  await c.close(); }
// F. Course pending and failure states (SPA move from the catalog), light and dark, 1440 and 320@200
for (const scheme of ['light', 'dark']) for (const [w, h, z] of [[1440, 900], [320, 720, 1]]) {
  const c = await ctxFor('guest', { viewport: { width: w, height: h }, colorScheme: scheme }); const p = await c.newPage();
  const isRead = (u) => new URL(u).pathname === `/api/v1/courses/${SL}`;
  await p.goto(`${B}/courses`, { waitUntil: 'networkidle' }); if (z) await zoom(p);
  await p.route((u) => isRead(u.toString()), async (r) => { await new Promise((res) => setTimeout(res, 2500)); await r.continue(); });
  await p.getByRole('link', { name: 'Go: конкурентність без болю', exact: true }).first().click();
  const st = p.getByRole('status').filter({ hasText: /Завантажуємо курс/ }); await st.waitFor({ timeout: 5000 }).catch(() => {});
  const pending = await p.evaluate(() => { const s = [...document.querySelectorAll('[role=status]')].find((e) => /Завантажуємо курс/.test(e.textContent)); if (!s) return null; const r = s.getBoundingClientRect(); return { h1: document.querySelectorAll('main h1').length, rect: [r.left, r.width].map(Math.round), W: document.documentElement.clientWidth }; });
  await p.waitForLoadState('networkidle'); await p.unrouteAll();
  await p.goto(`${B}/courses`, { waitUntil: 'networkidle' }); if (z) await zoom(p);
  await p.route((u) => isRead(u.toString()), (r) => r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'dependency_unavailable', message: 'down', requestId: 'dp4' } }) }));
  await p.getByRole('link', { name: 'Go: конкурентність без болю', exact: true }).first().click();
  const alert = p.getByRole('alert'); await alert.getByRole('heading').first().waitFor({ timeout: 8000 }).catch(() => {});
  const retry = alert.getByRole('link', { name: 'Спробувати ще раз' }); let retryFocus = null;
  if (await retry.count()) { await tabTo(p, () => /Спробувати ще раз/.test(document.activeElement?.textContent ?? ''), 40); retryFocus = await focusInfo(p); }
  R[`F course states ${scheme} ${w}${z ? '@200' : ''}`] = { pending, failure: await p.evaluate(() => { const h = document.querySelector('[role=alert] h1, [role=alert] h2'); return h ? `${h.tagName} ${getComputedStyle(h).fontSize} «${h.textContent.trim()}»` : null; }), retryFocus, docW: await p.evaluate(() => document.documentElement.scrollWidth) };
  if (scheme === 'light' && z) await p.screenshot({ path: `${shots}/course-failure-320-200.png`, fullPage: true });
  await c.close();
}
// G. Programme residue at 320@200: overflowing elements with ancestry, preview link, its text and focus ring
{ const c = await ctxFor('guest', { viewport: { width: 320, height: 720 } }); const p = await c.newPage(); await p.goto(`${B}/courses/${SL}`, { waitUntil: 'networkidle' }); await zoom(p); await p.waitForTimeout(200);
  R['G programme 320@200'] = await p.evaluate(() => { const W = document.documentElement.clientWidth; const path = (e) => { const a = []; for (let x = e; x && x !== document.body && a.length < 6; x = x.parentElement) a.push(x.tagName.toLowerCase() + (x.className && typeof x.className === 'string' ? '.' + x.className.trim().split(/\s+/)[0] : '')); return a.join(' < '); };
    const over = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > W + 1 || r.left < -1); }).map((e) => ({ path: path(e), left: Math.round(e.getBoundingClientRect().left), right: Math.round(e.getBoundingClientRect().right) }));
    const link = document.querySelector('.course-preview-link'); const lr = link.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(link); const tr = range.getBoundingClientRect();
    const shell = document.querySelector('main.shell, main .shell, .main-content').getBoundingClientRect(); const h1 = document.querySelector('main h1').getBoundingClientRect(); const hdr = document.querySelector('.site-header .header-inner').getBoundingClientRect(); const ftr = document.querySelector('.footer-grid').getBoundingClientRect();
    return { W, docW: document.documentElement.scrollWidth, over, previewLink: [lr.left, lr.right].map(Math.round), previewText: [tr.left, tr.right].map(Math.round), shell: [shell.left, shell.right].map(Math.round), h1: [h1.left, h1.right].map(Math.round), headerInner: [hdr.left, hdr.right].map(Math.round), footerGrid: [ftr.left, ftr.right].map(Math.round) }; });
  await tabTo(p, () => document.activeElement?.classList.contains('course-preview-link'), 40); R['G preview focus 320@200'] = await focusInfo(p);
  await c.close(); }
// H. Order page (existing pending order) 1440 and 390, light; capture
for (const [w, h] of [[1440, 900], [390, 844]]) { const c = await ctxFor('student', { viewport: { width: w, height: h } }); const p = await c.newPage(); await p.goto(B + order.orderUrl, { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  R[`H order ${w}`] = await p.evaluate(() => [...document.querySelectorAll('main h1, main h2')].map((e) => `${e.tagName} ${getComputedStyle(e).fontSize} «${e.textContent.trim().slice(0, 30)}»`)); await p.screenshot({ path: `${shots}/order-${w}-light.png`, fullPage: true }); await c.close(); }
await b.close(); writeFileSync(out, JSON.stringify(R, null, 1)); console.log('keys', Object.keys(R).length);
