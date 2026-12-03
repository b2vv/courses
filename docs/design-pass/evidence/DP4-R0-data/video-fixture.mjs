// Adds Ready media + a Ukrainian transcript to the DP4 audit preview lesson, via the editor upload (production path, as transcript.spec.ts:250–331).
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
const require = createRequire('/Users/strelia/projects/courses/frontend/package.json');
const { chromium } = require('@playwright/test');
const S = process.argv[2]; const B = 'http://localhost:8080'; const H = { Origin: B };
const fx = JSON.parse(readFileSync(`${S}/fixture.json`, 'utf8'));
const b = await chromium.launch(); const c = await b.newContext({ baseURL: B, storageState: `${S}/auth/admin.json`, viewport: { width: 1440, height: 900 } }); const p = await c.newPage();
await p.goto(`/admin/courses/${fx.id}`); await p.getByRole('tab', { name: /Lessons|Уроки/ }).click();
const lesson = p.getByRole('group', { name: 'Модуль 1', exact: true }).getByRole('group', { name: 'Урок 1', exact: true });
await p.getByRole('button', { name: 'Розгорнути урок 1 у модулі 1' }).click().catch(()=>{});
await lesson.getByRole('button', { name: /^(Завантажити відео|Замінити відео)$/ }).waitFor();
const minted = p.waitForResponse((r) => new URL(r.url()).pathname === `/api/v1/admin/lessons/${fx.lesson}/video` && r.request().method() === 'POST');
await lesson.locator('input[type="file"]:not(.admin-audio-field input)').setInputFiles('/Users/strelia/projects/courses/frontend/playwright/.fixtures/e2e-640x360.mp4');
console.log('mint', (await minted).status());
let state = ''; for (let i = 0; i < 240 && state !== 'ready'; i++) { const r = await p.request.get(`/api/v1/admin/courses/${fx.id}/videos`); const j = await r.json(); state = j.items?.find((x) => x.lessonId === fx.lesson)?.state ?? 'absent'; if (state === 'failed') break; await p.waitForTimeout(1000); }
console.log('state', state);
const w = await p.request.put(`/api/v1/admin/lessons/${fx.lesson}/transcript`, { headers: H, data: { language: 'uk', segments: [
  { id: randomUUID(), startMs: 0, endMs: 900, text: 'Горутина — легкий потік виконання.', documentIds: [] },
  { id: randomUUID(), startMs: 1000, endMs: 1900, text: 'Планувальник розподіляє горутини між потоками.', documentIds: [] } ] } });
console.log('transcript', w.status(), w.status() === 200 ? '' : await w.text());
await b.close();
