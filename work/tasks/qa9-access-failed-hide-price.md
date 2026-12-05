# QA9 — price shown while access is being checked or failed (audit Р-038)

Found by the DP4 prototype UI audit (`design/prototype/AUDIT-2026-12-04.md`); direction proposed by the author 2026-12-05 and accepted by the owner («Suggest all», 2026-12-05). The prototype shows it marked «пропозиція аудиту».
Product today: `CourseView.tsx` `checking` and `unavailable` branches render `{price}` under the title, so the price reads as current and buying as open.
Fix direction: drop the price in `checking` and `unavailable`; keep the title and the retry.
Status: planned.
