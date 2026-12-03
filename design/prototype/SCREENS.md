# Courses (CourseForge) — functional screen inventory for the HTML MVP prototype

Source: code read 2026-12-03 on branch `dp4-r0-tokens-shell` (`d65f9ca6`); that branch differs from `main` (`c18a3019`) only in three stylesheet files (`main.css`, `tokens.css`, `tokens.client.css`), so every functional fact here holds for `main`. Frontend `frontend/src`, backend `backend/internal`. Paths below are relative to `frontend/src/` unless they start with `backend/` or `docs/`.
Rule: this describes WHAT each screen does and shows, not how it looks today. Where code and docs disagree, **code wins**; each disagreement is listed in the part where it occurs and collected in §E.
Copy: Ukrainian strings from `app/providers/locales/uk.ts` (key → «uk»); English is in `en.ts` with the same keys.
Roles: `guest` (no session), `student`, `instructor`, `admin` (`AuthenticatedUser.role`). Per-course membership: `active | blocked | revoked | none` (`modules/enrollment/domain/enrollment.ts`). Email state: `emailVerified` true/false.

## Contents
- Part 1 — Client shell, home, catalog, course page, order, identity and account screens
- Part 2 — Learning: `/learn`, `/learn/$` (course entry, preview recovery, lesson page: player, transcript, document, discussion, reviews)
- Part 3 — Admin shell and course management: `/admin`, course editor, lesson document builder
- Part 4 — Admin people/queues/analytics and instructor `/teach/*`
- §A Sitemap · §B Shared components and patterns · §C Global constraints · §D Missing screens / prototype notes · §E Code-vs-docs disagreements (collected)


---

## Part 1 — A1 — Functional screen inventory: client shell, catalog, course, order, identity

Source: code on branch `dp4-r0-tokens-shell` (frontend/src, backend/internal), read 2026-12-03. Code wins over docs.
UI copy quoted from `frontend/src/app/providers/locales/uk.ts` (key → «uk»). Paths relative to `frontend/src/`.
Roles: `guest` (no session), `student`, `instructor`, `admin` (from `AuthenticatedUser.role`). Membership per course: `active | blocked | revoked | null` (`modules/enrollment/domain/enrollment.ts`).
`AuthenticatedUser` = `{ id, email, displayName, emailVerified, twoFactorEnabled, role }` (`modules/identity/domain/identity.ts`).

---

### 0. Shell (client surface) — `routes/__root.tsx`

Applies to every non-admin page. `/admin/*` and `/teach/*` for instructor/admin use a separate `AdminShell` (out of scope); a refused student on `/admin` gets the client shell with a 404.

#### Blocks (in DOM order)
| # | Block | Content / data | Controls → target |
|---|---|---|---|
| 1 | Skip link | «До основного вмісту» (`common.skip`) | → `#main` |
| 2 | Header, wide layout (CSS picks wide vs compact by header width in em; 200% text → compact) | Wordmark `</>` + «CourseForge» (aria «CourseForge — головна») | wordmark → `/` |
| | Primary nav («Основна навігація») | «Каталог» (`common.catalog`); «Моє навчання» (`common.myLearning`) only if signed in | → `/courses`, `/learn` |
| | `IdentityHeader` (`modules/identity/ui/IdentityHeader.tsx`) | guest: link «Увійти» (`common.login`) → `/login`. Signed in: `displayName` text; «Акаунт» (`common.footerAccount`) → `/settings/account`; admin only «В адмінку» → `/admin`; instructor only «Кабінет викладача» → `/teach`; button «Вийти» / pending «Виходимо…» (`identity.signOut`/`signingOut`, disabled while signing out) |
| | `LanguageSwitcher` (`presentation/LanguageSwitcher.tsx`) | two toggle buttons «UA» / «EN» (`aria-pressed`), legend «Language / Мова»; sets cookie `courseforge_locale` (1 yr), re-renders titles; no reload |
| 3 | Header, compact layout | guest: «Увійти» link beside menu where it fits (hidden when narrow/zoomed); `MenuCard` trigger «Меню», dialog title «Меню», close «Закрити меню»; contains same nav + IdentityHeader + LanguageSwitcher. Closes on any navigation or link press |
| 4 | `EmailVerificationBanner` (`modules/identity/ui/EmailVerificationBanner.tsx`) — only when signed in and `emailVerified === false` | aside «Підтвердження пошти»; text «Підтвердіть пошту, щоб отримати доступ до відтворення уроків.»; button «Надіслати лист знову» / pending «Надсилаємо…»; button «Закрити» (hides for this account until reload; in-memory); result line via `ResendResult` |
| 5 | Sign-out failure toast | «Сеанс у браузері завершено, але сервер не підтвердив вихід. Спробуйте ще раз пізніше.» (`identity.signOutFailure`) + dismiss |
| 6 | `<main id="main">` | route outlet; receives focus after path change |
| 7 | Footer | wordmark link → `/`; tagline «Знання, які стають практикою.»; nav «Навчання» (`common.footerLearning`): «Каталог» → `/courses`, «Моє навчання» → `/learn` (signed in only) |

#### `ResendResult` (`modules/identity/ui/ResendResult.tsx`) — shared by banner, `/verify-email`, lesson gate
| Outcome (`ResendOutcome`) | Render |
|---|---|
| `accepted` (any 204; never claims a letter was sent) | success output «Запит прийнято. Якщо прийде новий лист, відкрийте посилання з нього. Якщо посилання не спрацює або листа немає кілька хвилин, перевірте спам і запросіть лист ще раз.» |
| `rate_limited` | alert «Забагато спроб. Спробуйте трохи пізніше.» |
| `session_ended` | alert «Сеанс завершився. Увійдіть, щоб надіслати лист знову.» + link «Увійти» → `/login` (full reload) |
| `failed` | alert «Не вдалося надіслати лист. Спробуйте ще раз.» |

#### Root 404 `NotFound` / error `PageError` (both use `presentation/ui/StatusPage.tsx`: optional small label, h1, hint, action row)
| State | Copy | Actions (plain `<a>`, full page load) |
|---|---|---|
| 404, on `/admin*` path | label «404», h1 «Сторінку не знайдено», hint «Можливо, посилання застаріло або сторінку перенесли.» | «Повернутися до адміністрування» → `/admin` |
| 404, signed in | same | primary «Моє навчання» → `/learn`; secondary «Каталог» → `/courses` |
| 404, guest | same | primary «Перейти до каталогу» → `/courses`; secondary «На головну» → `/` |
| Unhandled error (role=alert) | h1 «Не вдалося відкрити сторінку», hint «Оновіть сторінку, щоб спробувати ще раз.» | «Спробувати ще раз» (GET form = reload same URL); «На головну» → `/` |
Tab title: «Сторінку не знайдено» on any 404; default «CourseForge — навчання через практику».

#### `ProtectedRouteStates` (`modules/identity/ui/ProtectedRouteStates.tsx`) — used by guarded routes (`/orders/$id`, `/learn` …)
| Export | When | Render |
|---|---|---|
| `ProtectedRoutePending` | session check in progress | skeleton (3 lines), label «Перевіряємо сеанс» |
| `ProtectedRouteFailure` | session read failed (`/me` unavailable) | `ErrorState` «Не вдалося перевірити сеанс» + «Оновіть сторінку або спробуйте ще раз.» + link «Спробувати ще раз» (same href) |
| `LearnAccessDenied` (via `LearnRouteFailure` on `course_forbidden`) | /learn only | empty state «Немає доступу до курсу» / «Цей курс недоступний для вашого облікового запису.» + «Перейти до каталогу» → `/courses` |
Guard behaviour (`app/composition/require-identity.ts`): guest on a protected route → redirect `/login?returnTo=<path+search>`; session lost while on page → same redirect (`useRedirectWhenSessionEnds`).

---

### 1. Home — `/` (`routes/index.tsx`, `modules/catalog/ui/HomeView.tsx`, `ValueStrip.tsx`)
- **Who:** anyone. No session-dependent content. **Task:** send visitor to catalog.
- **Search param:** `notice=verify-email` (only value accepted; set after registration).

| # | Block | Content | Controls |
|---|---|---|---|
| 1 | Notice (only with `?notice=verify-email`) | output «Ми надіслали лист. Підтвердіть пошту, щоб захистити обліковий запис.» | — |
| 2 | Hero | pill «Практичне навчання для розробників»; h1 «Навички, які працюють у *production*»; lede «Від першого рішення до надійної системи. Поглиблюйте знання архітектури, бекенду та інтерфейсів на практиці.»; facts list «Формат навчання»: «Підхід — Навчання через практику», «Темп — Самостійний» | primary «Переглянути курси ↗» → `/courses`; secondary «▶ Як влаштоване навчання» → `#values` |
| 3 | Hero art (aria-hidden, **hard-coded decorative mock**, not data): card «Популярний курс / React Architecture Pro», progress card «Ваш прогрес 68% … Модуль 7 з 10 · Domain boundaries» | — |
| 4 | `ValueStrip` `#values` (hidden h2 «Що дає навчання») | 3 items: «Практика — Рішення, які можна застосувати у роботі.»; «Транскрипти — Текст уроку з пошуком і часовими мітками.»; «Обговорення — Запитання й відповіді поруч із уроком.» (icons ⌘ ✓ ∞, decorative) | — |
- States: none (static). No loading/error.

---

### 2. Catalog — `/courses` (`routes/courses.index.tsx`, `modules/catalog/ui/CatalogView.tsx`, `CatalogStates.tsx`)
- **Who:** anyone; content identical for all roles. **Task:** find a course and open it.
- **URL params** (`app/router/catalog-search.ts` + `contracts/course.ts makeCatalogQuery`): `q` string, trimmed, ≤100 chars, no NUL; `sort` `recent|title` (default `recent`); `limit` int 1–50 (default 20; no UI control, hidden field); `offset` int 0–10000 (default 0). **Any invalid value → 404 page** (root NotFound).
- **Data:** `CoursePage { items: PublishedCourse[], pagination { limit, offset, total } }`; `PublishedCourse { id, slug, title, summary, description, publishedAt, price: {minor, currency:'UAH'} | null, paid, rating?: {average, count} | null, lessonCount? }`.

| # | Block | Content | Controls |
|---|---|---|---|
| 1 | Header (`CatalogFrame`, always shown incl. loading/error) | h1 «Каталог курсів»; lede «Оберіть тему для наступного кроку у розробці.»; count «{{n}} курс/курси/курсів» (only when total known) | — |
| 2 | Search form (`<search>`, native GET to `/courses`, works without JS) | — | text field «Знайти курс», placeholder «Назва або тема» (`name=q`); select «Сортування»: «Спочатку нові» / «За назвою» — change applies **immediately** (keeps typed text, offset 0); submit «Знайти» |
| 3 | Course list (cards) | per card: title (h2, link); `summary`; price «Безкоштовно» or formatted UAH; if `lessonCount` 0/absent → pill «Скоро буде» (no rating/lesson count); else `RatingSummary` + «{{n}} урок/уроки/уроків» | title link and «Детальніше» (aria «Детальніше: {{title}}») → `/courses/<slug>` |
| 4 | Pagination (only if items > 0 and total > limit) — nav «Сторінки каталогу» | «{{from}}–{{to}} із {{total}}» | «← Попередня» (if offset>0), «Наступна →» (if more and next offset ≤10000) — links, no page numbers |

`RatingSummary` (`RatingSummary.tsx`): `rating === null` → «Новий курс» (server sends null below 3 counted reviews per ratings report); else visible «★ 4,7 (3)» + sr «Рейтинг {{average}} з 5, {{count}} оцінка/оцінки/оцінок».

| State | Component | Render |
|---|---|---|
| Loading | `CatalogListLoading` | frame (search form inert) + 3 skeleton cards, sr «Завантажуємо курси» |
| Error | `CatalogListFailure` → `CatalogFailure` | frame (form usable) + `ErrorState` «Не вдалося завантажити курси» / «Перевірте з’єднання та спробуйте ще раз. Ваш запит збережено в адресі сторінки.» + «Спробувати ще раз» (full reload of same URL) |
| Empty result (total 0) | `CatalogView` | `EmptyState` «Курсів не знайдено» / «Спробуйте інший запит або поверніться до всіх курсів.» + primary «Скинути пошук» → `/courses` |
| Page past end (total>0, no items) | `CatalogView` | «На цій сторінці немає курсів» / «Список коротший за цю сторінку. Перейдіть до останньої сторінки з курсами.» + «До останньої сторінки» → last non-empty offset, same q/sort |
| Invalid params | root `NotFound` | 404 |

---

### 3. Course page — `/courses/$slug` (`routes/courses.$slug.tsx`, `modules/catalog/ui/CourseView.tsx`, `course-action.ts`)
- **Who:** anyone (public). Action box varies by viewer (table below). **Task:** decide and take the next step (sign in / enrol / buy / start learning / edit).
- **Data:** `CourseDetail = PublishedCourse + { updatedAt, program: ProgramModule[] }`; `ProgramModule { title, lessons: { title, isPreview }[] }` (no lesson ids publicly). Reviews: `PublicReviewPage { rating, items: Review[], nextCursor }`; `Review { id, authorDisplayName|null, stars 1–5, body, completedLessons, totalLessons, createdAt, editedAt|null, percent }`. Extra reads for signed-in: membership (`enrollment.membership`), own review id (`catalog.ownReview`), authorship (instructor only: `GET /teach/courses/{id}` 200 → owner; 403/404 → not owner).
- Tab title = course title; meta description = summary.

#### Blocks (DOM order; on ≥1024 the action box sits right of the title row, below it on narrower — plan §19.4 CC-3)
| # | Block | Content | Controls |
|---|---|---|---|
| 1 | Hero heading | back link «← Усі курси»; h1 `title`; meta line: «Скоро буде» pill if 0 lessons, else `RatingSummary`; lede `summary` | «← Усі курси» → `/courses` |
| 2 | **Action box** (`CourseActionBox`, aside) | see table | see table |
| 3 | «Про курс» | `description` (plain text) | — |
| 4 | «Програма курсу» (only if program non-empty) | ordered modules (h3 `title`) → ordered lessons; preview lessons show «<title> · Безкоштовно» | preview lesson title is a link (aria «{{title}} — безкоштовний урок») → `/learn/<slug>?preview=<N>&rev=<updatedAt>` (N = 1-based across all modules; guest goes via login with returnTo; plan §19.4 CC-1) |
| 5 | «Відгуки» (`Reviews`) | list «Відгуки про курс»: per review author name (or «Колишній учасник» if null), stars ★☆ (sr «{{n}} з 5»), date, «змінено {{date}}» if edited, «Ваш відгук» tag on own, body, «пройдено {{percent}} %» | «Показати ще» (cursor pagination, pending state); per review (signed in, not own): «Поскаржитись» → pending «Надсилаємо скаргу…» → «Скаргу надіслано» (one-shot) |
Writing/editing a review is **not** on this page (learning page only — ratings report).

#### Action box states (`courseAction`, first match wins; = plan §16 A1–A9)
| Row | Condition | Heading | Body | Primary action → target |
|---|---|---|---|---|
| A1 checking | session / membership / authorship pending | «Готові почати?» | price + output «Перевіряємо доступ…» | none |
| A2 unavailable | any of those reads failed (network/5xx/invalid; or 401 twice with confirmed session) | «Готові почати?» | price + alert «Не вдалося перевірити доступ до курсу.» | secondary «Спробувати ще раз» (re-reads session, membership, authorship) |
| A3 owner | instructor and author of this course | «Це ваш курс» | «Скоро буде» pill + «Уроки ще готуються. Курс відкриється, щойно з’явиться перший урок.» if 0 lessons | «Редагувати курс» → `/teach/courses/<id>` (full load). No enrol/buy/report |
| A4 admin | role admin (never a learner) | «Готові почати?» | soon block if 0 lessons | «Почати навчання» → `/learn/<slug>` (hidden if 0 lessons) |
| A5 member | membership `active` or `blocked` | «Ви учасник» | `blocked`: output «Доступ до контенту відкрито, участь в обговореннях обмежено»; soon block if 0 lessons | «Почати навчання» (link styled as button) → `/learn/<slug>` (hidden if 0 lessons); quiet secondary «Поскаржитися на викладача» → `ReportDialog`; after send output «Скаргу надіслано» |
| A6 coming soon | 0 lessons, not member/owner/admin (guest too) | «Скоро буде» | price + «Уроки ще готуються…» | none |
| A7 guest | not signed in | «Готові почати?» | price | «Увійти, щоб записатися» (free) / «Увійти, щоб купити» (paid) → `/login?returnTo=/courses/<slug>` |
| A8 enrol | signed in, not member (null or **revoked**), free | «Готові почати?» | price «Безкоштовно» + «Відкриємо перший незавершений урок за програмою курсу.» | «Записатися» (isPending while in flight). Success → membership refetch → box becomes A5 |
| A9 buy | signed in, not member (null or revoked), paid | «Готові почати?» | price | «Купити курс» (isPending) → creates/returns pending order → navigates `/orders/<id>?course=<slug>` |

