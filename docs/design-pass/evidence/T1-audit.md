# T1 — instructor course workspace: ui-audit (before the fix)

| | |
|---|---|
| Date | 2026-12-06 |
| Build | `main` @ `6421096a`. The running images were built from `09cdb288` during the QA1–QA11 gate; `git diff 09cdb288 deabbbee -- frontend backend` is empty, so the stack runs the merged code. |
| Role · task | Instructor (`instructor@courseforge.local`, e2e fixture). Task (**inferred**, confirm): **"see what is happening on my course and act on it: open a lesson to edit, answer reports, block or report a participant"**. |
| States | `/teach/courses/10000000-0000-4000-8000-000000000001` with data as seeded: 0 lessons, 0 comments, 0 reports, 1 active participant. Report dialog opened and dismissed; block confirmation opened and dismissed. EN and UA. `/teach` index for the T0-1/T1-2 recheck. |
| Viewports | 1440×900, 1024×768, 768×1024, 390×844, 320×700 and 320 with 200% text (root `font-size: 200%`, simulated). No horizontal overflow at any of them (`scrollWidth = clientWidth`). |
| Data | Pass 1: live seed after the last e2e reset. Pass 2 (owner 2026-12-06 «Так, фікстури»): local audit fixtures on the «Go» course, inserted by SQL with ids starting `7e1` — 2 modules, 5 lessons (long titles), 5 extra participants (one blocked, two with the same name, one very long name), progress, 6 comments (one long, one reply, two with a video time), 2 reviews, 3 comment reports and 1 review report. The fixture and cleanup scripts are in the session scratchpad and are not committed; the fixtures are removed after T1 is rechecked. Read-only in the UI: no report was sent, no one was blocked. |

Boxes are CSS px, `x y w×h` from the top of the document, at 1440×900 unless stated. The captures are in the session's tool results and are not committed.

## Problems

**#1 · Groups · the page has no visible sections**
- sees: four headings and their contents sit in one column with no cards, borders or spacing between them. «Коментарі курсу», «Черга модерації» and «Учасники» start 58 px apart, and each heading sits right on the end of the block above.
- costs: the instructor cannot see at a glance where comments end and reports begin. The page reads like an unstyled document, not a workspace.
- proof: `.teach-workspace` and `.teach-section` have no CSS rules at all (no stylesheet rule matches either selector). Each `section.teach-section` has padding 0, no border, a transparent background and margin-top 0. The h2 headings are at y 190, 314, 372 and 429 (`main h2`).
- rule: [law] Common Region / [law] Proximity.
- fix: each section becomes a card with the same padding and gap as the admin/teach panels (`.learner-card`, admin panels). A consistent vertical rhythm between the cards.
- sure: yes (this is T1-1 from S0).

**#2 · Glance/Words · the heading does not say which course this is**
- sees: the h1 is «Робоче місце інструктора» / «Instructor workspace» on every course. The course name appears nowhere on the page.
- costs: with several courses, the instructor cannot confirm that they are about to block someone on the right course.
- proof: the h1 is at `272 129` and contains only the fixed text. `routes/teach.courses.$courseId.tsx:151` renders `t('pageTitle.teach')`. `tree.data.title` is loaded but only passed to `TeachLessonList`.
- rule: [nav] Where am I / WCAG 2.4.6 Headings and Labels.
- fix: the course title is the h1, with «Робоче місце викладача» as an eyebrow line above it. The tab title follows suit.
- sure: yes (T1-1).

**#3 · Groups · «Заблокувати» and «Поскаржитися» are glued together**
- sees: the destructive «Заблокувати» (red outline) and «Поскаржитися» touch, with no gap between them.
- costs: these two actions have different consequences and a slip between them is easy. On a phone they read as one control.
- proof: Block is at `272 581 69×44` and Report at `341 581 78×44`, a gap of 0 px.
- rule: [touch] Spacing between targets (WCAG 2.5.8 spacing) / [law] Proximity.
- fix: an ordinary gap between the buttons (the `.discussion-actions` gap); the destructive action last or visually apart.
- sure: yes (T1-1).

**#4 · Nav/Words · «Модерація» opens the course list, and the course page has no way back**
- sees: the sidebar item «Модерація» opens «Ваші курси», a list of course links. On a course page no sidebar item is active and there is no link back to the list.
- costs: the instructor reaches their course through a label that promises something else. Once on the course, the way back is the browser's Back or guessing that «Модерація» leads to the list.
- proof: `/teach` shows the h1 «Your courses» with 5 links (QA3). On `/teach/courses/<id>` none of the sidebar links has the active style.
- rule: [nav] Current location indicated / [copy] Label matches destination.
- fix: rename the item to «Мої курси» (and mark it active on course pages), and add a back link «← Мої курси» above the h1.
- sure: yes. This narrows T1-2: the list now exists (QA3), but the label and the way back do not.

