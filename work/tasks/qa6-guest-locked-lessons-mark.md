# QA6 — guest sees locked program lessons as plain text (audit Р-035)

Found by the DP4 prototype UI audit (`design/prototype/AUDIT-2026-12-04.md`); direction proposed by the author 2026-12-05 and accepted by the owner («Suggest all», 2026-12-05). The prototype shows it marked «пропозиція аудиту».
Product today: `modules/catalog/ui/CourseView.tsx:141` links and labels only `isPreview` lessons; every other lesson is plain text, so a guest cannot tell it is closed.
Fix direction: a small lock mark (with an accessible name) on non-preview lessons in the program; no extra «Увійдіть» copy.
Status: planned.
