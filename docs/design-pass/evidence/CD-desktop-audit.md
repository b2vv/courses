# Courses and discussion on desktop — ui-audit with the anti-slop lens (before the fix)

| | |
|---|---|
| Date | 2026-11-30 |
| Request | Owner 2026-11-30: «Треба передивитись курси та обговорення, не подобаються екрани на desktop». No problem was named, so this is a sweep: the eight looks plus the anti-slop visual lens. |
| Build | `main` @ `8f484e9a`. The images are from the post-merge gate on `7b0e300f`; the later commits change only docs. |
| Role · task | Guest and enrolled student. Tasks (inferred): **catalog** «find a course worth taking»; **course page** «decide and start or buy»; **lesson discussion** «ask and read answers about this lesson»; **reviews** «judge the course by other learners». |
| Screens | `/courses` (guest, student), `/courses/<slug>` free course with 4 reviews (guest, student), paid course with no reviews (guest), lesson with video and a discussion thread (student), document lesson with an instructor comment (student). |
| Viewports | 1024×768, 1440×900, 1920×1080 light; 1440 dark. Desktop only, as asked; phone and tablet are covered by the earlier audits. |
| Data | The learn-block fixtures (plan §9, 2026-11-30), plus: 3 reviewer accounts `audit-learn-{1,2,3}@example.test` with reviews (4, 4, 5 stars), the student's own review (5), the student's progress on lesson 1, and 5 comments through the API (a question at 0:01, an instructor reply, a student reply, a long comment, an instructor comment on the document lesson). Removed with the fixtures. |

Boxes are CSS px, `x y w×h` from the top of the document, at 1440 unless named. Captures and metrics are in the session scratchpad (`learn/desk`, `learn/desk.json`) and are not committed.

## Design read and dials (anti-slop lens)

I read this as a **learning product for working developers**, in a calm, practical voice, leaning on the project's own system: Inter, a violet accent, light and dark themes. Dials, from the brief and the product type (trust-first learning tool): `DESIGN_VARIANCE 4 / MOTION_INTENSITY 2 / VISUAL_DENSITY 5`. The project tokens and palette stand (anti-slop §4). The lens judges only decoration, repetition and hierarchy against those dials.

## Problems

**#1 · Groups/Twins · the reviews list has no styling at all**
- sees: on the course page and under every lesson, each review is a run of plain lines:
  - the name, the stars and the date are glued together («Студентка Курсу★★★★★30 лист. 2026 р.»);
  - there is no edge or space between one review and the next;
  - a 44 px outlined «Поскаржитись» button sits under every review and is heavier than the review itself;
  - the stars show only the filled ones, so 4 stars reads as «★★★★» with nothing to compare it to.
- costs: a visitor cannot tell where one review ends and the next starts, or who wrote what. The complaint button is the loudest thing in the list.
- proof: the review markup has no class names (`CourseView.tsx:449-461`: bare `li/article/header/strong/span/time/p`), so no rule in `main.css` reaches it. «Поскаржитись» buttons are at `144 1374 146×44` and `144 1495 146×44`, 16px/650 with a border. The review text is 16px/400.
- rule: [law] Common Region / [law] Proximity; [visual] Primary content most prominent.
- fix: a review card or row with author, stars as «4 з 5» (five stars with the empty ones shown), and the date on one line with gaps. The text sits under them. «Поскаржитись» becomes a quiet text action.
- sure: yes.

**#2 · Squint · in the discussion, the loudest thing is the red «Прибрати»**
- sees:
  - every own comment ends with three 44 px buttons; the last, «Прибрати», is solid red;
  - in a thread of four comments the eye goes to the three red buttons first;
  - the comment text (16px/400) is lighter than the buttons under it (16px/650).