Enrol errors (alert under button; `enrollment.errors.*`): `membership_conflict` «Стан участі змінився. Перевірте його та спробуйте ще раз.»; `course_not_enrollable` «На цей курс зараз не можна записатися.»; `enrollment_forbidden` «Ви не можете записатися на цей курс.»; `course_already_owned` «Ви вже маєте доступ до цього курсу.»; **`email_not_verified` «Підтвердіть пошту, щоб записатися на курс.»**; `admin_not_learner` «Адміністратори не є слухачами й не можуть записуватися на курси.»; `enrollment_required`/`enrollment_blocked`; other «Не вдалося виконати дію. Спробуйте ще раз.». `authentication_required` → no message; session re-read → box turns into A7.
Buy errors (`learn.purchase.errors.*` via `purchaseErrorKey`): `course_already_owned` (revoked paid course, refused by design) «Цей курс зараз не можна купити.»; `email_not_verified` «Підтвердіть пошту, щоб купити курс.»; `admin_not_learner` «Адміністратори не можуть купувати курси.»; `invalid_request` «Цей курс зараз не можна купити.»; session «Сеанс завершився. Увійдіть знову, щоб купити курс.» (only origin_forbidden shown; 401 → A7); default «Не вдалося зв’язатися з сервером. Спробуйте ще раз.».
Email-not-verified has **no dedicated box state**: the enrol/buy button shows and the server refusal appears as the alert (plus the global banner).
401 rule: one session re-read per (viewer, course) cycle; anonymous → guest row; one automatic repeat of reads only; writes never auto-repeat.

#### `ReportDialog` (`modules/enrollment/ui/ReportDialog.tsx`) — report on lecturer
- Dialog title = «Поскаржитися на викладача»; close «Скасувати».
- Field: textarea «Причина скарги», required, trimmed 1–500 chars (maxLength 500); invalid → «Вкажіть причину скарги.».
- Submit «Надіслати скаргу» (pending). Success → dialog closes, box shows «Скаргу надіслано».
- Errors: «Скарга вже на розгляді.», «Не можна поскаржитися на себе.», «Ви не можете надіслати цю скаргу.», «Підтвердіть пошту, щоб надіслати скаргу.», «Курс не знайдено.», generic «Не вдалося надіслати скаргу. Спробуйте ще раз.».

#### Page and section states
| State | Component | Render |
|---|---|---|
| Page loading (client nav) | `CourseLoading` | skeleton 5 lines, «Завантажуємо курс» |
| Not found / invalid slug | `CourseNotFound` | StatusPage label «404», h1 «Курс не знайдено», hint «Можливо, його ще не опубліковано.», primary «Перейти до каталогу» → `/courses`; tab title «Сторінку не знайдено» |
| Page load failed | `CourseFailure` (alert) | h1 «Не вдалося завантажити курс», hint «Перевірте з’єднання та спробуйте ще раз.», primary «Спробувати ще раз» (full reload), secondary «Перейти до каталогу» |
| Reviews: none | `Reviews` | «Ще немає відгуків» |
| Reviews: first load failed | `Reviews` | alert «Не вдалося завантажити відгуки» + «Спробувати ще раз» (description/program stay) |
| Reviews: next page failed | `Reviews` | «Показати ще» stays + alert «Не вдалося завантажити відгуки» + «Спробувати ще раз» |
| Reviews: more loaded | sr status | «Завантажено ще {{count}} відгуків» / «Усі відгуки показано» |
| Review report errors | `ReviewCard` | «Не можна поскаржитись на власний відгук»; «Щоб залишити відгук або поскаржитися на відгук, запишіться на курс.»; «Вас заблоковано в цьому курсі — відгуки та скарги на відгуки недоступні.»; else «Не вдалося надіслати скаргу» |

---

### 4. Order status — `/orders/$orderId` (`routes/orders.$orderId.tsx`, `modules/purchase/ui/OrderStatusView.tsx`)
- **Who:** signed-in buyer (client-only route, `ssr:false`). Guest → `/login?returnTo=/orders/<id>…`. Session ends on page → same redirect. Malformed id → `OrderNotFound`.
- **Task:** see payment outcome; continue to provider checkout; retry after failure; open the course.
- **Search param:** `course=<slug>` (validated slug; used only for the way back). Effective slug = `order.courseSlug` ?? param.
- **Data:** `PurchaseOrder { id, courseId, courseTitle?, courseSlug?, amount {minor, currency:'UAH'}, status: pending|paid|failed, createdAt, paidAt|null }`. Polls every 2 s while `pending`; stops when settled. On `paid`, invalidates membership and learning outline.
- Back link: «Повернутися до курсу» → **`/learn/<slug>`** (not `/courses/<slug>`) when slug known, else «До каталогу» → `/courses`.

| State | Render (h1 «Оплата курсу» unless noted) | Actions |
|---|---|---|
| Session check | `ProtectedRoutePending` «Перевіряємо сеанс» / `ProtectedRouteFailure` | retry |
| Loading order | «Завантажуємо замовлення…» (aria-busy) | — |
| Load error | alert with purchase error text (e.g. «Не вдалося зв’язатися з сервером. Спробуйте ще раз.») | back link |
| Not found (`order_not_found` or bad id) | h1 «Замовлення не знайдено» (alert) | «До каталогу» → `/courses` |
| **pending** | course title (if slug), amount (mono), status «Оплату ще не завершено. Якщо ви вже оплатили, сторінка оновиться сама.» | primary «Перейти до оплати» / pending «Переходимо до оплати…» → POSTs a hidden form to the payment provider (WayForPay; sandbox); back link. If `checkout_already_opened`: shows «Ця спроба оплати вже відкрита. Створюємо нову спробу…», auto-creates a new order and goes to checkout |
| **paid** | status «Оплату зараховано — курс відкрито.» | primary «Перейти до курсу» → `/learn/<slug>` (or «До каталогу» if no slug) |
| **failed** | status «Оплата не пройшла. Можна спробувати ще раз.» | «Спробувати ще раз» / pending «Створюємо замовлення…» → new order → `/orders/<newId>?course=<slug>`; back link |
| Checkout/retry error | alert under actions (`learn.purchase.errors.*`) | — |
Status text is one live region (announced once on change).

---

### 5. Sign in — `/login` (`routes/login.tsx`, `modules/identity/ui/LoginView.tsx`)
- **Who:** guest (signed-in viewer sees "already signed in"). **Task:** sign in, then return.
- **Search params:** `returnTo` (allowlist `safeReturnTo`: `/learn|/admin|/teach|/settings|/orders` paths, or exact `/courses/<slug>`; anything else dropped; default after login `/learn`); `notice=password-reset`.
- Eyebrow «Кабінет студента» on all variants.

| Variant | Content | Fields / controls |
|---|---|---|
| Credentials form | h1 «Вхід у кабінет»; «Введіть пошту та пароль, щоб продовжити навчання.»; notice (if `?notice=password-reset`) «Пароль оновлено. Увійдіть із новим паролем.» | «Електронна пошта» (type email, required, placeholder «you@example.com»; client domain: trimmed, lower-cased, 3–254, one `@`); «Пароль» (required, ≤1024); checkbox «Запам’ятати мене» (remember-me: 12h vs 3 days per accounts report); submit «Увійти» / «Входимо…»; link «Забули пароль?» → `/password/forgot`; «Ще не маєте облікового запису? Зареєструватися» → `/register` |
| 2FA step (server returned `two_factor_required` + `pendingId`) | same h1; text «Введіть код із застосунку-автентифікатора або резервний код.»; h2 «Підтвердіть вхід» | field «Шестизначний код» (numeric, one-time-code, required) ↔ toggle «Ввести резервний код» / «Ввести код автентифікатора» (field becomes «Резервний код», text); submit «Підтвердити вхід» / «Перевіряємо…» |
| Already signed in | h1 «Ви вже увійшли»; «{{name}} — сеанс активний.» | button «Продовжити» → returnTo |
| Route pending | «Перевіряємо сеанс» | — |
| Route error | h1 «Не вдалося перевірити сеанс», «Оновіть сторінку або спробуйте ще раз.» | «Спробувати ще раз» (reload) |
Errors (one place, same message regardless of whether the address exists): `invalid_credentials` «Невірна пошта або пароль.»; `invalid_request` «Не вдалося обробити запит. Перевірте введені дані.»; `origin_forbidden` «Запит відхилено з міркувань безпеки. Оновіть сторінку.»; `dependency_unavailable` «Сервіс тимчасово недоступний. Спробуйте пізніше.»; timeout / cancelled / invalid response; 2FA: «Код автентифікатора неправильний.» / «Резервний код неправильний.».
Success → session set → navigate to returnTo.

---

### 6. Register — `/register` (`routes/register.tsx`, `RegisterView.tsx`)
- **Who:** guest (no guard; a signed-in user can still open it). **Task:** create account (auto sign-in).
- Eyebrow «Новий обліковий запис»; h1 «Створити обліковий запис»; «Після реєстрації ви одразу зможете почати навчання.»
- Fields (all required; client checks only "required"/email type; **server limits**, `backend/internal/identity/domain`): «Ім’я» (`displayName`, 1–100 runes, no leading/trailing spaces, no control chars); «Електронна пошта» (3–254, one `@`); «Пароль» (8–128 runes). **No password-rules hint shown in UI** — only the error after submit.
- Submit «Зареєструватися» / «Реєструємо…»; «Вже маєте обліковий запис? Увійти» → `/login`.
- Success → signed in (unverified) → `/?notice=verify-email` (home notice + global verification banner).
- Errors: `email_taken` «Ця пошта вже зареєстрована.» + link «Скинути пароль» → `/password/forgot`; `weak_password` «Пароль не відповідає вимогам.»; `invalid_email` «Введіть коректну адресу пошти.»; `invalid_display_name` «Введіть коректне ім’я.»; `invalid_request` «Перевірте введені дані.»; `rate_limited` «Спробуйте пізніше.»; service/timeout/cancelled.

---

### 7. Verify email — `/verify-email?token=…` (`routes/verify-email.tsx`, `VerifyEmailView.tsx`)
- **Who:** anyone with the emailed link (guest or signed in). **Task:** confirm address; recover if link is dead.
- Auto-submits the token once on open; then reads the session once to choose the next step.
- Eyebrow «Підтвердження пошти».

