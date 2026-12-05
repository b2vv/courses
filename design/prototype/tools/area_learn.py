"""Learning area: /learn, course entry, preview recovery, lesson page (SCREENS.md Part 2).

Round 3: every lesson in an outline has its own file, the player controls are links to the state they
produce, and the transcript, discussion and review blocks are generated per state, so each journey step
(submit, cancel, confirm, retry) lands on a visible outcome snapshot.
"""
import re

PLAY = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>'
PAUSE = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 5v14M16.5 5v14"/></svg>'
REPLAY = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.3-5.6M4 4.5v4h4"/></svg>'
VOL = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h4l5-4v13l-5-4H4z M16.5 9a4 4 0 0 1 0 6 M19 6.5a7.5 7.5 0 0 1 0 11"/></svg>'
VOL_OFF = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h4l5-4v13l-5-4H4z M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg>'
GEAR = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>'
PIP = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><rect x="12" y="11" width="7" height="6" rx="1"/></svg>'
FS = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'
FS_EXIT = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'
STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.85 5.78 6.37.93-4.61 4.49 1.09 6.35L12 17.35l-5.7 3 1.09-6.35-4.61-4.49 6.37-.93z"/></svg>'

# ---------------------------------------------------------------- demo courses (each lesson has a file)
GO = {
    'title': 'Go: конкурентність без болю',
    'modules': [('01 · Основи конкурентності', [('1.1', 'Горутини і планувальник Go'), ('1.2', 'Канали: буферизовані й небуферизовані'), ('1.3', 'select і таймаути')]),
                ('02 · Контекст і скасування', [('2.1', 'Пакет context на практиці'), ('2.2', 'Graceful shutdown HTTP-сервера')]),
                ('03 · Патерни', [('3.1', 'Worker pool'), ('3.2', 'Pipeline і fan-out/fan-in'), ('3.3', 'Пошук гонок даних з -race')])],
    'watched': {'1.1', '1.3', '2.2'},  # 3 of 8 = 38 % (review chip, admin learner); continue lesson 1.2
    'preview': {'1.1', '2.2'},
    'member': {'1.1': 'lesson.html', '1.2': 'lesson--l12.html', '1.3': 'lesson--l13.html', '2.1': 'lesson--l21.html',
               '2.2': 'lesson--l22.html', '3.1': 'lesson--l31.html', '3.2': 'lesson--l32.html', '3.3': 'lesson--l33.html'},
    'nonmember': {'1.1': 'lesson--preview.html', '2.2': 'lesson--preview-22.html', '1.2': 'lesson--locked.html',
                  '1.3': 'lesson--locked-13.html', '2.1': 'lesson--locked-21.html', '3.1': 'lesson--locked-31.html',
                  '3.2': 'lesson--locked-32.html', '3.3': 'lesson--locked-33.html'},
    'dur': {'1.1': '11:30', '1.2': '9:40', '1.3': '8:15', '2.1': '12:05', '2.2': '10:20', '3.1': '14:10', '3.2': '13:25', '3.3': '7:50'},
}
REACT = {  # same programme as the catalog / course page (11 lessons, 4 + 4 + 3)
    'title': 'React: доступні інтерфейси',
    'modules': [('01 · Семантика', [('1.1', 'Заголовки й орієнтири'), ('1.2', 'Кнопки й посилання'), ('1.3', 'Списки й таблиці'), ('1.4', 'Зображення й підписи')]),
                ('02 · Фокус і клавіатура', [('2.1', 'Видимий фокус'), ('2.2', 'Порядок табуляції'), ('2.3', 'Діалоги'), ('2.4', 'Меню')]),
                ('03 · Форми', [('3.1', 'Підписи й підказки'), ('3.2', 'Помилки'), ('3.3', 'Перевірка в браузері')])],
    'watched': set(), 'preview': set(),
    'dur': {'1.1': '8:30', '1.2': '10:05', '1.3': '7:45', '1.4': '6:50', '2.1': '9:15', '2.2': '8:05', '2.3': '12:20', '2.4': '10:40',
            '3.1': '7:35', '3.2': '9:10', '3.3': '11:25'},
}
REACT['member'] = {c: ('lesson--react.html' if c == '1.1' else f'lesson--react-{c.replace(".", "")}.html') for _, ls in REACT['modules'] for c, _t in ls}
BACKEND = {  # same programme as the catalog / course page «Go: фундамент надійного бекенду» (14 lessons); 9 watched = 64 %
    'title': 'Go: фундамент надійного бекенду',
    'modules': [('01 · HTTP API', [('1.1', 'Маршрутизація і обробники'), ('1.2', 'Валідація запитів'), ('1.3', 'Коди помилок'), ('1.4', 'Middleware'), ('1.5', 'Тести обробників')]),
                ('02 · Домен і межі', [('2.1', 'Сутності й правила'), ('2.2', 'Порти й адаптери'), ('2.3', 'Транзакції'), ('2.4', 'Помилки домену')]),
                ('03 · PostgreSQL', [('3.1', 'Міграції'), ('3.2', 'Запити без ORM'), ('3.3', 'Тести з контейнером')]),
                ('04 · Перевірки', [('4.1', 'Інтеграційні тести'), ('4.2', 'CI-гейт')])],
    'watched': {'1.1', '1.2', '1.3', '1.4', '1.5', '2.1', '2.2', '2.3', '2.4'}, 'preview': set(),
    'dur': {'1.1': '9:50', '1.2': '11:10', '1.3': '8:40', '1.4': '10:15', '1.5': '12:30', '2.1': '9:05', '2.2': '13:20', '2.3': '13:40',
            '2.4': '8:55', '3.1': '10:45', '3.2': '12:10', '3.3': '14:05', '4.1': '11:35', '4.2': '9:25'},
}
BACKEND['member'] = {c: ('lesson--backend.html' if c == '3.1' else f'lesson--backend-{c.replace(".", "")}.html') for _, ls in BACKEND['modules'] for c, _t in ls}
SQL = {  # a paid course whose lessons are all open: the outline carries the buy button (SCREENS 2.5)
    'title': 'SQL для бекенд-розробника',
    'modules': [('01 · Запити', [('1.1', 'SELECT і фільтрація'), ('1.2', 'JOIN без болю')])],
    'watched': set(), 'preview': {'1.1', '1.2'},
    'buy': {'1.1': 'lesson--outline-buy.html', '1.2': 'lesson--outline-buy-12.html'},
    'dur': {'1.1': '7:20', '1.2': '9:05'},
}


def flat(course):
    return [(c, t) for _, ls in course['modules'] for c, t in ls]


