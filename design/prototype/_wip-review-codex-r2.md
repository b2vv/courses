NEXT: Read repository instructions, round-one findings and the author response. Verify each item against the current prototype and audit dialog, form, and link behavior.
FACT: Verified the repository root and read the AI Factory entry rules. The working file is the sole review record. No delegation or code changes.
NEXT: Read local routes, repository briefing and the two review records.
FACT: Read local instructions and the author response. The author claims universal message-state coverage and shared dialog/form changes.
NEXT: Extract the round-one finding text and read the brief before comparing generated pages.
DECISION: A linked message sheet satisfies the brief for exact alert, result and disabled pending-label examples. A layout, role, field, data change or journey needs its own visible evidence.
NEXT: Compare Client and Learning registrations, message bodies and literal destinations.
FACT: Client and Learning have linked message sheets. Several structural states appear there only as prose, including the verified-session action differences and player alternatives.
NEXT: Inspect the checked-in client and learning controls and compare precise inventory strings.
FACT: Checked the Client and Learning inventory against emitted destinations. The paid-order CTA skips course entry, and locked preview rows open the playable lesson.
NEXT: Close the Client and Learning ledger after checking exact link, heading and state evidence.

## Round-one dispositions — Client and Learning

- DECISION C01 — partly. The shared resend results and pending/sign-out labels are present in `client/not-found--messages.html:36` (`tools/msgs.py:46–48`). The compact menu keeps one «Меню» summary with no «Закрити меню» presentation (`tools/build.py:90–100`), and the shell examples live under the 404 family's switcher.
- DECISION C02 — partly. A populated page 2 is linked (`client/catalog.html:119`, `client/catalog--page-2.html:60`). The sort field still shares the search form back to the unmodified catalog (`client/catalog.html:43–55`).
- DECISION C03 — partly. Free guest and A6 now have distinct snapshots (`client/course--guest-free.html:50`, `client/course--soon.html:50`). The owner, admin and member states retain a populated program, with the member retaining «Почати навчання» (`client/course--owner.html:50`, `client/course--admin.html:50`, `client/course--member.html:50`).
- DECISION C04 — partly. The enrol/buy alert and pending sets are substantially covered (`tools/msgs.py:5–8`, `client/course--messages.html:36`). The distinct enrol required/blocked outcomes named in `SCREENS.md:138` are absent from the enrol group.
- DECISION C05 — partly. The report alerts, success and pagination announcements appear (`tools/msgs.py:10`). The pending report control and actual own-review marker on a card remain absent. The own card is described in prose.
- DECISION C06 — resolved. The existing report form and success snapshot are supplemented by the pending control and all listed validation/refusal copy (`client/course--report.html:129`, `client/course--report-sent.html:50`, `tools/msgs.py:8–9`). The member's launch control is assessed in C15.
- DECISION C07 — partly. The order-specific failed-session view and retry label/error are present (`client/order--session-failed.html:36–41`, `tools/msgs.py:12–15)). The failed order's idle retry is still an inert button (`client/order--failed.html:42`).
- DECISION C08 — resolved. The forms navigate to 2FA and My Learning, and the two code-mode controls are links (`client/login.html:41`, `client/login--2fa.html:43–47`, `client/login--2fa-backup.html:43–47`). The message sheet supplies the rejected and pending copy (`tools/msgs.py:17–19`).
- DECISION C09 — resolved. All three feedback sets render as alerts and disabled buttons (`tools/msgs.py:21–31`), and registration submits to the notice (`client/register.html:41`).
- DECISION C10 — partly. Resend copy is covered (`tools/msgs.py:33–35`). The conditional verified/pending layout and changed action rows are prose only (`tools/msgs.py:36,39`), so there is no usable origin-refusal home link or failed-session refresh action in those branches.
- DECISION C11 — partly. Password/email and 2FA feedback is substantially covered (`tools/msgs.py:41–44`). Regenerated codes and uncertain setup are described instead of rendered. The unknown view still replaces the setup, and the email success has prose with no clickable demo confirmation (`client/account--2fa-unknown.html:57`, `client/account--saved.html:51`).
- DECISION C12 — resolved. A6 displays «Уроки ще готуються…» (`client/course--soon.html:50`).
- DECISION C13 — resolved. Both decorative glyphs are visible and hidden from the accessible names (`client/home.html:41`).
- DECISION C14 — resolved. The 404 titles and course summary metadata are present (`client/not-found.html:6`, `client/course--not-found.html:6`, `client/course.html:7`).
- DECISION C15 — partly. Sign-in, registration and the setup entry now have working local destinations (`client/login.html:41`, `client/register.html:41`, `client/account--saved.html:57`). The member start and paid-order CTAs bypass course entry, and the member's report action is inert despite a report dialog file (`client/course--member.html:50`, `client/order.html:42`, `client/course--report.html:129`).
- DECISION C16 — partly. Hidden limit is present (`client/catalog.html:55`). Search still returns the same static list, different course titles still open Go, and past-end targets the first catalog (`client/catalog.html:43,71,80`, `client/catalog--past-end.html:43` and its empty-state recovery link).
- DECISION L01 — partly. Access/preview states exist, but different My Learning courses still share one destination, next-lesson navigation reloads the same lesson, and a preview row labelled «Після покупки» opens the playable lesson (`learn/my-learning.html:36`, `learn/lesson.html:70,229–236`, `learn/lesson--preview.html:205–207`).
- DECISION L02 — partly. The purchase refusal and creation pending set plus resend examples render (`tools/msgs.py:50–52`). Price-unavailable purchase is only described, with no actual disabled purchase button. The shared resend set also includes rate-limited and ended-session outcomes (`SCREENS.md:48–51,430`).
- DECISION L03 — not resolved. The missing visual/control states remain prose (`tools/msgs.py:53`). The existing playing, up-next and settings pages do not instantiate the hidden chrome, canceled card, seek/buffered or exit-control variants (`tools/area_learn.py:28–65,206–224`).
- DECISION L04 — partly. «Нічого не знайдено.» is visually covered. The plain time and per-line link are described only, and search still has the one static matched row (`tools/msgs.py:54`, `learn/lesson--t-search.html:115–125`).
- DECISION L05 — partly. The sheet covers write/refresh/page errors and several pending labels (`tools/msgs.py:55`). The base actions are still inert and the submit/clear, retained-data retry and remove-pending variants remain missing (`learn/lesson.html:130–156`, `tools/area_learn.py:138–162`).
- DECISION L06 — partly. The sheet covers errors and the disabled save example, and the preview now has an ordinary eligibility message (`tools/msgs.py:56`, `learn/lesson--preview.html:185–192`). The edit flow and invalid-form presentation remain missing. The own-review «Змінити» action is inert in the emitted has-review page (`learn/lesson--r-has.html`, own-review section generated by `tools/area_learn.py:165–173`).
- DECISION L07 — resolved. Both reading views have a labelled local figure image and a marked external rich-text link (`learn/lesson.html:94,101–103`, `learn/lesson--document.html:54,61–63`).

NEXT: Compare the Admin and Teach state registrations and generated controls with their round-one findings.
FACT: Admin and Teach sheets cover many refusal and pending messages. Several requested layouts and role-dependent controls exist only as descriptions.
NEXT: Read the Admin and Teach generator sections and inspect emitted examples where those controls should appear.

## Round-one dispositions — Admin and Teach

- DECISION A01 — partly. The owner header now opens the /teach index (`client/course--owner.html:23`). The back-office shell keeps an ordinary disclosure with no explicit close or modal interaction, and its sign-out goes straight to the catalog (`tools/build.py:378–385`). No back-office sign-out feedback or shell guard views are registered under `tools/area_admin.py:104–116,498–506`.
- DECISION A02 — partly. Delete is reachable and there is a deleted-list result. The sheet supplies delete and create feedback (`tools/area_admin.py:63–73,104–110`, `tools/msgs.py:58–61`). The populated filtered/sorted/page-2 views, actual mobile sort, and linked slug-conflict action are missing. The create dialog submits to the existing draft editor regardless of the typed title (`tools/area_admin.py:75–101`).
- DECISION A03 — partly. Price and save/transition messages are present (`tools/msgs.py:63–65`). The archived restore state is prose only, the published state is already free, and the editor family still has no load-failure snapshot or linked lifecycle transitions (`tools/area_admin.py:132–164,264–279`).
- DECISION A04 — partly. Material refusals and a removal warning render (`tools/msgs.py:66–67`). The expanded material form and structure changes remain missing. The only module markup is followed by an inert add button despite the heading saying three modules (`tools/area_admin.py:231–245`).
- DECISION A05 — resolved. The first lesson uses `langs=not instructor`; video and audio are retained, and the first row omits «вище» (`tools/area_admin.py:213–240`).
- DECISION A06 — partly. Video loading and additional errors are rendered (`tools/msgs.py:68)). Created and queued appear only in a list of labels. The gallery still lacks overdue retry and places no audio section under awaiting audio. Resume and replace still lack the initial picker's type and size guidance (`tools/area_admin.py:172–185,247–250`).
- DECISION A07 — partly. Loading, the first-audio and multilingual hints, and some validation are covered (`tools/msgs.py:69`). The ready alternative/default action, valid upload and interrupted track, edit fields and delete dialog remain absent from the actual audio section (`tools/area_admin.py:187–197`).
- DECISION A08 — partly. The sheet adds ASR and transcript notices, success and validation (`tools/msgs.py:70`). It cannot supply switched data, untabbed/orphan contexts, the empty editor or the confirmation controls. Clicking English still returns to the selected Ukrainian tab, with no English state registered (`tools/area_admin.py:206–211,264–279`).
- DECISION A09 — partly. The sheet shows search status, validation, pending and refusals (`tools/msgs.py:71`). The actual combobox stays collapsed with no results or selection, and submission goes back to the blank access page (`tools/area_admin.py:252–260`).
- DECISION A10 — partly. Both surfaces have pending save/publish, success and movement examples (`tools/msgs.py:73–77,102`). The builder still lacks the empty reader preview, image-in-column/upload visual state, populated valid link/edit state and unlink action. Its registered state set is shared across both surfaces (`tools/area_admin.py:282–329`).
- DECISION A11 — partly. The sheet adds row and reset feedback, including both reset successes (`tools/msgs.py:78–81`). The table continues to show the same rows on «updated», lacks mobile/filter/paging variants and does not demonstrate self-reset sign-out (`tools/area_admin.py:370–397`).
- DECISION A12 — partly. Both areas get the error and pending-label variants (`tools/msgs.py:83–85,103`). The course-filter example still shares `lgrid` with the unfiltered page, and every course title uses the same workspace destination. No loaded second batch is shown (`tools/area_admin.py:401–418`).
- DECISION A13 — partly. Action/load errors and pending labels are covered (`tools/msgs.py:87–89`). The All view, additional loaded cards and same-report resolve/revoke outcomes remain absent (`tools/area_admin.py:432–445`).
- DECISION A14 — partly. Pending labels and action refusals are covered (`tools/msgs.py:91–94`). The populated All example continues to use different orders, refunded/declined-only and loading snapshots are absent, and the same-order result of each action is prose (`tools/area_admin.py:456–467`).
- DECISION A15 — partly. The loading snapshot now requests six skeleton rows (`tools/area_admin.py:359`). The metric selector still has no enrolled/orders/revenue result, and the loading/alternate-data chart and instructor variants remain unregistered (`tools/area_admin.py:331–362`).
- DECISION A16 — resolved. The editor requests seven skeleton rows and a semantic heading (`tools/area_admin.py:278`).
- DECISION T01 — partly. Program failure and comments loading copy render in the sheet (`tools/msgs.py:98`). There is no empty program visual, removed-comment example, or corresponding builder for other lesson titles. The emitted list sends every title to one static editor (`tools/area_admin.py:483–487,498–506`).
- DECISION T02 — partly. Several refusal and pending examples render (`tools/msgs.py:97–98`). The admin «Зняти» and removed-comment disabled action are prose only. No next page or queue action outcome is shown (`tools/area_admin.py:470–475,483–505`).
- DECISION T03 — partly. Report opens from the roster, and pending and refusals render in the sheet (`tools/area_admin.py:477–481`, `tools/msgs.py:99`). The roster lacks loading/error/pagination and updated block/unblock examples. The report form has no action and does not navigate to the existing sent state (`tools/area_admin.py:497–503`).
- DECISION T04 — resolved as copy context. The legacy English fallback is called out in a dedicated annotated state and the normal view uses Ukrainian (`tools/msgs.py:98`, `tools/area_admin.py:474`). Round one withdrew T04 as a scored finding. The missing comment-card example stays in T01.

