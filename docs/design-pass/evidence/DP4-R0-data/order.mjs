import { createRequire } from 'node:module';
const require = createRequire('/Users/strelia/projects/courses/frontend/package.json'); const { chromium } = require('@playwright/test');
const S = process.argv[2]; const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 1440, height: 900 }, storageState: `${S}/auth/student.json` }); const p = await c.newPage();
await p.goto('http://localhost:8080/orders/00000000-0000-4000-8000-000000000000', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
console.log(await p.evaluate(() => [...document.querySelectorAll('h1')].map(e => e.textContent.trim() + ' ' + getComputedStyle(e).fontSize)));
await b.close();
