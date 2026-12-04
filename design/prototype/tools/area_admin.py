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


def ic(name):
    return f'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">{AI[name]}</svg>'


def iconbtn(name, label, kind='', href=''):
    cls = 'icon-btn icon-btn-plain' + (' icon-danger' if kind == 'danger' else '')
    if href:
        return f'<a class="{cls}" href="{href}" aria-label="{label}" title="{label}">{ic(name)}</a>'
    return f'<button class="{cls}" type="button" aria-label="{label}" title="{label}">{ic(name)}</button>'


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

    # ============================================================ admin course list
    LIST = ['go', 'pg', 'k8s', 'ts', 'sd']
    preview_href = '../client/course--admin.html'

    def course_rows(keys, inst=False):
        out = []
        for k in keys:
            c = C[k]
            t, s = c['t'], c['s']
            edit = ef(ed_sfx(k, inst=inst))
            acts = iconbtn('edit', f'Редагувати курс «{t}»', href=edit)
            if s == 'published':
                acts += iconbtn('eye', f'Переглянути курс «{t}»', href={'pg': '../client/course--postgres.html', 'ts': '../client/course--typescript.html', 'sd': '../client/course--soon.html'}.get(k, preview_href))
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
        # these courses have no editor pages in the prototype: their rows link to the map entry «Інший курс»
        out = []
        for i, (t, s, l, n, p) in enumerate(items, first):
            acts = iconbtn('edit', f'Редагувати курс «{t}»', href='course-editor--other.html')
            out.append(f'<tr><th scope="row"><a class="cell-title" href="course-editor--other.html">{t}</a><span class="muted small">уроків: {l}</span></th>'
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
        return f'''<div class="table-wrap" role="region" aria-label="Курси" tabindex="0">
<table class="data-table"><caption class="sr-only">Курси</caption>
<thead><tr>{th('title', 'Назва')}<th scope="col">Статус</th>{th('students', 'Студенти')}{th('price', 'Ціна')}{th('recent', 'Оновлено')}<th scope="col"><span class="sr-only">Дії</span></th></tr></thead>
<tbody>{rows}</tbody></table></div>
<nav class="pager" aria-label="Сторінки курсів"><span class="muted num">Сторінка {page} з {total}</span><span class="pager-links">{pg(prev, 'Назад')}{pg(nxt, 'Далі')}</span></nav>'''

    def filters(q='', status='Усі', count=5, sort='recent', inst=False):
        pre = 'courses--instructor-' if inst else 'courses--'
        sort_opts = ''.join(f'<option{" selected" if k == sort else ""}>{lbl}</option>' for k, lbl in [('recent', 'Оновлено: спершу нові'), ('title', 'Назва: А–Я'), ('students', 'Студенти: спершу більше'), ('price', 'Ціна: спершу дорожчі')])
        seg_links = {'Усі': 'courses--instructor.html' if inst else 'courses.html', 'Чернетка': pre + 'filter-draft.html', 'Опубліковано': pre + 'filter-published.html', 'В архіві': pre + 'filter-archived.html'}
        seg = ''.join(f'<a class="seg-item seg-link" href="{h}"{" aria-current=\"true\"" if o == status else ""}><span>{o}</span></a>' for o, h in seg_links.items())
        return f'''<div class="filter-bar"><search><form class="search-row" action="{pre}search.html">{field('Пошук курсів', 'q', 'search', placeholder='Назва курсу', required=False, value=q)}<button class="btn btn-secondary" type="submit">Знайти</button></form></search>
<nav class="segmented" aria-label="Фільтр за статусом курсу">{seg}</nav><span class="muted small">Курсів: {count}</span>
<div class="field mobile-sort"><label for="sort-m">Сортувати</label><select class="select" id="sort-m">{sort_opts}</select></div></div>'''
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
  <div class="callout callout-error" role="alert">{ICON['alert']}<div><p><b>Виправте помилки у формі</b></p><ul class="err-list"><li><a href="#slug">Slug</a></li><li><a href="#summary">Короткий опис</a></li></ul></div></div>''',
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
    more_head = f'<tr><th scope="row"><a class="cell-title" href="{ef(BASE["more"])}">{C["more"]["t"]}</a><span class="muted small">уроків: 7</span></th><td>{pill(*st["published"])}</td><td class="num">64</td><td class="num">1 290 грн</td><td class="muted small num">19.11.2026, 10:00</td><td><span class="row-actions">{iconbtn("edit", "Редагувати курс «" + C["more"]["t"] + "»", href=ef(BASE["more"]))}{iconbtn("eye", "Переглянути курс «" + C["more"]["t"] + "»", href=preview_href)}</span></td></tr>'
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
        ('paged', 'Багато курсів: сторінка 1 з 2', head + big_strip + filters(count=25) + course_table(page1, pager=('1', '2', '', 'courses--page-2.html'))),
        ('page-2', 'Багато курсів: сторінка 2 з 2', head + big_strip + filters(count=25) + course_table(page2, pager=('2', '2', 'courses--paged.html', ''))),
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
    open_drawer = '<script>document.getElementById(\'drawer\').showModal();</script>'
    nf = lambda back: status_page('', 'Сторінку не знайдено', 'Можливо, посилання застаріло або сторінку перенесли.', f'<a class="btn btn-primary" href="{back}">Повернутися до адміністрування</a>', label='404')
    screen('admin/shell', 'Оболонка адмінки', [
        ('', 'Меню відкрите (модальне, «Закрити меню»)', full, {'after_main': open_drawer}),
        ('signing-out', 'Вихід: «Виходимо…»', full, {'shell_state': 'signing-out'}),
        ('signout-failed', 'Вихід не підтверджено (сповіщення)', full, {'shell_state': 'signout-failed'}),
        ('route-pending', 'Перевіряємо сеанс (ProtectedRoutePending)', skeleton('Перевіряємо сеанс', 3, h1='Адміністрування'), {'current': ''}),
        ('guard-failure', 'Сеанс не перевірено (ProtectedRouteFailure)', error_state('Не вдалося перевірити сеанс', 'Оновіть сторінку або спробуйте ще раз.', '<a class="btn btn-secondary" href="shell--guard-failure.html">Спробувати ще раз</a>', h='h1'), {'current': ''}),
        ('student', 'Студент відкрив /admin → 404', nf('courses.html'), {'viewer': 'student', 'current': ''}),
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
    btn = lambda text, href='', kind='secondary', extra='': f'<a class="btn btn-{kind}" href="{href}"{extra}>{text}</a>' if href else f'<button class="btn btn-{kind}" type="button"{extra}>{text}</button>'

    def ed_head(key, status=None, inst=False):
        status = status or C[key]['s']
        lbl, kind = st[status]
        prev = f'<a class="btn btn-secondary" href="{preview_href}">Перегляд</a>' if status == 'published' else ''
        back = 'courses--instructor.html' if inst else 'courses.html'
        return f'''<a class="crumb" href="{back}"><span aria-hidden="true">←</span> Усі курси</a>
{page_head('Робоча область курсу', C[key]['t'], 'Відредагуйте деталі та підготуйте курс до публікації.', pill(lbl, kind) + prev)}'''

    def tabs(active, key='go', inst=False):
        names = [('Огляд', ef(ed_sfx(key, 'base', inst))), ('Уроки', ef(ed_sfx(key, 'lessons', inst))), ('Доступ', ef(ed_sfx(key, 'access', inst)))]
        return '<nav class="tabs" aria-label="Розділи курсу">' + ''.join(
            f'<a href="{h}"{" aria-current=\"page\"" if n == active else ""}>{n}</a>' for n, h in names) + '</nav>'

    def savebar(dirty=False, save=''):
        return (f'<div class="savebar" role="region" aria-label="Збереження"><span class="muted small" aria-live="polite">{"Незбережені зміни" if dirty else ""}</span>'
                f'{btn("Зберегти зміни", save if dirty else "", "primary")}</div>')

    def overview(key, status=None, inst=False, dirty=False, msg='', price_state=None, price_val=None, price_now=None, price_save=''):
        c = C[key]
        status = status or c['s']
        price_state = price_state or ('paid' if c['pv'] else 'free')
        slug_hint = 'Slug залишається незмінним після першої публікації.' if status != 'draft' else 'Використовуйте малі латинські літери, цифри й одинарні дефіси.'
        owner = (f'<div class="field"><label for="owner">Власник</label><input class="input" id="owner" value="{c["owner"]}" readonly></div>' if inst else
                 '<div class="field"><label for="owner">Власник</label><select class="select" id="owner">' + ''.join(f'<option{" selected" if o == c["owner"] else ""}>{o}</option>' for o in ('Віктор Коваленко', 'Ірина Адмін')) + '</select></div>')
        trans = btn(TRANS[status], '', 'primary', ' disabled') if dirty else btn(TRANS[status], ef(ed_sfx(key, 'result', inst, NEXT_ST[status])), 'primary')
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
            price = f'''<section class="card ed-card" aria-labelledby="price-h"><div class="card-head"><h2 id="price-h">Ціна курсу</h2><span class="chip chip-outline">Зберігається одразу</span></div>
      <p>{cur}</p>{free_note}{dirty_note}
      {field('Ціна, грн', 'price', inputmode='decimal', value=val, required=False, hint='Ціле число або з копійками, наприклад 1890 чи 1890,50.')}
      <div class="actions">{save_price}{make_free}</div></section>'''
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

    def video_card(state, uid='v', fname='goroutines-scheduler.mp4'):
        hdr = '<div class="card-head"><h4>Відео уроку</h4><span class="chip chip-outline">Зберігається одразу</span></div>'
        if state == 'unsaved':
            return f'<section class="sub-card" aria-label="Відео уроку"><div class="card-head"><h4>Відео уроку</h4></div><p class="muted small">Збережіть курс, перш ніж додавати відео до цього уроку.</p></section>'
        if state == 'loading':
            return f'<section class="sub-card" aria-label="Відео уроку">{hdr}<p class="muted small" role="status"><span class="spinner" aria-hidden="true"></span> Завантажуємо стан відео…</p></section>'
        guide = '<p class="muted small">MP4, MOV або MKV, до 2 ГіБ.</p>'
        pick = lambda t: f'<label class="btn btn-secondary file-btn">{t}<input type="file" accept="video/mp4,video/quicktime,video/x-matroska"></label>'
        retry = '<button class="btn btn-secondary" type="button">Повторити обробку відео</button>'
        name = f'<p class="muted small">{fname}</p>'
        indet = f'<div class="meter"><span class="small" id="{uid}-pr">Обробка відео</span><progress max="100" aria-labelledby="{uid}-pr"></progress></div>'
        meter = lambda v, t: f'<div class="meter"><span class="small" id="{uid}-up">Завантаження відео</span><progress value="{v}" max="100" aria-labelledby="{uid}-up">{v}%</progress><span class="small muted num">{t}</span></div>'
        kind = {'awaiting': 'warning', 'ready': 'success', 'failed': 'danger'}.get(state, 'neutral')
        body, acts = {
            'none': ('', pick('Завантажити відео') + guide),
            'created': (name + meter(0, '0% · 0 з 2,00 ГіБ'), ''),
            'uploading': (name + meter(62, '62% · 1,24 з 2,00 ГіБ'), ''),
            'interrupted': (name + '<p class="callout callout-warning small">' + ICON['info'] + 'Завантаження перервано. Оберіть той самий файл, щоб продовжити, або скасуйте й почніть знову.</p>',
                            pick('Обрати файл для продовження') + '<button class="btn btn-danger" type="button">Скасувати завантаження</button>' + guide),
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
            acts = '<label class="btn btn-secondary file-btn">Обрати файл для продовження<input type="file" accept="audio/mp4,audio/mpeg,audio/aac"></label><button class="btn btn-danger" type="button">Скасувати завантаження</button>'
            extra = '<p class="muted small full">M4A, MP3 або AAC, до 500 МіБ.</p>'
        return f'<li><span><b>{name}</b> {pills}</span>{sw if state == "ready" else ""}<span class="row-actions">{acts}</span>{extra}</li>'

    def audio(kind='default', links=True):
        L = (lambda d: d) if links else (lambda d: {})
        en_links = L({'default': 'course-editor--audio-default.html', 'edit': 'course-editor--audio-edit.html', 'delete': 'course-editor--audio-delete.html'})
        uk_links = L({'edit': 'course-editor--audio-edit-uk.html'})
        rows = {
            'default': [track('Українська', default=True, links=uk_links), track('Англійська', links=en_links), track('Польська', 'processing', uid='t-pl')],
            'renamed': [track('Українська', default=True, links=uk_links), track('Англійська (США)', links=en_links), track('Польська', 'processing', uid='t-pl')],
            'upload': [track('Українська', default=True, links=uk_links), track('Англійська', links=en_links), track('Німецька', 'uploading', uid='t-de'), track('Французька', 'interrupted')],
            'deleted': [track('Українська', default=True, last=True, links=uk_links), track('Польська', 'processing', uid='t-pl')],
            'default-en': [track('Англійська', default=True, links=L({'edit': 'course-editor--audio-edit.html'})), track('Українська', links=L({'default': 'course-editor--lessons.html', 'edit': 'course-editor--audio-edit-uk.html'}))],
            'und': [track('Українська', default=True, links=uk_links), track('Англійська', links=en_links), track('Не визначено')],
            'pl': [track('Українська', default=True, links=uk_links), track('Англійська', links=en_links), track('Польська')],
            'awaiting': [],
        }[kind]
        used = {'default': ['Українська', 'Англійська', 'Польська'], 'renamed': ['Українська', 'Англійська', 'Польська'], 'upload': ['Українська', 'Англійська', 'Німецька', 'Французька'],
                'deleted': ['Українська', 'Польська'], 'default-en': ['Українська', 'Англійська'], 'und': ['Українська', 'Англійська', 'Не визначено'], 'pl': ['Українська', 'Англійська', 'Польська'], 'awaiting': []}[kind]
        free = [lng for lng in LANGS if lng not in used]
        valid = kind == 'upload'
        opts = ''.join(f'<option{" selected" if valid and lng == "Іспанська" else ""}>{lng}</option>' for lng in free)
        pick = ('<label class="btn btn-secondary file-btn">Завантажити аудіо<input type="file" accept="audio/mp4,audio/mpeg,audio/aac"></label><p class="muted small">M4A, MP3 або AAC, до 500 МіБ.</p>' if valid else
                '<button class="btn btn-secondary" type="button" disabled>Завантажити аудіо</button><p class="muted small">Оберіть мову й введіть назву, щоб вибрати файл.</p>')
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
          <div class="field"><label for="ts{i}">Початок репліки {i}, мс</label><input class="input num" id="ts{i}" value="{s}" inputmode="numeric" aria-describedby="ts{i}-h"{ro}><p class="field-hint" id="ts{i}-h">{fmt(s)}</p></div>
          <div class="field"><label for="te{i}">Кінець репліки {i}, мс</label><input class="input num" id="te{i}" value="{e}" inputmode="numeric" aria-describedby="te{i}-h"{ro}><p class="field-hint" id="te{i}-h">{fmt(e)}</p></div>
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
        ('Синхронізація', [Ls('Mutex і RWMutex'), Ls('sync.WaitGroup і errgroup'), Ls('Атомарні операції', 'awaiting', False)]),
        ('Конкурентність у сервісах', [Ls('context і скасування'), Ls('Graceful shutdown', 'failed', False)]),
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
                link = '<a href="lesson-builder.html">Редагувати вміст уроку</a>' if les['saved'] else ''
                if o is not None:
                    tog = btn('Згорнути', ef('lessons-collapsed') if links else '', 'quiet', ' aria-expanded="true"')
                    first = default and (m, l) == (1, 1)
                    acts = ((iconbtn('up', f'Перемістити урок {l} у модулі {m} вище') if l > 1 else '') +
                            (iconbtn('down', f'Перемістити урок {l} у модулі {m} нижче', href=ef('moved') if first and links else '') if l < nl else '') +
                            iconbtn('trash', f'Видалити урок {l} у модулі {m}', 'danger', href=ef('lesson-delete') if first and links else ''))
                    if not les['saved']:
                        inner = video_card('unsaved')
                    else:
                        inner = video_card(v)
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
      <label class="checkbox"><input type="checkbox"{" checked" if les['pre'] else ""}><span>Відкритий до покупки — урок {l}, модуль {m}</span></label>
      <div class="lesson-summary">{chips}{link}{tog}</div>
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
  <div>{add_m}</div>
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
    USERS_FOUND = [('Андрій Мельник', 'andrii@example.com'), ('Андріана Бойко', 'andriana@example.com'), ('Андрій Ткач', 'a.tkach@example.com')]

    def grant(key='go', state='empty', inst=False):
        if inst:
            return ed_head(key, inst=True) + tabs('Доступ', key, True) + '<div class="editor-stack"></div>'
        a = lambda s: ef(ed_sfx(key, 'access') + '-' + s)
        chosen = 'Андрій Мельник — andrii@example.com'
        val = {'search': 'Андр', 'searching': 'Андр', 'selected': chosen, 'error': chosen}.get(state, '')
        reason = 'Стипендія для учасника бета-тесту' if state in ('selected', 'error') else ''
        expanded = state in ('search', 'searching')
        u_err = '<p class="field-error" id="gu-err">' + ICON['alert'] + 'Оберіть користувача зі списку.</p>' if state == 'invalid' else ''
        lst = ''
        if state == 'search':
            opts = ''.join(f'<li role="presentation"><a role="option" aria-selected="false" href="{a("selected")}">{n} — {e}</a></li>' for n, e in USERS_FOUND)
            lst = f'<ul class="combo-list" role="listbox" id="gu-list" aria-label="Користувачі">{opts}</ul>'
        elif state == 'searching':
            lst = '<p class="combo-list muted small" id="gu-list" role="status"><span class="spinner" aria-hidden="true"></span> Шукаємо…</p>'
        out = {'done': f'<output class="callout callout-success" role="status">{ICON["check"]}Доступ видано: Андрій Мельник.</output>',
               'error': bad('У цього користувача вже є доступ до курсу.')}.get(state, '')
        action = {'selected': a('done'), 'error': a('error')}.get(state, a('invalid'))
        desc = 'gu-h gu-err' if u_err else 'gu-h'
        combo = (f'<div class="field combo"><label for="gu">Користувач</label><input class="input" id="gu" role="combobox" aria-autocomplete="list" aria-expanded="{"true" if expanded else "false"}"'
                 f'{" aria-controls=\"gu-list\"" if expanded else ""} aria-describedby="{desc}"{" aria-invalid=\"true\"" if u_err else ""} value="{val}"><p class="field-hint" id="gu-h">Почніть вводити ім’я або email.</p>{u_err}{lst}</div>')
        return f'''{ed_head(key)}{tabs('Доступ', key)}
<div class="editor-stack narrow-left"><section class="card ed-card" aria-labelledby="grant-h"><div class="card-head"><h2 id="grant-h">Видати доступ до курсу</h2><span class="chip chip-outline">Зберігається одразу</span></div>
  <p class="muted small">Без оплати: доступ відкривається одразу, а видача записується в журнал разом із вашим обліковим записом і причиною.</p>
  <form class="form-stack" action="{action}">
    {combo}
    {field('Причина', 'gr', textarea=True, maxlength='500', required=False, hint='Обов’язково, до 500 символів — вона лишиться в журналі.', value=reason, error='Вкажіть причину видачі.' if state == 'invalid' else '')}
    {out}
    <div><button class="btn btn-primary" type="submit">Видати доступ</button></div>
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
        ('price-saved', 'Ціну збережено', overview('go', price_now='2 190,00 грн', price_val='2190', msg=ok('Ціну збережено.'))),
    ]
    for key in ('go', 'pg', 'ts', 'more'):
        V.append((free_sfx(key), f'Курс тепер безкоштовний · {C[key]["t"]}', overview(key, price_state='free', msg=ok('Курс тепер безкоштовний.'))))
    V += [
        ('delete', 'Видалити чернетку (Kubernetes)', mark(overview('k8s'), 'course-editor--delete.html'),
         {'after_main': ed_dialog('Видалити чернетку', f'Курс «{C["k8s"]["t"]}» буде видалено назавжди. Цю дію не можна скасувати.', 'Підтвердити видалення курсу', 'courses--deleted.html')}),
        ('created-delete', 'Видалити щойно створену чернетку', mark(overview('new'), 'course-editor--created-delete.html'),
         {'after_main': ed_dialog('Видалити чернетку', f'Курс «{C["new"]["t"]}» буде видалено назавжди. Цю дію не можна скасувати.', 'Підтвердити видалення курсу', 'courses--deleted-new.html')}),
        ('load-error', 'Не вдалося завантажити редактор', '<h1 class="sr-only">Редактор курсу</h1>' + error_state('Не вдалося завантажити курси', 'Оновіть сторінку, щоб спробувати ще раз.', '<a class="btn btn-secondary" href="course-editor--published.html">Спробувати ще раз</a>')),
        ('loading', 'Завантаження', skeleton('Завантажуємо редактор курсу', 7, h1='Редактор курсу')),
        ('other', 'Інший курс зі сторінки 1–2 (у прототипі не відтворено)', '<a class="crumb" href="courses--paged.html"><span aria-hidden="true">←</span> Усі курси</a>' + page_head('Робоча область курсу', 'Редактор курсу', 'Прототип: редактори 19 додаткових курсів зі списку на дві сторінки не відтворено.') +
         note(f'Повний редактор показано для курсів «{C["more"]["t"]}» (<a href="{ef(BASE["more"])}">відкрити</a>), «{C["go"]["t"]}» (<a href="{ef(BASE["go"])}">відкрити</a>) та інших курсів першої таблиці.')),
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
        ('audio-edit-uk', 'Аудіо: «Мова й назва доріжки» (Українська)', mark(lessons_page(), ef('audio-edit-uk')), {'after_main': dialog('Мова й назва доріжки', f'''<form class="dialog-form" action="{ef('lessons')}">
  <div class="field"><label for="ul">Мова доріжки</label><select class="select" id="ul"><option selected>Українська</option><option>Німецька</option><option>Французька</option><option>Іспанська</option><option>Не визначено</option></select></div>
  {field('Назва доріжки', 'uk-name', value='Українська', maxlength='64', hint='Назва — від 1 до 64 символів, без лапок і керівних символів.')}
  <div class="dialog-actions"><button class="btn btn-secondary" type="button">Закрити</button><button class="btn btn-primary" type="submit">Зберегти</button></div></form>''')}),
        ('audio-renamed', 'Аудіо: доріжку перейменовано', lessons_page(exp={(1, 1): {'aud': 'renamed'}})),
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
    gallery = (ed_head('go') + tabs('Уроки') + '<div class="editor-stack"><p class="muted small">Стани картки відео в рядку уроку (кожна — в окремому уроці):</p>' +
               ''.join(f'<section class="card ed-card" aria-label="Приклад: {lbl}"><p class="eyebrow">{lbl}</p>{video_card(s, uid=f"g{i}")}{audio("awaiting", False) if s == "awaiting" else ""}</section>' for i, (s, lbl) in enumerate(gallery_states)) + '</div>')
    V.append(('video-states', 'Стани відео (усі)', gallery))
    for state, lbl in [('', 'Доступ · порожня форма'), ('searching', 'Доступ · пошук триває'), ('search', 'Доступ · список користувачів розгорнуто'), ('selected', 'Доступ · користувача обрано'),
                       ('invalid', 'Доступ · обов’язкові поля'), ('done', 'Доступ видано'), ('error', 'Доступ уже є')]:
        V.append(('access' + ('-' + state if state else ''), lbl, grant('go', state or 'empty')))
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

    def rte_tools(live, link='none'):
        fmt = ''.join(f'<button type="button" aria-label="{l}">{g}</button>' for l, g in [
            ('Жирний', '<b>B</b>'), ('Курсив', '<i>I</i>'), ('Заголовок', 'H2'), ('Підзаголовок', 'H3'), ('Маркований список', '•'), ('Нумерований список', '1.')])
        if live:
            lk = '<a href="lesson-builder--link.html" aria-label="Посилання" title="Посилання" data-opens-dialog%s>🔗</a>' % (' aria-current="true"' if link == 'in' else '')
        else:
            lk = '<button type="button" aria-label="Посилання">🔗</button>'
        un = f'<a href="lesson-builder--link-removed.html" aria-label="Видалити посилання" title="Видалити посилання">{UNLINK}</a>' if link == 'in' else ''
        return f'<div class="rte-tools" role="toolbar" aria-label="Форматування тексту">{fmt}{lk}{un}</div>'

    LINK_TXT = {'none': '<p>Детальніше про гарантії порядку — у моделі пам’яті Go.</p>',
                'in': '<p>Детальніше про гарантії порядку — у <span class="rte-link" title="https://go.dev/ref/mem">моделі пам’яті Go</span><span class="caret" aria-hidden="true"></span>.</p>',
                'removed': '<p>Детальніше про гарантії порядку — у моделі пам’яті Go<span class="caret" aria-hidden="true"></span>.</p>'}
    GMP = '<figure class="b-figure"><img src="../assets/gmp-scheduler.svg" alt="Схема G-M-P" width="640" height="300"></figure>'

    def img_body(fid, state, alt='Схема G-M-P'):
        if state == 'done':
            up = f'{GMP}<label class="btn btn-secondary file-btn">{ic("image")}Завантажити зображення<input type="file" accept="image/jpeg,image/png,image/webp"></label>'
        elif state == 'uploading':
            up = f'<div class="dropzone" role="status"><span class="spinner" aria-hidden="true"></span><span>Завантажуємо…</span><span class="muted small">gmp-scheduler.png · 412 КБ</span></div>'
        else:
            up = f'<label class="dropzone">{ic("image")}<span>Перетягніть зображення сюди або оберіть файл</span><span class="muted small">JPEG, PNG або WebP, до 5 МБ</span><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Завантажити зображення"></label>'
        return up + field('Опис зображення', fid, value=alt if state != 'empty' else '', required=False)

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
        return f'<div class="rte">{rte_tools(live, link)}<div class="rte-area" contenteditable="true" role="textbox" aria-multiline="true" aria-label="{label}">{html}</div></div>'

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

    def builder(mode='edit', empty=False, msg='', lesson='', link='none', image='empty', col_image=False, no_meta=False):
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
                   '<fieldset class="add-col"><legend>Додати колонку</legend><button class="btn btn-secondary" type="button">Текст</button><button class="btn btn-secondary" type="button">Зображення</button></fieldset>')
            items = [('video', VIDEO), ('text', rte(live, 'Текст секції 02', text, link)), ('image', img_body('alt3', image)), ('row', row),
                     ('task', rte(live, 'Текст секції 05', '<p>Запустіть програму з GODEBUG=schedtrace=1000.</p>'))]
        palette = ''.join(f'<button class="palette-tile" type="button">{ic(i)}<b>{n}</b><span class="muted small">{d}</span></button>' for i, n, d in
                          ([('video', 'Відео', 'Відео уроку')] if empty else []) + [('text', 'Текст', 'Пояснення та списки'), ('image', 'Зображення', 'Ілюстрація з описом'), ('row', 'Ряд', 'Контент у колонках'), ('task', 'Завдання', 'Практика для учнів')])
        if mode == 'preview' and empty:
            content = '<div class="preview-pane"><p class="muted">Поки нема що показати. Додайте текст, зображення або завдання.</p></div>'
        elif mode == 'preview':
            src = load_src('lesson')
            start = src.index('<div class="prose">')
            content = '<div class="preview-pane">' + src[start:src.index('</div>\n      </section>', start)] + '</div></div>'
        elif empty:
            content = empty_state('У цьому уроці ще немає секцій', 'Оберіть тип у палітрі «Додати секцію» нижче, щоб почати наповнювати урок.', icon='book') + f'<fieldset class="palette"><legend>Додати секцію</legend>{palette}</fieldset>'
        else:
            content = sec_list(items) + f'<fieldset class="palette"><legend>Додати секцію</legend>{palette}</fieldset>'
        n = 0 if empty else len(items)
        status = f'Є незбережені зміни · {n}' if msg == 'dirty' else f'Збережено · {n}'
        note = '' if msg in ('', 'dirty') else msg
        if live:
            acts = '<a class="btn btn-secondary" href="lesson-builder--saved.html">Зберегти чернетку</a><a class="btn btn-primary" href="lesson-builder--published.html">Опублікувати ›</a>'
            pv = 'lesson-builder--preview-empty.html' if empty else 'lesson-builder--preview.html'
            ed = 'lesson-builder--empty.html' if empty else 'lesson-builder.html'
            modes = seg_nav('Режим перегляду', [('Редактор', ed), ('Перегляд', pv)], 'Перегляд' if mode == 'preview' else 'Редактор')
        else:
            acts = '<button class="btn btn-secondary" type="button">Зберегти чернетку</button><button class="btn btn-primary" type="button">Опублікувати ›</button>'
            modes = segmented('Режим перегляду', ['Редактор', 'Перегляд'], 'Редактор', 'mode')
        title_block = '' if no_meta else f'<div class="b-title"><p class="eyebrow">Назва</p><h2>{title}</h2><p class="muted small">{course} · {module}</p></div>'
        return f'''{page_head('Документ уроку', 'Редактор уроку', 'Створіть урок, який хочеться читати.', acts)}
<div class="b-meta">{modes}<span class="save-dot{" dirty" if msg == "dirty" else ""}">{status}</span></div>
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
        return dialog('Додати посилання', f'<form class="dialog-form" action="{action}">{f}<div class="dialog-actions"><button class="btn btn-secondary" type="button">Скасувати</button><button class="btn btn-primary" type="submit">Додати посилання</button></div></form>')

    def btoast(text):
        return '<div class="toast" role="status">' + ICON['check'] + f'<p>{text}</p><button class="icon-btn icon-btn-plain" type="button" aria-label="Закрити" onclick="this.parentNode.remove()">' + ICON['x'] + '</button></div>'

    def builder_screen(base, surface_area, viewer, current):
        err = lambda t: '<p class="callout callout-error" role="alert">' + ICON['alert'] + t + '</p>'
        head = page_head('Документ уроку', 'Редактор уроку', '')
        common = [
            ('', 'Редактор', builder()),
            ('dirty', 'Незбережені зміни', builder(msg='dirty')),
            ('saved', 'Чернетку збережено', builder(), {'after_main': btoast('Чернетку збережено')}),
            ('published', 'Урок опубліковано', builder(), {'after_main': btoast('Урок опубліковано')}),
            ('preview', 'Перегляд', builder(mode='preview')),
            ('empty', 'Порожній урок', builder(empty=True)),
            ('preview-empty', 'Перегляд порожнього уроку', builder(mode='preview', empty=True)),
            ('image-uploading', 'Зображення завантажується', builder(image='uploading')),
            ('image-column', 'Зображення завантажено + колонка-зображення', builder(image='done', col_image=True)),
            ('link', 'Додати посилання (коректна адреса)', builder(), {'after_main': link_dlg()}),
            ('link-invalid', 'Посилання: некоректна адреса', builder(), {'after_main': link_dlg(False)}),
            ('link-added', 'Посилання додано · курсор у посиланні', builder(link='in')),
            ('link-removed', 'Посилання видалено', builder(link='removed')),
            ('conflict', 'Конфлікт', builder(msg=err('Документ змінили в іншому місці. Перезавантажте сторінку.'))),
            ('image-error', 'Помилка зображення', builder(msg=err('Зображення завелике (максимум 5 МБ).'))),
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
      <text x="10" y="186" class="axis">20 лист.</text><text x="560" y="186" class="axis">3 груд.</text></svg>'''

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
                    '''<div class="table-wrap" role="region" aria-label="Рейтинг інструкторів" tabindex="0"><table class="data-table"><caption class="sr-only">Рейтинг інструкторів</caption><thead><tr><th scope="col">Інструктор</th><th scope="col">Опубліковано</th><th scope="col">Активні учні</th><th scope="col">Дохід</th></tr></thead>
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
        ('error', 'Помилка', page_head('Статистика платформи', 'Аналітика', 'Повна картина того, як зростає ваша школа.') + error_state('Не вдалося завантажити аналітику', 'Перезавантажте сторінку, щоб спробувати ще раз.', '<button class="btn btn-secondary" type="button">Спробувати ще раз</button>')),
        ('degraded', 'Залежність недоступна', page_head('Статистика платформи', 'Аналітика', 'Повна картина того, як зростає ваша школа.') + error_state('Аналітика тимчасово недоступна', 'Залежність недоступна. Спробуйте пізніше.', '<button class="btn btn-secondary" type="button">Спробувати ще раз</button>')),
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
            when = '04.12.2026, 10:15' if n in changed else U_TIME[n]
            cls = ' class="row-changed"' if n in changed else ''
            out.append(f'<tr{cls}><th scope="row"><span class="user-cell"><span class="avatar" aria-hidden="true">{ini}</span><span><b>{n}</b><span class="muted small">{e}</span></span></span></th><td>{pill(U_ROLE[r], "outline")}</td><td>{pill(*ust[s])}</td><td class="muted small num">{when}</td><td><span class="row-actions">{acts}</span></td></tr>')
        return ''.join(out)
    uhead = page_head('Керування обліковими записами', 'Користувачі', 'Люди, ролі та безпека доступу до платформи.')

    def ufilters(q='', status='Усі', role='Усі ролі', count=27, mobile=False):
        stat = seg_nav('Фільтр за статусом користувача', [('Усі', 'users.html'), ('Активний', 'users--filter-active.html'), ('Заблокований', 'users--filter-blocked.html'), ('Видалений', 'users--filter-deleted.html')], status)
        roles = ''.join(f'<option{" selected" if o == role else ""}>{o}</option>' for o in ['Усі ролі', 'Студент', 'Викладач', 'Адміністратор'])
        sort = ('<div class="field field-inline"><label for="usort">Сортування</label><select class="select" id="usort"><option selected>Користувач (А–Я)</option><option>Оновлено (спершу нові)</option></select></div>' if mobile else '')
        return f'''<div class="filter-bar"><search><form class="search-row" action="users--search.html">{field('Пошук користувачів', 'uq', 'search', placeholder='Пошта або ім’я', required=False, value=q)}<button class="btn btn-secondary" type="submit">Знайти</button></form></search>
{stat}
<div class="field field-inline"><label for="role">Фільтр за роллю</label><select class="select" id="role">{roles}</select></div>{sort}<span class="muted small">Користувачів: {count}</span></div>'''

    def utable(rows, page=1, pages=1, changed=(), sort='name', nxt_href='users--page-2.html'):
        s_name = '<th scope="col" aria-sort="ascending"><a class="sort" href="users.html">Користувач ↑</a></th>' if sort == 'name' else '<th scope="col"><a class="sort" href="users.html">Користувач</a></th>'
        s_rec = '<th scope="col" aria-sort="descending"><a class="sort" href="users--sort-recent.html">Оновлено ↓</a></th>' if sort == 'recent' else '<th scope="col"><a class="sort" href="users--sort-recent.html">Оновлено</a></th>'
        back = '<a class="btn btn-secondary" href="users.html">Назад</a>' if page > 1 else '<button class="btn btn-secondary" type="button" disabled>Назад</button>'
        nxt = (f'<a class="btn btn-secondary" href="{nxt_href}">Далі</a>' if page < pages and nxt_href else
               '<button class="btn btn-secondary" type="button">Далі</button>' if page < pages else '<button class="btn btn-secondary" type="button" disabled>Далі</button>')
        return f'''<div class="table-wrap" role="region" aria-label="Користувачі" tabindex="0"><table class="data-table"><caption class="sr-only">Користувачі</caption>