NEXT: Audit all emitted dialogs, forms, field names, linked resources, map entries and ARIA references using static HTML inspection.
FACT: Scanned 250 HTML documents. All 249 state/screen files are linked from the map. All 8,351 local file references and 1,288 fragment or labelling references checked resolve. Three bare anchors are inert placeholders.
FACT: All 12 native dialogs have a labelled heading, showModal() and an explicit close control. Five modal forms omit action. No password input has a name, while catalog query and native radio group names remain.
NEXT: Trace the actionless modal submits and check the remaining round-one CSS, heading, language and player findings.
FACT: The five actionless modal forms default to the same document, which opens the modal again. Static confirmation buttons in five other dialogs also have no destination.
NEXT: Check the modal viewport declarations, progress names and remaining target-size details, then finalize the rule dispositions and verdict.
FACT: The modal CSS still applies display:grid unconditionally to .dialog. Native close removes the open attribute, but the authored display rule overrides the default hiding of a closed dialog.
NEXT: Confirm the absence of a closed-state CSS override, check short prototype targets and reconcile the final IDs.
FACT: The CSS has no closed-dialog override. The guest course preview now reaches sign-in, and both sorted tables put aria-sort on the active column header.
NEXT: Confirm the short-link evidence and append all rule dispositions, open majors, and verification scope.

