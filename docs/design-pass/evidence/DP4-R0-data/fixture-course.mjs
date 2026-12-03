// DP4 direction audit fixture: one paid course with modules, a preview lesson with a document,
// a discussion thread and reviews. Run-scoped slug `dp4-audit-*`; archived after the audit.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const FE = '/Users/strelia/projects/courses/frontend';
const require = createRequire(FE + '/package.json');
const { request } = require('@playwright/test');
const S = process.argv[2];
const BASE = 'http://localhost:8080';
const H = { Origin: BASE };
const STUDENT = '40000000-0000-4000-8000-000000000001';
const INSTRUCTOR = '40000000-0000-4000-8000-000000000002';
const ns = 'dp4-audit-' + Date.now().toString(36);
const admin = await request.newContext({ baseURL: BASE, storageState: `${S}/auth/admin.json`, extraHTTPHeaders: H });
const student = await request.newContext({ baseURL: BASE, storageState: `${S}/auth/student.json`, extraHTTPHeaders: H });
const instr = await request.newContext({ baseURL: BASE, storageState: `${S}/auth/instructor.json`, extraHTTPHeaders: H });
const ok = async (r, what) => { if (!r.ok()) throw new Error(`${what}: ${r.status()} ${await r.text()}`); const tx = await r.text(); console.log(what, r.status()); return tx ? JSON.parse(tx) : {}; };
const draft = {
  slug: ns,
  title: 'Go: конкурентність без болю',
  summary: 'Горутини, канали й контекст на реальних задачах бекенду — від гонок даних до graceful shutdown.',
  description: 'Курс для розробників, які вже пишуть на Go і хочуть упевнено працювати з конкурентністю. Ви розберете модель пам’яті, канали й select, пакет context, патерни worker pool і pipeline, а також навчитеся знаходити гонки даних за допомогою race detector.',
  instructorId: INSTRUCTOR,
};
let c = await ok(await admin.post('/api/v1/admin/courses', { data: draft }), 'create');
const L = (t, p = false) => ({ id: randomUUID(), title: t, isPreview: p });
const modules = [
  { id: randomUUID(), title: 'Основи конкурентності', lessons: [L('Горутини і планувальник Go', true), L('Канали: буферизовані й небуферизовані'), L('select і таймаути')] },
  { id: randomUUID(), title: 'Контекст і скасування', lessons: [L('Пакет context на практиці'), L('Graceful shutdown HTTP-сервера')] },
  { id: randomUUID(), title: 'Патерни', lessons: [L('Worker pool'), L('Pipeline і fan-out/fan-in'), L('Пошук гонок даних з -race')] },
];
c = await ok(await admin.put(`/api/v1/admin/courses/${c.id}`, { data: { expectedUpdatedAt: c.updatedAt, course: draft, modules } }), 'save');
c = await ok(await admin.put(`/api/v1/admin/courses/${c.id}`, { data: { expectedUpdatedAt: c.updatedAt, course: { ...draft, price: { minor: 189000, currency: 'UAH' } }, modules } }), 'price');
const lesson = modules[0].lessons[0].id;
const docPath = `/api/v1/admin/lessons/${lesson}/document`;
const para = (text) => ({ type: 'paragraph', spans: [{ text }] });
const d = await ok(await admin.put(docPath, { data: { expectedUpdatedAt: null, document: { schemaVersion: 1, locale: 'uk', sections: [
  { id: 'intro', type: 'text', content: { blocks: [
    para('Горутина — це легкий потік виконання, яким керує рантайм Go, а не операційна система. Стек горутини починається з кількох кілобайтів і росте за потреби, тому програма може тримати сотні тисяч горутин одночасно.'),
    para('Планувальник Go розподіляє горутини між потоками ОС за моделлю G-M-P. У цьому уроці ми подивимося, коли горутина поступається процесором, чому блокувальний системний виклик не зупиняє решту програми і як GOMAXPROCS впливає на паралелізм.'),
  ] } },
] } } }), 'doc');
await ok(await admin.post(`${docPath}/publish`, { data: { expectedUpdatedAt: d.updatedAt } }), 'publish doc');
c = await ok(await admin.post(`/api/v1/admin/courses/${c.id}/status`, { data: { expectedUpdatedAt: c.updatedAt, status: 'published' } }), 'publish');
await ok(await admin.post(`/api/v1/admin/courses/${c.id}/grants`, { data: { userId: STUDENT, reason: 'DP4 direction audit fixture' } }), 'grant');
const cp = `/api/v1/learn/lessons/${lesson}/comments`;
const q = await ok(await student.post(cp, { data: { body: 'Чому runtime.Gosched() майже ніколи не потрібен у сучасному Go? У старих прикладах він трапляється часто.' } }), 'comment1');
const r1 = await instr.post(cp, { data: { body: 'Бо з Go 1.14 планувальник витісняє горутини асинхронно: довгий цикл без викликів функцій більше не блокує інших. Gosched лишився для рідкісних випадків.', parentId: q.id } });
console.log('instructor reply', r1.status());
await ok(await student.post(cp, { data: { body: 'Дякую! А як подивитися, скільки потоків ОС реально використовує програма?', parentId: q.id } }), 'reply2');
await ok(await student.post(cp, { data: { body: 'Порада: GODEBUG=schedtrace=1000 друкує стан планувальника щосекунди — дуже наочно для цього уроку.' } }), 'comment3');
// Reviews by other authors (no public API to create accounts in bulk) — same SQL shape as ratings.spec.ts.
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;
const reviews = [
  [5, 'Найкраще пояснення context, яке я бачив. Після курсу переписав shutdown у двох сервісах.', 'Олена Ковальчук'],
  [4, 'Дуже практично, особливо worker pool. Хотілося б більше про профілювання.', 'Андрій Мельник'],
  [5, 'Race detector тепер у кожному CI. Уроки короткі й по суті.', 'Ірина Бондар'],
];
const st = reviews.flatMap(([s, b, n], i) => {
  const a = randomUUID();
  return [
    `INSERT INTO users(id,email,display_name,role,password_hash) VALUES (${lit(a)}::uuid,${lit(`${ns}-${i}@example.test`)},${lit(n)},'student','x')`,
    `INSERT INTO discussion_reviews(id,course_id,author_id,stars,body,completed_lessons,total_lessons,created_at) VALUES (gen_random_uuid(),${lit(c.id)}::uuid,${lit(a)}::uuid,${s},${lit(b)},8,8,now()-interval '${i + 1} days')`,
  ];
});
execFileSync('docker', ['compose', 'exec', '-T', 'postgres', 'psql', '-v', 'ON_ERROR_STOP=1', '-U', 'courses', '-d', 'courses', '-c', st.join('; ')], { cwd: '/Users/strelia/projects/courses', stdio: 'inherit' });
writeFileSync(`${S}/fixture.json`, JSON.stringify({ id: c.id, slug: ns, lesson }, null, 1));
console.log(JSON.stringify({ slug: ns, lesson }));
await Promise.all([admin.dispose(), student.dispose(), instr.dispose()]);
