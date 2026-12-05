# QA10 — course no longer available, yet review and comment forms look usable (audit Р-056)

Found by the DP4 prototype UI audit (`design/prototype/AUDIT-2026-12-04.md`); direction proposed by the author 2026-12-05 and accepted by the owner («Suggest all», 2026-12-05). The prototype shows it marked «пропозиція аудиту».
Product: when a lesson page reports the course is no longer available («Перегляд зупинено»), the discussion composer and «Ваш відгук» form below stay enabled; their submit would fail. Check the actual product state first (prototype page `learn/lesson--denied.html`).
Fix direction: render both as unavailable with one line of reason (or hide them); no dead submit.
Status: planned.