## Round-one dispositions — Rules

- DECISION R01 — partly. The bar now applies the 44 px block-size token, but links still have no minimum inline size or hit-area padding. Short state links such as «Усі» are much narrower at the declared 12 px font (`styles/prototype.css:39,73,253–258,3371–3374`, `admin/refunds.html:15`). The rule affects the shared bar.
- DECISION R02 — resolved. The table sort controls now have both minimum dimensions, and the active column header carries `aria-sort` (`styles/prototype.css:2623–2630,3378–3381`, `admin/courses.html:36`, `admin/users.html:36`).
- DECISION R03 — resolved. The visible upload label draws its own focus ring when the transparent input is focused (`styles/prototype.css:3382–3385`).
- DECISION R04 — partly. All 12 dialog snapshots call `showModal()` and include a labelled close/cancel control. Native modality handles the background while open. The stylesheet keeps closed dialogs rendered (N01), no triggering control is focused on entry to the separate state document for restoration, and the compact drawer remains a disclosure with accessible background controls (`tools/build.py:289–300,377–380`).
- DECISION R05 — resolved. The document-only state now puts its neighbour navigation outside the removed player section, and its label references resolve (`learn/lesson--document.html:44–50`, `tools/area_learn.py:112–114`).
- DECISION R06 — resolved. The six former exceptions now have a main heading (`client/order--session.html:36`, `client/not-found--session-pending.html:36`, `client/login--pending.html:36`, `client/course--loading.html:36`, `learn/my-learning--pending.html:36`, `admin/course-editor--loading.html:33`). The intentionally blank /teach index is the only document without a main h1.
- DECISION R07 — resolved. The English alternative is visibly disabled, with a reason in markup, and the language labels say «Англійська» (`tools/build.py:63–64,383`, `tools/area_admin.py:190,207`).
- DECISION R08 — resolved. All password inputs in the emitted HTML lack names. Browser GET submission can still follow the declared local login/register/reset actions without serializing credentials (`client/login.html:41–47`, `client/register.html:41–48`, `client/password-reset.html:41–46`, `client/account.html:40–53`). Missing action destinations are assessed separately below.
- DECISION R09 — resolved. The video upload/processing and audio processing progress elements reference visible labels (`tools/area_admin.py:177–179,190`, `admin/course-editor--video-states.html:36`, `admin/course-editor--lessons.html:48`).
- DECISION R10 — partly. The expandable keyboard map is present (`learn/lesson.html:72–87`), but Play and Settings remain inert even though matching snapshots exist. The map says to click the frame to focus it, and the static stage has no such behavior (`learn/lesson.html:47–63,74`). Plain links to the relevant snapshots would meet the static requirement.
- DECISION R11 — resolved. The dark prototype bar gives focus a white outline in both themes (`styles/prototype.css:243–251,3375–3377`).

