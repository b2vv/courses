# P1 · L1 · L2 — learn block: ui-audit (before the fix)

| | |
|---|---|
| Date | 2026-11-30 |
| Build | `main` @ `58becfe2`. The running images were built by the post-merge ordered gate on `7b0e300f`; the commits after it change only docs. |
| Role · task | Enrolled student. Tasks (inferred): **P1** «know whether my payment went through and get into the course»; **L1** «pick up a course where I left off»; **L2** «take this lesson, then go on to the next one». |
| States | P1: pending, paid, failed, not found. L1: five courses, all at 0 %. L2: lesson with video, document lesson without video, empty lesson with a long title, course entry, locked lesson of a paid course, lesson of a bought course without video, a course with no lessons. |
| Viewports | 1440×900 and 390×844 light; 390 dark; 390 with 200 % text (simulated by `html{font-size:200%}`). Keyboard walk at 1440. |
| Data | Owner decision 2026-11-30 (plan §9): audit fixtures created through the admin API and the WayForPay stub of the local stack. One free course «Go для бекенду: практикум» (2 modules, 4 lessons: video from the e2e mp4, published document, two empty, one with a long title), student enrolled. Three paid courses at 1 890 ₴ with one order each: pending, paid (Approved callback), failed (Declined callback). Plus the seed courses with 0 lessons. The courses are archived after the audit. |

Boxes are CSS px, `x y w×h` from the top of the document, at 1440 unless named. Captures and metrics are in the session scratchpad (`learn/shots`, `learn/cap.json`) and are not committed.

## Problems

**#1 · Task · a lesson has no way on to the next lesson**
- sees: after the lesson there is no «Далі» or «Наступний урок». The only way on is the course outline. On a phone the outline comes after the player, the transcript, the discussion, the comment box and the reviews.
- costs: a student who finishes a lesson must find the outline to go on. On a phone they scroll past everything else first, which breaks the main learning loop.
- proof: no link or button in `main` other than outline links leads to another lesson (action inventory, every L2 state). At 390 the «Зміст курсу» heading is at y 1300 of a 2059 px page (L2-video).
- rule: Nielsen #7 Flexibility and efficiency / [nav] Clear next step.
- fix: «Попередній / Наступний урок» after the lesson content. On a phone, the outline can also be reached from the top of the lesson.
- sure: yes.

**#2 · Glance/Words · a lesson without video has no title, and its main heading says what is missing (S0 L2-1, L2-2)**
- sees: on the document lesson, the empty lesson and a bought lesson without video, the page has no h1 and shows neither the lesson name nor the course name. The heaviest line is «У цього уроку ще немає відео.». On the document lesson this sits above a real document. Lessons with video and locked lessons do show the course name and an h1.
- costs: the student does not see which lesson is open. A document lesson looks broken although it is complete. Screen-reader users get no page heading.
- proof: `h1 = []` for L2-doc, L2-long, L2-paid in every variant. The h2 «У цього уроку ще немає відео.» is at `144 191 752×30`. Compare L2-video: h1 «Горутини: перший запуск» `144 184 752×40` with the course name above it.
- rule: WCAG 1.3.1 / 2.4.6 Headings and labels; [state] Honest empty states.
- fix: every lesson has the course name and the lesson h1. A lesson with no video says nothing about video when it has a document. A lesson with neither says so plainly, below the title.
- sure: yes.

**#3 · Words · every learn page has the same browser title**
- sees: the tab title is «Навчання — CourseForge» on «Моє навчання» and on every lesson.
- costs: with several lessons open, or in history and bookmarks, the student cannot tell them apart. Screen readers announce the same title on every lesson change.
- proof: `document.title` = «Навчання — CourseForge» for L1, L2-video, L2-doc, L2-locked, L2-paid.
- rule: WCAG 2.4.2 Page titled (S1 made titles per-route, S-4).
- fix: «<lesson> · <course> — CourseForge» on a lesson.
- sure: yes.

**#4 · Task · «Прив’язати до поточного моменту» on a lesson without video (S0 L2-3)**
- sees: the discussion offers «Прив’язати до поточного моменту» on lessons with no video, so there is no moment to attach to. It is focusable, and it is as heavy as «Опублікувати».
- costs: an action that cannot mean anything on this lesson, placed next to the one that publishes.
- proof: button `444 869 304×44` on L2-doc, `444 659 304×44` on L2-long; it is a tab stop on both (keyboard walk).
- rule: Nielsen #8 Aesthetic and minimalist design / [state] Hide unavailable actions.
- fix: show it only when the lesson has a playable video.
- sure: yes.

