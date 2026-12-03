# DP4 — static HTML MVP prototype: brief for the Fable design agent

| | |
|---|---|
| Date | 2026-12-03 |
| Owner | 2026-12-03 (this replaces the in-code redesign brief `docs/design-pass/redesign-brief.md`): «треба було дати функціонал екранів … щоб fable скомпонувала і виплюнула mvp html проєкту (статику можна так сказать), а не переробляти самій дизайн». Scope «Клієнт + /teach + /admin»; location «Папка в репозиторії» (`design/prototype/`). The in-code R0 branch `dp4-r0-tokens-shell` is shelved (no PR). |
| Model | Fable (`claude-fable-5-2`) |
| Input | [`SCREENS.md`](SCREENS.md) — the functional inventory of every screen: route, roles, data, actions, form fields and limits, every state, real Ukrainian copy, cross-screen links, sitemap (§A), shared patterns (§B), global constraints (§C). |

## Task

Compose a static HTML + CSS prototype of the whole product from `SCREENS.md`: every screen in its sitemap, designed together as one product (one composition system, one spacing rhythm, one type scale, finished components), and linked so a person can click through the journeys.

## Deliverable

- `design/prototype/index.html` — a map of all screens grouped by role (guest/student, instructor `/teach`, admin `/admin`), each linking to its page.
- One HTML file per screen (`design/prototype/<area>/<screen>.html`); where a screen has states (empty, loading, error, locked, pending, success, player states, order states, moderation states…), show each state — as separate files or a visible state switcher made with plain links/anchors.
- `design/prototype/styles/` — one shared stylesheet built on design tokens (colour, type, space, radius) for light and dark (client) and dark (admin/teach, per §C unless you argue otherwise to the owner).
- Realistic content: real Ukrainian copy from `SCREENS.md`, plausible course titles, lessons, reviews, numbers; labelled as demo data.
- `design/prototype/README.md` — how to open it, the design decisions (tokens, scale, grid, components) and what is deliberately not shown.

## Rules

- **Static only.** Plain HTML and CSS opened as files (`file://`), no build step, no framework, no external CDN or web fonts (system font stack unless the owner agrees otherwise). A few lines of inline JS only where a state cannot be shown otherwise (e.g. a theme toggle) — optional.
- **Do not touch the app.** Nothing under `frontend/`, `backend/` or other product paths changes. Write only inside `design/prototype/` and your own working notes.
- **Function from `SCREENS.md`, look is yours.** Do not drop functions, states or fields the inventory lists; do not invent features it does not list (its §D lists known gaps — show them as gaps or skip, do not design new product). You may regroup, reorder and restyle freely.
- Accessibility baked into the markup: semantic headings and landmarks, labels on every field, visible focus, controls ≥ 44 px, contrast AA in light and dark, layout that reflows at 320 px and survives 200 % text.
- Ukrainian primary copy; English not required in the prototype.

## Process

1. Direction first: a short design read (tokens, type scale, grid, 2–3 key screens composed — catalog, course page, lesson) in `README.md`; show it to the owner and wait for a yes before building the rest.
2. Then all screens, area by area (client → learning → teach → admin), committing to `main` per area as documentation (`design/prototype/…` paths only; never secrets, media bytes or traces).
3. Check your pages in a browser at 1440, 1024, 768, 390 and 320, light and dark, and keyboard Tab through one form and one table per area; note results in `README.md`.
4. Independent review of the finished prototype via `codex exec --approve-for-me "$(cat brief)" < /dev/null` against `SCREENS.md` (coverage of screens and states) and the rules above; fix findings.

Done = every screen in `SCREENS.md` §A present with its states, linked from `index.html`, the review's coverage findings closed, and the owner has seen it.