## New major and dialog/form audit

- FACT N01 — major regression in the native-dialog conversion. The unconditional `.dialog { display: grid; }` rule overrides the browser's default hiding for a closed `<dialog>`. The generated Cancel/Close controls call `.close()`, and Escape exits native modality, but the fixed dialog remains rendered over the page when the `open` attribute drops. Scope the grid layout to the open state or add an explicit hidden rule for the closed state (`styles/prototype.css:1816–1829,3360–3370`, `tools/build.py:289–300`). This applies to all 12 dialogs.
- FACT Primary actions are still dead in several dialogs. The client report, Teach report and Admin reset forms default to submitting back to their auto-opening document, and both builder link forms behave the same once the URL passes validation (`client/course--report.html:130–133`, `teach/workspace--report.html:54`, `admin/users--reset.html:44`, `admin/lesson-builder--link.html:55`, `teach/lesson-builder--link.html:55`). Course delete, revoke and review-delete confirmations are ordinary buttons with no handler or href (`admin/courses--delete.html:45`, `admin/course-editor--delete.html:64`, `admin/reports--revoke.html:44`, `admin/refunds--revoke.html:42`, `learn/lesson--r-delete.html:247`). These corroborate existing journey and outcome findings. Where a success snapshot already exists, point the form or confirmation to it.
- FACT Removing names from sensitive demo fields works independently of navigation. The two create dialogs have explicit local form actions (`admin/courses--create.html:45`, `admin/courses--create-errors.html:45`). Account writes and admin access still have self-directed actions despite available success pages (`client/account.html:40,49`, `admin/course-editor--access.html:37`). The retained radio names preserve grouping, and the catalog still submits `q`, `sort` and `limit` (`client/catalog.html:43–55`).
- FACT No broken local URL targets were found in 250 documents. The review resolved 8,351 local file paths and 1,288 named fragments or labelling references and found all 249 screen/state files on the map. The wrong but existing target destinations are counted under the relevant round-one items.

## Optional

- DECISION Prefer a status/output treatment for live-region announcements in the sheets and use the corresponding secondary or destructive button style for pending examples where the original control uses it. The generator currently gives all pending examples the primary style and renders most other feedback through one callout helper (`tools/build.py:308–316`).
- DECISION Update the static limits in `README.md:47–49` to describe the native modal behavior once N01 is corrected. That paragraph still describes the previous dialog behavior.

FACT: Verification was confined to the supplied files, static HTML parsing, URL resolution and inspection of CSS and native HTML behavior. No browser rendering, viewport, keyboard or assistive technology runs were performed. No app changes, builds or repository gates were run.

## Final block

VERDICT: CHANGES REQUIRED

- **Client** — C01–C05, C07, C10–C11, C15–C16.
- **Learning** — L01–L06.
- **Admin** — A01–A04, A06–A15.
- **Teach** — T01–T03.
- **Shared rules** — R01, R04.
- **New major** — N01, closed native dialogs stay visible because of the shared display rule.

The 53 scored round-one findings are 17 resolved, 35 partly resolved and 1 not resolved. Of the 44 round-one majors, 35 remain open. T04 was withdrawn in round one and is recorded above for completeness.