**#5 · Task/Words · «Моє навчання» sends you into a course with no lessons and gives the wrong reason**
- sees: the three seed courses have no lessons. Their cards look the same as real ones, with «Почати навчання». It leads to «Ваше навчання. Курси з’являться тут після відкриття навчального доступу. Перейти до каталогу». That text says access is missing, but the student is a member. The page has no h1.
- costs: the student follows the main action and lands on a dead end that blames their access. C3 fixed this on the course page («Скоро буде»), but «Моє навчання» still leads here.
- proof: `/learn/go-backend-foundations` → headings `H2 Ваше навчання`, the text above (1440). The L1 card for it has the same «Почати навчання» `944 487 331×44` as the others.
- rule: [state] Honest empty states / [consistency] Same state, same words (catalog card says «Скоро буде»).
- fix: the card of a course with no lessons says «Скоро буде» and offers no start. The course entry page says the same, with the course name.
- sure: yes.

**#6 · Glance · the order page never says which course is being paid for**
- sees: «Оплата курсу», the amount, the status and the actions. The course name appears nowhere, in any state.
- costs: a student coming back from the payment page cannot check what they bought. With two orders of the same price the pages look identical.
- proof: P1-pending, P1-paid, P1-declined at 1440 and 390: the only heading is h1 «Оплата курсу» `144 186 451×73`. No course title in `main`.
- rule: Nielsen #1 Visibility of system status / #6 Recognition rather than recall.
- fix: the course name under the h1 (it is known from `order.courseId`).
- sure: yes.

**#7 · Words · order not found keeps the payment heading, and «back to the course» goes to the catalog (S0 P1-1)**
- sees: for an unknown order the page says h1 «Оплата курсу» and then «Замовлення не знайдено.». The link «Повернутися до курсу» opens the catalog.
- costs: the heading promises a payment that does not exist. The link names a course and delivers a list.
- proof: P1-404: alert region with h1 «Оплата курсу», the text, and the link `144 345 177×44` with `href=/courses`. Without `?course=`, `courseHref` falls back to `/courses` (`orders.$orderId.tsx:49`).
- rule: Nielsen #2 Match with the real world / #9 Help users recover from errors.
- fix: h1 «Замовлення не знайдено», link «До каталогу» when no course is known.
- sure: yes.

**#8 · Twins/Squint · a paid order is the only state whose next step is not a button**
- sees: pending has the button «Перейти до оплати», and failed has «Спробувати ще раз». Paid has only a plain underlined link «Перейти до курсу». The success text looks the same as the waiting and failure texts.
- costs: at the moment the student succeeds, the next step is the weakest thing on the page.
- proof: «Перейти до курсу» `144 395 140×44` 16px/400 with no background. Compare «Перейти до оплати» `144 395 179×44` 16px/650 on `rgb(93,77,244)`.
- rule: [visual] Primary action most prominent / [consistency] Same role, same treatment.
- fix: «Перейти до курсу» as the primary button. A visible success and failure state, not by colour alone.
- sure: yes.

**#9 · Lines/Groups · lesson sections touch each other**
- sees:
  - the «Транскрипт» heading sits on the player's bottom edge, and on the document lesson on the last list item;
  - «Ваш відгук» starts on the bottom edge of the comment box, and «Відгуки» on the end of «Ваш відгук»;
  - «Обговорення» alone has space above it.
- costs: the reviews look like part of the comment form, and the transcript looks like part of the player. The student cannot see where one thing ends.
- proof: gap 0 px between `.lesson-player` bottom and «Транскрипт» (793/793), `.lesson-document` and «Транскрипт» (466/466), `.discussion-panel` and «Ваш відгук» (1240/1240), and «Ваш відгук» and «Відгуки» (1297/1297). The gap before «Обговорення» is 57 px.
- rule: [law] Proximity / [law] Common Region.
- fix: one section rhythm for all lesson sections.
- sure: yes (S0 L2-4 named the reviews part).

**#10 · Lines · the outline shrinks to its longest title**
- sees: in a course with short lesson titles, the outline rows and the current-lesson highlight end mid-panel. In a course with one long title they fill the panel.
- costs: the highlight, which says «you are here», looks like a stray box. The outline's edge moves from course to course.
- proof: outline links `928 342 203×64` in the paid courses vs `928 342 368×64` in «Go для бекенду» (panel 368 wide in both).
- rule: [visual] Alignment / [consistency] Same role, same treatment.
- fix: outline rows take the full panel width.
- sure: yes.

