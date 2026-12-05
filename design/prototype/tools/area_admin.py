"""Admin and instructor (/teach) areas, dark-only (SCREENS.md Parts 3–4)."""

AI = {
    'edit': '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    'eye': '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    'trash': '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    'up': '<path d="M12 19V5M6 11l6-6 6 6"/>',
    'down': '<path d="M12 5v14M6 13l6 6 6-6"/>',
    'block': '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
    'restore': '<path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5"/>',
    'key': '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>',
    'grip': '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'video': '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
    'text': '<path d="M5 6h14M5 12h14M5 18h9"/>',
    'image': '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-6-6-8 8"/>',
    'row': '<rect x="3" y="5" width="8" height="14" rx="1.5"/><rect x="13" y="5" width="8" height="14" rx="1.5"/>',
    'task': '<path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>',
}


THINT = '<p class="table-hint muted small">Гортайте таблицю вбік, щоб побачити всі колонки.</p>'  # audit Р-001


def ic(name):
    return f'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">{AI[name]}</svg>'


def iconbtn(name, label, kind='', href=''):
    cls = 'icon-btn icon-btn-plain' + (' icon-danger' if kind == 'danger' else '')
    if href:
        return f'<a class="{cls}" href="{href}" aria-label="{label}" title="{label}">{ic(name)}</a>'
    return f'<button class="{cls}" type="button" aria-label="{label}" title="{label}" disabled>{ic(name)}</button>'  # N04: no outcome in the prototype → disabled


def page_head(eyebrow, h1, lede, actions=''):
    act = f'<div class="actions">{actions}</div>' if actions else ''
    return f'<div class="admin-head"><div class="page-head"><p class="eyebrow">{eyebrow}</p><h1>{h1}</h1><p class="muted">{lede}</p></div>{act}</div>'


def segmented(label, options, selected, name):
    items = ''.join(f'<label class="seg-item"><input type="radio" name="{name}"{" checked" if o == selected else ""}><span>{o}</span></label>' for o in options)
    return f'<fieldset class="segmented"><legend class="sr-only">{label}</legend>{items}</fieldset>'


def pill(text, kind):
    return f'<span class="chip chip-{kind}">{text}</span>'


def strip(items, label):
    cells = ''.join(f'<div><dt>{k}</dt><dd class="num">{v}</dd></div>' for k, v in items)
    return f'<dl class="summary-strip" aria-label="{label}">{cells}</dl>'