- costs: the delete action outweighs the questions and answers, which are the content of the thread. A slip on the red button removes the comment.
- proof: «Прибрати» `388 1169 105×44` and `388 1397 105×44` on `rgb(174,38,55)`; «Відповісти» and «Змінити» are 16px/650 and outlined; the comment text is 16px/400. Seen at 1024, 1440, 1920 and dark.
- rule: [visual] Destructive actions de-emphasised until confirmed / Nielsen #5 Error prevention.
- fix: «Відповісти» as the one visible action; «Змінити» and «Прибрати» quiet, or in a «⋯» menu; red only in the confirmation.
- sure: yes.

**#3 · Words/Twins · comment dates are in US format, review dates in Ukrainian**
- sees: comments say «11/30/2026», and reviews on the same page say «30 лист. 2026 р.».
- costs: a Ukrainian reader may misread month and day. The same page uses two date formats.
- proof: `DiscussionPanel.tsx:83` calls `toLocaleDateString()` without a locale, so the date follows the browser (here en-US). Reviews use `formatDate(…, locale)` (`presentation/format-timestamp.ts`). A server-rendered page and the browser can also disagree on this text.
- rule: [consistency] Same data, same format / Nielsen #4 Consistency and standards.
- fix: the shared `formatDate` with the page locale; relative time («2 дні тому») optional.
- sure: yes.

**#4 · Twins/Words · the same actions have two names**
- sees: your comment offers «Змінити» and «Прибрати». Your review, a few centimetres below, offers «Редагувати» and «Видалити».
- costs: the student has to work out that these are the same operations.
- proof: the comment buttons at `285 1169` and `388 1169`; the review buttons «Редагувати» `271 2143 119×44` and «Видалити» `390 2143 104×44`.
- rule: [consistency] Same role, same treatment / one word for one thing.
- fix: one pair everywhere, for example «Змінити» and «Видалити».
- sure: yes.

**#5 · Lines/Groups · the comment box and «Ваш відгук» are squeezed together**
- sees:
  - the comment field is a narrow box, 288 px wide, in a 752 px column. Its two buttons hang at its bottom right;
  - «Ваш відгук» starts right on the field's bottom edge;
  - in «Ваш відгук» the date touches «Редагувати», and «Редагувати» touches «Видалити».
- costs: the form looks unfinished, and the review block reads as part of the comment form.
- proof: textarea `144 1907 288×128`; «Ваш відгук» h2 begins at 2035, where the textarea ends. «Редагувати» ends at x 390, where «Видалити» begins (0 px gap). Same on the document lesson.
- rule: [law] Proximity / [visual] Alignment.
- fix: a full-width field with its actions in one row under it, and one section gap before «Ваш відгук» (as for «Обговорення»).
- sure: yes.

**#6 · Task · the time mark on a comment cannot be used**
- sees: a comment made at a moment of the video shows «00:01» on its own line. It is plain text: pressing it does nothing.
- costs: the whole point of tying a comment to a moment is to jump there. The student must find 0:01 on the player by hand.
- proof: «00:01» is a `<time>` at `161 1296 718×26`; it is not in the action inventory (no link or button) and the keyboard walk does not stop on it.
- rule: Nielsen #7 Flexibility and efficiency / [nav] Interactive things look interactive.
- fix: the mark as a button «Перейти до 0:01» that seeks the player.
- sure: yes.

**#7 · Task/Words · the course programme does not say which lessons can be tried**
- sees: on a paid course the programme lists «Перший урок» and «Відкритий урок» as plain text. Nothing marks the free preview, and the lessons are not links. Inside the course, the outline marks the same lesson «Відкритий урок».
- costs: a guest deciding whether to buy cannot see that one lesson is free to watch, and cannot open it from here.
- proof: `CourseView.tsx:107-110` renders lesson titles only. Programme of the paid course at `408 843 700×118` (1920). The lesson outline for the same course shows the «Відкритий урок» marker (L-audit captures).
- rule: Nielsen #6 Recognition rather than recall / [state] Show what is available.
- fix: a «Безкоштовно» marker on preview lessons, linked to the lesson.
- sure: yes.

