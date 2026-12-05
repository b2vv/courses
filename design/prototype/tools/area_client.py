"""Client area: home, catalog, course page, order, identity and account screens (SCREENS.md Part 1)."""
import re


def fix_links(body: str) -> str:
    return (body.replace('href="#login"', 'href="login.html"')
            .replace('href="#account"', 'href="../client/account.html"')
            .replace('href="#my-learning"', 'href="../learn/my-learning.html"'))


def build():
    spin = '<span class="spinner" aria-hidden="true"></span>'
    def banner(actions=None, result=''):
        actions = actions or ('<a class="btn btn-secondary" href="shell--banner-sent.html">Надіслати лист знову</a>'
                              '<a class="btn btn-quiet" href="shell--banner-closed.html">Закрити</a>')
        res = f'<div class="banner-result">{result}</div>' if result else ''
        return (f'<aside class="banner" aria-label="Підтвердження пошти">{ICON["mail"]}'
                f'<p>Підтвердіть пошту, щоб отримати доступ до відтворення уроків.</p><span class="banner-actions">{actions}</span>{res}</aside>')
    # ------------------------------------------------------------ home
    hero = '''<section class="home-hero" aria-labelledby="home-h">
  <div class="home-copy">
    <span class="chip chip-outline">Практичне навчання для розробників</span>
    <h1 id="home-h">Навички, <span class="keep">які працюють</span> у&nbsp;<em>production</em></h1>
    <p class="lede">Від першого рішення до надійної системи. Поглиблюйте знання архітектури, бекенду та інтерфейсів на практиці.</p>
    <div class="actions"><a class="btn btn-primary" href="catalog.html">Переглянути курси <span aria-hidden="true">↗</span></a><a class="btn btn-secondary" href="#values"><span aria-hidden="true">▶</span> Як влаштоване навчання</a></div>
    <dl class="facts" aria-label="Формат навчання"><div><dt>Підхід</dt><dd>Навчання через практику</dd></div><div><dt>Темп</dt><dd>Самостійний</dd></div></dl>
  </div>
  <div class="home-art" aria-hidden="true">
    <div class="card home-art-card"><span class="muted small">Урок 1.1</span><b>Горутини і планувальник Go</b><span class="progress"><span style="inline-size:38%"></span></span><span class="muted small">Демо-ілюстрація, не дані</span></div>
  </div>
</section>
<section class="values" id="values" aria-labelledby="values-h">
  <h2 id="values-h" class="sr-only">Що дає навчання</h2>
  <ul class="values-grid">
    <li><b>Практика</b><span class="muted">Рішення, які можна застосувати у роботі.</span></li>
    <li><b>Транскрипти</b><span class="muted">Текст уроку з пошуком і часовими мітками.</span></li>
    <li><b>Обговорення</b><span class="muted">Запитання й відповіді поруч із уроком.</span></li>
  </ul>
</section>'''
    # audit Р-020: the notice joins the banner as its result line (in the product it is a separate output, SCREENS Part 1 §1)
    notice_banner = banner(result='<p role="status"><b>Ми надіслали лист.</b></p>')
    notice_note = '<p class="proto-note muted small">Прототип: у продукті «Ми надіслали лист…» стоїть окремим повідомленням під банером (SCREENS, ч. 1 §1: «Ми надіслали лист. Підтвердіть пошту, щоб захистити обліковий запис.»); тут підтвердження відправки стоїть у банері за аудитом Р-020.</p>'
    screen('client/home', 'Головна', [
        ('', 'Головна', hero, {'title': 'CourseForge — навчання через практику'}),
        ('notice', 'Після реєстрації (?notice=verify-email)', notice_banner + notice_note + hero,
         {'title': 'CourseForge — навчання через практику', 'viewer': 'student'}),
    ])

    # ------------------------------------------------------------ catalog
    cat = fix_links(load_src('catalog')).replace('<button class="btn btn-primary" type="submit">Знайти</button>', '<input type="hidden" name="limit" value="20"><button class="btn btn-primary" type="submit">Знайти</button>').replace('<a class="btn btn-secondary" href="catalog.html">Наступна →</a>', '<a class="btn btn-secondary" href="catalog--page-2.html">Наступна →</a>')
    # static limit (README, 2026-12-04): a typed query does not change the results — the demo search is labelled
    q_in = '<input class="input" id="q" name="q" type="search" maxlength="100" placeholder="Назва або тема">'
    assert q_in in cat
    cat = cat.replace(q_in, q_in.replace('placeholder="Назва або тема">', 'placeholder="Назва або тема" aria-describedby="q-hint">') +
                      '\n          <p class="field-hint" id="q-hint">У прототипі пошук показує приклад для «go». Інший приклад: <a href="catalog--empty.html">запит без результатів</a>.</p>')
    head_end = cat.index('<ul class="course-grid">')
    head = cat[:head_end]
    loading_cards = '<ul class="course-grid" aria-hidden="true">' + ''.join(
        '<li class="card course-card"><span class="skeleton" style="inline-size:70%;block-size:1.4rem"></span>'
        '<span class="skeleton" style="inline-size:95%"></span><span class="skeleton" style="inline-size:60%"></span></li>' for _ in range(3)) + '</ul>'
    head_nocount = re.sub(r'<p class="muted small num">7 курсів</p>', '', head)
    kotlin_card = ('<li class="card course-card">\n      <h2><a href="course--kotlin.html">Kotlin: корутини для бекенду</a></h2>\n      <p class="summary">Структурована конкурентність, канали та тестування корутин.</p>\n'
                   '      <div class="card-foot">\n        <span class="price num">1 190 ₴</span>\n        <span class="muted">Новий курс · 7 уроків</span>\n'
                   '        <a class="more" href="course--kotlin.html" aria-label="Детальніше: Kotlin: корутини для бекенду">Детальніше</a>\n      </div>\n    </li>')
    cards = re.findall(r'<li class="card course-card">.*?</li>', cat[head_end:], re.S)
    card_title = lambda c: re.search(r'<h2><a [^>]*>(.*?)</a>', c).group(1)
    by_title = sorted(cards + [kotlin_card], key=card_title)
    head_sorted = head.replace('<option value="recent" selected>Спочатку нові</option>\n            <option value="title">За назвою</option>',
                               '<option value="recent">Спочатку нові</option>\n            <option value="title" selected>За назвою</option>')
    assert head_sorted != head
    pager = lambda rng, links: f'<nav class="pager" aria-label="Сторінки каталогу"><span class="muted num">{rng}</span><span class="pager-links">{links}</span></nav>'
    grid = lambda cs: '<ul class="course-grid">\n    ' + '\n    '.join(cs) + '\n  </ul>\n  '
    go_cards = [c for c in cards if card_title(c).startswith('Go:')]
    sort_js = "location.href=this.value==='title'?'catalog--sorted.html':'catalog.html'"
    assert sort_js in head

    def with_query(h, q, n_txt, stem):
        """The same head with a query kept: the sort select keeps it (SCREENS §2: change applies immediately, keeps typed text)."""
        sorted_ = 'value="title" selected' in h
        h = h.replace('placeholder="Назва або тема"', f'placeholder="Назва або тема" value="{q}"').replace('7 курсів', n_txt)
        h = h.replace(sort_js, f"location.href=this.value==='title'?'{stem}-sorted.html':'{stem}.html'")
        return h.replace('action="catalog--search.html"', 'action="catalog--search-sorted.html"') if sorted_ else h
    # on the sorted list a submitted query keeps the sort
    head_sorted = head_sorted.replace('action="catalog--search.html"', 'action="catalog--search-sorted.html"')
    head_search = with_query(head, 'go', '2 курси', 'catalog--search')
    head_search_sorted = with_query(head_sorted, 'go', '2 курси', 'catalog--search')
    head_empty = with_query(head, 'kubernetes', '0 курсів', 'catalog--empty')
    head_empty_sorted = with_query(head_sorted, 'kubernetes', '0 курсів', 'catalog--empty')
    empty_body = empty_state('Курсів не знайдено', 'Спробуйте інший запит або поверніться до всіх курсів.',
                             '<a class="btn btn-primary" href="catalog.html">Скинути пошук</a>', icon='search')
    screen('client/catalog', 'Каталог курсів', [
        ('', 'Список', cat),
        ('search', 'Пошук «go»: 2 курси', head_search + grid(go_cards)),
        ('search-sorted', 'Пошук «go» за назвою: запит збережено', head_search_sorted + grid(sorted(go_cards, key=card_title))),
        ('sorted', 'Сортування за назвою', head_sorted + grid(by_title[:6]) +
         pager('1–6 із 7', '<a class="btn btn-secondary" href="catalog--sorted-page-2.html">Наступна →</a>'), {}),
        ('sorted-page-2', 'За назвою, сторінка 2', head_sorted + grid(by_title[6:]) +
         pager('7–7 із 7', '<a class="btn btn-secondary" href="catalog--sorted.html">← Попередня</a>')),
        ('page-2', 'Сторінка 2', head + grid([kotlin_card]) + pager('7–7 із 7', '<a class="btn btn-secondary" href="catalog.html">← Попередня</a>')),
        ('loading', 'Завантаження', head_nocount.replace('<form class="search-row"', '<form class="search-row" inert') +
         '<p class="sr-only" role="status">Завантажуємо курси</p>' + loading_cards),
        ('error', 'Помилка', head_nocount + error_state('Не вдалося завантажити курси',
         'Перевірте з’єднання та спробуйте ще раз. Ваш запит збережено в адресі сторінки.',
         '<a class="btn btn-secondary" href="catalog--error.html">Спробувати ще раз</a>')),
        ('empty', 'Нічого не знайдено', head_empty + empty_body),
        ('empty-sorted', 'Нічого не знайдено, за назвою', head_empty_sorted + empty_body),
        ('past-end', 'Сторінка за межами списку', head + empty_state('На цій сторінці немає курсів',
         'Список коротший за цю сторінку. Перейдіть до останньої сторінки з курсами.',
         '<a class="btn btn-primary" href="catalog--page-2.html">До останньої сторінки</a>', icon='search')),
    ], current='catalog', title='Каталог курсів')

    # ------------------------------------------------------------ course page
    course = fix_links(load_src('course'))
    m = re.search(r'<div class="card decide">.*?</div>\n    </aside>', course, re.S)
    assert m

    def box(inner, page=None):
        page = page or course
        return page.replace(m.group(0), f'<div class="card decide">\n{inner}\n      </div>\n    </aside>')

    def plural(n, one, few, many):
        n10, n100 = n % 10, n % 100
        return one if n10 == 1 and n100 != 11 else (few if 2 <= n10 <= 4 and not 12 <= n100 <= 14 else many)

    price = '<p class="price-big">1 890 ₴</p>'
    facts = '''<ul class="decide-facts"><li>''' + ICON['check'] + '''8 уроків у 3 модулях</li><li>''' + ICON['check'] + '''Перший урок можна переглянути до покупки</li></ul>'''
    # member «Почати навчання» → /learn/<slug>: the course entry redirects to the continue lesson (SCREENS 2.1)
    # Олена's continue lesson in Go is 1.2 (learn: 3 of 8 watched, first unwatched 1.2 — same target as «Моє навчання»)
    learn_link = '<a class="btn btn-primary btn-block" href="../learn/lesson--l12.html">Почати навчання</a>'
    admin_learn_link = '<a class="btn btn-primary btn-block" href="../learn/lesson.html">Почати навчання</a>'
    report_btn = '<a class="btn btn-quiet btn-block" href="course--report.html" data-opens-dialog>Поскаржитися на викладача</a>'
    soon_block = '<span class="chip chip-neutral">Скоро буде</span><p class="muted small">Уроки ще готуються. Курс відкриється, щойно з’явиться перший урок.</p>'
    spin = '<span class="spinner" aria-hidden="true"></span>'

    # review cards: Олена (the demo student) wrote the first review; Андрій's and the former participant's can be reported
    rv_own_src = '<span class="who">Олена Ковальчук</span>'
    rv_andrii_foot = '<div class="review-foot"><span class="chip chip-neutral">пройдено 75 %</span></div>'
    rv_former_foot = '<div class="review-foot"><span class="chip chip-neutral">пройдено 100 %</span></div>\n          </li>\n        </ul>'
    assert rv_own_src in course and rv_andrii_foot in course and rv_former_foot in course
    report_link = lambda href: f'<a class="btn btn-quiet end" href="{href}">Поскаржитись</a>'

    def signed(body, andrii=None, own=True, target='course--review-reported.html'):
        """Reviews as a signed-in viewer sees them: «Ваш відгук» on the own card (no report),
        «Поскаржитись» on the others. andrii replaces the report control on Андрій's card (pending/sent/refused)."""
        if own:
            body = body.replace('<span class="avatar" aria-hidden="true">ОК</span>' + rv_own_src, '<span class="review-own"><span class="chip">Ваш відгук</span></span><span class="avatar" aria-hidden="true">ОК</span>' + rv_own_src, 1)
        body = body.replace(rv_andrii_foot, '<div class="review-foot"><span class="chip chip-neutral">пройдено 75 %</span>' + (andrii or report_link(target)) + '</div>', 1)
        return body.replace(rv_former_foot, '<div class="review-foot"><span class="chip chip-neutral">пройдено 100 %</span>' + report_link(target) + '</div>\n          </li>\n        </ul>', 1)

    preview_member = 'href="../learn/lesson.html" aria-label="Горутини і планувальник Go — безкоштовний урок"'
    assert preview_member in course

    def nonmember(body, andrii=None):  # signed in, not a paid-Go member: the free lesson opens the non-member preview
        body = body.replace(preview_member, 'href="../learn/lesson--preview.html" aria-label="Горутини і планувальник Go — безкоштовний урок"')
        return signed(body, andrii, own=False, target='course--buy-review-report-refused.html')

    report_dialog = dialog('Поскаржитися на викладача', '''<form class="dialog-form" action="course--report-sent.html">
  ''' + field('Причина скарги', 'reason', textarea=True, maxlength='500', hint='До 500 символів.') + '''
  <div class="dialog-actions"><button class="btn btn-secondary" type="button">Скасувати</button><button class="btn btn-primary" type="submit">Надіслати скаргу</button></div>
</form>''')

    # «Показати ще»: one more page of three reviews
    more_reviews = '''
          <li class="review">
            <div class="review-head"><span class="avatar" aria-hidden="true">ДС</span><span class="who">Дмитро Савчук</span><span class="stars" aria-hidden="true">★★★★<span class="off">★</span></span><span class="sr-only">4 з 5</span><time class="muted small" datetime="2026-11-25">25 лист. 2026 р.</time></div>
            <p>Добре розібрано select і таймаути. Приклади з worker pool одразу пішли в роботу.</p>
            <div class="review-foot"><span class="chip chip-neutral">пройдено 63 %</span></div>
          </li>
          <li class="review">
            <div class="review-head"><span class="avatar" aria-hidden="true">МГ</span><span class="who">Марія Гнатюк</span><span class="stars" aria-hidden="true">★★★★★</span><span class="sr-only">5 з 5</span><time class="muted small" datetime="2026-11-20">20 лист. 2026 р.</time></div>
            <p>Нарешті зрозуміла, коли потрібен буферизований канал, а коли ні.</p>
            <div class="review-foot"><span class="chip chip-neutral">пройдено 100 %</span></div>
          </li>
          <li class="review">
            <div class="review-head"><span class="avatar" aria-hidden="true">ТБ</span><span class="who">Тарас Бондар</span><span class="stars" aria-hidden="true">★★★<span class="off">★★</span></span><span class="sr-only">3 з 5</span><time class="muted small" datetime="2026-11-18">18 лист. 2026 р.</time></div>
            <p>Матеріал хороший, але темп у другому модулі зашвидкий.</p>
            <div class="review-foot"><span class="chip chip-neutral">пройдено 50 %</span></div>
          </li>
        </ul>'''
    more_btn = '<div><button class="btn btn-secondary" type="button">Показати ще</button></div>'
    assert more_btn in course
    course = course.replace(more_btn, '<div><a class="btn btn-secondary" href="course--reviews-more.html">Показати ще</a></div>')
    more_btn = '<div><a class="btn btn-secondary" href="course--reviews-more.html">Показати ще</a></div>'
    reviews_more = course.replace('</ul>\n        ' + more_btn, more_reviews + '\n        <p class="muted small" role="status">Усі відгуки показано</p>')
    assert reviews_more != course
    reviews_more_pending = course.replace(more_btn, f'<div><button class="btn btn-secondary" type="button" disabled>{spin}Показати ще</button></div>')
    reviews_none = re.sub(r'<div class="rating-sum">.*?</ul>\s*' + re.escape(more_btn), '<p class="muted">Ще немає відгуків</p>', course, flags=re.S)
    reviews_err = re.sub(r'<div class="rating-sum">.*?</ul>\s*' + re.escape(more_btn),
                         alert('Не вдалося завантажити відгуки') + '<div><a class="btn btn-secondary" href="course.html">Спробувати ще раз</a></div>', course, flags=re.S)
    reviews_more_err = course.replace(more_btn, more_btn + alert('Не вдалося завантажити відгуки') + '<div><a class="btn btn-secondary" href="course--reviews-more.html">Спробувати ще раз</a></div>')

    # ---- other catalog courses: same page structure, their own title, data and program
    about_src = re.search(r'<section class="section" aria-labelledby="about">.*?</section>', course, re.S).group(0)
    prog_src = re.search(r'<section class="section" aria-labelledby="programme">.*?</section>', course, re.S).group(0)
    rev_src = re.search(r'<section class="section" aria-labelledby="reviews-heading">.*?</section>', course, re.S).group(0)
    meta_src = re.search(r'<p class="meta">.*?</p>', course, re.S).group(0)

    def review(initials, who, stars, date_iso, date, text, pct):
        off = '<span class="off">' + '★' * (5 - stars) + '</span>' if stars < 5 else ''
        return (f'<li class="review">\n            <div class="review-head"><span class="avatar" aria-hidden="true">{initials}</span><span class="who">{who}</span>'
                f'<span class="stars" aria-hidden="true">{"★" * stars}{off}</span><span class="sr-only">{stars} з 5</span>'
                f'<time class="muted small" datetime="{date_iso}">{date}</time></div>\n            <p>{text}</p>\n'
                f'            <div class="review-foot"><span class="chip chip-neutral">пройдено {pct} %</span></div>\n          </li>')

    def other_course(title, summary, about, price_txt, modules, rating=None, reviews=(), preview=None, decide=None):
        """modules: [(module title, [lesson titles])]; preview: lesson title open before purchase; rating: (avg, n)."""
        n_les = sum(len(ls) for _, ls in modules)
        n_mod = len(modules)
        les_txt = f'{n_les} {plural(n_les, "урок", "уроки", "уроків")}'
        mod_txt = f'{n_mod} {plural(n_mod, "модуль", "модулі", "модулів")}'
        in_mods = f'{n_mod} {plural(n_mod, "модулі", "модулях", "модулях")}'
        if n_les:
            rt = (f'<span><span class="stars" aria-hidden="true">★</span> <b>{rating[0]}</b> <span aria-hidden="true">({rating[1]})</span><span class="sr-only">Рейтинг {rating[0]} з 5, {rating[1]} {plural(rating[1], "оцінка", "оцінки", "оцінок")}</span></span>'
                  if rating else '<span>Новий курс</span>')
            meta = f'<p class="meta">\n        {rt}\n        <span><b class="num">{n_les}</b> {plural(n_les, "урок", "уроки", "уроків")} у {in_mods}</span>' + (
                '\n        <span class="chip">Перший урок безкоштовно</span>' if preview else '') + '\n      </p>'
        else:
            meta = '<p class="meta">\n        <span class="chip chip-neutral">Скоро буде</span>\n      </p>'
        rows, k = [], 0
        for i, (mt, ls) in enumerate(modules, 1):
            items = []
            for j, lt in enumerate(ls, 1):
                t = (f'<a href="login.html" aria-label="{lt} — безкоштовний урок">{lt}</a><span class="chip" aria-hidden="true">Безкоштовно</span>' if lt == preview else lt)
                items.append(f'<li><span class="idx" aria-hidden="true">{i}.{j}</span><span class="title">{t}</span></li>')
            rows.append(f'<li>\n            <div class="module-head"><span class="idx" aria-hidden="true">{i:02d}</span><h3>{mt}</h3><span class="count">{len(ls)} {plural(len(ls), "урок", "уроки", "уроків")}</span></div>\n'
                        f'            <ol class="lesson-list">\n              ' + '\n              '.join(items) + '\n            </ol>\n          </li>')
        prog = ('' if not n_les else f'''<section class="section" aria-labelledby="programme">
        <div class="section-head"><h2 id="programme">Програма курсу</h2><span class="muted small">{mod_txt} · {les_txt}</span></div>
        <ol class="rule-list programme">
          ''' + '\n          '.join(rows) + '''
        </ol>
      </section>''')
        if reviews:
            avg = rating[0]
            revs = f'''<section class="section" aria-labelledby="reviews-heading">
        <h2 id="reviews-heading" tabindex="-1">Відгуки</h2>
        <div class="rating-sum">
          <span class="rating-big num">{avg}</span>
          <span><span class="stars" aria-hidden="true">★★★★★</span><br><span class="muted small">середня з {rating[1]} {plural(rating[1], "оцінки", "оцінок", "оцінок")}</span></span>
        </div>
        <ul class="rule-list" aria-label="Відгуки про курс">
          ''' + '\n          '.join(review(*r) for r in reviews) + '''
        </ul>
      </section>'''
        else:
            revs = '<section class="section" aria-labelledby="reviews-heading">\n        <h2 id="reviews-heading" tabindex="-1">Відгуки</h2>\n        <p class="muted">Ще немає відгуків</p>\n      </section>'
        free = price_txt == 'Безкоштовно'
        if decide is None:
            fx = [f'{les_txt} у {in_mods}'] + (['Перший урок можна переглянути до покупки'] if preview else [])
            decide = (f'<h2 id="decide-title">Готові почати?</h2><p class="price-big">{price_txt}</p>'
                      f'<a class="btn btn-primary btn-block" href="login.html">{"Увійти, щоб записатися" if free else "Увійти, щоб купити"}</a>'
                      '<ul class="decide-facts">' + ''.join(f'<li>{ICON["check"]}{f}</li>' for f in fx) + '</ul>')
        page = box(decide)
        page = page.replace('<h1>Go: конкурентність без болю</h1>', f'<h1>{title}</h1>')
        page = page.replace('<p class="lede">Горутини, канали й контекст на реальних задачах бекенду — від гонок даних до graceful shutdown.</p>', f'<p class="lede">{summary}</p>')
        page = page.replace(meta_src, meta).replace(about_src, f'<section class="section" aria-labelledby="about">\n        <h2 id="about">Про курс</h2>\n        <p>{about}</p>\n      </section>')
        page = page.replace(prog_src, prog).replace(rev_src, revs)
        assert title in page and summary in page
        return page

    other = {}
    other['postgres'] = ('Postgres: індекси й плани запитів', 'Як читати EXPLAIN, будувати індекси, що справді працюють, і не боятися повільних запитів.',
                         'Курс для бекенд-розробників, які пишуть SQL щодня. Ви навчитеся читати плани запитів, обирати тип індексу й перевіряти, чи допоміг він насправді.',
                         '990 ₴', [('Як Postgres виконує запит', ['EXPLAIN і EXPLAIN ANALYZE', 'Seq Scan, Index Scan, Bitmap Scan']),
                                   ('Індекси', ['B-tree і складені індекси', 'Часткові та покривні індекси']),
                                   ('Практика', ['Повільні запити в журналі', 'Індекс, який не допоміг'])], None, (), 'EXPLAIN і EXPLAIN ANALYZE')
    other['go-backend'] = ('Go: фундамент надійного бекенду', 'Побудуйте HTTP API з чіткими межами домену, PostgreSQL і перевірками.',
                           'Від першого обробника до сервісу, який не страшно змінювати: шари, межі домену, робота з PostgreSQL і тести на кожному рівні.',
                           '1 290 ₴', [('HTTP API', ['Маршрутизація і обробники', 'Валідація запитів', 'Коди помилок', 'Middleware', 'Тести обробників']),
                                       ('Домен і межі', ['Сутності й правила', 'Порти й адаптери', 'Транзакції', 'Помилки домену']),
                                       ('PostgreSQL', ['Міграції', 'Запити без ORM', 'Тести з контейнером']),
                                       ('Перевірки', ['Інтеграційні тести', 'CI-гейт'])], ('4,5', 3),
                           (('ІП', 'Ірина Петренко', 5, '2026-11-28', '28 лист. 2026 р.', 'Нарешті зрозуміла, де закінчується домен і починається база.', 100),
                            ('ОЛ', 'Олег Литвин', 4, '2026-11-21', '21 лист. 2026 р.', 'Корисно, але модуль про CI хотілося б довший.', 86),
                            ('ВТ', 'Вікторія Ткач', 5, '2026-11-15', '15 лист. 2026 р.', 'Тести з контейнером — те, чого мені бракувало.', 100)), 'Маршрутизація і обробники')
    other['typescript'] = ('TypeScript для бекенд-розробників', 'Строга типізація, валідація зовнішніх даних і помилки, які ловить компілятор, а не користувач.',
                           'Курс про TypeScript на сервері: строгий режим, типи для зовнішніх даних і помилки як частина контракту.',
                           '1 490 ₴', [('Строгий режим', ['Налаштування strict', 'unknown замість any', 'Звуження типів']),
                                       ('Зовнішні дані', ['Валідація на межі', 'Схеми й типи', 'Помилки як значення']),
                                       ('Практика', ['HTTP-клієнт без any', 'Тести типів', 'Міграція старого коду'])], None, (), 'Налаштування strict')
    other['kotlin'] = ('Kotlin: корутини для бекенду', 'Структурована конкурентність, канали та тестування корутин.',
                       'Корутини без магії: області видимості, скасування, канали й Flow, а також тести, що не залежать від часу.',
                       '1 190 ₴', [('Основи', ['suspend-функції', 'Області видимості', 'Скасування']),
                                   ('Канали й Flow', ['Канали', 'Flow на практиці']),
                                   ('Тести', ['Тести з віртуальним часом', 'Пошук витоків корутин'])], None, (), 'suspend-функції')
    react = ('React: доступні інтерфейси', 'Створюйте зрозумілі інтерфейси з React, TypeScript і клавіатурною навігацією.',
             'Як робити інтерфейси, якими зручно користуватися з клавіатури та читача екрана: семантика, фокус, стани форм і перевірка в браузері.',
             'Безкоштовно', [('Семантика', ['Заголовки й орієнтири', 'Кнопки й посилання', 'Списки й таблиці', 'Зображення й підписи']),
                             ('Фокус і клавіатура', ['Видимий фокус', 'Порядок табуляції', 'Діалоги', 'Меню']),
                             ('Форми', ['Підписи й підказки', 'Помилки', 'Перевірка в браузері'])], ('4,9', 3),
             (('НК', 'Наталія Кравець', 5, '2026-11-30', '30 лист. 2026 р.', 'Після курсу переробила всі діалоги в нашому застосунку.', 100),
              ('АШ', 'Артем Шевчук', 5, '2026-11-26', '26 лист. 2026 р.', 'Коротко й по суті, особливо про фокус.', 91),
              ('ЮМ', 'Юлія Мороз', 5, '2026-11-19', '19 лист. 2026 р.', 'Уперше пройшла свою форму лише клавіатурою.', 100)), None)
    react_page = other_course(*react)
    # Системний дизайн на практиці: free, no lessons yet (A6 and the empty-program branches of A3/A4/A5)
    sd = ('Системний дизайн на практиці', 'Навчіться обирати прості архітектурні рішення й перевіряти їхні обмеження.',
          'Курс про те, як приймати архітектурні рішення: від вимог і обмежень до простої схеми, яку можна перевірити навантаженням.', 'Безкоштовно', [])
    soon_course = other_course(*sd, decide='<h2 id="decide-title">Скоро буде</h2><p class="price-big">Безкоштовно</p><p class="muted small">Уроки ще готуються…</p>')
    owner_empty = other_course(*sd, decide='<h2 id="decide-title">Це ваш курс</h2>' + soon_block + '<a class="btn btn-primary btn-block" href="../teach/workspace.html">Редагувати курс</a>')
    admin_empty = other_course(*sd, decide='<h2 id="decide-title">Готові почати?</h2>' + soon_block)
    member_empty = other_course(*sd, decide='<h2 id="decide-title">Ви учасник</h2>' + soon_block + report_btn)

    member_box = '<h2 id="decide-title">Ви учасник</h2>' + learn_link + report_btn
    # audit Р-037 (owner accepted 2026-12-05): the card names what the block takes away; «Почати навчання» stays active
    blocked_note = ('<p class="callout callout-warning small" role="status">' + ICON['info'] + 'Матеріали курсу доступні. Коментувати й писати відгуки не можна.</p>'
                    '<p class="proto-note muted small">Прототип: пропозиція аудиту Р-037 — у продукті тут «Доступ до контенту відкрито, участь в обговореннях обмежено» (SCREENS, A5).</p>')
    # free enrolment is shown on the free React course (catalog: «Безкоштовно», 11 lessons); paid buying stays on Go
    react_t = {'viewer': 'student', 'title': 'React: доступні інтерфейси — CourseForge', 'description': react[1]}
    react_foot = re.compile(r'<div class="review-foot"><span class="chip chip-neutral">пройдено (\d+) %</span></div>')

    def react_nm(decide, first=None):
        """React as a signed-in non-member sees it: reporting a review is refused (A8 + review report refusal)."""
        page = other_course(*react, decide=decide)
        k = [0]

        def foot(m):
            k[0] += 1
            ctl = first if (first and k[0] == 1) else report_link('course--review-report-refused.html')
            return f'<div class="review-foot"><span class="chip chip-neutral">пройдено {m.group(1)} %</span>{ctl}</div>'
        out = react_foot.sub(foot, page)
        assert k[0] == 3
        return out
    react_member = other_course(*react, decide=('<h2 id="decide-title">Ви учасник</h2><a class="btn btn-primary btn-block" href="../learn/lesson--react.html">Почати навчання</a>'
                                                '<button class="btn btn-quiet btn-block" type="button" disabled>Поскаржитися на викладача</button>'
                                                '<p class="muted small">Скаргу на викладача показано на <a href="course--report.html">курсі «Go: конкурентність без болю»</a>.</p>'))
    enrol_ok = '<a class="btn btn-primary btn-block" href="course--react-member.html">Записатися</a>'
    enrol_box = lambda ctl, extra='': ('<h2 id="decide-title">Готові почати?</h2><p class="price-big">Безкоштовно</p>' + ctl + extra +
                                       '<p class="muted small">Відкриємо перший незавершений урок за програмою курсу.</p>')
    buy_box = lambda ctl, extra='': '<h2 id="decide-title">Готові почати?</h2>' + price + ctl + extra + facts
    buy_link = '<a class="btn btn-primary btn-block" href="order--pending.html">Купити курс</a>'
    no_price_note = '<p class="proto-note muted small">Прототип: пропозиція аудиту Р-038 — у продукті ціну видно й тоді, коли доступ ще не перевірено (SCREENS, A1/A2); тут її приховано, доки стан не відомий.</p>'
    after_press = lambda btn: (f'<p class="proto-note muted small">Прототип: стан після натискання «{btn}». Пропозиція аудиту Р-036 — у продукті так само: кнопка лишається активною, '
                               'а червоне повідомлення — відповідь сервера <code>email_not_verified</code>.</p>')
    stu = {'viewer': 'student'}
    lock_html = ('<span class="lesson-lock">' + ICON['lock'] + '<span class="sr-only">закритий урок</span></span>')

    def guest_locks(page):
        """Audit Р-035 (owner accepted 2026-12-05): a guest sees which lessons are locked."""
        out, n = re.subn(r'<span class="title">([^<]+)</span>', lambda m: f'<span class="title">{m.group(1)}{lock_html}</span>', page)
        assert n
        note = ('<p class="proto-note muted small">Прототип: пропозиція аудиту Р-035 — у продукті закриті уроки в програмі для гостя '
                'виглядають як звичайний текст (SCREENS, A7); тут їх позначено замком.</p>')
        return re.sub(r'(<ol class="rule-list programme">.*?</ol>\s*)(</section>)', lambda m: m.group(1) + note + m.group(2), out, count=1, flags=re.S)
    screen('client/course', 'Сторінка курсу', [
        ('', 'A7 · Гість', guest_locks(course.replace('href="../learn/lesson.html" aria-label="Горутини і планувальник Go — безкоштовний урок"', 'href="login.html" aria-label="Горутини і планувальник Go — безкоштовний урок"')), {'description': 'Горутини, канали й контекст на реальних задачах бекенду — від гонок даних до graceful shutdown.'}),
        ('guest-free', 'A7 · Гість, безкоштовний курс (React)', guest_locks(react_page), {'title': 'React: доступні інтерфейси — CourseForge', 'description': react[1]}),
        ('postgres', 'A7 · Гість: Postgres', guest_locks(other_course(*other['postgres'])), {'title': 'Postgres: індекси й плани запитів — CourseForge', 'description': other['postgres'][1]}),
        ('go-backend', 'A7 · Гість: Go, фундамент', guest_locks(other_course(*other['go-backend'])), {'title': 'Go: фундамент надійного бекенду — CourseForge', 'description': other['go-backend'][1]}),
        ('typescript', 'A7 · Гість: TypeScript', guest_locks(other_course(*other['typescript'])), {'title': 'TypeScript для бекенд-розробників — CourseForge', 'description': other['typescript'][1]}),
        ('kotlin', 'A7 · Гість: Kotlin', guest_locks(other_course(*other['kotlin'])), {'title': 'Kotlin: корутини для бекенду — CourseForge', 'description': other['kotlin'][1]}),
        ('checking', 'A1 · Перевіряємо доступ', box('<h2 id="decide-title">Готові почати?</h2>' + '<span class="skeleton price-slot" aria-hidden="true"></span>' + '<p class="action-slot muted small" role="status"><span class="spinner" aria-hidden="true"></span>Перевіряємо доступ…</p>' + facts + no_price_note), stu),
        ('unavailable', 'A2 · Доступ не перевірено', box('<h2 id="decide-title">Готові почати?</h2>' + alert('Не вдалося перевірити доступ до курсу.') + '<a class="btn btn-secondary btn-block" href="course--checking.html">Спробувати ще раз</a>' + no_price_note), stu),
        ('owner', 'A3 · Автор курсу', box('<h2 id="decide-title">Це ваш курс</h2><a class="btn btn-primary btn-block" href="../teach/workspace.html">Редагувати курс</a>'), {'viewer': 'instructor'}),
        ('owner-empty', 'A3 · Автор, уроків ще немає', owner_empty, {'viewer': 'instructor', 'title': 'Системний дизайн на практиці — CourseForge'}),
        ('admin', 'A4 · Адміністратор', box('<h2 id="decide-title">Готові почати?</h2>' + admin_learn_link), {'viewer': 'admin'}),
        ('admin-empty', 'A4 · Адміністратор, уроків ще немає', admin_empty, {'viewer': 'admin', 'title': 'Системний дизайн на практиці — CourseForge'}),
        ('member', 'A5 · Учасник', signed(box(member_box)), stu),
        ('member-empty', 'A5 · Учасник, уроків ще немає', member_empty, {'viewer': 'student', 'title': 'Системний дизайн на практиці — CourseForge'}),
        ('member-blocked', 'A5 · Учасника обмежено', signed(box('<h2 id="decide-title">Ви учасник</h2>' + blocked_note + learn_link + report_btn), target='course--review-report-blocked.html'), stu),
        ('report', 'A5 · Скарга на викладача', signed(box(member_box)), {'viewer': 'student', 'after_main': report_dialog}),
        ('report-sent', 'A5 · Скаргу надіслано', signed(box('<h2 id="decide-title">Ви учасник</h2>' + learn_link + '<p class="muted small status-line" role="status">' + ICON['check'] + 'Скаргу надіслано</p>')), stu),
        ('review-reporting', 'Відгук: надсилаємо скаргу', signed(box(member_box), f'<button class="btn btn-quiet end" type="button" disabled>{spin}Надсилаємо скаргу…</button>'), stu),
        ('review-reported', 'Відгук: скаргу надіслано', signed(box(member_box), f'<p class="muted small end status-line" role="status">{ICON["check"]}Скаргу надіслано</p>'), stu),
        ('review-report-error', 'Відгук: скаргу не надіслано', signed(box(member_box), report_link('course--review-reported.html') + alert('Не вдалося надіслати скаргу')), stu),
        ('review-report-blocked', 'Відгук: учасника обмежено', signed(box('<h2 id="decide-title">Ви учасник</h2>' + blocked_note + learn_link + report_btn),
                                                                       report_link('course--review-report-blocked.html') + alert('Вас заблоковано в цьому курсі — відгуки та скарги на відгуки недоступні.'), target='course--review-report-blocked.html'), stu),
        ('soon', 'A6 · Скоро буде', soon_course, {'title': 'Системний дизайн на практиці — CourseForge'}),
        ('enrol', 'A8 · React (безкоштовний): записатися', react_nm(enrol_box(enrol_ok)), react_t),
        ('enrol-pending', 'A8 · React: записуємо', react_nm(enrol_box(f'<button class="btn btn-primary btn-block" type="button" disabled>{spin}Записатися</button>')), react_t),
        ('enrol-error', 'A8 · React: записатися не вдалося', react_nm(enrol_box(enrol_ok, alert('На цей курс зараз не можна записатися.'))), react_t),
        ('enrol-unverified', 'A8 · React: пошту не підтверджено (після натискання «Записатися»)', banner() + react_nm(enrol_box(enrol_ok.replace('course--react-member.html', 'course--enrol-unverified.html#refusal'), alert('Підтвердіть пошту, щоб записатися на курс.').replace('role="alert"', 'role="alert" id="refusal" tabindex="-1"', 1) + after_press('Записатися'))), react_t),
        ('react-member', 'A5 · React: записано, ви учасник', react_member, react_t),
        ('review-report-refused', 'React: скарга на відгук не для учасника', react_nm(enrol_box(enrol_ok),
                                                                                       report_link('course--review-report-refused.html') + alert('Щоб залишити відгук або поскаржитися на відгук, запишіться на курс.')), react_t),
        ('buy', 'A9 · Купити', nonmember(box(buy_box(buy_link))), stu),
        ('buy-pending', 'A9 · Створюємо замовлення', nonmember(box(buy_box(f'<button class="btn btn-primary btn-block" type="button" disabled>{spin}Купити курс</button>'))), stu),
        ('buy-error', 'A9 · Купити не вдалося', nonmember(box(buy_box(buy_link, alert('Не вдалося зв’язатися з сервером. Спробуйте ще раз.')))), stu),
        ('buy-unverified', 'A9 · Пошту не підтверджено (після натискання «Купити курс»)', banner() + nonmember(box(buy_box(buy_link.replace('order--pending.html', 'course--buy-unverified.html#refusal'), alert('Підтвердіть пошту, щоб купити курс.').replace('role="alert"', 'role="alert" id="refusal" tabindex="-1"', 1) + after_press('Купити курс')))), stu),
        ('buy-review-report-refused', 'A9 · Go: скарга на відгук не для учасника', nonmember(box(buy_box(buy_link)),
                                                                                             report_link('course--buy-review-report-refused.html') + alert('Щоб залишити відгук або поскаржитися на відгук, запишіться на курс.')), stu),
        ('loading', 'Сторінка завантажується', skeleton('Завантажуємо курс', 5, h1='Сторінка курсу')),
        ('not-found', 'Курс не знайдено', status_page('', 'Курс не знайдено', 'Можливо, його ще не опубліковано.', '<a class="btn btn-primary" href="catalog.html">Перейти до каталогу</a>', label='404'), {'title': 'Сторінку не знайдено'}),
        ('failure', 'Не вдалося завантажити', status_page('', 'Не вдалося завантажити курс', 'Перевірте з’єднання та спробуйте ще раз.', '<a class="btn btn-primary" href="course.html">Спробувати ще раз</a><a class="btn btn-secondary" href="catalog.html">Перейти до каталогу</a>', alert=True)),
        ('reviews-more-pending', 'Відгуки: завантажуємо ще', reviews_more_pending),
        ('reviews-more', 'Відгуки: показано всі', reviews_more),
        ('reviews-none', 'Відгуків ще немає', reviews_none),
        ('reviews-error', 'Відгуки не завантажились', reviews_err),
        ('reviews-more-error', 'Наступна сторінка відгуків не завантажилась', reviews_more_err),
    ], title='Go: конкурентність без болю', current='catalog')

    # ------------------------------------------------------------ order
    sk = lambda w: f'<span class="skeleton sk-line" style="inline-size:{w}"></span>'
    sess_note = lambda what: ('<p class="proto-note muted small">Прототип: пропозиція аудиту Р-016: у продукті тут ' + what +
                              ' на всю ширину сторінки (SCREENS, ProtectedRouteStates); тут — та сама картка, що й у готової сторінки.</p>')

    def order_skeleton(label):
        """Р-016: the session check / loading occupies the loaded order card, part for part: each skeleton bar is stacked
        over an invisible copy of the loaded text and actions, so the card has the loaded card's height at every width."""
        ghost = lambda real, bar: f'<span class="sk-stack"><span class="sk-ghost">{real}</span>{bar}</span>'
        return f'''<div class="narrow">
  <section class="card order-card" aria-busy="true">
    <p class="eyebrow" aria-hidden="true">{ghost('Замовлення № 2026-1204', sk('min(10rem, 50vw)'))}</p>
    <h1>Оплата курсу</h1>
    <dl class="order-facts" aria-hidden="true"><div><dt>Курс</dt><dd>{ghost('Go: конкурентність без болю', sk('min(14rem, 40vw)'))}</dd></div><div><dt>Сума</dt><dd class="num">{ghost('1 890,00 ₴', sk('min(6rem, 20vw)'))}</dd></div></dl>
    <div class="order-slot sk-stack" aria-hidden="true"><div class="callout callout-info sk-ghost">{ICON['info']}<p>Оплату ще не завершено. Якщо ви вже оплатили, сторінка оновиться сама.</p></div><div class="callout callout-info sk-callout"><span class="sk-icon"></span><span class="sk-lines">{sk('90%')}{sk('55%')}</span></div></div>
    <div class="sk-stack"><div class="actions sk-ghost" aria-hidden="true"><a class="btn btn-primary" href="order.html" tabindex="-1">Перейти до оплати</a><a class="btn btn-quiet" href="../learn/lesson--preview.html" tabindex="-1">Повернутися до курсу</a></div><div class="actions"><p class="action-slot muted small" role="status">{spin}{label}</p></div></div>
  </section>
</div>'''

    def session_failed(retry, card='order-card'):
        """Audit Р-016: one session-check failure layout for sign-in and payment — the page's own card, one primary retry."""
        return (f'<section class="card {card}" role="alert"><h1>Не вдалося перевірити сеанс</h1><p class="muted">Оновіть сторінку або спробуйте ще раз.</p>'
                f'<a class="btn btn-primary btn-block" href="{retry}">Спробувати ще раз</a></section>')
    def order(status_html, actions, extra='', num='2026-1204', course_t='Go: конкурентність без болю', amount='1 890,00 ₴'):
        return f'''<div class="narrow">
  <section class="card order-card">
    <p class="eyebrow">Замовлення № {num}</p>
    <h1>Оплата курсу</h1>
    <dl class="order-facts"><div><dt>Курс</dt><dd>{course_t}</dd></div><div><dt>Сума</dt><dd class="num">{amount}</dd></div></dl>
    <div class="order-slot">{status_html}{extra}</div>
    <div class="actions">{actions}</div>
  </section>
</div>'''
    # «Повернутися до курсу» / «Перейти до курсу» → /learn/<slug>; the course entry opens the continue lesson (SCREENS 2.1, §4)
    # until the order is paid the buyer is not a member: /learn/go opens the non-member view (the free lesson 1.1, SCREENS Part 2 §0)
    back = '<a class="btn btn-quiet" href="../learn/lesson--preview.html">Повернутися до курсу</a>'
    sql_back = '<a class="btn btn-quiet" href="../learn/lesson--outline-buy.html">Повернутися до курсу</a>'
    sql_pay = ('<button class="btn btn-primary" type="button" disabled>Перейти до оплати</button>')
    sql_note = '<p class="muted small">Перехід до оплати й оплачене замовлення показано на <a href="order--pending.html">замовленні курсу «Go: конкурентність без болю»</a>.</p>'
    st = lambda text, kind: alert(text, {'paid': 'success', 'failed': 'error', 'pending': 'info'}[kind])
    spin = '<span class="spinner" aria-hidden="true"></span>'
    pending_txt = st('Оплату ще не завершено. Якщо ви вже оплатили, сторінка оновиться сама.', 'pending')
    failed_txt = st('Оплата не пройшла. Можна спробувати ще раз.', 'failed')
    # «Перейти до оплати» posts to the provider (external, not in the prototype); the demo link lands on the order after a paid return
    go_pay = '<a class="btn btn-primary" href="order.html">Перейти до оплати</a>'
    retry = '<a class="btn btn-primary" href="order--retry.html">Спробувати ще раз</a>'
    screen('client/order', 'Оплата курсу', [
        ('pending', 'Очікує оплати', order(pending_txt, go_pay + back)),
        ('', 'Оплачено', order(st('Оплату зараховано — курс відкрито.', 'paid'), '<a class="btn btn-primary" href="../learn/lesson--l12.html">Перейти до курсу</a>')),
        ('sql', 'Інший курс: SQL, очікує оплати', order(pending_txt, sql_pay + sql_back, sql_note, num='2026-1206', course_t='SQL для бекенд-розробника', amount='690,00 ₴'), {'title': 'Оплата курсу — CourseForge'}),
        ('checkout-going', 'Переходимо до оплати', order(pending_txt, f'<button class="btn btn-primary" type="button" disabled>{spin}Переходимо до оплати…</button>' + back)),
        ('failed', 'Оплата не пройшла', order(failed_txt, retry + back)),
        ('retrying', 'Створюємо нове замовлення', order(failed_txt, f'<button class="btn btn-primary" type="button" disabled>{spin}Створюємо замовлення…</button>' + back)),
        ('retry-error', 'Нове замовлення не створено', order(failed_txt, retry + back, alert('Не вдалося зв’язатися з сервером. Спробуйте ще раз.'))),
        ('retry', 'Нове замовлення після невдалої оплати', order(pending_txt, go_pay.replace('href="order.html"', 'href="order--retry-paid.html"') + back, num='2026-1205')),
        ('retry-paid', 'Нове замовлення оплачено', order(st('Оплату зараховано — курс відкрито.', 'paid'), '<a class="btn btn-primary" href="../learn/lesson--l12.html">Перейти до курсу</a>', num='2026-1205')),
        ('reopened', 'Спроба вже відкрита', order(pending_txt, f'<button class="btn btn-primary" type="button" disabled>{spin}Переходимо до оплати…</button>' + back, alert('Ця спроба оплати вже відкрита. Створюємо нову спробу…', 'info'))),
        ('checkout-error', 'Помилка переходу до оплати', order(pending_txt, go_pay + back, alert('Не вдалося зв’язатися з сервером. Спробуйте ще раз.'))),
        ('loading', 'Завантаження', order_skeleton('Завантажуємо замовлення…') + '<p class="proto-note muted small">Прототип: пропозиція аудиту Р-016 — у продукті під час завантаження замовлення показано лише заголовок «Оплата курсу» й рядок «Завантажуємо замовлення…»; тут — та сама картка, що й у готової сторінки.</p>'),
        ('error', 'Помилка завантаження', '<div class="narrow"><section class="card order-card"><h1>Оплата курсу</h1><div class="order-slot">' + alert('Не вдалося зв’язатися з сервером. Спробуйте ще раз.') + '</div><div class="actions">' + back + '</div></section></div>'),
        ('not-found', 'Не знайдено', '<div class="narrow"><section class="card order-card" role="alert"><h1>Замовлення не знайдено</h1><div class="actions"><a class="btn btn-primary" href="catalog.html">До каталогу</a></div></section></div>'),
        ('session', 'Перевіряємо сеанс', order_skeleton('Перевіряємо сеанс') + sess_note('скелетон')),
        ('session-failed', 'Сеанс не перевірено', '<div class="narrow">' + session_failed('order--session.html') + '</div>' + sess_note('ErrorState')),
    ], viewer='student', title='Оплата курсу')

    # ------------------------------------------------------------ login
    login_form = lambda pre='', err='': f'''{pre}<form class="form-stack" action="login--2fa.html">
      {field('Електронна пошта', 'email', 'email', placeholder='you@example.com', autocomplete='email', maxlength='254', value='olena@example.com' if err else '')}
      {field('Пароль', 'password', 'password', autocomplete='current-password', maxlength='1024')}
      <div class="row-between">{checkbox('Запам’ятати мене', 'remember')}<a href="password-forgot.html">Забули пароль?</a></div>
      {err}
      <button class="btn btn-primary btn-block" type="submit">Увійти</button>
    </form>
    <p class="muted small center">Ще не маєте облікового запису? <a href="register.html">Зареєструватися</a></p>'''
    two_fa = lambda backup=False, err='': f'''<h2 class="h-sub">Підтвердіть вхід</h2>
    <p class="muted">Введіть код із застосунку-автентифікатора або резервний код.</p>
    <form class="form-stack" action="../learn/my-learning.html">
      {field('Резервний код', 'code', placeholder='xxxx-xxxx', autocomplete='one-time-code') if backup else field('Шестизначний код', 'code', inputmode='numeric', autocomplete='one-time-code', placeholder='123456', maxlength='6')}
      {err}
      <button class="btn btn-primary btn-block" type="submit">Підтвердити вхід</button>
      <a class="btn btn-quiet" href="{'login--2fa.html' if backup else 'login--2fa-backup.html'}">{'Ввести код автентифікатора' if backup else 'Ввести резервний код'}</a>
    </form>'''
    screen('client/login', 'Вхід', [
        ('', 'Форма', auth_card('Кабінет студента', 'Вхід у кабінет', 'Введіть пошту та пароль, щоб продовжити навчання.', login_form())),
        ('reset-notice', 'Після скидання пароля', auth_card('Кабінет студента', 'Вхід у кабінет', 'Введіть пошту та пароль, щоб продовжити навчання.', login_form(alert('Пароль оновлено. Увійдіть із новим паролем.', 'success')))),
        ('error', 'Невірні дані', auth_card('Кабінет студента', 'Вхід у кабінет', 'Введіть пошту та пароль, щоб продовжити навчання.', login_form(err=alert('Невірна пошта або пароль.')))),
        ('service', 'Сервіс недоступний', auth_card('Кабінет студента', 'Вхід у кабінет', 'Введіть пошту та пароль, щоб продовжити навчання.', login_form(err=alert('Сервіс тимчасово недоступний. Спробуйте пізніше.')))),
        ('2fa', '2FA: код', auth_card('Кабінет студента', 'Вхід у кабінет', '', two_fa())),
        ('2fa-backup', '2FA: резервний код', auth_card('Кабінет студента', 'Вхід у кабінет', '', two_fa(True))),
        ('2fa-error', '2FA: невірний код', auth_card('Кабінет студента', 'Вхід у кабінет', '', two_fa(err=alert('Код автентифікатора неправильний.')))),
        ('signed-in', 'Уже увійшли', auth_card('Кабінет студента', 'Ви вже увійшли', 'Олена Ковальчук — сеанс активний.', '<a class="btn btn-primary btn-block" href="../learn/my-learning.html">Продовжити</a>'), {'viewer': 'student'}),
        ('pending', 'Перевіряємо сеанс', auth_card('Кабінет студента', 'Вхід у кабінет', 'Введіть пошту та пароль, щоб продовжити навчання.',
                                                     '<div class="form-stack" aria-hidden="true">' + ''.join(f'<div class="field">{sk(w)}<span class="skeleton sk-input"></span></div>' for w in ('9rem', '4rem')) +
                                                     f'<span class="skeleton sk-input"></span><p class="action-slot muted small" role="status">{spin}Перевіряємо сеанс</p></div><p class="muted small center" aria-hidden="true">{sk("16rem")}</p>').replace('<section class="card auth-card">', '<section class="card auth-card" aria-busy="true">') + sess_note('скелетон')),
        ('route-error', 'Сеанс не перевірено', '<div class="auth-wrap">' + session_failed('login--pending.html', 'auth-card') + '</div>' + sess_note('ErrorState')),
    ], title='Вхід')

    pw_rule_note = ('<p class="proto-note muted small">Прототип: пропозиція аудиту Р-018: у продукті підказки з правилом пароля немає (SCREENS, ч. 1 §13 п. 6), '
                    'а помилка звучить «Пароль не відповідає вимогам.»; тут правило видно до відправки, а помилка його називає.</p>')
    reg = lambda err='', email='': f'''<form class="form-stack" action="home--notice.html">
      {field('Ім’я', 'name', autocomplete='name', maxlength='100', value='Олена Ковальчук' if err else '')}
      {field('Електронна пошта', 'email', 'email', placeholder='you@example.com', autocomplete='email', maxlength='254', value=email, error=('Ця пошта вже зареєстрована.' if err == 'taken' else ''))}
      {'<p class="small"><a href="password-forgot.html">Скинути пароль</a></p>' if err == 'taken' else ''}
      {field('Пароль', 'password', 'password', autocomplete='new-password', maxlength='128', hint='Від 8 до 128 символів.', error=('Пароль має містити від 8 до 128 символів.' if err == 'weak' else ''))}
      <button class="btn btn-primary btn-block" type="submit">Зареєструватися</button>
    </form>
    {pw_rule_note}
    <p class="muted small center">Вже маєте обліковий запис? <a href="login.html">Увійти</a></p>'''
    screen('client/register', 'Реєстрація', [
        ('', 'Форма', auth_card('Новий обліковий запис', 'Створити обліковий запис', 'Після реєстрації ви одразу зможете почати навчання.', reg())),
        ('taken', 'Пошта зайнята', auth_card('Новий обліковий запис', 'Створити обліковий запис', 'Після реєстрації ви одразу зможете почати навчання.', reg('taken', 'olena@example.com'))),
        ('weak', 'Слабкий пароль', auth_card('Новий обліковий запис', 'Створити обліковий запис', 'Після реєстрації ви одразу зможете почати навчання.', reg('weak', 'olena@example.com'))),
    ], title='Реєстрація')

    # ------------------------------------------------------------ verify email
    v = lambda h1, body, actions='': auth_card('Підтвердження пошти', h1, body, f'<div class="actions">{actions}</div>' if actions else '')
    spin = '<span class="spinner" aria-hidden="true"></span>'
    resend_guest = lambda btn='<button class="btn btn-primary" type="submit">Надіслати лист знову</button>', res='': (
        f'''<form class="form-stack" action="verify-email--dead-guest-sent.html">{field('Електронна пошта', 'email', 'email', maxlength='254', placeholder='you@example.com')}{btn}</form>{res}''')
    accepted = alert('Запит прийнято. Якщо прийде новий лист, відкрийте посилання з нього. Якщо посилання не спрацює або листа немає кілька хвилин, перевірте спам і запросіть лист ще раз.', 'success')
    dead = lambda inner, b='': b + auth_card('Підтвердження пошти', 'Посилання не працює', 'Посилання недійсне або вже використане.', inner)
    resend_signed = '<a class="btn btn-primary" href="verify-email--dead-signed-sent.html">Надіслати лист знову</a>'
    # audit Р-019: one resend per screen — the page's card holds it; the global banner here offers only «Закрити»
    vbanner = banner('<button class="btn btn-quiet" type="button" onclick="this.closest(\'.banner\').remove();document.getElementById(\'main\').focus()">Закрити</button>',
                     result='<p class="proto-note muted small">Прототип: пропозиція аудиту Р-019: у продукті банер і тут має «Надіслати лист знову» (SCREENS, оболонка, п. 4); на цій сторінці лист надсилає лише картка.</p>')
    stu_b = {'viewer': 'student'}
    screen('client/verify-email', 'Підтвердження пошти', [
        ('', 'Підтверджено (студент)', v('Пошту підтверджено', '', '<a class="btn btn-primary" href="../learn/my-learning.html">До навчання</a>'), {'viewer': 'student'}),
        ('guest', 'Підтверджено (гість)', v('Пошту підтверджено', '', '<a class="btn btn-primary" href="login.html">Увійти</a>')),
        ('verified-session', 'Підтверджено, сеанс ще перевіряється', auth_card('Підтвердження пошти', 'Пошту підтверджено', '', '<p class="action-slot muted small" role="status">' + spin + 'Перевіряємо сеанс</p>')),
        ('verified-offline', 'Підтверджено, немає з’єднання', auth_card('Підтвердження пошти', 'Пошту підтверджено', '', '<p class="action-slot muted small" role="status">' + spin + 'Чекаємо на з\'єднання…</p>')),
        ('offline', 'Немає з’єднання', v('Підтверджуємо пошту', 'Чекаємо на з\'єднання…')),
        ('checking', 'Перевіряємо', v('Підтверджуємо пошту', 'Перевіряємо посилання…')),
        ('already', 'Уже підтверджено', v('Пошту вже підтверджено', 'Це посилання не спрацювало, але пошту вашого облікового запису вже підтверджено.', '<a class="btn btn-primary" href="../learn/my-learning.html">До навчання</a>'), {'viewer': 'student'}),
        ('dead-guest', 'Посилання не працює (гість)', dead(resend_guest())),
        ('dead-guest-sending', 'Гість: надсилаємо лист', dead(resend_guest(f'<button class="btn btn-primary" type="button" disabled>{spin}Надсилаємо…</button>'))),
        ('dead-guest-sent', 'Гість: запит прийнято', dead(resend_guest(res=accepted))),
        ('rate-limited', 'Забагато спроб', dead(resend_guest(res=alert('Забагато спроб. Спробуйте трохи пізніше.')))),
        ('dead-guest-failed', 'Гість: лист не надіслано', dead(resend_guest(res=alert('Не вдалося надіслати лист. Спробуйте ще раз.')))),
        ('dead-signed', 'Посилання не працює (студент)', dead('<div class="actions">' + resend_signed + '</div>', vbanner), stu_b),
        ('dead-signed-sending', 'Студент: надсилаємо лист', dead(f'<div class="actions"><button class="btn btn-primary" type="button" disabled>{spin}Надсилаємо…</button></div>', vbanner), stu_b),
        ('dead-signed-sent', 'Студент: запит прийнято', dead('<div class="actions">' + resend_signed + '</div>' + accepted, vbanner), stu_b),
        ('dead-signed-ended', 'Студент: сеанс завершився', dead('<div class="actions">' + resend_signed + '</div>' + alert('Сеанс завершився. Увійдіть, щоб надіслати лист знову.') + '<p><a href="login.html">Увійти</a></p>', vbanner), stu_b),
        ('dead-session-failed', 'Посилання не працює, сеанс не прочитано', dead('<div class="actions"><a class="btn btn-primary" href="verify-email--dead-signed.html">Оновити сторінку</a></div>')),
        ('failed', 'Інша помилка', auth_card('Підтвердження пошти', 'Не вдалося перевірити посилання', '', alert('Сервіс тимчасово недоступний. Спробуйте пізніше. Можливо, пошту вже підтверджено.') + '<div class="actions"><a class="btn btn-primary" href="verify-email--checking.html">Спробувати ще раз</a></div>')),
        ('origin', 'Запит відхилено (безпека)', auth_card('Підтвердження пошти', 'Не вдалося перевірити посилання', '', alert('Запит відхилено з міркувань безпеки.') + '<div class="actions"><a class="btn btn-primary" href="home.html">На головну</a></div>')),
    ], title='Підтвердження пошти')

    forgot_form = lambda err='': f'''<form class="form-stack" action="password-forgot--sent.html">{field('Електронна пошта', 'email', 'email', placeholder='you@example.com', autocomplete='email')}{err}<button class="btn btn-primary btn-block" type="submit">Надіслати посилання</button></form>
    <p class="muted small center">Згадали пароль? <a href="login.html">Увійти</a></p>'''
    screen('client/password-forgot', 'Скидання пароля', [
        ('', 'Форма', auth_card('Відновлення пароля', 'Скинути пароль', 'Вкажіть пошту, пов’язану з обліковим записом.', forgot_form())),
        ('sent', 'Лист надіслано', auth_card('Відновлення пароля', 'Перевірте пошту', 'Якщо акаунт існує, лист для скидання пароля надіслано.', '<a class="btn btn-primary btn-block" href="login.html">Повернутися до входу</a>')),
        ('rate-limited', 'Забагато спроб', auth_card('Відновлення пароля', 'Скинути пароль', 'Вкажіть пошту, пов’язану з обліковим записом.', forgot_form(alert('Спробуйте пізніше.')))),
    ], title='Скидання пароля')
    screen('client/password-reset', 'Новий пароль', [
        ('', 'Форма', auth_card('Новий пароль', 'Створіть новий пароль', '', f'<form class="form-stack" action="login--reset-notice.html">{field("Новий пароль", "password", "password", autocomplete="new-password", maxlength="128", hint="Від 8 до 128 символів.")}<button class="btn btn-primary btn-block" type="submit">Зберегти пароль</button></form>' + pw_rule_note)),
        ('weak', 'Слабкий пароль', auth_card('Новий пароль', 'Створіть новий пароль', '', f'<form class="form-stack" action="login--reset-notice.html">{field("Новий пароль", "password", "password", autocomplete="new-password", maxlength="128", hint="Від 8 до 128 символів.", error="Пароль має містити від 8 до 128 символів.")}<button class="btn btn-primary btn-block" type="submit">Зберегти пароль</button></form>' + pw_rule_note)),
        ('dead', 'Посилання не працює', auth_card('Новий пароль', 'Посилання не працює', '', alert('Посилання для скидання пароля недійсне або вже використане. Запросіть нове — лист прийде на вашу пошту.') + '<a class="btn btn-primary btn-block" href="password-forgot.html">Запросити нове посилання</a>')),
    ], title='Новий пароль')
    to_settings = '<a class="btn btn-primary" href="account.html">Перейти до налаштувань акаунта</a>'
    screen('client/email-change', 'Підтвердження нової пошти', [
        ('', 'Пошту змінено', auth_card('Підтвердження пошти', 'Пошту змінено', 'Нову адресу підтверджено.', '<a class="btn btn-primary" href="account.html">Налаштування акаунта</a>'), {'viewer': 'student'}),
        ('offline', 'Немає з’єднання', auth_card('Підтвердження пошти', 'Підтверджуємо нову пошту', 'Чекаємо на з\'єднання…', '')),
        ('checking', 'Перевіряємо', auth_card('Підтвердження пошти', 'Підтверджуємо нову пошту', 'Перевіряємо посилання…', '')),
        ('taken', 'Адреса зайнята', auth_card('Підтвердження пошти', 'Пошту не змінено', '', alert('Ця адреса вже зайнята. Перевірте поточну адресу в налаштуваннях.') + to_settings), {'viewer': 'student'}),
        ('dead', 'Посилання не працює', auth_card('Підтвердження пошти', 'Посилання не працює', 'Посилання недійсне або вже використане. Перевірте поточну адресу в налаштуваннях; якщо зміна ще потрібна, запросіть її знову.', to_settings)),
        ('failed', 'Інша помилка', auth_card('Підтвердження пошти', 'Не вдалося перевірити посилання', '', alert('Сервіс тимчасово недоступний. Спробуйте пізніше. Можливо, пошту вже змінено. Перевірте адресу в налаштуваннях.') + '<div class="actions"><a class="btn btn-secondary" href="email-change--checking.html">Спробувати ще раз</a>' + to_settings + '</div>')),
        ('origin', 'Запит відхилено (безпека)', auth_card('Підтвердження пошти', 'Не вдалося перевірити посилання', '', alert('Запит відхилено з міркувань безпеки.') + '<div class="actions">' + to_settings + '</div>')),
    ], title='Підтвердження нової пошти')

    # ------------------------------------------------------------ account
    spin = '<span class="spinner" aria-hidden="true"></span>'
    pw_alerts = {'ok': alert('Пароль змінено. Інші сеанси завершено.', 'success')}
    em_ok = (alert('Підтвердіть зміну за посиланням у листі на нову адресу. Якщо листа немає кілька хвилин, перевірте спам і запросіть зміну ще раз.', 'success') +
             '<p class="small">Демо: <a href="email-change.html">посилання з листа на нову адресу</a></p>')

    def account(pw='', em='', tfa=None, pending=False):
        tfa = tfa or '''<p>Захист 2FA ще не ввімкнено.</p><div><a class="btn btn-primary" href="account--2fa-setup.html">Увімкнути 2FA</a></div>'''
        ro = {'readonly': True} if pending else {}
        pw_btn = (f'<button class="btn btn-primary" type="button" disabled>{spin}Зберігаємо…</button>' if pending else '<button class="btn btn-primary" type="submit">Змінити пароль</button>')
        em_btn = (f'<button class="btn btn-primary" type="button" disabled>{spin}Надсилаємо…</button>' if pending else '<button class="btn btn-primary" type="submit">Змінити пошту</button>')
        pw_err = {'err': 'Поточний пароль неправильний.'}.get(pw, '')
        new_err = {'weak': 'Пароль недостатньо надійний.', 'same': 'Новий пароль має відрізнятися.'}.get(pw, '')
        pw_extra = pw_alerts.get(pw, '') or {'rate': alert('Забагато спроб. Спробуйте трохи пізніше.'),
                                             'uncertain': alert('Сервіс тимчасово недоступний. Спробуйте ще раз. Можливо, пароль уже змінено. Щоб перевірити, увійдіть новим паролем у приватному вікні…', 'warning')}.get(pw, '')
        em_err = {'err': 'Ця пошта вже використовується.', 'unverified': 'Спершу підтвердіть пошту.'}.get(em, '')
        em_extra = em_ok if em == 'ok' else ''
        em_err = em_err or ('Забагато спроб. Спробуйте трохи пізніше.' if em == 'rate' else '')
        return f'''<div class="page-head measure"><p class="eyebrow">Акаунт</p><h1>Налаштування акаунта</h1></div>
<div class="settings-grid">
  <section class="card settings-card" aria-labelledby="pw-h">
    <div class="settings-card-head"><h2 id="pw-h">Змінити пароль</h2><p class="muted small">Після зміни інші сеанси буде завершено.</p></div>
    <form class="form-stack" action="account--password-saved.html">
      {field('Поточний пароль', 'cur', 'password', autocomplete='current-password', error=pw_err, **ro)}
      {field('Новий пароль', 'new', 'password', autocomplete='new-password', error=new_err, **ro)}
      {pw_extra}
      <div>{pw_btn}</div>
    </form>
  </section>
  <section class="card settings-card" aria-labelledby="em-h">
    <div class="settings-card-head"><h2 id="em-h">Змінити електронну пошту</h2><p class="muted small">Поточна пошта: <b>olena@example.com</b></p></div>
    <form class="form-stack" action="account--email-sent.html">
      {field('Нова електронна пошта', 'newmail', 'email', autocomplete='email', error=em_err, **ro).replace(' aria-invalid="true"', '' if em == 'rate' else ' aria-invalid="true"')}
      {em_extra}
      <div>{em_btn}</div>
    </form>
  </section>
  <section class="card settings-card" aria-labelledby="tfa-h">
    <div class="settings-card-head"><h2 id="tfa-h">Двофакторна автентифікація</h2></div>
    {tfa}
  </section>
</div>'''
    unknown_alert = alert('Стан 2FA міг змінитися. Оновіть сторінку, щоб побачити поточний.', 'warning')
    unknown_btn = '<a class="btn btn-secondary" href="account--2fa-on.html">Оновити сторінку</a>'
    unknown_note = unknown_alert + f'<div>{unknown_btn}</div>'

    def setup(err='', unknown=False):
        cancel = '' if unknown else '<a class="btn btn-secondary" href="account.html">Скасувати</a>'
        return f'''<p class="muted">Відскануйте цей QR-код застосунком-автентифікатором або введіть секрет вручну.</p>
    <div class="qr" role="img" aria-label="QR-код для двофакторної автентифікації"></div>
    {field('Секрет для ручного налаштування', 'secret', textarea=True, readonly=True, required=False, value='JBSWY3DPEHPK3PXP')}
    <form class="form-stack" action="account--2fa-codes.html">{field('Код автентифікатора або резервний код', 'tfacode', inputmode='numeric', autocomplete='one-time-code', error=err)}
    {unknown_alert if unknown else ''}
    <div class="actions"><button class="btn btn-primary" type="submit">Підтвердити 2FA</button>{cancel}{unknown_btn if unknown else ''}</div></form>'''
    codes = ''.join(f'<li>{c}</li>' for c in ['7f3k-2m9q', 'p8x4-d1za', 'c6v0-r5ty', 'n2b8-h7we', 'q9s3-k4lu', 'z5m1-j8fo', 'e4w7-t2gi', 'u1r6-y9pa', 'h3n5-x0sd', 'b8c2-v6kl'])
    new_codes = ''.join(f'<li>{c}</li>' for c in ['m4t8-a2qe', 'w9d3-l6vb', 'k1s7-z0rn', 'g5y2-p8hc', 'r3j6-f1ux', 'x7b0-n4ow', 'v2e9-c5mi', 't6q1-h3ks', 'j8l4-d7ya', 'f0u5-s9gt'])

    def recovery(new=False, copied=''):
        head = '<h3>Нові резервні коди</h3>' if new else '<p><b>2FA увімкнено.</b></p>'
        res = {'ok': alert('Резервні коди скопійовано.', 'success'), 'fail': alert('Не вдалося скопіювати. Виділіть коди й скопіюйте вручну.')}.get(copied, '')
        nxt = 'account--2fa-new-copied.html' if new else 'account--2fa-copied.html'
        return f'''{head}<p>Збережіть ці резервні коди: вдруге їх не буде показано.</p>
    <ol class="codes">{new_codes if new else codes}</ol>
    <div class="actions"><a class="btn btn-secondary" href="{nxt}">Скопіювати коди</a><a class="btn btn-primary" href="account--2fa-on.html">Готово</a></div>{res}'''

    def enabled(regen_err='', dis_err='', regen_note=''):
        return f'''<p class="callout callout-success" role="status">{ICON['check']}2FA увімкнено.</p>
    <form class="sub-form" action="account--2fa-new-codes.html"><h3>Резервні коди</h3><p class="muted small">Нові коди замінять попередні.</p>
      {field('Код автентифікатора або резервний код', 'regen', inputmode='numeric', autocomplete='one-time-code', error=regen_err)}
      {regen_note}
      <div><button class="btn btn-secondary" type="submit">Отримати нові резервні коди</button></div></form>
    <form class="sub-form" action="account.html"><h3>Вимкнути 2FA</h3>
      {field('Поточний пароль', 'dpw', 'password', autocomplete='current-password')}
      {field('Код автентифікатора або резервний код', 'dcode', inputmode='numeric', autocomplete='one-time-code', error=dis_err)}
      <div><button class="btn btn-danger" type="submit">Вимкнути 2FA</button></div></form>'''
    regen_uncertain = alert('Можливо, старі резервні коди вже не діють. Отримайте нові коди: введіть свіжий код автентифікатора або інший невикористаний резервний код. Якщо немає ні того, ні іншого, зверніться до адміністратора, щоб скинути 2FA.', 'warning')
    screen('client/account', 'Налаштування акаунта', [
        ('', '2FA вимкнено', account()),
        ('pending', 'Зберігаємо / надсилаємо', account(pending=True)),
        ('password-saved', 'Пароль змінено', account('ok')),
        ('email-sent', 'Лист для зміни пошти надіслано', account(em='ok')),
        ('saved', 'Пароль і пошту змінено', account('ok', 'ok')),
        ('errors', 'Помилки форм', account('err', 'err')),
        ('errors-2', 'Помилки форм: пароль слабкий, пошта не підтверджена', account('weak', 'unverified')),
        ('errors-3', 'Помилки форм: пароль той самий, забагато спроб', account('same', 'rate')),
        ('password-uncertain', 'Пароль: результат невідомий', account('uncertain')),
        ('2fa-setup', '2FA: налаштування', account(tfa=setup())),
        ('2fa-setup-error', '2FA: невірний код', account(tfa=setup('Код автентифікатора неправильний.'))),
        ('2fa-setup-unknown', '2FA: налаштування, стан невідомий', account(tfa=setup(unknown=True))),
        ('2fa-codes', '2FA: резервні коди', account(tfa=recovery())),
        ('2fa-copied', '2FA: коди скопійовано', account(tfa=recovery(copied='ok'))),
        ('2fa-copy-failed', '2FA: не вдалося скопіювати', account(tfa=recovery(copied='fail'))),
        ('2fa-on', '2FA увімкнено', account(tfa=enabled())),
        ('2fa-on-errors', '2FA увімкнено: помилки кодів', account(tfa=enabled('Резервний код неправильний.', 'Код автентифікатора неправильний.'))),
        ('2fa-regen-uncertain', '2FA: нові коди, результат невідомий', account(tfa=enabled(regen_note=regen_uncertain))),
        ('2fa-new-codes', '2FA: нові резервні коди', account(tfa=recovery(new=True))),
        ('2fa-new-copied', '2FA: нові коди скопійовано', account(tfa=recovery(new=True, copied='ok'))),
        ('2fa-unknown', '2FA: стан невідомий', account(tfa=unknown_note)),
    ], viewer='student', title='Налаштування акаунта')

    # ------------------------------------------------------------ client shell: banner, compact menu, sign-out (SCREENS Part 1 §0)
    spin = '<span class="spinner" aria-hidden="true"></span>'

    sending = (f'<button class="btn btn-secondary" type="button" disabled>{spin}Надсилаємо…</button>'
               '<a class="btn btn-quiet" href="shell--banner-closed.html">Закрити</a>')
    # auto-open snapshot: the menu opens on load; closing it returns focus to its trigger «Меню», as after a real click
    open_menu = ("<script>(function(){var d=document.getElementById('menu-card');"
                 "d.addEventListener('close',function(){var b=document.querySelector('.header-menu');if(b&&b.offsetParent)b.focus();else document.getElementById('main').focus();});d.showModal();})();</script>")
    toast_x = ('<div class="toast" role="status">' + ICON['info'] + '<p>Сеанс у браузері завершено, але сервер не підтвердив вихід. Спробуйте ще раз пізніше.</p>'
               '<button class="icon-btn icon-btn-plain" type="button" aria-label="Закрити" onclick="this.closest(\'.toast\').remove()">' + ICON['x'] + '</button></div>')
    home_t = {'title': 'CourseForge — навчання через практику'}
    stu = lambda **kw: {**home_t, 'viewer': 'student', **kw}
    screen('client/shell', 'Оболонка: банер, меню, вихід', [
        ('', 'Банер підтвердження пошти', banner() + hero, stu()),
        ('banner-sending', 'Банер: надсилаємо', banner(sending) + hero, stu()),
        ('banner-sent', 'Банер: запит прийнято', banner(result=alert('Запит прийнято. Якщо прийде новий лист, відкрийте посилання з нього. Якщо посилання не спрацює або листа немає кілька хвилин, перевірте спам і запросіть лист ще раз.', 'success')) + hero, stu()),
        ('banner-rate-limited', 'Банер: забагато спроб', banner(result=alert('Забагато спроб. Спробуйте трохи пізніше.')) + hero, stu()),
        ('banner-session-ended', 'Банер: сеанс завершився', banner('<a class="btn btn-secondary" href="login.html">Увійти</a><a class="btn btn-quiet" href="shell--banner-closed.html">Закрити</a>',
                                                                   result=alert('Сеанс завершився. Увійдіть, щоб надіслати лист знову.') +
                                                                   '<p class="proto-note muted small">Прототип: пропозиція аудиту Р-011/Р-012: у продукті банер лишає «Надіслати лист знову», а «Увійти» — посилання під повідомленням (SCREENS, ResendResult); тут «Увійти» стоїть у зоні дій замість повторного надсилання.</p>') + hero, stu()),
        ('banner-failed', 'Банер: лист не надіслано', banner(result=alert('Не вдалося надіслати лист. Спробуйте ще раз.')) + hero, stu()),
        ('banner-closed', 'Банер закрито', hero, stu()),
        ('menu', 'Компактне меню відкрито (студент)', hero, stu(after_main=open_menu)),
        ('menu-guest', 'Компактне меню відкрито (гість)', hero, {**home_t, 'after_main': open_menu}),
        ('signing-out', 'Виходимо…', hero, stu(shell_state='signing-out')),
        ('signout-failed', 'Вихід не підтверджено', hero, stu(shell_state='signout-failed')),
    ], title='Оболонка')

    # ------------------------------------------------------------ global states
    hint = 'Можливо, посилання застаріло або сторінку перенесли.'
    toast = toast_x
    screen('client/not-found', 'Сторінка не знайдена та помилки', [
        ('', '404 · гість', status_page('', 'Сторінку не знайдено', hint, '<a class="btn btn-primary" href="catalog.html">Перейти до каталогу</a><a class="btn btn-secondary" href="home.html">На головну</a>', label='404'), {'title': 'Сторінку не знайдено'}),
        ('signed-in', '404 · студент', status_page('', 'Сторінку не знайдено', hint, '<a class="btn btn-primary" href="../learn/my-learning.html">Моє навчання</a><a class="btn btn-secondary" href="catalog.html">Каталог</a>', label='404'), {'viewer': 'student', 'title': 'Сторінку не знайдено — CourseForge'}),
        ('admin-path', '404 · шлях /admin', status_page('', 'Сторінку не знайдено', hint, '<a class="btn btn-primary" href="../admin/courses.html">Повернутися до адміністрування</a>', label='404'), {'viewer': 'student', 'title': 'Сторінку не знайдено — CourseForge'}),
        ('error', 'Помилка сторінки', status_page('', 'Не вдалося відкрити сторінку', 'Оновіть сторінку, щоб спробувати ще раз.', '<a class="btn btn-primary" href="not-found--error.html">Спробувати ще раз</a><a class="btn btn-secondary" href="home.html">На головну</a>', alert=True)),
        ('session-pending', 'Перевіряємо сеанс', skeleton('Перевіряємо сеанс', 3, h1='Перевіряємо сеанс')),
        ('session-failed', 'Сеанс не перевірено', error_state('Не вдалося перевірити сеанс', 'Оновіть сторінку або спробуйте ще раз.', '<a class="btn btn-secondary" href="not-found--session-failed.html">Спробувати ще раз</a>', h='h1')),
        ('signout-failed', 'Вихід не підтверджено', '', {'shell_state': 'signout-failed', 'viewer': 'student', 'title': 'Вихід не підтверджено — CourseForge'}),
    ], title='Сторінку не знайдено')
