# CourseForge — static HTML MVP prototype (DP4)

Brief: [`BRIEF.md`](BRIEF.md). Functional source: [`SCREENS.md`](SCREENS.md). Task record: [`work/in-progress/dp4-client-redesign.md`](../../work/in-progress/dp4-client-redesign.md).

## How to open

Open [`index.html`](index.html) in a browser straight from disk (`file://`). No build, no server, no web fonts, no framework. The dark strip at the top of every page is **prototype chrome**, not product: it links back to the map, names the shown state and has a «Світла / темна» switch (the product itself follows the system setting). All names, courses, prices, ratings and comments are demo data.

## Owner feedback 2026-12-03

On the review form's 1–5 squares: «ну блін ну шо це візьми стилі як в https://ui.shadcn.com/». Applied the same day: the prototype now follows the shadcn/ui look (New York, zinc base) in plain CSS — no library, no build (shadcn is not allowed in the app, `AGENTS.md`; the prototype only borrows its look). Changes: neutral zinc palette with a near-black primary instead of violet; thin `#e4e4e7` hairlines and `shadow-xs`; buttons 14 px / medium; inputs with a ring on focus; shadcn Badge chips; secondary-fill current nav item; the rating input is five star icons filled up to the choice (hover previews, no script). Two deliberate deviations kept for the project's accessibility rules: controls stay 44 px tall (shadcn default 36), and control edges use `#8a8a93` (3.4:1, WCAG 1.4.11) instead of shadcn's `#e4e4e7` input edge (1.3:1); muted text is `#696972` so it keeps 4.5:1 on zinc-100.

## Step 1 — direction (2026-12-03, waiting for the owner)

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