**#8 · Lines · the programme heading sits on its boxes, and the boxes are indented**
- sees: «Програма курсу» touches the first module box, and the boxes start 24 px to the right of every other heading and paragraph on the page.
- costs: the programme looks detached from its own heading and out of line with the rest of the column.
- proof: h2 «Програма курсу» at x 144, bottom 836; first module box `168 836 700×118` (0 px gap, +24 px indent). «Про курс» and «Відгуки» start at x 144.
- rule: [visual] Alignment / [law] Proximity.
- fix: the boxes on the column's edge, with the same heading gap as «Про курс».
- sure: yes.

**#9 · Squint/Glance · the catalog's first screen is mostly header**
- sees: at 1440×900 an eyebrow, a 72 px «Каталог курсів», a subtitle, a count and the search take the first 625 px. Only the tops of the first cards show, and their «Купити / Відкрити» are below the fold.
- costs: on arrival, the visitor sees no course they could open without scrolling.
- proof: h1 `144 207 736×73`; cards begin at y 625; first card actions at y 986 (1440). At 1024×768 the first card action is at y 843 (below the fold).
- rule: [visual] Primary content above the fold / Fitts.
- fix: a page-sized heading (as on other client pages after D5/TYPE) and the search beside it, so the first row of cards is visible.
- sure: yes.

**#10 · Squint (anti-slop) · card colours follow position, not the course**
- sees:
  - each card's top is a coloured gradient with a big circle and the same «</>» mark, which is also the site logo;
  - the colour goes violet, blue, green, orange by place in the list, so it says nothing about the course;
  - the two Go courses are different colours;
  - a search or a re-sort recolours every course.
- costs: the colour looks like a category and is not one, and the logo repeated seven times reads as decoration. The visitor learns nothing from the largest part of each card.
- proof: `main.css:819-823` sets the cover by `li:nth-child(4n+…)`. Cover `145 625 262×176` with `.course-glyph` «</>», the same mark as the header logo.
- rule: anti-slop §2.4 decoration without a semantic reason / [consistency] colour must carry meaning.
- fix: drop the decorative circle and glyph, and give the title, price and lessons the weight. Or tie colour to something real (a topic), if the owner wants covers.
- sure: suspect (the covers may be wanted as brand; the position rule is not).

**#11 · Words · «↗» on card buttons promises a new tab**
- sees: «Купити ↗» and «Відкрити ↗». The arrow usually means "opens outside or in a new tab", but both open the course page in the same tab, and «Купити» does not buy.
- costs: the visitor hesitates, or thinks they are leaving the site. «Купити» suggests a purchase starts on click.
- proof: `CatalogView.tsx:219` adds `↗`; «Купити: …» `169 986 111×44` → `href=/courses/<slug>`.
- rule: Nielsen #2 Match with the real world / [copy] Label says what happens.
- fix: «Детальніше» (or the title as the link) without the arrow. «Купити» only where a purchase starts.
- sure: yes.

**#12 · Task/Twins · the page opens with focus on your own review**
- sees:
  - on the course page and under a lesson, focus lands on the student's own review in the «Відгуки» list as soon as the page loads, drawn as a blue frame;
  - on the lesson page the same review is also shown above, in «Ваш відгук», so it appears twice.
- costs:
  - a keyboard or screen-reader user starts in the middle of the page, past the player and the discussion, and must find their way back;
  - everyone else sees a stray frame and the same text twice.
- proof: right after load `document.activeElement` is that `li` (outline `auto`, `144 1170 725×77` on the course page). The item has `tabIndex=-1` and a ref (`CourseView.tsx:449`).
- rule: WCAG 2.4.3 Focus order / [consistency] one place for one thing.
- fix: move focus there only after the student saves or edits a review. On the lesson page, do not repeat the review in the list (or mark it «Ваш відгук» without focus).
- sure: yes.

## Suspects

