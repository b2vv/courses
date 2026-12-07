# Агенда — що робити далі

| | |
|---|---|
| Дата | 2026-12-06 (rebuild після DP2-зрізів #116–#130, SA14 #125, DP4 і QA1–QA11 #131); попередній rebuild `ffd4166c` (2026-11-21) |
| Спирається на брифінг | [work/CTO-RESEARCH.md](CTO-RESEARCH.md), delta до **`6421096a`** у тому ж коміті, що й ця агенда (рядок «Гейт свіжості 2026-12-06»): 161 first-parent коміт; межі модулів, генерований контракт і залежності без змін, +міграція 00032 (SA14). |
| HEAD на момент агенди | `main` @ `6421096a`; `gh issue list --state open` → `[]` (**0 issues**); `gh pr list --state open` → `[]` (**0 open PR**). |
| Чи протух попередній вибір | Так: обраний хід DP1 виконано (#116), далі пройдено більшість DP2. Роадмап §24 завершено; деплой — відкладене людське рішення (Р1). |

**Зроблено з попередньої агенди** (`work/tasks.md` §design-pass, task records в `work/archive/`):

- **done: DP1 design-pass S1 → #116 / `dc0a8021`** (S-1 частково, S-3/S-4/S-5; закрив **M20** retry-форми).
- **done: DP2-зрізи** D5+TYPE #117, G0 #118, G0b #119, C2+C2b #120/#121, C3 #122, C3b #123, ACCT #124, LD #126, PL #127, CC #129; хвости DP2-REV1, DP2-NF1, DP2-ACC1, E2E-B19 → #130 / `cad6174e`.
- **done: SA14 атомарні переходи 2FA → #125 / `7e140cec`** (міграція 00032).
- **done: DP2-SRV1 атомарний запис коментаря й аудит модерації → #128 / `cff2e6f2`.**
- **done: DP4 статичний HTML-прототип клієнта, /teach і /admin** (722 сторінки, `design/prototype/`; прийнято власником 2026-12-05; `work/archive/dp4-client-redesign.md`). In-app R0 відкладено власником 2026-12-03 на незлитій гілці `dp4-r0-tokens-shell` (див. Р5).
- **done: QA1–QA11 → #131 / `deabbbee`** — ordered `make check` на `09cdb288` GATE_EXIT=0, unit 1842, e2e 209 (`work/archive/qa-product-fixes.md`). Закрив T0-1 (порожній `/teach`).
- **done: T1 робоче місце викладача → #132 / `b8cb4304`** (2026-12-07) — `make check` на `d0b3c2e1` GATE_EXIT=0, unit 1917, e2e 214. Закрив T1-1, T1-2.
- **done: D3 редактор уроку на вузькому екрані → #133 / `66dead93`** (2026-12-07) — `make check` на `3cc9add1` GATE_EXIT=0, unit 1917, e2e 215. Закрив D3-1, D3-2.
- **знято M9** (місце на Kiri): відтоді пройшли ordered gates #116–#131 без блоку за місцем; останній — `09cdb288`.

Цей rebuild не запускав builds/tests/Docker і не заявляє нового runtime/CI PASS.

## Джерела та кількість кандидатів (усі 6 пройдено)

К-сть — ходи/розвилки з реєстру нижче, **з перетинами**. Унікальних: **28**
(22 ходи: T1, DP2m, DP3, DR1, M3–M8, M10–M18, M21, D1, D2; 6 розвилок Р1–Р6).

| Джерело | К-сть | Суть / фільтр |
|---|---:|---|
| 1. Відкриті таски `work/` + gh | **5** | DP2 in_progress → T1 і повторні перевірки; DP3 planned (`work/tasks.md` §design-pass, `work/tasks/dp3-design-pass-report.md`); S01/S02 → D1/D2 (`work/tasks.md:40–41`). gh: 0 issues, 0 PR. Відфільтровано: QA1–QA11, DP4, DP2-* (done, archive); B01 `blocked` у `work/tasks.md:148`, але B-1 закрито #62 (брифінг §6) — рядок застарів, не кандидат. |
| 2. Зафіксований борг / limitations | **19** | M3–M8, M10–M18, M21 (як раніше); DP2m — minor D5-1 (`docs/design-pass/findings.md:81`; D3-2 закрито #133); DR1 — неперевірені фікси раунду 3 на гілці R0 (`work/archive/dp4-client-redesign.md:17`). M9, M20 знято. |
| 3. Ризики брифінгу §6 | **20** | Ті самі M-рядки + Р1/Р2/Р4 + оновлений рядок design-pass (T1-1, DP3, R0). |
| 4. Unchecked boxes у live specs/plans | **4** | 15 unchecked пунктів, усі в `work/DEPLOY-READINESS.md` → D1/D2/Р1/Р4, уже враховані. |
| 5. Skipped tests / disabled gates / TODO у коді | **0** | `git grep -n -E "test\.skip\|t\.Skip\(\|\.only\(\|TODO\|FIXME" -- backend frontend/src frontend/e2e` → 1: `t.Skip("no build info")`, `backend/internal/testsupport/containers/guard_test.go:17` — явна межа, не дефект. |
| 6. Невирішені продуктові розвилки | **6** | Р1–Р4 (як раніше); нові Р5 (доля in-app редизайну DP4) і Р6 (повернення до відкладених C1/D2). |

Кандидатів з міткою `⚠️ no source`: **0**.

## Кандидати по двох осях (розблоковує / зворотність)

| Хід | Джерело / стан | Розблоковує | Зворотність / ціна помилки |
|---|---|---|---|
| **T1. design-pass: робоче місце викладача** (`/teach/courses/<id>`) | `docs/design-pass/findings.md:83` T1-1 major: секції без карток і ритму, h1 без назви курсу, «Заблокувати» впритул до «Поскаржитися»; QA4 (#131) змінив лише тексти. Останній відкритий major DP2 на боці агента; план §5 ставить T0–T3 останніми | DP3 (звіт можна писати, коли major порожні або прийняті як обмеження). Попутно — повторна перевірка T0-1, T1-2 (QA3), D3-1 (F3 #108) без коду | Presentation-зміни, відкотні; модерація/блок — існуюча поведінка, не змінюється. Повний e2e (спільні стилі). |
| DP2m. Minor D5-1 (D3-2 закрито #133) | `findings.md:81` | Чистий реєстр перед DP3 | Дешево; можна в T1 або закрити як прийняті з датою. |
| DP3. design-pass звіт + фінальний gate | `work/tasks.md` DP3, `work/tasks/dp3-design-pass-report.md` | Закриття design-pass | Docs + gate; після T1. |
| DR1. Гілка R0 `dp4-r0-tokens-shell` | `work/archive/dp4-client-redesign.md:16–17` — фікси раунду 3 закомічено неперевіреними, рев'ю CHANGES REQUIRED | Залежить від Р5 | Гілка не злита — нічого не ламає; що довше лежить, то дорожчий rebase на `main`. |
| M21. M1: native amd64 proof | `docs/start-rsbuild-check/report.md` §Limitations | C5 доведено через Rosetta на task-owned builder; native amd64 (CI) не запускався, r2 exit 1 без причини. | Дешево, коли CI живий. Зараз workflow `foundation` має стан `disabled_manually` (`gh api …/actions/workflows`); останній run 2026-10-19 падав на старті з повідомленням про платежі/spending limit — історичний доказ, поточна причина не перевірена. Ввімкнення CI — рішення власника. |
| M3. Normal transcript +5 px при 390/200% | `docs/multi-subtitles/report.md:1008,1023` | Читання панелі без горизонтального виходу. | Дешевий CSS. Чи закрив його PL #127 / S1 #116 — не перевірено; read-only замір на 390/200%. |
| M4. Періодичне recovery загубленого upload enqueue | `docs/multi-audio/report.md:190–196` | Відновлення без рестарту worker. | Середня; не зараз без сценарію. |
| M5. Справжній sweep/PATCH race test | `docs/multi-audio/report.md:204–210` | Доказ row-lock. | Дешевий test-only. |
| M6. `awaiting_audio` у adminstats | `docs/multi-audio/report.md:239–240` | Правдивий media-лічильник. | Невеликий SQL/DTO/UI. |
| M7. Видима причина failed audio / заміни | `docs/multi-audio/report.md:275–278` | Автор розуміє падіння доріжки. | Середня: контракт+UI. |
| M8. Recovery version id замість `capturedAt` | `docs/multi-subtitles/report.md:541–544` | Колізія в одну ms. | Persisted формат; не зараз без повтору. |
| M10. Real Safari native playback/captions | `docs/playback/report.md:297–302`, `docs/multi-subtitles/report.md:1021–1022` | Native branch. | Потрібен реальний Safari. |
| M11. Playback proof: ABR / cadence / AV1 wire | `docs/playback/report.md:312–320,344–348` | Доказ shipped властивостей. | Тривалі прогони. |
| M12. ASR deadline/startup failure-path | `docs/asr/report.md:155–165` | Чесна named-failure fixture. | Спершу механізм. |
| M13. OpenTelemetry end-to-end spans | `work/backlog.md:143` | SSR→API→worker spans. | Дослідження read-only, помилка нічого не коштує; додавання spans — відкотний код. Не зараз: немає споживача. |
| M14. B-27 testcontainers retry removal | `work/backlog.md:7–33`; `backend/go.mod:17` | Прибирає wrapper, якщо release містить #3868. | Upstream status не перевірявся. |
| M15. Visual proof gaps: translucent contrast / Firefox zoom | `docs/admin-editor-ux/report.md:87–92`, `docs/multi-subtitles/report.md:248–258` | Виміряний composited contrast. | NOT_TESTED ≠ FAIL. |
| M16. R23 heartbeat 403 — механізм при повторі | `work/CTO-RESEARCH.md` §6 | Діагноз. | Читання логів/інструментація, повністю відкотні; без повтору нема що міряти. |
| M17. Identity integration одноразове падіння | `work/CTO-RESEARCH.md` §6 | Діагноз. | Читання K5-логу, без змін коду — дешево й відкотно; без повтору не відтворити. |
| M18. NAT-профіль `limit_req` | `work/CTO-RESEARCH.md` §6; `docs/readiness/report.md` §7 | Capacity під NAT. | Перед exposure. |
| D1. S01 TLS-залежні headers/cookies | `work/tasks.md:40`, `DEPLOY-READINESS.md` | HSTS/Secure на prod. | Конфіг відкотний, але HSTS кешується браузерами (max-age) — помилку не відкликати миттєво. **Блок Р1.** |
| D2. S02 `__Host-` session-cookie | `work/tasks.md:41` | Duplicate-cookie. | Дорожче: перейменування cookie розлогінює всіх, назад — ще раз. **Блок D1/Р1.** |

Named boundaries доставлених фаз (multi-audio S7/backfill, multi-subtitles plan §6, admin-editor-ux §5,
lesson-builder crash-window, adminstats placeholders, discussion pagination, transcript 87 rows) лишаються
у phase reports і цим документом не закриваються (повний перелік — агенда `63e5ebca`).

## Рішення людини (не ходи агента)

**Р1 — деплой лишається deferred** (`AGENTS.md:5`: “Production deployment was deferred by the owner on 2026-10-03”).

| Розвилка / джерело | Опції та ціна | Рекомендація з причиною | Розблоковує / зворотність |
|---|---|---|---|
| **Р5. Що робити з in-app редизайном DP4?** `work/archive/dp4-client-redesign.md:6,16` («Follow-up tasks are the owner's call») | (a) Лишити відкладеним: нічого не коштує зараз, гілка R0 старіє. (b) Перенести прототип у застосунок зрізами (R0 → екрани): великий обсяг, переробляє частину щойно закритих DP2-зрізів. (c) Закрити R0, брати з прототипу лише точкові рішення в задачі QA-типу. | **Вирішено: (a) до кінця DP3** (власник 2026-12-07, обрав варіант 1 «Відкласти, доки не закінчимо DP3»); (b)/(c) — знову до власника після звіту DP3. Підстава: спершу закрити design-pass по чинному дизайну, потім вирішувати (b)/(c) з повною картиною. | DR1; (b) — дорого, але відкотно (presentation). |
| **Р6. Повертатись до відкладених C1 (головна) і D2 (редактор курсу)?** `docs/design-pass/plan.md` §9 (власник 2026-11-23 / 2026-11-15) | (a) Ні, закрити в DP3 як прийняті обмеження з датою. (b) Окремі зрізи після T1. | **Власник 2026-12-07: «Разом з Р5»** — отже, теж після DP3; у звіті DP3 C1 і D2 позначаються як відкладені, а не як прийняті обмеження. Підстава: C1-1…3 (вигадані дані без demo, контраст) — це major на головній; якщо редизайн іде (Р5b), робити C1 у ньому, інакше — окремим зрізом. | DP3; відкотно. |
| **Р1. Коли відкривати production?** `AGENTS.md:5`; `DEPLOY-READINESS.md` | Test-mode vs launch (сервер/TLS, секрети, email, monitoring, live shop). | Зберегти defer до наміру й середовища запуску. | D1/D2, prod tails; дорогий зовнішній ефект. |
| **Р4. Ротація 2FA master до deploy.** `DEPLOY-READINESS.md:29–31` | Re-enrol при ротації vs версійований keyring. | До launch описати re-enrol; keyring — за вимоги безперервної ротації. | C2 deploy gate; до Р1 не запускати. |
| **Р2. Друга locale lesson-document.** `docs/lesson-builder/report.md:694–697` | Одна locale vs switch/create/read другої. | Не зараз: немає конкретного курсу з вимогою. | Відкотний код, дорожчі дані. |
| **Р3. Мультивалюта.** `docs/payment/spec.md:35,39,97` | UAH vs друга валюта. | Не зараз: spec:97 лишає за попитом. | Фінансові записи дорогі для відкату. |

**Revoke не питання** (`AGENTS.md:8`, admin-only за рішенням власника 2026-10-13). Q3/Q4/Q5 вирішено 2026-11-21 (`docs/design-pass/plan.md` §8–9).

## Наступний хід

> Оновлено 2026-12-07 після D3 (#133); решту реєстру не перебудовано.

**Один рекомендований хід — DP3: звіт design-pass і фінальний `make check`** (`work/tasks/dp3-design-pass-report.md`).
D3-1 був останнім відкритим major DP2, крім відкладених власником C1 і D2. Р5 і Р6 власник 2026-12-07 відклав до кінця DP3;
у звіті C1 і D2 позначаються як відкладені. Початок DP3 ще потребує згоди власника.

Чому не найближчі альтернативи:

- **DP2-T1F (списки курсу викладача):** старі вади без втрати збережених даних; DP3 від них не залежить.
- **DP2m (D5-1):** minor; у DP3 його можна перевірити й закрити або прийняти з датою.

Деплой не конкурує як агентська задача (Р1). Агенда рекомендує хід, але не є дозволом його запускати.