def build():
    # ============================================================ course records (list rows ↔ editor pages)
    # One record per course, so a row's title, edit link, preview and delete lead to the same course.
    C = {
        'go': dict(t='Go: конкурентність без болю', slug='go-concurrency', s='published', l=8, n=128, p='1 890 грн', pf='1 890,00 грн', pv='1890', d='03.12.2026, 10:42', u='2026-12-03', owner='Віктор Коваленко',
                   sum='Горутини, канали й контекст на реальних задачах бекенду — від гонок даних до graceful shutdown.', desc='Курс для розробників, які вже пишуть на Go і хочуть упевнено працювати з конкурентністю.'),
        'pg': dict(t='Postgres: індекси й плани запитів', slug='postgres-indexes', s='published', l=6, n=54, p='990 грн', pf='990,00 грн', pv='990', d='02.12.2026, 18:05', u='2026-12-02', owner='Ірина Адмін',
                   sum='Як Postgres обирає план запиту і які індекси справді прискорюють вибірки.', desc='Практичний курс про B-tree, складені й часткові індекси та читання EXPLAIN ANALYZE.'),
        'k8s': dict(t='Kubernetes для бекенд-розробників', slug='kubernetes-backend', s='draft', l=4, n=0, p='', pf='', pv='', d='01.12.2026, 09:13', u='2026-12-01', owner='Віктор Коваленко',
                    sum='Розгортання сервісу в Kubernetes: поди, деплойменти, конфігурація й перевірки готовності.', desc='Курс для бекенд-розробників, які вперше виводять свій сервіс у кластер.'),
        'ts': dict(t='TypeScript для бекенд-розробників', slug='typescript-backend', s='published', l=9, n=37, p='1 490 грн', pf='1 490,00 грн', pv='1490', d='28.11.2026, 16:20', u='2026-11-28', owner='Ірина Адмін',
                   sum='Строгі типи для серверного коду: від валідації вводу до типобезпечних запитів.', desc='Курс для розробників Node.js, які переходять на строгий TypeScript.'),
        'sd': dict(t='Системний дизайн на практиці', slug='system-design', s='archived', l=5, n=12, p='', pf='', pv='', d='20.11.2026, 11:00', u='2026-11-20', owner='Ірина Адмін',
                   sum='Черги, кеші й реплікація на прикладах реальних сервісів.', desc='Курс про компроміси в архітектурі бекенду: доступність, узгодженість і вартість.'),
        'new': dict(t='Go: тестування сервісів', slug='go-testing', s='draft', l=0, n=0, p='', pf='', pv='', d='04.12.2026, 09:30', u='2026-12-04', owner='Ірина Адмін',
                    sum='Табличні тести, фейки й інтеграційні тести для сервісів на Go.', desc='Курс про тестування бекенду на Go: від модульних тестів до перевірок із реальною базою.'),
        'more': dict(t='Go: профілювання і pprof', slug='go-pprof', s='published', l=7, n=64, p='1 290 грн', pf='1 290,00 грн', pv='1290', d='19.11.2026, 10:00', u='2026-11-19', owner='Віктор Коваленко',
                     sum='Як знайти гарячі місця в сервісі на Go за допомогою pprof і трасування.', desc='Курс про профілювання CPU, пам’яті та блокувань у бекенд-сервісах на Go.'),
    }
    st = {'published': ('Опубліковано', 'success'), 'draft': ('Чернетка', 'warning'), 'archived': ('В архіві', 'neutral')}
    ef = lambda s: 'course-editor.html' if s == '' else f'course-editor--{s}.html'
    BASE = {'go': 'published', 'k8s': '', 'pg': 'pg', 'ts': 'ts', 'sd': 'sd', 'new': 'created', 'more': 'paged'}
    IBASE = {'go': 'instructor-go', 'k8s': 'instructor'}

    def ed_sfx(key, part='base', inst=False, status=''):
        """Editor page suffix. part: base | lessons | access | result (status = the status after a transition)."""
        if inst:
            if part == 'base':
                return IBASE[key]
            if part == 'result':
                return f'i-{key}-{status}'
            return f'{part}-instructor' if key == 'go' else f'{key}-{part}-instructor'
        if part == 'base':
            return BASE[key]
        if part == 'result':
            return {'archived': 'archived', 'published': 'restored'}[status] if key == 'go' else f'{key}-{status}'
        return part if key == 'go' else f'{key}-{part}'

    def mark(body, href):
        """The control that opens an auto-open dialog state gets focus back when the dialog closes."""
        return body.replace(f'href="{href}"', f'href="{href}" data-opens-dialog', 1)

    import re as _re

    def disable_links(html, keep=()):
        """Every <a class="btn…"> / icon link in `html` becomes a disabled button (keeps hrefs listed in `keep`)."""
        def sub(m):
            cls, href, rest, inner = m.group(1), m.group(2), m.group(3), m.group(4)
            if href in keep:
                return m.group(0)
            return f'<button class="{cls}" type="button"{rest} disabled>{inner}</button>'
        return _re.sub(r'<a class="((?:btn|icon-btn)[^"]*)" href="([^"]*)"([^>]*)>(.*?)</a>', sub, html, flags=_re.S)

    def to_forbidden(html, base, files):
        """audit Р-075 (proposal): for a refused instructor the page's filters and search are shown disabled with a reason,
        not as controls that reset or reload the same refusal."""
        html = _re.sub(r'<a class="seg-link" href="[^"]*"( aria-current="page")?>(.*?)</a>',
                       lambda m: f'<span class="seg-link" aria-disabled="true"{m.group(1) or ""}>{m.group(2)}</span>', html, flags=_re.S)
        html = _re.sub(r'<(input|select|textarea)\b(?![^>]*\bdisabled\b)', r'<\1 disabled', html)
        html = _re.sub(r'<button\b(?![^>]*\bdisabled\b)([^>]*)>', r'<button\1 disabled>', html)
        html = _re.sub(r'<a class="(btn[^"]*)" href="[^"]*"([^>]*)>(.*?)</a>', r'<button class="\1" type="button"\2 disabled>\3</button>', html, flags=_re.S)
        html = html.replace(' onchange="location.href=this.value"', '')
        return html + '<p class="muted small proto-note">Прототип: пропозиція аудиту Р-075 — без прав фільтри й пошук вимкнено; у продукті вони активні й ведуть до тієї самої відмови.</p>'

    def nav_select(fid, label, options, cls='field field-inline'):
        """A select that navigates on change (same one-line pattern as the catalog sort). options: [(file, text, selected)]."""
        opts = ''.join(f'<option value="{f}"{" selected" if s else ""}>{t}</option>' for f, t, s in options)
        return f'<div class="{cls}"><label for="{fid}">{label}</label><select class="select" id="{fid}" onchange="location.href=this.value">{opts}</select></div>'

    # ============================================================ admin course list
    LIST = ['go', 'pg', 'k8s', 'ts', 'sd']
    preview_href = '../client/course--admin.html'
    PREVIEW = {'go': preview_href, 'pg': '../client/course--postgres.html', 'ts': '../client/course--typescript.html'}  # courses with a public page in the prototype

    def course_rows(keys, inst=False):
        out = []
        for k in keys:
            c = C[k]
            t, s = c['t'], c['s']
            edit = ef(ed_sfx(k, inst=inst))
            acts = iconbtn('edit', f'Редагувати курс «{t}»', href=edit)
            if s == 'published' and k in PREVIEW:
                acts += iconbtn('eye', f'Переглянути курс «{t}»', href=PREVIEW[k])
            if s == 'draft':
                acts += iconbtn('trash', f'Видалити чернетку «{t}»', 'danger', href='courses--instructor-delete.html' if inst else 'courses--delete.html')
            out.append(f'<tr><th scope="row"><a class="cell-title" href="{edit}">{t}</a><span class="muted small">уроків: {c["l"]}</span></th>'
                       f'<td>{pill(*st[s])}</td><td class="num">{c["n"]}</td><td class="num">{c["p"] or "Безкоштовно"}</td><td class="muted small num">{c["d"]}</td><td><span class="row-actions">{acts}</span></td></tr>')
        return ''.join(out)

    # 25-course data set for pagination: page 1 = 20 rows, page 2 = 5 rows (limit 20 per page)
    MORE = [
        ('Rust для Go-розробників', 'draft', 3, 0, 'Безкоштовно'), ('gRPC на практиці', 'published', 6, 41, '1 190 грн'),
        ('Redis: кеші й черги', 'published', 5, 73, '890 грн'), ('Kafka для бекенду', 'draft', 2, 0, 'Безкоштовно'),
        ('Спостережність: логи, метрики, трейси', 'published', 8, 52, '1 390 грн'), ('Безпека вебзастосунків', 'published', 9, 88, '1 590 грн'),
        ('SQL для аналітиків', 'archived', 6, 19, '690 грн'), ('Docker без магії', 'published', 5, 140, 'Безкоштовно'),
        ('Linux для розробника', 'published', 7, 97, '790 грн'), ('Архітектура модульного моноліту', 'draft', 4, 0, 'Безкоштовно'),
        ('Тестування React-застосунків', 'published', 6, 33, '1 090 грн'), ('HTTP і REST API', 'published', 5, 120, 'Безкоштовно'),
        ('Алгоритми для співбесід', 'archived', 10, 8, '990 грн'), ('Git для команд', 'published', 4, 156, 'Безкоштовно'),
        ('CI/CD з нуля', 'draft', 3, 0, 'Безкоштовно'), ('Мікросервіси: коли не треба', 'published', 6, 22, '1 190 грн'),
        ('PostGIS для геоданих', 'draft', 2, 0, 'Безкоштовно'), ('Terraform для бекенду', 'published', 5, 17, '1 290 грн'),
        ('WebSocket і SSE', 'published', 4, 29, '890 грн'),
    ]

    def more_rows(items, first=0):
        # N04: these courses have no editor pages in the prototype: title is plain text, «Редагувати» is disabled (note under the table)
        out = []
        for i, (t, s, l, n, p) in enumerate(items, first):
            acts = f'<button class="icon-btn icon-btn-plain" type="button" aria-label="Редагувати курс «{t}» (у прототипі недоступно)" title="У прототипі недоступно" disabled>{ic("edit")}</button>'
            out.append(f'<tr><th scope="row"><span class="cell-title">{t}</span><span class="muted small">уроків: {l}</span></th>'
                       f'<td>{pill(*st[s])}</td><td class="num">{n}</td><td class="num">{p}</td><td class="muted small num">{18 - i // 2:02d}.11.2026, 1{i % 10}:00</td><td><span class="row-actions">{acts}</span></td></tr>')
        return ''.join(out)

    def course_table(rows, sort='recent', pager=('1', '1', '', ''), inst=False):
        pre = 'courses--instructor-' if inst else 'courses--'
        hrefs = {'recent': 'courses--instructor.html' if inst else 'courses.html', 'title': pre + 'sort-title.html', 'students': pre + 'sort-students.html', 'price': pre + 'sort-price.html'}

        def th(key, label):
            on = sort == key
            arrow = (' ↑' if key == 'title' else ' ↓') if on else ''
            aria = f' aria-sort="{"ascending" if key == "title" else "descending"}"' if on else ''
            return f'<th scope="col"{aria}><a class="sort" href="{hrefs[key]}">{label}{arrow}</a></th>'
        page, total, prev, nxt = pager
        pg = lambda h, t: f'<a class="btn btn-secondary" href="{h}">{t}</a>' if h else f'<button class="btn btn-secondary" type="button" disabled>{t}</button>'
        return f'''{THINT}<div class="table-wrap" role="region" aria-label="Курси" tabindex="0">
<table class="data-table"><caption class="sr-only">Курси</caption>
<thead><tr>{th('title', 'Назва')}<th scope="col">Статус</th>{th('students', 'Студенти')}{th('price', 'Ціна')}{th('recent', 'Оновлено')}<th scope="col"><span class="sr-only">Дії</span></th></tr></thead>
<tbody>{rows}</tbody></table></div>
<nav class="pager" aria-label="Сторінки курсів"><span class="muted num">Сторінка {page} з {total}</span><span class="pager-links">{pg(prev, 'Назад')}{pg(nxt, 'Далі')}</span></nav>'''

    def filters(q='', status='Усі', count=5, sort='recent', inst=False):
        pre = 'courses--instructor-' if inst else 'courses--'
        sort_files = {'recent': 'courses--instructor.html' if inst else 'courses.html', 'title': pre + 'sort-title.html', 'students': pre + 'sort-students.html', 'price': pre + 'sort-price.html'}
        sort_sel = nav_select('sort-m', 'Сортувати', [(sort_files[k], lbl, k == sort) for k, lbl in [('recent', 'Оновлено: спершу нові'), ('title', 'Назва: А–Я'), ('students', 'Студенти: спершу більше'), ('price', 'Ціна: спершу дорожчі')]], 'field mobile-sort')
        seg_links = {'Усі': 'courses--instructor.html' if inst else 'courses.html', 'Чернетка': pre + 'filter-draft.html', 'Опубліковано': pre + 'filter-published.html', 'В архіві': pre + 'filter-archived.html'}
        seg = ''.join(f'<a class="seg-item seg-link" href="{h}"{" aria-current=\"true\"" if o == status else ""}><span>{o}</span></a>' for o, h in seg_links.items())
        return f'''<div class="filter-bar"><search><form class="search-row" action="{pre}search.html">{field('Пошук курсів', 'q', 'search', placeholder='Назва курсу', required=False, value=q, hint='У прототипі пошук показує приклад для «бекенд».')}<button class="btn btn-secondary" type="submit">Знайти</button></form></search>
<nav class="segmented" aria-label="Фільтр за статусом курсу">{seg}</nav><span class="muted small">Курсів: {count}</span>
{sort_sel}</div>'''
    head = page_head('Керування вмістом', 'Курси', 'Керуйте курсами, доступами й публікаціями в одному місці.', '<a class="btn btn-primary" href="courses--create.html">Створити курс</a>')
    summary = strip([('Курси', 5), ('Опубліковано', 3), ('Чернеток', 1)], 'Підсумок курсів')
    sort_key = {'title': lambda k: C[k]['t'], 'students': lambda k: -C[k]['n'], 'price': lambda k: -int(C[k]['pv'] or 0)}
    ordered = lambda keys, sort: sorted(keys, key=sort_key[sort]) if sort != 'recent' else keys

    def listing(keys=LIST, sort='recent', msg='', **f):
        return head + summary + filters(sort=sort, **f) + msg + course_table(course_rows(ordered(keys, sort)), sort)
    full = listing()
    owner_sel = '<div class="field"><label for="owner">Власник</label><select class="select" id="owner"><option>Ірина Адмін</option><option>Віктор Коваленко</option></select></div>'
    new = C['new']
    create_form = lambda action, top, title, slug, slug_err='', summary_err='': f'''<form class="dialog-form" action="{action}">{top}
  {field('Назва', 'title', value=title, maxlength='200')}
  {field('Slug', 'slug', value=slug, error=slug_err, hint='' if slug_err else 'Використовуйте малі латинські літери, цифри й одинарні дефіси.', maxlength='120')}
  {field('Короткий опис', 'summary', textarea=True, value='' if summary_err else new['sum'], error=summary_err, required=not summary_err, maxlength='500')}
  {field('Опис', 'description', textarea=True, value=new['desc'], maxlength='20000')}
  {owner_sel}
  <div class="dialog-actions"><button class="btn btn-secondary" type="button">Закрити</button><button class="btn btn-primary" type="submit">Створити</button></div>
</form>'''
    create = dialog('Створити курс', create_form('course-editor--created.html', '', new['t'], new['slug']))
    create_err = dialog('Створити курс', create_form('courses--create-slug-taken.html', f'''
  <div class="callout callout-error" role="alert" tabindex="-1" autofocus>{ICON['alert']}<div><p><b>Виправте помилки у формі</b></p><ul class="err-list"><li><a href="#slug">Slug</a></li><li><a href="#summary">Короткий опис</a></li></ul></div></div>''',
                                                     new['t'], 'Go Testing', 'Використовуйте малі латинські літери, цифри й одинарні дефіси.', 'Введіть значення.'))
    create_taken = dialog('Створити курс', create_form('course-editor--created.html', f'''
  <div class="callout callout-error" role="alert">{ICON['alert']}<div><p>Курс із таким slug уже існує. Список курсів оновлено.</p><p><a href="{ef(BASE['go'])}">Відкрити наявний курс</a></p></div></div>''',
                                                       'Go: конкурентність на практиці', 'go-concurrency'))
    k8s = C['k8s']
    delete = dialog('Видалити чернетку', f'<p class="muted">Курс «{k8s["t"]}» буде видалено назавжди. Цю дію не можна скасувати.</p><div class="dialog-actions"><button class="btn btn-secondary" type="button">Скасувати</button><a class="btn btn-danger" href="courses--deleted.html">Підтвердити видалення курсу</a></div>')
    i_delete = delete.replace('courses--deleted.html', 'courses--instructor-deleted.html')
    deleted_msg = '<p class="callout callout-success" role="status" tabindex="-1">' + ICON['check'] + 'Курс видалено.</p>'
    I = {'viewer': 'instructor'}

    def i_listing(keys=('go', 'k8s'), sort='recent', msg='', status='Усі', q=''):
        own = list(keys) if msg else ['go', 'k8s']  # the strip counts all own courses, not the filtered rows
        s = strip([('Курси', len(own)), ('Опубліковано', sum(C[k]['s'] == 'published' for k in own)), ('Чернеток', sum(C[k]['s'] == 'draft' for k in own))], 'Підсумок курсів')
        rows = course_rows(ordered(list(keys), sort), inst=True)
        table = course_table(rows, sort, inst=True) if keys else empty_state('Курсів не знайдено', 'Змініть пошук або статус чи очистьте фільтри.', '<a class="btn btn-secondary" href="courses--instructor.html">Очистити фільтри</a>', icon='search')
        return head + s + filters(q, status, len(keys), sort, inst=True) + msg + table
    big_strip = strip([('Курси', 25), ('Опубліковано', 15), ('Чернеток', 6)], 'Підсумок курсів')
    more_head = f'<tr><th scope="row"><a class="cell-title" href="{ef(BASE["more"])}">{C["more"]["t"]}</a><span class="muted small">уроків: 7</span></th><td>{pill(*st["published"])}</td><td class="num">64</td><td class="num">1 290 грн</td><td class="muted small num">19.11.2026, 10:00</td><td><span class="row-actions">{iconbtn("edit", "Редагувати курс «" + C["more"]["t"] + "»", href=ef(BASE["more"]))}</span></td></tr>'
    paged_note = f'<p class="proto-note muted small">Прототип: редактори 19 додаткових курсів не відтворено — їхня назва не є посиланням, а «Редагувати» вимкнено. Повний редактор: «{C["more"]["t"]}» (<a href="{ef(BASE["more"])}">відкрити</a>) і п’ять курсів першої таблиці.</p>'
    page1 = course_rows(LIST) + more_head + more_rows(MORE[:14])
    page2 = more_rows(MORE[14:], 14)
    screen('admin/courses', 'Курси (адмінка)', [
        ('', 'Список (адміністратор), сортування «Оновлено»', full),
        ('sort-title', 'Сортування за назвою А–Я', listing(sort='title')),
        ('sort-students', 'Сортування за студентами', listing(sort='students')),
        ('sort-price', 'Сортування за ціною', listing(sort='price')),
        ('filter-draft', 'Фільтр «Чернетка»', head + summary + filters(status='Чернетка', count=1) + course_table(course_rows(['k8s']))),
        ('filter-published', 'Фільтр «Опубліковано»', head + summary + filters(status='Опубліковано', count=3) + course_table(course_rows(['go', 'pg', 'ts']))),
        ('filter-archived', 'Фільтр «В архіві»', head + summary + filters(status='В архіві', count=1) + course_table(course_rows(['sd']))),
        ('search', 'Пошук «бекенд»: знайдено 2', head + summary + filters('бекенд', count=2) + course_table(course_rows(['k8s', 'ts']))),
        ('paged', 'Багато курсів: сторінка 1 з 2', head + big_strip + filters(count=25) + course_table(page1, pager=('1', '2', '', 'courses--page-2.html')) + paged_note),
        ('page-2', 'Багато курсів: сторінка 2 з 2', head + big_strip + filters(count=25) + course_table(page2, pager=('2', '2', 'courses--paged.html', '')) + paged_note),
        ('instructor', 'Список (викладач, свої курси)', i_listing(), I),
        ('instructor-sort-title', 'Викладач: сортування за назвою', i_listing(sort='title'), I),
        ('instructor-sort-students', 'Викладач: сортування за студентами', i_listing(sort='students'), I),
        ('instructor-sort-price', 'Викладач: сортування за ціною', i_listing(sort='price'), I),
        ('instructor-filter-draft', 'Викладач: фільтр «Чернетка»', i_listing(('k8s',), status='Чернетка'), I),
        ('instructor-filter-published', 'Викладач: фільтр «Опубліковано»', i_listing(('go',), status='Опубліковано'), I),
        ('instructor-filter-archived', 'Викладач: фільтр «В архіві» — нічого', i_listing((), status='В архіві'), I),
        ('instructor-search', 'Викладач: пошук «бекенд»', i_listing(('k8s',), q='бекенд'), I),
        ('instructor-delete', 'Викладач: видалити чернетку', mark(i_listing(), 'courses--instructor-delete.html'), {**I, 'after_main': i_delete}),
        ('instructor-deleted', 'Викладач: курс видалено', i_listing(('go',), msg=deleted_msg), I),
        ('create', 'Створити курс', mark(full, 'courses--create.html'), {'after_main': create}),
        ('create-errors', 'Створити: помилки', mark(full, 'courses--create.html'), {'after_main': create_err}),
        ('create-slug-taken', 'Створити: slug уже зайнятий', mark(full, 'courses--create.html'), {'after_main': create_taken}),
        ('delete', 'Видалити чернетку', mark(full, 'courses--delete.html'), {'after_main': delete}),
        ('deleted', 'Курс видалено (Kubernetes)', head + strip([('Курси', 4), ('Опубліковано', 3), ('Чернеток', 0)], 'Підсумок курсів') + filters(count=4) + deleted_msg + course_table(course_rows([k for k in LIST if k != 'k8s']))),
        ('deleted-new', 'Курс видалено з редактора (новий курс)', head + summary + filters() + deleted_msg + course_table(course_rows(LIST))),
        ('loading', 'Завантаження', head + skeleton('Завантажуємо курси', 5)),
        ('error', 'Помилка', head + error_state('Не вдалося завантажити курси', 'Оновіть сторінку, щоб спробувати ще раз.', '<a class="btn btn-secondary" href="courses.html">Спробувати ще раз</a>')),
        ('empty', 'Курсів ще немає', head + strip([('Курси', 0), ('Опубліковано', 0), ('Чернеток', 0)], 'Підсумок курсів') + empty_state('Курсів ще немає', 'Створені курси з’являться в цьому списку.') + '<nav class="pager" aria-label="Сторінки курсів"><span class="muted">Немає сторінок</span></nav>'),
        ('empty-filtered', 'Нічого не знайдено', head + summary + filters('rust', count=0) + empty_state('Курсів не знайдено', 'Змініть пошук або статус чи очистьте фільтри.', '<a class="btn btn-secondary" href="courses.html">Очистити фільтри</a>', icon='search') + '<nav class="pager" aria-label="Сторінки курсів"><span class="muted">Немає сторінок</span></nav>'),
        ('not-found', '404 в адмінці', status_page('', 'Сторінку не знайдено', 'Можливо, посилання застаріло або сторінку перенесли.', '<a class="btn btn-primary" href="courses.html">Повернутися до адміністрування</a>', label='404')),
    ], surface='admin', viewer='admin', current='courses', area='admin', title='Адміністрування курсів')

    # ============================================================ back-office shell and guards (SCREENS.md §1, Part 4 §0)
    # R04: the auto-opened drawer returns focus to its trigger (the top-bar menu button) when it closes
    open_drawer = "<script>(function(){var d=document.getElementById('drawer');d.addEventListener('close',function(){var b=document.querySelector('button.drawer');if(b&&b.offsetParent)b.focus();else document.getElementById('main').focus();});d.showModal();})();</script>"
    # N05/A01: a failed sign-out still ends the session locally → the app shows a signed-out (guest, client) page with the failure toast
    signed_out_home = '''<section class="home-hero" aria-labelledby="home-h">
  <div class="home-copy">
    <span class="chip chip-outline">Практичне навчання для розробників</span>
    <h1 id="home-h">Навички, які працюють у <em>production</em></h1>
    <p class="lede">Від першого рішення до надійної системи. Поглиблюйте знання архітектури, бекенду та інтерфейсів на практиці.</p>
    <div class="actions"><a class="btn btn-primary" href="../client/catalog.html">Переглянути курси <span aria-hidden="true">↗</span></a></div>
  </div>
</section>
<p class="proto-note muted small">Прототип: сервер не підтвердив вихід, але сеанс у браузері вже завершено — застосунок показує головну сторінку для гостя.</p>'''
    so_toast = ('<div class="toast" role="status">' + ICON['info'] + '<p>Сеанс у браузері завершено, але сервер не підтвердив вихід. Спробуйте ще раз пізніше.</p>'
                '<button class="icon-btn icon-btn-plain" type="button" aria-label="Закрити" onclick="this.closest(\'.toast\').remove()">' + ICON['x'] + '</button></div>')
    signed_out_kw = {'surface': 'client', 'viewer': 'guest', 'current': '', 'after_main': so_toast, 'title': 'CourseForge — навчання через практику'}
    nf = lambda back: status_page('', 'Сторінку не знайдено', 'Можливо, посилання застаріло або сторінку перенесли.', f'<a class="btn btn-primary" href="{back}">Повернутися до адміністрування</a>', label='404')
    screen('admin/shell', 'Оболонка адмінки', [
        # audit Р-076: the drawer opens only where the sidebar is hidden (its trigger is visible, ≤52rem)
        ('', 'Меню відкрите на вузькій ширині (модальне, «Закрити меню»)', '<p class="proto-note muted small">Прототип: висувне меню відкривається лише на вузькій ширині (до 52rem), де немає бічної панелі. На широкому екрані цей стан збігається зі списком курсів.</p>' + full,
         {'after_main': open_drawer.replace("d.showModal();", "var t=document.querySelector('button.drawer');if(t&&t.offsetParent)d.showModal();")}),
        ('signing-out', 'Вихід: «Виходимо…»', full, {'shell_state': 'signing-out'}),
        ('signout-failed', 'Вихід не підтверджено: сеанс завершено локально (гостьова сторінка + сповіщення)', signed_out_home, dict(signed_out_kw)),
        ('route-pending', 'Перевіряємо сеанс (ProtectedRoutePending)', skeleton('Перевіряємо сеанс', 3, h1='Адміністрування'), {'current': ''}),
        ('guard-failure', 'Сеанс не перевірено (ProtectedRouteFailure)', error_state('Не вдалося перевірити сеанс', 'Оновіть сторінку або спробуйте ще раз.', '<a class="btn btn-secondary" href="shell--guard-failure.html">Спробувати ще раз</a>', h='h1'), {'current': ''}),
        # audit Р-075 / SCREENS.md §0 «a refused student on /admin gets the client shell with a 404» (signed-in 404 actions)
        ('student', 'Студент відкрив /admin → 404 у клієнтській оболонці', status_page('', 'Сторінку не знайдено', 'Можливо, посилання застаріло або сторінку перенесли.',
                                                                          '<a class="btn btn-primary" href="../learn/my-learning.html">Моє навчання</a><a class="btn btn-secondary" href="../client/catalog.html">Каталог</a>', label='404'),
         {'surface': 'client', 'viewer': 'student', 'current': '', 'title': 'Сторінку не знайдено'}),
        ('instructor-admin-only', 'Викладач відкрив /admin/users → 404', nf('courses--instructor.html'), {'viewer': 'instructor', 'current': ''}),
    ], surface='admin', viewer='admin', current='courses', area='admin', title='Адміністрування')

    # ============================================================ course editor
    NEXT_ST ={'draft': 'published', 'published': 'archived', 'archived': 'published'}
    TRANS = {'draft': 'Опублікувати', 'published': 'Архівувати', 'archived': 'Відновити'}
    DEL = {('k8s', False): 'delete', ('new', False): 'created-delete', ('k8s', True): 'instructor-delete'}
    free_sfx = lambda key: 'price-free' if key == 'go' else f'{BASE[key]}-free'
    ok = lambda text: f'<p class="callout callout-success" role="status" tabindex="-1">{ICON["check"]}{text}</p>'
    bad = lambda text: f'<p class="callout callout-error" role="alert">{ICON["alert"]}{text}</p>'
    note = lambda text: f'<p class="proto-note muted small">{text}</p>'
    # N04: a control without an outcome snapshot renders disabled
    btn = lambda text, href='', kind='secondary', extra='': f'<a class="btn btn-{kind}" href="{href}"{extra}>{text}</a>' if href else f'<button class="btn btn-{kind}" type="button"{extra}{"" if "disabled" in extra else " disabled"}>{text}</button>'

    def ed_head(key, status=None, inst=False):
        status = status or C[key]['s']
        lbl, kind = st[status]
        prev = ''
        if status == 'published':
            prev = (f'<a class="btn btn-secondary" href="{PREVIEW[key]}">Перегляд</a>' if key in PREVIEW else
                    '<button class="btn btn-secondary" type="button" disabled title="Публічну сторінку цього курсу в прототипі не відтворено">Перегляд</button>')
        back = 'courses--instructor.html' if inst else 'courses.html'
        return f'''<a class="crumb" href="{back}"><span aria-hidden="true">←</span> Усі курси</a>
{page_head('Робоча область курсу', C[key]['t'], 'Відредагуйте деталі та підготуйте курс до публікації.', pill(lbl, kind) + prev)}'''

    def tabs(active, key='go', inst=False):
        names = [('Огляд', ef(ed_sfx(key, 'base', inst))), ('Уроки', ef(ed_sfx(key, 'lessons', inst))), ('Доступ', ef(ed_sfx(key, 'access', inst)))]
        return '<nav class="tabs" aria-label="Розділи курсу">' + ''.join(
            f'<a href="{h}"{" aria-current=\"page\"" if n == active else ""}>{n}</a>' for n, h in names) + '</nav>'

    def savebar(dirty=False, save=''):
        clean = '' if dirty else '<span class="proto-note muted small">Прототип: вимкнені кнопки цієї сторінки показано в інших станах; збереження — у стані <a href="course-editor--dirty.html">«Незбережені зміни»</a>.</span>'
        return (f'<div class="savebar" role="region" aria-label="Збереження"><span class="muted small" aria-live="polite">{"Незбережені зміни" if dirty else ""}</span>{clean}'
                f'{btn("Зберегти зміни", save if dirty else "", "primary")}</div>')

    def overview(key, status=None, inst=False, dirty=False, msg='', price_state=None, price_val=None, price_now=None, price_save='', price_tag=''):
        c = C[key]
        status = status or c['s']
        price_state = price_state or ('paid' if c['pv'] else 'free')
        slug_hint = 'Slug залишається незмінним після першої публікації.' if status != 'draft' else 'Використовуйте малі латинські літери, цифри й одинарні дефіси.'
        owner = (f'<div class="field"><label for="owner">Власник</label><input class="input" id="owner" value="{c["owner"]}" readonly></div>' if inst else
                 '<div class="field"><label for="owner">Власник</label><select class="select" id="owner">' + ''.join(f'<option{" selected" if o == c["owner"] else ""}>{o}</option>' for o in ('Віктор Коваленко', 'Ірина Адмін')) + '</select></div>')
        trans = btn(TRANS[status], '', 'primary', ' disabled') if dirty else btn(TRANS[status], ef(ed_sfx(key, 'result', inst, NEXT_ST[status]) + price_tag), 'primary')
        status_note = '<p class="muted small">Збережіть зміни, перш ніж змінювати статус.</p>' if dirty else ''
        price = ''
        if not inst:
            cur = f'Поточна ціна: {price_now or c["pf"]}.' if price_state == 'paid' else 'Курс безкоштовний.'
            free_note = '<p class="muted small">Студенти, які вже мають прогрес у цьому курсі, збережуть доступ без оплати.</p>' if price_state == 'free' else ''
            dirty_note = '<p class="callout callout-warning small">' + ICON['info'] + 'Спершу збережіть зміни курсу — ціна зберігається окремо.</p>' if dirty else ''
            save_price = btn('Зберегти ціну', price_save, 'primary') if (price_save and not dirty) else btn('Зберегти ціну', '', 'primary', ' disabled')
            make_free = ''
            if price_state == 'paid':
                make_free = btn('Зробити безкоштовним', '', 'secondary', ' disabled') if dirty else btn('Зробити безкоштовним', ef(free_sfx(key)))
            val = price_val if price_val is not None else (c['pv'] if price_state == 'paid' else '')
            typed = ''
            if key == 'go' and price_state == 'paid' and not dirty and not price_save and price_val is None:
                typed = '<p class="small"><a href="course-editor--price-edit.html">Приклад: введено нову ціну 2190</a> <span class="muted">(у прототипі введене значення не вмикає кнопку)</span></p>'
            price = f'''<section class="card ed-card" aria-labelledby="price-h"><div class="card-head"><h2 id="price-h">Ціна курсу</h2><span class="chip chip-outline">Зберігається одразу</span></div>
      <p>{cur}</p>{free_note}{dirty_note}
      {field('Ціна, грн', 'price', inputmode='decimal', value=val, required=False, hint='Ціле число або з копійками, наприклад 1890 чи 1890,50.')}
      {typed}<div class="actions">{save_price}{make_free}</div></section>'''
        danger = ''
        if status == 'draft':
            danger = f'''<section class="card ed-card danger-card" aria-labelledby="del-h"><h2 id="del-h">Видалити чернетку</h2><p class="muted">Видалення курсу незворотне, і видалити можна лише чернетку.</p><div>{btn('Видалити чернетку', ef(DEL[(key, inst)]), 'danger')}</div></section>'''
        notice = ('<p class="callout callout-info small">' + ICON['info'] + 'Відсутні транскрипти з’являться автоматично, щойно система розпізнає мовлення з відео уроків.</p>') if status == 'draft' and c['l'] else ''
        return f'''{ed_head(key, status, inst)}{tabs('Огляд', key, inst)}{msg}
<div class="editor-grid">
  <div class="editor-main">
    <section class="card ed-card" aria-labelledby="info-h"><h2 id="info-h">Відомості про курс</h2>
      {field('Назва', 'ctitle', value=c['t'] + (' — оновлено' if dirty else ''), maxlength='200')}
      <div class="field"><label for="cslug">Slug</label><input class="input" id="cslug" value="{c['slug']}"{" disabled" if status != 'draft' else ""} aria-describedby="cslug-hint"><p class="field-hint" id="cslug-hint">{slug_hint}</p></div>
      {field('Короткий опис', 'csum', textarea=True, value=c['sum'], maxlength='500')}
      {field('Опис', 'cdesc', textarea=True, value=c['desc'], maxlength='20000')}
      {owner}
    </section>
    {price}
  </div>
  <div class="editor-side">
    <section class="card ed-card" aria-labelledby="status-h"><h2 id="status-h">Статус курсу</h2><p class="muted small">Опублікуйте, щоб відкрити курс студентам; архівуйте, щоб сховати.</p>
      {notice}<div>{trans}</div>{status_note}</section>
    <section class="card ed-card" aria-labelledby="short-h"><h2 id="short-h">Коротко</h2><dl class="facts-list"><div><dt>Уроки</dt><dd class="num">{c['l']}</dd></div><div><dt>Студенти</dt><dd class="num">{c['n']}</dd></div><div><dt>Оновлено</dt><dd class="num">{c['u']}</dd></div></dl></section>
    {danger}
  </div>
</div>
{savebar(dirty, 'course-editor--saved.html')}'''

    # ---- lessons tab: video card (§3c)
    VLBL = {'none': 'Немає відео', 'created': 'Завантаження створено', 'uploading': 'Завантаження', 'interrupted': 'Завантаження', 'queued': 'У черзі',
            'queued-overdue': 'У черзі', 'processing': 'Обробка', 'processing-overdue': 'Обробка', 'awaiting': 'Очікує аудіодоріжку', 'ready': 'Готово', 'failed': 'Помилка'}

    def video_card(state, uid='v', fname='goroutines-scheduler.mp4', links=None):
        links = links or {}
        hdr = '<div class="card-head"><h4>Відео уроку</h4><span class="chip chip-outline">Зберігається одразу</span></div>'
        if state == 'unsaved':
            return f'<section class="sub-card" aria-label="Відео уроку"><div class="card-head"><h4>Відео уроку</h4></div><p class="muted small">Збережіть курс, перш ніж додавати відео до цього уроку.</p></section>'
        if state == 'loading':
            return f'<section class="sub-card" aria-label="Відео уроку">{hdr}<p class="muted small" role="status"><span class="spinner" aria-hidden="true"></span> Завантажуємо стан відео…</p></section>'
        guide = '<p class="muted small">MP4, MOV або MKV, до 2 ГіБ.</p>'
        pick = lambda t: f'<label class="btn btn-secondary file-btn">{t}<input type="file" accept="video/mp4,video/quicktime,video/x-matroska"></label>'
        retry = btn('Повторити обробку відео', links.get('retry', ''), 'secondary', '' if links.get('retry') else ' disabled')
        cancel = btn('Скасувати завантаження', links.get('cancel', ''), 'danger', '' if links.get('cancel') else ' disabled')
        name = f'<p class="muted small">{fname}</p>'
        indet = f'<div class="meter"><span class="small" id="{uid}-pr">Обробка відео</span><progress max="100" aria-labelledby="{uid}-pr"></progress></div>'
        meter = lambda v, t: f'<div class="meter"><span class="small" id="{uid}-up">Завантаження відео</span><progress value="{v}" max="100" aria-labelledby="{uid}-up">{v}%</progress><span class="small muted num">{t}</span></div>'
        kind = {'awaiting': 'warning', 'ready': 'success', 'failed': 'danger'}.get(state, 'neutral')
        body, acts = {
            'none': ('', pick('Завантажити відео') + guide),
            'created': (name + meter(0, '0% · 0 з 2,00 ГіБ'), ''),
            'uploading': (name + meter(62, '62% · 1,24 з 2,00 ГіБ'), ''),
            'interrupted': (name + '<p class="callout callout-warning small">' + ICON['info'] + 'Завантаження перервано. Оберіть той самий файл, щоб продовжити, або скасуйте й почніть знову.</p>',
                            pick('Обрати файл для продовження') + cancel + guide),
            'queued': (name + indet, ''),
            'queued-overdue': (name + indet, retry),
            'processing': (name + indet, ''),
            'processing-overdue': (name + indet, retry),
            'awaiting': (name + '<p class="muted small">Відео оброблено, але в ньому немає звуку. Додайте аудіодоріжку нижче, щоб урок можна було переглядати.</p>', pick('Замінити відео') + guide),
            'ready': (name, pick('Замінити відео') + guide),
            'failed': (name + '<p class="callout callout-error small" role="alert">' + ICON['alert'] + 'Формат вихідного файла не підтримується.</p>', pick('Завантажити відео') + retry + guide),
        }[state]
        act = f'<div class="actions">{acts}</div>' if acts else ''
        return f'<section class="sub-card" aria-label="Відео уроку">{hdr}<div class="row-between">{pill(VLBL[state], kind)}</div>{body}{act}</section>'

    # ---- audio tracks (§3d)
    LANGS = ['Українська', 'Англійська', 'Польська', 'Німецька', 'Французька', 'Іспанська', 'Не визначено']

    def track(name, state='ready', default=False, links=None, last=False, uid='t'):
        links = links or {}
        pills = pill({'ready': 'Готово', 'processing': 'Обробка', 'uploading': 'Завантаження', 'interrupted': 'Завантаження'}[state], 'success' if state == 'ready' else 'neutral')
        if default:
            pills += ' ' + pill('За замовчуванням', 'outline')
        sw = '<label class="checkbox"><input type="checkbox" role="switch"><span>Кілька мов</span></label>'
        extra, acts = '', ''
        if state == 'ready':
            q = lambda t, k: btn(t, links.get(k, ''), 'quiet')
            acts = ('' if default else q('Зробити основною', 'default')) + q('Змінити', 'edit') + ('' if (last or default) else q('Видалити', 'delete'))
            if last:
                extra = '<p class="muted small full">Остання готова доріжка: щоб її видалити, спершу додайте іншу.</p>'
        elif state == 'processing':
            extra = f'<div class="meter full"><span class="small" id="{uid}">Обробка доріжки {name}</span><progress max="100" aria-labelledby="{uid}"></progress></div>'
        elif state == 'uploading':
            extra = f'<div class="meter full"><span class="small" id="{uid}">Завантаження аудіо</span><progress value="45" max="100" aria-labelledby="{uid}">45%</progress><span class="small muted num">45% · 104 з 230 МіБ</span></div>'
        else:
            acts = '<label class="btn btn-secondary file-btn">Обрати файл для продовження<input type="file" accept="audio/mp4,audio/mpeg,audio/aac"></label>' + btn('Скасувати завантаження', links.get('cancel', ''), 'danger', '' if links.get('cancel') else ' disabled')
            extra = '<p class="muted small full">M4A, MP3 або AAC, до 500 МіБ.</p>'
        return f'<li><span><b>{name}</b> {pills}</span>{sw if state == "ready" else ""}<span class="row-actions">{acts}</span>{extra}</li>'

    def audio(kind='default', links=True):
        L = (lambda d: d) if links else (lambda d: {})
        en_links = L({'default': 'course-editor--audio-default.html', 'edit': 'course-editor--audio-edit.html', 'delete': 'course-editor--audio-delete.html'})
        uk_links = L({'edit': 'course-editor--audio-edit-uk.html'})
        rows = {
            'default': [track('Українська', default=True, links=uk_links), track('Англійська', links=en_links), track('Польська', 'processing', uid='t-pl')],
            'renamed': [track('Українська', default=True, links=uk_links), track('Англійська (США)', links=en_links), track('Польська', 'processing', uid='t-pl')],
            'upload': [track('Українська', default=True, links=uk_links), track('Англійська', links=en_links), track('Німецька', 'uploading', uid='t-de'), track('Французька', 'interrupted', links=L({'cancel': 'course-editor--audio-cancelled.html'}))],
            'cancelled': [track('Українська', default=True, links=uk_links), track('Англійська', links=en_links), track('Німецька', 'uploading', uid='t-de')],
            'renamed-uk': [track('Українська (оригінал)', default=True, links=uk_links), track('Англійська', links=en_links), track('Польська', 'processing', uid='t-pl')],
            'deleted': [track('Українська', default=True, last=True, links=uk_links), track('Польська', 'processing', uid='t-pl')],
            'default-en': [track('Англійська', default=True, links=L({'edit': 'course-editor--audio-edit.html'})), track('Українська', links=L({'default': 'course-editor--lessons.html', 'edit': 'course-editor--audio-edit-uk.html'}))],
            'und': [track('Українська', default=True, links=uk_links), track('Англійська', links=en_links), track('Не визначено')],
            'pl': [track('Українська', default=True, links=uk_links), track('Англійська', links=en_links), track('Польська')],
            'awaiting': [],
        }[kind]
        used = {'default': ['Українська', 'Англійська', 'Польська'], 'renamed': ['Українська', 'Англійська', 'Польська'], 'upload': ['Українська', 'Англійська', 'Німецька', 'Французька'],
                'deleted': ['Українська', 'Польська'], 'cancelled': ['Українська', 'Англійська', 'Німецька'], 'renamed-uk': ['Українська', 'Англійська', 'Польська'], 'default-en': ['Українська', 'Англійська'], 'und': ['Українська', 'Англійська', 'Не визначено'], 'pl': ['Українська', 'Англійська', 'Польська'], 'awaiting': []}[kind]
        free = [lng for lng in LANGS if lng not in used]
        valid = kind == 'upload'
        opts = ''.join(f'<option{" selected" if valid and lng == "Іспанська" else ""}>{lng}</option>' for lng in free)
        pick = ('<label class="btn btn-secondary file-btn">Завантажити аудіо<input type="file" accept="audio/mp4,audio/mpeg,audio/aac"></label><p class="muted small">M4A, MP3 або AAC, до 500 МіБ.</p>' if valid else
                '<button class="btn btn-secondary" type="button" disabled>Завантажити аудіо</button><p class="muted small">Оберіть мову й введіть назву, щоб вибрати файл.</p>' +
                (f'<p class="small"><a href="{ef("audio-upload")}">Приклад: обрано мову й введено назву «Іспанська»</a> <span class="muted">(у прототипі введене значення не вмикає кнопку)</span></p>' if links and kind != 'awaiting' else '')
                + (f'<p class="small"><a href="{ef("audio-upload")}">Приклад заповненої форми й завантаження — на уроці «Горутини і планувальник Go»</a> <span class="muted">(у прототипі введене значення не вмикає кнопку)</span></p>' if kind == 'awaiting' else ''))
        hint = '<p class="muted small">Перша готова аудіодоріжка зробить відео доступним для перегляду.</p>' if kind == 'awaiting' else ''
        lst = f'<ul class="track-list">{"".join(rows)}</ul>' if rows else ''
        return f'''<section class="sub-card" aria-label="Аудіодоріжки"><h4>Аудіодоріжки</h4>{hint}{lst}
      <fieldset class="add-track"><legend>Нова аудіодоріжка</legend>
        <div class="field"><label for="tl">Мова доріжки</label><select class="select" id="tl">{opts}</select></div>
        {field('Назва доріжки', 'tn', maxlength='64', value='Іспанська' if valid else '', hint='Назва — від 1 до 64 символів, без лапок і керівних символів.')}
        <label class="checkbox"><input type="checkbox" role="switch"><span>Кілька мов</span></label>
        <div>{pick}</div>
      </fieldset></section>'''

    # ---- lesson languages: tabs + ASR + transcript editor (§3e)
    fmt = lambda ms: f'{ms // 60000}:{(ms % 60000) / 1000:04.1f}'
    UK = [(0, 4200, 'Сьогодні подивимося, як Go запускає горутини.'), (4200, 9800, 'Горутина не є потоком операційної системи.')]
    UK_DRAFT = [(0, 4100, 'Сьогодні подивимось, як Go запускає горутини.'), (4100, 9800, 'Горутина — це не потік операційної системи.'), (9800, 15300, 'Рантайм розподіляє горутини між потоками.')]
    UK_REC = [(0, 4200, 'Сьогодні подивимося, як Go запускає горутини і що робить планувальник.'), (4200, 9800, 'Горутина не є потоком операційної системи.'), (9800, 14600, 'Планувальник Go працює за моделлю G-M-P.')]
    EN = [(0, 4100, 'Today we will look at how Go starts goroutines.'), (4100, 9700, 'A goroutine is not an operating system thread.'), (9700, 15200, 'The runtime multiplexes goroutines onto threads.')]
    DE = [(0, 4300, 'Heute sehen wir uns an, wie Go Goroutinen startet.')]
    UND = [(0, 4000, 'Dziś zobaczymy, jak Go uruchamia gorutyny.'), (4000, 9600, 'Gorutyna nie jest wątkiem systemu operacyjnego.')]
    UNK = [(0, 3900, 'Goroutines, kanały i kontekst.')]
    MATS = [('Специфікація Go Memory Model', 'https://go.dev/ref/mem'), ('Блог Go: Go Concurrency Patterns', 'https://go.dev/blog/pipelines')]

    def t_editor(lines, add='', save='', remove='', readonly=False, top='', msg=''):
        ro = ' readonly' if readonly else ''
        rows = ''.join(f'''<li class="t-row"><span class="t-n num">{i}</span>
          <div class="field"><label for="ts{i}">Початок репліки {i},&nbsp;мс</label><input class="input num" id="ts{i}" value="{s}" inputmode="numeric" aria-describedby="ts{i}-h"{ro}><p class="field-hint" id="ts{i}-h">{fmt(s)}</p></div>
          <div class="field"><label for="te{i}">Кінець репліки {i},&nbsp;мс</label><input class="input num" id="te{i}" value="{e}" inputmode="numeric" aria-describedby="te{i}-h"{ro}><p class="field-hint" id="te{i}-h">{fmt(e)}</p></div>
          <div class="field t-text"><label for="tt{i}">Текст репліки {i}</label><textarea class="textarea" id="tt{i}"{ro}>{txt}</textarea></div>
          <fieldset class="t-docs"><legend>Матеріали репліки {i}</legend>{"".join(f'<label class="checkbox"><input type="checkbox"{" checked" if (i == 1 and j == 0) else ""}{" disabled" if readonly else ""}><span>{m}</span></label>' for j, (m, _) in enumerate(MATS))}</fieldset>
          {iconbtn('trash', f'Видалити репліку {i}', 'danger', href=remove if (remove and i == 1 and not readonly) else '')}</li>''' for i, (s, e, txt) in enumerate(lines, 1))
        body = f'<ol class="t-rows">{rows}</ol>' if lines else '<p class="muted">Реплік ще немає.</p>'
        dis = ' disabled' if readonly else ''
        return (f'<div class="transcript-editor"><h5>Транскрипт уроку</h5>{msg}{top}{body}'
                f'<div class="actions">{btn(ic("plus") + "Додати репліку", "" if readonly else add, "secondary", dis if readonly else "")}{btn("Зберегти транскрипт", "" if readonly else save, "primary", dis)}</div></div>')

    def asr(state='ready', regen='', load=''):
        out = {'ready': pill('Чернетка готова', 'success'), 'running': 'Розпізнавання мовлення…', 'pending': 'У черзі на розпізнавання', 'failed': 'Розпізнавання не вдалося'}[state]
        bar = '<div class="meter"><span class="small" id="asr-l">Розпізнавання мовлення</span><progress max="100" aria-labelledby="asr-l"></progress></div>' if state == 'running' else ''
        acts = '' if state == 'running' else f'<div class="actions">{btn("Завантажити чернетку в редактор", load) if state == "ready" else ""}{btn("Перегенерувати транскрипт", regen, "quiet")}</div>'
        return f'<div class="asr"><h5>Розпізнавання мовлення</h5><p class="small" role="status">{out}</p>{bar}{acts}</div>'

    def languages(kind='uk'):
        tab_sets = {
            'base': [('Українська · За замовчуванням', 'lessons'), ('Англійська', 'lessons-en')],
            'uk-only': [('Українська · За замовчуванням', 'audio-deleted')],
            'und': [('Українська · За замовчуванням', 'lessons'), ('Англійська', 'lessons-en'), ('Не визначено', 'lessons-und')],
            'pl': [('Українська · За замовчуванням', 'lessons'), ('Англійська', 'lessons-en'), ('Польська', 'lang-changed')],
            'orphan': [('Українська · За замовчуванням', 'lessons'), ('Англійська', 'lessons-en'), ('Німецька', 'lessons-orphan'), ('Невідома мова', 'lessons-unknown')],
        }
        E = lambda s: ef(s)
        uk_ed = lambda **k: t_editor(UK, E('line-added'), E('transcript-saved'), E('line-removed'), **k)
        spec = {  # kind -> (tab set, current tab index, asr panel, editor)
            'uk': ('base', 0, asr('ready', E('asr-running'), E('draft-loaded')), uk_ed()),
            'uk-saved': ('base', 0, asr('ready', E('asr-running'), E('draft-loaded')), uk_ed(msg=ok('Транскрипт збережено.'))),
            'uk-running': ('base', 0, asr('running'), uk_ed()),
            'draft-loaded': ('base', 0, asr('ready', E('asr-running'), E('draft-loaded')), t_editor(UK_DRAFT, '', E('transcript-saved'))),
            'draft-offer': ('base', 0, asr('ready', E('asr-running'), E('draft-loaded')), uk_ed(top=f'<section class="callout callout-info" aria-labelledby="offer-h">{ICON["info"]}<div><h6 id="offer-h">Чернетка розпізнавання готова</h6><p>Розпізнавання завершилось. Завантажити текст у редактор?</p><div class="actions">{btn("Завантажити чернетку", E("draft-loaded"))}{btn("Не завантажувати", E("lessons"), "quiet")}</div></div></section>')),
            'recovery': ('base', 0, asr('ready', E('asr-running'), E('draft-loaded')), t_editor(UK, readonly=True, top=f'<section class="callout callout-warning" aria-labelledby="rec-h">{ICON["info"]}<div><h6 id="rec-h">Незбережені зміни</h6><p class="small">Спершу відновіть або відкиньте незбережені зміни</p><div class="actions">{btn("Відновити зміни", E("recovered"))}{btn("Не відновлювати", E("lessons"), "quiet")}</div></div></section>')),
            'recovered': ('base', 0, asr('ready', E('asr-running'), E('draft-loaded')), t_editor(UK_REC, '', E('transcript-saved'))),
            'line-added': ('base', 0, asr('ready', E('asr-running'), E('draft-loaded')), t_editor(UK + [(9800, 10800, '')], '', E('transcript-saved'))),
            'line-removed': ('base', 0, asr('ready', E('asr-running'), E('draft-loaded')), t_editor(UK[1:], E('line-added'), E('transcript-saved'))),
            'en': ('base', 1, asr('pending'), t_editor(EN, '', E('en-saved'))),
            'en-saved': ('base', 1, asr('pending'), t_editor(EN, '', E('en-saved'), msg=ok('Транскрипт збережено.'))),
            'uk-only': ('uk-only', 0, asr('ready', E('asr-running'), E('draft-loaded')), uk_ed()),
            'und': ('und', 2, asr('failed'), t_editor(UND, '', E('lang-confirm'))),
            'pl-changed': ('pl', 2, asr('ready', '', ''), t_editor(UND, '', E('replace'), top=f'<p class="callout callout-info small">{ICON["info"]}Мова доріжки тепер Польська; рядки буде збережено як Польська.</p>')),
            'pl-saved': ('pl', 2, asr('ready', '', ''), t_editor(UND, '', E('pl-saved'), msg=ok('Транскрипт збережено.'))),
            'orphan': ('orphan', 2, '', t_editor(DE, '', '')),
            'unknown': ('orphan', 3, '', t_editor(UNK, '', '')),
        }
        if kind == 'untabbed':
            return f'''<section class="sub-card" aria-label="Мови уроку"><div class="card-head"><h4>Мови уроку</h4><span class="chip chip-outline">Зберігається одразу</span></div>
      {t_editor([], '', '')}</section>'''
        ts, cur, panel, editor = spec[kind]
        tab_html = ''.join(f'<a href="{E(h)}"{" aria-current=\"page\"" if i == cur else ""}>{t}</a>' for i, (t, h) in enumerate(tab_sets[ts]))
        return f'''<section class="sub-card" aria-label="Мови уроку"><div class="card-head"><h4>Мови уроку</h4><span class="chip chip-outline">Зберігається одразу</span></div>
      <nav class="tabs tabs-sm" aria-label="Мови транскрипту">{tab_html}</nav>
      {panel}{editor}
    </section>'''

    # ---- program «Модулі та уроки»
    def Ls(t, v='ready', tr=True, pre=False, saved=True):
        return dict(t=t, v=v, tr=tr, pre=pre, saved=saved)
    GO_MODS = [
        ('Основи конкурентності', [Ls('Горутини і планувальник Go', pre=True), Ls('Канали: буферизовані й небуферизовані', 'none', False), Ls('select і таймаути', 'processing', False)]),
        ('Контекст і скасування', [Ls('Пакет context на практиці'), Ls('Graceful shutdown HTTP-сервера', 'failed', False)]),
        ('Патерни', [Ls('Worker pool'), Ls('Pipeline і fan-out/fan-in'), Ls('Пошук гонок даних з -race', 'awaiting', False)]),
    ]
    EXPAND = {}  # lesson title -> state where that lesson is expanded
    for mi, (_, ls) in enumerate(GO_MODS, 1):
        for li, les in enumerate(ls, 1):
            EXPAND[les['t']] = 'lessons' if (mi, li) == (1, 1) else f'lessons-m{mi}l{li}'
    VSHORT = {'ready': 'Готово', 'none': 'Немає відео', 'processing': 'Обробка', 'failed': 'Помилка', 'awaiting': 'Очікує аудіодоріжку'}
    plural = lambda n: 'модуль' if n % 10 == 1 and n % 100 != 11 else 'модулі' if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14 else 'модулів'

    def program(mods, exp=None, inst=False, links=True, default=False):
        exp = exp or {}
        nm = len(mods)
        out = []
        for m, (mt, ls) in enumerate(mods, 1):
            nl = len(ls)
            rows = []
            for l, les in enumerate(ls, 1):
                o = exp.get((m, l))
                v = (o or {}).get('video', les['v'])
                chips = (f'<span class="chip chip-neutral">Відео: {VSHORT.get(v, VLBL.get(v, ""))}</span><span class="chip chip-neutral">Транскрипт: {"Є" if les["tr"] else "Немає"}</span>') if les['saved'] else ''
                link = '<a class="btn btn-quiet" href="lesson-builder.html">Редагувати вміст уроку</a>' if les['saved'] else ''  # audit Р-085: same style as «Згорнути»/«Розгорнути»
                if o is not None:
                    tog = btn('Згорнути', ef('lessons-collapsed') if links else '', 'quiet', ' aria-expanded="true"')
                    first = default and (m, l) == (1, 1)
                    acts = ((iconbtn('up', f'Перемістити урок {l} у модулі {m} вище') if l > 1 else '') +
                            (iconbtn('down', f'Перемістити урок {l} у модулі {m} нижче', href=ef('moved') if first and links else '') if l < nl else '') +
                            iconbtn('trash', f'Видалити урок {l} у модулі {m}', 'danger', href=ef('lesson-delete') if first and links else ''))
                    if not les['saved']:
                        inner = video_card('unsaved')
                    else:
                        inner = video_card(v, links={'retry': ef('video-retried')} if links and v in ('failed', 'queued-overdue', 'processing-overdue') else None)
                        if v == 'ready':
                            inner += audio(o.get('aud', 'default'), links)
                        elif v == 'awaiting':
                            inner += audio('awaiting', links)
                        if not inst:
                            inner += languages(o.get('lang', 'uk') if v == 'ready' else 'untabbed')
                    body = f'<div class="lesson-body">{inner}<div class="row-actions">{acts}</div></div>'
                else:
                    tog = btn('Розгорнути', ef(EXPAND[les['t']]) if links and les['t'] in EXPAND else '', 'quiet', ' aria-expanded="false"')
                    body = ''
                rows.append(f'''<fieldset class="lesson-row"><legend><h3>Урок {l}</h3></legend>
      {field(f'Назва уроку {l} у модулі {m}', f'l{m}-{l}', value=les['t'], maxlength='200')}
      <label class="checkbox"><input type="checkbox"{" checked" if les['pre'] else ""}><span>Відкритий до покупки — урок&nbsp;{l}, модуль&nbsp;{m}</span></label>
      <div class="lesson-summary">{chips}<span class="lesson-acts">{link}{tog}</span></div>
      {body}</fieldset>''')
            d1 = default and m == 1 and links
            macts = ((iconbtn('up', f'Перемістити модуль {m} вище') if m > 1 else '') +
                     (iconbtn('down', f'Перемістити модуль {m} нижче', href=ef('module-moved') if d1 else '') if m < nm else '') +
                     iconbtn('trash', f'Видалити модуль {m}', 'danger', href=ef('module-delete') if d1 else ''))
            add_l = btn(ic('plus') + f'Додати урок до модуля {m}', ef('lesson-added') if d1 else '')
            out.append(f'''<fieldset class="module"><legend class="sr-only">Модуль {m}</legend>
    <div class="module-bar">{field(f'Назва модуля {m}', f'm{m}', value=mt, maxlength='200')}<span class="row-actions">{macts}</span></div>
    {''.join(rows)}
    <div>{add_l}</div>
  </fieldset>''')
        add_m = btn(ic('plus') + 'Додати модуль', ef('module-added') if default and links else '')
        return f'''<section class="card ed-card" aria-labelledby="prog-h"><div class="card-head"><h2 id="prog-h">Модулі та уроки</h2><span class="muted small">{nm} {plural(nm)}</span></div>
  {''.join(out)}
  <div>{add_m}</div>{note('Прототип: переміщення, видалення й додавання показано на модулі 1 і першому уроці модуля 1; інші такі кнопки вимкнені.') if default and links else ''}
</section>'''

    # ---- materials library «Матеріали курсу» (admin only)
    def library(kind='default', links=True):
        items = MATS + ([('Документація пакета sync', 'https://pkg.go.dev/sync')] if kind == 'added' else [])
        if kind == 'removed':
            items = MATS[:1]
        if kind == 'empty':
            items = []
        dl = {0: 'material-referenced', 1: 'material-removed'} if (links and kind == 'default') else {}
        lis = ''.join(f'<li><a href="{u}" target="_blank" rel="noopener">{t}</a>{iconbtn("trash", f"Видалити матеріал «{t}»", "danger", href=ef(dl[i]) if i in dl else "")}</li>' for i, (t, u) in enumerate(items))
        lst = f'<ul class="link-list">{lis}</ul>' if items else '<p class="muted">Матеріалів ще немає.</p>'
        err = bad('Матеріал використано в транскрипті. Спершу відв’яжіть його від реплік.') if kind == 'referenced' else ''
        if kind == 'form':
            tog = btn('Додати матеріал', ef('lessons'), 'secondary', ' aria-expanded="true"')
            form = f'''<form class="form-stack" action="{ef('material-added')}">
        {field('Назва матеріалу', 'mt', value='Документація пакета sync', maxlength='200')}
        {field('Посилання', 'mu', 'url', value='https://pkg.go.dev/sync')}
        <div><button class="btn btn-primary" type="submit">Зберегти матеріал</button></div></form>'''
        else:
            tog = btn('Додати матеріал', ef('material-form') if links else '', 'secondary', ' aria-expanded="false"')
            form = ''
        return f'''<section class="card ed-card" aria-labelledby="lib-h"><div class="card-head"><h2 id="lib-h">Матеріали курсу</h2><span class="chip chip-outline">Зберігається одразу</span></div>
      {err}{lst}
      <div>{tog}</div>{form}</section>'''

    def lessons_page(mods=None, exp=None, inst=False, links=True, dirty=False, save='', msg='', lib='default', key='go', extra=''):
        default = mods is None
        mods = GO_MODS if mods is None else mods
        exp = {(1, 1): {}} if exp is None else exp
        libh = '' if inst else library(lib, links)
        return f'''{ed_head(key, inst=inst)}{tabs('Уроки', key, inst)}{msg}{extra}
<div class="editor-stack">{libh}
{program(mods, exp, inst, links, default)}</div>
{savebar(dirty, save)}'''

    def ed_dialog(title, text, confirm, href):
        return dialog(title, f'<p class="muted">{text}</p><div class="dialog-actions"><button class="btn btn-secondary" type="button">Скасувати</button><a class="btn btn-danger" href="{href}">{confirm}</a></div>')

    # ---- access tab «Видати доступ до курсу» (§3f)
    USERS_FOUND = [('Андрій Мельник', 'andrii@example.com', 'melnyk'), ('Андріана Бойко', 'andriana@example.com', 'boiko'), ('Андрій Ткач', 'a.tkach@example.com', 'tkach')]

    def grant(key='go', state='empty', inst=False, who=0):
        """who: index in USERS_FOUND of the chosen person (A09: each option has its own selected/done state)."""
        if inst:
            # audit Р-078: the product renders this tab empty (SCREENS.md, instructor reduced editor); the prototype says so on the page
            return ed_head(key, inst=True) + tabs('Доступ', key, True) + ('<div class="editor-stack">' + empty_state('Доступ видає адміністратор', 'Видавати й відкликати доступ до курсу може лише адміністратор. Якщо учневі потрібен доступ, зверніться до адміністратора.') +
                                                                       '<p class="proto-note muted small">Прототип: пропозиція аудиту Р-078 — у продукті вкладка «Доступ» для викладача порожня.</p></div>')
        a = lambda s: ef(ed_sfx(key, 'access') + '-' + s)
        tail = '' if who == 0 else '-' + USERS_FOUND[who][2]
        name, mail = USERS_FOUND[who][:2]
        chosen = f'{name} — {mail}'
        val = {'search': 'Андр', 'searching': 'Андр', 'selected': chosen, 'error': chosen}.get(state, '')
        reason = 'Стипендія для учасника бета-тесту' if state in ('selected', 'error') else ''
        u_err = '<p class="field-error" id="gu-err">' + ICON['alert'] + 'Оберіть користувача зі списку.</p>' if state == 'invalid' else ''
        lst = ''
        if state == 'search':
            opts = ''.join(f'<li><a href="{a("selected" + ("" if i == 0 else "-" + t))}">{n} — {e}</a></li>' for i, (n, e, t) in enumerate(USERS_FOUND))
            lst = f'<ul class="combo-list" id="gu-list" aria-label="Знайдені користувачі">{opts}</ul>'
        elif state == 'searching':
            lst = '<p class="combo-list muted small" id="gu-list" role="status"><span class="spinner" aria-hidden="true"></span> Шукаємо…</p>'
        example = ''
        if key == 'go' and state in ('empty', 'invalid'):
            example = f'<p class="small"><a href="{a("search")}">Приклад: введено «Андр» — список користувачів</a> <span class="muted">(у прототипі введення не відкриває список)</span></p>'
        out = {'done': f'<output class="callout callout-success" role="status">{ICON["check"]}Доступ видано: {name}.</output>',
               'error': bad('У цього користувача вже є доступ до курсу.')}.get(state, '')
        action = {'selected': a('done' + tail), 'error': a('error')}.get(state, a('invalid'))
        desc = 'gu-h gu-err' if u_err else 'gu-h'
        combo = (f'<div class="field combo"><label for="gu">Користувач</label><input class="input" id="gu" autocomplete="off"'
                 f' aria-describedby="{desc}"{" aria-invalid=\"true\"" if u_err else ""} value="{val}"><p class="field-hint" id="gu-h">Почніть вводити ім’я або email.</p>{u_err}{example}{lst}</div>')
        return f'''{ed_head(key)}{tabs('Доступ', key)}
<div class="editor-stack narrow-left"><section class="card ed-card" aria-labelledby="grant-h"><div class="card-head"><h2 id="grant-h">Видати доступ до курсу</h2><span class="chip chip-outline">Зберігається одразу</span></div>
  <p class="muted small">Без оплати: доступ відкривається одразу, а видача записується в журнал разом із вашим обліковим записом і причиною.</p>
  <form class="form-stack" action="{action}">
    {combo}
    {field('Причина', 'gr', textarea=True, maxlength='500', required=False, hint='Обов’язково, до 500 символів — вона лишиться в журналі.', value=reason, error='Вкажіть причину видачі.' if state == 'invalid' else '')}
    {out}
    <div><button class="btn btn-primary" type="submit"{' disabled' if key != 'go' else ''}>Видати доступ</button></div>
  {'<p class="muted small proto-note">Прототип: видачу доступу показано на курсі Go: <a href="' + ef(ed_sfx('go', 'access')) + '">вкладка «Доступ»</a>.</p>' if key != 'go' else ''}
  </form></section></div>'''

    # ---- variants
    conflict = '<p class="callout callout-warning" role="alert">' + ICON['info'] + 'Курс змінився після завантаження. Це могло бути ваше власне збереження. Показано збережену версію — порівняйте її перед повторним збереженням.</p>'
    status_ok = ok('Статус курсу оновлено.')
    saved_ok = ok('Зміни збережено.')

    def family(key, inst=False):
        """Overview of one course plus the two status results its transition button leads to."""
        c = C[key]
        who = 'Викладач · ' if inst else ''
        vw = lambda: dict(I) if inst else {}
        s1 = NEXT_ST[c['s']]
        s2 = NEXT_ST[s1]
        return [(ed_sfx(key, inst=inst), f'{who}Огляд · {st[c["s"]][0].lower()} · {c["t"]}', overview(key, inst=inst), vw()),
                (ed_sfx(key, 'result', inst, s1), f'{who}{TRANS[c["s"]]} → {st[s1][0].lower()} · {c["t"]}', overview(key, s1, inst=inst, msg=status_ok), vw()),
                (ed_sfx(key, 'result', inst, s2), f'{who}{TRANS[s1]} → {st[s2][0].lower()} · {c["t"]}', overview(key, s2, inst=inst, msg=status_ok), vw())]

    SEC = {
        'pg': [('Індекси', ['B-tree і коли він допомагає', 'Складені індекси', 'Часткові індекси']), ('Плани запитів', ['EXPLAIN ANALYZE', 'Статистика планувальника', 'Типові пастки'])],
        'k8s': [('Перший деплой', ['Поди й контейнери', 'Deployment і ReplicaSet']), ('Конфігурація', ['ConfigMap і Secret', 'Перевірки готовності'])],
        'ts': [('Строгі типи', ['strict і noUncheckedIndexedAccess', 'Звуження типів', 'Типи-предикати']), ('Валідація вводу', ['Схеми й парсинг', 'Помилки як значення', 'Межі довіри']), ('Дані', ['Типобезпечні запити', 'Міграції', 'Тестові фікстури'])],
        'sd': [('Будівельні блоки', ['Черги', 'Кеші', 'Реплікація']), ('Кейси', ['Стрічка новин', 'Платіжний сервіс'])],
        'new': [],
        'more': [('Профілювання', ['CPU-профіль', 'Профіль пам’яті', 'Блокування й м’ютекси', 'Горутини в профілі']), ('Трасування', ['go tool trace', 'Затримки в сервісі', 'Профілювання в продакшені'])],
    }
    sec_mods = lambda key: [(mt, [Ls(t, 'none' if C[key]['s'] == 'draft' else 'ready', C[key]['s'] != 'draft') for t in ls]) for mt, ls in SEC[key]]
    go_note = note(f'Прототип: дії зі структурою, відео, аудіо й матеріалами показано на курсі «{C["go"]["t"]}»: <a href="course-editor--lessons.html">Уроки цього курсу</a>.')

    V = []
    for key in ('k8s', 'go', 'pg', 'ts', 'sd', 'new', 'more'):
        V += family(key)
    V += [
        ('dirty', 'Незбережені зміни', overview('go', dirty=True)),
        ('saved', 'Зміни збережено', overview('go', msg=saved_ok)),
        ('conflict', 'Конфлікт збереження', overview('go', msg=conflict)),
        ('price-edit', 'Ціна змінена, ще не збережена', overview('go', price_val='2190', price_save='course-editor--price-saved.html')),
        ('price-saved', 'Ціну збережено', overview('go', price_now='2 190,00 грн', price_val='2190', msg=ok('Ціну збережено.'), price_tag='-p2190')),
        ('archived-p2190', 'Архівувати → в архіві (після нової ціни 2 190 грн)', overview('go', 'archived', price_now='2 190,00 грн', price_val='2190', msg=status_ok, price_tag='-p2190')),
        ('restored-p2190', 'Відновити → опубліковано (ціна 2 190 грн збережена)', overview('go', 'published', price_now='2 190,00 грн', price_val='2190', msg=status_ok, price_tag='-p2190')),
    ]
    for key in ('go', 'pg', 'ts', 'more'):
        V.append((free_sfx(key), f'Курс тепер безкоштовний · {C[key]["t"]}', overview(key, price_state='free', msg=ok('Курс тепер безкоштовний.'))))
    V += [
        ('delete', 'Видалити чернетку (Kubernetes)', mark(overview('k8s'), 'course-editor--delete.html'),
         {'after_main': ed_dialog('Видалити чернетку', f'Курс «{C["k8s"]["t"]}» буде видалено назавжди. Цю дію не можна скасувати.', 'Підтвердити видалення курсу', 'courses--deleted.html')}),
        ('created-delete', 'Видалити щойно створену чернетку', mark(overview('new'), 'course-editor--created-delete.html'),
         {'after_main': ed_dialog('Видалити чернетку', f'Курс «{C["new"]["t"]}» буде видалено назавжди. Цю дію не можна скасувати.', 'Підтвердити видалення курсу', 'courses--deleted-new.html')}),
        ('load-error', 'Не вдалося завантажити редактор', '<h1 class="sr-only">Редактор курсу</h1>' + error_state('Не вдалося завантажити курс', 'Оновіть сторінку, щоб спробувати ще раз.', '<a class="btn btn-secondary" href="course-editor--published.html">Спробувати ще раз</a>') + '<p class="muted small proto-note">Прототип: пропозиція аудиту Р-084 — у продукті тут текст списку курсів «Не вдалося завантажити курси».</p>'),
        ('loading', 'Завантаження', skeleton('Завантажуємо редактор курсу', 7, h1='Редактор курсу')),
        # lessons tab (Go) — expanded lessons, structure, materials
        ('lessons', 'Уроки · урок 1 розгорнуто (відео й аудіо готові, вкладка «Українська»)', lessons_page()),
        ('lessons-collapsed', 'Уроки · усі уроки згорнуто', lessons_page(exp={})),
    ]
    for mi, (_, ls) in enumerate(GO_MODS, 1):
        for li, les in enumerate(ls, 1):
            if (mi, li) != (1, 1):
                extra_lbl = ' — без вкладок мов, порожній редактор транскрипту' if les['v'] != 'ready' else ''
                extra_lbl += ' — аудіодоріжки під відео, що очікує звук' if les['v'] == 'awaiting' else ''
                V.append((f'lessons-m{mi}l{li}', f'Уроки · розгорнуто урок {li} модуля {mi} (відео: {VSHORT[les["v"]]}){extra_lbl}', lessons_page(exp={(mi, li): {}})))
    mods_added = GO_MODS + [('Тестування конкурентного коду', [])]
    mods_lesson = [(GO_MODS[0][0], GO_MODS[0][1] + [Ls('Пули воркерів', 'none', False, saved=False)])] + GO_MODS[1:]
    mods_lesson_saved = [(GO_MODS[0][0], GO_MODS[0][1] + [Ls('Пули воркерів', 'none', False)])] + GO_MODS[1:]
    mods_moved = [(GO_MODS[0][0], [GO_MODS[0][1][1], GO_MODS[0][1][0], GO_MODS[0][1][2]])] + GO_MODS[1:]
    mods_mmoved = [GO_MODS[1], GO_MODS[0], GO_MODS[2]]
    mods_mremoved = GO_MODS[1:]
    mods_lremoved = [(GO_MODS[0][0], GO_MODS[0][1][1:])] + GO_MODS[1:]
    for sfx, lbl, mods, exp, saved_mods, saved_exp in [
        ('module-added', 'Додано модуль 4 (назву введено)', mods_added, {}, mods_added, {}),
        ('lesson-added', 'Додано урок 4 до модуля 1 (ще не збережено)', mods_lesson, {(1, 4): {}}, mods_lesson_saved, {(1, 4): {}}),
        ('moved', 'Урок 1 переміщено нижче', mods_moved, {(1, 2): {}}, mods_moved, {(1, 2): {}}),
        ('module-moved', 'Модуль 1 переміщено нижче', mods_mmoved, {}, mods_mmoved, {}),
        ('module-removed', 'Модуль 1 видалено (до збереження)', mods_mremoved, {}, mods_mremoved, {}),
        ('lesson-removed', 'Урок 1 модуля 1 видалено (до збереження)', mods_lremoved, {}, mods_lremoved, {}),
    ]:
        V.append((sfx, f'Структура: {lbl}', lessons_page(mods, exp, dirty=True, save=ef(sfx + '-saved'))))
        V.append((sfx + '-saved', f'Структура збережена: {lbl.split(" (")[0]}',lessons_page(saved_mods, saved_exp, msg=saved_ok)))
    V += [
        ('module-delete', 'Видалити модуль 1: підтвердження', mark(lessons_page(), ef('module-delete')),
         {'after_main': ed_dialog('Видалити модуль 1', 'Рядок буде видалено після збереження курсу. Продовжити?', 'Підтвердити видалення модуля', ef('module-removed'))}),
        ('lesson-delete', 'Видалити урок 1: підтвердження', mark(lessons_page(), ef('lesson-delete')),
         {'after_main': ed_dialog('Видалити урок 1 у модулі 1', 'Рядок буде видалено після збереження курсу. Продовжити?', 'Підтвердити видалення уроку', ef('lesson-removed'))}),
        ('material-form', 'Матеріали: форма «Додати матеріал» відкрита', lessons_page(lib='form')),
        ('material-added', 'Матеріали: матеріал додано', lessons_page(lib='added')),
        ('material-referenced', 'Матеріали: не можна видалити (використано в транскрипті)', lessons_page(lib='referenced')),
        ('material-removed', 'Матеріали: матеріал видалено', lessons_page(lib='removed')),
        # audio tracks
        ('audio-upload', 'Аудіо: валідна форма, завантаження й перерване завантаження', lessons_page(exp={(1, 1): {'aud': 'upload'}})),
        ('audio-edit', 'Аудіо: «Мова й назва доріжки» (Англійська)', mark(lessons_page(), ef('audio-edit')), {'after_main': dialog('Мова й назва доріжки', f'''<form class="dialog-form" action="{ef('audio-renamed')}">
  <div class="field"><label for="el">Мова доріжки</label><select class="select" id="el"><option selected>Англійська</option><option>Німецька</option><option>Французька</option><option>Іспанська</option><option>Не визначено</option></select></div>
  {field('Назва доріжки', 'en-name', value='Англійська (США)', maxlength='64', hint='Назва — від 1 до 64 символів, без лапок і керівних символів.')}
  <div class="dialog-actions"><button class="btn btn-secondary" type="button">Закрити</button><button class="btn btn-primary" type="submit">Зберегти</button></div></form>''')}),
        ('audio-edit-uk', 'Аудіо: «Мова й назва доріжки» (Українська)', mark(lessons_page(), ef('audio-edit-uk')), {'after_main': dialog('Мова й назва доріжки', f'''<form class="dialog-form" action="{ef('audio-renamed-uk')}">
  <div class="field"><label for="ul">Мова доріжки</label><select class="select" id="ul"><option selected>Українська</option><option>Німецька</option><option>Французька</option><option>Іспанська</option><option>Не визначено</option></select></div>
  {field('Назва доріжки', 'uk-name', value='Українська (оригінал)', maxlength='64', hint='Назва — від 1 до 64 символів, без лапок і керівних символів.')}
  <div class="dialog-actions"><button class="btn btn-secondary" type="button">Закрити</button><button class="btn btn-primary" type="submit">Зберегти</button></div></form>''')}),
        ('audio-renamed', 'Аудіо: доріжку перейменовано', lessons_page(exp={(1, 1): {'aud': 'renamed'}})),
        ('audio-renamed-uk', 'Аудіо: українську доріжку перейменовано', lessons_page(exp={(1, 1): {'aud': 'renamed-uk'}})),
        ('audio-cancelled', 'Аудіо: перерване завантаження скасовано', lessons_page(exp={(1, 1): {'aud': 'cancelled'}})),
        ('audio-delete', 'Аудіо: видалити доріжку', mark(lessons_page(), ef('audio-delete')),
         {'after_main': ed_dialog('Видалити аудіодоріжку?', 'Доріжку Англійська буде видалено з уроку. Цю дію не можна скасувати.', 'Видалити доріжку', ef('audio-deleted'))}),
        ('audio-deleted', 'Аудіо: доріжку видалено (лишилась остання готова)', lessons_page(exp={(1, 1): {'aud': 'deleted', 'lang': 'uk-only'}})),
        ('audio-default', 'Аудіо: Англійська стала основною', lessons_page(exp={(1, 1): {'aud': 'default-en'}})),
        # ASR and transcript
        ('lessons-en', 'Транскрипт: вкладка «Англійська» (інші рядки, розпізнавання в черзі)', lessons_page(exp={(1, 1): {'lang': 'en'}})),
        ('en-saved', 'Транскрипт: англійський збережено', lessons_page(exp={(1, 1): {'lang': 'en-saved'}})),
        ('asr-running', 'Розпізнавання виконується (після «Перегенерувати»)', lessons_page(exp={(1, 1): {'lang': 'uk-running'}})),
        ('draft-loaded', 'Чернетку розпізнавання завантажено в редактор', lessons_page(exp={(1, 1): {'lang': 'draft-loaded'}})),
        ('draft-offer', 'Пропозиція завантажити чернетку', lessons_page(exp={(1, 1): {'lang': 'draft-offer'}})),
        ('recovery', 'Незбережені зміни з минулого сеансу (редактор лише для читання)', lessons_page(exp={(1, 1): {'lang': 'recovery'}})),
        ('recovered', 'Зміни відновлено', lessons_page(exp={(1, 1): {'lang': 'recovered'}})),
        ('line-added', 'Транскрипт: додано репліку', lessons_page(exp={(1, 1): {'lang': 'line-added'}})),
        ('line-removed', 'Транскрипт: репліку видалено', lessons_page(exp={(1, 1): {'lang': 'line-removed'}})),
        ('transcript-saved', 'Транскрипт збережено', lessons_page(exp={(1, 1): {'lang': 'uk-saved'}})),
        ('lessons-und', 'Транскрипт: вкладка доріжки «Не визначено»', lessons_page(exp={(1, 1): {'aud': 'und', 'lang': 'und'}})),
        ('lang-confirm', 'Підтвердьте мову транскрипту (діалог)', mark(lessons_page(exp={(1, 1): {'aud': 'und', 'lang': 'und'}}), ef('lang-confirm')), {'after_main': dialog('Підтвердьте мову транскрипту', f'''<form class="dialog-form" action="{ef('replace')}">
  <p class="muted small">Щоб прив'язати наявний транскрипт, перейменуйте доріжку в розділі «Аудіодоріжки»</p>
  <div class="field"><label for="cl">Мова доріжки</label><select class="select" id="cl" required><option value="">Оберіть варіант</option><option selected>Польська</option><option>Німецька</option><option>Французька</option><option>Іспанська</option></select></div>
  <div class="dialog-actions"><button class="btn btn-secondary" type="button">Скасувати</button><button class="btn btn-primary" type="submit">Перейменувати доріжку й зберегти</button></div></form>''')}),
        ('lang-changed', 'Мову доріжки змінено на Польську', lessons_page(exp={(1, 1): {'aud': 'pl', 'lang': 'pl-changed'}})),
        ('replace', 'Замінити наявний транскрипт (діалог)', mark(lessons_page(exp={(1, 1): {'aud': 'pl', 'lang': 'pl-changed'}}), ef('replace')),
         {'after_main': dialog('Замінити транскрипт?', f'<p class="muted">Транскрипт мовою Польська (оновлено 2 груд., 14:05) уже є — замінити його цими рядками?</p><div class="dialog-actions"><button class="btn btn-secondary" type="button">Скасувати</button><a class="btn btn-primary" href="{ef("pl-saved")}">Замінити</a></div>')}),
        ('pl-saved', 'Транскрипт польською збережено', lessons_page(exp={(1, 1): {'aud': 'pl', 'lang': 'pl-saved'}})),
        ('lessons-orphan', 'Транскрипт без доріжки: вкладка «Німецька»', lessons_page(exp={(1, 1): {'lang': 'orphan'}})),
        ('lessons-unknown', 'Транскрипт невідомою мовою: вкладка «Невідома мова»', lessons_page(exp={(1, 1): {'lang': 'unknown'}})),
    ]
    gallery_states = [('none', 'Немає відео'), ('loading', 'Завантажуємо стан'), ('created', 'Завантаження створено'), ('uploading', 'Завантаження'), ('interrupted', 'Завантаження перервано'),
                      ('queued', 'У черзі'), ('queued-overdue', 'У черзі понад 10 хв — можна повторити'), ('processing', 'Обробка'), ('processing-overdue', 'Обробка понад 40 хв — можна повторити'),
                      ('awaiting', 'Очікує аудіодоріжку (під карткою — аудіодоріжки)'), ('ready', 'Готово'), ('failed', 'Помилка'), ('unsaved', 'Урок ще не збережено')]
    G_ACT = {'queued-overdue': ('retry', 'queued'), 'processing-overdue': ('retry', 'queued'), 'failed': ('retry', 'queued'), 'interrupted': ('cancel', 'none')}
    G_SFX = {s: f'video-states-{a}-{s}' for s, (a, _) in G_ACT.items()}

    def gallery(changed=''):
        cards = []
        for i, (s, lbl) in enumerate(gallery_states):
            if s == changed:
                act, new_s = G_ACT[s]
                what = 'обробку перезапущено — картка повернулася в «У черзі»' if act == 'retry' else 'завантаження скасовано — картка повернулася до «Немає відео»'
                cards.append(f'<section class="card ed-card" aria-label="Приклад: {lbl}" tabindex="-1"><p class="eyebrow">{lbl} → після дії</p>{video_card(new_s, uid=f"g{i}")}{note("Прототип: " + what + ".")}</section>')
                continue
            lk = {G_ACT[s][0]: ef(G_SFX[s])} if s in G_ACT else None
            cards.append(f'<section class="card ed-card" aria-label="Приклад: {lbl}"><p class="eyebrow">{lbl}</p>{video_card(s, uid=f"g{i}", links=lk)}{audio("awaiting", False) if s == "awaiting" else ""}</section>')
        return (ed_head('go') + tabs('Уроки') + '<div class="editor-stack"><p class="muted small">Стани картки відео в рядку уроку (кожна — в окремому уроці):</p>' + ''.join(cards) + '</div>')
    V.append(('video-states', 'Стани відео (усі)', gallery()))
    for s, sfx in G_SFX.items():
        V.append((sfx, f'Стани відео: {"«Повторити обробку відео»" if G_ACT[s][0] == "retry" else "«Скасувати завантаження»"} ({s})', gallery(s)))
    V.append(('video-retried', 'Уроки · Graceful shutdown HTTP-сервера: обробку відео перезапущено', lessons_page(exp={(2, 2): {'video': 'queued'}}, msg=note('Прототип: після «Повторити обробку відео» відео уроку «Graceful shutdown HTTP-сервера» знову в черзі на обробку.'))))
    for state, lbl in [('', 'Доступ · порожня форма'), ('searching', 'Доступ · пошук триває'), ('search', 'Доступ · список користувачів розгорнуто'), ('selected', 'Доступ · користувача обрано'),
                       ('invalid', 'Доступ · обов’язкові поля'), ('done', 'Доступ видано'), ('error', 'Доступ уже є')]:
        V.append(('access' + ('-' + state if state else ''), lbl, grant('go', state or 'empty')))
    for w in (1, 2):
        nm, _, t = USERS_FOUND[w]
        V.append((f'access-selected-{t}', f'Доступ · обрано: {nm}', grant('go', 'selected', who=w)))
        V.append((f'access-done-{t}', f'Доступ видано: {nm}', grant('go', 'done', who=w)))
    for key in ('k8s', 'pg', 'ts', 'sd', 'new', 'more'):
        V.append((ed_sfx(key, 'lessons'), f'Уроки · {C[key]["t"]}', lessons_page(sec_mods(key), {}, links=False, lib='empty', key=key, extra=go_note)))
        V.append((ed_sfx(key, 'access'), f'Доступ · {C[key]["t"]}', grant(key)))
        V.append((ed_sfx(key, 'access') + '-invalid', f'Доступ · обов’язкові поля · {C[key]["t"]}', grant(key, 'invalid')))
    # instructor (reduced editor: no price, no materials, no languages; empty «Доступ»)
    for key in ('k8s', 'go'):
        V += family(key, inst=True)
    i_note = note('Прототип: результати дій зі структурою, відео й аудіо показано на сторінці адміністратора: <a href="course-editor--lessons.html">Уроки (адміністратор)</a>.')
    V += [
        ('lessons-instructor', 'Викладач · Уроки (відео й аудіо, без мов і матеріалів)', lessons_page(inst=True, links=False, extra=i_note), dict(I)),
        ('access-instructor', 'Викладач · Доступ (порожньо, так у продукті)', grant('go', inst=True), dict(I)),
        ('k8s-lessons-instructor', f'Викладач · Уроки · {C["k8s"]["t"]}', lessons_page(sec_mods('k8s'), {}, inst=True, links=False, key='k8s', extra=i_note), dict(I)),
        ('k8s-access-instructor', f'Викладач · Доступ · {C["k8s"]["t"]}', grant('k8s', inst=True), dict(I)),
        ('instructor-delete', 'Викладач · Видалити чернетку', mark(overview('k8s', inst=True), ef('instructor-delete')),
         {**I, 'after_main': ed_dialog('Видалити чернетку', f'Курс «{C["k8s"]["t"]}» буде видалено назавжди. Цю дію не можна скасувати.', 'Підтвердити видалення курсу', 'courses--instructor-deleted.html')}),
    ]
    screen('admin/course-editor', 'Редактор курсу', V, surface='admin', viewer='admin', current='courses', area='admin', title='Редактор курсу')



    # ============================================================ lesson document builder
    def seg_nav(label, items, current):
        """Segmented-looking filter whose options are links to the matching state snapshot."""
        links = ''.join('<a class="seg-link" href="%s"%s>%s</a>' % (h, ' aria-current="page"' if t == current else '', t) for t, h in items)
        return f'<nav class="seg-nav" aria-label="{label}">{links}</nav>'

    def proto_note(text):
        return f'<p class="muted small proto-note">Прототип: {text}</p>'

    UNLINK = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 15l6-6M7 11l-2 2a3.5 3.5 0 0 0 5 5l2-2M17 13l2-2a3.5 3.5 0 0 0-5-5l-2 2M4 4l16 16"/></svg>'

    def rte_tools(live, link='none', opener=False):
        fmt = ''.join(f'<button type="button" aria-label="{l}" disabled>{g}</button>' for l, g in [
            ('Жирний', '<b>B</b>'), ('Курсив', '<i>I</i>'), ('Заголовок', 'H2'), ('Підзаголовок', 'H3'), ('Маркований список', '•'), ('Нумерований список', '1.')])
        if live == 'second':
            lk = '<button type="button" aria-label="Посилання" disabled>🔗</button>'
        elif live:
            lk = '<a href="lesson-builder--link.html" aria-label="Посилання" title="Посилання"%s%s>🔗</a>' % (' data-opens-dialog' if opener else '', ' aria-current="true"' if link == 'in' else '')
        else:
            lk = '<button type="button" aria-label="Посилання" disabled>🔗</button>'
        un = f'<a href="lesson-builder--link-removed.html" aria-label="Видалити посилання" title="Видалити посилання">{UNLINK}</a>' if link == 'in' else ''
        note = '<p class="muted small proto-note">Прототип: форматування не застосовується; посилання показано ' + ('тут.' if live is True else ('у секції 02.' if live == 'second' else '<a href="lesson-builder--link.html">у прикладі уроку 1.1</a>.')) + '</p>'
        return f'<div class="rte-tools" role="toolbar" aria-label="Форматування тексту">{fmt}{lk}{un}</div>{note}'

    LINK_TXT = {'none': '<p>Детальніше про гарантії порядку — у моделі пам’яті Go.</p>',
                'in': '<p>Детальніше про гарантії порядку — у <span class="rte-link" title="https://go.dev/ref/mem">моделі пам’яті Go</span><span class="caret" aria-hidden="true"></span>.</p>',
                'removed': '<p>Детальніше про гарантії порядку — у моделі пам’яті Go<span class="caret" aria-hidden="true"></span>.</p>'}
    GMP = '<figure class="b-figure"><img src="../assets/gmp-scheduler.svg" alt="Схема G-M-P" width="640" height="300"></figure>'

    def img_body(fid, state, alt='Схема G-M-P'):
        if state == 'done':
            up = f'{GMP}<label class="btn btn-secondary file-btn">{ic("image")}Завантажити зображення<input type="file" accept="image/jpeg,image/png,image/webp"></label>'
        elif state == 'uploading':
            up = f'<div class="dropzone" role="status"><span class="spinner" aria-hidden="true"></span><span>Завантажуємо…</span><span class="muted small">gmp-scheduler.png · 412 КБ</span></div>'
        elif state == 'error':
            # Р-061: the size error lives in the image block, with «Обрати інший файл» right there
            up = (f'<div class="dropzone dropzone-error">{ic("image")}<span>gmp-scheduler.png · 7,2&nbsp;МБ</span>'
                  f'<p class="field-error" id="{fid}-img-err" role="alert">{ICON["alert"]}Зображення завелике (максимум 5&nbsp;МБ).</p>'
                  f'<label class="btn btn-secondary file-btn">{ic("image")}Обрати інший файл<input type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="{fid}-img-err"></label></div>'
                  + proto_note('пропозиція аудиту Р-061 — у продукті помилка зображення показується банером над редактором, а в блоці зображення лишається порожня зона завантаження.'))
        else:
            # Р-004: «оберіть файл» never leaves «файл» alone on a line
            up = f'<label class="dropzone">{ic("image")}<span>Перетягніть зображення сюди або оберіть&nbsp;файл</span><span class="muted small">JPEG, PNG або WebP, до 5 МБ</span><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Завантажити зображення"></label>'
        return up + field('Опис зображення', fid, value=alt if state not in ('empty', 'error') else '', required=False)

    def sec_list(items):
        """items: [(kind, body)] → ordered sections with edge-aware move buttons and 01.. indices."""
        names = {'video': ('video', 'Відео'), 'text': ('text', 'Текст'), 'image': ('image', 'Зображення'), 'row': ('row', 'Ряд'), 'task': ('task', 'Завдання')}
        out = []
        for i, (kind, body) in enumerate(items):
            icon, name = names[kind]
            acts = (iconbtn('up', 'Пересунути вгору') if i else '') + (iconbtn('down', 'Пересунути вниз') if i < len(items) - 1 else '') + iconbtn('trash', 'Видалити секцію', 'danger')
            out.append(f'<li class="b-section"><div class="b-bar"><span class="grip" aria-hidden="true">{ic("grip")}</span>{ic(icon)}<b>{name}</b><span class="muted small num">{i + 1:02d}</span><span class="row-actions">{acts}</span></div>{body}</li>')
        return '<ol class="b-sections">' + ''.join(out) + '</ol>'

    def rte(live, label, html, link='none'):
        return f'<div class="rte">{rte_tools(live, link, label == "Текст секції 02")}<div class="rte-area" contenteditable="true" role="textbox" aria-multiline="true" aria-label="{label}">{html}</div></div>'

    VIDEO = '<p class="b-video">Тут грає відео уроку (додається окремо).</p>'
    # T01: each lesson title in the teach program opens its own editor (different title, module and content)
    GO1, GO2 = 'Go: конкурентність без болю', 'Go: фундамент надійного бекенду'
    LESSONS = [
        ('', 'Горутини і планувальник Go', 'Основи конкурентності', GO1),
        ('lesson-channels', 'Канали: буферизовані й небуферизовані', 'Основи конкурентності', GO1),
        ('lesson-select', 'select і таймаути', 'Основи конкурентності', GO1),
        ('lesson-context', 'Пакет context на практиці', 'Контекст і скасування', GO1),
        ('lesson-shutdown', 'Graceful shutdown HTTP-сервера', 'Контекст і скасування', GO1),
        ('lesson-nethttp', 'net/http без фреймворків', 'HTTP і маршрутизація', GO2),
        ('lesson-sql', 'database/sql і пули з’єднань', 'Дані', GO2),
    ]
    LESSON_BODY = {
        'lesson-nethttp': ('<p>Стандартна бібліотека вже має маршрутизатор із методами й шаблонами шляхів.</p><h3>ServeMux у Go 1.22</h3><p>mux.HandleFunc("GET /courses/{id}", show) — метод і параметр в одному шаблоні.</p>', '<p>Опишіть три маршрути API курсів без сторонніх пакетів.</p>'),
        'lesson-sql': ('<p>sql.DB — це пул з’єднань, а не одне з’єднання.</p><h3>Налаштування пулу</h3><ul><li>SetMaxOpenConns</li><li>SetMaxIdleConns</li><li>SetConnMaxLifetime</li></ul>', '<p>Підберіть розмір пулу під 200 одночасних запитів і заміряйте затримку.</p>'),
        'lesson-channels': ('<p>Канал передає значення між горутинами й синхронізує їх.</p><h3>Ємність каналу</h3><ul><li>make(chan int) — небуферизований</li><li>make(chan int, 8) — буфер на 8 значень</li></ul>', '<p>Перепишіть конвеєр із трьох стадій на буферизованих каналах і порівняйте час.</p>'),
        'lesson-select': ('<p>select чекає на першу готову операцію з кількох каналів.</p><h3>Таймаут через time.After</h3><p>Гілка case &lt;-time.After(2 * time.Second) обриває очікування.</p>', '<p>Додайте таймаут 500 мс до клієнта погоди й обробіть помилку.</p>'),
        'lesson-context': ('<p>context.Context несе дедлайн, сигнал скасування й значення запиту.</p><h3>Правило першого параметра</h3><p>ctx завжди перший аргумент функції й ніколи не зберігається в структурі.</p>', '<p>Прокиньте ctx від HTTP-обробника до запиту в базу даних.</p>'),
        'lesson-shutdown': ('<p>Сервер має завершити активні запити, перш ніж процес вийде.</p><h3>http.Server.Shutdown</h3><p>Слухайте SIGTERM і викликайте Shutdown із контекстом на 10 секунд.</p>', '<p>Зупиніть сервер під навантаженням і переконайтеся, що жоден запит не обірвано.</p>'),
    }

    def builder(mode='edit', empty=False, msg='', lesson='', link='none', image='empty', col_image=False, no_meta=False, conflict=False):
        key, title, module, course = next(x for x in LESSONS if x[0] == lesson)
        live = lesson == ''
        if key:
            body, task = LESSON_BODY[key]
            items = [('video', VIDEO), ('text', rte(False, 'Текст секції 02', body)), ('task', rte(False, 'Текст секції 03', task))]
        else:
            text = '<p>Горутина — це легкий потік виконання, яким керує рантайм Go.</p><h3>Модель G-M-P</h3><ul><li>G — горутина</li><li>M — потік ОС</li><li>P — логічний процесор</li></ul>' + LINK_TXT[link]
            col2 = (f'<div class="b-col"><div class="row-between"><span class="small muted">Колонка 2 · Зображення</span>{iconbtn("trash", "Видалити колонку")}</div>{img_body("col2alt", "done", "Канал із буфером на 3 значення")}</div>' if col_image else
                    f'<div class="b-col"><div class="row-between"><span class="small muted">Колонка 2 · Текст</span>{iconbtn("trash", "Видалити колонку")}</div><div class="rte-area" contenteditable="true" role="textbox" aria-label="Текст колонки 2"><p>Небуферизований канал</p></div></div>')
            row = (f'<div class="b-cols"><div class="b-col"><div class="row-between"><span class="small muted">Колонка 1 · Текст</span>{iconbtn("trash", "Видалити колонку")}</div><div class="rte-area" contenteditable="true" role="textbox" aria-label="Текст колонки 1"><p>Буферизований канал</p></div></div>{col2}</div>'
                   '<fieldset class="add-col"><legend>Додати колонку</legend><button class="btn btn-secondary" type="button" disabled>Текст</button><button class="btn btn-secondary" type="button" disabled>Зображення</button></fieldset>')
            items = [('video', VIDEO), ('text', rte(live, 'Текст секції 02', text, link)), ('image', img_body('alt3', image)), ('row', row),
                     ('task', rte('second' if live else False, 'Текст секції 05', '<p>Запустіть програму з GODEBUG=schedtrace=1000.</p>'))]
        palette = ''.join(f'<button class="palette-tile" type="button" disabled>{ic(i)}<b>{n}</b><span class="muted small">{d}</span></button>' for i, n, d in
                          ([('video', 'Відео', 'Відео уроку')] if empty else []) + [('text', 'Текст', 'Пояснення та&nbsp;списки'), ('image', 'Зображення', 'Ілюстрація з описом'), ('row', 'Ряд', 'Контент у колонках'), ('task', 'Завдання', 'Практика для учнів')])
        if mode == 'preview' and empty:
            content = '<div class="preview-pane"><p class="muted">Поки нема що показати. Додайте текст, зображення або завдання.</p></div>'
        elif mode == 'preview':
            src = load_src('lesson')
            start = src.index('<div class="prose">')
            content = '<div class="preview-pane">' + src[start:src.index('</div>\n      </section>', start)] + '</div></div>'
        elif empty:
            content = empty_state('У цьому уроці ще немає секцій', 'Оберіть тип у палітрі «Додати секцію» нижче, щоб почати наповнювати урок.', icon='book').replace('<div class="state"', '<div class="state b-empty"', 1) + f'<fieldset class="palette"><legend>Додати секцію</legend>{palette}</fieldset>' + proto_note('додавання секцій у прототипі не відтворено — плитки палітри вимкнені.')
        else:
            content = sec_list(items) + f'<fieldset class="palette"><legend>Додати секцію</legend>{palette}</fieldset>'
            content += proto_note('переміщення, видалення й додавання секцій і колонок у прототипі не відтворено — ці кнопки вимкнені; редагування тексту, зображення й посилання показано в станах цього екрана.')
        n = 0 if empty else len(items)
        status = f'Є незбережені зміни · {n}' if msg == 'dirty' else f'Збережено · {n}'
        dot = ' dirty' if msg == 'dirty' else ''
        note = '' if msg in ('', 'dirty') else msg
        if conflict:
            # Р-060: the save row names the conflict, the banner offers reload and a way to keep own text, save/publish wait
            status, dot = f'Конфлікт версій · {n}', ' conflict'
            note = ('<div class="callout callout-error" role="alert">' + ICON['alert'] + '<div><p>Документ змінили в іншому місці. Перезавантажте сторінку, щоб побачити нову версію.</p>'
                    '<p class="small">Ваші зміни після перезавантаження зникнуть — скопіюйте потрібний текст із секцій, перш ніж перезавантажити.</p>'
                    '<div class="actions"><a class="btn btn-secondary" href="lesson-builder.html">Перезавантажити сторінку</a></div></div></div>'
                    + proto_note('збереження й публікацію вимкнено, доки конфлікт не розв’язано (у продукті кнопки зараз активні — SCREENS §4 не описує блокування).'))
            acts = '<button class="btn btn-secondary" type="button" disabled>Зберегти чернетку</button><button class="btn btn-primary" type="button" disabled>Опублікувати ›</button>'
        if live and empty:
            # Р-072: an empty lesson cannot be published; the reason is one line under the save row
            acts = '<a class="btn btn-secondary" href="lesson-builder--saved.html">Зберегти чернетку</a><button class="btn btn-primary" type="button" disabled aria-describedby="pub-why">Опублікувати ›</button>'
            note = ('<p class="muted small" id="pub-why">Опублікувати можна, коли в уроці є хоча б одна секція.</p>'
                    + proto_note('пропозиція аудиту Р-072 — у продукті «Опублікувати ›» активна і в порожньому уроці, без пояснення.') + note)
        elif live and not conflict:
            acts = '<a class="btn btn-secondary" href="lesson-builder--saved.html">Зберегти чернетку</a><a class="btn btn-primary" href="lesson-builder--published.html">Опублікувати ›</a>'
        if live:
            pv = 'lesson-builder--preview-empty.html' if empty else 'lesson-builder--preview.html'
            ed = 'lesson-builder--empty.html' if empty else 'lesson-builder.html'
            modes = seg_nav('Режим перегляду', [('Редактор', ed), ('Перегляд', pv)], 'Перегляд' if mode == 'preview' else 'Редактор')
        else:
            acts = '<button class="btn btn-secondary" type="button" disabled>Зберегти чернетку</button><button class="btn btn-primary" type="button" disabled>Опублікувати ›</button>'
            modes = segmented('Режим перегляду', ['Редактор', 'Перегляд'], 'Редактор', 'mode').replace('<input type="radio" name="mode"><span>Перегляд', '<input type="radio" name="mode" disabled><span>Перегляд')
            note = proto_note('збереження й публікацію показано на уроці «Горутини і планувальник Go»: <a href="lesson-builder--saved.html">чернетку збережено</a>, <a href="lesson-builder--published.html">урок опубліковано</a>; тут ці кнопки вимкнені. Режим «Перегляд» показано там само: <a href="lesson-builder--preview.html">перегляд уроку</a>.') + note
        title_block = '' if no_meta else f'<div class="b-title"><p class="eyebrow">Назва</p><h2>{title}</h2><p class="muted small">{course} · {module}</p></div>'
        return f'''{page_head('Документ уроку', 'Редактор уроку', 'Створіть урок, який хочеться читати.', acts)}
<div class="b-meta">{modes}<span class="save-dot{dot}">{status}</span></div>
{note}
{title_block}
{content}'''

    def link_dlg(valid=True):
        if valid:
            f = field('Адреса посилання', 'href', 'url', placeholder='https://', value='https://go.dev/ref/mem')
            action = 'lesson-builder--link-added.html'
        else:
            f = field('Адреса посилання', 'href', 'url', placeholder='https://', error='Адреса має починатися з http:// або https://', value='go.dev/ref/mem')
            action = 'lesson-builder--link-invalid.html'
            # Р-062: the example is an explicit action that puts the corrected address in the field; submit waits for a valid address
            f += ('<p class="small muted">Приклад правильної адреси: <span class="b-url">https://go.dev/ref/mem</span></p>'
                  '<div class="actions"><a class="btn btn-secondary" href="lesson-builder--link.html">Використати приклад</a></div>'
                  + proto_note('пропозиція аудиту Р-062 — у продукті приклад адреси не пропонується, а «Додати посилання» лишається активною при помилці.'))
        sub = '<button class="btn btn-primary" type="submit"%s>Додати посилання</button>' % ('' if valid else ' disabled')
        return dialog('Додати посилання', f'<form class="dialog-form" action="{action}">{f}<div class="dialog-actions"><button class="btn btn-secondary" type="button">Скасувати</button>{sub}</div></form>')

    def binline(text, note=False):
        out = '<div class="callout callout-success b-toast-inline" role="status">' + ICON['check'] + f'<p>{text}</p></div>'
        if note:  # shown only where the inline result replaces the toast (below 90rem), with the result
            out = '<div class="b-toast-inline-wrap">' + out + '<p class="muted small proto-note b-toast-inline-note">Прототип: пропозиція аудиту Р-063 — на цій ширині результат стоїть під рядком збереження; у продукті це toast із кнопкою «Закрити», що перекриває редактор.</p></div>'
        return out

    def btoast(text):
        return '<div class="toast toast-gutter" role="status">' + ICON['check'] + f'<p>{text}</p><button class="icon-btn icon-btn-plain" type="button" aria-label="Закрити" onclick="this.parentNode.remove()">' + ICON['x'] + '</button></div>'

    def builder_screen(base, surface_area, viewer, current):
        err = lambda t: '<p class="callout callout-error" role="alert">' + ICON['alert'] + t + '</p>'
        head = page_head('Документ уроку', 'Редактор уроку', '')
        common = [
            ('', 'Редактор', builder()),
            ('dirty', 'Незбережені зміни', builder(msg='dirty')),
            # Р-063: the fixed toast only where the gutter right of the editor fits it (≥90rem); narrower, the same result is in flow under the save row
            ('saved', 'Чернетку збережено', builder(msg=binline('Чернетку збережено', True)), {'after_main': btoast('Чернетку збережено')}),
            ('published', 'Урок опубліковано', builder(msg=binline('Урок опубліковано', True)), {'after_main': btoast('Урок опубліковано')}),
            ('preview', 'Перегляд', builder(mode='preview')),
            ('empty', 'Порожній урок', builder(empty=True)),
            ('preview-empty', 'Перегляд порожнього уроку', builder(mode='preview', empty=True)),
            ('image-uploading', 'Зображення завантажується', builder(image='uploading')),
            ('image-column', 'Зображення завантажено + колонка-зображення', builder(image='done', col_image=True)),
            ('link', 'Додати посилання (коректна адреса)', builder(), {'after_main': link_dlg()}),
            ('link-invalid', 'Посилання: некоректна адреса', builder(), {'after_main': link_dlg(False)}),
            ('link-added', 'Посилання додано · курсор у посиланні', builder(link='in')),
            ('link-removed', 'Посилання видалено', builder(link='removed')),
            ('conflict', 'Конфлікт', builder(conflict=True)),
            ('image-error', 'Помилка зображення (у блоці зображення)', builder(image='error')),
            ('loading', 'Завантаження', head + skeleton('Завантажуємо документ…', 5)),
            ('error', 'Помилка', head + error_state('Не вдалося завантажити документ уроку.', '', '<a class="btn btn-secondary" href="lesson-builder.html">Спробувати ще раз</a>')),
        ]
        if surface_area == 'admin':
            extra = [
                ('invalid', 'Документ некоректний', builder(msg=err('Документ уроку некоректний. Перевірте секції.'))),
                ('no-meta', 'Урок поза деревом курсу (без назви)', builder(no_meta=True)),
                ('not-found', 'Урок не знайдено', head + error_state('Урок не знайдено.', '')),
            ]
        else:
            extra = [(k, f'Інший урок: {t}', builder(lesson=k)) for k, t, _, _ in LESSONS[1:]] + [
                ('forbidden', 'Чужий урок (немає прав)', head + error_state('Немає прав редагувати цей урок.', '', '<a class="btn btn-secondary" href="workspace.html">До робочого місця</a>')),
                ('no-course-access', 'Немає доступу до курсу', head + error_state('Немає доступу до цього курсу.', '')),
            ]
        screen(base, 'Редактор уроку' + (' (кабінет викладача)' if surface_area == 'teach' else ''), common + extra,
               surface='admin', viewer=viewer, current=current, area=surface_area, title='Редактор уроку')

    builder_screen('admin/lesson-builder', 'admin', 'admin', 'courses')

    # ============================================================ analytics
    def tile(label, value, meta=''):
        m = f'<span class="muted small">{meta}</span>' if meta else ''
        return f'<div class="card kpi"><span class="muted small">{label}</span><b class="kpi-value num">{value}</b>{m}</div>'
    # A15: each metric of the selector has its own snapshot; revenue renders as bars with unit «грн»
    METRICS = [
        ('Реєстрації', 'analytics.html', [12, 18, 15, 22, 30, 26, 34, 41, 38, 45, 52, 49, 58, 63], ''),
        ('Зарахування', 'analytics--metric-enrollments.html', [31, 28, 40, 36, 44, 39, 52, 47, 61, 55, 49, 66, 72, 70], ''),
        ('Замовлення', 'analytics--metric-orders.html', [4, 7, 3, 9, 6, 8, 11, 5, 10, 12, 9, 14, 8, 13], ''),
        ('Дохід', 'analytics--metric-revenue.html', [7560, 13230, 5670, 17010, 11340, 15120, 20790, 9450, 18900, 22680, 17010, 26460, 15120, 24570], 'грн'),
    ]

    def trend_chart(metric):
        name, _, pts, unit = next(m for m in METRICS if m[0] == metric)
        mx = max(pts)
        y = lambda v: f'{170 - v / mx * 140:.0f}'
        lo, hi = min(pts), max(pts)
        fmt = lambda v: f'{v:,}'.replace(',', ' ') + (f' {unit}' if unit else '')
        label = f'{name} за 14 днів: від {fmt(lo)} до {fmt(hi)}'
        if unit:
            marks = '<g class="chart-bars">' + ''.join(f'<rect x="{i * 43 + 14}" y="{y(v)}" width="28" height="{170 - float(y(v)):.0f}" rx="2"/>' for i, v in enumerate(pts)) + '</g>'
            axis_unit = f'<text x="10" y="18" class="axis">{unit}</text>'
        else:
            marks = (f'<polyline points="{" ".join(f"{i * 46 + 10},{y(v)}" for i, v in enumerate(pts))}" fill="none" class="trend-line"/>' +
                     ''.join(f'<circle cx="{i * 46 + 10}" cy="{y(v)}" r="3" class="trend-dot"/>' for i, v in enumerate(pts)))
            axis_unit = ''
        return f'''<svg class="trend" viewBox="0 0 620 190" role="img" aria-label="{label}">
      <g class="grid-lines"><line x1="10" x2="610" y1="30" y2="30"/><line x1="10" x2="610" y1="100" y2="100"/><line x1="10" x2="610" y1="170" y2="170"/></g>
      {marks}{axis_unit}
      <text x="10" y="186" class="axis">20 лист.</text><text x="560" y="186" class="axis">3 груд.</text></svg>
      <p class="trend-range muted small" aria-hidden="true"><span>20 лист.</span><span>3 груд.</span></p>'''  # audit Р-082: readable axis range at narrow widths

    def bar(title, total, parts, facts=''):
        segs = ''.join(f'<span class="seg seg-{i}" style="inline-size:{p}%"></span>' for i, (n, v, p) in enumerate(parts))
        legend = ''.join(f'<li><span class="dot seg-{i}"></span>{n} <b class="num">{v}</b> <span class="muted">{p}%</span></li>' for i, (n, v, p) in enumerate(parts))
        return f'<section class="card bar-card" aria-label="{title}"><div class="row-between"><h3>{title}</h3><span class="muted small num">Усього {total}</span></div><div class="segbar" role="img" aria-label="{title}: ' + ', '.join(f'{n} {v}' for n, v, p in parts) + f'">{segs}</div><ul class="legend">{legend}</ul>{facts}</section>'
    def empty_bar(title, facts=''):
        return f'<section class="card bar-card" aria-label="{title}"><div class="row-between"><h3>{title}</h3></div><p class="muted small">Ще немає даних</p>{facts}</section>'

    def analytics_page(metric='Реєстрації', trend=None, instructors='many', sparse=False):
        seg = seg_nav('Метрика тренду', [(m[0], m[1]) for m in METRICS], metric)
        trend = trend if trend is not None else trend_chart(metric)
        if instructors == 'single':
            roles = ('<section class="card bar-card" aria-label="Ролі"><div class="row-between"><h3>Ролі</h3></div><ul class="legend">'
                     '<li><span class="dot seg-0"></span>Студенти <b class="num">1 281</b></li><li><span class="dot seg-2"></span>Адміністратори <b class="num">3</b></li></ul></section>')
        else:
            roles = bar('Ролі', '1 284', [('Студенти', '1 270', 99), ('Інструктори', '11', 1), ('Адміністратори', '3', 0)])
        media = (empty_bar('Медіа', '<p class="muted small">Загальне відео (секунди) 0 · Середнє відео (секунди) — · немає виміряних відео</p>') if sparse else
                 bar('Медіа', '196', [('Готові', '188', 96), ('В обробці', '5', 3), ('З помилкою', '3', 1)], '<p class="muted small">Загальне відео (секунди) 142 380 · Середнє відео (секунди) 757 · виміряно на 188 відео</p>'))
        orders = empty_bar('Замовлення') if sparse else bar('Замовлення', '640', [('Оплачені', '588', 92), ('В очікуванні', '31', 5), ('Невдалі', '21', 3)])
        if instructors == 'single':
            inst = ''
        else:
            body = ('<p class="muted">Інструкторів ще немає</p>' if instructors == 'none' else
                    THINT + '''<div class="table-wrap" role="region" aria-label="Рейтинг інструкторів" tabindex="0"><table class="data-table"><caption class="sr-only">Рейтинг інструкторів</caption><thead><tr><th scope="col">Інструктор</th><th scope="col">Опубліковано</th><th scope="col">Активні учні</th><th scope="col">Дохід</th></tr></thead>
<tbody><tr><th scope="row">Віктор Коваленко</th><td class="num">6</td><td class="num">812</td><td class="num">94 210 ₴</td></tr><tr><th scope="row">Марія Петренко</th><td class="num">4</td><td class="num">530</td><td class="num">61 990 ₴</td></tr><tr><th scope="row">Олег Шевчук</th><td class="num">3</td><td class="num">270</td><td class="num">30 220 ₴</td></tr></tbody></table></div>''')
            inst = f'<section class="section" aria-labelledby="inst-h"><div><h2 id="inst-h">Інструктори</h2><p class="muted small">Рейтинг</p></div>{body}</section>'
        return f'''{page_head('Статистика платформи', 'Аналітика', 'Повна картина того, як зростає ваша школа.')}
<div class="kpi-grid">{tile('Усього акаунтів', '1 284')}{tile('Активні учні · 30 днів', '412')}{tile('Дохід', '0 ₴' if sparse else '186 420 ₴')}{tile('Відкриті скарги', '3', 'Вирішено: 27')}{tile('Середній прогрес', '—' if sparse else '46%')}{tile('Завершені курси', '0' if sparse else '89')}</div>
<section class="card chart-card" aria-labelledby="trend-h"><div class="row-between"><div><h2 id="trend-h">Тренд</h2><p class="muted small">У часі</p></div>{seg}</div>{trend}</section>
<section class="section" aria-labelledby="mix-h"><div><h2 id="mix-h">Склад платформи</h2><p class="muted small">Частки за статусом і роллю</p></div>
<div class="bars-grid">{bar('Акаунти', '1 284', [('Активні', '1 251', 97), ('Заблоковані', '33', 3)], '<p class="muted small">Видалені 18 · Підтверджена пошта 1 102 з 1 284 акаунтів · 86% · Увімкнена 2FA 214 з 1 284 акаунтів · 17%</p>')}{roles}{bar('Курси', '24', [('Опубліковані', '17', 71), ('Чернетки', '5', 21), ('Архівовані', '2', 8)])}{bar('Доступи до курсів', '2 310', [('Активні', '2 204', 95), ('Заблоковані', '61', 3), ('Відкликані', '45', 2)])}{orders}{media}</div></section>
{inst}
<section class="card ed-card" aria-labelledby="deep-h"><h2 id="deep-h">Поглиблена аналітика</h2><p class="muted">Догляд, теги та популярність — ще не вимірюються: для них потрібні окремі дані.</p></section>'''
    screen('admin/analytics', 'Аналітика', [
        ('', 'Знімок платформи · Реєстрації', analytics_page()),
        ('metric-enrollments', 'Метрика: Зарахування', analytics_page('Зарахування')),
        ('metric-orders', 'Метрика: Замовлення', analytics_page('Замовлення')),
        ('metric-revenue', 'Метрика: Дохід (стовпці, грн)', analytics_page('Дохід')),
        ('trend-loading', 'Тренд завантажується', analytics_page('Зарахування', trend=skeleton('Завантаження аналітики', 3))),
        ('trend-empty', 'Тренд без даних', analytics_page(trend='<p class="muted center chart-empty">Немає даних у цьому вікні</p>')),
        ('single-instructor', 'Один інструктор на платформі', analytics_page(instructors='single')),
        ('no-instructors', 'Інструкторів ще немає', analytics_page(instructors='none')),
        ('sparse', 'Мало даних (без медіа й замовлень)', analytics_page(instructors='none', sparse=True)),
        ('loading', 'Завантаження', page_head('Статистика платформи', 'Аналітика', 'Повна картина того, як зростає ваша школа.') + skeleton('Завантаження аналітики', 6)),
        ('error', 'Помилка', page_head('Статистика платформи', 'Аналітика', 'Повна картина того, як зростає ваша школа.') + error_state('Не вдалося завантажити аналітику', 'Перезавантажте сторінку, щоб спробувати ще раз.', '<a class="btn btn-secondary" href="analytics.html">Спробувати ще раз</a>')),
        ('degraded', 'Залежність недоступна', page_head('Статистика платформи', 'Аналітика', 'Повна картина того, як зростає ваша школа.') + error_state('Аналітика тимчасово недоступна', 'Залежність недоступна. Спробуйте пізніше.', '<a class="btn btn-secondary" href="analytics.html">Спробувати ще раз</a>')),
    ], surface='admin', viewer='admin', current='analytics', area='admin', title='Аналітика')

    # ============================================================ users
    # A11: 27 demo accounts, 20 per page, sorted by name (Ukrainian alphabet); representative row actions are live links
    U_ROLE = {'s': 'Студент', 'i': 'Викладач', 'a': 'Адміністратор'}
    users = [('Олена Ковальчук', 'olena@example.com', 's', 'active'), ('Андрій Мельник', 'andrii@example.com', 's', 'blocked'),
             ('Віктор Коваленко', 'viktor@example.com', 'i', 'active'), ('Ірина Адмін', 'admin@example.com', 'a', 'active'),
             ('Колишній учасник', 'deleted-7f3@example.invalid', 's', 'deleted'), ('Богдан Савчук', 'bohdan.s@example.com', 's', 'active'),
             ('Галина Ткач', 'halyna@example.com', 's', 'active'), ('Дмитро Бондаренко', 'dmytro.b@example.com', 's', 'active'),
             ('Євгенія Литвин', 'yevheniia@example.com', 's', 'active'), ('Зоряна Гнатюк', 'zoriana@example.com', 's', 'active'),
             ('Ігор Шевченко', 'ihor.sh@example.com', 's', 'active'), ('Катерина Олійник', 'kateryna@example.com', 's', 'active'),
             ('Леся Кравчук', 'lesia.k@example.com', 's', 'active'), ('Максим Руденко', 'maksym.r@example.com', 's', 'active'),
             ('Марія Петренко', 'maria.p@example.com', 'i', 'active'), ('Назар Поліщук', 'nazar@example.com', 's', 'active'),
             ('Оксана Мороз', 'oksana.m@example.com', 's', 'active'), ('Олег Шевчук', 'oleh.sh@example.com', 'i', 'active'),
             ('Петро Лисенко', 'petro.l@example.com', 's', 'active'), ('Роман Гуменюк', 'roman.h@example.com', 's', 'blocked'),
             ('Світлана Іваненко', 'svitlana@example.com', 's', 'active'), ('Тарас Бондар', 'taras.b@example.com', 's', 'active'),
             ('Уляна Захарченко', 'uliana@example.com', 's', 'active'), ('Федір Марченко', 'fedir.m@example.com', 's', 'blocked'),
             ('Христина Павленко', 'khrystyna@example.com', 's', 'active'), ('Юлія Сидоренко', 'yuliia.s@example.com', 's', 'active'),
             ('Ярослав Мельничук', 'yaroslav@example.com', 's', 'active')]
    ALPH = ' абвгґдеєжзиіїйклмнопрстуфхцчшщьюя'
    users.sort(key=lambda u: [ALPH.find(c) for c in u[0].lower()])
    U_TIME = {u[0]: f'{(i * 7) % 28 + 1:02d}.11.2026, {9 + i % 9}:{(i * 13) % 60:02d}' for i, u in enumerate(users)}
    ust = {'active': ('Активний', 'success'), 'blocked': ('Заблокований', 'danger'), 'deleted': ('Видалений', 'neutral')}
    U_LIVE = {('Олена Ковальчук', 'block'): 'users--blocked.html', ('Андрій Мельник', 'restore'): 'users--updated.html',
              ('Андрій Мельник', 'key'): 'users--reset.html', ('Тарас Бондар', 'delete'): 'users--deleted.html',
              ('Ірина Адмін', 'block'): 'users--action-error.html', ('Ірина Адмін', 'delete'): 'users--action-error.html',
              ('Ірина Адмін', 'key'): 'users--reset-self.html'}

    SELF = 'Ірина Адмін'
    # Р-079: the reason and the proposal label sit under the disabled own-row actions (not in the name cell, which would push the actions out of view)
    SELF_NOTE = ('<span class="muted small self-note">Ваш акаунт: заблокувати чи видалити не можна.</span>'
                 '<span class="muted small proto-note self-note">Прототип: пропозиція аудиту Р-079 — у продукті ці дії активні, а сервер відмовляє.</span>')

    def user_rows(rows, changed=()):
        out = []
        for n, e, r, s in rows:
            ini = ''.join(w[0] for w in n.split()[:2])
            L = lambda a: U_LIVE.get((n, a), '')
            if s == 'deleted':
                acts = '<span class="muted small">Немає доступних дій</span>'
            else:
                acts = ((iconbtn('block', f'Заблокувати {n}', href=L('block')) if s == 'active' else iconbtn('restore', f'Відновити {n}', href=L('restore')))
                        + iconbtn('key', f'Скинути пароль {n}', href=L('key')) + iconbtn('trash', f'Видалити {n}', 'danger', href=L('delete')))
                if n == SELF:  # audit Р-079 (proposal, departs from SCREENS.md: the product leaves them active and the server refuses)
                    why = 'Власний акаунт не можна заблокувати чи видалити'
                    acts = (f'<button class="icon-btn icon-btn-plain" type="button" disabled aria-label="Заблокувати {n} — недоступно: {why.lower()}" title="{why}">{ic("block")}</button>'
                            + iconbtn('key', f'Скинути пароль {n}', href=L('key'))
                            + f'<button class="icon-btn icon-btn-plain icon-danger" type="button" disabled aria-label="Видалити {n} — недоступно: {why.lower()}" title="{why}">{ic("trash")}</button>')
            when = '04.12.2026, 10:15' if n in changed else U_TIME[n]
            cls = ' class="row-changed"' if n in changed else ''
            out.append(f'<tr{cls}><th scope="row"><span class="user-cell"><span class="avatar" aria-hidden="true">{ini}</span><span><b>{n}</b><span class="muted small">{e}</span></span></span></th><td>{pill(U_ROLE[r], "outline")}</td><td>{pill(*ust[s])}</td><td class="muted small num">{when}</td><td><span class="row-actions">{acts}</span>{SELF_NOTE if n == SELF and "disabled" in acts else ""}</td></tr>')
        return ''.join(out)
    uhead = page_head('Керування обліковими записами', 'Користувачі', 'Люди, ролі та безпека доступу до платформи.')

    def ufilters(q='', status='Усі', role='Усі ролі', count=27, mobile=False):
        stat = seg_nav('Фільтр за статусом користувача', [('Усі', 'users.html'), ('Активний', 'users--filter-active.html'), ('Заблокований', 'users--filter-blocked.html'), ('Видалений', 'users--filter-deleted.html')], status)
        role_files = {'Усі ролі': 'users.html', 'Студент': 'users--filter-role-student.html', 'Викладач': 'users--filter-role.html', 'Адміністратор': 'users--filter-role-admin.html'}
        roles = nav_select('role', 'Фільтр за роллю', [(f, o, o == role) for o, f in role_files.items()])
        sort = nav_select('usort', 'Сортування', [('users--mobile-sort.html', 'Користувач (А–Я)', True), ('users--sort-recent.html', 'Оновлено (спершу нові)', False)]) if mobile else ''
        return f'''<div class="filter-bar"><search><form class="search-row" action="users--search.html">{field('Пошук користувачів', 'uq', 'search', placeholder='Пошта або ім’я', required=False, value=q, hint='У прототипі пошук показує приклад для «мельник».')}<button class="btn btn-secondary" type="submit">Знайти</button></form></search>
{stat}
{roles}{sort}<span class="muted small">Користувачів: {count}</span></div>'''

    def utable(rows, page=1, pages=1, changed=(), sort='name', nxt_href='users--page-2.html', prev_href='users.html'):
        s_name = '<th scope="col" aria-sort="ascending"><a class="sort" href="users.html">Користувач ↑</a></th>' if sort == 'name' else '<th scope="col"><a class="sort" href="users.html">Користувач</a></th>'
        s_rec = '<th scope="col" aria-sort="descending"><a class="sort" href="users--sort-recent.html">Оновлено ↓</a></th>' if sort == 'recent' else '<th scope="col"><a class="sort" href="users--sort-recent.html">Оновлено</a></th>'
        back = f'<a class="btn btn-secondary" href="{prev_href}">Назад</a>' if page > 1 else '<button class="btn btn-secondary" type="button" disabled>Назад</button>'
        nxt = (f'<a class="btn btn-secondary" href="{nxt_href}">Далі</a>' if page < pages and nxt_href else
               '<button class="btn btn-secondary" type="button">Далі</button>' if page < pages else '<button class="btn btn-secondary" type="button" disabled>Далі</button>')
        return f'''{THINT}<div class="table-wrap" role="region" aria-label="Користувачі" tabindex="0"><table class="data-table"><caption class="sr-only">Користувачі</caption>
<thead><tr>{s_name}<th scope="col">Роль</th><th scope="col">Статус</th>{s_rec}<th scope="col"><span class="sr-only">Дії</span></th></tr></thead><tbody>{user_rows(rows, changed)}</tbody></table></div>
<nav class="pager" aria-label="Сторінки користувачів"><span class="muted num">Сторінка {page} з {pages}</span><span class="pager-links">{back}{nxt}</span></nav>{live_note}'''

    def with_status(name, status):
        return [(n, e, r, status if n == name else s) for n, e, r, s in users]
    p1 = lambda rows: rows[:20]
    ok = lambda t: '<p class="callout callout-success" role="status" tabindex="-1">' + ICON['check'] + t + '</p>'
    bad = lambda t: '<p class="callout callout-error" role="alert" tabindex="-1">' + ICON['alert'] + t + '</p>'
    live_note = proto_note('живі дії рядків — «Заблокувати» Олена Ковальчук, «Відновити» і «Скинути пароль» Андрій Мельник, «Видалити» Тарас Бондар (стор. 2), «Скинути пароль» власного запису Ірина Адмін; інші кнопки дій вимкнені. Пропозиція (відступ від SCREENS.md): блокування й видалення власного запису вимкнені з поясненням; у продукті вони активні, а сервер відповідає помилкою — <a href="users--action-error.html">стан «Дія відхилена»</a>.')

    def reset_dlg(name, action):
        return dialog(f'Новий пароль для {name}', f'<form class="dialog-form" action="{action}">{field("Новий пароль", "np", "password", hint="Від 1 до 1024 байтів.", autocomplete="new-password")}<div class="dialog-actions"><button class="btn btn-secondary" type="button">Закрити</button><button class="btn btn-primary" type="submit">Зберегти новий пароль</button></div></form>')
    by_status = lambda st: [u for u in users if u[3] == st]
    students = [u for u in users if u[2] == 's']
    # A11: own-password reset clears the session → redirect to the sign-in page (client surface, guest)
    self_reset_login = (alert('Пароль оновлено. Ви вийдете із системи.', 'success') + proto_note('сеанс Ірини Адмін очищено, і застосунок перейшов на сторінку входу.') +
                        auth_card('Кабінет студента', 'Вхід у кабінет', 'Введіть пошту та пароль, щоб продовжити навчання.', '''<form class="form-stack" action="users.html">
      ''' + field('Електронна пошта', 'email', 'email', placeholder='you@example.com', autocomplete='email', maxlength='254') + field('Пароль', 'password', 'password', autocomplete='current-password', maxlength='1024') + '''
      <div class="row-between"><label class="checkbox" for="remember"><input type="checkbox" id="remember"><span>Запам’ятати мене</span></label><a href="../client/password-forgot.html">Забули пароль?</a></div>
      <button class="btn btn-primary btn-block" type="submit">Увійти</button>
    </form>
    <p class="muted small center">Прототип: вхід із новим паролем повертає до «Користувачі».</p>'''))
    recent = sorted(users, key=lambda u: (U_TIME[u[0]][3:5], U_TIME[u[0]][:2], U_TIME[u[0]][12:]), reverse=True)
    screen('admin/users', 'Користувачі', [
        ('', 'Список · сторінка 1 з 2', uhead + ufilters() + utable(p1(users), 1, 2)),
        ('page-2', 'Сторінка 2 з 2', uhead + ufilters() + utable(users[20:], 2, 2)),
        ('sort-recent', 'Сортування: Оновлено', uhead + ufilters() + utable(recent[:20], 1, 2, sort='recent', nxt_href='users--sort-recent-page-2.html')),
        ('sort-recent-page-2', 'Сортування: Оновлено · сторінка 2 з 2', uhead + ufilters() + utable(recent[20:], 2, 2, sort='recent', prev_href='users--sort-recent.html')),
        ('mobile-sort', 'Мобільний: «Сортування»', uhead + ufilters(mobile=True) + utable(p1(users), 1, 2)),
        ('filter-active', 'Фільтр: Активний', uhead + ufilters(status='Активний', count=len(by_status('active'))) + utable(p1(by_status('active')), 1, 2, nxt_href='users--filter-active-page-2.html')),
        ('filter-active-page-2', 'Фільтр: Активний · сторінка 2 з 2', uhead + ufilters(status='Активний', count=len(by_status('active'))) + utable(by_status('active')[20:], 2, 2, prev_href='users--filter-active.html')),
        ('filter-blocked', 'Фільтр: Заблокований', uhead + ufilters(status='Заблокований', count=3) + utable(by_status('blocked'))),
        ('filter-deleted', 'Фільтр: Видалений', uhead + ufilters(status='Видалений', count=1) + utable(by_status('deleted'))),
        ('filter-role', 'Фільтр за роллю: Викладач', uhead + ufilters(role='Викладач', count=3) + utable([u for u in users if u[2] == 'i'])),
        ('filter-role-student', 'Фільтр за роллю: Студент', uhead + ufilters(role='Студент', count=len(students)) + utable(students[:20], 1, 2, nxt_href='users--filter-role-student-page-2.html')),
        ('filter-role-student-page-2', 'Фільтр за роллю: Студент · сторінка 2 з 2', uhead + ufilters(role='Студент', count=len(students)) + utable(students[20:], 2, 2, prev_href='users--filter-role-student.html')),
        ('filter-role-admin', 'Фільтр за роллю: Адміністратор', uhead + ufilters(role='Адміністратор', count=1) + utable([u for u in users if u[2] == 'a'])),
        ('search', 'Пошук «мельник»', uhead + ufilters(q='мельник', count=2) + utable([u for u in users if 'Мельн' in u[0]])),
        ('updated', 'Відновлено: Андрій Мельник', uhead + ufilters() + ok('Обліковий запис оновлено.') + utable(p1(with_status('Андрій Мельник', 'active')), 1, 2, changed=('Андрій Мельник',))),
        ('blocked', 'Заблоковано: Олена Ковальчук', uhead + ufilters() + ok('Обліковий запис оновлено.') + utable(p1(with_status('Олена Ковальчук', 'blocked')), 1, 2, changed=('Олена Ковальчук',))),
        ('deleted', 'Видалено: Тарас Бондар (стор. 2)', uhead + ufilters() + ok('Обліковий запис видалено.') + utable(with_status('Тарас Бондар', 'deleted')[20:], 2, 2, changed=('Тарас Бондар',))),
        ('action-error', 'Дія відхилена (власний запис)', uhead + ufilters() + bad('Власний обліковий запис не можна заблокувати або видалити.') + utable(p1(users), 1, 2)),
        ('reset', 'Скинути пароль', mark(uhead + ufilters() + utable(p1(users), 1, 2), 'users--reset.html'), {'after_main': reset_dlg('Андрій Мельник', 'users--reset-done.html')}),
        ('reset-done', 'Пароль оновлено', uhead + ufilters() + ok('Пароль оновлено.') + utable(p1(users), 1, 2)),
        ('reset-self', 'Скинути власний пароль', mark(uhead + ufilters() + utable(p1(users), 1, 2), 'users--reset-self.html'), {'after_main': reset_dlg('Ірина Адмін', 'users--reset-self-done.html')}),
        ('reset-self-done', 'Власний пароль оновлено → сеанс очищено, сторінка входу', self_reset_login, {'surface': 'client', 'viewer': 'guest', 'current': '', 'title': 'Вхід — CourseForge'}),
        ('empty-filtered', 'Нічого не знайдено', uhead + ufilters('zzz', count=0) + empty_state('Нічого не знайдено', 'Змініть пошук або скиньте фільтри.', '<a class="btn btn-secondary" href="users.html">Скинути фільтри</a>', icon='search')),
        ('empty', 'Користувачів немає', uhead + ufilters(count=0) + empty_state('Користувачів не знайдено', 'Тут зʼявляться облікові записи платформи.')),
        ('loading', 'Завантаження', uhead + skeleton('Завантажуємо користувачів', 5)),
        ('error', 'Помилка', uhead + error_state('Не вдалося завантажити користувачів', 'Оновіть сторінку, щоб спробувати ще раз.', '<a class="btn btn-secondary" href="users.html">Спробувати ще раз</a>')),
        ('degraded', 'Сервіс недоступний', uhead + error_state('Каталог користувачів тимчасово недоступний', 'Сервіс облікових записів недоступний. Спробуйте ще раз пізніше.', '<a class="btn btn-secondary" href="users.html">Спробувати ще раз</a>')),
    ], surface='admin', viewer='admin', current='users', area='admin', title='Користувачі')

    # ============================================================ learners (admin + teach share the UI)
    # A12: every course title opens that course's own workspace (/teach/courses/$courseId) in the viewer's own role;
    # the instructor sees only learners of own courses, the admin sees every course (Postgres belongs to another instructor).
    GO1, GO2, RE, PG = 'Go: конкурентність без болю', 'Go: фундамент надійного бекенду', 'React: доступні інтерфейси', 'Postgres: індекси й плани запитів'
    COURSE_WS = {'teach': {GO1: '../teach/workspace.html', GO2: '../teach/workspace--course-backend.html', RE: '../teach/workspace--course-react.html'},
                 'admin': {GO1: '../teach/workspace--admin.html', GO2: '../teach/workspace--admin-course-backend.html', RE: '../teach/workspace--admin-course-react.html',
                           PG: '../teach/workspace--admin-course-postgres.html'}}
    LEARNERS = {  # name: (courses [(title, state, progress)], last activity)
        'Олена Ковальчук': ([(GO1, 'active', 38), (RE, 'active', 0), (PG, 'active', 15)], '3 груд. 2026, 09:12'),
        'Андрій Мельник': ([(GO1, 'blocked', 72), (GO2, 'blocked', 72)], '28 лист. 2026, 21:40'),
        'Колишній учасник': ([(GO1, 'active', 100)], '30 лист. 2026, 16:20'),  # Р-069: full progress has an activity date
        'Богдан Савчук': ([(RE, 'active', 64)], '2 груд. 2026, 17:05'),
        'Галина Ткач': ([(GO1, 'active', 12), (GO2, 'active', 90)], '1 груд. 2026, 08:47'),
        'Роман Гуменюк': ([(PG, 'blocked', 41)], '27 лист. 2026, 19:30'),
        'Дмитро Бондаренко': ([(GO2, 'active', 0)], ''),
    }

    def learner_card(name, area, drop=None, only=None, focus=False):
        courses, last = LEARNERS[name]
        courses = [c for c in courses if c[0] in COURSE_WS[area] and c[0] != drop and (only is None or c[0] == only)]
        if not courses:
            return ''
        ini = ''.join(w[0] for w in name.split()[:2])
        lis = ''.join(f'''<li><a href="{COURSE_WS[area][t]}">{t}</a>{pill(*({'active': ('Активний', 'success'), 'blocked': ('Заблокований', 'danger')}[st_]))}<span class="progress" role="progressbar" aria-label="Прогрес" aria-valuenow="{p}" aria-valuemin="0" aria-valuemax="100"><span style="inline-size:{p}%"></span></span><span class="muted small num">{p}%</span></li>''' for t, st_, p in courses)
        # Р-058: the bottom line always carries its label and starts with a capital letter
        meta = f'Остання активність: <span class="nowrap">{last}</span>' if last else 'Остання активність: ще не було'
        tab = ' tabindex="-1"' if focus else ''
        return f'<li class="card learner-card"{tab}><div class="learner-head"><span class="avatar" aria-hidden="true">{ini}</span><h2>{name}</h2></div><p class="small muted">Курси</p><ul class="learner-courses">{lis}</ul><p class="muted small">{meta}</p></li>'
    lhead = page_head('Досвід навчання', 'Учні', 'Допомагайте учням рухатися від першого уроку до результату.')

    def lfilters_f(q='', state='Усі', course_reset=False):
        state_sel = nav_select('lstate', 'Стан участі', [('learners.html', 'Усі', state == 'Усі'), ('learners--state-active.html', 'Активний', state == 'Активний'), ('learners--state-blocked.html', 'Заблокований', state == 'Заблокований')])
        reset = '<a class="btn btn-quiet" href="learners.html">Скинути фільтр за курсом</a>' if course_reset else ''
        return f'''<div class="filter-bar"><search><form class="search-row" action="learners--search.html">{field('Пошук за ім’ям', 'lq', 'search', placeholder='Ім’я учня', required=False, value=q, hint='У прототипі пошук показує приклад для «Олена».')}{state_sel}<button class="btn btn-secondary" type="submit">Шукати</button>{reset}</form></search></div>'''  # audit О-2: the field hint already says this; the duplicate line under the bar is gone
    lfilters = lfilters_f()
    grid = lambda cards: '<ul class="course-grid learner-grid" aria-label="Учні">' + cards + '</ul>'
    FIRST3, NEXT_L = ['Олена Ковальчук', 'Андрій Мельник', 'Колишній учасник'], ['Богдан Савчук', 'Галина Ткач', 'Роман Гуменюк', 'Дмитро Бондаренко']

    def lcards(names, area, drop=None, who=None, only=None, focus_first=None):
        return ''.join(learner_card(n, area, drop if n == who else None, only, n == focus_first) for n in names)

    def with_state(area, st_):
        return [n for n in FIRST3 + NEXT_L if any(c[1] == st_ and c[0] in COURSE_WS[area] for c in LEARNERS[n][0])]
    for base, area, viewer, cur in [('admin/learners', 'admin', 'admin', 'learners'), ('teach/learners', 'teach', 'instructor', 'teach-learners')]:
        nxt = [n for n in NEXT_L if lcards([n], area)]
        scope = ('Прототип: адміністратор бачить учнів усіх курсів (тут є «Postgres: індекси й плани запитів» іншого викладача); курс відкриває робоче місце курсу в ролі адміністратора.'
                 if area == 'admin' else 'Прототип: викладач бачить лише учнів власних курсів — курс іншого викладача («Postgres») тут не показано.')
        lgrid = grid(lcards(FIRST3, area)) + '<div class="center"><a class="btn btn-secondary" href="learners--more.html">Показати ще</a></div>' + note(scope)
        lmore = grid(lcards(FIRST3 + nxt, area, focus_first=nxt[0])) + proto_note(f'завантажено ще {len(nxt)} картки; фокус переходить на першу нову ({nxt[0]}). Більше учнів немає — кнопка «Показати ще» зникла.')
        lcourse = (proto_note(f'URL містить courseId курсу «{GO2}» — показано лише його учасників.') +
                   grid(lcards(['Андрій Мельник', 'Галина Ткач', 'Дмитро Бондаренко'], area, only=GO2)))
        variants = [
            ('', 'Картки учнів', lhead + lfilters + lgrid),
            ('more', 'Завантажено наступну порцію', lhead + lfilters + lmore),
            ('search', 'Пошук «Олена»', lhead + lfilters_f(q='Олена') + grid(lcards(['Олена Ковальчук'], area))),
            ('state-active', 'Стан участі: Активний', lhead + lfilters_f(state='Активний') + grid(lcards(with_state(area, 'active'), area))),
            ('state-blocked', 'Стан участі: Заблокований', lhead + lfilters_f(state='Заблокований') + grid(lcards(with_state(area, 'blocked'), area))),
            ('course-filter', 'Фільтр за курсом (інші учні)', lhead + lfilters_f(course_reset=True) + lcourse),
            # Р-070: the empty list says why and offers the next step (SCREENS B: plain text only — a proposed state)
            ('empty', 'Учнів немає', lhead + lfilters + empty_state('Учнів поки немає', 'Учні з’являться тут, щойно запишуться на ' + ('ваші курси.' if area == 'teach' else 'будь-який курс.'),
                                                                     '<a class="btn btn-secondary" href="' + ('workspace--index.html' if area == 'teach' else 'courses.html') + '">' + ('До ваших курсів' if area == 'teach' else 'До курсів') + '</a>', icon='users' if 'users' in ICON else 'book')
                                      + proto_note('пропозиція аудиту Р-070 — у продукті тут лише рядок «Учнів поки немає», без пояснення й посилання.')),
            ('loading', 'Завантаження', lhead + lfilters + '<p class="muted" role="status"><span class="spinner" aria-hidden="true"></span> Завантаження</p>'),
            ('error', 'Помилка', lhead + lfilters + alert('Не вдалося завантажити учнів. Спробуйте ще раз.') + '<div><a class="btn btn-secondary" href="learners.html">Спробувати ще раз</a></div>'),
        ]
        if area == 'admin':
            variants += [
                ('forbidden', 'Викладач відкрив /admin/learners — немає прав', lhead + to_forbidden(lfilters, 'learners', ('learners--search.html', 'learners--state-active.html', 'learners--state-blocked.html', 'learners.html')) + alert('Немає прав на перегляд учнів.') + '<div><a class="btn btn-secondary" href="learners--forbidden.html">Спробувати ще раз</a></div>' +
                 proto_note('повтор дає той самий результат: бекенд відмовляє викладачу. Учні викладача — у <a href="../teach/learners.html">кабінеті викладача</a>.'), {'viewer': 'instructor', 'current': ''}),
                # A13: the membership result of «Відкликати доступ» from the report queue
                ('revoked-7c1e', 'Після відкликання (скарга 7c1e-42ab): Андрій Мельник без курсу Go', lhead + lfilters + grid(lcards(FIRST3, area, drop=GO1, who='Андрій Мельник')) +
                 '<div class="center"><a class="btn btn-secondary" href="learners--more.html">Показати ще</a></div>' + proto_note(f'доступ Андрія Мельника до «{GO1}» відкликано — відкликана участь не показується, тож у картці лишився лише «{GO2}». Скарга: <a href="reports--revoked.html">черга скарг</a>.')),
                ('revoked-b2a7', 'Після відкликання (скарга b2a7-5c90): Роман Гуменюк без доступу', lhead + lfilters + grid(lcards(FIRST3 + nxt, area, drop=PG, who='Роман Гуменюк')) +
                 proto_note(f'доступ Романа Гуменюка до «{PG}» відкликано — інших курсів у нього немає, тож його картки в списку більше немає. Скарга: <a href="reports--revoked-b2a7.html">черга скарг</a>.')),
            ]
        screen(base, 'Учні' + (' (кабінет викладача)' if area == 'teach' else ''), variants, surface='admin', viewer=viewer, current=cur, area=area, title='Учні')

    # ============================================================ participant reports
    # A13: reports have their own ids; every action links to the snapshot of the same report after it
    REP = {
        '7c1e-42ab': ('on_student', 'open', 'Публікує в обговоренні посилання на піратські копії курсу.', 'Андрій Мельник', 'Go: конкурентність без болю', 'Віктор Коваленко', '2 груд. 2026, 18:40'),
        '9d04-11fe': ('on_lecturer', 'open', 'Не відповідає на запитання в обговоренні третій тиждень.', 'Віктор Коваленко', 'Go: конкурентність без болю', 'Олена Ковальчук', '2 груд. 2026, 11:02'),
        'b2a7-5c90': ('on_student', 'open', 'Надсилає іншим учням рекламу в особистих повідомленнях курсу.', 'Роман Гуменюк', 'Postgres: індекси й плани запитів', 'Марія Петренко', '28 лист. 2026, 16:31'),
        'e611-0d3b': ('on_lecturer', 'open', 'Обіцяв оновити застарілі уроки ще у вересні.', 'Олег Шевчук', 'TypeScript для бекенд-розробників', 'Галина Ткач', '27 лист. 2026, 09:54'),
        '4f8a-77c2': ('on_lecturer', 'resolved', 'Грубо відповів у коментарі.', 'Віктор Коваленко', 'Go: конкурентність без болю', 'Катерина Олійник', '20 лист. 2026, 13:15'),
    }
    FIRST, MORE = ['7c1e-42ab', '9d04-11fe'], ['b2a7-5c90', 'e611-0d3b']
    rv = lambda rid: '' if rid == '7c1e-42ab' else '-' + rid[:4]

    def report_card(rid, state=None, focus=False, revoked=False):
        kind, st, reason, target, course, reporter, when = REP[rid]
        state = state or st
        k = {'on_lecturer': 'Скарга на викладача', 'on_student': 'Скарга на учня'}[kind]
        pl = pill('Відкрита', 'warning') if state == 'open' else pill('Вирішена', 'success')
        acts = ''
        if state == 'open':
            acts = (f'<div class="actions"><a class="btn btn-primary" href="reports--resolve-{rid[:4]}.html">Вирішити</a>' +
                    (f'<p class="small status-line" role="status">{ICON["check"]}Доступ відкликано</p>' if revoked else f'<a class="btn btn-danger" href="reports--revoke{rv(rid)}.html">Відкликати доступ</a>' if kind == 'on_student' else '') + '</div>')
        tab = ' tabindex="-1"' if focus else ''
        return f'''<li class="card queue-card"{tab}><p class="eyebrow num">{rid} · {when}</p><div class="row-between"><h2>{k}</h2>{pl}</div>
<dl class="kv"><div><dt>Автор скарги</dt><dd>{reporter}</dd></div><div><dt>Курс</dt><dd>{course}</dd></div><div><dt>Учасник</dt><dd>{target}</dd></div></dl>
<div class="reason"><p class="small muted">Причина</p><p>{reason}</p></div>{acts}</li>'''
    rhead = page_head('Безпека та довіра', 'Черга скарг учасників', 'Розглядайте кожне звернення уважно. Безпечне навчання починається тут.')
    rseg = lambda s: seg_nav('Фільтр за станом', [('Усі', 'reports--all.html'), ('Відкриті', 'reports.html'), ('Вирішені', 'reports--resolved.html')], s)
    rul = lambda ids, states=None: '<ul class="queue-list">' + ''.join(report_card(i, (states or {}).get(i)) for i in ids) + '</ul>'
    rmore_btn = '<div class="center"><a class="btn btn-secondary" href="reports--more.html">Показати ще</a></div>'
    rlist = rul(FIRST) + rmore_btn
    rmore = '<ul class="queue-list">' + ''.join(report_card(i, focus=(i == MORE[0])) for i in FIRST + MORE) + '</ul>' + proto_note('завантажено ще 2 скарги; фокус на першій новій (b2a7-5c90). Відкритих скарг більше немає.')

    def revoke_dlg(rid):
        return dialog('Відкликати доступ', f'<p class="muted">Це забере доступ учасника. Відновити його зможе лише адміністратор.</p><div class="dialog-actions"><button class="btn btn-secondary" type="button">Закрити</button><a class="btn btn-danger" href="reports--revoked{rv(rid)}.html">Відкликати доступ</a></div>')
    rextra = []
    for rid in FIRST + MORE:
        pool = FIRST if rid in FIRST else FIRST + MORE
        rest = [i for i in pool if i != rid]
        rextra.append((f'resolve-{rid[:4]}', f'Вирішено: {rid}', rhead + rseg('Відкриті') + rul(rest) + (rmore_btn if rid in FIRST else '') +
                       proto_note(f'скаргу {rid} вирішено — вона зникла з «Відкриті». Та сама скарга у фільтрі «Усі»: <a href="reports--resolved-{rid[:4]}-all.html">стан «Вирішена»</a>.')))
        rextra.append((f'resolved-{rid[:4]}-all', f'Усі: {rid} вирішена', rhead + rseg('Усі') + rul([i for i in pool] + ['4f8a-77c2'], {rid: 'resolved'})))
        if REP[rid][0] == 'on_student':
            behind = rlist if rid in FIRST else rmore
            rextra.append((f'revoke{rv(rid)}', f'Відкликати доступ: {rid}', mark(rhead + rseg('Відкриті') + behind, f'reports--revoke{rv(rid)}.html'), {'after_main': revoke_dlg(rid)}))
            # audit Р-081: after the revoke the card no longer offers «Відкликати доступ» again (design proposal; SCREENS §C keeps the button)
            after = '<ul class="queue-list">' + ''.join(report_card(i, revoked=(i == rid), focus=(rid not in FIRST and i == MORE[0])) for i in (FIRST if rid in FIRST else FIRST + MORE)) + '</ul>'
            rextra.append((f'revoked{rv(rid)}', f'Доступ відкликано: {rid}', rhead + rseg('Відкриті') + after +
                           proto_note(f'пропозиція аудиту Р-081 — після відкликання картка показує «Доступ відкликано» замість повторної кнопки (у продукті кнопка лишається). Діалог закрився; доступ учасника «{REP[rid][3]}» до курсу «{REP[rid][4]}» відкликано. Скарга {rid} лишається відкритою, доки її не вирішено. Зміну участі видно в розділі «Учні»: <a href="learners--revoked-{rid[:4]}.html">картка учасника після відкликання</a>.') + (rmore_btn if rid in FIRST else '')))
    screen('admin/reports', 'Скарги учасників', [
        ('', 'Відкриті', rhead + rseg('Відкриті') + rlist),
        ('more', 'Відкриті · завантажено ще', rhead + rseg('Відкриті') + rmore),
        ('all', 'Усі (відкриті й вирішені)', rhead + rseg('Усі') + rul(FIRST + MORE + ['4f8a-77c2'])),
        ('resolved', 'Вирішені', rhead + rseg('Вирішені') + rul(['4f8a-77c2'])),
    ] + rextra + [
        ('action-error', 'Помилка дії', rhead + rseg('Відкриті') + alert('Стан участі змінився. Перевірте його та спробуйте ще раз.') + rlist),
        ('empty', 'Скарг немає', rhead + rseg('Відкриті') + empty_state('Скарг немає', 'Нові скарги учасників з’являться тут для розгляду.', icon='check')),
        ('empty-filtered', 'Нічого не знайдено', rhead + rseg('Вирішені') + empty_state('Нічого не знайдено', 'У цьому стані скарг немає.', '<a class="btn btn-secondary" href="reports.html">Показати відкриті</a>', icon='search')),
        ('loading', 'Завантаження', rhead + rseg('Відкриті') + '<p class="muted" role="status"><span class="spinner" aria-hidden="true"></span> Завантаження</p>'),
        ('error', 'Помилка завантаження', rhead + rseg('Відкриті') + alert('Сервіс тимчасово недоступний. Спробуйте ще раз.') + '<div><a class="btn btn-secondary" href="reports.html">Спробувати ще раз</a></div>'),
        ('forbidden', 'Помилка (викладач на /admin)', rhead + to_forbidden(rseg('Відкриті'), 'reports', ('reports--all.html', 'reports--resolved.html', 'reports.html')) + alert('Ви не можете керувати скаргами учасників. Керувати скаргами може лише адміністратор.') + proto_note('пропозиція аудиту Р-087: повтор дав би той самий результат, тож кнопки «Спробувати ще раз» немає (у продукті вона є).'), {'viewer': 'instructor', 'current': ''}),
    ], surface='admin', viewer='admin', current='reports', area='admin', title='Скарги на учасників')

    # ============================================================ refunds
    # A14: one set of orders across every view; each action links to the same order after it
    ORD = {  # id: (reason, outcome, membership, amount, charged, receivedAt, course uuid tail, user uuid tail)
        'ord_8f2c1a7e': ('settlement_rejected', None, 'Немає', '1 890,00 ₴', '1 890,00 ₴', '1 груд. 2026, 12:03', '001', '0a7'),
        'ord_3b9d0c44': ('grant_conflict', None, 'Активний', '1 490,00 ₴', 'Невідомо', '30 лист. 2026, 19:20', '004', '0b3'),
        'ord_51aa6e09': ('unknown', 'refunded', 'Доступ відкликано', '990,00 ₴', '990,00 ₴', '24 лист. 2026, 08:41', '002', '0c9'),
        'ord_c702f3d1': ('settlement_rejected', 'declined', 'Немає', '1 890,00 ₴', '1 890,00 ₴', '19 лист. 2026, 22:10', '001', '0d4'),
    }
    PENDING, SETTLED = ['ord_8f2c1a7e', 'ord_3b9d0c44'], ['ord_51aa6e09', 'ord_c702f3d1']

    def refund_card(oid, outcome='keep', membership=None, suffix=''):
        reason, oc, mem, amount, charged, when, c, u = ORD[oid]
        outcome = oc if outcome == 'keep' else outcome
        membership = membership or mem
        r = {'settlement_rejected': 'Гроші прийшли без доступу', 'grant_conflict': 'Доступ уже був', 'unknown': 'Потребує перегляду'}[reason]
        pl = {None: pill('На розгляді', 'warning'), 'refunded': pill('Повернено', 'success'), 'declined': pill('Відхилено', 'neutral')}[outcome]
        acts = ''
        o4 = oid[4:8]
        if outcome is None:
            acts = (f'<div class="actions"><a class="btn btn-primary" href="refunds--refund-{o4}{suffix}.html">Повернути кошти</a><a class="btn btn-secondary" href="refunds--decline-{o4}{suffix}.html">Відхилити</a>' +
                    ('<a class="btn btn-danger" href="refunds--revoke.html">Відкликати доступ</a>' if membership in ('Активний', 'Заблокований') else '') + '</div>')
        return f'''<li class="card queue-card refund-card"><p class="eyebrow num">{oid} · {when}</p><div class="row-between"><h2>{r}</h2>{pl}</div>
<dl class="kv"><div><dt>Курс</dt><dd class="mono">10000000-0000-4000-8000-000000000{c}</dd></div><div><dt>Учень</dt><dd class="mono">40000000-0000-4000-8000-000000000{u}</dd></div><div><dt>Доступ</dt><dd>{membership}</dd></div><div><dt>Сума замовлення</dt><dd class="num">{amount}</dd></div><div><dt>Списано</dt><dd class="num">{charged}</dd></div></dl>{acts}</li>'''
    fhead = lambda n=2: page_head('Платежі', 'Повернення коштів', 'Прозорий процес повернення — частина довіри до вашої школи.', pill(f'{n} на розгляді', 'outline') if n else '')
    fseg = lambda s: seg_nav('Фільтр за станом', [('Усі', 'refunds--all.html'), ('На розгляді', 'refunds.html'), ('Повернені', 'refunds--refunded.html'), ('Відхилені', 'refunds--declined.html')], s)
    ful = lambda cards: '<ul class="queue-list">' + ''.join(cards) + '</ul>'
    flist = ful(refund_card(o) for o in PENDING)
    REVOKED = 'Доступ відкликано'
    frevoke = dialog('Відкликати доступ', '<p class="muted">Це прибере доступ учня до курсу. Відновити може лише адміністратор.</p><div class="dialog-actions"><button class="btn btn-secondary" type="button">Закрити</button><a class="btn btn-danger" href="refunds--revoked.html">Відкликати доступ</a></div>')
    fextra = []
    for act, outcome, verb in [('refund', 'refunded', 'позначено «Повернено»'), ('decline', 'declined', 'позначено «Відхилено»')]:
        for oid in PENDING:
            o4 = oid[4:8]
            for suffix, mem in [('', None)] + ([('-after-revoke', REVOKED)] if oid == 'ord_3b9d0c44' else []):
                rest = [refund_card(o) for o in PENDING if o != oid]
                keep = 'доступ учня не змінився' + (f' («{mem or ORD[oid][2]}»): рішення щодо коштів не чіпає доступ' if (mem or ORD[oid][2]) != 'Немає' else '')
                fextra.append((f'{act}-{o4}{suffix}', f'{"Повернено" if act == "refund" else "Відхилено"}: {oid}{" (після відкликання)" if suffix else ""}',
                               fhead(len(rest)) + fseg('На розгляді') + (ful(rest) if rest else '') +
                               proto_note(f'замовлення {oid} {verb} — картка зникла з «На розгляді»; {keep}. Те саме замовлення у фільтрі «Усі»: <a href="refunds--{act}-{o4}{suffix}-all.html">стан після дії</a>.')))
                fextra.append((f'{act}-{o4}{suffix}-all', f'Усі: {oid} {"повернено" if act == "refund" else "відхилено"}{" (після відкликання)" if suffix else ""}',
                               fhead(0) + fseg('Усі') + ful(refund_card(o, outcome if o == oid else 'keep', mem if o == oid else None) for o in PENDING + SETTLED)))
    screen('admin/refunds', 'Повернення коштів', [
        ('', 'На розгляді', fhead() + fseg('На розгляді') + flist),
        ('all', 'Усі', fhead(0) + fseg('Усі') + ful(refund_card(o) for o in PENDING + SETTLED)),
        ('refunded', 'Лише повернені', fhead(0) + fseg('Повернені') + ful([refund_card('ord_51aa6e09')])),
        ('declined', 'Лише відхилені', fhead(0) + fseg('Відхилені') + ful([refund_card('ord_c702f3d1')])),
        ('loading', 'Завантаження', fhead(0) + fseg('На розгляді') + '<output class="muted" role="status"><span class="spinner" aria-hidden="true"></span> Завантаження</output>'),
        ('revoke', 'Відкликати доступ', mark(fhead() + fseg('На розгляді') + flist, 'refunds--revoke.html'), {'after_main': frevoke}),
        ('revoked', 'Доступ відкликано (рішення ще відкрите)', fhead() + fseg('На розгляді') +
         ful([refund_card('ord_8f2c1a7e'), refund_card('ord_3b9d0c44', membership=REVOKED, suffix='-after-revoke')]) +
         proto_note('діалог закрився; у ord_3b9d0c44 «Доступ» тепер «Доступ відкликано», а замовлення лишається «На розгляді» — повернення чи відхилення ще треба вирішити.')),
    ] + fextra + [
        ('empty', 'Нічого на розгляді', fhead(False) + fseg('На розгляді') + empty_state('Немає замовлень, що потребують уваги', 'Замовлення, що потребують розгляду повернення коштів, з’являться тут.', icon='check')),
        ('empty-filtered', 'За фільтром порожньо (платформа без відхилених)', fhead(False) + fseg('Відхилені') + empty_state('За цим фільтром нічого немає', 'Змініть фільтр, щоб побачити інші повернення.', '<a class="btn btn-secondary" href="refunds.html">Показати на розгляді</a>', icon='search')),
        ('error', 'Помилка завантаження', fhead(False) + fseg('На розгляді') + alert('Не вдалося виконати дію. Спробуйте ще раз.') + '<div><a class="btn btn-secondary" href="refunds.html">Спробувати ще раз</a></div>'),
        ('forbidden', 'Потрібні права адміністратора (викладач на /admin)', fhead(False) + to_forbidden(fseg('На розгляді'), 'refunds', ('refunds--all.html', 'refunds--refunded.html', 'refunds--declined.html', 'refunds.html')) + alert('Потрібні права адміністратора. Повернення розглядає лише адміністратор.') + proto_note('пропозиція аудиту Р-087: повтор дав би той самий результат, тож кнопки «Спробувати ще раз» немає (у продукті вона є).'), {'viewer': 'instructor', 'current': ''}),
    ], surface='admin', viewer='admin', current='refunds', area='admin', title='Повернення коштів')

    # ============================================================ teach workspace
    # T02: queue items; every action links to the same item after it, in the viewer's own role (W = workspace state file)
    W = lambda s: f'workspace--{s}.html'
    # Р-007: a disabled destructive control is not red — it renders as a disabled secondary/quiet button
    dis = lambda text, kind='secondary': f'<button class="btn btn-{"secondary" if kind == "danger" else kind}" type="button" disabled>{text}</button>'
    ALT_Q = proto_note('дії з цим записом показано на першому записі черги (коментар Андрія Мельника) — тут вони вимкнені.')

    def mod_row(kind, state='', admin=False):
        """kind: comment (Андрій, open reports) | review (former participant, author blocked) | comment2 | removed.
        state: '' | 'removed' (comment removed, action disabled) | 'author-blocked' | 'author-unblocked'."""
        pf = 'admin-' if admin else ''
        if kind in ('comment', 'comment2', 'removed', 'gone'):
            author, n, body, where = {
                'comment': ('Андрій Мельник', 2, 'Ось повний курс без оплати: [посилання прибрано]', 'Горутини і планувальник Go · 1:42'),
                'comment2': ('Галина Ткач', 1, 'Хто хоче розв’язки всіх завдань — пишіть в особисті.', 'select і таймаути · 4:10'),
                'removed': ('Роман Гуменюк', 3, '', 'Пакет context на практиці · 0:58'),
                'gone': ('Колишній учасник', 1, 'Скиньте відповіді до тестів, будь ласка.', 'Пакет context на практиці · 2:15'),
            }[kind]
            removed = state == 'removed' or kind == 'removed'
            # Р-006: the removed-comment placeholder is Ukrainian
            body_html = ('<p class="muted"><i>Коментар прибрано</i></p>' + proto_note('пропозиція аудиту Р-006 — у продукті тут англійська заглушка «Comment removed».') if removed else f'<p>{body}</p>')
            if kind == 'gone':
                body_html += proto_note('пропозиція аудиту Р-006 — у продукті автор без імені підписаний англійською «Former participant».')
            # Р-067: one fact per author — Андрій Мельник is blocked (as in «Учасники» and on the learners page) until unblocked
            blocked = state != 'author-unblocked' if kind == 'comment' else (kind != 'gone' and ROSTER.get(author, ('active',))[0] == 'blocked')
            extra = ''
            if kind == 'gone':
                # Р-065: the author-toggle error stays in the card whose action failed; the two next steps it names work on this card
                dismiss = f'<a class="btn btn-secondary" href="{W("block-error-dismissed")}">Відхилити скарги</a>'
                remove = dis('Прибрати коментар', 'danger') if removed else f'<a class="btn btn-danger" href="{W("block-error-removed")}">Прибрати коментар</a>'
                block = dis('Заблокувати автора', 'danger')
                if removed:
                    extra = proto_note('коментар колишнього учасника прибрано; скарги ще відкриті — відхиліть їх, щоб запис зник із черги. «Заблокувати автора» вимкнено: автор уже не учасник курсу.')
                else:
                    extra = ('<div class="callout callout-error" role="alert">' + ICON['alert'] + '<p>Автор більше не учасник курсу, тож заблокувати його не можна. '
                             'Писати в курсі він уже не може; щоб закрити запис, відхиліть скарги або приберіть коментар.</p></div>'
                             + proto_note('пропозиція аудиту Р-065 — у продукті ця помилка звучить «Автор не є учасником курсу — блокувати нема кого.» і не пропонує наступного кроку.'))
            elif kind == 'comment':
                dismiss = f'<a class="btn btn-secondary" href="{W(pf + "queue-dismissed")}">Відхилити скарги</a>'
                remove = dis('Прибрати коментар', 'danger') if removed else f'<a class="btn btn-danger" href="{W(pf + "queue-removed")}">Прибрати коментар</a>'
                block = (f'<a class="btn btn-secondary" href="{W(pf + "queue-author-unblocked")}">Розблокувати автора</a>' if blocked else
                         f'<a class="btn btn-danger" href="{W(pf + "queue-author-blocked")}">Заблокувати автора</a>')
            else:
                dismiss, remove = dis('Відхилити скарги'), dis('Прибрати коментар', 'danger')
                block = dis('Розблокувати автора') if blocked else dis('Заблокувати автора', 'danger')
                extra = ALT_Q
            return f'''<li class="card queue-card"><div class="row-between"><h3>{author} · коментар</h3>{pill(f'Скарг: {n}', 'warning')}</div>{body_html}<p class="muted small">Урок: {where}</p>
<div class="actions">{dismiss}{remove}{block}</div>{extra}</li>'''
        unblocked = state == 'author-unblocked'
        block = (f'<a class="btn btn-danger" href="{W(pf + "queue-review-blocked")}">Заблокувати автора</a>' if unblocked else
                 f'<a class="btn btn-secondary" href="{W(pf + "queue-review-unblocked")}">Розблокувати автора</a>')
        take_down = f'<a class="btn btn-danger" href="{W("admin-review-removed")}">Зняти</a>' if admin else ''
        dismiss = f'<a class="btn btn-secondary" href="{W("admin-review-dismissed" if admin else "queue-review-dismissed")}">Відхилити скаргу</a>'
        return f'''<li class="card queue-card"><div class="row-between"><h3>Колишній учасник&nbsp;· <span class="nowrap">відгук <span class="stars" aria-hidden="true">★<span class="off">★★★★</span></span></span><span class="sr-only">1 з 5</span></h3>{pill('Скарг: 1', 'warning')}</div><p>Нічого корисного, все є в документації.</p>
<div class="actions">{dismiss}{take_down}{block}</div></li>'''

    def qlist(*rows, more=True, admin=False):
        return '<ul class="queue-list">' + ''.join(rows) + '</ul>' + (f'<div><a class="btn btn-secondary" href="{W(("admin-" if admin else "") + "queue-more")}">Показати ще</a></div>' if more else '')

    # T03: roster rows; block/unblock link to their outcome snapshots; «Поскаржитися» opens a report about that same person
    ROSTER = {'Олена Ковальчук': ('active', 38, '12 лист. 2026, 10:20'), 'Андрій Мельник': ('blocked', 72, '3 лист. 2026, 18:02'),
              'Галина Ткач': ('active', 12, '25 лист. 2026, 14:37'), 'Тарас Бондар': ('active', 55, '18 лист. 2026, 08:15'),
              'Богдан Савчук': ('active', 64, '9 лист. 2026, 12:00'), 'Роман Гуменюк': ('blocked', 41, '2 лист. 2026, 16:45')}
    REPORT = {'Олена Ковальчук': 'report', 'Андрій Мельник': 'report-andrii', 'Галина Ткач': 'report-halyna', 'Тарас Бондар': 'report-taras'}
    BLOCK_NOTE = proto_note('блокування й розблокування показано на Олені Ковальчук та Андрієві Мельнику; тут ці кнопки вимкнені.')
    OTHER_NOTE = proto_note('дії з учасниками (блокування, скарга) показано в курсі «Go: конкурентність без болю» — тут вони вимкнені.')

    def roster_row(name, state=None, live=True, report=True, prog=None):
        st_, p, when = ROSTER[name]
        state = state or st_
        p = p if prog is None else prog
        if live and name == 'Олена Ковальчук':
            b = f'<a class="btn btn-danger" href="{W("roster-blocked")}">Заблокувати</a>' if state == 'active' else f'<a class="btn btn-secondary" href="{W("roster")}">Розблокувати</a>'
        elif live and name == 'Андрій Мельник':
            b = f'<a class="btn btn-danger" href="{W("roster")}">Заблокувати</a>' if state == 'active' else f'<a class="btn btn-secondary" href="{W("roster-unblocked")}">Розблокувати</a>'
        else:
            b = dis('Заблокувати', 'danger') if state == 'active' else dis('Розблокувати')
        rep = f'<a class="btn btn-quiet" href="{W(REPORT[name])}">Поскаржитися</a>' if report and name in REPORT else dis('Поскаржитися', 'quiet')
        return f'''<li class="card roster-card"><h3>{name}</h3><p class="small">{"Активний" if state == "active" else "Заблокований"} · <span class="muted">Записався: <span class="nowrap">{when}</span></span></p>
<span class="progress" role="progressbar" aria-label="{p}% пройдено" aria-valuenow="{p}" aria-valuemin="0" aria-valuemax="100"><span style="inline-size:{p}%"></span></span><span class="muted small num">{p}% пройдено</span>
<div class="actions">{b}{rep}</div></li>'''

    def rlist_w(*rows, more=True):
        return '<ul class="queue-list">' + ''.join(rows) + '</ul>' + (f'<div><a class="btn btn-secondary" href="{W("roster-more")}">Показати ще</a></div>' if more else '')

    # A12/T01/N03: per-course programs; each lesson title opens its own editor (React agrees with the catalog: 11 lessons)
    RE_MODS = [('Семантика', ['Заголовки й орієнтири', 'Кнопки й посилання', 'Списки й таблиці', 'Зображення й підписи']),
               ('Фокус і клавіатура', ['Видимий фокус', 'Порядок табуляції', 'Діалоги', 'Меню']),
               ('Форми', ['Підписи й підказки', 'Помилки', 'Перевірка в браузері'])]
    W_COURSES = {
        'go': ('Go: конкурентність без болю', [('Основи конкурентності', [('Горутини і планувальник Go', 'lesson-builder.html'), ('Канали: буферизовані й небуферизовані', 'lesson-builder--lesson-channels.html'), ('select і таймаути', 'lesson-builder--lesson-select.html')]),
                                                ('Контекст і скасування', [('Пакет context на практиці', 'lesson-builder--lesson-context.html'), ('Graceful shutdown HTTP-сервера', 'lesson-builder--lesson-shutdown.html')]),
                                                ('Патерни', [('Worker pool', ''), ('Pipeline і fan-out/fan-in', ''), ('Пошук гонок даних з -race', '')])]),
        'backend': ('Go: фундамент надійного бекенду', [('HTTP і маршрутизація', [('net/http без фреймворків', 'lesson-builder--lesson-nethttp.html')]), ('Дані', [('database/sql і пули з’єднань', 'lesson-builder--lesson-sql.html')])]),
        'react': ('React: доступні інтерфейси', [(m, [(t, '') for t in ls]) for m, ls in RE_MODS]),
        'postgres': ('Postgres: індекси й плани запитів', [(m, [(t, '') for t in ls]) for m, ls in SEC['pg']]),
        'generics': ('Go: генерики на практиці', []),
    }

    def program(course='go', state=''):
        title, mods = W_COURSES[course]
        if state == 'loading':
            inner = skeleton('Завантажуємо документ…', 4)
        elif state == 'error':
            inner = error_state('Не вдалося завантажити уроки.', '', f'<a class="btn btn-secondary" href="{W("course-" + course) if course != "go" else "workspace.html"}">Спробувати ще раз</a>', h='h3')
        elif not mods:
            inner = '<p class="muted">Уроків ще немає.</p>'
        else:
            inner = ''.join(f'<h3 class="h-mod">{m}</h3><div class="lesson-links">' + ''.join(
                f'<a class="btn btn-secondary" href="{h}">{t}</a>' if h else dis(t) for t, h in ls) + '</div>' for m, ls in mods)
            if any(not h for _, ls in mods for _, h in ls):
                inner += proto_note(('редактори уроків модуля «Патерни» не відтворено,' if course == 'go' else 'редактори уроків цього курсу не відтворено,') + ' тому кнопки уроків вимкнені; редактор уроку показано на курсі «Go: конкурентність без болю» (<a href="lesson-builder.html">відкрити</a>).')
        return f'<section class="card ed-card" aria-labelledby="w-prog"><h2 id="w-prog">Модулі та уроки</h2><p class="muted small">{title}</p>{inner}</section>'
    # Р-004: the date and time of a comment stay together on one line
    C1 = '<li><p class="small muted">Горутини і планувальник Go · 3:05 · <span class="nowrap">2 груд. 2026, 18:40</span></p><p><b>Андрій Мельник:</b> Чому runtime.Gosched() майже ніколи не потрібен у сучасному Go?</p></li>'
    C2 = '<li><p class="small muted">Пакет context на практиці · <span class="nowrap">1 груд. 2026, 09:15</span></p><p><b>Олена Ковальчук:</b> А якщо контекст скасовано всередині транзакції?</p></li>'
    C3 = '<li><p class="small muted">select і таймаути · 4:10 · <span class="nowrap">29 лист. 2026, 20:12</span></p><p><b>Галина Ткач:</b> Чи можна в select чекати одразу на ctx.Done() і таймер?</p></li>'
    C4 = '<li><p class="small muted">Канали: буферизовані й небуферизовані · <span class="nowrap">26 лист. 2026, 11:48</span></p><p><b>Тарас Бондар:</b> Дякую, нарешті зрозумів, коли канал блокує відправника.</p></li>'
    # Р-006: Ukrainian fallbacks for a removed comment of a former participant
    C_RM = '<li class="feed-removed"><p class="small muted">Пакет context на практиці · 0:58 · <span class="nowrap">24 лист. 2026, 07:30</span></p><p class="muted"><b>Колишній учасник:</b> <i>Коментар прибрано</i></p></li>'
    comments_default = f'<ul class="feed">{C1}{C2}</ul><div><a class="btn btn-secondary" href="{W("comments-more")}">Показати ще</a></div>'
    ADMIN_NOTE = proto_note('адміністратор бачить те саме робоче місце; дії черги модерації (зокрема «Зняти») працюють у ролі адміністратора, а уроки, «Показати ще» в коментарях і дії з учасниками показано в стані викладача (<a href="workspace.html">робоче місце викладача</a>) — тут вони вимкнені.')

    def workspace(extra='', roster_note='', comments=None, queue=None, roster=None, course='go', prog=None, admin=False):
        lessons = prog if prog is not None else program(course)
        comments = comments if comments is not None else comments_default
        queue = queue if queue is not None else qlist(mod_row('comment', admin=admin), mod_row('review', admin=admin), admin=admin)
        roster = roster if roster is not None else rlist_w(roster_row('Олена Ковальчук'), roster_row('Андрій Мельник'))
        if admin:
            lessons, comments, roster = disable_links(lessons), disable_links(comments), disable_links(roster)
            extra = ADMIN_NOTE + extra
        return f'''<div class="page-head"><h1>Робоче місце інструктора</h1></div>{extra}
<div class="workspace-grid">
{lessons}
<section class="card ed-card" aria-labelledby="w-queue"><h2 id="w-queue">Черга модерації</h2>{queue}</section>
<section class="card ed-card" aria-labelledby="w-com"><h2 id="w-com">Коментарі курсу</h2>{comments}</section>
<section class="card ed-card" aria-labelledby="w-roster"><h2 id="w-roster">Учасники</h2>{roster}{roster_note}</section>
</div>'''

    def teach_report_dlg(name, tail='', error=''):
        f = field('Причина скарги', 'tr', textarea=True, maxlength='500', error=error)
        return dialog('Поскаржитися', f'<p class="muted small">Учасник: {name}</p><form class="dialog-form" action="{W("report-sent" + tail)}">{f}<div class="dialog-actions"><button class="btn btn-secondary" type="button">Скасувати</button><button class="btn btn-primary" type="submit">Надіслати скаргу</button></div></form>')
    sent = '<p class="small status-line" role="status">' + ICON['check'] + 'Скаргу надіслано</p>'
    roster_full = lambda **kw: rlist_w(roster_row('Олена Ковальчук'), roster_row('Андрій Мельник'), **kw)
    roster_more = rlist_w(roster_row('Олена Ковальчук'), roster_row('Андрій Мельник'), roster_row('Галина Ткач', live=False), roster_row('Тарас Бондар', live=False), more=False)
    no_queue, no_comments = '<p class="muted">Відкритих скарг немає.</p>', '<p class="muted">Коментарів у курсі ще немає.</p>'
    other = {
        'backend': dict(course='backend', queue=no_queue, comments=f'<ul class="feed">{C4.replace("Канали: буферизовані й небуферизовані", "net/http без фреймворків").replace("коли канал блокує відправника", "навіщо ServeMux у Go 1.22")}</ul>',
                        roster=rlist_w(roster_row('Андрій Мельник', live=False, report=False), roster_row('Галина Ткач', live=False, report=False, prog=90), more=False), roster_note=OTHER_NOTE),
        'react': dict(course='react', queue=no_queue, comments=no_comments,
                      roster=rlist_w(roster_row('Олена Ковальчук', live=False, report=False, prog=0), roster_row('Богдан Савчук', live=False, report=False), more=False), roster_note=OTHER_NOTE),
        'postgres': dict(course='postgres', queue=no_queue, comments=no_comments,
                         roster=rlist_w(roster_row('Олена Ковальчук', live=False, report=False, prog=15), roster_row('Роман Гуменюк', live=False, report=False), more=False), roster_note=OTHER_NOTE),
    }
    # queue outcomes, the same family for the instructor and for the admin (A: own role on every result)
    QV = []
    for adm in (False, True):
        pf, who, vw = ('admin-', 'Адміністратор: ', {'viewer': 'admin'}) if adm else ('', 'Черга: ', {})
        m = lambda k, s_='': mod_row(k, s_, adm)
        q = lambda *rows, more=True: qlist(*rows, more=more, admin=adm)
        QV += [
            (pf + 'queue-more', who + 'наступна порція', workspace(queue=q(m('comment'), m('review'), m('comment2'), m('removed'), more=False) + proto_note('завантажено ще 2 записи; у прибраного коментаря кнопка «Прибрати коментар» вимкнена.'), admin=adm), dict(vw)),
            # Р-068: the note stands above the list and names both the record that left and the one that stays
            (pf + 'queue-dismissed', who + 'скарги відхилено', workspace(queue=proto_note('скарги на коментар Андрія Мельника відхилено (причина moderation_reviewed) — цей запис зник із черги; лишився відгук колишнього учасника.') + q(m('review')), admin=adm), dict(vw)),
            (pf + 'queue-removed', who + 'коментар прибрано', workspace(queue=q(m('comment', 'removed'), m('review')) + proto_note('коментар прибрано незворотно; скарги ще відкриті, тож запис лишився, а «Прибрати коментар» вимкнено.'), admin=adm), dict(vw)),
            (pf + 'queue-author-blocked', who + 'автора заблоковано', workspace(queue=q(m('comment', 'author-blocked'), m('review')), admin=adm), dict(vw)),
            # Р-067: after unblocking, the queue toggle and the roster row show the same fact (Андрій Мельник active)
            (pf + 'queue-author-unblocked', who + 'автора розблоковано', workspace(queue=q(m('comment', 'author-unblocked'), m('review')) + proto_note('автора коментаря (Андрій Мельник) розблоковано: черга пропонує «Заблокувати автора», а в «Учасниках» він активний.'),
                                                                            roster=rlist_w(roster_row('Олена Ковальчук'), roster_row('Андрій Мельник', 'active')), admin=adm), dict(vw)),
            (pf + 'queue-review-unblocked', who + 'автора відгуку розблоковано', workspace(queue=q(m('comment'), m('review', 'author-unblocked')), admin=adm), dict(vw)),
            (pf + 'queue-review-blocked', who + 'автора відгуку знову заблоковано', workspace(queue=q(m('comment'), m('review')), admin=adm), dict(vw)),
        ]
    REPORT_BG = {'Олена Ковальчук': ('', 'workspace'), 'Андрій Мельник': ('-andrii', 'workspace'), 'Галина Ткач': ('-halyna', 'more'), 'Тарас Бондар': ('-taras', 'more')}
    RV = []
    for name, (tail, bg) in REPORT_BG.items():
        roster = roster_more if bg == 'more' else None
        rnote = BLOCK_NOTE if bg == 'more' else ''
        RV.append((REPORT[name], f'Поскаржитися на учня: {name}', mark(workspace(roster=roster, roster_note=rnote), W(REPORT[name])), {'after_main': teach_report_dlg(name, tail)}))
        RV.append(('report-sent' + tail, f'Скаргу надіслано: {name}', workspace(roster=roster if roster else roster_full(), roster_note=rnote + sent + proto_note(f'скаргу на учасника «{name}» надіслано адміністратору (черга «Скарги учасників»).'))))
    RV.insert(1, ('report-invalid', 'Скарга: порожня причина (Олена Ковальчук)', mark(workspace(), W('report')), {'after_main': teach_report_dlg('Олена Ковальчук', error='Вкажіть причину скарги.')}))
    screen('teach/workspace', 'Робоче місце курсу', [
        ('', 'Робоче місце · Go: конкурентність без болю', workspace()),
        ('course-backend', 'Інший курс: Go: фундамент надійного бекенду', workspace(**other['backend'])),
        ('course-react', 'Інший курс: React: доступні інтерфейси (11 уроків, як у каталозі)', workspace(**other['react'])),
        ('course-empty', 'Курс без уроків: Go: генерики на практиці', workspace(course='generics', queue=no_queue, comments=no_comments, roster='<p class="muted">Поки немає учасників</p>')),
        ('program-loading', 'Програма завантажується', workspace(prog=program(state='loading'))),
        ('program-error', 'Програма: помилка', workspace(prog=program(state='error'))),
        ('comments-more', 'Коментарі: наступна порція', workspace(comments=f'<ul class="feed">{C1}{C2}{C3}{C4}</ul>' + proto_note('завантажено ще 2 коментарі; більше немає.'))),
        ('comment-removed', 'Прибраний коментар у стрічці', workspace(comments=f'<ul class="feed">{C1}{C_RM}{C2}</ul>' + proto_note('пропозиція аудиту Р-006 — у продукті прибраний коментар колишнього учасника підписаний англійськими заглушками «Former participant» / «Comment removed» (SCREENS G2); тут — «Колишній учасник» і «Коментар прибрано».'))),
    ] + QV[:7] + [
        ('queue-review-dismissed', 'Черга: скаргу на відгук відхилено', workspace(queue=proto_note('скаргу на відгук колишнього учасника відхилено — цей запис зник із черги; лишився коментар Андрія Мельника.') + qlist(mod_row('comment')))),
        ('admin', 'Адміністратор у робочому місці (є «Зняти»)', workspace(admin=True), {'viewer': 'admin'}),
    ] + QV[7:] + [
        ('admin-review-removed', 'Адміністратор: відгук знято', workspace(queue=proto_note('відгук колишнього учасника знято з курсу — цей запис зник із черги; лишився коментар Андрія Мельника.') + qlist(mod_row('comment', admin=True), admin=True), admin=True), {'viewer': 'admin'}),
        ('admin-review-dismissed', 'Адміністратор: скаргу на відгук відхилено', workspace(queue=proto_note('скаргу на відгук колишнього учасника відхилено — цей запис зник із черги; лишився коментар Андрія Мельника.') + qlist(mod_row('comment', admin=True), admin=True), admin=True), {'viewer': 'admin'}),
        ('admin-course-backend', 'Адміністратор: курс Go: фундамент надійного бекенду', workspace(admin=True, **other['backend']), {'viewer': 'admin'}),
        ('admin-course-react', 'Адміністратор: курс React: доступні інтерфейси', workspace(admin=True, **other['react']), {'viewer': 'admin'}),
        ('admin-course-postgres', 'Адміністратор: курс іншого викладача (Postgres)', workspace(admin=True, **other['postgres']), {'viewer': 'admin'}),
        ('roster', 'Учасники: вихідний стан', workspace()),
        ('roster-blocked', 'Учасники: Олену заблоковано', workspace(roster=rlist_w(roster_row('Олена Ковальчук', 'blocked'), roster_row('Андрій Мельник')))),
        ('roster-unblocked', 'Учасники: Андрія розблоковано', workspace(queue=qlist(mod_row('comment', 'author-unblocked'), mod_row('review')), roster=rlist_w(roster_row('Олена Ковальчук'), roster_row('Андрій Мельник', 'active')))),
        ('roster-more', 'Учасники: наступна порція', workspace(roster=roster_more, roster_note=BLOCK_NOTE + proto_note('завантажено ще 2 учасники; більше немає.'))),
        ('roster-loading', 'Учасники: завантаження', workspace(roster='<output class="muted" role="status"><span class="spinner" aria-hidden="true"></span> Завантаження</output>')),
        # Р-074: a load failure names the list that did not load, as on the learners page
        ('roster-error', 'Учасники: помилка', workspace(roster=alert('Не вдалося завантажити учасників. Спробуйте ще раз.') + f'<div><a class="btn btn-secondary" href="workspace.html">Спробувати ще раз</a></div>')),
    ] + RV + [
        # Р-065: the author-toggle error sits in the queue card whose «Заблокувати автора» failed (a comment of a former participant)
        ('block-error', 'Помилка блокування (у картці черги)', workspace(queue=qlist(mod_row('comment'), mod_row('gone')))),
        ('block-error-removed', 'Після помилки блокування: коментар колишнього учасника прибрано', workspace(queue=qlist(mod_row('comment'), mod_row('gone', 'removed')))),
        ('block-error-dismissed', 'Після помилки блокування: скарги відхилено', workspace(queue=proto_note('скарги на коментар колишнього учасника відхилено — цей запис зник із черги; лишився коментар Андрія Мельника.') + qlist(mod_row('comment')))),
        ('empty', 'Порожні списки', workspace(comments=no_comments, queue=no_queue, roster='<p class="muted">Поки немає учасників</p>')),
        # Р-073: the whole-workspace failure uses the same error card as the other load errors (icon, message, retry)
        ('failure', 'Не вдалося завантажити', error_state('Не вдалося завантажити робоче місце', 'Сервіс тимчасово недоступний. Спробуйте ще раз.', '<a class="btn btn-secondary" href="workspace.html">Спробувати ще раз</a>', h='h1')),
        # Р-066: the /teach index says what to do instead of an empty area (the product has no index page yet — SCREENS Z2)
        ('index', '/teach без курсу: оберіть курс', '<div class="page-head"><h1>Модерація</h1></div>' + empty_state('Оберіть курс', 'Черга модерації, коментарі й учасники — у робочому місці кожного курсу.',
            '<div class="actions center-actions">' + ''.join(f'<a class="btn btn-secondary" href="{h}">{t}</a>' for t, h in [('Go: конкурентність без болю', 'workspace.html'), ('Go: фундамент надійного бекенду', 'workspace--course-backend.html'), ('React: доступні інтерфейси', 'workspace--course-react.html')]) + '</div>', icon='book')
         + proto_note('у продукті /teach зараз порожня робоча область без заголовка (SCREENS Z2); тут запропоновано явний порожній стан із курсами викладача.'), {'current': 'teach'}),
    ], surface='admin', viewer='instructor', current='', area='teach', title='Робоче місце інструктора')

    # ============================================================ back-office shells: teach (N05) — the same shell with /teach navigation
    screen('teach/shell', 'Оболонка кабінету викладача', [
        # audit Р-076: as admin/shell — the drawer opens only where its trigger is visible (sidebar hidden, ≤52rem)
        ('', 'Меню відкрите на вузькій ширині (модальне, «Закрити меню»)', proto_note('висувне меню відкривається лише на вузькій ширині (до 52rem), де немає бічної панелі. На широкому екрані цей стан збігається з робочим місцем курсу.') + workspace(),
         {'after_main': open_drawer.replace("d.showModal();", "var t=document.querySelector('button.drawer');if(t&&t.offsetParent)d.showModal();")}),
        ('signing-out', 'Вихід: «Виходимо…» (викладач)', workspace(), {'shell_state': 'signing-out'}),
        ('signout-failed', 'Вихід не підтверджено: сеанс завершено локально (гостьова сторінка + сповіщення)', signed_out_home, dict(signed_out_kw)),
    ], surface='admin', viewer='instructor', current='', area='teach', title='Кабінет викладача')

    builder_screen('teach/lesson-builder', 'teach', 'instructor', 'teach')
