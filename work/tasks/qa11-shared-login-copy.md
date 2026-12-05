# QA11 — the one sign-in page is labelled as the student cabinet (audit Р-091)

Found by the DP4 prototype UI audit (`design/prototype/AUDIT-2026-12-04.md`); direction proposed by the author 2026-12-05 and accepted by the owner («Suggest all», 2026-12-05). The prototype shows it marked «пропозиція аудиту».
Product: one `/login` route for every role (`frontend/src/routes/login.tsx`); an administrator who reset their own password lands on a page titled for students. Check the current product copy first.
Fix direction: role-neutral sign-in heading/copy in uk/en; no separate admin sign-in.
Status: planned.