def build():
    src = load_src('lesson').replace('href="#account"', 'href="../client/account.html"').replace(
        'href="#my-learning"', 'href="my-learning.html"')

    def sec(body, sid):
        m = re.search(r'\n      <section class="section[^"]*" aria-labelledby="' + sid + r'"[^>]*>.*?</section>\n', body, re.S)
        assert m, sid
        return m

    def replace_sec(body, sid, new):
        m = sec(body, sid)
        return body[:m.start()] + ('\n' + new + '\n' if new else '\n') + body[m.end():]

    PLAYER_RE = re.compile(r'<div class="player">.*?\n        </div>(?=\n        <nav class="lesson-bar")', re.S)
    BAR_RE = re.compile(r'<nav class="lesson-bar".*?</nav>', re.S)
    RAIL_RE = re.compile(r'<nav class="rail".*?</nav>', re.S)
    assert PLAYER_RE.search(src) and BAR_RE.search(src) and RAIL_RE.search(src)

    # ------------------------------------------------------------ player
    def scrub(pos, dur, val, mx, tip=None, buffered=None):
        pct = val / mx * 100 if mx else 0
        buf = buffered if buffered is not None else min(100.0, pct + 18)
        tip_html = (f'<span class="scrub-tip" style="inset-inline-start:{tip[1]}%" aria-hidden="true">{tip[0]}</span>' if tip else '')
        return (f'<div class="scrub">\n              <span>{pos}</span>\n              <span class="scrub-rail">{tip_html}'
                f'<input class="seek-rails" type="range" min="0" max="{mx}" value="{val}" step="1" aria-label="Позиція відтворення" '
                f'aria-valuetext="{pos} з {dur}" style="--played:{pct:.1f}%;--buffered:{buf:.1f}%"></span>\n              <span>{dur}</span>\n            </div>')

    def ctl(label, icon, href, links, extra='', cls='icon-btn'):
        if links and href:
            return f'<a class="{cls}" href="{href}" aria-label="{label}"{extra}>{icon}</a>'
        # a lesson without its own snapshot for this control: shown unavailable, the note under the player points to lesson 1.1
        return f'<button class="{cls}" type="button" aria-label="{label}"{extra} disabled>{icon}</button>'

    def chrome(play='paused', links=True, pos='4:12', dur='11:30', val=252, mx=690, muted=False, pip=False,
               fs=False, settings_open=False, idle=False, tip=None, buffered=None, own=None):
        """own = (paused file, playing file): a lesson other than the reference one — Play/Pause lead to its
        own two snapshots, the remaining controls are disabled (their states are shown on lesson 1.1)."""
        if play == 'starting':
            p = f'<button class="icon-btn" type="button" aria-label="Запускаємо…" disabled>{PLAY}</button>'
        elif play == 'playing':
            p = ctl('Пауза', PAUSE, own[0] if own else 'lesson.html', links or bool(own))
        else:
            p = ctl('Відтворити', PLAY, own[1] if own else 'lesson--playing.html', links or bool(own))
        m = (ctl('Увімкнути звук', VOL_OFF, 'lesson--playing.html', links, ' aria-pressed="true"' if not links else '') if muted else
             ctl('Вимкнути звук', VOL, 'lesson--muted.html', links, ' aria-pressed="false"' if not links else ''))
        s = (ctl('Налаштування', GEAR, 'lesson.html', links, ' aria-haspopup="menu" aria-expanded="true"') if settings_open else
             ctl('Налаштування', GEAR, 'lesson--settings.html', links, ' aria-haspopup="menu"'))
        pp = (ctl('Вийти з картинки в картинці', PIP, 'lesson--playing.html', links, cls='icon-btn pip') if pip else
              ctl('Картинка в картинці', PIP, 'lesson--pip.html', links, cls='icon-btn pip'))
        f = (ctl('Вийти з повноекранного режиму', FS_EXIT, 'lesson--playing.html', links) if fs else
             ctl('На весь екран', FS, 'lesson--fullscreen.html', links))
        return (f'<div class="player-chrome{" is-idle" if idle else ""}">\n            {scrub(pos, dur, val, mx, tip, buffered)}\n'
                f'            <div class="player-controls">\n              {p}\n              {m}\n'
                f'              <input class="volume" type="range" min="0" max="1" step="0.05" value="0.8" aria-label="Гучність">\n'
                f'              <span class="spacer"></span>\n              {s}\n              {pp}\n              {f}\n            </div>\n          </div>')

    def player(chrome_html='', overlay='', glyph=False, stage_link=None, cls=''):
        g = ('<span class="player-big" aria-hidden="true">' + PLAY.replace(' aria-hidden="true"', '') + '</span>') if glyph else ''
        sl = f'<a class="stage-link" href="{stage_link}" tabindex="-1" aria-hidden="true"></a>' if stage_link else ''
        return (f'<div class="player{(" " + cls) if cls else ""}">\n          <div class="player-stage" role="group" aria-label="Керування відео" tabindex="-1">{sl}{g}{overlay}</div>\n'
                f'          {chrome_html}\n        </div>')

    def set_player(body, html):
        assert PLAYER_RE.search(body)
        return PLAYER_RE.sub(lambda _m: html, body, count=1)

    def proposal(item, product):
        """A visible note on a state that departs from SCREENS.md because an audit item asked for it."""
        return f'<p class="proto-note muted small">Прототип: пропозиція аудиту {item} — у продукті {product}</p>'

    def note_after_bar(body, note):  # the note sits right under the player / video box and its lesson bar
        m = BAR_RE.search(body)
        assert m
        return body[:m.end()] + '\n        ' + note + body[m.end():]

    # ------------------------------------------------------------ outline and neighbours
    def files(course, mode):
        return course['buy'] if mode == 'buy' else course[mode]

    def outline(course, code, mode):
        fm = files(course, mode)
        lessons = flat(course)
        has_locked = mode == 'nonmember' and any(c not in course['preview'] for c, _ in lessons)
        head_extra = ''
        if mode == 'member':
            n, w = len(lessons), len(course['watched'])
            head_extra = (f' <span class="muted small num" aria-hidden="true">{w} / {n}</span>',
                          f'\n          <span class="progress" role="img" aria-label="Переглянуто {w} {"урок" if w % 10 == 1 and w % 100 != 11 else ("уроки" if 2 <= w % 10 <= 4 and not 12 <= w % 100 <= 14 else "уроків")} з {n}"><span style="inline-size: {w / n * 100:.1f}%"></span></span>')
        mods = []
        for mt, ls in course['modules']:
            lis = []
            for c, t in ls:
                locked = mode == 'nonmember' and c not in course['preview']
                dot = ' done' if (mode == 'member' and c in course['watched']) else (' is-locked' if locked else '')
                tags = []
                if mode == 'member' and c in course['watched']:
                    tags.append('<span class="chip chip-success">Переглянуто</span>')
                if locked:
                    tags.append('<span class="chip chip-neutral">Після покупки</span>')
                if has_locked and c in course['preview']:
                    tags.append('<span class="chip chip-outline">Відкритий урок</span>')
                cur = ''
                if c == code:
                    tags.append('<span class="chip">Поточний урок</span>')
                    cur = ' aria-current="page"'
                tg = f'<span class="tags">{"".join(tags)}</span>' if tags else ''
                lis.append(f'          <li><a class="outline-lesson" href="{fm[c]}"{cur}><span class="state-dot{dot}" aria-hidden="true"></span><span>{c} {t}{tg}</span></a></li>')
            mods.append(f'        <p class="outline-module">{mt}</p>\n        <ol>\n' + '\n'.join(lis) + '\n        </ol>')
        buy = ('        <div class="outline-buy"><a class="btn btn-primary btn-block" href="../client/order--sql.html">Купити курс</a></div>\n'
               if mode == 'buy' else '')
        h_num, h_bar = head_extra if head_extra else ('', '')
        return (f'<nav class="rail" id="course-outline" aria-labelledby="outline-h">\n      <div class="card outline">\n        <div class="outline-head">\n'
                f'          <h2 id="outline-h">Зміст курсу{h_num}</h2>{h_bar}\n        </div>\n{buy}' + '\n'.join(mods) + '\n      </div>\n    </nav>')

    def lesson_bar(course, code, mode):
        fm = files(course, mode)
        lessons = flat(course)
        i = [c for c, _ in lessons].index(code)

        def tag(c):
            return ('<span class="chip chip-neutral">Після покупки</span>' if mode == 'nonmember' and c not in course['preview'] else '')
        parts = []
        if i > 0:
            c, t = lessons[i - 1]
            parts.append(f'<a class="neighbour prev" href="{fm[c]}"><span aria-hidden="true">←</span><span class="sr-only">Попередній урок: </span>{t}{tag(c)}</a>')
        parts.append(f'<span class="muted lesson-count">Урок&nbsp;{code} з&nbsp;{len(lessons)}</span>')
        parts.append('<span class="grow"></span>')
        if i < len(lessons) - 1:
            c, t = lessons[i + 1]
            parts.append(f'<a class="neighbour next" href="{fm[c]}"><span class="sr-only">Наступний урок: </span>{t}{tag(c)} <span aria-hidden="true">→</span></a>')
        return '<nav class="lesson-bar" aria-label="Навігація уроками">\n          ' + '\n          '.join(parts) + '\n        </nav>'

    # ------------------------------------------------------------ transcript
    T_LINES = [('0:00', 'Сьогодні подивимося, як Go запускає горутини.'),
               ('0:42', 'Горутина не є потоком операційної системи.'),
               ('4:05', 'Коли горутина блокується на системному виклику, P передається іншому потоку.'),
               ('5:20', 'Тому один повільний виклик не зупиняє решту програми.')]
    T_DOCS = {'4:05': '<ul class="t-docs" aria-label="Матеріали репліки"><li><a href="https://go.dev/src/runtime/proc.go" target="_blank" rel="noopener">runtime/proc.go — планувальник<span class="sr-only"> (відкривається в новій вкладці)</span></a></li></ul>'}

    def at(t):  # the reference lesson playing from time t (a transcript line or a comment moment was chosen)
        return f'lesson--at-{t.replace(":", "")}.html'

    def t_lines(lines=T_LINES, plain=False, q='', docs=False, current='4:05', seek=True):
        out = []
        for t, text in lines:
            if q and q.lower() not in text.lower():
                continue
            shown = re.sub('(' + re.escape(q) + ')', r'<mark>\1</mark>', text, flags=re.I) if q else text
            cur = t == current and not q
            if plain:
                out.append(f'<li><div class="t-line t-plain{" is-current" if cur else ""}"><span class="t-time">{t}</span><span>{shown}</span></div></li>')
            else:
                ac = ' aria-current="true"' if cur else ''
                inner = f'<span class="t-time">{t}</span><span><span class="sr-only">Перейти до {t}. </span>{shown}</span>'
                line = (f'<a class="t-line" href="{at(t)}"{ac}>{inner}</a>' if seek else
                        f'<button class="t-line" type="button"{ac} disabled>{inner}</button>')
                out.append(f'<li>{line}{T_DOCS.get(t, "") if docs else ""}</li>')
        return out

    def t_section(inner_lines=None, q='', status='', warn='', follow=False, body=None, hint=True):
        if body is not None:
            inner = body
        else:
            value = f' value="{q}"' if q else ''
            fol = '\n          <a class="btn btn-secondary" href="lesson.html">Стежити за відтворенням</a>' if follow else ''
            lst = ('\n        <ol class="transcript-lines">\n          ' + '\n          '.join(inner_lines) + '\n        </ol>') if inner_lines else ''
            inner = (f'{warn}<div class="transcript-tools">\n          <form class="field" role="search" action="lesson--t-search.html">\n'
                     f'            <label for="t-search">Пошук у транскрипті</label>\n'
                     f'            <input class="input" id="t-search" type="search" placeholder="Слово або фраза"{value}{" aria-describedby=\"t-search-hint\"" if hint else ""}>\n'
                     + (f'            <p class="field-hint" id="t-search-hint">У прототипі пошук показує приклад для «горутин». Інший приклад: <a href="lesson--t-search-none.html">нічого не знайдено</a>.</p>\n' if hint else '')
                     + f'          </form>{fol}\n        </div>'
                     f'{status}{lst}')
        return f'''      <section class="section measure" aria-labelledby="transcript-heading">
        <h2 id="transcript-heading">Транскрипт</h2>
        {inner}
      </section>'''

    # ------------------------------------------------------------ discussion
    def moment_html(t, seek=True):
        if seek == 'off':  # a lesson without per-moment snapshots: shown unavailable (note in the composer)
            return f'<button class="moment" type="button" disabled><span class="sr-only">Перейти до </span>{t}</button>'
        return (f'<a class="moment" href="{at(t)}"><span class="sr-only">Перейти до </span>{t}</a>' if seek else
                f'<span class="moment moment-plain">{t}</span>')

    def comment(av, who, date, body, *, moment=None, edited=False, acts='', after='', replies='', seek=True, cls='comment', cid=''):
        mh = moment_html(moment, seek) if moment else ''
        ed = '<span class="muted">змінено</span>' if edited else ''  # kept on one line with the date (Р-004)
        idattr = f' id="{cid}" tabindex="-1"' if cid else ''
        a = f'\n              <div class="comment-acts">{acts}</div>' if acts else ''
        return (f'<li class="{cls}"{idattr}>\n            <span class="avatar" aria-hidden="true">{av}</span>\n            <div class="comment-body">\n'
                f'              <div class="comment-head"><span class="who">{who}</span><span class="comment-date"><time class="muted" datetime="2026-12-02">{date}</time>{ed}</span>{mh}</div>\n'
                f'              {body}{a}{after}{replies}\n            </div>\n          </li>')

    def q(href, text, extra=''):
        if not href:  # a page that has no outcome snapshot for this action (secondary lessons)
            return f'<button class="btn btn-quiet" type="button" disabled>{text}</button>'
        return f'<a class="btn btn-quiet" href="{href}"{extra}>{text}</a>'

    def discussion(*, text='', moment=False, pending=False, error='', seek=True, own='normal', reply_open=False,
                   replied=False, reported=(), posted=False, more='button', refresh_error=False, links=True, empty=False,
                   after_composer='', count=None, mt='4:12'):
        L = (lambda h: h) if links else (lambda h: '')
        if not links and seek:
            seek = 'off'
        # composer
        ta_attrs = ' readonly' if pending else ''
        mom = ''
        if seek:
            if moment:
                mom = '<span class="chip chip-outline">Момент 4:12</span>' + q('lesson--d-typed.html', 'Прибрати момент')
            elif links:
                mom = q('lesson--d-moment.html', 'Додати момент 4:12')
            else:
                mom = f'<button class="btn btn-quiet" type="button" disabled>Додати момент {mt}</button>'
        if pending:
            submit = '<button class="btn btn-primary" type="submit" disabled><span class="spinner" aria-hidden="true"></span>Опублікувати</button>'
        else:
            submit = f'<button class="btn btn-primary" type="submit"{"" if text else " disabled"}>Опублікувати</button>'
        err = ('\n        ' + alert(error)) if error else ''
        # static limit: typing does not enable «Опублікувати»; the typed state is its own linked snapshot
        if links and not text and not pending:
            note = '\n        <p class="field-hint">Приклад: <a href="lesson--d-typed.html">введено коментар</a> — кнопка «Опублікувати» стає активною.</p>'
        elif not links:
            note = '\n        <p class="field-hint">Публікацію коментаря, момент і дії з коментарями показано на <a href="lesson--d-typed.html">уроці 1.1 курсу «Go: конкурентність без болю»</a>.</p>'
        else:
            note = ''
        composer = f'''<form class="composer" action="{"lesson--d-posted.html" if links else ""}">
          <span class="avatar" aria-hidden="true">ОК</span>
          <div class="composer-field">
            <label class="sr-only" for="comment">Коментар</label>
            <textarea class="textarea" id="comment" placeholder="Запитайте або поділіться думкою про цей урок"{ta_attrs}>{text}</textarea>
            <div class="composer-tools">
              {f'<div class="composer-moment">{mom}</div>' if mom else ''}
              {submit}
            </div>
          </div>
        </form>{note}{err}'''.replace(' action=""', '')
        n = count if count is not None else (5 if posted else 4) + (1 if replied else 0)
        head = f'<div class="section-head"><h2 id="discussion-h">Обговорення</h2><span class="muted small">{n} {"коментарі" if n in (2, 3, 4) else "коментарів"}</span></div>' if not empty else '<h2 id="discussion-h">Обговорення</h2>'
        if empty:
            return f'''      <section class="section measure" aria-labelledby="discussion-h">
        {head}
        {composer}
        {after_composer or '<p class="muted">Коментарів ще немає.</p>'}
      </section>'''
        # replies
        vk_acts = ('<button class="btn btn-quiet" type="button" disabled>Поскаржено</button>' if 'vk' in reported else
                   q(L('lesson--d-reported.html'), 'Поскаржитись'))
        vk = comment('ВК', 'Віктор Коваленко', '2 груд. 2026 р.', '<p>Бо з Go 1.14 планувальник витісняє горутини асинхронно: довгий цикл без викликів функцій більше не блокує інших.</p>', acts=vk_acts)
        own_text = 'Дякую! А як подивитися, скільки потоків ОС реально використовує програма?'
        if own == 'edit':
            own_li = comment('ОК', 'Олена Ковальчук', '2 груд. 2026 р.', f'''<form class="inline-form" action="lesson.html"><label class="sr-only" for="edit">Коментар</label><textarea class="textarea" id="edit">{own_text}</textarea><div class="actions"><button class="btn btn-primary" type="submit">Зберегти</button><a class="btn btn-secondary" href="lesson.html">Закрити</a></div></form>''', edited=True)
        elif own == 'confirm':
            own_li = comment('ОК', 'Олена Ковальчук', '2 груд. 2026 р.', f'<p>{own_text}</p>', edited=True,
                             acts='<button class="btn btn-quiet" type="button" disabled>Змінити</button><button class="btn btn-quiet" type="button" disabled>Видалити</button>',
                             after='''
              <div class="confirm-inline" role="group" aria-label="Підтвердження">
                <span>Видалити коментар?</span>
                <a class="btn btn-danger" href="lesson--d-removed.html">Видалити</a>
                <a class="btn btn-secondary" href="lesson.html" autofocus>Скасувати</a>
              </div>''')
        elif own == 'removing':
            own_li = comment('ОК', 'Олена Ковальчук', '2 груд. 2026 р.', f'<p>{own_text}</p>', edited=True,
                             acts='<button class="btn btn-quiet" type="button" disabled>Змінити</button><button class="btn btn-quiet" type="button" disabled><span class="spinner" aria-hidden="true"></span>Видалити</button>')
        elif own == 'removed':
            own_li = comment('ОК', 'Олена Ковальчук', '2 груд. 2026 р.', '<p class="muted"><i>Коментар видалено</i></p>')
        else:
            own_li = comment('ОК', 'Олена Ковальчук', '2 груд. 2026 р.', f'<p>{own_text}</p>', edited=True,
                             acts=q(L('lesson--d-edit.html'), 'Змінити') + q(L('lesson--d-remove.html'), 'Видалити'))
        new_reply = ''
        if replied:
            new_reply = '\n                ' + comment('ОК', 'Олена Ковальчук', '4 груд. 2026 р.', '<p>Тобто з Go 1.14 <code>Gosched()</code> потрібен хіба що в тестах планувальника?</p>',
                                                       acts=q('lesson--d-edit.html', 'Змінити') + q('lesson--d-remove.html', 'Видалити'), cid='new-comment')
        replies = f'\n              <ul class="replies">\n                {vk}\n                {own_li}{new_reply}\n              </ul>'
        root_acts = ((q('lesson.html', 'Відповісти', ' aria-expanded="true"') if reply_open else q(L('lesson--d-reply.html'), 'Відповісти')) +
                     ('<button class="btn btn-quiet" type="button" disabled>Поскаржено</button>' if 'root' in reported else q(L('lesson--d-reported-root.html'), 'Поскаржитись')))
        reply_form = ('\n              <form class="inline-form" action="lesson--d-replied.html"><label class="sr-only" for="reply">Відповідь</label>'
                      '<textarea class="textarea" id="reply">Тобто з Go 1.14 <code>Gosched()</code> потрібен хіба що в тестах планувальника?</textarea>'
                      '<div class="actions"><button class="btn btn-primary" type="submit">Надіслати</button></div></form>').replace('<code>', '').replace('</code>', '') if reply_open else ''
        root1 = comment('АМ', 'Андрій Мельник', '2 груд. 2026 р.', '<p>Чому <code>runtime.Gosched()</code> майже ніколи не потрібен у сучасному Go? У старих прикладах він трапляється часто.</p>',
                        moment='3:05', seek=seek, acts=root_acts, after=reply_form, replies=replies)
        tomb = comment('—', 'Колишній учасник', '1 груд. 2026 р.', '<p class="muted"><i>Коментар видалено</i></p>').replace('datetime="2026-12-02"', 'datetime="2026-12-01"')
        new_root = ''
        if posted:
            new_root = comment('ОК', 'Олена Ковальчук', '4 груд. 2026 р.', '<p>На 4:12 не зовсім зрозуміло, чому P передається іншому потоку.</p>', moment='4:12', seek=seek,
                               acts=q('lesson--d-edit.html', 'Змінити') + q('lesson--d-remove.html', 'Видалити'), cid='new-comment') + '\n          '
        extra = ''
        if more in ('loaded', 'error'):
            extra = ('\n          ' + comment('ДС', 'Дмитро Савчук', '28 лист. 2026 р.', '<p>Чи можна обмежити кількість потоків ОС, які створює рантайм під час блокувальних викликів?</p>',
                                         moment='4:40', seek=seek, acts=q('lesson--d-reply.html', 'Відповісти') + q('lesson--d-reported-root.html', 'Поскаржитись')).replace('datetime="2026-12-02"', 'datetime="2026-11-28"') +
                     '\n          ' + comment('ІБ', 'Ірина Бондар', '27 лист. 2026 р.', '<p>Схема G-M-P нарешті стала зрозумілою, дякую за малюнок.</p>',
                                         acts=q('lesson--d-reply.html', 'Відповісти') + q('lesson--d-reported-root.html', 'Поскаржитись')).replace('datetime="2026-12-02"', 'datetime="2026-11-27"')) if more == 'loaded' else ''
        if more == 'button':
            tail = '<div class="more-row"><a class="btn btn-secondary" href="lesson--d-more.html">Показати ще</a></div>' if links else ''
        elif more == 'error':
            tail = alert('Не вдалося завантажити інші коментарі.') + '<div class="more-row"><a class="btn btn-secondary" href="lesson--d-more.html">Спробувати ще раз</a></div>'
        else:
            tail = ''
        refresh = (alert('Обговорення не оновилось') + '<div><a class="btn btn-secondary" href="lesson.html">Спробувати ще раз</a></div>\n        ') if refresh_error else ''
        return f'''      <section class="section measure" aria-labelledby="discussion-h">
        {head}
        {composer}
        {after_composer}{refresh}<ul class="thread">
          {new_root}{root1}
          {tomb}{extra}
        </ul>
        {tail}
      </section>'''

    def set_disc(body, html):
        return replace_sec(body, 'discussion-h', html)

    # ------------------------------------------------------------ reviews
    def review_form(stars=4, text='Короткі уроки, але кожен закінчується задачею, яку справді хочеться запустити.', *,
                    pending=False, too_long=False, action='lesson--r-has.html', alert_html='', example='', note=''):
        radios = ''.join(f'<input type="radio" name="stars" id="s{i}" value="{i}"{" checked" if i == stars else ""}><label for="s{i}">{STAR}<span class="sr-only">{i} з 5</span></label>' for i in range(1, 6))
        val = f'<span class="rating-value" aria-hidden="true">{stars} з 5</span>' if stars else ''
        n = len(text.strip())
        valid = bool(stars) and 20 <= n <= 2000
        counter_cls = 'counter counter-over' if too_long else 'counter'
        sr = '<span class="sr-only" role="alert">Текст довший за 2000 символів</span>' if too_long else ''
        if pending:
            btn = '<button class="btn btn-primary" type="submit" disabled><span class="spinner" aria-hidden="true"></span>Зберегти</button>'
        else:
            btn = f'<button class="btn btn-primary" type="submit"{"" if valid else " disabled"}>Зберегти</button>'
        ml = '' if too_long else ' maxlength="2000"'
        ro = ' readonly' if pending else ''
        return f'''      <section class="section measure" aria-labelledby="own-review-h">
        <h2 id="own-review-h">Ваш відгук</h2>
        <form class="section review-form" action="{action}" style="gap: var(--space-4)">
          <fieldset class="rating">
            <legend>Оцінка</legend>
            <div class="rating-row">
              {radios}
              {val}
            </div>
          </fieldset>
          <div class="field">
            <label for="review-body">Текст відгуку</label>
            <textarea class="textarea" id="review-body" aria-describedby="review-hint"{ml}{ro}{" aria-invalid=\"true\"" if too_long else ""}>{text}</textarea>
            <div style="display:flex;gap:var(--space-3)"><span class="field-hint" id="review-hint">Мінімум 20 символів</span><span class="{counter_cls}">{n} / 2000</span></div>{sr}
          </div>{alert_html}
          <div>{btn}</div>{example}{note}
        </form>
      </section>'''

    def own_view(text='Короткі уроки, але кожен закінчується задачею, яку справді хочеться запустити.', stars=4, edited='3 груд. 2026 р.',
                 date=('2026-12-02', '2 груд. 2026 р.'), status=''):
        st = '★' * stars + f'<span class="off">{"★" * (5 - stars)}</span>' if stars < 5 else '★★★★★'
        return f'''      <section class="section measure" aria-labelledby="own-review-h">
        <h2 id="own-review-h">Ваш відгук</h2>
        <article class="card review-own">
          <div class="review-head"><span class="stars" aria-hidden="true">{st}</span><span class="sr-only">{stars} з 5</span><time class="muted small" datetime="{date[0]}">{date[1]}</time>{f'<span class="muted small">змінено {edited}</span>' if edited else ''}</div>
          <p>{text}</p>{status}
          <div class="review-foot"><span class="chip chip-neutral">пройдено 38 %</span><span class="end actions"><a class="btn btn-secondary" href="lesson--r-edit.html">Змінити</a><a class="btn btn-quiet" href="lesson--r-delete.html" data-opens-dialog>Видалити</a></span></div>
        </article>
      </section>'''

    def own_note(text):
        return f'''      <section class="section measure" aria-labelledby="own-review-h">
        <h2 id="own-review-h">Ваш відгук</h2>
        <p class="muted">{text}</p>
      </section>'''

    public_reviews = '''      <section class="section measure" aria-labelledby="reviews-h">
        <h2 id="reviews-h">Відгуки</h2>
        <p><a href="../client/course--buy.html#reviews-heading">Читати відгуки на сторінці курсу</a></p>
      </section>'''
    no_reviews = '''      <section class="section measure" aria-labelledby="reviews-h">
        <h2 id="reviews-h">Відгуки</h2>
        <p class="muted">Інших відгуків ще немає</p>
      </section>'''

    # ------------------------------------------------------------ locked panel
    def locked_panel(price=True, pending=False, error=''):
        pr = '\n        <p class="price-big">1 890 ₴</p>' if price else ''
        if pending:
            b = '<button class="btn btn-primary" type="button" disabled><span class="spinner" aria-hidden="true"></span>Створюємо замовлення…</button>'
        elif not price:
            b = '<button class="btn btn-primary" type="button" disabled>Купити курс</button>'
        else:
            b = '<a class="btn btn-primary" href="../client/order--pending.html">Купити курс</a>'
        er = ('\n        ' + alert(error)) if error else ''
        return f'''      <section class="section measure locked" aria-labelledby="locked-h">
        <span class="state-icon">{ICON['lock']}</span>
        <h2 id="locked-h">Урок після покупки</h2>
        <p class="muted">Цей урок відкриється після покупки курсу. Відкриті уроки можна дивитися вже зараз.</p>{pr}
        <div class="locked-action">{b}</div>{er}
      </section>'''

    # ------------------------------------------------------------ one lesson page
    VIDEO_RE = re.compile(r'\n      <section class="section" aria-labelledby="video-h".*?\n      </section>\n', re.S)

    def playing_file(f):
        return f[:-5] + '-playing.html'

    KEYS_RE = re.compile(r'<p class="muted small">У продукті клавіші.*?</p>', re.S)

    def page(course, code, mode, *, lock_kw=None, playing=False):
        title = dict(flat(course))[code]
        is_base = course is GO and code == '1.1' and mode == 'member'
        b = src.replace('<p class="course-name">Go: конкурентність без болю</p>', f'<p class="course-name">{course["title"]}</p>')
        b = b.replace('<h1>Горутини і планувальник Go</h1>', f'<h1>{title}</h1>')
        b = RAIL_RE.sub(lambda _m: outline(course, code, mode), b, count=1)
        bar = lesson_bar(course, code, mode)
        if mode == 'nonmember' and code not in course['preview']:
            # LockedLessonPanel only: no player, document, transcript, discussion or reviews (SCREENS 2.3)
            b = VIDEO_RE.sub(lambda _m: '\n' + locked_panel(**(lock_kw or {})) + '\n      ' + bar + '\n', b, count=1)
            for sid in ('materials-h', 'transcript-heading', 'discussion-h', 'own-review-h', 'reviews-h'):
                b = replace_sec(b, sid, '')
            return b
        b = BAR_RE.sub(lambda _m: bar, b, count=1)
        if is_base:
            b = set_player(b, player(chrome(), glyph=True, stage_link='lesson--playing.html'))
            b = replace_sec(b, 'transcript-heading', t_section(t_lines()))
            b = set_disc(b, discussion())
            return b
        # any other lesson: Play / Pause lead to this lesson's own two snapshots; the rest of the player,
        # transcript seeking and discussion writes are shown on the reference lesson 1.1 (note under the player)
        f = files(course, mode)[code]
        own = (f, playing_file(f))
        same_lesson = course is GO and code == '1.1'
        if same_lesson:
            pos = ('4:13', 253) if playing else ('4:12', 252)
            ch = chrome(play='playing' if playing else 'paused', links=False, own=own, pos=pos[0], val=pos[1])
        else:
            d = course['dur'][code]
            pos = ('0:01', 1) if playing else ('0:00', 0)
            ch = chrome(play='playing' if playing else 'paused', links=False, own=own, pos=pos[0], dur=d, val=pos[1], mx=600)
        b = set_player(b, player(ch, glyph=not playing, stage_link=own[0] if playing else own[1]))
        b = b.replace(KEYS_RE.search(b).group(0),
                      '<p class="muted small">У продукті клавіші працюють, коли фокус на кадрі (його ставить клацання по відео). '
                      'Тут відтворення й пауза цього уроку показані окремими сторінками; звук, налаштування, картинка в картинці, повний екран, '
                      'перехід за реплікою транскрипту та дії в обговоренні недоступні в прототипі на цьому уроці — їх показано окремими станами на '
                      '<a href="lesson.html">уроці 1.1 курсу «Go: конкурентність без болю»</a>.</p>')
        search_off = ('<input class="input" id="t-search" type="search" placeholder="Слово або фраза" disabled aria-describedby="t-search-hint">\n'
                      '            <p class="field-hint" id="t-search-hint">Пошук у транскрипті показано на <a href="lesson--t-search.html">уроці 1.1</a>.</p>')
        if same_lesson:
            tr = t_section(t_lines(seek=False), hint=False)
        elif course is GO and code == '1.2':
            b = replace_sec(b, 'materials-h', '''      <section class="section measure" aria-labelledby="materials-h">
        <h2 id="materials-h">Матеріали уроку</h2>
        <div class="prose">
          <p>Небуферизований канал передає значення лише тоді, коли відправник і отримувач зустрілися. Буферизований приймає до&nbsp;<code>cap</code> значень без отримувача.</p>
          <div class="task">
            <span class="task-label">Завдання</span>
            <p>Перепишіть приклад із&nbsp;<code>make(chan int)</code> на&nbsp;<code>make(chan&nbsp;int,&nbsp;3)</code> і поясніть, чому програма більше не блокується.</p>
          </div>
        </div>
      </section>''')
            tr = t_section(t_lines([('0:00', 'Канал — це труба між горутинами.'), ('1:30', 'Відправлення в небуферизований канал чекає на отримувача.'), ('3:10', 'Буфер дозволяє відправнику йти далі, поки є місце.')],
                                   current='0:01' if playing else '0:00', seek=False), hint=False)
            if playing:
                tr = tr.replace('<button class="t-line" type="button" disabled><span class="t-time">0:00', '<button class="t-line" type="button" aria-current="true" disabled><span class="t-time">0:00')
        else:
            b = replace_sec(b, 'materials-h', '')
            tr = t_section(body='<p class="muted">У цього уроку ще немає транскрипту.</p>')
        tr = tr.replace('<input class="input" id="t-search" type="search" placeholder="Слово або фраза">', search_off)
        tr = tr.replace(' action="lesson--t-search.html"', '')
        b = replace_sec(b, 'transcript-heading', tr)
        b = set_disc(b, discussion(links=False) if same_lesson else discussion(empty=True, links=False, mt=pos[0]))
        # the course review is the same on every lesson; its save journey is shown on lesson 1.1
        rv_note = '\n          <p class="field-hint">Збереження відгуку показано на <a href="lesson--r-has.html">уроці 1.1</a>.</p>'
        b = replace_sec(b, 'own-review-h', review_form(note=rv_note).replace(' action="lesson--r-has.html"', '').replace(
            '<button class="btn btn-primary" type="submit">Зберегти</button>', '<button class="btn btn-primary" type="submit" disabled>Зберегти</button>'))
        if mode in ('nonmember', 'buy'):
            b = replace_sec(b, 'own-review-h', own_note('Відгук можна залишити після покупки курсу'))
            b = replace_sec(b, 'reviews-h', public_reviews if course is GO else no_reviews)
        if course is REACT:
            b = replace_sec(b, 'own-review-h', own_note('Почніть проходити курс, щоб залишити відгук'))
            b = replace_sec(b, 'reviews-h', no_reviews)
        return b

    def lesson_title(course, code):
        return f'{dict(flat(course))[code]} · {course["title"]} — CourseForge'

    base = page(GO, '1.1', 'member')

    def with_player(body=None, **kw):
        cls = kw.pop('cls', '')
        overlay = kw.pop('overlay', '')
        glyph = kw.pop('glyph', False)
        stage_link = kw.pop('stage_link', None)
        chrome_on = kw.pop('chrome_on', True)
        c = chrome(**kw) if chrome_on else ''
        return set_player(body or base, player(c, overlay=overlay, glyph=glyph, stage_link=stage_link, cls=cls))

    def player_error(text, retry='Почати перегляд знову'):
        return f'<div class="player-msg" role="alert"><p>{text}</p><a class="btn btn-secondary" href="lesson--starting.html">{retry}</a></div>'

    spinner = '<span class="player-spinner" role="status"><span class="sr-only">Завантаження</span></span>'

    def denied_body():
        """Р-056 (owner 2026-12-05): access stopped — the comment field and the review form are shown unavailable."""
        reason = '<p class="muted small form-reason" id="{rid}">Курс недоступний — коментувати й писати відгуки не можна.</p>'
        b = with_player(chrome_on=False, overlay=player_error('Перегляд зупинено. Курс більше недоступний.'))
        # only the composer is unavailable; the thread, its actions and pagination stay as in the normal lesson
        disc = discussion()
        off = discussion(links=False)
        comp = lambda h: re.search(r'<form class="composer".*?</form>', h, flags=re.S)
        disc = disc[:comp(disc).start()] + comp(off).group(0) + disc[comp(disc).end():]
        disc = re.sub(r'\n        <p class="field-hint">Приклад: <a href="lesson--d-typed.html">.*?</p>', lambda _m: '', disc, count=1, flags=re.S)
        disc = disc.replace('<textarea class="textarea" id="comment"', '<textarea class="textarea" id="comment" disabled aria-describedby="disc-reason"')
        disc = re.sub(r'\n        <p class="field-hint">Публікацію коментаря.*?</p>', lambda _m: '', disc, count=1, flags=re.S)
        disc = disc.replace('<form class="composer"', reason.format(rid='disc-reason') + '\n        <form class="composer"', 1)
        disc = disc.replace('</form>', '</form>\n        ' + proposal('Р-056', 'поле коментаря тут лишається активним, а публікація відхиляється лише після надсилання; решта обговорення показана як звичайно.'), 1)
        rv = review_form().replace(' action="lesson--r-has.html"', '')
        rv = rv.replace('<input type="radio"', '<input type="radio" disabled').replace('<textarea class="textarea" id="review-body"', '<textarea class="textarea" id="review-body" disabled')
        rv = rv.replace('aria-describedby="review-hint"', 'aria-describedby="review-hint rv-reason"')
        rv = rv.replace('<button class="btn btn-primary" type="submit">Зберегти</button>', '<button class="btn btn-primary" type="submit" disabled>Зберегти</button>')
        rv = rv.replace('<form class="section review-form"', reason.format(rid='rv-reason') + '\n        <form class="section review-form"', 1)
        rv = rv.replace('</form>', '</form>\n        ' + proposal('Р-056', 'форма відгуку тут лишається активною, а збереження відхиляється лише після надсилання.'), 1)
        b = set_disc(b, disc)
        return replace_sec(b, 'own-review-h', rv)

    def upnext(cancelled=False):
        cnt = '' if cancelled else '\n              <span class="upnext-count">Автоматично за 4 с</span>'
        second = ('<a class="btn btn-secondary on-media" href="lesson--playing.html">Переглянути знову</a>' if cancelled else
                  '<a class="btn btn-secondary on-media" href="lesson--upnext-cancelled.html">Скасувати</a>')
        return f'''<div class="upnext" role="group" aria-label="Наступний урок">
              <span class="upnext-eyebrow">Наступний урок</span>
              <b>Канали: буферизовані й небуферизовані</b>{cnt}
              <div class="actions"><a class="btn btn-primary" href="lesson--l12.html">Відтворити зараз</a>{second}</div>
            </div>'''

    def settings_menu(no_captions=False):
        audio = ('<button role="menuitemradio" aria-checked="false">Українська</button><button role="menuitemradio" aria-checked="true">English</button>' if no_captions else
                 '<button role="menuitemradio" aria-checked="true">Українська</button><button role="menuitemradio" aria-checked="false">English</button>')
        cap = ('<p class="menu-switch"><span>Субтитри<span class="sr-only">:</span></span><span class="menu-note">немає для цієї доріжки</span></p>' if no_captions else
               '<label class="menu-switch"><span>Субтитри</span><input type="checkbox" role="switch"></label>')
        return f'''<div class="player-menu card" role="menu" aria-label="Налаштування">
              <p class="menu-label">Швидкість</p>
              <div class="menu-radios" role="group" aria-label="Швидкість"><button role="menuitemradio" aria-checked="false">0.75×</button><button role="menuitemradio" aria-checked="true">1×</button><button role="menuitemradio" aria-checked="false">1.25×</button><button role="menuitemradio" aria-checked="false">1.5×</button><button role="menuitemradio" aria-checked="false">2×</button></div>
              <p class="menu-label">Якість</p>
              <div class="menu-radios menu-quality" role="group" aria-label="Якість"><button role="menuitemradio" aria-checked="true">Автоматично</button><button role="menuitemradio" aria-checked="false">1080p</button><button role="menuitemradio" aria-checked="false">720p</button><button role="menuitemradio" aria-checked="false">360p</button></div>
              <p class="menu-label">Аудіо</p>
              <div class="menu-radios" role="group" aria-label="Аудіо">{audio}</div>
              {cap}
              <label class="menu-switch"><span>Автовідтворення наступного</span><input type="checkbox" role="switch" checked></label>
            </div>'''

    playing_kw = dict(play='playing', stage_link='lesson.html')
    fs_layer = ('<div class="fs-layer" role="region" aria-label="Відео на весь екран"><div class="lesson-col">' +
                player(chrome(play='playing', fs=True), stage_link='lesson.html') +
                '</div></div><script>document.querySelector(\'.page-part\').inert=true;</script>')
    pip_window = ('<p class="pip-note">Відео відтворюється в окремому вікні «картинка в картинці»</p>'
                  '<span class="pip-window" aria-hidden="true"></span>')

    # video / document / gate
    def video_msg(error=False):
        box = (error_state('Не вдалося підготувати відео.', 'Матеріали й обговорення уроку нижче доступні. Можна перейти до наступного уроку й повернутися до цього пізніше.',
                           '<a class="btn btn-secondary" href="lesson--l12.html">Наступний урок</a>')
               if error else empty_state('Відео готується до перегляду.', '', '', icon='info'))
        b = PLAYER_RE.sub(lambda _m: box, base, count=1)
        if error:
            b = note_after_bar(b, proposal('Р-051', 'тут лише заголовок «Не вдалося підготувати відео.» без пояснення й без дії (SCREENS 2.3).'))
        return replace_sec(b, 'transcript-heading', '')

    doc_only = replace_sec(base, 'transcript-heading', '')
    doc_only = VIDEO_RE.sub(lambda _m: '\n      ' + BAR_RE.search(base).group(0) + '\n', doc_only, count=1)
    no_materials = replace_sec(video_msg(False), 'materials-h', '''      <section class="section measure" aria-labelledby="materials-h">
        <h2 id="materials-h">Матеріали уроку</h2>
        <p class="muted">Матеріали уроку ще готуються</p>
      </section>''')

    def gate(result='', pending=False):
        if pending:
            btn = '<button class="btn btn-primary" type="button" disabled><span class="spinner" aria-hidden="true"></span>Надсилаємо…</button>'
        else:
            btn = '<a class="btn btn-primary" href="lesson--email-gate-sent.html">Надіслати лист знову</a>'
        g = f'''<div class="gate">
          <span class="state-icon">{ICON['mail']}</span>
          <h3>Підтвердіть пошту, щоб дивитися</h3>
          <p class="muted">Надішліть лист повторно або відкрийте налаштування акаунта.</p>
          <div class="actions">{btn}<a class="btn btn-secondary" href="../client/account.html">Налаштування акаунта</a></div>{result}
        </div>'''
        return replace_sec(PLAYER_RE.sub(lambda _m: g, base, count=1), 'transcript-heading', '')

    sent = ('\n          <output class="callout callout-success" role="status">' + ICON['check'] +
            '<p>Запит прийнято. Якщо прийде новий лист, відкрийте посилання з нього. Якщо посилання не спрацює або листа немає кілька хвилин, перевірте спам і запросіть лист ще раз.</p></output>')
    session_ended = ('\n          <div class="callout callout-error" role="alert">' + ICON['alert'] +
                     '<p>Сеанс завершився. Увійдіть, щоб надіслати лист знову. <a href="../client/login.html">Увійти</a></p></div>')

    # transcript states
    def t_state(**kw):
        return replace_sec(base, 'transcript-heading', t_section(**kw))
    t_found = t_lines(q='горутин')
    t_search = t_state(inner_lines=t_found, q='горутин', status=f'\n        <p class="muted small" role="status">Знайдено реплік: {len(t_found)}</p>')
    t_search_none = t_state(inner_lines=[], q='мютекс', status='\n        <p class="muted small" role="status">Нічого не знайдено.</p>')
    t_plain = replace_sec(with_player(base, play='starting', overlay=spinner), 'transcript-heading', t_section(inner_lines=t_lines(plain=True)))
    t_plain = set_disc(t_plain, discussion(seek=False))
    t_docs = t_state(inner_lines=t_lines(docs=True))
    t_scrolled = t_state(inner_lines=t_lines(current=''), follow=True)
    t_stale = t_state(inner_lines=t_lines(), warn=alert('Відео замінили після того, як транскрипт заводили — часові мітки можуть не збігатися.', 'warning') + '\n        ')

    def transcript_only(inner):
        return replace_sec(base, 'transcript-heading', t_section(body=inner))

    def d(**kw):
        return set_disc(base, discussion(**kw))
    typed = 'На 4:12 не зовсім зрозуміло, чому P передається іншому потоку.'

    review_has = replace_sec(base, 'own-review-h', own_view())
    delete_dialog = dialog('Видалити відгук?', '<p class="muted">Цю дію не можна скасувати.</p><div class="dialog-actions"><button class="btn btn-secondary" type="button">Закрити</button><a class="btn btn-danger" href="lesson--r-deleted.html">Видалити</a></div>')
    long_text = ('Короткі уроки, але кожен закінчується задачею, яку справді хочеться запустити. ' * 26).strip()

    def r(html):
        return replace_sec(base, 'own-review-h', html)
    edited_text = 'Короткі уроки, але кожен закінчується задачею, яку справді хочеться запустити. Бракує лише розділу про профілювання.'
    corrected_text = 'Корисний курс: короткі уроки й задача після кожного.'
    saved_status = '\n          <p class="muted small status-line" role="status">' + ICON['check'] + 'Відгук збережено</p>'
    # static limit: choosing stars / typing does not enable «Зберегти»; the corrected form is its own snapshot
    corrected_link = '\n          <p class="field-hint">Приклад: <a href="lesson--r-corrected.html">оцінку обрано, текст виправлено</a> — кнопка «Зберегти» стає активною.</p>'

    T = {}  # file suffix -> title override (other lessons)

    # ---------------------------------------------------------------- groups of states
    main = [
        ('', 'Учасник · пауза', base),
        ('playing', 'Відтворення', with_player(**playing_kw)),
        ('playing-idle', 'Відтворення, панель прихована (2,5 с без руху)', with_player(idle=True, cls='is-idle', **playing_kw)),
        ('seek', 'Перемотування: буфер і час під вказівником', with_player(pos='6:30', val=390, buffered=78, tip=('8:05', 70), **playing_kw)),
        ('skip', 'Підказка −10', with_player(overlay='<span class="skip-hint" aria-hidden="true">−10</span>', **playing_kw)),
        ('skip-forward', 'Підказка +10', with_player(overlay='<span class="skip-hint skip-right" aria-hidden="true">+10</span>', **playing_kw)),
        ('starting', 'Запускаємо…', with_player(play='starting', overlay=spinner)),
        ('buffering', 'Буферизація', with_player(overlay=spinner, buffered=37, **playing_kw)),
        ('muted', 'Звук вимкнено', with_player(muted=True, **playing_kw)),
        ('pip', 'Картинка в картинці', note_after_bar(with_player(pip=True, cls='is-pip', overlay=pip_window, **playing_kw), proposal('Р-047', 'вікно «картинка в картинці» відкриває браузер окремо від сторінки; тут його намальовано в кадрі плеєра з підписом, щоб воно не закривало зміст курсу й шапку.'))),
        ('fullscreen', 'На весь екран', with_player(**playing_kw), {'after_main': fs_layer}),
        ('settings', 'Меню налаштувань', with_player(settings_open=True, overlay=settings_menu())),
        ('settings-no-captions', 'Налаштування: доріжка без субтитрів', with_player(settings_open=True, overlay=settings_menu(True))),
        ('upnext', 'Кінець · наступний урок', with_player(pos='11:30', val=690, overlay=upnext())),
        ('upnext-cancelled', 'Кінець · автоперехід скасовано', with_player(pos='11:30', val=690, overlay=upnext(True))),
        ('ended', 'Кінець · без наступного', with_player(pos='11:30', val=690, overlay='<a class="player-replay" href="lesson--playing.html">' + REPLAY + 'Переглянути знову</a>')),
        ('taken-over', 'Збій: інший пристрій', with_player(chrome_on=False, overlay=player_error('Відео відтворюється на іншому пристрої.'))),
        ('denied', 'Збій: доступ зупинено', denied_body()),
        ('unavailable', 'Збій: відео недоступне', note_after_bar(with_player(chrome_on=False, overlay=player_error('Відео зараз недоступне.', 'Спробувати знову')), proposal('Р-050', 'під «Відео зараз недоступне.» стоїть та сама кнопка «Почати перегляд знову», що й для інших збоїв перегляду (SCREENS 2.3).'))),
        ('processing', 'Відео готується', video_msg()),
        ('video-failed', 'Відео не підготовлено', video_msg(True)),
        ('document', 'Урок-документ без відео', doc_only),
        ('no-materials', 'Матеріали ще готуються', no_materials),
    ]
    from msgs import MSG  # noqa: PLC0415
    main.append(('messages', 'Усі повідомлення', '<div class="page-head"><h1>Урок: повідомлення</h1></div>' + messages(MSG['learn/lesson']),
                 {'title': 'Урок: повідомлення — CourseForge'}))
    transcript_g = [
        ('t-search', 'Пошук: знайдено 3 з 4', t_search),
        ('t-search-none', 'Пошук: нічого не знайдено', t_search_none),
        ('t-scrolled', 'Прокручено: «Стежити за відтворенням»', t_scrolled),
        ('t-plain', 'Перемотування ще недоступне: час — текст', t_plain),
        ('t-docs', 'Матеріали репліки', t_docs),
        ('t-stale', 'Транскрипт застарів', t_stale),
        ('t-loading', 'Завантаження', transcript_only('<p class="muted" role="status"><span class="spinner" aria-hidden="true"></span> Завантаження</p>')),
        ('t-error', 'Помилка', transcript_only(alert('Не вдалося завантажити транскрипт') + '<div><a class="btn btn-secondary" href="lesson.html">Спробувати ще раз</a></div>')),
        ('t-none', 'Немає транскрипту', transcript_only('<p class="muted">У цього уроку ще немає транскрипту.</p>')),
        ('t-none-track', 'Немає для доріжки', transcript_only('<p class="muted">Немає субтитрів для цієї доріжки</p>')),
    ]
    discussion_g = [
        ('d-moment', 'Чернетка з моментом', d(text=typed, moment=True)),
        ('d-typed', 'Чернетка без моменту', d(text=typed)),
        ('d-posting', 'Публікуємо', d(text=typed, moment=True, pending=True)),
        ('d-post-error', 'Не опубліковано, чернетку збережено', d(text=typed, moment=True, error='Сервіс недоступний. Спробуйте ще раз.')),
        ('d-posted', 'Опубліковано, поле очищено', d(posted=True)),
        ('d-reply', 'Відповідь: форма', d(reply_open=True)),
        ('d-replied', 'Відповідь надіслано', d(replied=True)),
        ('d-edit', 'Зміна коментаря', d(own='edit')),
        ('d-remove', 'Видалити коментар?', d(own='confirm')),
        ('d-removing', 'Видаляємо', d(own='removing')),
        ('d-removed', 'Коментар видалено', d(own='removed')),
        ('d-reported-root', 'Поскаржено (коментар)', d(reported=('root',))),
        ('d-reported', 'Поскаржено (відповідь)', d(reported=('vk',))),
        ('d-more', 'Показано ще', d(more='loaded', count=6)),
        ('d-more-error', 'Наступна сторінка: помилка', d(more='error')),
        ('d-refresh-error', 'Не оновилось, дані збережено', d(refresh_error=True)),
        ('d-loading', 'Завантаження', d(empty=True, after_composer='<p class="muted" role="status"><span class="spinner" aria-hidden="true"></span> Завантажуємо обговорення…</p>')),
        ('d-error', 'Помилка завантаження', d(empty=True, after_composer=alert('Сервіс недоступний. Спробуйте ще раз.') + '<div><a class="btn btn-secondary" href="lesson.html">Спробувати ще раз</a></div>')),
        ('d-empty', 'Порожньо', d(empty=True)),
        ('d-nonmember', 'Не учасник пише', d(text=typed, error='Щоб коментувати або скаржитися на коментарі, запишіться на курс.')),
        ('d-blocked', 'Учасника заблоковано', d(text=typed, error='Вас заблоковано в цьому курсі — коментування та скарги на коментарі недоступні.')),
    ]
    review_g = [
        ('r-has', 'Відгук збережено', review_has),
        ('r-edit', 'Зміна відгуку', r(review_form(5, edited_text, action='lesson--r-updated.html'))),
        ('r-updated', 'Зміну збережено: 5 зірок і нове речення', r(own_view(edited_text, 5, '4 груд. 2026 р.', status=saved_status))),
        ('r-invalid', 'Форма неповна: без оцінки, текст закороткий', r(review_form(0, 'Корисний курс', example=corrected_link))),
        ('r-corrected', 'Форму виправлено: оцінку обрано, текст достатній', r(review_form(4, corrected_text, action='lesson--r-created.html'))),
        ('r-created', 'Новий відгук збережено', r(own_view(corrected_text, 4, None, ('2026-12-04', '4 груд. 2026 р.'), status=saved_status))),
        ('r-too-long', 'Текст довший за 2000 символів', r(review_form(4, long_text, too_long=True, example='\n          <p class="field-hint">Приклад: <a href="lesson.html#own-review-h">текст скорочено</a> — кнопка «Зберегти» стає активною.</p>'))),
        ('r-saving', 'Зберігаємо зміну', r(review_form(5, edited_text, pending=True, action='lesson--r-updated.html'))),
        ('r-save-error', 'Зміну не збережено, дані лишились', r(review_form(5, edited_text, action='lesson--r-updated.html', alert_html='\n          ' + alert('Не вдалося зберегти, спробуйте ще')))),
        ('r-delete', 'Видалити відгук?', review_has, {'after_main': delete_dialog}),
        ('r-deleted', 'Відгук видалено: порожня форма', r(review_form(0, '', example=corrected_link))),
        ('r-refusal', 'Відгук ще не можна', r(own_note('Почніть проходити курс, щоб залишити відгук'))),
        ('r-load-error', 'Відгук не завантажено', r(f'''      <section class="section measure" aria-labelledby="own-review-h">
        <h2 id="own-review-h">Ваш відгук</h2>
        {alert('Не вдалося завантажити ваш відгук')}
        <div><a class="btn btn-secondary" href="lesson--r-has.html">Спробувати ще раз</a></div>
      </section>''')),
        ('r-list-empty', 'Інших відгуків немає', replace_sec(base, 'reviews-h', '''      <section class="section measure" aria-labelledby="reviews-h">
        <h2 id="reviews-h">Відгуки</h2>
        <p class="muted">Інших відгуків ще немає</p>
      </section>''')),
    ]
    def sfx(f):
        return f[len('lesson--'):-5]

    def pair(course, code, mode, label, **kw):
        """A lesson other than the reference one and its own playing snapshot (Play ↔ Pause)."""
        f = files(course, mode)[code]
        t = {'title': lesson_title(course, code)}
        return [(sfx(f), label, page(course, code, mode, **kw), t),
                (sfx(playing_file(f)), label + ': відтворення', page(course, code, mode, playing=True, **kw), dict(t))]

    # the global unverified-email banner, with the same two actions as on the client pages
    ebanner = ('<aside class="banner" aria-label="Підтвердження пошти" style="margin-block-end: var(--space-6)">' + ICON['mail'] +
               '<p>Підтвердіть пошту, щоб отримати доступ до відтворення уроків.</p><span class="banner-actions">'
               '<a class="btn btn-secondary" href="lesson--email-gate-sent.html">Надіслати лист знову</a>'
               '<a class="btn btn-quiet" href="lesson--email-gate-banner-closed.html">Закрити</a></span></aside>')
    access_g = (pair(GO, '1.1', 'nonmember', 'Відкритий урок 1.1, не учасник') + pair(GO, '2.2', 'nonmember', 'Відкритий урок 2.2, не учасник') +
                [('locked', 'Урок 1.2 після покупки', page(GO, '1.2', 'nonmember'), {'title': lesson_title(GO, '1.2')})])
    for c in ('1.3', '2.1', '3.1', '3.2', '3.3'):
        access_g.append((sfx(GO['nonmember'][c]), f'Урок {c} після покупки', page(GO, c, 'nonmember'), {'title': lesson_title(GO, c)}))
    access_g += [
        ('locked-no-price', 'Ціна невідома: «Купити курс» вимкнено', page(GO, '1.2', 'nonmember', lock_kw={'price': False}), {'title': lesson_title(GO, '1.2')}),
        ('locked-pending', 'Створюємо замовлення…', page(GO, '1.2', 'nonmember', lock_kw={'pending': True}), {'title': lesson_title(GO, '1.2')}),
        ('locked-error', 'Купівля не вдалася', page(GO, '1.2', 'nonmember', lock_kw={'error': 'Не вдалося зв’язатися з сервером. Спробуйте ще раз.'}), {'title': lesson_title(GO, '1.2')}),
    ]
    access_g += pair(SQL, '1.1', 'buy', 'SQL: купити з бічної колонки (усі уроки відкриті)') + pair(SQL, '1.2', 'buy', 'SQL: урок 1.2, курс з відкритими уроками')
    access_g += [
        ('email-gate', 'Пошту не підтверджено', ebanner + gate()),
        ('email-gate-sending', 'Пошта: надсилаємо', ebanner + gate(pending=True)),
        ('email-gate-sent', 'Пошта: запит прийнято', ebanner + gate(sent)),
        ('email-gate-session', 'Пошта: сеанс завершився', ebanner + gate(session_ended)),
        ('email-gate-banner-closed', 'Пошта: банер закрито, екран підтвердження лишається', gate()),
    ]
    go_g, react_g, backend_g = [], [], []
    for c in ('1.2', '1.3', '2.1', '2.2', '3.1', '3.2', '3.3'):
        go_g += pair(GO, c, 'member', f'Go · урок {c}')
    for c, _t in flat(REACT):
        react_g += pair(REACT, c, 'member', f'React · урок {c}')
    for c, _t in flat(BACKEND):
        backend_g += pair(BACKEND, c, 'member', f'Бекенд (обмежено) · урок {c}')
    # the reference lesson playing from a chosen transcript line or comment moment
    def secs(t):
        m_, s_ = t.split(':')
        return int(m_) * 60 + int(s_)

    def at_state(t):
        cur = max((lt for lt, _ in T_LINES if secs(lt) <= secs(t)), key=secs)
        body = with_player(play='playing', pos=t, val=secs(t), stage_link='lesson.html')
        return replace_sec(body, 'transcript-heading', t_section(t_lines(current=cur)))
    for t in [lt for lt, _ in T_LINES] + ['3:05', '4:12', '4:40']:
        transcript_g.append((f'at-{t.replace(":", "")}', f'Перехід до {t}: відтворення з цього місця', at_state(t)))

    groups = [('Урок', main), ('Урок · транскрипт', transcript_g), ('Урок · обговорення', discussion_g),
              ('Урок · відгуки', review_g), ('Урок · без доступу та пошта', access_g), ('Урок · інші уроки Go', go_g),
              ('Урок · курс React', react_g), ('Урок · курс бекенду (обмежено)', backend_g)]

    def fname(sfx):
        return 'learn/lesson.html' if not sfx else f'learn/lesson--{sfx}.html'
    heads = [(fname(g[1][0][0]), '» ' + g[0]) for g in groups]
    default_title = lesson_title(GO, '1.1')
    for gname, variants in groups:
        own = [(fname(v[0]), v[1]) for v in variants]
        others = [h for h in heads if h[0] not in dict(own)]
        states = own + others
        for v in variants:
            extra = dict(v[3]) if len(v) > 3 else {}
            t = extra.pop('title', None) or default_title
            write(fname(v[0]), t, v[2], screen=gname, states=states, area='learn', viewer='student', current='learn', group=gname, **extra)

    # --- my learning: each card leads to its own course (the continue lesson)
    def ml_card(title, href, state='active', progress=None, soon=False):
        blocked = ('<span class="chip chip-warning">Доступ обмежено</span><p class="muted small" role="status">Матеріали курсу доступні. Коментувати й писати відгуки не можна.</p><p class="muted small proto-note">Прототип: пропозиція аудиту Р-037 — у продукті тут «Доступ до контенту відкрито, участь в обговореннях обмежено».</p>' if state == 'blocked' else '')
        if soon:
            return f'<li class="card ml-card"><h2><a href="{href}">{title}</a></h2>{blocked}<span class="chip chip-neutral">Скоро буде</span></li>'
        body = (f'<div class="ml-foot"><div class="progress-row"><span class="small">Прогрес курсу</span><span class="small muted num">{progress}% пройдено</span></div>'
                f'<span class="progress" role="progressbar" aria-label="Прогрес курсу" aria-valuenow="{progress}" aria-valuemin="0" aria-valuemax="100"><span style="inline-size:{progress}%"></span></span>'
                f'<a class="btn btn-primary" href="{href}">{"Продовжити" if progress else "Почати"}<span class="sr-only">: {title}</span></a></div>')
        return f'<li class="card ml-card"><h2><a href="{href}">{title}</a></h2>{blocked}{body}</li>'
    head = '<div class="page-head"><h1>Моє навчання</h1></div>'
    cards = ('<ul class="course-grid ml-grid">' + ml_card(GO['title'], 'lesson--l12.html', progress=38) +
             ml_card(REACT['title'], 'lesson--react.html', progress=0) + ml_card(BACKEND['title'], 'lesson--backend.html', 'blocked', progress=64) +
             ml_card('Системний дизайн на практиці', 'course-entry.html', soon=True) + '</ul>')
    screen('learn/my-learning', 'Моє навчання', [
        ('', 'Курси', head + cards),
        ('empty', 'Ще немає курсів', head + empty_state('Курсів поки немає', 'Ви ще не записалися на жоден курс.', '<a class="btn btn-primary" href="../client/catalog.html">Переглянути курси</a>') +
         proposal('О-1', 'заголовок цієї картки «Моє навчання» — такий самий, як заголовок сторінки (SCREENS 2, «Моє навчання»).')),
        ('pending', 'Перевіряємо сеанс', head + '<div class="ml-pending">' + skeleton('Перевіряємо сеанс', 3) + '</div>'),
        ('error', 'Сеанс не перевірено', error_state('Не вдалося перевірити сеанс', 'Оновіть сторінку або спробуйте ще раз.', '<a class="btn btn-secondary" href="my-learning--error.html">Спробувати ще раз</a>', h='h1')),
    ], area='learn', viewer='student', current='learn', title='Моє навчання')

    # --- course entry / recovery / denied
    screen('learn/course-entry', 'Вхід у курс', [
        ('', 'Уроки ще готуються', status_page('', 'Системний дизайн на практиці', 'Уроки цього курсу ще готуються', '<a class="btn btn-primary" href="../client/catalog.html">Перейти до каталогу</a>')),
        ('empty', 'Навчання ще не відкрито', status_page('', 'Postgres: індекси й плани запитів', 'Відкритих уроків цього курсу для вас ще немає. Вони з’являться тут після відкриття навчального доступу.', '<a class="btn btn-primary" href="../client/catalog.html">Перейти до каталогу</a>', label='Вхід у курс') +
         proposal('Р-041', 'тут без назви курсу: заголовок «Ваше навчання» і текст «Курси з’являться тут після відкриття навчального доступу.» (SCREENS 2.1).')),
        ('denied', 'Немає доступу', empty_state('Немає доступу до курсу', 'Цей курс недоступний для вашого облікового запису.', '<a class="btn btn-primary" href="../client/catalog.html">Перейти до каталогу</a>', icon='lock', h='h1')),
        ('changed', 'Програма змінилася', '''<section class="status-page"><h1>Програма курсу змінилася</h1><p class="lede">Відкрийте безкоштовний урок із поточної програми.</p>
  <ul class="rule-list preview-list"><li><a href="lesson--preview.html">Горутини і планувальник Go · Основи конкурентності</a></li><li><a href="lesson--preview-22.html">Graceful shutdown HTTP-сервера · Контекст і скасування</a></li></ul>
  <div class="actions"><a class="btn btn-secondary" href="../client/course--buy.html">До сторінки курсу</a></div></section>'''),
        ('changed-none', 'Безкоштовних уроків немає', status_page('', 'Програма курсу змінилася', 'Зараз у курсі немає безкоштовних уроків', '<a class="btn btn-primary" href="../client/course--buy.html">До сторінки курсу</a>')),
        ('unavailable', 'Курс недоступний', status_page('', 'Курс більше недоступний', '', '<a class="btn btn-primary" href="../client/catalog.html">Перейти до каталогу</a>')),
    ], area='learn', viewer='student', current='learn', title='Навчання')