<thead><tr>{s_name}<th scope="col">Роль</th><th scope="col">Статус</th>{s_rec}<th scope="col"><span class="sr-only">Дії</span></th></tr></thead><tbody>{user_rows(rows, changed)}</tbody></table></div>
<nav class="pager" aria-label="Сторінки користувачів"><span class="muted num">Сторінка {page} з {pages}</span><span class="pager-links">{back}{nxt}</span></nav>'''

    def with_status(name, status):
        return [(n, e, r, status if n == name else s) for n, e, r, s in users]
    p1 = lambda rows: rows[:20]
    ok = lambda t: '<p class="callout callout-success" role="status" tabindex="-1">' + ICON['check'] + t + '</p>'
    bad = lambda t: '<p class="callout callout-error" role="alert" tabindex="-1">' + ICON['alert'] + t + '</p>'
    live_note = proto_note('живі дії рядків — «Заблокувати» Олена Ковальчук, «Відновити» і «Скинути пароль» Андрій Мельник, «Видалити» Тарас Бондар (стор. 2), дії власного запису Ірина Адмін.')

    def reset_dlg(name, action):
        return dialog(f'Новий пароль для {name}', f'<form class="dialog-form" action="{action}">{field("Новий пароль", "np", "password", hint="Від 1 до 1024 байтів.", autocomplete="new-password")}<div class="dialog-actions"><button class="btn btn-secondary" type="button">Закрити</button><button class="btn btn-primary" type="submit">Зберегти новий пароль</button></div></form>')
    by_status = lambda st: [u for u in users if u[3] == st]
    recent = sorted(users, key=lambda u: (U_TIME[u[0]][3:5], U_TIME[u[0]][:2], U_TIME[u[0]][12:]), reverse=True)
    screen('admin/users', 'Користувачі', [
        ('', 'Список · сторінка 1 з 2', uhead + ufilters() + utable(p1(users), 1, 2) + live_note),
        ('page-2', 'Сторінка 2 з 2', uhead + ufilters() + utable(users[20:], 2, 2) + live_note),
        ('sort-recent', 'Сортування: Оновлено', uhead + ufilters() + utable(recent[:20], 1, 2, sort='recent', nxt_href='')),
        ('mobile-sort', 'Мобільний: «Сортування»', uhead + ufilters(mobile=True) + utable(p1(users), 1, 2)),
        ('filter-active', 'Фільтр: Активний', uhead + ufilters(status='Активний', count=len(by_status('active'))) + utable(p1(by_status('active')), 1, 2, nxt_href='')),
        ('filter-blocked', 'Фільтр: Заблокований', uhead + ufilters(status='Заблокований', count=3) + utable(by_status('blocked'))),
        ('filter-deleted', 'Фільтр: Видалений', uhead + ufilters(status='Видалений', count=1) + utable(by_status('deleted'))),
        ('filter-role', 'Фільтр за роллю: Викладач', uhead + ufilters(role='Викладач', count=3) + utable([u for u in users if u[2] == 'i'])),
        ('search', 'Пошук «мельник»', uhead + ufilters(q='мельник', count=2) + utable([u for u in users if 'Мельн' in u[0]])),
        ('updated', 'Відновлено: Андрій Мельник', uhead + ufilters() + ok('Обліковий запис оновлено.') + utable(p1(with_status('Андрій Мельник', 'active')), 1, 2, changed=('Андрій Мельник',))),
        ('blocked', 'Заблоковано: Олена Ковальчук', uhead + ufilters() + ok('Обліковий запис оновлено.') + utable(p1(with_status('Олена Ковальчук', 'blocked')), 1, 2, changed=('Олена Ковальчук',))),
        ('deleted', 'Видалено: Тарас Бондар (стор. 2)', uhead + ufilters() + ok('Обліковий запис видалено.') + utable(with_status('Тарас Бондар', 'deleted')[20:], 2, 2, changed=('Тарас Бондар',))),
        ('action-error', 'Дія відхилена (власний запис)', uhead + ufilters() + bad('Власний обліковий запис не можна заблокувати або видалити.') + utable(p1(users), 1, 2)),
        ('reset', 'Скинути пароль', uhead + ufilters() + utable(p1(users), 1, 2), {'after_main': reset_dlg('Андрій Мельник', 'users--reset-done.html')}),
        ('reset-done', 'Пароль оновлено', uhead + ufilters() + ok('Пароль оновлено.') + utable(p1(users), 1, 2)),
        ('reset-self', 'Скинути власний пароль', uhead + ufilters() + utable(p1(users), 1, 2), {'after_main': reset_dlg('Ірина Адмін', 'users--reset-self-done.html')}),
        ('reset-self-done', 'Власний пароль оновлено → вихід', uhead + ufilters() + ok('Пароль оновлено. Ви вийдете із системи.') + proto_note('сеанс очищено, далі — <a href="../client/login.html">сторінка входу</a>.') + utable(p1(users), 1, 2), {'shell_state': 'signing-out'}),
        ('empty-filtered', 'Нічого не знайдено', uhead + ufilters('zzz', count=0) + empty_state('Нічого не знайдено', 'Змініть пошук або скиньте фільтри.', '<a class="btn btn-secondary" href="users.html">Скинути фільтри</a>', icon='search')),
        ('empty', 'Користувачів немає', uhead + ufilters(count=0) + empty_state('Користувачів не знайдено', 'Тут зʼявляться облікові записи платформи.')),
        ('loading', 'Завантаження', uhead + skeleton('Завантажуємо користувачів', 5)),
        ('error', 'Помилка', uhead + error_state('Не вдалося завантажити користувачів', 'Оновіть сторінку, щоб спробувати ще раз.', '<button class="btn btn-secondary" type="button">Спробувати ще раз</button>')),
        ('degraded', 'Сервіс недоступний', uhead + error_state('Каталог користувачів тимчасово недоступний', 'Сервіс облікових записів недоступний. Спробуйте ще раз пізніше.', '<button class="btn btn-secondary" type="button">Спробувати ще раз</button>')),
    ], surface='admin', viewer='admin', current='users', area='admin', title='Користувачі')

    # ============================================================ learners (admin + teach share the UI)
    # A12: every course title opens that course's own instructor workspace (/teach/courses/$courseId)
    COURSE_WS = {'Go: конкурентність без болю': '../teach/workspace.html', 'Go: фундамент надійного бекенду': '../teach/workspace--course-backend.html',
                 'React: доступні інтерфейси': '../teach/workspace--course-react.html'}

    def learner_card(name, courses, last='3 груд. 2026, 09:12'):
        ini = ''.join(w[0] for w in name.split()[:2])
        lis = ''.join(f'''<li><a href="{COURSE_WS[t]}">{t}</a>{pill(*({'active': ('Активний', 'success'), 'blocked': ('Заблокований', 'danger')}[s]))}<span class="progress" role="progressbar" aria-label="Прогрес" aria-valuenow="{p}" aria-valuemin="0" aria-valuemax="100"><span style="inline-size:{p}%"></span></span><span class="muted small num">{p}%</span></li>''' for t, s, p in courses)
        meta = f'Остання активність: {last}' if last else 'активності ще не було'
        return f'<li class="card learner-card"><div class="learner-head"><span class="avatar" aria-hidden="true">{ini}</span><h2>{name}</h2></div><p class="small muted">Курси</p><ul class="learner-courses">{lis}</ul><p class="muted small">{meta}</p></li>'
    lhead = page_head('Досвід навчання', 'Учні', 'Допомагайте учням рухатися від першого уроку до результату.')
    def lfilters_f(q='', state='Усі', course_reset=False):
        opts = ''.join(f'<option{" selected" if o == state else ""}>{o}</option>' for o in ['Усі', 'Активний', 'Заблокований'])
        reset = '<a class="btn btn-quiet" href="learners.html">Скинути фільтр за курсом</a>' if course_reset else ''
        return f'''<div class="filter-bar"><search><form class="search-row" action="learners--search.html">{field('Пошук за ім’ям', 'lq', 'search', placeholder='Ім’я учня', required=False, value=q)}<div class="field field-inline"><label for="lstate">Стан участі</label><select class="select" id="lstate">{opts}</select></div><button class="btn btn-secondary" type="submit">Шукати</button>{reset}</form></search></div>'''
    lfilters = lfilters_f()
    first3 = (learner_card('Олена Ковальчук', [('Go: конкурентність без болю', 'active', 38), ('React: доступні інтерфейси', 'active', 0)]) +
              learner_card('Андрій Мельник', [('Go: фундамент надійного бекенду', 'blocked', 72)], '28 лист. 2026, 21:40') +
              learner_card('Колишній учасник', [('Go: конкурентність без болю', 'active', 100)], ''))
    next3 = (learner_card('Богдан Савчук', [('React: доступні інтерфейси', 'active', 64)], '2 груд. 2026, 17:05') +
             learner_card('Галина Ткач', [('Go: конкурентність без болю', 'active', 12), ('Go: фундамент надійного бекенду', 'active', 90)], '1 груд. 2026, 08:47') +
             learner_card('Дмитро Бондаренко', [('Go: фундамент надійного бекенду', 'active', 0)], ''))
    grid = lambda cards: '<ul class="course-grid learner-grid" aria-label="Учні">' + cards + '</ul>'
    lgrid = grid(first3) + '<div class="center"><a class="btn btn-secondary" href="learners--more.html">Показати ще</a></div>'
    lmore = grid(first3 + next3.replace('<li class="card learner-card">', '<li class="card learner-card" tabindex="-1">', 1)) + proto_note('завантажено ще 3 картки; фокус переходить на першу нову (Богдан Савчук). Більше учнів немає — кнопка «Показати ще» зникла.')
    lcourse = (proto_note('URL містить courseId курсу «Go: фундамент надійного бекенду» — показано лише його учасників.') +
               grid(learner_card('Андрій Мельник', [('Go: фундамент надійного бекенду', 'blocked', 72)], '28 лист. 2026, 21:40') +
                    learner_card('Галина Ткач', [('Go: фундамент надійного бекенду', 'active', 90)], '1 груд. 2026, 08:47') +
                    learner_card('Дмитро Бондаренко', [('Go: фундамент надійного бекенду', 'active', 0)], '')))
    for base, area, viewer, cur in [('admin/learners', 'admin', 'admin', 'learners'), ('teach/learners', 'teach', 'instructor', 'teach-learners')]:
        screen(base, 'Учні' + (' (кабінет викладача)' if area == 'teach' else ''), [
            ('', 'Картки учнів', lhead + lfilters + lgrid),
            ('more', 'Завантажено наступну порцію', lhead + lfilters + lmore),
            ('search', 'Пошук «Олена»', lhead + lfilters_f(q='Олена') + grid(learner_card('Олена Ковальчук', [('Go: конкурентність без болю', 'active', 38), ('React: доступні інтерфейси', 'active', 0)]))),
            ('state-blocked', 'Стан участі: Заблокований', lhead + lfilters_f(state='Заблокований') + grid(learner_card('Андрій Мельник', [('Go: фундамент надійного бекенду', 'blocked', 72)], '28 лист. 2026, 21:40'))),
            ('course-filter', 'Фільтр за курсом (інші учні)', lhead + lfilters_f(course_reset=True) + lcourse),
            ('empty', 'Учнів немає', lhead + lfilters + '<p class="muted">Учнів поки немає</p>'),
            ('loading', 'Завантаження', lhead + lfilters + '<p class="muted" role="status"><span class="spinner" aria-hidden="true"></span> Завантаження</p>'),
            ('error', 'Помилка' if area == 'teach' else 'Помилка (напр. викладач на /admin)', lhead + lfilters + alert('Немає прав на перегляд учнів.' if area == 'admin' else 'Не вдалося завантажити учнів. Спробуйте ще раз.') + '<div><button class="btn btn-secondary" type="button">Спробувати ще раз</button></div>'),
        ], surface='admin', viewer=viewer, current=cur, area=area, title='Учні')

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

    def report_card(rid, state=None, focus=False):
        kind, st, reason, target, course, reporter, when = REP[rid]
        state = state or st
        k = {'on_lecturer': 'Скарга на викладача', 'on_student': 'Скарга на учня'}[kind]
        pl = pill('Відкрита', 'warning') if state == 'open' else pill('Вирішена', 'success')
        acts = ''
        if state == 'open':
            acts = (f'<div class="actions"><a class="btn btn-primary" href="reports--resolve-{rid[:4]}.html">Вирішити</a>' +
                    (f'<a class="btn btn-danger" href="reports--revoke{rv(rid)}.html" data-opens-dialog>Відкликати доступ</a>' if kind == 'on_student' else '') + '</div>')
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
            rextra.append((f'revoke{rv(rid)}', f'Відкликати доступ: {rid}', rhead + rseg('Відкриті') + behind, {'after_main': revoke_dlg(rid)}))
            rextra.append((f'revoked{rv(rid)}', f'Доступ відкликано: {rid}', rhead + rseg('Відкриті') + behind.replace(rmore_btn, '') +
                           proto_note(f'діалог закрився; доступ учасника «{REP[rid][3]}» до курсу «{REP[rid][4]}» відкликано. Скарга {rid} лишається відкритою, доки її не вирішено.') + (rmore_btn if rid in FIRST else '')))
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
        ('error', 'Помилка (викладач на /admin)', rhead + rseg('Відкриті') + alert('Ви не можете керувати скаргами учасників.') + '<div><button class="btn btn-secondary" type="button">Спробувати ще раз</button></div>', {'viewer': 'instructor'}),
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
                    ('<a class="btn btn-danger" href="refunds--revoke.html" data-opens-dialog>Відкликати доступ</a>' if membership in ('Активний', 'Заблокований') else '') + '</div>')
        return f'''<li class="card queue-card"><p class="eyebrow num">{oid} · {when}</p><div class="row-between"><h2>{r}</h2>{pl}</div>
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
        ('revoke', 'Відкликати доступ', fhead() + fseg('На розгляді') + flist, {'after_main': frevoke}),
        ('revoked', 'Доступ відкликано (рішення ще відкрите)', fhead() + fseg('На розгляді') +
         ful([refund_card('ord_8f2c1a7e'), refund_card('ord_3b9d0c44', membership=REVOKED, suffix='-after-revoke')]) +
         proto_note('діалог закрився; у ord_3b9d0c44 «Доступ» тепер «Доступ відкликано», а замовлення лишається «На розгляді» — повернення чи відхилення ще треба вирішити.')),
    ] + fextra + [
        ('empty', 'Нічого на розгляді', fhead(False) + fseg('На розгляді') + empty_state('Немає замовлень, що потребують уваги', 'Замовлення, що потребують розгляду повернення коштів, з’являться тут.', icon='check')),
        ('empty-filtered', 'За фільтром порожньо (платформа без відхилених)', fhead(False) + fseg('Відхилені') + empty_state('За цим фільтром нічого немає', 'Змініть фільтр, щоб побачити інші повернення.', '<a class="btn btn-secondary" href="refunds.html">Показати на розгляді</a>', icon='search')),
        ('error', 'Помилка', fhead(False) + fseg('На розгляді') + alert('Потрібні права адміністратора.') + '<div><button class="btn btn-secondary" type="button">Спробувати ще раз</button></div>'),
    ], surface='admin', viewer='admin', current='refunds', area='admin', title='Повернення коштів')

    # ============================================================ teach workspace
    # T02: queue items; every action links to the same item after it (W = workspace state file)
    W = lambda s: f'workspace--{s}.html'

    def mod_row(kind, state='', admin=False):
        """kind: comment (Андрій, open reports) | review (former participant, author blocked) | comment2 | removed.
        state: '' | 'removed' (comment removed, action disabled) | 'author-blocked' | 'author-unblocked'."""
        if kind in ('comment', 'comment2', 'removed'):
            author, n, body, where = {
                'comment': ('Андрій Мельник', 2, 'Ось повний курс без оплати: [посилання прибрано]', 'Горутини і планувальник Go · 1:42'),
                'comment2': ('Галина Ткач', 1, 'Хто хоче розв’язки всіх завдань — пишіть в особисті.', 'select і таймаути · 4:10'),
                'removed': ('Роман Гуменюк', 3, '', 'Пакет context на практиці · 0:58'),
            }[kind]
            removed = state == 'removed' or kind == 'removed'
            body_html = ('<p class="muted"><i>Comment removed</i></p>' if removed else f'<p>{body}</p>')
            live = kind == 'comment'
            dismiss = f'<a class="btn btn-secondary" href="{W("queue-dismissed")}">Відхилити скарги</a>' if live else '<button class="btn btn-secondary" type="button">Відхилити скарги</button>'
            remove = ('<button class="btn btn-danger" type="button" disabled>Прибрати коментар</button>' if removed else
                      f'<a class="btn btn-danger" href="{W("queue-removed")}">Прибрати коментар</a>' if live else '<button class="btn btn-danger" type="button">Прибрати коментар</button>')
            blocked = state == 'author-blocked'
            if live:
                block = (f'<a class="btn btn-secondary" href="{W("queue-author-unblocked")}">Розблокувати автора</a>' if blocked else
                         f'<a class="btn btn-danger" href="{W("queue-author-blocked")}">Заблокувати автора</a>')
            else:
                block = '<button class="btn btn-danger" type="button">Заблокувати автора</button>'
            return f'''<li class="card queue-card"><div class="row-between"><h3>{author} · коментар</h3>{pill(f'Скарг: {n}', 'warning')}</div>{body_html}<p class="muted small">Урок: {where}</p>
<div class="actions">{dismiss}{remove}{block}</div></li>'''
        unblocked = state == 'author-unblocked'
        block = (f'<a class="btn btn-danger" href="{W("queue-review-blocked")}">Заблокувати автора</a>' if unblocked else
                 f'<a class="btn btn-secondary" href="{W("queue-review-unblocked")}">Розблокувати автора</a>')
        take_down = f'<a class="btn btn-danger" href="{W("admin-review-removed")}">Зняти</a>' if admin else ''
        dismiss = f'<a class="btn btn-secondary" href="{W("admin-review-dismissed" if admin else "queue-review-dismissed")}">Відхилити скаргу</a>'
        return f'''<li class="card queue-card"><div class="row-between"><h3>Колишній учасник · відгук <span class="stars" aria-hidden="true">★<span class="off">★★★★</span></span><span class="sr-only">1 з 5</span></h3>{pill('Скарг: 1', 'warning')}</div><p>Нічого корисного, все є в документації.</p>
<div class="actions">{dismiss}{take_down}{block}</div></li>'''

    def qlist(*rows, more=True):
        return '<ul class="queue-list">' + ''.join(rows) + '</ul>' + (f'<div><a class="btn btn-secondary" href="{W("queue-more")}">Показати ще</a></div>' if more else '')

    # T03: roster rows; block/unblock/report link to their outcome snapshots
    ROSTER = {'Олена Ковальчук': ('active', 38, '12 лист. 2026, 10:20'), 'Андрій Мельник': ('blocked', 72, '3 лист. 2026, 18:02'),
              'Галина Ткач': ('active', 12, '25 лист. 2026, 14:37'), 'Тарас Бондар': ('active', 55, '18 лист. 2026, 08:15')}

    def roster_row(name, state=None, live=True):
        st, p, when = ROSTER[name]
        state = state or st
        if live and name == 'Олена Ковальчук':
            btn = f'<a class="btn btn-danger" href="{W("roster-blocked")}">Заблокувати</a>' if state == 'active' else f'<a class="btn btn-secondary" href="{W("roster")}">Розблокувати</a>'
        elif live and name == 'Андрій Мельник':
            btn = f'<a class="btn btn-danger" href="{W("roster")}">Заблокувати</a>' if state == 'active' else f'<a class="btn btn-secondary" href="{W("roster-unblocked")}">Розблокувати</a>'
        else:
            btn = '<button class="btn btn-danger" type="button">Заблокувати</button>' if state == 'active' else '<button class="btn btn-secondary" type="button">Розблокувати</button>'
        opens = ' data-opens-dialog' if name == 'Олена Ковальчук' else ''
        return f'''<li class="card roster-card"><h3>{name}</h3><p class="small">{"Активний" if state == "active" else "Заблокований"} · <span class="muted">Записався: {when}</span></p>
<span class="progress" role="progressbar" aria-label="{p}% пройдено" aria-valuenow="{p}" aria-valuemin="0" aria-valuemax="100"><span style="inline-size:{p}%"></span></span><span class="muted small num">{p}% пройдено</span>
<div class="actions">{btn}<a class="btn btn-quiet" href="{W("report")}"{opens}>Поскаржитися</a></div></li>'''

    def rlist_w(*rows, more=True):
        return '<ul class="queue-list">' + ''.join(rows) + '</ul>' + (f'<div><a class="btn btn-secondary" href="{W("roster-more")}">Показати ще</a></div>' if more else '')

    # A12/T01: per-course programs; each lesson title opens its own editor
    W_COURSES = {
        'go': ('Go: конкурентність без болю', [('Основи конкурентності', [('Горутини і планувальник Go', 'lesson-builder.html'), ('Канали: буферизовані й небуферизовані', 'lesson-builder--lesson-channels.html'), ('select і таймаути', 'lesson-builder--lesson-select.html')]),
                                                ('Контекст і скасування', [('Пакет context на практиці', 'lesson-builder--lesson-context.html'), ('Graceful shutdown HTTP-сервера', 'lesson-builder--lesson-shutdown.html')])]),
        'backend': ('Go: фундамент надійного бекенду', [('HTTP і маршрутизація', [('net/http без фреймворків', 'lesson-builder--lesson-nethttp.html')]), ('Дані', [('database/sql і пули з’єднань', 'lesson-builder--lesson-sql.html')])]),
        'react': ('React: доступні інтерфейси', []),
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
            inner = ''.join(f'<h3 class="h-mod">{m}</h3><div class="lesson-links">' + ''.join(f'<a class="btn btn-secondary" href="{h}">{t}</a>' for t, h in ls) + '</div>' for m, ls in mods)
        return f'<section class="card ed-card" aria-labelledby="w-prog"><h2 id="w-prog">Модулі та уроки</h2><p class="muted small">{title}</p>{inner}</section>'
    C1 = '<li><p class="small muted">Горутини і планувальник Go · 3:05 · 2 груд. 2026, 18:40</p><p><b>Андрій Мельник:</b> Чому runtime.Gosched() майже ніколи не потрібен у сучасному Go?</p></li>'
    C2 = '<li><p class="small muted">Пакет context на практиці · 1 груд. 2026, 09:15</p><p><b>Олена Ковальчук:</b> А якщо контекст скасовано всередині транзакції?</p></li>'
    C3 = '<li><p class="small muted">select і таймаути · 4:10 · 29 лист. 2026, 20:12</p><p><b>Галина Ткач:</b> Чи можна в select чекати одразу на ctx.Done() і таймер?</p></li>'
    C4 = '<li><p class="small muted">Канали: буферизовані й небуферизовані · 26 лист. 2026, 11:48</p><p><b>Тарас Бондар:</b> Дякую, нарешті зрозумів, коли канал блокує відправника.</p></li>'
    C_RM = '<li class="feed-removed"><p class="small muted">Пакет context на практиці · 0:58 · 24 лист. 2026, 07:30</p><p class="muted"><b>Former participant:</b> <i>Comment removed</i></p></li>'
    comments_default = f'<ul class="feed">{C1}{C2}</ul><div><a class="btn btn-secondary" href="{W("comments-more")}">Показати ще</a></div>'

    def workspace(extra='', roster_note='', comments=None, queue=None, roster=None, course='go', prog=None):
        lessons = prog if prog is not None else program(course)
        comments = comments if comments is not None else comments_default
        queue = queue if queue is not None else qlist(mod_row('comment'), mod_row('review'))
        roster = roster if roster is not None else rlist_w(roster_row('Олена Ковальчук'), roster_row('Андрій Мельник'))
        return f'''<div class="page-head"><h1>Робоче місце інструктора</h1></div>{extra}
<div class="workspace-grid">
{lessons}
<section class="card ed-card" aria-labelledby="w-queue"><h2 id="w-queue">Черга модерації</h2>{queue}</section>
<section class="card ed-card" aria-labelledby="w-com"><h2 id="w-com">Коментарі курсу</h2>{comments}</section>
<section class="card ed-card" aria-labelledby="w-roster"><h2 id="w-roster">Учасники</h2>{roster}{roster_note}</section>
</div>'''

    def teach_report_dlg(error=''):
        f = field('Причина скарги', 'tr', textarea=True, maxlength='500', error=error)
        return dialog('Поскаржитися', f'<form class="dialog-form" action="{W("report-sent")}">{f}<div class="dialog-actions"><button class="btn btn-secondary" type="button">Скасувати</button><button class="btn btn-primary" type="submit">Надіслати скаргу</button></div></form>')
    sent = '<p class="small" role="status">' + ICON['check'] + 'Скаргу надіслано</p>'
    roster_full = lambda **kw: rlist_w(roster_row('Олена Ковальчук'), roster_row('Андрій Мельник'), **kw)
    screen('teach/workspace', 'Робоче місце курсу', [
        ('', 'Робоче місце · Go: конкурентність без болю', workspace()),
        ('course-backend', 'Інший курс: Go: фундамент надійного бекенду', workspace(course='backend', queue='<p class="muted">Відкритих скарг немає.</p>', comments=f'<ul class="feed">{C4.replace("Канали: буферизовані й небуферизовані", "net/http без фреймворків").replace("коли канал блокує відправника", "навіщо ServeMux у Go 1.22")}</ul>',
                                                                                              roster=rlist_w(roster_row('Андрій Мельник', live=False), roster_row('Галина Ткач', live=False), more=False))),
        ('course-react', 'Інший курс: React (уроків ще немає)', workspace(course='react', queue='<p class="muted">Відкритих скарг немає.</p>', comments='<p class="muted">Коментарів у курсі ще немає.</p>',
                                                                            roster=rlist_w(roster_row('Олена Ковальчук', live=False), more=False))),
        ('program-loading', 'Програма завантажується', workspace(prog=program(state='loading'))),
        ('program-error', 'Програма: помилка', workspace(prog=program(state='error'))),
        ('comments-more', 'Коментарі: наступна порція', workspace(comments=f'<ul class="feed">{C1}{C2}{C3}{C4}</ul>' + proto_note('завантажено ще 2 коментарі; більше немає.'))),
        ('comment-removed', 'Прибраний коментар у стрічці (застарілі англ. підписи)', workspace(comments=f'<ul class="feed">{C1}{C_RM}{C2}</ul>' + proto_note('так продукт показує прибраний коментар колишнього учасника: підписи «Former participant» і «Comment removed» — застарілі англійські тексти коду (SCREENS G2); у робочому стані екрана — український текст.'))),
        ('queue-more', 'Черга: наступна порція', workspace(queue=qlist(mod_row('comment'), mod_row('review'), mod_row('comment2'), mod_row('removed'), more=False) + proto_note('завантажено ще 2 записи; у прибраного коментаря кнопка «Прибрати коментар» вимкнена.'))),
        ('queue-dismissed', 'Черга: скарги відхилено', workspace(queue=qlist(mod_row('review')) + proto_note('скарги на коментар Андрія Мельника відхилено (причина moderation_reviewed) — запис зник із черги.'))),
        ('queue-removed', 'Черга: коментар прибрано', workspace(queue=qlist(mod_row('comment', 'removed'), mod_row('review')) + proto_note('коментар прибрано незворотно; скарги ще відкриті, тож запис лишився, а «Прибрати коментар» вимкнено.'))),
        ('queue-author-blocked', 'Черга: автора заблоковано', workspace(queue=qlist(mod_row('comment', 'author-blocked'), mod_row('review')))),
        ('queue-author-unblocked', 'Черга: автора розблоковано', workspace(queue=qlist(mod_row('comment'), mod_row('review')) + proto_note('стан повернувся до початкового: автор коментаря знову активний.'))),
        ('queue-review-unblocked', 'Черга: автора відгуку розблоковано', workspace(queue=qlist(mod_row('comment'), mod_row('review', 'author-unblocked')))),
        ('queue-review-blocked', 'Черга: автора відгуку знову заблоковано', workspace(queue=qlist(mod_row('comment'), mod_row('review')))),
        ('queue-review-dismissed', 'Черга: скаргу на відгук відхилено', workspace(queue=qlist(mod_row('comment')) + proto_note('скаргу на відгук відхилено — запис зник із черги.'))),
        ('admin', 'Адміністратор у робочому місці (є «Зняти»)', workspace(queue=qlist(mod_row('comment'), mod_row('review', admin=True))), {'viewer': 'admin'}),
        ('admin-review-removed', 'Адміністратор: відгук знято', workspace(queue=qlist(mod_row('comment')) + proto_note('відгук знято з курсу — запис зник із черги.')), {'viewer': 'admin'}),
        ('admin-review-dismissed', 'Адміністратор: скаргу на відгук відхилено', workspace(queue=qlist(mod_row('comment')) + proto_note('скаргу на відгук відхилено — запис зник із черги.')), {'viewer': 'admin'}),
        ('roster', 'Учасники: вихідний стан', workspace()),
        ('roster-blocked', 'Учасники: Олену заблоковано', workspace(roster=rlist_w(roster_row('Олена Ковальчук', 'blocked'), roster_row('Андрій Мельник')))),
        ('roster-unblocked', 'Учасники: Андрія розблоковано', workspace(roster=rlist_w(roster_row('Олена Ковальчук'), roster_row('Андрій Мельник', 'active')))),
        ('roster-more', 'Учасники: наступна порція', workspace(roster=rlist_w(roster_row('Олена Ковальчук'), roster_row('Андрій Мельник'), roster_row('Галина Ткач', live=False), roster_row('Тарас Бондар', live=False), more=False) + proto_note('завантажено ще 2 учасники; більше немає.'))),
        ('roster-loading', 'Учасники: завантаження', workspace(roster='<output class="muted" role="status"><span class="spinner" aria-hidden="true"></span> Завантаження</output>')),
        ('roster-error', 'Учасники: помилка', workspace(roster=alert('Не вдалося виконати дію. Спробуйте ще раз.') + f'<div><a class="btn btn-secondary" href="workspace.html">Спробувати ще раз</a></div>')),
        ('report', 'Поскаржитися на учня', workspace(), {'after_main': teach_report_dlg()}),
        ('report-invalid', 'Скарга: порожня причина', workspace(), {'after_main': teach_report_dlg('Вкажіть причину скарги.')}),
        ('report-sent', 'Скаргу надіслано', workspace(roster=roster_full(), roster_note=sent)),
        ('block-error', 'Помилка блокування', workspace(extra=alert('Автор не є учасником курсу — блокувати нема кого.'))),
        ('empty', 'Порожні списки', workspace(comments='<p class="muted">Коментарів у курсі ще немає.</p>', queue='<p class="muted">Відкритих скарг немає.</p>', roster='<p class="muted">Поки немає учасників</p>')),
        ('failure', 'Не вдалося завантажити', status_page('', 'Не вдалося завантажити робоче місце', 'Сервіс тимчасово недоступний. Спробуйте ще раз.', '<a class="btn btn-primary" href="workspace.html">Спробувати ще раз</a>', alert=True)),
        ('index', '/teach без курсу (порожньо, так у продукті)', '<p class="sr-only">Порожня робоча область: у продукті немає індексної сторінки /teach (SCREENS §D).</p>', {'current': 'teach'}),
    ], surface='admin', viewer='instructor', current='', area='teach', title='Робоче місце інструктора')
    builder_screen('teach/lesson-builder', 'teach', 'instructor', 'teach')
