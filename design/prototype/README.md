# CourseForge — static HTML MVP prototype (DP4)

Brief: [`BRIEF.md`](BRIEF.md). Functional source: [`SCREENS.md`](SCREENS.md). Task record: [`work/archive/dp4-client-redesign.md`](../../work/archive/dp4-client-redesign.md) (closed 2026-12-05, accepted by the owner).

## How to open

Open [`index.html`](index.html) in a browser straight from disk (`file://`). No build, no server, no web fonts, no framework. The dark strip at the top of every page is **prototype chrome**, not product: it links back to the map, names the shown state and has a «Світла / темна» switch (the product itself follows the system setting). All names, courses, prices, ratings and comments are demo data.

## Step 2 — all screens (2026-12-03, owner: «Так, далі крок 2»)

Defaults for the step-1 questions the owner did not answer: **P2** system font stack (the brief's rule); **P3** `/admin` and `/teach` dark-only (`SCREENS.md` §C). Both can change in one token / one attribute.

### Structure

| Folder | Area | Pages (incl. states) |
|---|---|---|
| `client/` | home, catalog, course page (A1–A9 + page and review states), order, sign-in (+2FA), register, verify email, forgot/reset password, email change, account settings (2FA phases), 404/errors/session states | 84 |
| `learn/` | my learning, course entry / preview recovery / access denied, lesson (player states, locked, preview, email gate, video/materials states, transcript, discussion and review states) | 50 |
| `admin/` | course list, course editor (overview, lessons with video/audio/languages/transcript, access, instructor-reduced), lesson document builder, analytics, users, learners, participant reports, refunds, admin 404 | 69 |
| `teach/` | course workspace (lessons, comments, moderation queue, roster, report), lesson builder, learners, the empty `/teach` index | 22 |

Every screen's first file is its main state; the dark strip on top lists the other states of the same screen. `index.html` maps all pages by area (249 after review round 1).

`tools/build.py` (+ `tools/area_*.py`, `tools/src/*.main.html`) writes these files so the shared shell and components stay identical; it needs only Python 3. The committed HTML is the deliverable and opens without it.

### What is shown as a gap (SCREENS.md §D/§E), not designed away

- `/teach` index and the instructor «Доступ» tab are empty in the product. Since the audit fixes (2026-12-05, `AUDIT-2026-12-04.md` Р-066, Р-078) the prototype proposes an «Оберіть курс» state and an «Доступ видає адміністратор» explanation, each labelled on the page as a proposal.
- Refund cards show raw course/user ids, no pagination; destructive actions without a confirm stay without one (user delete, comment remove, review remove, roster block, refund/decline).
- Analytics trend has no error state; only the empty window is shown.
- The lesson document builder has no link back to the course editor.
- The home art is labelled «Демо-ілюстрація, не дані» (the product's fake «68 %» card is not repeated).

### Checks (step 2)

Playwright Chromium on `file://`: every page at 1440, 1024 and 768 light, 390 dark, 320 light, and 390 and 1440 at 200 % text — 1575 renders: **0** horizontal overflow (tables scroll inside their own region), **0** controls under 44 px outside running text. Keyboard: sign-in form, lesson page, users table, create-course dialog, teach workspace — every stop shows a ring; an open dialog makes the page behind it `inert`, so Tab goes into the dialog. Contrast: text pairs ≥ 4.5:1 in both themes (computed from token values); destructive fills use `#b91c1c` behind white text on dark (6.5:1).

Not checked: Safari / Firefox, a real screen reader, forced-colours on every page (checked on the client header in step 1).

### Review round 1 (Codex) — what changed

53 findings (44 major). Fixed in the code: native modal `<dialog>` (`showModal()`, Esc, inert page, close buttons), no `name` on fields (typed passwords never reach a URL), prototype-bar targets 44 px and a white focus ring, upload-button focus, `aria-sort` on the column header, labelled progress bars, an `h1` on every loading snapshot, the EN switch marked as not in the prototype, the instructor editor without languages/ASR/transcript, no «вище» on a first row, copy fixes (A6, ↗/▶ glyphs, 404 titles, meta description, «Англійська»), a real image with alt and an external link in the lesson materials, the player keyboard map, wired journeys (sign-in → 2FA → my learning, register → home notice, «Увімкнути 2FA» → setup, guest preview → sign-in, catalog page 2, delete/report triggers → their dialogs).

Copy coverage: every screen with error, result or in-flight copy in `SCREENS.md` has a state «Усі повідомлення» that renders each of those strings as it appears in the product (alerts, success lines, disabled in-flight buttons, notes for behaviour that a static file cannot show). The main states show one example each; the sheet carries the rest instead of one file per string.

### Review round 2 → round 3 (owner 2026-12-04: «Так, деталізуй»)

Round 2 left 35 items partly resolved and 1 not resolved, all asking for visible variants rather than copy. Every one now has its own state files, live links or wired outcomes: the compact header menu and the admin/teach drawer are native modal dialogs («Меню» / «Закрити меню»); «Вийти» leads to «Виходимо…» and a sign-out-failure state (client `client/shell*`, back office `admin/shell*`, with the route-pending, guard-failure and 404 guards); dialog and form primary actions lead to their outcome states and closing a dialog returns focus to its trigger; filtered, sorted and paged lists show different rows; each course and lesson title opens its own page; the player, transcript, discussion, reviews, editor (video, audio, ASR/transcript, access, structure, lifecycle), builders, users, learners, reports, refunds and analytics show each branch as a file. The map now lists 720 pages (round 4).

Independent Codex review rounds 3–6 (2026-12-04): round 3 → 23 of the round-2 open items resolved, round 4 → 38 resolved, round 5 → 3 left, round 6 → **VERDICT: PASS** (no major open). Review files stay local (`_wip-review-codex-r*.md`, gitignored).

### Static-prototype limits

Dialogs open as native modals (`showModal()`: focus inside, Esc and «Скасувати»/«Закрити» close them and hide them, the page behind is inert); on close, focus returns to the control that opens the dialog on that page. The compact header menu («Меню», closed by «Закрити меню») and the admin/teach drawer are native modal dialogs too. The player and other dynamic states are shown as separate files, one per state. **Static limit (decision 2026-12-04, author; check: open any form page and type — nothing changes, the typed/enabled state is its own linked file):** a static page does not react to typed values — typing does not enable a button, a typed query does not change the results, a corrected field does not change where a form goes. Each such state is a separate file reached by a link; selects with registered result states navigate on change (one inline `onchange`, as the catalog sort); fixed demo search results say so under the field. Course entry (`/learn/<slug>`) redirects to the lesson to continue and has no screen of its own (`SCREENS.md` §2.1, route table), so «Почати навчання», «Перейти до курсу» and «Повернутися до курсу» lead straight to that lesson; the entry's own outcomes (empty, denied, changed, unavailable) are the `learn/course-entry*` states.

## Owner feedback 2026-12-03

On the review form's 1–5 squares: «ну блін ну шо це візьми стилі як в https://ui.shadcn.com/». Applied the same day: the prototype now follows the shadcn/ui look (New York, zinc base) in plain CSS — no library, no build (shadcn is not allowed in the app, `AGENTS.md`; the prototype only borrows its look). Changes: neutral zinc palette with a near-black primary instead of violet; thin `#e4e4e7` hairlines and `shadow-xs`; buttons 14 px / medium; inputs with a ring on focus; shadcn Badge chips; secondary-fill current nav item; the rating input is five star icons filled up to the choice (hover previews, no script). Two deliberate deviations kept for the project's accessibility rules: controls stay 44 px tall (shadcn default 36), and control edges use `#8a8a93` (3.4:1, WCAG 1.4.11) instead of shadcn's `#e4e4e7` input edge (1.3:1); muted text is `#696972` so it keeps 4.5:1 on zinc-100.

## Step 1 — direction (2026-12-03, approved)

Composed: [catalog](client/catalog.html), [course page](client/course.html) (guest, paid course — action box A7), [lesson](learn/lesson.html) (active member, video paused). Everything else in `SCREENS.md` §A comes in step 2, after the owner's yes.

### Design read

A learning tool for working developers, calm and practical. Direction «робочий зошит» (approved by the owner on 2026-12-02 for the in-app redesign, carried over): **a white sheet, ink, one violet line**. Structure comes from type and hairlines, not filled grey boxes; colour is for action (violet) and state (green progress, amber stars, red danger). Dials: variance 4, motion 2 (none carries meaning), density 5 (6 on learning pages).

### Tokens (`styles/prototype.css` §1)

| Group | Values |
|---|---|
| Palette | shadcn/ui zinc (owner 2026-12-03): background `#ffffff` / `#09090b`, text `#09090b` / `#fafafa`, muted `#696972` / `#a1a1aa`, primary `#18181b` / `#fafafa`, secondary/muted surface `#f4f4f5` / `#27272a`, hairline `#e4e4e7` / `#27272a`, control edge `#8a8a93` / `#71717a`, destructive `#dc2626` / `#f87171`, star amber. Lowest text pairs: muted on zinc-100 4.94, destructive on white 4.83 |
| Type | system stack (`system-ui`…; the brief forbids web fonts — the app's Inter would need the owner's OK). Scale 12 · 14 · 16 · 18 · 21 · 26 · 32 · 40 (rem, ~1.2 ratio); weights 400 / 550 / 700 |
| Space | 4 px base; roles: stack 12, block 24, section 48 |
| Shape | radius 8 controls, 12 cards, pill only for chips; controls ≥ 44 px |
| Layout | page 72rem, reading column 42rem (~70 characters), rail 20rem |

### Grid and components

- **One grid:** content + a sticky rail on wide screens (course: decision box; lesson: course outline), one column below 64rem with the rail placed where the task needs it (course: right under the title; lesson: after the content, with a «Зміст курсу» jump link at the top).
- **Shell:** 64 px header, wordmark as a flat ink tile, current page as a zinc-100 fill (an outline in forced colours); one filled control — «Увійти». The compact header is a native `<details>` menu (works without script). Footer: one band.
- **Catalog card:** title (whole card clickable), summary, a ruled foot with price · rating · lessons and a quiet «Детальніше». No decorative covers or colour-by-position.
- **Course page:** title 40 px, lede, meta line; decision box with price 32 px, one primary action and two facts; programme as a ruled list with lesson numbers and a «Безкоштовно» chip on the preview lesson; reviews with an average and cards (initials, stars with empty ones, date, «змінено», «пройдено %»).
- **Lesson:** player with a bottom scrim, a scrub row and one control row (the big ▶ is a glyph, a click on the frame plays); a lesson bar under it with the next lesson; materials (text, heading, list, figure, «Завдання» callout); transcript with search and clickable times; discussion composer with «Додати момент», flat comments with a thread line, quiet actions, inline delete confirmation, tombstone; review form with five star radio icons and a counter; outline card with state dots (watched / current / locked) and tags.

### Checked (step 1)

Playwright Chromium, `file://`, pages: catalog, course, lesson, map; 1440, 1024, 768, 390, 320; light and dark; 200 % text at 390 and 1440 — 36 renders.
- No horizontal overflow in any of the 36 (fixed on the way: the compact header, long words at 200 %, the player control row, nested replies, the skip link).
- Controls ≥ 44 px, except the catalog card title link (24 px tall), whose hit area is the whole card through a pseudo-element; the visible «Детальніше» link is 44 px.
- Tab order at 1440 starts with the prototype bar, then «До основного вмісту», header, page controls; every stop shows a 3 px ring (the card title draws it on the card).

### What is deliberately not shown

- Features that `SCREENS.md` does not list (no new product). Derived presentation only: «Урок 1.1 з 8» and the outline's «1 / 8» bar are counted from the lessons' watched marks, which the data has.
- Real media: the player and the figure are static drawings.
- English copy (the brief: Ukrainian only).

### Questions for the owner (step 1)

- **P1** the direction as composed here — yes, or what to change?
- **P2** typeface: system stack (as the brief says) or Inter as in the app (a font file in the prototype folder)?
- **P3** `/teach` and `/admin` stay dark-only (as `SCREENS.md` §C) in the prototype?

## Audit fixes (2026-12-05, owner: «Усе, крім сумніву»)

Every item of [`AUDIT-2026-12-04.md`](AUDIT-2026-12-04.md) except the 11 «Під сумнівом» items is fixed: shared causes in the `audit 2026-12-04 · shared causes` CSS section, area fixes in the `audit client / learn / teach / admin` sections and the area generators. Where a fix shows behaviour or copy that differs from `SCREENS.md` (for example sign-out not confirmed, no retry on a permission refusal, the revoked report card), the page labels it as an audit proposal. The «Під сумнівом» items are unchanged.
