# QA8 — blocked member card does not say what is restricted (audit Р-037)

Found by the DP4 prototype UI audit (`design/prototype/AUDIT-2026-12-04.md`); direction proposed by the author 2026-12-05 and accepted by the owner («Suggest all», 2026-12-05). The prototype shows it marked «пропозиція аудиту».
Rule (unchanged, in code): a blocked member keeps content access but cannot communicate (`internal/contracts/access` `hasContentMembership` = active|blocked). Product today: `CourseView.tsx` member card shows `enrollment.blockedNote` above an active «Почати навчання».
Fix direction: keep the button active; reword the note in uk/en to «Матеріали курсу доступні. Коментувати й писати відгуки не можна».
Status: planned.