**#13 · Squint · the course hero is a dark block taller than the content it introduces**
- sees: the course page opens with a 450 px dark panel: a back link, a 72 px title, a rating and one line of summary. At 1024×768 the «Почати навчання» or «Увійти, щоб купити» box starts at y 655–699, at the bottom of the screen.
- costs: the decision box is the last thing on the first screen. The dark slab is the heaviest thing on a page whose task is to decide.
- proof: hero `144 165 1152×451` (1440); title 72px; action box at `721 699 180×44` (1024, guest).
- rule: [visual] Primary action most prominent / anti-slop §2.3 (hero sized to content).
- fix: a lower hero, with the decision box beside the title on desktop.
- sure: suspect (the dark hero is a G0/C3-era brand choice).

## Taste

**#14 · anti-slop · the «Практика / Транскрипти / Обговорення» strip under the catalog:** three equal feature columns with arbitrary glyphs (⌘, ✓, ∞) after the course list. That is a marketing pattern on a working page. `h3 Обговорення @1005 1675`.

**#15 · anti-slop · repeated eyebrows:** «НАВЧАННЯ ЧЕРЕЗ ПРАКТИКУ», «ПРОГРАМА КУРСУ» over «Зміст курсу», and the course name over the lesson title. Uppercase tracked labels carry little information each time.

**#16 · Stress · 1920:** the content stays 1152 px wide, with 384 px empty on each side. The 4 card columns are 253 px, so summaries wrap to 3–4 lines.

## Action inventory (desktop)

| Screen | Action | Object / step | Cue | Result | Keyboard |
|---|---|---|---|---|---|
| Catalog | search field, «Сортування», «Знайти» | the list | «Знайти курс» label | NOT_TESTED in this sweep (C2 covered filtering) | reached, focus visible |
| Catalog | «Купити ↗» / «Відкрити ↗» per card | that course | inside the card, with the title in its accessible name | opens `/courses/<slug>` (href read) | one stop per card, focus visible |
| Course | «← Усі курси» | catalog | its label | `/courses` (href read) | reached |
| Course | «Почати навчання» / «Увійти, щоб купити» | this course | the side box | `/learn/<slug>` and `/login?returnTo=/courses/<slug>` (href read, code `CourseView.tsx:173`) | reached, focus visible |
| Course | «Поскаржитися на викладача» | the instructor | the side box, under the main action | NOT_TESTED (sends a report) | reached |
| Course / lesson | «Поскаржитись» per review | that review | under the review, with no edge (#1) | NOT_TESTED (sends a report) | reached |
| Lesson | «Відповісти» | that comment | inside the comment card | NOT_TESTED (opens a reply form; not tried) | reached, focus visible |
| Lesson | «Змінити», «Прибрати» on own comments | that comment | inside the comment card | NOT_TESTED (changes data) | reached, focus visible |
| Lesson | «Поскаржитись» on others' comments | that comment | inside the comment card | NOT_TESTED (sends a report) | reached |
| Lesson | comment field, «Прив’язати до поточного моменту», «Опублікувати» | a new comment | «Коментар» label | NOT_TESTED (publishes) | reached |
| Lesson | «Редагувати», «Видалити» on own review | own review | «Ваш відгук» | NOT_TESTED (changes data) | reached |
| Lesson | «00:01» on a comment | the video moment | unknown: plain text (#6) | nothing | not a tab stop |

## Not looked / NOT_TESTED

- **Contrast:** axe `color-contrast` reported nothing on all 28 captures. The card covers are gradients, which axe does not measure (gotcha 2026-10-10), so the white titles on them are **NOT_TESTED**. A ui-measurements `contrast` run is offered for them.
- **Hover states** of cards and comment buttons: not looked.
- **Reply form, edit form, report dialogs:** not opened (they change data, or the next step does).
- **Long discussion** (more than one page, «Показати ще») and **removed or reported comments:** no fixture. NOT_TESTED.
- **EN locale:** not looked. #3 suggests dates differ there too.
- **Phone and tablet:** out of scope here; covered by `L-audit.md` and the C2/C3 audits.

## Owner answers

2026-11-30, owner: «You all question need fix, because it's trouble» — every entry 1–16 is **yes, fix**, including the suspects and the taste entries. Recorded as the scope of the fix slice (plan §19).