**#5 · Words · the tab says «Редактор курсу»**
- sees: the browser tab reads «Редактор курсу — CourseForge» / «Course editor». During loading it briefly reads «Instructor workspace».
- costs: this page edits nothing about the course. The tab misleads anyone with several tabs open.
- proof: `routes/teach.courses.$courseId.tsx:46` uses `pageTitleHead(…, 'courseEditor')`.
- rule: WCAG 2.4.2 Page Titled.
- fix: the course title plus «Робоче місце викладача».
- sure: yes.

**#6 · Words · «інструктор» and «викладач» name the same role**
- sees: the h1 says «Робоче місце інструктора». The shell says «Кабінет викладача», and the signed-in user is «Викладач Курсу».
- costs: two words for one role on one screen make it look as if they were different people.
- proof: the h1 is at `272 129` (UA). The shell title is «Кабінет викладача».
- rule: [copy] Consistent terminology.
- fix: «викладач» everywhere in the UA locale on `/teach`.
- sure: yes.

**#7 · Twins · three empty states, three different looks**
- sees: «Уроків ще немає.» is a bold 24 px heading. «Коментарів у курсі ще немає.» and «Відкритих скарг немає.» are small plain text. «Модулі та уроки» is the only heading with a full-width rule under it.
- costs: the empty lessons message shouts louder than the section heading above it, and the eye stops on the least important line.
- proof: in `main h2`, «No lessons yet.» is an `h2` at 24 px/700 inside `section.ui-state`. The other empty states are `p` at 16 px.
- rule: [consistency] Same role, same treatment / [state] Empty states.
- fix: one empty-state style for all four sections, and no heading level for the message itself.
- sure: yes.

**#8 · Twins · the participant row repeats the progress number**
- sees: «0% пройдено» on the left and «0%» on the right of the same bar.
- costs: a small amount of noise in every row of what can be a long list.
- proof: the participant card in `section[aria-labelledby=teach-roster-heading]` has two text nodes with the same value.
- rule: [cog] Reduce redundancy.
- fix: keep one value, the way `.learner-card` on «Учні» does.
- sure: yes.

**#9 · Twins · the report dialog is laid out differently from the confirmation dialog**
- sees: in «Поскаржитися», «Надіслати скаргу» sits under the field on the left and «Скасувати» alone at the bottom right. In the block confirmation, «Скасувати» and «Заблокувати» sit together on the right. The title «Поскаржитися» does not name the participant.
- costs: two dialogs from the same row put their buttons in different places. The report dialog does not confirm who is being reported.
- proof: report dialog buttons «Send report» at `249 431` and «Cancel» at `695 499`. Block dialog: «Cancel» and «Block» on one row at the right. On opening, focus goes to the dialog section, not the field. Escape returns focus to «Поскаржитися» (checked).
- rule: [consistency] Same role, same treatment / [form] Dialog actions grouped.
- fix: the same footer as `ConfirmActionDialog` (Cancel, then primary, at the right), and the participant's name in the title.
- sure: suspect. The dialog is a shared component used elsewhere, so the change would reach further than this page.