**#11 · Squint · on «Моє навчання» the main action is the weakest thing on the card (S0 L1-1)**
- sees: each card has a title, a «Ви учасник» badge, «Прогрес курсу» with a bar, and then «Почати навчання» as a small underlined link. Only that link is clickable.
- costs: the one thing the student came to do is the least visible. Clicking the card does nothing.
- proof: «Почати навчання» `165 487 331×44` 16px/400, no background. The cards are not links (action inventory: 5 links, one per card).
- rule: [visual] Primary action most prominent / Fitts.
- fix: the course title or the whole card leads in, and «Продовжити» or «Почати» is a visible button.
- sure: yes.

## Suspects

**#12 · Words · pending says «waiting for confirmation» next to «go to payment»**
- sees: «Чекаємо підтвердження оплати. Сторінка оновиться сама.» sits above the button «Перейти до оплати».
- costs: a student who has not paid yet reads that the payment is being confirmed. A student who has paid reads that they should pay.
- proof: P1-pending 1440, the text and the button at `144 395 179×44`.
- rule: Nielsen #1 Visibility of system status.
- fix: «Оплату ще не завершено. Якщо ви вже оплатили, сторінка оновиться сама.» before the button.
- sure: suspect (pending covers both «not started» and «awaiting callback»).

## Taste

**#13 · Words · two texts for one empty transcript:** «Немає субтитрів для цієї доріжки» on a lesson with video, «У цього уроку ще немає транскрипту.» without. Proof: the `role=status` texts of L2-video and L2-doc.

**#14 · Words · the outline is named twice:** «ПРОГРАМА КУРСУ» over «Зміст курсу» (`944 216`).

**#15 · Words · «Ви учасник» on every card of «Моє навчання»:** every course on this page is one the student is a member of, so the badge says nothing here.

## Action inventory

`action · object/step · cue · result · keyboard`. Focus was visible (3 px outline) at every stop reached at 1440.

| Screen | Action | Object / step | Cue | Result | Keyboard |
|---|---|---|---|---|---|
| P1 pending | «Перейти до оплати» | pay this order | under the amount and the status | NOT_TESTED (opens the payment provider) | reached, focus visible |
| P1 pending / failed | «Повернутися до курсу» | the course | its label | `/learn/<slug>` (href read) | reached, focus visible |
| P1 failed | «Спробувати ще раз» | new order | under «Оплата не пройшла» | NOT_TESTED (creates an order) | reached, focus visible |
| P1 paid | «Перейти до курсу» | the course | its label | `/learn/<slug>` (href read) | reached, focus visible |
| P1 not found | «Повернутися до курсу» | unknown | label says course, target is the catalog | `/courses` (href read) | reached, focus visible |
| L1 | «Почати навчання» ×5 | one course each | inside the course card | opens the course (pointer, «Go для бекенду» → first lesson) | 5 stops, focus visible |
| L2 video | player: seek, «Відтворити», mute, volume, «Налаштування», PiP, full screen | this lesson's video | inside the player | NOT_TESTED (playback writes watched progress) | 7 stops, focus visible |
| L2 all | «Коментар» textarea, «Опублікувати» (disabled when empty) | a comment on this lesson | under «Обговорення» | NOT_TESTED (publishes) | reached |
| L2 all | «Прив’язати до поточного моменту» | the video moment | next to «Опублікувати» | NOT_TESTED (changes the draft) | reached, also without video (#4) |
| L2 all | outline links | other lessons | «Зміст курсу» | open the lesson (pointer) | one stop per lesson, focus visible |
| L2 locked | «Купити курс» | this course | in the locked panel with the price | NOT_TESTED (creates an order) | reached, focus visible |

## Not looked / NOT_TESTED

- **Contrast:** axe `color-contrast` reported nothing on all 44 captures (flat paint; no gradients on these screens). The ui-measurements `contrast` run was not offered yet. The disabled «Опублікувати» is exempt.
- **200 % text:** simulated on 390 only; no horizontal overflow on any screen. Not looked at 1440 with 200 %.
- **EN locale, 768 and 1024:** not looked (gate coverage, not the sweep).
- **L1 empty** (a student with no courses), **L1 with progress above 0 %** and **«Продовжити» after progress:** no fixture. NOT_TESTED.
- **L2 email gate** (unverified account), **long transcript**, **discussion with threads and reports**, **audio tracks:** no fixture in this sweep. NOT_TESTED.
- **Keyboard on a phone and the on-screen keyboard over the comment box:** no device. Not looked.
- **Payment redirect and return:** not activated (external provider).

## Owner answers

2026-11-30, owner: «You all question need fix, because it's trouble» — every entry 1–15 is **yes, fix**, including the suspects and the taste entries. Recorded as the scope of the fix slice (plan §19).
