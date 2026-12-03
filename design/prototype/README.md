# CourseForge — static HTML MVP prototype (DP4)

Brief: [`BRIEF.md`](BRIEF.md). Functional source: [`SCREENS.md`](SCREENS.md). Task record: [`work/in-progress/dp4-client-redesign.md`](../../work/in-progress/dp4-client-redesign.md).

## How to open

Open [`index.html`](index.html) in a browser straight from disk (`file://`). No build, no server, no web fonts, no framework. The dark strip at the top of every page is **prototype chrome**, not product: it links back to the map, names the shown state and has a «Світла / темна» switch (the product itself follows the system setting). All names, courses, prices, ratings and comments are demo data.

## Step 1 — direction (2026-12-03, waiting for the owner)

Composed: [catalog](client/catalog.html), [course page](client/course.html) (guest, paid course — action box A7), [lesson](learn/lesson.html) (active member, video paused). Everything else in `SCREENS.md` §A comes in step 2, after the owner's yes.

### Design read

A learning tool for working developers, calm and practical. Direction «робочий зошит» (approved by the owner on 2026-12-02 for the in-app redesign, carried over): **a white sheet, ink, one violet line**. Structure comes from type and hairlines, not filled grey boxes; colour is for action (violet) and state (green progress, amber stars, red danger). Dials: variance 4, motion 2 (none carries meaning), density 5 (6 on learning pages).

### Tokens (`styles/prototype.css` §1)

| Group | Values |
|---|---|
| Palette | the project's own: background `#ffffff` / `#111c2c`, text `#111827` / `#f0f4fa`, muted `#5e646e` / `#b1bfd1`, primary `#5d4df4` / `#c2b3ff`, hairline, control border (3:1), danger, success, warning, star; plus soft tints for chips. Every text pair checked ≥ 4.5:1 in both themes (lowest: primary on its tint 4.75, star on warning tint 4.99) |
| Type | system stack (`system-ui`…; the brief forbids web fonts — the app's Inter would need the owner's OK). Scale 12 · 14 · 16 · 18 · 21 · 26 · 32 · 40 (rem, ~1.2 ratio); weights 400 / 550 / 700 |
| Space | 4 px base; roles: stack 12, block 24, section 48 |
| Shape | radius 8 controls, 12 cards, pill only for chips; controls ≥ 44 px |
| Layout | page 72rem, reading column 42rem (~70 characters), rail 20rem |

### Grid and components

- **One grid:** content + a sticky rail on wide screens (course: decision box; lesson: course outline), one column below 64rem with the rail placed where the task needs it (course: right under the title; lesson: after the content, with a «Зміст курсу» jump link at the top).
- **Shell:** 64 px header, wordmark as a flat ink tile, current page as a 2 px violet underline (a border, so it survives forced colours); one filled control — «Увійти». The compact header is a native `<details>` menu (works without script). Footer: one band.
- **Catalog card:** title (whole card clickable), summary, a ruled foot with price · rating · lessons and a quiet «Детальніше». No decorative covers or colour-by-position.
- **Course page:** title 40 px, lede, meta line; decision box with price 32 px, one primary action and two facts; programme as a ruled list with lesson numbers and a «Безкоштовно» chip on the preview lesson; reviews with an average and cards (initials, stars with empty ones, date, «змінено», «пройдено %»).
- **Lesson:** player with a bottom scrim, a scrub row and one control row (the big ▶ is a glyph, a click on the frame plays); a lesson bar under it with the next lesson; materials (text, heading, list, figure, «Завдання» callout); transcript with search and clickable times; discussion composer with «Додати момент», flat comments with a thread line, quiet actions, inline delete confirmation, tombstone; review form with 1–5 radio buttons and a counter; outline card with state dots (watched / current / locked) and tags.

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