**#10 · Words · the block confirmation shows a raw ID**
- sees: «Студентка Курсу (40000000-0000-4000-8000-000000000001) не зможе брати участь в обговореннях курсу до розблокування.»
- costs: a 36-character UUID in a sentence meant for a person.
- proof: `confirmAction.blockParticipantConsequence` interpolates `entry.userId` (`CourseRoster.tsx:117–120`). The roster carries no email to tell two people with the same name apart.
- rule: [copy] Plain language.
- fix: drop the ID, or show it only when two participants share a name.
- sure: suspect. It may have been added to tell participants with the same name apart (QA2, #131).

**#11 · Stress · at 320 px with 200% text the shell header fills two thirds of the screen**
- sees: the menu button and «Кабінет викладача», then the user name, the language switch and «Вийти», each on its own row. The h1 starts below 470 of the 700 px.
- costs: on a small phone with large text, the first screen shows no content.
- proof: 320×700 with root `font-size: 200%`: the h1 top is below y 470.
- rule: [resp] Content first on small screens.
- fix: in the shared admin/teach shell (not this page), move the name, language and sign-out into the menu at narrow widths, as G0 did for the client header.
- sure: suspect. This is the shared shell, so it is out of T1's own scope and is the owner's call.

**Taste**
- «Записався: 06.12.2026» for a female participant. The word is gendered, and «Дата запису:» would be neutral. Minor.


## Problems with data (pass 2, fixtures)

**#12 · Squint/Task · the moderation queue is buried under the comment feed**
- sees: the page shows the whole comment feed first and the moderation queue after it. At 390 px the queue heading is 1828 px down a 3627 px page.
- costs: the section that asks the instructor to act (reports) is the one they reach last, after scrolling past every comment on the course.
- proof: 390×844, `#teach-moderation-heading` top 1828, `scrollHeight` 3627; six comments, one 750 characters long.
- rule: [law] Serial position / [cog] Priority of actionable items.
- fix: the queue first (it is short and needs action), the comment feed after it and collapsed to a few recent items with «Показати ще».
- sure: yes.

**#13 · Groups · the queue's buttons do not show which report they act on**
- sees: each reported comment or review is a line of text, a «Скарг: N» line and two or three buttons. Nothing separates one item from the next, so the buttons of one item sit right above the text of the next. At 390 px the three buttons stack into a column of their own.
- costs: «Прибрати коментар» and «Заблокувати автора» are destructive (the dialog confirms them, but it is the wrong item that gets confirmed if the instructor misreads the grouping).
- proof: the queue `ul[aria-label]` items have no border or background; 390 px capture of three items with seven buttons.
- rule: [law] Common Region / [form] Actions next to their object.
- fix: each queue item is a card holding its text, its report count and its actions in one row (wrapping at narrow widths).
- sure: yes.

**#14 · Groups/Lines · the comment feed runs together and the times are glued**
- sees: lesson title, «Автор: текст» and the time follow each other with no separation between comments. A comment with a video time shows «01:0503.12.2026, 16:43:10»: the video time 01:05 and the date are printed together.
- costs: the instructor cannot tell where one comment ends and the next starts, and the glued time is unreadable.
- proof: `section[aria-labelledby=teach-comments-heading] li article`, two `time` elements with no gap (`routes/teach.courses.$courseId.tsx:180–188`).
- rule: [law] Common Region / [copy] Formats readable.
- fix: one row per comment with the lesson as a link, author, text and a meta line «01:05 у відео · 03.12.2026, 16:43».
- sure: yes.

**#15 · Twins · the lesson list looks like a stack of buttons**
- sees: the course title is repeated as a small line, the module titles are plain text, and each lesson is a separate grey button.
- costs: the programme reads as a column of actions, not as a structure. Modules and lessons do not look related.
- proof: `TeachLessonList` renders lessons as `ui-button ui-button--secondary` links.
- rule: [consistency] Same role, same treatment.
- fix: the same programme list as the admin course editor and the learner outline (modules as group headings, lessons as rows with an «Редагувати» affordance). No repeated course title.
- sure: yes.

**#16 · Words · a queue item does not say where the comment is or show the rating**
- sees: a reported comment shows no lesson. A reported review shows a single «★» glyph. «1 з 5» exists only for screen readers.
- costs: the instructor cannot open the comment in context. A single star reads as "rated", not as "1 of 5".
- proof: `ReviewModerationRow.tsx:44` (`sr-only` count). `CommentModerationRow` has no lesson title.
- rule: [copy] Information needed to decide / WCAG 1.3.3.
- fix: the lesson title (a link) on comment items. The rating as «★ 1/5» visible.
- sure: yes.

**#17 · Twins · «Заблокований» looks the same as «Активний»**
- sees: the participant's status is a plain text line in both cases.
- costs: a blocked participant does not stand out in a long list.
- proof: roster card, third participant.
- rule: [state] Status visible.
- fix: the status badge style already used on «Учні» and the admin users list.
- sure: yes.

**Update to #10:** two participants are both named «Олександр Петренко», and the roster shows nothing else to tell them apart (no email). The ID in the block confirmation is the only distinction, so #10 is probably **intended**. A better fix would be to tell them apart on the card itself, not by a raw ID in the dialog.

## Action inventory (1024×768, EN)

| Action | Object / step | Cue | Observed result | Keyboard |
|---|---|---|---|---|
| Skip to main content | page | own label | not activated | Tab 1, focus visible (3 px outline) |
| Moderation | course list | sidebar | opens `/teach` «Your courses» | Tab, visible |
| Learners | cross-course learners | sidebar | not activated | Tab, visible |
| ← To client | client site | sidebar footer | not activated | Tab, visible |
| UA / EN | interface language | «Language / Мова» group | switches the language in place | Tab, visible |
| Sign out | session | header | NOT_TESTED (ends the session) | Tab, visible |
| Block | participant «Студентка Курсу» | inside the participant card under its h3 | opens the confirmation, focus on Cancel; Escape closes | Tab, visible |
| Report | the same participant | the same card | opens the report dialog; Escape closes and returns focus to Report | Tab, visible |
| Send report / Block (in dialogs) | the participant | dialog | NOT_TESTED (unsafe: writes data) | — |

## Not looked / NOT_TESTED

- **Many items:** covered in pass 2 with fixtures (#12–#17). «Показати ще» on comments, queue and roster: NOT_TESTED, because the fixtures stay under one page.
- Loading and error states: not provoked.
- Light theme: the teach shell has no theme switch, and emulating `prefers-color-scheme: light` did not change the page.
- Contrast: NOT_TESTED. A `ui-measurements` contrast run can be done on request.
- Long course title and long participant names: no such data.

## Rechecks of earlier findings

- **T0-1** (empty `/teach`): **closed** by QA3 (#131). `/teach` lists the instructor's 5 courses.
- **T1-2** (no «Мої курси»): **partly closed**. The list exists, but the label «Модерація» and the missing way back remain (#4).
- **D3-1** (lesson editor «Опублікувати» overflow at 200%/320): **still open.** Checked on the `/teach` lesson editor, which reuses the admin editor. At 320×700, «Опублікувати» spans x 204–366, so `scrollWidth` is 366 for a 320 viewport (46 px over, the same as S0). At 320 with 200% text it spans x 406–710 and `scrollWidth` is 710. This belongs to the lesson editor (T2/T3 and D3), not to this page.