| State (plan §18 S0–S5) | h1 | Body | Actions |
|---|---|---|---|
| S0 waiting (offline) | «Підтверджуємо пошту» | «Чекаємо на з'єднання…» | — |
| S1 checking | «Підтверджуємо пошту» | «Перевіряємо посилання…» | — |
| S2 verified | «Пошту підтверджено» | («Чекаємо на з'єднання…» if offline) | signed in: «До навчання» → `/learn`; guest: «Увійти» → `/login` (full reload); none while session read pending |
| S3 already verified (link failed but viewer verified) | «Пошту вже підтверджено» | «Це посилання не спрацювало, але пошту вашого облікового запису вже підтверджено.» | «До навчання» → `/learn` |
| S4 link failed (no token / invalid / used) | «Посилання не працює» | «Посилання недійсне або вже використане.» | guest: email field «Електронна пошта» (required, ≤254) + «Надіслати лист знову» / «Надсилаємо…»; signed in: button «Надіслати лист знову»; session read failed: «Оновити сторінку»; + `ResendResult` |
| S5 other failure | «Не вдалося перевірити посилання» | alert `account.error.<code>` (+ «Можливо, пошту вже підтверджено.» for uncertain codes) | «Спробувати ще раз»; for `origin_forbidden` instead «На головну» → `/` |

---

### 8. Forgot password — `/password/forgot` (`PasswordForgotView.tsx`)
- **Who:** anyone. **Task:** request reset link. Response is neutral (never reveals if account exists).
- Form: eyebrow «Відновлення пароля», h1 «Скинути пароль», «Вкажіть пошту, пов’язану з обліковим записом.»; field «Електронна пошта» (required, email); submit «Надіслати посилання» / «Надсилаємо…»; «Згадали пароль? Увійти» → `/login`.
- Sent state: h1 «Перевірте пошту»; «Якщо акаунт існує, лист для скидання пароля надіслано.»; «Повернутися до входу» → `/login`.
- Errors: «Перевірте введені дані.»; `rate_limited` «Спробуйте пізніше.»; service/timeout/cancelled.

### 9. Reset password — `/password/reset?token=…` (`PasswordResetView.tsx`)
- **Who:** anyone with link. Eyebrow «Новий пароль».
- Form: h1 «Створіть новий пароль»; field «Новий пароль» (required; server 8–128); submit «Зберегти пароль» / «Зберігаємо…». Success → `/login?notice=password-reset` (all sessions ended per accounts report).
- Dead link (no token, `invalid_account_token`, `token_used`): h1 «Посилання не працює»; alert «Посилання для скидання пароля недійсне або вже використане. Запросіть нове — лист прийде на вашу пошту.»; primary «Запросити нове посилання» → `/password/forgot`. Note: a missing token shows this state immediately.
- Other errors inline: «Пароль не відповідає вимогам.», «Перевірте введені дані.», «Спробуйте пізніше.», service/timeout.

### 10. Confirm email change — `/email/change/confirm?token=…` (`ConfirmEmailChangeView.tsx`)
- **Who:** anyone with link sent to the new address. Auto-submits once; on success refreshes session. Eyebrow «Підтвердження пошти».

| State (E0–E5) | h1 | Body | Actions |
|---|---|---|---|
| waiting | «Підтверджуємо нову пошту» | «Чекаємо на з'єднання…» | — |
| checking | «Підтверджуємо нову пошту» | «Перевіряємо посилання…» | — |
| changed | «Пошту змінено» | «Нову адресу підтверджено.» | «Налаштування акаунта» → `/settings/account` |
| taken (`email_taken`) | «Пошту не змінено» | alert «Ця адреса вже зайнята. Перевірте поточну адресу в налаштуваннях.» | «Перейти до налаштувань акаунта» |
| link failed | «Посилання не працює» | «Посилання недійсне або вже використане. Перевірте поточну адресу в налаштуваннях; якщо зміна ще потрібна, запросіть її знову.» | «Перейти до налаштувань акаунта» |
| failed (other) | «Не вдалося перевірити посилання» | alert `account.error.<code>` (+ «Можливо, пошту вже змінено. Перевірте адресу в налаштуваннях.» if uncertain) | secondary «Спробувати ще раз» (not for origin_forbidden) + «Перейти до налаштувань акаунта» |

---

### 11. Account settings — `/settings/account` (`routes/settings.account.tsx`, `AccountSettingsView.tsx`)
- **Who:** any signed-in role (client-only). Guest → `/login?returnTo=/settings/account`. Session ending mid-write → redirect to login.
- Eyebrow «Акаунт»; h1 «Налаштування акаунта». Three cards; each card's write is single-flight (second press ignored); fields read-only while pending.

#### Card 1 «Змінити пароль»
- Fields: «Поточний пароль» (required), «Новий пароль» (required; server 8–128). Submit «Змінити пароль» / «Зберігаємо…».
- Success: output «Пароль змінено. Інші сеанси завершено.»; fields cleared.
- Errors: `invalid_credentials` «Поточний пароль неправильний.»; `weak_password` «Пароль недостатньо надійний.»; `password_unchanged` «Новий пароль має відрізнятися.»; `rate_limited` «Забагато спроб. Спробуйте трохи пізніше.»; uncertain (service/timeout/invalid response) append «Можливо, пароль уже змінено. Щоб перевірити, увійдіть новим паролем у приватному вікні…».

#### Card 2 «Змінити електронну пошту»
- Shows «Поточна пошта: **<email>**».
- Field «Нова електронна пошта» (required, email). Submit «Змінити пошту» / «Надсилаємо…».
- Success: «Підтвердіть зміну за посиланням у листі на нову адресу. Якщо листа немає кілька хвилин, перевірте спам і запросіть зміну ще раз.» → link leads to `/email/change/confirm`.
- Errors: `email_taken` «Ця пошта вже використовується.», `email_not_verified` «Спершу підтвердіть пошту.», rate limit, service, etc. (`account.error.*`).

#### Card 3 «Двофакторна автентифікація» — 4 phases
| Phase | Content | Controls |
|---|---|---|
| disabled | «Захист 2FA ще не ввімкнено.» | «Увімкнути 2FA» → enrol (server returns `secret`, `otpauthUri`) |
| setup | «Відскануйте цей QR-код застосунком-автентифікатором або введіть секрет вручну.»; QR (alt «QR-код для двофакторної автентифікації»); read-only textarea «Секрет для ручного налаштування» | field «Код автентифікатора або резервний код» (required, numeric); «Підтвердити 2FA»; «Скасувати» (hidden once state is uncertain) |
| recovery (after confirm or regenerate) | «2FA увімкнено.» or «Нові резервні коди»; «Збережіть ці резервні коди: вдруге їх не буде показано.»; list of 10 codes (monospace) | «Скопіювати коди» → «Резервні коди скопійовано.» / «Не вдалося скопіювати. Виділіть коди й скопіюйте вручну.»; «Готово» (codes gone forever) |
| enabled | «2FA увімкнено.»; sub-form h3 «Резервні коди» + «Нові коди замінять попередні.»: code field + secondary «Отримати нові резервні коди»; sub-form h3 «Вимкнути 2FA»: «Поточний пароль» + code field + danger «Вимкнути 2FA» | — |
- Errors (per sub-form): «Код автентифікатора неправильний.», «Резервний код неправильний.», «Двофакторну автентифікацію вже ввімкнено.», «…не ввімкнено.», regenerate uncertain: «Можливо, старі резервні коди вже не діють. Отримайте нові коди…».
- State-unknown notice (conflict or uncertain confirm/disable): «Стан 2FA міг змінитися. Оновіть сторінку, щоб побачити поточний.» + «Оновити сторінку».
- No display-name change, no account deletion, no avatar on this page (not in code).

---

### 12. Cross-screen map (client)
- `/` → `/courses`; register → `/?notice=verify-email`.
- `/courses` → `/courses/<slug>`.
- `/courses/<slug>` → `/login?returnTo=/courses/<slug>` (guest) · enrol in place → «Почати навчання» `/learn/<slug>` · buy → `/orders/<id>?course=<slug>` · owner → `/teach/courses/<id>` · preview lesson → `/learn/<slug>?preview=N&rev=…`.
- `/orders/<id>` → provider checkout (external POST) → back to `/orders/<id>` → paid → `/learn/<slug>`.
- `/login` ↔ `/register`, `/password/forgot` → email → `/password/reset` → `/login?notice=password-reset`.
- Header «Акаунт» → `/settings/account` → email change mail → `/email/change/confirm` → `/settings/account`.
- Banner / `/verify-email` resend → email → `/verify-email?token=` → `/learn` or `/login`.

### 13. Code vs docs / gaps (code wins)
1. **Revoked member on a free course can re-enrol himself.** Course page treats `revoked` as non-member → shows «Записатися» (A8); backend `orders/application/service.go:224-231` `Enroll` calls `membership.Reinstate(GrantSelf)` → state back to `active`. AGENTS.md says "Revoke stays admin-only" and enrollment report En15 reads "blocked/revoked «Записатися» → no 2nd active". Paid revoked course is refused (`course_already_owned` → «Цей курс зараз не можна купити.»), matching plan §16 A9. Flag for owner; prototype should follow code (free: Записатися works).
2. **Login rate limit copy missing.** App limiter answers 429 `rate_limited` (5 / 15 min, accounts report §5); adapter maps it to `rate_limited`, but `login.error.rate_limited` key is absent in uk (and en) → likely raw key shown. Not verified in a browser. nginx 429 without JSON maps to `dependency_unavailable` («Сервіс тимчасово недоступний…»).
3. Order page "back to course" goes to `/learn/<slug>`, not the public `/courses/<slug>` (label «Повернутися до курсу»).
4. Register copy «Після реєстрації ви одразу зможете почати навчання.» vs. playback/enrol/buy requiring a verified email (banner text; `email_not_verified` refusals). Not a code bug, a copy/flow tension.
5. Home hero art shows fake data («React Architecture Pro», 68%) — decorative, aria-hidden; not backed by any API.
6. Password rules (8–128) exist only server-side; UI shows no hint before failure.
7. plan §16 A1–A9 table and `course-action.ts` agree; §19.4 CC-1 preview links match `CourseView`. Ratings report "★ 4,7 (3) once three counted reviews, else «Новий курс»" matches (`rating` null below threshold is a server decision; not re-verified in backend).

### Skimmed / not checked
- `presentation/ui` primitives (`ErrorState`, `EmptyState`, `Skeleton`, `Dialog`, `MenuCard`, `Toast`) — only props used here, not internals.
- `useResendVerification`, `useSessionReadAfter`, `app/composition/root-identity.ts` — behaviour inferred from call sites.
- `en.ts` not inventoried (uk only, as asked). 
- Learning page (`/learn`), `LockedLessonPanel`, admin/teach screens — out of scope.
- No runtime/browser check; all from static read.

---

## Part 2 — A2 — Learning screens: `/learn` and `/learn/$` (functional inventory)

Source: code on branch `dp4-r0-tokens-shell` (frontend/src, backend/internal). Code wins over docs. Paths relative to `frontend/src` unless noted. UI copy quoted from `app/providers/locales/uk.ts`.

### 0. Access model (applies to both routes)

| Viewer | `/learn` | `/learn/<slug>/<lesson>` result |
|---|---|---|
| Guest (no session) | redirect `/login?returnTo=<path+search>` (`app/composition/require-identity.ts:21`) | same redirect (parent `/learn` guard) |
| Signed-in, session read fails | `ProtectedRouteFailure` (Ukrainian copy below) | same |
| Session ends while on page | `useRedirectWhenSessionEnds` → back to login | same |
| Signed-in non-member, **free** course | not listed | outline visible; lessons not `locked`; content refused by server (En03: outline 200, content 403) → player shows **denied** error; discussion write → `enrollment_required`; reviews → link to public reviews |
| Non-member, **paid** course | not listed | non-preview lessons `locked` → `LockedLessonPanel`; preview lessons playable; outline buy button if no locked lesson visible |
| Member `active` | listed | full: play, transcript, document, discuss, review |
| Member `blocked` | listed with «Доступ обмежено» + note | content yes; discussion/review/report writes fail with `enrollment_blocked` (no pre-emptive banner on lesson page) |
| Member `revoked` | not listed (`MembershipCard.state` is only active/blocked) | as non-member; paid course → locked panel; re-buy `course_already_owned` silenced (outline re-read) |
| Email not verified | listed | `EmailVerificationGate` replaces player; transcript hidden; document/discussion/reviews still mount |
| Owner instructor | — | full (owner exempt); reviews readable; review eligibility `review_owner_forbidden` |
| Admin | — | full; `canPurchase=false`; membership not queried |
| Course unpublished/archived without exemption | — | `LearnAccessDenied` (`course_forbidden`) |

Backend rule source: `backend/internal/contracts/access/access.go` — CanConsume = admin | owner | published preview | active/blocked; CanCommunicate = admin | owner | active; PurchaseRequired = published && paid && !preview && !exempt. `locked` per lesson is computed server-side (`backend/internal/course/application/learning.go:37`), never on client.

---

### 1. `/learn` — My learning (Моє навчання)

- Route: `routes/learn.tsx`; view `presentation/learn/MyLearningList.tsx`. `ssr:false`. Tab title «Моє навчання — CourseForge».
- Who: any signed-in user. Main task: pick a course to start/continue.
- Data: `GET /api/v1/learn/memberships` → `MembershipCard[]` (`modules/enrollment/domain/enrollment.ts:10`): `courseId, slug, title, lessonCount?, state: 'active'|'blocked', progressPercent (0–100), enrolledAt`. Read fresh on every entry.

Content (order):
1. `h1` «Моє навчання» (`enrollment.myLearning.title`).
2. List of cards, per card:
   - `h2` title → link `/learn/<slug>`.
   - if `state==='blocked'`: pill «Доступ обмежено» + output «Доступ до контенту відкрито, участь в обговореннях обмежено» (`enrollment.blockedNote`).
   - if `lessonCount===0`: «Скоро буде» (`catalog.comingSoon`), no progress, no action.
   - else: ProgressBar label «Прогрес курсу», value «{{percent}}% пройдено»; primary-styled link «Продовжити» (progress>0) / «Почати» (0) → `/learn/<slug>`.

States:
| State | Component | Copy |
|---|---|---|
| Pending (guard/loader) | `ProtectedRoutePending` (Skeleton, 3 lines) | «Перевіряємо сеанс» |
| Error | `ProtectedRouteFailure` (ErrorState + retry link to same href) | «Не вдалося перевірити сеанс» / «Оновіть сторінку або спробуйте ще раз.» / «Спробувати ще раз» |
| Empty | `EmptyState` in MyLearningList | title «Моє навчання», «Ви ще не записалися на жоден курс.», link «Переглянути курси» → `/courses` |
| Loaded | list above | — |

Cross-links: `/courses` (empty), `/learn/<slug>` (card).

---

### 2. `/learn/$` — course entry and lesson page

Route `routes/learn.$.tsx`, `ssr:false`, search `preview`, `rev` accepted raw. URL shapes (`app/router/learn-route.ts`):
- slug: `^[a-z0-9]+(?:-[a-z0-9]+)*$`; lessonId: UUID.

#### 2.1 `/learn/<slug>` (course entry, no lesson)
Not a screen; a dispatcher (`beforeLoad`):
| Condition | Result |
|---|---|
| course has 0 lessons, no preview intent | `LearnComingSoon`: `h1` course title, «Уроки цього курсу ще готуються», link «Перейти до каталогу» → `/courses` |
| `continueLessonId` present | replace-redirect to `/learn/<slug>/<continueLessonId>` |
| lessons exist but `continueLessonId=null` | `LearnEmptyState`: title «Ваше навчання», «Курси з’являться тут після відкриття навчального доступу.», «Перейти до каталогу» |
| `?preview=N&rev=<updatedAt>` valid (N = 1-based lesson index across all modules, lesson `isPreview`, `rev` equals `course.updatedAt`) | redirect to that preview lesson |
| preview intent but rev stale / N invalid / not preview | `PreviewRecoveryPage` kind `changed` |
| preview intent and course `course_not_found`/`course_forbidden` | `PreviewRecoveryPage` kind `unavailable` |
| `course_not_found` (no preview intent) | router notFound (global 404) |
| `course_forbidden` | `LearnAccessDenied` |
| malformed splat | `LearnEmptyState` |

#### 2.2 PreviewRecoveryPage (`presentation/learn/PreviewRecoveryPage.tsx`)
- Entry: catalog course page «free lesson» link that went stale.
- `unavailable`: `h1` «Курс більше недоступний», link «Перейти до каталогу» → `/courses`.
- `changed`: `h1` «Програма курсу змінилася»; list of current preview lessons as links «{{title}} · {{module}}» → `/learn/<slug>/<id>`; if none: «Зараз у курсі немає безкоштовних уроків»; link «До сторінки курсу» → `/courses/<slug>`.

#### 2.3 Lesson page `/learn/<slug>/<lessonId>`
Who: signed-in. Main task: watch/read the lesson, then discuss/review. Tab title «<урок> · <курс> — CourseForge».
Data: `GET learn course by slug` → `LearningCourse` (`modules/playback/domain/playback.ts`): `id, slug, title, summary, description, status, updatedAt, price {minor, currency:'UAH'}|null, modules[{id,title,lessons[]}], continueLessonId, canPurchase?`. `LearningLesson`: `id, title, videoState: 'processing'|'ready'|'failed'|null, position (resume s), completed, clientSeq, isPreview, locked, audioTracks[{language,isDefault}]`.
Unknown lessonId in course → notFound.

Layout = `CourseLearningView` (`presentation/learn/CourseLearningView.tsx`), two regions:

**A. Lesson column (order):**
1. Header: link «Зміст курсу» (jump to `#course-outline`, for one-column layout); course title (plain `p`); `h1` lesson title.
2. Body (children, by state — see 2.4):
   - locked → `LockedLessonPanel` only (no player/transcript/discussion/reviews/document);
   - email not verified → `EmailVerificationGate` instead of player;
   - else `LessonPlayer`.
3. (open lessons only) `LessonDocumentView` «Матеріали уроку» if renderable sections.
4. Empty-materials notice: `h2` «Матеріали уроку» + «Матеріали уроку ще готуються» — only when `videoState≠ready` AND document read succeeded AND no renderable sections.
5. `TranscriptPanel` (only if video ready, not locked, not email-gated).
6. `DiscussionPanel` «Обговорення».
7. `ReviewBlock` «Ваш відгук» + reviews list «Відгуки».
8. Neighbour nav (`aria-label` «Навігація уроками»): «← <prev title>» / «<next title> →» with state tags (sr-only «Попередній урок»/«Наступний урок»). Hidden if neither. Locked neighbour still linked (opens locked panel).

**B. Outline column** (`nav#course-outline`): `h2` «Зміст курсу»; optional buy button (see 2.5); ordered modules «01 Module title» → lessons «1.1 Title» linking `/learn/<slug>/<id>`, with tags:
- «Переглянуто» (`completed` = watched mark, server-owned),
- «Після покупки» (`locked`),
- «Відкритий урок» (`isPreview`, only when course has some locked lesson for this viewer),
- «Поточний урок» + `aria-current=page`.

#### 2.4 Lesson-page states (top level)
| State | Component | Copy |
|---|---|---|
| Course loading | none (route `beforeLoad` awaits; no pendingComponent on splat) | — |
| Course read error (non-forbidden) | `LearnRouteFailure` → `ProtectedRouteFailure` | «Не вдалося перевірити сеанс» … |
| Forbidden | `LearnAccessDenied` | «Немає доступу до курсу» / «Цей курс недоступний для вашого облікового запису.» / «Перейти до каталогу» |
| Not found | global notFound | — |
| Locked lesson | `LockedLessonPanel` | below |
| Email not verified | `EmailVerificationGate` | below |
| Video processing | LessonPlayer → EmptyState | «Відео готується до перегляду.» |
| Video failed | LessonPlayer → ErrorState | «Не вдалося підготувати відео.» |
| No video (`videoState=null`, document lesson) | player renders nothing; transcript absent | — |

#### 2.5 Purchase (outline button + LockedLessonPanel)
- Outline button «Купити курс» shows only if `course.canPurchase && no lesson is locked` (e.g. paid course with all-preview lessons). Pending «Створюємо замовлення…». Error `role=alert` from `learn.purchase.errors.*`.
- `LockedLessonPanel` (`modules/purchase/ui/LockedLessonPanel.tsx`): `h2` «Урок після покупки»; «Цей урок відкриється після покупки курсу. Відкриті уроки можна дивитися вже зараз.»; price (`formatPrice`, UAH) if not null; button «Купити курс» (disabled while starting or price null; label «Створюємо замовлення…» while pending); error alert.
- Action: `POST purchase {courseId}` → success navigates `/orders/<orderId>?course=<slug>`. `course_already_owned` → silently re-read outline (lessons unlock).
- Error copy (`purchaseErrorKey`): «Не вдалося зв’язатися з сервером. Спробуйте ще раз.» (default) · «Сеанс завершився. Увійдіть знову, щоб купити курс.» (auth/origin) · «Цей курс зараз не можна купити.» (invalid_request) · «Замовлення не знайдено.» · «Ця спроба оплати вже відкрита. Створюємо нову спробу…» · «Підтвердіть пошту, щоб купити курс.» · «Адміністратори не можуть купувати курси.»

#### 2.6 EmailVerificationGate (`presentation/learn/EmailVerificationGate.tsx`)
- Shown when `user.emailVerified===false` (replaces the player only).
- `h2` «Підтвердіть пошту, щоб дивитися»; «Надішліть лист повторно або відкрийте налаштування акаунта.»; button «Надіслати лист знову» (pending «Надсилаємо…»); link «Налаштування акаунта» → `/settings/account`; result line from identity `ResendResult` (outcome text owned by identity module, not inventoried here).

---

### 3. LessonPlayer (`modules/playback/ui/LessonPlayer.tsx`, 1389 lines)
Read fully: lines 760–1389 (keyboard, render, overlays, control bar), constants, state decls, recovery directives. Skimmed: 110–760 (session mint, heartbeat cadence, HLS/native media lifecycle, retries, caption selection plumbing).

Section `h2` «Відео уроку». Stage `aria-label` «Керування відео». Resume from `lesson.position` (0 if `completed`).

#### 3.1 Player states
| State | Visual element | Copy |
|---|---|---|
| Paused (initial) | big centre ▶ glyph | — |
| Starting (mint in flight) | spinner; play button disabled, label | «Запускаємо…» |
| Playing | controls auto-hide after 2.5 s idle (pointer) | — |
| Buffering (`waiting`) | spinner (wins over all overlays) | — |
| Ended, playable next lesson exists | Up-next card (`role=group` «Наступний урок»): eyebrow «Наступний урок», next title, countdown «Автоматично за {{seconds}} с» (5 s; only if autoplay pref on and no reduced-motion), buttons «Відтворити зараз» + «Скасувати» (during countdown) / «Переглянути знову» (after cancel) | |
| Ended, no next | replay button ↻ «Переглянути знову» | |
| Failure `taken-over` (another device) | ErrorState + retry «Почати перегляд знову» | «Відео відтворюється на іншому пристрої.» |
| Failure `denied` (forbidden / purchase required / email not verified / non-member) | same | «Перегляд зупинено. Курс більше недоступний.» |
| Failure `unavailable` | same | «Відео зараз недоступне.» |
| Skip hint | transient «-10» / «+10» bubble | |

Recovery (`application/recovery.ts`): `session_expired`→silent re-mint; `dependency_unavailable`/`timeout`→backoff retry ≤8 s; then visible failure. “Playable next” = next lesson in outline order, not locked, `videoState==='ready'`.

#### 3.2 Controls (control bar, in order)
- Scrub row: current time · seek slider («Позиція відтворення», step 1 s; ←/→ ±5 s) with buffered + played rails and hover time tooltip · total time.
- Play/Pause icon button («Відтворити» / «Пауза» / «Запускаємо…»).
- Mute toggle («Вимкнути звук» / «Увімкнути звук», aria-pressed) + volume slider («Гучність», 0–1 step 0.05).
- Settings gear «Налаштування» → popover (`PlayerSettingsMenu.tsx`):
  - «Швидкість» radio: 0.75×, 1×, 1.25×, 1.5×, 2× (always);
  - «Якість» radio: «Автоматично» + HLS levels (HLS only);
  - «Аудіо» radio: languages (HLS with ≥2 audio tracks);
  - «Субтитри» switch (only when transcript captions exist for the track);
  - text «Субтитри: немає для цієї доріжки» (when the selected audio track has no transcript; replaces the switch);
  - «Автовідтворення наступного» switch (only when a next lesson exists; off mid-countdown cancels it).
- PiP («Картинка в картинці» / «Вийти з картинки в картинці»), only if supported.
- Fullscreen («На весь екран» / «Вийти з повноекранного режиму»).
- Frame click: single = play/pause (250 ms delay) + focuses stage; double: left 35% −10 s, right 35% +10 s, centre fullscreen.
- Preferences persisted in localStorage `courses.player.prefs.v1`: volume, muted, rate, captionsOn (default off), autoplayNext (default on), audioLanguage.

#### 3.3 Keyboard (only when stage has focus; stage is tabIndex −1, focused by click on video)
| Key | Action |
|---|---|
| Space / k | play/pause |
| ← / → | −5 / +5 s |
| j / l | −10 / +10 s (with skip hint) |
| Home / End | start / end |
| ↑ / ↓ | volume ±5% |
| , / . | frame step ∓1/30 s (paused only) |
| < / > | previous / next speed |
| f | fullscreen |
| m | mute |
| 0–9 | jump to N×10% |

#### 3.4 Progress / watched marks
Heartbeats (`tick` per server `heartbeatSeconds`, `pause`, `seek`, `hide`, `nav`, `ended`) write position; server decides `completed`; outline/My-learning refresh after heartbeat (`refreshAfterHeartbeat`). No client-side “mark as watched” control.

Player exposes `{positionMs, seek}` channel to transcript and discussion; `seek` is null until media ready with duration>0 (then timestamps are plain text, not buttons).

---

### 4. TranscriptPanel (`modules/transcript/ui/TranscriptPanel.tsx`)
Shown only when lesson not locked, not email-gated, `videoState==='ready'` (`playback/application/caption-state.ts:39`). Language follows selected audio track.
Data `LessonTranscript`: `lessonId, language|null, updatedAt, stale, segments[{id,startMs,endMs,text,speaker?,confidence?,documentIds[]}], documents[{id,label,url}]`.

| State | Copy |
|---|---|
| loading | `h2` «Транскрипт» + «Завантаження» |
| error | «Не вдалося завантажити транскрипт» (alert) + button «Спробувати ще раз» |
| none | «У цього уроку ще немає транскрипту.» |
| none-for-track | «Немає субтитрів для цієї доріжки» |
| transcript | below |

Transcript content: `h2` «Транскрипт»; stale notice «Відео замінили після того, як транскрипт заводили — часові мітки можуть не збігатися.»; search field label «Пошук у транскрипті», placeholder «Слово або фраза» → filters lines, output «Знайдено реплік: {{count}}» / «Нічого не знайдено.»; when user scrolled (wheel/touch/pointer) a button «Стежити за відтворенням» re-enables auto-follow. Lines: time · speaker? · text; active line highlighted + auto-scrolled; line is a button «Перейти до {{time}}» when seek available, plain text otherwise; per-line documents list («Матеріали репліки») as external links (new tab).
Transcript also feeds WebVTT captions to the video.

---

### 5. LessonDocumentView (`modules/document/ui/LessonDocumentView.tsx`)
Learner reader for the structured lesson document; rendered for any open lesson whose document read succeeds and has renderable sections. Read failure/pending → nothing (non-blocking).
Data `LessonDocument {schemaVersion:1, locale:'uk'|'en', sections[]}`:
- `video` — skipped (player plays it);
- `text` — rich text;
- `task` — label «Завдання» + rich text (callout style);
- `image` — `<figure><img alt>`; src `/media/i/<imageId>.<jpg|png|webp>`;
- `row` — 2+ columns, each `text` or `image` (depth 1).
Rich text blocks: paragraph, heading (h2/h3), list (ordered/unordered); spans with marks bold/italic and http(s) links (new tab).
Region: `section aria-label` «Матеріали уроку» with visible `h2` «Матеріали уроку».
Note: `LessonDocumentRichText.tsx` is the Tiptap **editor** (admin/teach), not part of the learner screen.

---

### 6. DiscussionPanel (`modules/discussion/ui/DiscussionPanel.tsx`)
Mounted for every open (non-locked) lesson, keyed by lesson. `h2` «Обговорення».
Data `DiscussionPage {threads[{root, replies[]}], nextCursor}`; `DiscussionComment {id, author.displayName|null, body|null, positionMs|null, createdAt, editedAt|null, removed, canEdit, canRemove}`. Threads are 1 level (replies flat, no reply-to-reply).
Server rules (`backend/internal/discussion/domain/comment.go`): body trimmed 1–2000 runes; `positionMs` only on root, 0..duration; max 200 replies/thread; write needs CanCommunicate (active member/owner/admin) + verified email.

#### 6.1 Root composer (always shown, even to non-members/blocked — server refuses)
- TextArea label «Коментар», placeholder «Запитайте або поділіться думкою про цей урок»; read-only while sending.
- Moment: button «Додати момент {{time}}» (only when player seek available) → chip «Момент {{time}}» + «Прибрати момент».
- Submit «Опублікувати» (disabled when body blank; pending). No client length limit/counter; server error shown under composer. Enter does not submit.
- Success: clears, focuses new comment. Failure: draft kept, alert under composer.

#### 6.2 Thread list & comment card
Card: author (or «Колишній учасник»), date, «змінено» if edited; timestamp button «Перейти до {{time}}» (or plain time if no seek); body or «Коментар видалено» (tombstone, actions hidden).
Actions (quiet text buttons):
| Action | Shown when | Behaviour |
|---|---|---|
| «Відповісти» | root only | toggles reply form: TextArea «Відповідь» + «Надіслати» (no moment) |
| «Змінити» | `canEdit` (author) | inline form TextArea «Коментар» + «Зберегти» / «Закрити» |
| «Видалити» | `canRemove` (author, course owner, admin = moderation) | inline confirm «Видалити коментар?» + red «Видалити» + «Скасувати» (focus on cancel) |
| «Поскаржитись» → «Поскаржено» (disabled) | not own comment (`!canEdit`) | one click, no reason dialog |
All card actions pending while an edit/remove for that comment is in flight.

#### 6.3 States
| State | Copy |
|---|---|
| loading | «Завантажуємо обговорення…» |
| initial load error | alert with `learn.discussion.errors.<code>` + «Спробувати ще раз» |
| refresh error (data kept) | «Обговорення не оновилось» + retry |
| next page error | «Не вдалося завантажити інші коментарі.» + retry |
| empty | «Коментарів ще немає.» |
| more pages | «Показати ще» (pending while refetch) |
| non-member write | «Щоб коментувати або скаржитися на коментарі, запишіться на курс.» |
| blocked member write | «Вас заблоковано в цьому курсі — коментування та скарги на коментарі недоступні.» |
| other write errors | «Текст має містити від 1 до 2000 символів.» · «Ця часова мітка поза межами відео.» · «Ціль відповіді більше недоступна.» · «Гілка досягла ліміту відповідей.» · «Ви не можете змінювати цей коментар.» · «Коментар уже прибрано.» · «Сервіс недоступний. Спробуйте ще раз.» · fallback «Не вдалося оновити обговорення.» |
| report error | known codes above, else «Не вдалося поскаржитися на коментар. Спробуйте ще раз.» |

Moderator queue/audit live in the instructor workspace (`/teach`), not here.

---

### 7. ReviewBlock (`presentation/learn/ReviewBlock.tsx`)
Two sections after discussion. Data: `OwnReview {review: Review|null, eligibility: string}`; `Review {id, authorDisplayName|null, stars 1–5, body, completedLessons, totalLessons, percent, createdAt, editedAt|null}`; learning list items add `isOwn?`.

#### 7.1 «Ваш відгук» (`h2`)
| State | Shown |
|---|---|
| own review read failed | alert «Не вдалося завантажити ваш відгук» (or «Відгук збережено, але не вдалося його показати» / «Відгук видалено, але не вдалося оновити панель» after a write) + «Спробувати ще раз» |
| has review, not editing | ★★★★☆ (sr «{{count}} з 5»), body, «пройдено {{percent}} %», date, «змінено {{date}}»; «Змінити» (or refusal text instead), «Видалити» → Dialog «Видалити відгук?» / «Цю дію не можна скасувати.» / red «Видалити» / close «Закрити»; delete error «Не вдалося видалити відгук, спробуйте ще» |
| no review, not eligible | refusal: «Ви автор цього курсу — оцінювати його не можна» · «Відгук можна залишити після покупки курсу» · «Почніть проходити курс, щоб залишити відгук» · «Курс зараз недоступний для відгуків» · «Відгук знято модератором» |
| eligible, no review / editing | form: radio «Оцінка» (1–5, labels «N з 5», required); TextArea «Текст відгуку», hint «Мінімум 20 символів»; counter «N / 2000» (runes, trimmed); sr alert «Текст довший за 2000 символів»; «Зберегти» disabled until stars set and 20–2000 runes; pending while write in flight |
| save errors | «Відгук знято модератором» · «Щоб залишити відгук або поскаржитися на відгук, запишіться на курс.» · «Вас заблоковано в цьому курсі — відгуки та скарги на відгуки недоступні.» · «Ваш відгук уже збережено в іншій вкладці. Оновіть сторінку.» · «Не вдалося зберегти, спробуйте ще» |

#### 7.2 Reviews list «Відгуки»
- Viewer can read course reviews (admin, active/blocked member, owner instructor): catalog `Reviews` component (`modules/catalog/ui/CourseView.tsx:361`) with own review filtered out; empty «Інших відгуків ще немає»; error «Не вдалося завантажити відгуки» / refresh «Список відгуків не оновився» + «Спробувати ще раз»; «Показати ще»; sr «Завантажено ще {{count}} відгуків» / «Усі відгуки показано». Cards: author, stars, date, edited, progress. **No report button here** (passed `signedIn={false}`).
- Otherwise (non-member, preview viewer): `h2` «Відгуки» + link «Читати відгуки на сторінці курсу» → `/courses/<slug>#reviews-heading`.

---

### 8. Components named in brief that are NOT on these screens
| Component | Actual use |
|---|---|
| `modules/enrollment/ui/ReportDialog.tsx` | course page `/courses/<slug>` («Поскаржитися на викладача», member box) and `/teach` roster («Поскаржитися» on student). Dialog: TextArea «Причина скарги», required, 1–500 chars (trimmed), submit «Надіслати скаргу», close «Скасувати»; success output «Скаргу надіслано»; errors «Скарга вже на розгляді.» · «Не можна поскаржитися на себе.» · «Вкажіть причину скарги.» · «Ви не можете надіслати цю скаргу.» · «Підтвердіть пошту, щоб надіслати скаргу.» · «Курс не знайдено.» · «Не вдалося надіслати скаргу. Спробуйте ще раз.» |
| `presentation/ui/LessonSectionHeader.tsx` | admin `CourseEditorView` and media `LessonVideoField` (h4 title + status line) |
| `modules/document/ui/LessonDocumentRichText.tsx` | Tiptap editor in `LessonDocumentEditor` (admin/teach) |

### 9. Cross-screen links
`/learn` ↔ `/learn/<slug>` · `/courses` (empty/denied/coming soon) · `/courses/<slug>` (preview recovery, public reviews) · `/orders/<id>?course=<slug>` (buy) · `/settings/account` (email gate) · `/login?returnTo=` (guest). Entry into lesson page also from course page «Почати навчання» and order receipt «Перейти до курсу».

### 10. Code vs docs discrepancies (code wins)
1. Plan LD-10 says the only approved no-track text is «Немає субтитрів для цієї доріжки»; settings menu shows a different string «Субтитри: немає для цієї доріжки» (`learn.video.captionsNoneForTrack`).
2. Plan LD-15 lists a quiet «Поскаржитись» on each review card under the lesson; code renders the list with `signedIn={false}` → no report button on the lesson page.
3. Comment report success label is «Поскаржено» (`learn.discussion.reported`) while reviews/teach use «Скаргу надіслано» — inconsistent copy.
4. Blocked member: no notice on the lesson page itself (only on `/learn` card and course page); the composer stays visible and fails on submit with `enrollment_blocked`. Same for non-members on free courses (composer visible, player shows generic «Перегляд зупинено. Курс більше недоступний.» — wording implies loss of access, not «enrol first»).
5. Unused keys exist for transcript (`clear`, `following`, `paused`) and video (`status`, `ready`, `playing`, `loading`, `buffered`) — not rendered by current components.
6. `/learn/$` has no pendingComponent: while the course read is in flight nothing route-specific is shown.

---

## Part 3 — B1 — Admin course management: functional screen inventory

Source: code on branch `dp4-r0-tokens-shell` (frontend/src). Paths below are relative to `frontend/src`. Copy is quoted from `app/providers/locales/uk.ts` (keys under `administration.*` unless prefixed). Code wins over docs.

### 0. Cross-cutting facts (read first)

| Fact | Evidence |
|---|---|
| `/admin/*` is open to **instructor AND admin** (`canAccessAdministration`), anyone else → 404. Not "admin only" as `docs/design-pass/plan.md` D0–D3 lists. | `routes/admin.tsx`, `modules/identity/domain/identity.ts:79` |
| Instructor sees/edits **own courses only** (server filter `instructor_id = actor`); admin sees all. | `backend/internal/course/adapters/postgres/authoring.go:66,73` |
| Instructor in the course editor gets a **reduced editor**: no price card, no materials library, no language/transcript/ASR tabs, no owner picker, empty "Доступ" tab. Video + audio upload still present. | `routes/admin.courses.$courseId.tsx` (`CourseEditorActions` vs `AdminOwnerEditor`) |
| `/teach` (instructor workspace) is a separate product surface; it **reuses only the lesson document editor** (`teach.courses.$courseId_.lessons.$lessonId.tsx` → same `LessonDocumentEditor` with `teach.documents`). Review/comment moderation lives in `/teach/courses/$courseId`, **not** in the admin course editor. | routes/teach.* |
| The lesson route `/admin/courses/$id/lessons/$lessonId` renders **only the document builder**. Video, audio tracks, transcripts, ASR drafts are edited **inside the course editor's lesson rows** (tab «Уроки»). | `routes/admin.courses.$courseId_.lessons.$lessonId.tsx`, `CourseEditorView.tsx` `LessonFields` |
| All admin routes `ssr:false`; admin surface is **dark-only** (owner decision 2026-10-09, `tokens.admin.css`). | design-pass plan §1 |
| Session loss anywhere (`authentication_required`) clears the session → redirect to login (`useRedirectWhenSessionEnds`). | `routes/admin.tsx` |
| Immediate-save panels carry the hint «Зберігається одразу» (`savedImmediately`); the course form itself saves only via the sticky Save bar. | several |

---

### 1. Admin shell (all /admin pages)

- **Route:** layout for `/admin/*`; shell is rendered in `routes/__root.tsx` (surface `admin`) around `<Outlet/>`. Component `modules/admin/ui/AdminShell.tsx`.
- **Who:** instructor + admin. `/teach` uses the same shell with different nav.
- **Task:** navigate between admin areas, leave to client site, sign out, switch language.

**Blocks (order):**
1. Skip link «До основного вмісту» (`common.skip`) → `#main`.
2. Sidebar (desktop) / modal drawer (≤52rem): workspace label `CourseForge` + area name «Адмінка» (`common.adminArea`).
3. Nav (sections, icon + label, active = `aria-current=page`):
   | Section | Item | Route | Icon | Visible to |
   |---|---|---|---|---|
   | (primary) | «Курси» `common.navCourses` | `/admin` (exact) | overview | both |
   | (primary) | «Аналітика» | `/admin/analytics` | analytics | admin only |
   | «Люди» `navGroupPeople` | «Учні» | `/admin/learners` | people | both |
   | «Люди» | «Користувачі» `adminUsers.title` | `/admin/users` | accounts | admin only |
   | «Модерація» | «Скарги учасників» | `/admin/participant-reports` | moderation | both |
   | «Модерація» | «Повернення» | `/admin/refunds` | refunds | both |
   /teach nav instead: «Модерація» → `/teach`; «Люди» → «Учні» `/teach/learners`; area «Кабінет викладача».
4. Link «← На клієнт» (`common.toClient`) → `/` (full page reload).
5. Top bar: drawer toggle (icon, tooltip/aria «Основна навігація»), page title «Адміністрування» (`administration.title`; /teach: «Кабінет викладача»), user displayName, LanguageSwitcher, button «Вийти»/«Виходимо…» (`identity.signOut`/`signingOut`, disabled while pending).
6. Sign-out failure → Toast `identity.signOutFailure` (dismissable).
7. `<main id="main">` content.

**Drawer:** modal, dismissable overlay, «Закрити» (`common.close`) button; closes on nav click and when viewport widens.

**States:** route pending → `ProtectedRoutePending`; guard error → `ProtectedRouteFailure` (identity module).

#### 1a. Admin 404 (`routes/admin.$.tsx` + root `NotFound`)
- Any unknown `/admin/*`, non-UUID ids, `course_not_found` → 404.
- Shows StatusPage label «404», title «Сторінку не знайдено» (`page.notFound`), hint «Можливо, посилання застаріло або сторінку перенесли.», primary button «Повернутися до адміністрування» (`page.goToAdmin`) → `/admin` (plain anchor, full load).
- A non-admin user hitting `/admin` also gets this 404 (guard throws notFound).

---

### 2. `/admin` — course list (`routes/admin.index.tsx`, `CourseListView.tsx`)

- **Who:** admin (all courses) / instructor (own). Page title «Адміністрування курсів».
- **Task:** find a course, see status/students/price, create, open editor, preview, delete drafts.
- **URL state (search params):** `status` (draft|published|archived), `search` (≤100 chars, trimmed), `sort` (recent|title|students|price; default recent), `page` (default 1; limit 20/page). Changing a filter resets to page 1; defaults omitted from URL.

**Data (`AdminCoursePage`):** `items[]: AdminCourse {id, slug, title, status, instructorId, updatedAt, lessonCount, studentCount, price: {minor, currency:'UAH'}|null}`, `pagination {limit, offset, total}`, `statusCounts {total, draft, published, archived}`.

**Blocks:**
1. PageHeader: eyebrow «Керування вмістом», h1 «Курси», lede «Керуйте курсами, доступами й публікаціями в одному місці.», action = «Створити курс» (primary dialog trigger, §2a).
2. SummaryStrip «Підсумок курсів»: total «Курси», published «Опубліковано» (with dot), drafts «Чернеток». (archived count exists in data, not shown.)
3. Filter bar: search form (TextField «Пошук курсів», placeholder «Назва курсу», submit «Знайти»; submit-only, no live search); SegmentedControl «Фільтр за статусом курсу»: «Усі» / «Чернетка» / «Опубліковано» / «В архіві»; count «Курсів: {{count}}».
4. Result message region (status/alert) after delete.
5. DataTable caption «Курси», sortable headers (each sort has one fixed direction: title A→Z, students/price/updated desc; status not sortable); mobile sort select «Сортувати»:
   | Column | Content |
   |---|---|
   | «Назва» | icon + title (link → `/admin/courses/{id}`) + sub «уроків: {{count}}» |
   | «Статус» | pill: draft=warning «Чернетка», published=success «Опубліковано», archived=neutral «В архіві» |
   | «Студенти» | studentCount |
   | «Ціна» | `1 890 грн` or «Безкоштовно» |
   | «Оновлено» | date+time (medium/short, locale) |
   | «Дії» | edit icon link («Редагувати курс «{{name}}»») → editor; preview icon («Переглянути курс «{{name}}»») → `/courses/{slug}` **only if published**; delete icon («Видалити чернетку «{{name}}»») **only if draft** |
6. Pagination «Сторінки курсів»: «Назад»/«Далі», «Сторінка {{page}} з {{total}}», empty «Немає сторінок».

**Delete draft dialog:** title «Видалити чернетку»; body «Курс «{{name}}» буде видалено назавжди. Цю дію не можна скасувати.»; danger «Підтвердити видалення курсу»; close «Скасувати». One delete in flight at a time. Success → status «Курс видалено.» (focus moves to message). Errors (alert): `not_deletable` «Видалити можна лише чернетку. Спершу зніміть курс з публікації.», `modified` «Курс змінили в іншому місці — список оновлено. Спробуйте ще раз.», `not_found` «Курс уже видалено.», `authentication_required` «Сеанс завершився. Увійдіть знову.», default «Не вдалося видалити курс. Спробуйте ще раз.»

**States:**
- Loading: Skeleton 5 lines «Завантажуємо курси» (`CourseListPending`).
- Error: ErrorState «Не вдалося завантажити курси» + «Оновіть сторінку, щоб спробувати ще раз.» + «Спробувати ще раз» (`CourseListFailure`, re-runs loader).
- Empty (no filter): «Курсів ще немає» / «Створені курси з’являться в цьому списку.»
- Empty (filtered): «Курсів не знайдено» / «Змініть пошук або статус чи очистьте фільтри.» + «Очистити фільтри» (clears search+status).

#### 2a. Create course dialog (`CourseCreateDialog` in `CourseEditorView.tsx`)
- Trigger/title «Створити курс»; close «Закрити».
- Form (validate on blur; on submit an error summary «Виправте помилки у формі» with links to fields):
  | Field | Label | Rules |
  |---|---|---|
  | title | «Назва» | required, ≤200 chars, no NUL |
  | slug | «Slug» | required, ≤120, `^[a-z0-9]+(-[a-z0-9]+)*$` («Використовуйте малі латинські літери, цифри й одинарні дефіси.») |
  | summary | «Короткий опис» (textarea) | required, ≤500 |
  | description | «Опис» (textarea) | required, ≤20000 |
  | owner | «Власник» | admin: Select of instructors (`InstructorOption {id, displayName, role}`), default = self, placeholder «Оберіть варіант»; instructor: read-only own name; admin with no list: read-only + «Вибір власника недоступний. Поточного власника збережено.» |
  Generic messages: «Введіть значення.», «Використайте не більше {{maximum}} символів.», «Вилучіть непідтримувані символи.»
- Submit «Створити» / «Створюємо…» (disabled in flight). Success → navigate to new course editor.
- `slug_taken` → alert «Курс із таким slug уже існує. Список курсів оновлено.» + link «Відкрити наявний курс» → existing editor (if found). Other errors via `administration.error.*` (table §3f).

---

### 3. `/admin/courses/$courseId` — course editor (`routes/admin.courses.$courseId.tsx`, `CourseEditorView.tsx` — read fully)

- **Who:** admin (full) / instructor-owner (reduced, see §0). Page title = course title (fallback «Редактор курсу»).
- **Task:** edit card details, build program (modules → lessons), manage per-lesson media/transcripts, set price, publish/archive/restore, delete draft, grant access.
- **Not found:** invalid UUID, `course_not_found`, `invalid_request` → 404 (§1a). Other load errors → `CourseListFailure` («Не вдалося завантажити курси» + retry). Loading → Skeleton 7 lines «Завантажуємо редактор курсу».

**Data (`CourseTree`):** `id, slug, title, summary, description, instructorId, modules[{id, title, lessons[{id, title, isPreview}]}], price|null, status, createdAt, updatedAt, publishedAt|null, studentCount`.

**Header blocks:**
1. Back link «← Усі курси» → `/admin`.
2. PageHeader: eyebrow «Робоча область курсу», h1 = course title, lede «Відредагуйте деталі та підготуйте курс до публікації.», actions = status pill + «Перегляд» link → `/courses/{slug}` (published only).
3. Tabs «Розділи курсу»: «Огляд» | «Уроки» | «Доступ».
4. Shared message region (status/alert) for save/price/status results.
5. Sticky Save bar (tabs Огляд/Уроки): live text «Незбережені зміни» when dirty; button «Зберегти зміни» / «Зберігаємо…». Success «Зміни збережено.» No Discard (reload abandons edits — documented D7 limitation).

#### 3a. Tab «Огляд»
- **Card «Відомості про курс»:** title «Назва» (req ≤200), slug «Slug» (req ≤120, pattern; **disabled after first publish** with hint «Slug залишається незмінним після першої публікації.»), summary «Короткий опис» (req ≤500), description «Опис» (req ≤20000), owner «Власник» (admin Select; instructor read-only).
- **Card «Статус курсу»:** hint «Опублікуйте, щоб відкрити курс студентам; архівуйте, щоб сховати.»; optional notice (draft with lessons lacking transcripts) «Відсутні транскрипти з’являться автоматично, щойно система розпізнає мовлення з відео уроків.»; one transition button: draft→«Опублікувати», published→«Архівувати», archived→«Відновити» (→published). Disabled while dirty/saving/pending; when dirty shows «Збережіть зміни, перш ніж змінювати статус.» Success «Статус курсу оновлено.»
- **Card «Коротко»:** «Уроки» count, «Студенти» studentCount, «Оновлено» YYYY-MM-DD.
- **Danger card (draft only):** h2 «Видалити чернетку», «Видалення курсу незворотне, і видалити можна лише чернетку.», danger button → dialog (title «Видалити чернетку», confirm «Підтвердити видалення курсу», close «Скасувати») → on success navigate `/admin`.
- **Price card (admin only, `CoursePriceField.tsx`)** — separate immediate save, shown under Overview:
  - h2 «Ціна курсу», «Зберігається одразу», current «Курс безкоштовний.» / «Поточна ціна: {{amount}}.»
  - If free: note «Студенти, які вже мають прогрес у цьому курсі, збережуть доступ без оплати.»
  - If course form dirty: «Спершу збережіть зміни курсу — ціна зберігається окремо.» and controls disabled.
  - TextField «Ціна, грн» (decimal; hint «Ціле число або з копійками, наприклад 1890 чи 1890,50.»; accepts `1890`, `1890.50`, `1 890,5`; ≤13 integer digits, ≤2 decimals, >0; error «Вкажіть додатну суму в гривнях, не більше двох знаків після коми.»).
  - «Зберегти ціну» (disabled if unchanged) / «Зберігаємо…»; «Зробити безкоштовним» (only if priced).
  - Success: «Ціну збережено.» / «Курс тепер безкоштовний.»

#### 3b. Tab «Уроки»
1. **Materials library (admin only, `DocumentLibrary.tsx`)** — h2 «Матеріали курсу», «Зберігається одразу». Data `TranscriptDocument {id, label, url}`.
   - Empty «Матеріалів ще немає.»; list of external links (new tab) each with «Видалити матеріал «{{label}}»» (immediate, no confirm).
   - Toggle «Додати матеріал» (aria-expanded) → form: «Назва матеріалу» (required), «Посилання» (required) → «Зберегти матеріал».
   - Errors: invalid_request «Посилання має починатися з http:// або https:// і не вести в медіа.»; limit «Забагато матеріалів: щонайбільше 200 на курс.»; referenced «Матеріал використано в транскрипті. Спершу відв’яжіть його від реплік.»; exists «Такий матеріал уже є.»; course_forbidden «Немає прав на редагування цього курсу.»; unavailable «Сервіс недоступний. Спробуйте ще раз.»
2. **Program «Модулі та уроки»** + count («{{count}} модуль/модулі/модулів»).
   - Per module (fieldset «Модуль {{n}}»): «Назва модуля {{n}}» (req ≤200); lessons list; row actions: move up/down icon buttons («Перемістити модуль {{n}} вище/нижче»; impossible direction not rendered; focus follows the row), «Видалити модуль {{n}}» (if module has saved lessons → confirm dialog «Рядок буде видалено після збереження курсу. Продовжити?» + «Підтвердити видалення модуля»; else immediate).
   - «Додати модуль» (max 40 modules).
   - Per lesson (fieldset, h3 «Урок {{n}}»):
     - «Назва уроку {{l}} у модулі {{m}}» (req ≤200); checkbox «Відкритий до покупки — урок {{l}}, модуль {{m}}» (`isPreview`: free preview of a paid course).
     - Summary line (badges): «Відео: {{status}}», «Транскрипт: Є/Немає»; link «Редагувати вміст уроку» → `/admin/courses/{id}/lessons/{lessonId}` (**saved lessons only**); toggle «Розгорнути»/«Згорнути» (single-lesson course starts expanded; new lesson starts expanded).
     - Expanded body: Video card (§3c) → «Мови уроку» section («Зберігається одразу», saved lessons only) with LessonLanguageTabs (§3e) → row actions: move up/down («Перемістити урок {{l}} у модулі {{m}} вище/нижче»), «Видалити урок {{l}} у модулі {{m}}» (confirm if saved: «Підтвердити видалення уроку»).
   - «Додати урок до модуля {{n}}» (disabled at 120 lessons across course).
   - All structure edits are form-local until «Зберегти зміни».

#### 3c. Video card per lesson (`modules/media/ui/LessonVideoField.tsx`, read fully)
- Header «Відео уроку» + «Зберігається одразу». Data `LessonVideo {lessonId, videoId, state, generation, originalName, receivedBytes, declaredBytes, updatedAt, failureReason?}`; polled while queued/processing.
- Unsaved lesson: only «Збережіть курс, перш ніж додавати відео до цього уроку.»
- States (pill `video.state.*`): created «Завантаження створено», uploading «Завантаження», queued «У черзі», processing «Обробка», awaiting_audio «Очікує аудіодоріжку», ready «Готово», failed «Помилка». Loading «Завантажуємо стан відео…»; none «Немає відео».
- Shows original file name; upload ProgressBar «Завантаження відео» (bytes %); indeterminate «Обробка відео» while queued/processing.
- awaiting_audio hint «Відео оброблено, але в ньому немає звуку. Додайте аудіодоріжку нижче, щоб урок можна було переглядати.»
- failed reason: «Формат вихідного файла не підтримується.» / «Не вдалося перевірити відео.» / «Не вдалося обробити відео» / «Не вдалося опублікувати оброблене відео.» / «Сховище відео було недоступне під час обробки.»
- Actions:
  - File picker «Завантажити відео» (none/failed) or «Замінити відео» (ready/awaiting_audio); MP4/MOV/MKV, ≤2 GiB; tus resumable upload.
  - Interrupted (created/uploading, no live progress): «Завантаження перервано. Оберіть той самий файл, щоб продовжити, або скасуйте й почніть знову.» + picker «Обрати файл для продовження» + danger «Скасувати завантаження».
  - «Повторити обробку відео» when failed with full bytes, or queued >10 min, or processing >40 min.
- Errors (`video.error.*`): «Оберіть відео MP4, MOV або MKV.», «Розмір відео перевищує 2 ГіБ.», «Завантаження або обробка відео вже триває.», «Не вдалося підтвердити файл для продовження…», «Ви не можете змінювати відео цього уроку.», timeout/unavailable etc.
- When ready/awaiting_audio → embeds Audio tracks (§3d).

#### 3d. Audio tracks (`modules/media/ui/LessonAudioTracksField.tsx`, skimmed by grep)
- h4 «Аудіодоріжки»; awaiting hint «Перша готова аудіодоріжка зробить відео доступним для перегляду.»; loading «Завантажуємо аудіодоріжки…».
- Data `AudioTrack {trackId, videoId, kind (embedded|uploaded), language, label, isDefault, multilingual, state, updatedAt}`; `multilingualDefault`.
- Track row: name, state pill (same state labels as video), badge «За замовчуванням»; Switch «Кілька мов» (+ hint «Розпізнавання визначає мову кожного уривка.»); processing bar «Обробка доріжки {{name}}»; interrupted → «Обрати файл для продовження» + «Скасувати завантаження»; «Зробити основною»; «Змінити» → dialog «Мова й назва доріжки» (Select language + «Назва доріжки» → «Зберегти», close «Закрити»); «Видалити» → dialog «Видалити аудіодоріжку?» / «Доріжку {{name}} буде видалено з уроку. Цю дію не можна скасувати.» / «Видалити доріжку». Last ready track: no delete, hint «Остання готова доріжка: щоб її видалити, спершу додайте іншу.»
- Add form (fieldset «Нова аудіодоріжка»): Select «Мова доріжки» (uk «Українська», en «Англійська», pl «Польська», de «Німецька», fr «Французька», es «Іспанська», und «Не визначено»; taken languages excluded; none left → «Усі мови з переліку вже мають доріжку.»), Switch «Кілька мов», TextField «Назва доріжки» (1–64 chars, no quotes/control chars: «Назва — від 1 до 64 символів, без лапок і керівних символів.»), picker «Завантажити аудіо» disabled until valid («Оберіть мову й введіть назву, щоб вибрати файл.»). M4A/MP3/AAC ≤500 MiB. Progress «Завантаження аудіо».
- Errors: duplicate «Для цієї мови вже є доріжка. Оберіть іншу мову.», too large «Розмір аудіо перевищує 500 МіБ.», unsupported «Оберіть аудіо M4A, MP3 або AAC.», etc.

#### 3e. Lesson languages: tabs + ASR draft + transcript (admin only; `LessonLanguageTabs.tsx`, `LessonDraftField.tsx`, `LessonTranscriptField.tsx`, `TranscriptEditor.tsx` — skimmed)
- **Tabs «Мови транскрипту»:** one tab per READY audio track (default first; label = language name + « · За замовчуванням» / « · Кілька мов»), plus tabs for transcripts whose language has no track. Unknown language → «Невідома мова». Load failure → alert «Не вдалося завантажити мови транскрипту — оновіть сторінку.» Without a ready video+audio → single untabbed editor.
- **Per tab — ASR panel «Розпізнавання мовлення»:** state output: pending «У черзі на розпізнавання», running «Розпізнавання мовлення…» (+ indeterminate bar «Розпізнавання мовлення»), ready «Чернетка готова», failed «Розпізнавання не вдалося» / «Розпізнавання не вдалося: {{reason}}.», no_speech «У відео не виявлено мовлення». Track mismatch: «Чернетка розпізнана для іншої мови чи режиму доріжки — натисніть Regenerate». Buttons: «Завантажити чернетку в редактор» (ready + matching), «Згенерувати транскрипт» / «Перегенерувати транскрипт» (hidden while running). Errors `asr.error.*` (e.g. «Розпізнавання вже виконується для цього уроку.», «Збережіть курс і завантажте відео перед генерацією.»).
- **Transcript editor «Транскрипт уроку»:**
  - Lines (ordered list): «Початок репліки {{n}}, мс» / «Кінець репліки {{n}}, мс» (raw integer ms text; read-only `m:ss.s` readout as field description), textarea «Текст репліки {{n}}» (≤1000 chars server-side), fieldset «Матеріали репліки {{n}}» = checkboxes of course materials (≤3 per line), remove icon «Видалити репліку {{n}}».
  - «Додати репліку» (new line starts at previous end, +1000 ms), «Зберегти транскрипт» → «Транскрипт збережено.»; empty «Реплік ще немає.»
  - Draft offer card: «Чернетка розпізнавання готова» / «Розпізнавання завершилось. Завантажити текст у редактор?» / «Завантажити чернетку» / «Не завантажувати».
  - Local recovery card (IndexedDB): «Незбережені зміни» or «Незбережені зміни поверх застарілого тексту» (stale variant warns overwrite), also detached/legacy variants («Незбережені рядки з іншої вкладки (мова: {{language}})»…); «Відновити зміни» / «Не відновлювати». Editor read-only until resolved: «Спершу відновіть або відкиньте незбережені зміни».
  - Language-change notice «Мова доріжки тепер {{language}}; рядки буде збережено як {{language}}.»
  - Dialog (undetermined-language track on save): «Підтвердьте мову транскрипту», hint «Щоб прив'язати наявний транскрипт, перейменуйте доріжку в розділі «Аудіодоріжки»», Select «Мова доріжки» (required: «Оберіть мову перед збереженням.»), «Перейменувати доріжку й зберегти», «Скасувати»; no languages → «Немає доступних мов…».
  - Dialog (replace): «Транскрипт мовою {{language}} (оновлено {{time}}) уже є — замінити його цими рядками?» «Замінити» / «Скасувати».
  - Save errors: «Перевірте часи й текст реплік.», conflict «Транскрипт змінили, поки ви редагували. Перезавантажте сторінку.», «Транскрипт для цієї мови вже існує.», «Забагато реплік: щонайбільше 5000.», «Задовгий текст репліки: щонайбільше 1000 символів.», «Забагато матеріалів: щонайбільше 3 на репліку.», track_changed «Доріжку змінено або видалено…», «Мову не змінено; ваші рядки залишилися тут.», «Заміну скасовано. Ваші рядки залишилися тут.»

#### 3f. Tab «Доступ» (admin only; `CourseGrantPanel.tsx`)
- Instructor: tab exists but panel is empty (no content) — design gap.
- h2 «Видати доступ до курсу», «Зберігається одразу», hint «Без оплати: доступ відкривається одразу, а видача записується в журнал разом із вашим обліковим записом і причиною.»
- ComboBox «Користувач» (server search over active users, debounce 250 ms, 20 results, label `displayName — email`; hint «Почніть вводити ім’я або email.»; loading «Шукаємо…»; required «Оберіть користувача зі списку.»).
- TextArea «Причина» (required, ≤500: hint «Обов’язково, до 500 символів — вона лишиться в журналі.», error «Вкажіть причину видачі.»).
- Submit «Видати доступ» / «Зберігаємо…». Success output «Доступ видано: {{user}}.» Errors: «У цього користувача вже є доступ до курсу.», «Видавати доступ може лише адміністратор.», «Не можна видати доступ самому собі.», «Адміністратори не є слухачами, їм не можна видати курс.», «Сервер не прийняв видачу — перевірте користувача й причину.», fallback «Сервіс тимчасово недоступний. Спробуйте пізніше.»

#### 3g. Course save/transition error copy (`administration.error.*`)
auth «Сеанс завершився. Увійдіть ще раз.»; origin «Запит відхилено з міркувань безпеки. Оновіть сторінку.»; forbidden «Ви не можете змінювати цей курс.»; slugTaken «Цей slug уже використовує інший курс.»; slugImmutable «Slug не можна змінити після публікації.»; invalidOwner «Оберіть доступного власника курсу.»; invalidStatusTransition «Ця зміна статусу недоступна.»; courseNotDeletable «Видалити можна лише чернетку.»; lessonLimit «Курс вміщає щонайбільше 120 уроків у всіх модулях разом.»; courseNotFound «Цього курсу більше немає.»; invalidRequest «Перевірте введені відомості про курс.»; timeout/cancelled/unavailable. **Conflict (stale, `course_modified`)**: «Курс змінився після завантаження. Це могло бути ваше власне збереження. Показано збережену версію — порівняйте її перед повторним збереженням.» (form resets to server version when `updatedAt` changes).

---

### 4. `/admin/courses/$courseId/lessons/$lessonId` — lesson document builder (`routes/admin.courses.$courseId_.lessons.$lessonId.tsx`, `modules/document/ui/LessonDocumentEditor.tsx` read fully, `LessonDocumentRichText.tsx` skimmed)

- **Who:** admin/instructor-owner; identical component reused at `/teach/courses/$id/lessons/$lessonId`. Page title «Редактор уроку». Not nested under course editor (no shared chrome/back link — **no back link to the course editor exists on this page**).
- **Task:** compose the lesson's structured document (sections), preview it, save draft, publish.
- **Data:** document `{schemaVersion:1, locale:'uk'|'en', sections[]}` + `updatedAt` token (optimistic concurrency). Section types: `video {id}` | `text {id, content: rich blocks}` | `task {id, content}` | `image {id, imageId, contentType, alt}` | `row {id, columns[text|image] 1–3}`. Meta from course tree: lessonTitle, courseTitle, module title.

**Blocks:**
1. Header: eyebrow «Документ уроку», h1 «Редактор уроку», intro «Створіть урок, який хочеться читати.»; actions «Зберегти чернетку» (secondary) and «Опублікувати ›» (primary; saves then publishes). Both show pending spinner while either runs.
2. Meta bar: SegmentedControl «Режим перегляду»: «Редактор» | «Перегляд»; save status dot «Збережено» / «Є незбережені зміни» + « · {{sectionCount}}».
3. Title block (if lesson found in tree): eyebrow «Назва», h2 lesson title, caption «{{course}} · {{module}}».
4. Toasts: «Чернетку збережено» / «Урок опубліковано». Error → ErrorState with message. Live region announces moves.
5. Editor mode:
   - Empty: «У цьому уроці ще немає секцій» / «Оберіть тип у палітрі «Додати секцію» нижче, щоб почати наповнювати урок.»
   - Ordered sections; bar: drag-handle glyph (decorative only, no DnD), type icon + name («Відео/Текст/Зображення/Ряд/Завдання»), index `01`; actions «Пересунути вгору», «Пересунути вниз» (at edge: no-op + announce «Секція вже перша/остання»; after move «Секцію переміщено: позиція {{pos}} з {{total}}»), «Видалити секцію» (immediate, no confirm).
   - Bodies: video = placeholder «Тут грає відео уроку (додається окремо).»; text/task = rich text with toolbar «Форматування тексту»: «Жирний», «Курсив», «Заголовок», «Підзаголовок», «Маркований список», «Нумерований список», «Посилання» (dialog «Додати посилання», field «Адреса посилання», must be http(s): «Адреса має починатися з http:// або https://», «Скасувати»/«Додати посилання»), «Видалити посилання» when caret in link; image = preview + FileUpload «Завантажити зображення» (drop «Перетягніть зображення сюди або оберіть файл»; JPEG/PNG/WebP, ≤5 MB) + «Завантажуємо…» + TextField «Опис зображення» (alt); row = 1–3 columns each Text or Image, column remove «Видалити колонку» (when >1), add-column fieldset «Додати колонку» with «Текст» / «Зображення» (while <3).
   - Palette fieldset «Додати секцію»: tiles with description — Відео «Відео уроку» (hidden once a video section exists: max 1), Текст «Пояснення та списки», Зображення «Ілюстрація з описом», Ряд «Контент у колонках», Завдання «Практика для учнів».
6. Preview mode: renders `LessonDocumentView` (learner reader); nothing renderable → «Поки нема що показати. Додайте текст, зображення або завдання.»

**States:** route chunk/draft loading → `LessonDocumentEditorLoading` (h1 + Skeleton «Завантажуємо документ…»); load error → ErrorState «Не вдалося завантажити документ уроку.» + «Спробувати ще раз». Invalid ids → 404. Errors (`document.errors.*`): «Документ уроку некоректний. Перевірте секції.», «Немає прав редагувати цей урок.», «Немає доступу до цього курсу.», «Урок не знайдено.», conflict «Документ змінили в іншому місці. Перезавантажте сторінку.», image «Зображення завелике (максимум 5 МБ).», «Зображення має надто велику роздільність.», «Непідтримуваний формат. Дозволені JPEG, PNG, WebP.», «Файл не є коректним зображенням.», session/unavailable. No unsaved-changes guard on leaving.

---

### 5. Cross-screen links
- Shell nav → all admin sections; «← На клієнт» → `/`.
- List → editor (`/admin/courses/{id}`), → public course (`/courses/{slug}`, published), create → new editor.
- Editor → list («← Усі курси», after delete), → public page («Перегляд»), → lesson builder («Редагувати вміст уроку», saved lessons).
- Lesson builder → (no in-page way back; browser back / shell nav).
- 404 → `/admin`.

### 6. Code-vs-doc notes / gaps for the designer
- design-pass plan D0–D3 say «адмін»; code admits instructors to /admin with own-courses scope and a reduced editor (§0).
- Unused uk keys (no component uses them): `administration.dangerZone` «Небезпечна зона», `details` «Картка курсу», `structure` «Впорядкована програма», `lifecycle` «Життєвий цикл», `grant.eyebrow`, `price.eyebrow`. The danger card heading actually reads «Видалити чернетку».
- «Доступ» tab renders empty for instructors.
- No Discard on course form; no confirm on removing a document section or a material; drag handle is decorative.
- Archived status count is returned but not shown in the summary strip.
- Skimmed (grep, not line-by-line): `LessonAudioTracksField.tsx`, `LessonLanguageTabs.tsx` (lines 140–470), `TranscriptEditor.tsx`, `LessonTranscriptField.tsx`, `LessonDocumentRichText.tsx`. Read fully: shell, nav, list, CourseEditorView, price, grant, library, video field, document editor, all three routes.

---

## Part 4 — B2 — Admin people/queues/analytics + Instructor (/teach) screens — functional inventory

Source: code at branch `dp4-r0-tokens-shell` (read-only, 2026-12-03). Paths relative to `frontend/src/`. uk copy quoted from `app/providers/locales/uk.ts`. Code wins over docs; disagreements in §Z.

### 0. Shared shell + access (applies to all screens below)

- Shell: `routes/__root.tsx:248-322` renders `AdminShell` (sidebar nav + top bar + sign-out + "← На клієнт" link to `/`) for any `/admin*` or `/teach*` path. Title: `/teach*` → «Кабінет викладача» (`common.teachArea`); `/admin*` → `administration.title`. Dark-only surface (`data-surface="admin"`, design-pass plan §20).
- Guards: `routes/admin.tsx` and `routes/teach.tsx` both: `requireIdentity` (signed-out → login redirect) then `canAccessAdministration` = role `instructor` OR `admin`, else `notFound()`. Pending/error: `ProtectedRoutePending` / `ProtectedRouteFailure`. `useRedirectWhenSessionEnds` on both.
- Admin-only FE guard (`canAdministerAccounts` = role admin → else `notFound`) exists ONLY on `/admin/users` and `/admin/analytics`. `/admin/learners`, `/admin/participant-reports`, `/admin/refunds` have no FE admin guard — an instructor can open them; backend (`administrator(...)` middleware, e.g. `backend/internal/orders/adapters/http/handler.go:55-59`) refuses → screen's error state.
- Nav on `/admin*` (`__root.tsx:262-306`):
  - (primary) «Курси» `/admin` (exact); «Аналітика» `/admin/analytics` [admin only]
  - group «Люди»: «Учні» `/admin/learners`; «Користувачі» `/admin/users` [admin only]
  - group «Модерація»: «Скарги учасників» `/admin/participant-reports`; «Повернення» `/admin/refunds` (shown to instructors too)
- Nav on `/teach*` (`__root.tsx:250-260`): «Модерація» `/teach` (exact); group «Люди»: «Учні» `/teach/learners`.
- Page titles (`pageTitle.*`): users «Користувачі», analytics «Аналітика», learners «Учні», participantReports «Скарги на учасників», refunds «Повернення коштів», teach «Робоче місце інструктора», courseEditor «Редактор курсу», lessonEditor «Редактор уроку».
- Common copy: `common.loading` «Завантаження», `common.retry` «Спробувати ще раз», `common.close` «Закрити», `ratings.formerAuthor` «Колишній учасник» (shown for deleted/empty names everywhere).

---

### A. `/admin/users` — Users roster

- Files: `routes/admin.users.index.tsx`, `modules/admin/ui/UserListView.tsx`, `modules/admin/ui/ResetPasswordDialog.tsx`, `app/router/admin-search.ts`, `modules/admin/domain/administration.ts`.
- Who: admin only (FE `notFound` for instructor).
- Main task: find an account, see role/status, block/restore, soft-delete, set a new password.

#### Content (order)
1. PageHeader: eyebrow «Керування обліковими записами», h1 «Користувачі», lede «Люди, ролі та безпека доступу до платформи.»
2. Filter bar:
   - Search form (`<search>`): TextField «Пошук користувачів», placeholder «Пошта або ім’я», submit «Знайти». Submits on button/Enter only (no live search). URL `q`: ≤100 chars, no NUL, trimmed; invalid → ignored.
   - Status SegmentedControl (label «Фільтр за статусом користувача»): «Усі» / «Активний» / «Заблокований» / «Видалений». URL `status`.
   - Role Select «Фільтр за роллю»: «Усі ролі» / «Студент» / «Викладач» / «Адміністратор». URL `role`.
   - Count: «Користувачів: {{count}}» (= pagination.total).
3. Result message line (role=status or alert; focusable, gets focus if the trigger vanished e.g. after delete).
4. DataTable (caption «Користувачі»), columns:
   - «Користувач» — avatar initials + `displayName` (fallback «Колишній учасник») + `email` secondary. Sortable (sort=`name`, asc; default).
   - «Роль» — role tag (`student|instructor|admin`), not sortable.
   - «Статус» — pill: active=success «Активний», blocked=danger «Заблокований», deleted=neutral «Видалений».
   - «Оновлено» — `updatedAt` short date+time; sortable (sort=`recent`, desc).
   - «Дії» column (see actions). Mobile: sort select «Сортування».
   - Data model `AdminUser {id, email, displayName, role, status, updatedAt}`; page `{items, pagination{limit,offset,total}}`.
5. Footer Pagination: «Сторінки користувачів», «Назад»/«Далі», «Сторінка {{page}} з {{total}}», empty «Немає сторінок». Page size 20. URL `page`.

#### Actions (per row; icon buttons with tooltips)
| Control | Shown when | Effect | Feedback |
|---|---|---|---|
| Block «Заблокувати» (aria «Заблокувати {{name}}») | status=active | setStatus blocked | «Обліковий запис оновлено.» |
| Restore «Відновити» | status=blocked | setStatus active | same |
| Delete «Видалити» (danger) | not deleted | soft-delete immediately — **no confirm dialog** | «Обліковий запис видалено.» |
| Reset password «Скинути пароль» | not deleted | opens dialog | see below |
| — | status=deleted | text «Немає доступних дій» | — |
- In-flight: one action at a time platform-wide on the page; all rows' block/delete buttons get `aria-disabled` while one runs (not native disabled).
- Errors (alert in message line) `administrationErrorMessage`: «Сеанс завершився. Увійдіть ще раз.» (also clears session), «Запит відхилено з міркувань безпеки. Оновіть сторінку.», «Ви не можете керувати обліковими записами.», «Власний обліковий запис не можна заблокувати або видалити.», «Обліковий запис адміністратора не можна видалити.», «Не можна заблокувати останнього активного адміністратора.», «Цього користувача більше немає.», «Перевірте введені дані.», «Запит скасовано.», «Перевищено час очікування. Спробуйте ще раз.», «Сервіс тимчасово недоступний. Спробуйте пізніше.»

#### Reset password dialog (`ResetPasswordDialog`)
- Title «Новий пароль для {{name}}», close «Закрити».
- Field: password «Новий пароль», required, hint «Від 1 до 1024 байтів.» (validation = UTF-8 byte length 1..1024; error text = same hint).
- Submit «Зберегти новий пароль» → while submitting «Зберігаємо…» (button disabled, form aria-busy).
- Success: «Пароль оновлено.»; if target is the actor self: «Пароль оновлено. Ви вийдете із системи.» + session cleared (redirect to login).
- Errors: same error map, shown inside dialog.

#### States
- Loading: `UserListPending` → Skeleton «Завантажуємо користувачів» (5 lines).
- Error: `UserListFailure` → ErrorState «Не вдалося завантажити користувачів» / «Оновіть сторінку, щоб спробувати ще раз.»; degraded (dependency_unavailable): «Каталог користувачів тимчасово недоступний» / «Сервіс облікових записів недоступний. Спробуйте ще раз пізніше.»; button «Спробувати ще раз».
- Empty (no filters): «Користувачів не знайдено» / «Тут зʼявляться облікові записи платформи.»
- Empty (filtered): «Нічого не знайдено» / «Змініть пошук або скиньте фільтри.» + button «Скинути фільтри» (clears status, role, q; keeps sort).
- Forbidden: instructor → 404 not-found page.
- Cross-links: none out (no user detail page exists).

---

### B. `/admin/learners` — Learner overview (all courses)

- Files: `routes/admin.learners.tsx` → `modules/teach/ui/LearnerOverview.tsx` (scope `'admin'` → `GET /api/v1/admin/learners`), `app/router/learner-search.ts`, `modules/teach/domain/teach.ts`.
- Who: admin (backend `administrator`); instructor can reach URL, gets error state.
- Main task: see every learner across all courses, per-course membership state and progress, last activity.
- Identical UI to `/teach/learners` (section J) — only data scope differs.

#### Content
1. PageHeader: eyebrow «Досвід навчання», h1 «Учні», lede «Допомагайте учням рухатися від першого уроку до результату.»
2. Filter bar (`<search>`):
   - Search input «Пошук за ім’ям», placeholder «Ім’я учня», submit «Шукати» (secondary). URL `q`: trimmed 1..80 chars, no NUL.
   - Select «Стан участі»: «Усі» / «Активний» / «Заблокований». URL `state` (`active|blocked`).
   - Button «Скинути фільтр за курсом» — only when URL `courseId` (UUID v1-5) is set; no UI to set courseId (URL-only).
3. Card grid (list label «Учні"), one card per `LearnerRow {userId, displayName, lastActivityAt|null, courses[]}`:
   - Avatar initials + h2 name (fallback «Колишній учасник"). **No email** (by design, Lo07).
   - «Курси» list: per `LearnerCourse {courseId, slug, title, state, progressPercent, enrolledAt}` → link course title → `/teach/courses/$courseId`; state pill (active=success «Активний», blocked=danger «Заблокований»); ProgressBar «Прогрес» 0–100.
   - Meta «Остання активність:» + datetime, or «активності ще не було».
4. Load more «Показати ще» (keyset; focus moves to first new card).

#### States
- Loading: `<output>` «Завантаження». Error: alert with mapped text + «Спробувати ще раз»: «Ви не можете переглядати учнів цього курсу.», «Немає прав на перегляд учнів.», «Курс не знайдено.», «Не вдалося завантажити учнів. Спробуйте ще раз.», «Увійдіть, щоб продовжити.», «Сервіс тимчасово недоступний. Спробуйте ще раз.».
- Empty: plain text «Учнів поки немає» (no filtered variant, no clear-filters button).
- Load-more pending: button isPending.
- No row actions (no block/report/revoke here).

---

### C. `/admin/participant-reports` — Participant report queue

- Files: `routes/admin.participant-reports.tsx`, `modules/admin/ui/ParticipantReportQueue.tsx`, `modules/enrollment/domain/enrollment.ts`.
- Who: admin (backend). Instructor reaches URL → error «Ви не можете керувати скаргами учасників.»
- Main task: triage reports filed by learners against lecturers and by lecturers against students; resolve; revoke a reported student's access (revoke is admin-only by owner decision 2026-10-13).

#### Content
1. PageHeader: eyebrow «Безпека та довіра», h1 «Черга скарг учасників», lede «Розглядайте кожне звернення уважно. Безпечне навчання починається тут.»
2. SegmentedControl «Фільтр за станом»: «Усі» / «Відкриті» (default, not in URL) / «Вирішені». URL `state=resolved|all`.
3. Card list; `ParticipantReportQueueItem {id, courseId, reporterId, targetId, kind, reason, state, createdAt, reporterName|null, targetName|null, courseTitle}`:
   - Eyebrow: report `id` · createdAt datetime.
   - h2 kind: `on_lecturer` «Скарга на викладача» / `on_student` «Скарга на учня».
   - State pill: open=warning «Відкрита», resolved=success «Вирішена».
   - Details: «Автор скарги» reporterName; «Курс» courseTitle; «Учасник» targetName (null → «Колишній учасник»).
   - «Причина» + free-text reason (1..500 chars at filing).
4. «Показати ще» load-more (keyset; focus to first new card).

#### Actions (open reports only; resolved cards have none)
| Control | Shown when | Effect |
|---|---|---|
| «Вирішити» (primary) | state=open | resolve report; card leaves Open view |
| «Відкликати доступ» → Dialog | state=open AND kind=on_student | Dialog title «Відкликати доступ», text «Це забере доступ учасника. Відновити його зможе лише адміністратор.», danger «Відкликати доступ» → revoke `(courseId, targetId)` grant, closes dialog on success; close «Закрити» |
- Pending: per-card buttons isPending.
- Action errors (alert above list): `enrollment.errors.*` — e.g. «Стан участі змінився. Перевірте його та спробуйте ще раз.», «Ви не можете керувати скаргами учасників.», «Не вдалося виконати дію. Спробуйте ще раз.».

#### States
- Loading `<output>` «Завантаження»; error alert + «Спробувати ще раз» (codes: authentication_required «Увійдіть, щоб продовжити.», report_forbidden, comment_cursor_invalid «Не вдалося завантажити наступні скарги. Спробуйте ще раз.», dependency/internal «Сервіс тимчасово недоступний. Спробуйте ще раз.», generic).
- Empty (open): icon + «Скарг немає» / «Нові скарги учасників з’являться тут для розгляду.»
- Empty (resolved/all): «Нічого не знайдено» / «У цьому стані скарг немає.» + «Показати відкриті».
- Cross-links: none (course title / names are plain text, not links). Source of reports: learner «Поскаржитися на викладача» (course/learn pages, not in B2) and instructor roster «Поскаржитися» (section H).

---

### D. `/admin/refunds` — Refund queue

- Files: `routes/admin.refunds.tsx`, `modules/admin/ui/RefundQueue.tsx`, `modules/enrollment/domain/enrollment.ts`; docs `docs/refund/report.md`.
- Who: admin (backend `administrator`).
- Main task: handle payment discrepancies flagged by WayForPay callbacks (money arrived without access, or access already existed) — record a decision (refunded / declined) and optionally revoke access. The platform does NOT initiate the refund (it's done in the WayForPay cabinet; refund report §6).

#### Content
1. PageHeader: eyebrow «Платежі», h1 «Повернення коштів», lede «Прозорий процес повернення — частина довіри до вашої школи.»; header pill «{{count}} на розгляді» (info) only in Pending view with ≥1 item (= number of listed items).
2. SegmentedControl «Фільтр за станом»: «Усі» / «На розгляді» (default) / «Повернені» / «Відхилені». URL `state=refunded|declined|all`.
3. Card list (flat, **no pagination**); `RefundQueueItem {orderId, courseId, userId, orderAmountMinor, chargedAmountMinor|null, receivedAt|null, reason, membershipState|null, outcome|null}`:
   - Eyebrow: `orderId` · receivedAt datetime (omitted if null).
   - h2 reason: `settlement_rejected` «Гроші прийшли без доступу», `grant_conflict` «Доступ уже був», `unknown` «Потребує перегляду».
   - Pill: outcome null → warning «На розгляді»; refunded=success «Повернено»; declined=neutral «Відхилено».
   - Details: «Курс» raw courseId (UUID, not title); «Учень» raw userId (UUID); «Доступ» membership: «Активний» / «Заблокований» / «Доступ відкликано» / null «Немає»; «Сума замовлення» UAH currency (minor/100); «Списано» UAH or «Невідомо».

#### Actions (outcome=null only; settled cards have none). The three are independent (revoke doesn't settle; settling keeps grant).
| Control | Shown when | Effect |
|---|---|---|
| «Повернути кошти» (primary) | pending | mark refunded (no confirm) |
| «Відхилити» (secondary) | pending | mark declined (no confirm) |
| «Відкликати доступ» → Dialog | pending AND membershipState ∈ {active, blocked} | text «Це прибере доступ учня до курсу. Відновити може лише адміністратор.», danger «Відкликати доступ»; closes on success |
- Pending per acted card (isPending). Action errors alert: «Потрібні права адміністратора.», «Замовлення не знайдено.», «Стан участі вже змінився. Оновіть і спробуйте ще раз.», «Стан участі змінився…», generic.

#### States
- Loading `<output>` «Завантаження»; error alert + «Спробувати ще раз».
- Empty (pending): «Немає замовлень, що потребують уваги» / «Замовлення, що потребують розгляду повернення коштів, з’являться тут.»
- Empty (other filter): «За цим фільтром нічого немає» / «Змініть фільтр, щоб побачити інші повернення.» + «Показати на розгляді».
- Cross-links: none (raw ids, no links to order `/orders/$orderId` or course).

---

### E. `/admin/analytics` — Admin analytics dashboard

- Files: `routes/admin.analytics.tsx`, `modules/admin/ui/AnalyticsView.tsx`, `modules/admin/domain/stats.ts`, `presentation/ui/{StatTile,TrendChart,SegmentedBar}.tsx`.
- Who: admin only (FE `notFound`).
- Main task: one-page platform snapshot + a metric trend. Read-only, no actions besides metric switch.

#### Content (order)
1. PageHeader: eyebrow «Статистика платформи», h1 «Аналітика», lede «Повна картина того, як зростає ваша школа.»
2. KPI tiles (6, `StatTile {label, value, meta?}`):
   - «Усього акаунтів» = users.active+blocked
   - «Активні учні · 30 днів» = engagement.activeLearners30d
   - «Дохід» = orders.revenueMinorUAH (UAH, 0 decimals)
   - «Відкриті скарги» = reports.open, meta «Вирішено: {{value}}» (reports.resolved)
   - «Середній прогрес» = engagement.avgProgress (percent) or «—» if null
   - «Завершені курси» = engagement.completions
3. Trend section «Тренд» / sub «У часі»: SegmentedControl «Метрика тренду»: «Реєстрації» (default) / «Зарахування» / «Замовлення» / «Дохід». Daily buckets, server-default window (no from/to sent). `TrendChart` line mode; revenue → bar mode with unit «грн». Point = `{bucketStart (date label), value}`. Loading: Skeleton «Завантаження аналітики». Empty: «Немає даних у цьому вікні». Metric is local state (not in URL).
4. «Склад платформи» / «Частки за статусом і роллю»: 6 `SegmentedBar`s (title, total, parts with value + share %, empty «Ще немає даних»):
   - «Акаунти»: Активні / Заблоковані; facts «Видалені» n; ShareMeters «Підтверджена пошта» and «Увімкнена 2FA» with «{{value}} з {{total}} акаунтів · {{share}}».
   - «Ролі»: Студенти / Інструктори (hidden if singleInstructor) / Адміністратори; no total/bar-whole when singleInstructor.
   - «Курси»: Опубліковані / Чернетки / Архівовані.
   - «Доступи до курсів»: Активні / Заблоковані / Відкликані.
   - «Замовлення»: Оплачені / В очікуванні / Невдалі.
   - «Медіа»: Готові / В обробці / З помилкою; facts «Загальне відео (секунди)», «Середнє відео (секунди)» (or «—») + «виміряно на {{value}} відео» / «немає виміряних відео».
5. «Інструктори» / «Рейтинг» — Table «Рейтинг інструкторів», cols «Інструктор» | «Опубліковано» | «Активні учні» | «Дохід» (`InstructorStat {instructorId, displayName, publishedCourses, activeEnrollments, revenueMinorUAH}`); empty «Інструкторів ще немає». Whole section hidden when `platform.singleInstructor`.
6. «Поглиблена аналітика»: honest stub «Догляд, теги та популярність — ще не вимірюються: для них потрібні окремі дані.»

#### States
- Loading: `AnalyticsPending` Skeleton «Завантаження аналітики» (6 lines).
- Error: `AnalyticsFailure` «Не вдалося завантажити аналітику» / «Перезавантажте сторінку, щоб спробувати ще раз.»; degraded «Аналітика тимчасово недоступна» / «Залежність недоступна. Спробуйте пізніше.»; «Спробувати ще раз».
- Trend fetch error: no dedicated UI — falls through to the empty chart «Немає даних у цьому вікні» (gap).
- Cross-links: none.

---

### F. `/teach` — Instructor shell / index

- Files: `routes/teach.tsx` (guard + `<Outlet/>` only). **No `teach.index.tsx` exists** and none in `routeTree.gen.ts`.
- Who: instructor or admin.
- Behaviour: nav item «Модерація» → `/teach` renders the AdminShell with an empty main area (no course list, no moderation overview). Instructors reach their course workspace from the public course page owner box («Це ваш курс» + «Редагувати курс» → `/teach/courses/<id>`, `modules/catalog/ui/CourseView.tsx:230-238`) or from learner-card course links.
- Prototype note: a `/teach` index (my courses / moderation overview) is a missing screen, not an existing one.

---

### G. `/teach/courses/$courseId` — Instructor course workspace

- Files: `routes/teach.courses.$courseId.tsx`, `modules/teach/ui/{TeachLessonList,CourseRoster,ReviewModerationRow}.tsx`, `modules/enrollment/ui/ReportDialog.tsx`.
- Who: instructor-owner of the course (backend owner-scoped; non-owner → `course_forbidden`), admin (backend admits; review removal only for admin). Invalid `courseId` (non-UUID) → not-found.
- Main task: navigate lessons to edit, read all course comments, work the moderation queue (comments + reviews), manage roster (block/unblock, report a student to admin). No revoke here (admin-only).
- Loader prefetches 4 queries: course tree, course comments, moderation queue, roster. Route error: `TeachCourseFailure` — h1 «Не вдалося завантажити робоче місце» + raw error message.
- h1 (hardcoded): «Робоче місце інструктора».

#### G1. Program / lessons — h2 «Модулі та уроки» (`administration.program`)
- `TeachLessonList`: course title (plain p), then per non-empty module: h3 module title + lesson buttons-links → `/teach/courses/$courseId/lessons/$lessonId`.
- Loading Skeleton «Завантажуємо документ…» (reused key). Error: ErrorState «Не вдалося завантажити уроки.» + «Спробувати ще раз». Empty (all modules empty): «Уроків ще немає.»
- No create/reorder/publish course controls here (structure editing lives in `/admin/courses/$id`).

#### G2. Course comments — h2 «Коментарі курсу» (hardcoded, read-only feed)
- Each `TeachComment {id, lessonId, lessonTitle, parentId, author.displayName|null, body|null, positionMs|null, createdAt, editedAt, removed}`: lesson title; "author: body" (fallbacks hardcoded English «Former participant» / «Comment removed»); video timestamp if positionMs; created datetime.
- Loading «Завантажуємо коментарі…»; error: raw error code text + «Спробувати ще»; empty «Коментарів у курсі ще немає.»; «Показати ще» (isDisabled while fetching).
- No actions on this list.

#### G3. Moderation queue — h2 «Черга модерації» (hardcoded)
- Items `ModerationQueueItem {kind: comment|review, comment|null, review|null, openReports, authorBlocked}`.
- Comment row (`ModerationRow`, inline): "author: body"; «Скарг: N»; actions:
  - «Відхилити скарги» (secondary) → dismiss reports with fixed reason `moderation_reviewed` (no reason input).
  - «Прибрати коментар» (danger, disabled if already removed) → remove comment, irreversible, **no confirm**.
  - «Заблокувати автора» (danger) / «Розблокувати автора» (secondary) per `authorBlocked` → course-membership block/unblock of the author (author id never exposed).
- Review row (`ReviewModerationRow`): author + ★×stars (sr «{{count}} з 5»), body, «Скарг: {{count}}»; actions «Відхилити скаргу» (dismiss); «Зняти» (danger, remove review) — **admin only**; author block/unblock as above. Review fields: `{id, authorDisplayName, stars, body, completedLessons, totalLessons, createdAt, editedAt}` (completed/total, dates not rendered).
- Pending: dismiss/remove buttons isPending (queue-wide per type); author toggle isPending on acted row only.
- Errors: dismiss/remove → raw error message text (alert); author toggle → «Ви не можете блокувати учасників цього курсу.», «Автор не є учасником курсу — блокувати нема кого.», «Стан участі змінився. Перевірте його та спробуйте ще раз.», «Коментар не знайдено.», «Відгук не знайдено.», «Не вдалося змінити доступ автора. Спробуйте ще раз.»
- Loading «Завантажуємо чергу…»; error raw code + «Спробувати ще»; empty «Відкритих скарг немає.»; «Показати ще».
- Moderation audit log: backend writes `discussion_moderation_log` (instructor report I02), but **no UI shows it**.

#### G4. Roster — h2 «Учасники» (`CourseRoster`)
- Each `RosterEntry {userId, displayName, state active|blocked, enrolledAt, progressPercent}`: h3 name (fallback «Колишній учасник»), state text «Активний»/«Заблокований», «Записався:» datetime, ProgressBar labelled «{{percent}}% пройдено».
- Actions per row:
  - «Заблокувати» (danger, when active) / «Розблокувати» (secondary, when blocked) — no confirm; per-row isPending. Block = communication restriction (content access stays).
  - «Поскаржитися» → `ReportDialog`: title «Поскаржитися», TextArea «Причина скарги» required, trimmed 1..500 chars (maxLength 500), invalid → «Вкажіть причину скарги.»; submit «Надіслати скаргу» (isPending, field disabled); close «Скасувати». On success dialog closes and «Скаргу надіслано» output appears below list. Errors: «Скарга вже на розгляді.», «Не можна поскаржитися на себе.», «Ви не можете надіслати цю скаргу.», «Підтвердіть пошту, щоб надіслати скаргу.», «Курс не знайдено.», «Не вдалося надіслати скаргу. Спробуйте ще раз.». Report goes to `/admin/participant-reports` (kind on_student).
- Loading «Завантаження»; error alert `enrollment.errors.*` + «Спробувати ще раз»; empty «Поки немає учасників»; action error alert; «Показати ще».
- No revoke control (owner decision: revoke admin-only).

---

### H. `/teach/courses/$courseId/lessons/$lessonId` — Instructor lesson-document editor

- File: `routes/teach.courses.$courseId_.lessons.$lessonId.tsx` (non-nested; byte-for-byte copy of the admin route except context).
- Who: instructor-owner (owner-scoped endpoints `GET/PUT /teach/lessons/{id}/document`, `/publish`, `/teach/lessons/{id}/images`); admin also passes the `/teach` guard. Non-UUID ids → not-found.
- Same `LessonDocumentEditor` component as admin (covered elsewhere). Differences from admin only:
  - Data via `teach.detail` (owner-scoped course tree) for the title block (lessonTitle / courseTitle / moduleLabel); null meta → title block omitted.
  - Save/publish/image upload via `teach.documents` (owner-scoped `/teach/...` API) instead of `admin.documents`.
  - Shell = teach nav («Кабінет викладача»); no back-link to the course workspace inside the editor (same as admin).
  - Loading fallback `LessonDocumentEditorLoading`.

---

### J. `/teach/learners` — Instructor learner overview

- File: `routes/teach.learners.tsx` → `LearnerOverview` with scope `'teach'` (only actor's own courses; server decides).
- Who: instructor (admin passes guard too; sees only own-course learners via teach endpoint).
- Content, filters, states, copy: identical to section B. Course links → own course workspace (G).
- No block/report/revoke here — those live in the course roster (G4).

---

### Z. Code-vs-doc disagreements / gaps (code wins)

1. `docs/design-pass/plan.md:65` T3 `teach.learners` lists "таблиця, block, report" — code has a card grid with no block/report (those are in G4 roster). D6 `admin.learners` "таблиця" — also cards.
2. `docs/instructor/report.md` I04 describes `/teach` with "огляд+черга"; current route tree has no `/teach` index — nav «Модерація» lands on an empty outlet; moderation lives per course in G3.
3. Moderation audit log exists in backend only (instructor report I02); no UI.
4. Instructor can open `/admin/learners|participant-reports|refunds` (nav shows them under `/admin`), backend refuses → error state. Only users/analytics are FE-guarded.
5. Refund queue shows raw courseId/userId and has no pagination — matches `docs/refund/report.md` §6 (named debt).
6. Teach workspace has hardcoded Ukrainian strings (h1, section headings, comment-queue texts) and English fallbacks («Former participant», «Comment removed»); comment-queue/comments errors print raw error codes.
7. Destructive actions without confirm: user delete (A), comment remove (G3), review remove (G3), roster block (G4), refund/decline (D). Confirm dialogs exist only for revoke (C, D) and the report dialog (G4).
8. Analytics trend has no error state (renders as empty window).

### Skimmed / not verified
- `LessonDocumentEditor` internals (owned by another section). `AdminShell` internals (sign-out, mobile menu) skimmed. Backend authz for admin on `/teach/courses/{id}` inferred from handler comment (`admin_handler.go:147-152`), not traced into `authoring.Load`. Backend default trend window not checked. SegmentedBar/TrendChart rendering internals skimmed (props only). en.ts not read.

---

## §A. Sitemap (route → who can open it)

```
/                                   guest, all roles            Home
├── /courses                        guest, all                  Catalog (search, filters, sort, pages in URL)
│   └── /courses/$slug              guest, all                  Course page + action box (A1–A9)
├── /login                          guest (signed-in → returnTo) Sign in (+ TOTP step)
├── /register                       guest                       Register
├── /verify-email?token=            anyone with link            Email verification result (+ resend)
├── /password/forgot                guest                       Request reset link
├── /password/reset?token=          anyone with link            Set new password
├── /email/change/confirm?token=    anyone with link            Confirm email change
├── /settings/account               signed-in                   Password, email, 2FA
├── /orders/$orderId                signed-in buyer             Order status (loading/pending/paid/failed/not-found/error)
├── /learn                          signed-in                   My learning (active + blocked memberships)
│   └── /learn/$  = /learn/<slug>[/<lessonId>]
│       ├── /learn/<slug>           signed-in                   redirects to first/resume lesson
│       ├── preview-recovery page   signed-in                   when a preview lesson link no longer resolves
│       └── /learn/<slug>/<lessonId> member / preview / owner / admin   Lesson page
├── /admin                          instructor (own courses) + admin   Course list (AdminShell, dark-only)
│   ├── /admin/courses/$courseId    instructor-owner (reduced) + admin  Course editor: Огляд / Уроки / Доступ
│   │   └── /lessons/$lessonId      instructor-owner + admin   Lesson document builder
│   ├── /admin/analytics            admin only (FE guard)       Analytics dashboard
│   ├── /admin/users                admin only (FE guard)       Users roster
│   ├── /admin/learners             admin (instructor opens → backend error state)  Learner overview
│   ├── /admin/participant-reports  admin (instructor → error)  Participant report queue
│   ├── /admin/refunds              admin (instructor → error)  Refund queue
│   └── /admin/*                    —                           Admin 404
└── /teach                          instructor + admin          (no index route: empty main)
    ├── /teach/courses/$courseId    instructor-owner + admin    Workspace: lessons, comments, moderation queue, roster
    │   └── /lessons/$lessonId      instructor-owner + admin    Lesson document editor (same builder, owner-scoped API)
    └── /teach/learners             instructor + admin          Learner overview (own courses)
Global: 404 (client / admin variants), error page (StatusPage), protected-route pending/failure.
```
Students or guests opening `/admin*` or `/teach*` get the client 404 (guest → login redirect first).

## §B. Shared components and patterns (`presentation/ui/*`, styles in `app/styles/main.css`)

| Pattern | Component (file) | Used on |
|---|---|---|
| Page header (eyebrow, h1, description, actions) | `PageHeader` (`layout.tsx`) | admin/teach screens, catalog, learn |
| Summary strip of counts | `SummaryStrip` (`layout.tsx`) | admin lists, queues |
| Buttons (primary/secondary/quiet/danger), router-aware links | `Button`, `Link` (`controls.tsx`) | everywhere |
| Form fields with label, description, error | `TextField`, `TextArea`, `Select`, `ComboBox`, `Checkbox`, `Switch`, `RadioGroup`, `SegmentedControl` (`controls.tsx`) | auth, settings, editors, filters, review stars |
| File upload / drop zone | `FileUpload` (`controls.tsx`) | video, audio tracks, materials, document images |
| Tables with sort + pagination | `Table`, `DataTable`, `Pagination` (`data.tsx`) | admin course list, users |
| Progress / meters / deltas | `ProgressBar`, `LoadMeter`, `Delta` (`data.tsx`) | course progress, upload/transcode, analytics |
| KPI tile, trend chart, split bars | `StatTile`, `TrendChart`, `SegmentedBar`/`ShareMeter` | analytics |
| Cards | course card (catalog/home), membership card (`/learn`), learner card (`LearnerOverview`), report/refund queue cards, comment card, review card | see parts |
| Empty / error+retry / skeleton | `EmptyState`, `ErrorState` (retry link or button), `Skeleton` (`states.tsx`) | every data screen |
| Full-page status (404, error, protected failure) | `StatusPage` (`StatusPage.tsx`), `ProtectedRouteStates` | shell |
| Dialogs (modal, confirm), menu card, menu, tabs, tooltip, toast | `Dialog`, `MenuCard`, `Menu`, `Tabs`, `Tooltip`, `Toast` (`overlays.tsx`) | create/delete course, reset password, report, revoke confirm, compact header menu, editor tabs, sign-out failure |
| Status pills / tags | course status (draft/published/archived), lesson tags (preview, locked, watched, current), membership (active/blocked), report/refund outcome | lists, outline, queues |
| Inline result line after async action | `ResendResult`, «Зберігається одразу» hint, pending labels («…ємо…») | identity, editors |
| Composer (textarea + submit + cancel, char limit) | discussion, review, report dialog | lesson page, course page, roster |
| Rating summary + stars | `RatingSummary`, review stars | catalog card, course page, reviews |
| Language switcher UA/EN | `LanguageSwitcher` | client header, admin top bar |

## §C. Global constraints the prototype must respect

- Keyboard: every action reachable by Tab; skip link «До основного вмісту» first; logical focus order; focus moves to `<main>` after navigation; dialogs/drawers trap focus and close with Esc, return focus to trigger; player keyboard map (Part 2 §3.3).
- Visible focus ring on every interactive element (incl. on dark admin surface and `forced-colors`).
- Controls ≥44×44 px (icon buttons included).
- Client surface: light and dark (`prefers-color-scheme`; no theme toggle in UI). Admin + `/teach`: **dark-only** (owner decision 2026-10-09, `tokens.admin.css`).
- 200% text zoom without loss of content/function (header switches to compact layout); reflow at 320 CSS px without horizontal scroll (tables/data must reflow or scroll inside their own region).
- Evidence viewports used by the project: 390×844, 768×1024, 1024×768, 1440×900 (`docs/design-pass/plan.md` §4).
- Ukrainian is primary copy; English must fit too (same keys in `en.ts`); switch via UA/EN without reload.
- `prefers-reduced-motion` respected; no motion carrying meaning.
- Semantic tokens only (palette/typography/radii from `app/styles/tokens*.css`); do not invent a new style (plan §1–2 non-goals).
- Explicit states everywhere: loading, empty, error with retry, pending (disabled + pending label, no focus loss), success; business errors shown with human copy, never raw codes (several screens currently leak codes — see §E).
- Media is never shown as a downloadable file; payments are sandbox (WayForPay), email via Mailpit — no production claims.

## §D. Missing screens / prototype notes (existing gaps, not features to invent)

- `/teach` has no index: nav «Модерація» opens an empty main. Instructors reach workspaces from the course page owner box («Редагувати курс») or learner cards.
- Admin lesson route shows only the document builder; video/audio/transcript/ASR live inside the course editor's lesson rows; no in-page link back to the course editor.
- Moderation audit log exists only in the backend; no screen.
- Five destructive actions have no confirmation (user delete, comment remove, review remove, roster block, refund/decline); document section and material delete also unconfirmed.
- Refund queue shows raw course/user ids, no pagination. Analytics trend has no error state.
- Home hero card shows decorative fake data («React Architecture Pro», 68%).

## §E. Code-vs-docs disagreements (code wins) — collected

| # | Where | Docs say | Code does |
|---|---|---|---|
| 1 | `/admin/*` access | plan D0–D3: admin only | instructor + admin; instructor sees own courses, reduced editor |
| 2 | `/admin/learners`, `/participant-reports`, `/refunds` | admin screens | no FE admin guard; instructor reaches them and gets backend error state |
| 3 | `/teach` overview | instructor report: overview exists | no `teach.index` route |
| 4 | `/teach/learners` | plan: table with block/report | card grid, no row actions |
| 5 | Revoked member on free course | AGENTS/En15: revoke is final, admin-only | course page offers «Записатися»; backend `Enroll` (`backend/internal/orders/application/service.go:224-231`) reactivates |
| 6 | Login rate limit | accounts report: rate limit | no `login.error.rate_limited` copy in uk/en → raw key likely shown |
| 7 | Order page «Повернутися до курсу» | — | leads to `/learn/<slug>`, not `/courses/<slug>` |
| 8 | Register copy | «start learning right away» | play/enrol/buy require verified email |
| 9 | Password rule 8–128 | — | server-only; no client hint before error |
| 10 | Settings menu captions copy | plan LD-10: «Немає субтитрів для цієї доріжки» | «Субтитри: немає для цієї доріжки» |
| 11 | Report on review cards | plan LD-15: «Поскаржитись» on reviews under lesson | no report button rendered there |
| 12 | Report confirmation wording | — | comments «Поскаржено» vs reviews/roster «Скаргу надіслано» |
| 13 | Blocked / non-member on lesson page | — | no notice; comment composer fails only on submit |
| 14 | `/learn/$` loading | — | renders nothing of its own while course loads |
| 15 | `/teach/courses/$id` copy | i18n | hardcoded Ukrainian headings, English fallback, raw error codes |
| 16 | Unused uk keys | — | `dangerZone`, `details`, `structure`, `lifecycle`, `grant.eyebrow`, `price.eyebrow`; some transcript/video strings never shown |
