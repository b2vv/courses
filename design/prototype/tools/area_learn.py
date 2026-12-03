"""Learning area: /learn, course entry, preview recovery, lesson page (SCREENS.md Part 2)."""
import re

PLAY = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>'
PAUSE = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 5v14M16.5 5v14"/></svg>'
REPLAY = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.3-5.6M4 4.5v4h4"/></svg>'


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

    def sub_sec(body, sid, old, new):
        m = sec(body, sid)
        block = m.group(0)
        assert old in block, (sid, old[:40])
        return body[:m.start()] + block.replace(old, new) + body[m.end():]

    player_m = re.search(r'<div class="player">.*?\n        </div>\n        <nav class="lesson-bar"', src, re.S)
    assert player_m
    pm = player_m.group(0)
    chrome = pm[pm.index('<div class="player-chrome">'):pm.rindex('\n        </div>\n        <nav class="lesson-bar"')]

    def player(overlay='', glyph=True, playing=False, chrome_on=True):
        c = chrome if chrome_on else ''
        if playing:
            c = c.replace('aria-label="Відтворити">' + PLAY, 'aria-label="Пауза">' + PAUSE)
        g = '<span class="player-big" aria-hidden="true">' + PLAY.replace(' aria-hidden="true"', '') + '</span>' if glyph else ''
        return (f'<div class="player">\n          <div class="player-stage" role="group" aria-label="Керування відео" tabindex="-1">{g}{overlay}</div>\n          {c}\n'
                '        </div>\n        <nav class="lesson-bar"')

    def with_player(body, **kw):
        return body.replace(player_m.group(0), player(**kw))

    def player_error(text, retry=True):
        btn = '<button class="btn btn-secondary" type="button">Почати перегляд знову</button>' if retry else ''
        return f'<div class="player-msg" role="alert"><p>{text}</p>{btn}</div>'

    spinner = '<span class="player-spinner" role="status"><span class="sr-only">Завантаження</span></span>'
    upnext = '''<div class="upnext" role="group" aria-label="Наступний урок">
              <span class="upnext-eyebrow">Наступний урок</span>
              <b>Канали: буферизовані й небуферизовані</b>
              <span class="upnext-count">Автоматично за 4 с</span>
              <div class="actions"><button class="btn btn-primary" type="button">Відтворити зараз</button><button class="btn btn-secondary on-media" type="button">Скасувати</button></div>
            </div>'''
    settings = '''<div class="player-menu card" role="menu" aria-label="Налаштування">
              <p class="menu-label">Швидкість</p>
              <div class="menu-radios" role="group" aria-label="Швидкість"><button role="menuitemradio" aria-checked="false">0.75×</button><button role="menuitemradio" aria-checked="true">1×</button><button role="menuitemradio" aria-checked="false">1.25×</button><button role="menuitemradio" aria-checked="false">1.5×</button><button role="menuitemradio" aria-checked="false">2×</button></div>
              <p class="menu-label">Якість</p>
              <div class="menu-radios" role="group" aria-label="Якість"><button role="menuitemradio" aria-checked="true">Автоматично</button><button role="menuitemradio" aria-checked="false">1080p</button><button role="menuitemradio" aria-checked="false">720p</button><button role="menuitemradio" aria-checked="false">360p</button></div>
              <p class="menu-label">Аудіо</p>
              <div class="menu-radios" role="group" aria-label="Аудіо"><button role="menuitemradio" aria-checked="true">Українська</button><button role="menuitemradio" aria-checked="false">English</button></div>
              <label class="menu-switch"><span>Субтитри</span><input type="checkbox" role="switch"></label>
              <label class="menu-switch"><span>Автовідтворення наступного</span><input type="checkbox" role="switch" checked></label>
            </div>'''

    # --- lesson page states
    base = src
    locked_panel = '''      <section class="section measure locked" aria-labelledby="locked-h">
        <span class="state-icon">''' + ICON['lock'] + '''</span>
        <h2 id="locked-h">Урок після покупки</h2>
        <p class="muted">Цей урок відкриється після покупки курсу. Відкриті уроки можна дивитися вже зараз.</p>
        <p class="price-big">1 890 ₴</p>
        <div><a class="btn btn-primary" href="../client/order--pending.html">Купити курс</a></div>
      </section>'''
    locked_outline_src = (base.replace('<span class="chip chip-success">Переглянуто</span><span class="chip">Поточний урок</span>',
                                       '<span class="chip chip-outline">Відкритий урок</span>')
                          .replace('<a class="outline-lesson" href="lesson.html" aria-current="page"><span class="state-dot done"',
                                   '<a class="outline-lesson" href="lesson.html"><span class="state-dot"'))
    locked_outline = re.sub(r'(<a class="outline-lesson" href="lesson\.html"><span class="state-dot") aria-hidden="true"></span><span>(\d\.\d [^<]+)</span></a>',
                            r'\1 locked" aria-hidden="true"></span><span>\2<span class="tags"><span class="chip chip-neutral">Після покупки</span></span></span></a>', locked_outline_src)
    locked_outline = locked_outline.replace('<span class="progress" role="img" aria-label="Переглянуто 1 урок з 8"><span style="inline-size: 12.5%"></span></span>', '')
    locked_outline = locked_outline.replace('<span class="muted small num" aria-hidden="true">1 / 8</span>', '')
    # the current page on the locked variant is lesson 1.2
    locked = locked_outline.replace(
        '<a class="outline-lesson" href="lesson.html"><span class="state-dot locked" aria-hidden="true"></span><span>1.2 Канали: буферизовані й небуферизовані<span class="tags"><span class="chip chip-neutral">Після покупки</span></span></span></a>',
        '<a class="outline-lesson" href="lesson.html" aria-current="page"><span class="state-dot locked" aria-hidden="true"></span><span>1.2 Канали: буферизовані й небуферизовані<span class="tags"><span class="chip chip-neutral">Після покупки</span><span class="chip">Поточний урок</span></span></span></a>')
    locked = locked.replace('<h1>Горутини і планувальник Go</h1>', '<h1>Канали: буферизовані й небуферизовані</h1>')
    locked = re.sub(r'\n      <section class="section" aria-labelledby="video-h".*?</section>\n', '\n' + locked_panel + '\n', locked, flags=re.S)
    for sid in ('materials-h', 'transcript-heading', 'discussion-h', 'own-review-h', 'reviews-h'):
        locked = replace_sec(locked, sid, '')
    locked = locked.replace('</div>\n\n    <nav class="rail"', '''  <nav class="lesson-bar" aria-label="Навігація уроками"><a class="neighbour" href="lesson.html"><span aria-hidden="true">←</span><span class="sr-only">Попередній урок: </span> Горутини і планувальник Go</a><span class="grow"></span><a class="neighbour" href="lesson.html"><span class="sr-only">Наступний урок: </span>select і таймаути <span aria-hidden="true">→</span></a></nav>
    </div>

    <nav class="rail"''', 1)
    outline_buy = locked_outline_src.replace('<p class="outline-module">01 · Основи конкурентності</p>',
                                             '<div class="outline-buy"><a class="btn btn-primary btn-block" href="../client/order--pending.html">Купити курс</a></div><p class="outline-module">01 · Основи конкурентності</p>', 1)

    gate = '''<div class="gate">
          <span class="state-icon">''' + ICON['mail'] + '''</span>
          <h3>Підтвердіть пошту, щоб дивитися</h3>
          <p class="muted">Надішліть лист повторно або відкрийте налаштування акаунта.</p>
          <div class="actions"><button class="btn btn-primary" type="button">Надіслати лист знову</button><a class="btn btn-secondary" href="../client/account.html">Налаштування акаунта</a></div>
        </div>
        <nav class="lesson-bar"'''
    email_gate = replace_sec(base.replace(player_m.group(0), gate), 'transcript-heading', '')

    def video_msg(empty_text, error=False):
        box = error_state('Не вдалося підготувати відео.', '', '') if error else empty_state('Відео готується до перегляду.', '', '', icon='info')
        b = base.replace(player_m.group(0), box + '\n        <nav class="lesson-bar"')
        return replace_sec(b, 'transcript-heading', '')

    doc_only = replace_sec(base, 'transcript-heading', '')
    vm = re.search(r'\n      <section class="section" aria-labelledby="video-h".*?(<nav class="lesson-bar".*?</nav>).*?\n      </section>\n', doc_only, re.S)
    doc_only = doc_only.replace(vm.group(0), '\n      ' + vm.group(1) + '\n')
    no_materials = replace_sec(video_msg('', False), 'materials-h', '''      <section class="section measure" aria-labelledby="materials-h">
        <h2 id="materials-h">Матеріали уроку</h2>
        <p class="muted">Матеріали уроку ще готуються</p>
      </section>''')

    t_old = sec(base, 'transcript-heading').group(0)

    def transcript(inner):
        return replace_sec(base, 'transcript-heading', f'''      <section class="section measure" aria-labelledby="transcript-heading">
        <h2 id="transcript-heading">Транскрипт</h2>
        {inner}
      </section>''')

    t_search = base.replace('<input class="input" id="t-search" type="search" placeholder="Слово або фраза">',
                            '<input class="input" id="t-search" type="search" placeholder="Слово або фраза" value="потік">')
    t_search = sub_sec(t_search, 'transcript-heading', '<ol class="transcript-lines">',
                       '<p class="muted small" role="status">Знайдено реплік: 1</p>\n        <ol class="transcript-lines">')
    t_search = re.sub(r'(<ol class="transcript-lines">).*?(</ol>)',
                      r'\1<li><button class="t-line" type="button"><span class="t-time">0:42</span><span><span class="sr-only">Перейти до 0:42. </span>Горутина не є <mark>потоком</mark> операційної системи.</span></button></li>\2',
                      t_search, count=1, flags=re.S)
    t_stale = sub_sec(base, 'transcript-heading', '<div class="transcript-tools">',
                      alert('Відео замінили після того, як транскрипт заводили — часові мітки можуть не збігатися.', 'warning') + '\n        <div class="transcript-tools">')

    d_block = sec(base, 'discussion-h').group(0)

    def discussion(after_composer, keep_threads=True):
        b = base
        head_end = d_block.index('</form>') + len('</form>')
        new = d_block[:head_end] + '\n        ' + after_composer + ('\n' + d_block[head_end:].lstrip('\n') if keep_threads else '\n      </section>\n')
        return b.replace(d_block, new)

    disc_empty = discussion('<p class="muted">Коментарів ще немає.</p>', keep_threads=False)
    disc_loading = discussion('<p class="muted" role="status"><span class="spinner" aria-hidden="true"></span> Завантажуємо обговорення…</p>', keep_threads=False)
    disc_error = discussion(alert('Сервіс недоступний. Спробуйте ще раз.') + '<div><button class="btn btn-secondary" type="button">Спробувати ще раз</button></div>', keep_threads=False)
    disc_nonmember = discussion(alert('Щоб коментувати або скаржитися на коментарі, запишіться на курс.'))
    disc_blocked = discussion(alert('Вас заблоковано в цьому курсі — коментування та скарги на коментарі недоступні.'))
    disc_moment = base.replace('<button class="btn btn-quiet" type="button">Додати момент 4:12</button>',
                               '<span class="chip chip-outline">Момент 4:12</span><button class="btn btn-quiet" type="button">Прибрати момент</button>')
    disc_moment = disc_moment.replace('<textarea class="textarea" id="comment" placeholder="Запитайте або поділіться думкою про цей урок"></textarea>',
                                      '<textarea class="textarea" id="comment" placeholder="Запитайте або поділіться думкою про цей урок">На 4:12 не зовсім зрозуміло, чому P передається іншому потоку.</textarea>').replace(
        '<button class="btn btn-primary" type="submit" disabled>Опублікувати</button>', '<button class="btn btn-primary" type="submit">Опублікувати</button>')
    reply_form = '''<form class="inline-form" action="lesson.html"><label class="sr-only" for="reply">Відповідь</label><textarea class="textarea" id="reply"></textarea><div class="actions"><button class="btn btn-primary" type="submit">Надіслати</button></div></form>'''
    disc_reply = base.replace('<div class="comment-acts"><button class="btn btn-quiet" type="button">Відповісти</button><button class="btn btn-quiet" type="button">Поскаржитись</button></div>',
                              '<div class="comment-acts"><button class="btn btn-quiet" type="button" aria-expanded="true">Відповісти</button><button class="btn btn-quiet" type="button">Поскаржитись</button></div>' + reply_form, 1)
    edit_form = '''<form class="inline-form" action="lesson.html"><label class="sr-only" for="edit">Коментар</label><textarea class="textarea" id="edit">Дякую! А як подивитися, скільки потоків ОС реально використовує програма?</textarea><div class="actions"><button class="btn btn-primary" type="submit">Зберегти</button><button class="btn btn-secondary" type="button">Закрити</button></div></form>'''
    disc_edit = re.sub(r'<p>Дякую! А як подивитися, скільки потоків ОС реально використовує програма\?</p>\s*<div class="comment-acts">.*?</div>\s*<div class="confirm-inline".*?</div>',
                       edit_form, base, count=1, flags=re.S)
    disc_reported = base.replace('<div class="comment-acts"><button class="btn btn-quiet" type="button">Поскаржитись</button></div>',
                                 '<div class="comment-acts"><button class="btn btn-quiet" type="button" disabled>Поскаржено</button></div>', 1)

    own_view = '''      <section class="section measure" aria-labelledby="own-review-h">
        <h2 id="own-review-h">Ваш відгук</h2>
        <article class="card review-own">
          <div class="review-head"><span class="stars" aria-hidden="true">★★★★<span class="off">★</span></span><span class="sr-only">4 з 5</span><time class="muted small" datetime="2026-12-02">2 груд. 2026 р.</time><span class="muted small">змінено 3 груд. 2026 р.</span></div>
          <p>Короткі уроки, але кожен закінчується задачею, яку справді хочеться запустити.</p>
          <div class="review-foot"><span class="chip chip-neutral">пройдено 38 %</span><span class="end actions"><button class="btn btn-secondary" type="button">Змінити</button><button class="btn btn-quiet" type="button">Видалити</button></span></div>
        </article>
      </section>'''
    review_has = replace_sec(base, 'own-review-h', own_view)
    delete_dialog = dialog('Видалити відгук?', '<p class="muted">Цю дію не можна скасувати.</p><div class="dialog-actions"><button class="btn btn-secondary" type="button">Закрити</button><button class="btn btn-danger" type="button">Видалити</button></div>')
    review_refusal = replace_sec(base, 'own-review-h', '''      <section class="section measure" aria-labelledby="own-review-h">
        <h2 id="own-review-h">Ваш відгук</h2>
        <p class="muted">Почніть проходити курс, щоб залишити відгук</p>
      </section>''')
    review_save_err = sub_sec(base, 'own-review-h', '<div><button class="btn btn-primary" type="submit">Зберегти</button></div>',
                              alert('Не вдалося зберегти, спробуйте ще') + '\n          <div><button class="btn btn-primary" type="submit">Зберегти</button></div>')
    review_load_err = replace_sec(base, 'own-review-h', '''      <section class="section measure" aria-labelledby="own-review-h">
        <h2 id="own-review-h">Ваш відгук</h2>
        ''' + alert('Не вдалося завантажити ваш відгук') + '''
        <div><button class="btn btn-secondary" type="button">Спробувати ще раз</button></div>
      </section>''')
    preview_reviews = replace_sec(review_refusal.replace('Почніть проходити курс, щоб залишити відгук', 'Відгук можна залишити після покупки курсу'), 'reviews-h', '''      <section class="section measure" aria-labelledby="reviews-h">
        <h2 id="reviews-h">Відгуки</h2>
        <p><a href="../client/course.html#reviews-heading">Читати відгуки на сторінці курсу</a></p>
      </section>''')
    # a preview viewer sees the composer; the refusal appears only after a write (state «Не учасник пише»)
    preview_reviews = (preview_reviews.replace('<span class="chip chip-success">Переглянуто</span><span class="chip">Поточний урок</span>',
                                               '<span class="chip chip-outline">Відкритий урок</span><span class="chip">Поточний урок</span>'))
    preview_reviews = re.sub(r'(<a class="outline-lesson" href="lesson\.html"><span class="state-dot") aria-hidden="true"></span><span>(\d\.\d [^<]+)</span></a>',
                             r'\1 locked" aria-hidden="true"></span><span>\2<span class="tags"><span class="chip chip-neutral">Після покупки</span></span></span></a>', preview_reviews)
    reviews_empty = replace_sec(base, 'reviews-h', '''      <section class="section measure" aria-labelledby="reviews-h">
        <h2 id="reviews-h">Відгуки</h2>
        <p class="muted">Інших відгуків ще немає</p>
      </section>''')

    screen('learn/lesson', 'Урок', [
        ('', 'Учасник · пауза', base),
        ('playing', 'Відтворення', with_player(base, glyph=False, playing=True)),
        ('playing-idle', 'Відтворення, панель прихована', with_player(base, glyph=False, playing=True, chrome_on=False)),
        ('skip-forward', 'Підказка +10', with_player(base, glyph=False, playing=True, overlay='<span class="skip-hint skip-right" aria-hidden="true">+10</span>')),
        ('starting', 'Запускаємо…', with_player(base, glyph=False, overlay=spinner).replace('aria-label="Відтворити"><svg', 'aria-label="Запускаємо…" disabled><svg', 1)),
        ('buffering', 'Буферизація', with_player(base, glyph=False, playing=True, overlay=spinner)),
        ('skip', 'Підказка −10', with_player(base, glyph=False, playing=True, overlay='<span class="skip-hint" aria-hidden="true">−10</span>')),
        ('settings', 'Меню налаштувань', with_player(base, glyph=False, overlay=settings).replace('aria-label="Налаштування" aria-haspopup="menu"', 'aria-label="Налаштування" aria-haspopup="menu" aria-expanded="true"')),
        ('upnext', 'Кінець · наступний урок', with_player(base, glyph=False, overlay=upnext)),
        ('upnext-cancelled', 'Кінець · автоперехід скасовано', with_player(base, glyph=False, overlay=upnext.replace('<span class="upnext-count">Автоматично за 4 с</span>', '').replace('<button class="btn btn-secondary on-media" type="button">Скасувати</button>', '<button class="btn btn-secondary on-media" type="button">Переглянути знову</button>'))),
        ('ended', 'Кінець · без наступного', with_player(base, glyph=False, overlay='<button class="player-replay" type="button">' + REPLAY + 'Переглянути знову</button>')),
        ('taken-over', 'Збій: інший пристрій', with_player(base, glyph=False, chrome_on=False, overlay=player_error('Відео відтворюється на іншому пристрої.'))),
        ('denied', 'Збій: доступ зупинено', with_player(base, glyph=False, chrome_on=False, overlay=player_error('Перегляд зупинено. Курс більше недоступний.'))),
        ('unavailable', 'Збій: відео недоступне', with_player(base, glyph=False, chrome_on=False, overlay=player_error('Відео зараз недоступне.'))),
        ('processing', 'Відео готується', video_msg('')),
        ('video-failed', 'Відео не підготовлено', video_msg('', True)),
        ('document', 'Урок-документ без відео', doc_only),
        ('no-materials', 'Матеріали ще готуються', no_materials),
        ('locked', 'Платний урок без доступу', locked),
        ('preview', 'Відкритий урок, не учасник', preview_reviews),
        ('outline-buy', 'Купити з бічної колонки', outline_buy),
        ('email-gate', 'Пошту не підтверджено', email_gate, {'banner': True}),
        ('t-loading', 'Транскрипт: завантаження', transcript('<p class="muted" role="status"><span class="spinner" aria-hidden="true"></span> Завантаження</p>')),
        ('t-error', 'Транскрипт: помилка', transcript(alert('Не вдалося завантажити транскрипт') + '<div><button class="btn btn-secondary" type="button">Спробувати ще раз</button></div>')),
        ('t-none', 'Транскрипт: немає', transcript('<p class="muted">У цього уроку ще немає транскрипту.</p>')),
        ('t-none-track', 'Транскрипт: немає для доріжки', transcript('<p class="muted">Немає субтитрів для цієї доріжки</p>')),
        ('t-search', 'Транскрипт: пошук', t_search),
        ('t-stale', 'Транскрипт застарів', t_stale),
        ('d-loading', 'Обговорення: завантаження', disc_loading),
        ('d-error', 'Обговорення: помилка', disc_error),
        ('d-empty', 'Обговорення: порожньо', disc_empty),
        ('d-moment', 'Коментар із моментом', disc_moment),
        ('d-reply', 'Відповідь', disc_reply),
        ('d-edit', 'Зміна коментаря', disc_edit),
        ('d-reported', 'Поскаржено', disc_reported),
        ('d-nonmember', 'Не учасник пише', disc_nonmember),
        ('d-blocked', 'Учасника заблоковано', disc_blocked),
        ('r-has', 'Відгук залишено', review_has),
        ('r-delete', 'Видалити відгук', review_has, {'after_main': delete_dialog}),
        ('r-refusal', 'Відгук ще не можна', review_refusal),
        ('r-save-error', 'Відгук не збережено', review_save_err),
        ('r-load-error', 'Відгук не завантажено', review_load_err),
        ('r-list-empty', 'Інших відгуків немає', reviews_empty),
    ], area='learn', viewer='student', current='learn',
       title='Горутини і планувальник Go · Go: конкурентність без болю')

    # --- my learning
    def ml_card(title, state='active', progress=None, soon=False):
        blocked = ('<span class="chip chip-warning">Доступ обмежено</span><p class="muted small" role="status">Доступ до контенту відкрито, участь в обговореннях обмежено</p>' if state == 'blocked' else '')
        if soon:
            return f'<li class="card ml-card"><h2><a href="course-entry.html">{title}</a></h2>{blocked}<span class="chip chip-neutral">Скоро буде</span></li>'
        else:
            body = (f'<div class="progress-row"><span class="small">Прогрес курсу</span><span class="small muted num">{progress}% пройдено</span></div>'
                    f'<span class="progress" role="progressbar" aria-label="Прогрес курсу" aria-valuenow="{progress}" aria-valuemin="0" aria-valuemax="100"><span style="inline-size:{progress}%"></span></span>'
                    f'<a class="btn btn-primary" href="lesson.html">{"Продовжити" if progress else "Почати"}</a>')
        return f'<li class="card ml-card"><h2><a href="lesson.html">{title}</a></h2>{blocked}{body}</li>'
    head = '<div class="page-head"><h1>Моє навчання</h1></div>'
    cards = ('<ul class="course-grid ml-grid">' + ml_card('Go: конкурентність без болю', progress=38) +
             ml_card('React: доступні інтерфейси', progress=0) + ml_card('Go: фундамент надійного бекенду', 'blocked', progress=72) +
             ml_card('Системний дизайн на практиці', soon=True) + '</ul>')
    screen('learn/my-learning', 'Моє навчання', [
        ('', 'Курси', head + cards),
        ('empty', 'Ще немає курсів', head + empty_state('Моє навчання', 'Ви ще не записалися на жоден курс.', '<a class="btn btn-primary" href="../client/catalog.html">Переглянути курси</a>')),
        ('pending', 'Перевіряємо сеанс', skeleton('Перевіряємо сеанс', 3, h1='Моє навчання')),
        ('error', 'Сеанс не перевірено', error_state('Не вдалося перевірити сеанс', 'Оновіть сторінку або спробуйте ще раз.', '<a class="btn btn-secondary" href="my-learning--error.html">Спробувати ще раз</a>', h='h1')),
    ], area='learn', viewer='student', current='learn', title='Моє навчання')

    # --- course entry / recovery / denied
    screen('learn/course-entry', 'Вхід у курс', [
        ('', 'Уроки ще готуються', status_page('', 'Системний дизайн на практиці', 'Уроки цього курсу ще готуються', '<a class="btn btn-primary" href="../client/catalog.html">Перейти до каталогу</a>')),
        ('empty', 'Навчання ще не відкрито', empty_state('Ваше навчання', 'Курси з’являться тут після відкриття навчального доступу.', '<a class="btn btn-primary" href="../client/catalog.html">Перейти до каталогу</a>', h='h1')),
        ('denied', 'Немає доступу', empty_state('Немає доступу до курсу', 'Цей курс недоступний для вашого облікового запису.', '<a class="btn btn-primary" href="../client/catalog.html">Перейти до каталогу</a>', icon='lock', h='h1')),
        ('changed', 'Програма змінилася', '''<section class="status-page"><h1>Програма курсу змінилася</h1><p class="lede">Відкрийте безкоштовний урок із поточної програми.</p>
  <ul class="rule-list preview-list"><li><a href="lesson--preview.html">Горутини і планувальник Go · Основи конкурентності</a></li><li><a href="lesson--preview.html">Graceful shutdown HTTP-сервера · Контекст і скасування</a></li></ul>
  <div class="actions"><a class="btn btn-secondary" href="../client/course.html">До сторінки курсу</a></div></section>'''),
        ('changed-none', 'Безкоштовних уроків немає', status_page('', 'Програма курсу змінилася', 'Зараз у курсі немає безкоштовних уроків', '<a class="btn btn-secondary" href="../client/course.html">До сторінки курсу</a>')),
        ('unavailable', 'Курс недоступний', status_page('', 'Курс більше недоступний', '', '<a class="btn btn-primary" href="../client/catalog.html">Перейти до каталогу</a>')),
    ], area='learn', viewer='student', current='learn', title='Навчання')
