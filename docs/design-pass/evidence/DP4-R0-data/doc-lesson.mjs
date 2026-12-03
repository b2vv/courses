import { createRequire } from 'node:module';
const require = createRequire('/Users/strelia/projects/courses/frontend/package.json'); const { request, chromium } = require('@playwright/test');
const S = process.argv[2]; const B = 'http://localhost:8080';
const adm = await request.newContext({ baseURL: B, storageState: `${S}/auth/admin.json`, extraHTTPHeaders: { Origin: B } });
const tree = await (await adm.get('/api/v1/admin/courses/d5ed1cef-c953-4f41-88d1-f6448370bb07')).json();
const lesson = tree.modules[0].lessons[1].id;
const doc = `/api/v1/admin/lessons/${lesson}/document`;
const cur = await adm.get(doc); let exp = null; if (cur.ok()) { const j = await cur.json(); exp = j.updatedAt ?? null; }
const sv = await adm.put(doc, { data: { expectedUpdatedAt: exp, document: { schemaVersion: 1, locale: 'uk', sections: [{ id: 'm', type: 'text', content: { blocks: [{ type: 'paragraph', spans: [{ text: 'Небуферизований канал передає значення лише тоді, коли відправник і отримувач зустрілися.' }] }] } }] } } });
const sj = await sv.json(); const pb = await adm.post(`${doc}/publish`, { data: { expectedUpdatedAt: sj.updatedAt } }); console.log('doc', sv.status(), 'publish', pb.status(), lesson);
const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 1440, height: 900 }, storageState: `${S}/auth/student.json` }); const p = await c.newPage();
await p.goto(`${B}/learn/dp4-audit-mx61xdyc/${lesson}`, { waitUntil: 'networkidle' });
console.log(JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('main h1, main h2')].map((e) => `${e.tagName} ${getComputedStyle(e).fontSize} «${e.textContent.trim().slice(0, 26)}»`))));
await b.close(); await adm.dispose();
