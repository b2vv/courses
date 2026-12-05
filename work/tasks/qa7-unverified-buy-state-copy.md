# QA7 — buy/enrol with unverified email: confirm the after-press state (audit Р-036)

Found by the DP4 prototype UI audit (`design/prototype/AUDIT-2026-12-04.md`); direction proposed by the author 2026-12-05 and accepted by the owner («Suggest all», 2026-12-05). The prototype shows it marked «пропозиція аудиту».
Product today: the buy/enrol button stays active; the server refuses with `email_not_verified` after the press (`CourseView.tsx` `enrollErrorKey`, `purchase/ui/LockedLessonPanel.tsx:52`). Decision: keep the button active (verification state is not reliably known before the press).
Fix direction: verify the after-press copy names the next step (resend the verification email) in both locales; an e2e for the refusal path if absent.
Status: planned.
