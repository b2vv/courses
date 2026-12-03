import { createRequire } from 'node:module';
const require = createRequire('/Users/strelia/projects/courses/frontend/package.json'); const { chromium } = require('@playwright/test');
const b = await chromium.launch();
for (const [w,h] of [[1024,768],[1440,900],[1920,1080]]) { const c = await b.newContext({ viewport:{width:w,height:h} }); const p = await c.newPage(); await p.goto('http://localhost:8080/courses',{waitUntil:'networkidle'});
  const t = await p.getByRole('heading',{level:1}).boundingBox(); const i = await p.getByRole('textbox').first().boundingBox();
  console.log(w, 'title', Math.round(t.y), Math.round(t.y+t.height), 'input', Math.round(i.y), Math.round(i.y+i.height), 'overlap', i.y < t.y+t.height && i.y+i.height > t.y); await c.close(); }
await b.close();
