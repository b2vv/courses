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
    # ============================================================ admin course list
    rows_data = [
        ('Go: конкурентність без болю', 8, 'published', 128, '1 890 грн', '03.12.2026, 10:42'),
        ('Postgres: індекси й плани запитів', 6, 'published', 54, '990 грн', '02.12.2026, 18:05'),
        ('Kubernetes для бекенд-розробників', 0, 'draft', 0, 'Безкоштовно', '01.12.2026, 09:13'),
        ('TypeScript для бекенд-розробників', 9, 'published', 37, '1 490 грн', '28.11.2026, 16:20'),
        ('Системний дизайн на практиці', 0, 'archived', 12, 'Безкоштовно', '20.11.2026, 11:00'),
    ]
    st = {'published': ('Опубліковано', 'success'), 'draft': ('Чернетка', 'warning'), 'archived': ('В архіві', 'neutral')}

    def course_rows(data):
        out = []
        for t, l, s, n, p, d in data:
            acts = iconbtn('edit', f'Редагувати курс «{t}»', href='course-editor.html')
            if s == 'published':
                acts += iconbtn('eye', f'Переглянути курс «{t}»', href='../client/course.html')
            if s == 'draft':
                acts += iconbtn('trash', f'Видалити чернетку «{t}»', 'danger', href='courses--delete.html')
            out.append(f'<tr><th scope="row"><a class="cell-title" href="course-editor.html">{t}</a><span class="muted small">уроків: {l}</span></th>'
                       f'<td>{pill(*st[s])}</td><td class="num">{n}</td><td class="num">{p}</td><td class="muted small num">{d}</td><td><span class="row-actions">{acts}</span></td></tr>')
        return ''.join(out)

    def course_table(data):
        return f'''<div class="table-wrap" role="region" aria-label="Курси" tabindex="0">
<table class="data-table"><caption class="sr-only">Курси</caption>
<thead><tr><th scope="col"><button class="sort" type="button" aria-label="Сортувати за назвою">Назва</button></th><th scope="col">Статус</th><th scope="col"><button class="sort" type="button">Студенти</button></th><th scope="col"><button class="sort" type="button">Ціна</button></th><th scope="col" aria-sort="descending"><button class="sort" type="button">Оновлено ↓</button></th><th scope="col"><span class="sr-only">Дії</span></th></tr></thead>
<tbody>{course_rows(data)}</tbody></table></div>
<nav class="pager" aria-label="Сторінки курсів"><span class="muted num">Сторінка 1 з 1</span><span class="pager-links"><button class="btn btn-secondary" type="button" disabled>Назад</button><button class="btn btn-secondary" type="button" disabled>Далі</button></span></nav>'''

    filters = lambda q='': f'''<div class="filter-bar"><search><form class="search-row" action="courses.html">{field('Пошук курсів', 'q', 'search', placeholder='Назва курсу', required=False, value=q)}<button class="btn btn-secondary" type="submit">Знайти</button></form></search>
{segmented('Фільтр за статусом курсу', ['Усі', 'Чернетка', 'Опубліковано', 'В архіві'], 'Усі', 'status')}<span class="muted small">Курсів: 5</span></div>'''
    head = page_head('Керування вмістом', 'Курси', 'Керуйте курсами, доступами й публікаціями в одному місці.', '<a class="btn btn-primary" href="courses--create.html">Створити курс</a>')
    summary = strip([('Курси', 5), ('Опубліковано', 3), ('Чернеток', 1)], 'Підсумок курсів')
    full = head + summary + filters() + course_table(rows_data)
    create = dialog('Створити курс', f'''<form class="dialog-form" action="course-editor.html">
  {field('Назва', 'title', maxlength='200')}
  {field('Slug', 'slug', hint='Використовуйте малі латинські літери, цифри й одинарні дефіси.', maxlength='120')}
  {field('Короткий опис', 'summary', textarea=True, maxlength='500')}
  {field('Опис', 'description', textarea=True, maxlength='20000')}
  <div class="field"><label for="owner">Власник</label><select class="select" id="owner"><option>Ірина Адмін</option><option>Віктор Коваленко</option></select></div>
  <div class="dialog-actions"><button class="btn btn-secondary" type="button">Закрити</button><button class="btn btn-primary" type="submit">Створити</button></div>
</form>''')
    create_err = dialog('Створити курс', f'''<form class="dialog-form" action="course-editor.html">
  <div class="callout callout-error" role="alert">{ICON['alert']}<div><p><b>Виправте помилки у формі</b></p><ul class="err-list"><li><a href="#slug">Slug</a></li><li><a href="#summary">Короткий опис</a></li></ul></div></div>
  {field('Назва', 'title', value='Go: тестування сервісів', maxlength='200')}
  {field('Slug', 'slug', value='Go Testing', error='Використовуйте малі латинські літери, цифри й одинарні дефіси.', maxlength='120')}
  {field('Короткий опис', 'summary', textarea=True, error='Введіть значення.', maxlength='500')}
  {field('Опис', 'description', textarea=True, maxlength='20000')}
  <div class="dialog-actions"><button class="btn btn-secondary" type="button">Закрити</button><button class="btn btn-primary" type="submit">Створити</button></div>
</form>''')
    delete = dialog('Видалити чернетку', '<p class="muted">Курс «Kubernetes для бекенд-розробників» буде видалено назавжди. Цю дію не можна скасувати.</p><div class="dialog-actions"><button class="btn btn-secondary" type="button">Скасувати</button><button class="btn btn-danger" type="button">Підтвердити видалення курсу</button></div>')
    screen('admin/courses', 'Курси (адмінка)', [
        ('', 'Список (адміністратор)', full),
        ('instructor', 'Список (викладач, свої курси)', head + strip([('Курси', 2), ('Опубліковано', 1), ('Чернеток', 1)], 'Підсумок курсів') + filters() + course_table([rows_data[0], rows_data[2]]), {'viewer': 'instructor'}),
        ('create', 'Створити курс', full, {'after_main': create}),
        ('create-errors', 'Створити: помилки', full, {'after_main': create_err}),
        ('delete', 'Видалити чернетку', full, {'after_main': delete}),
        ('deleted', 'Курс видалено', head + summary + filters() + '<p class="callout callout-success" role="status" tabindex="-1">' + ICON['check'] + 'Курс видалено.</p>' + course_table([r for r in rows_data if r[2] != 'draft'])),
        ('loading', 'Завантаження', head + skeleton('Завантажуємо курси', 5)),
        ('error', 'Помилка', head + error_state('Не вдалося завантажити курси', 'Оновіть сторінку, щоб спробувати ще раз.', '<button class="btn btn-secondary" type="button">Спробувати ще раз</button>')),
        ('empty', 'Курсів ще немає', head + strip([('Курси', 0), ('Опубліковано', 0), ('Чернеток', 0)], 'Підсумок курсів') + empty_state('Курсів ще немає', 'Створені курси з’являться в цьому списку.')),
        ('empty-filtered', 'Нічого не знайдено', head + summary + filters('rust') + empty_state('Курсів не знайдено', 'Змініть пошук або статус чи очистьте фільтри.', '<a class="btn btn-secondary" href="courses.html">Очистити фільтри</a>', icon='search')),
        ('not-found', '404 в адмінці', status_page('', 'Сторінку не знайдено', 'Можливо, посилання застаріло або сторінку перенесли.', '<a class="btn btn-primary" href="courses.html">Повернутися до адміністрування</a>', label='404')),
    ], surface='admin', viewer='admin', current='courses', area='admin', title='Адміністрування курсів')

    # ============================================================ course editor
    def ed_head(status='draft', instructor=False):
        lbl, kind = st[status]
        prev = '<a class="btn btn-secondary" href="../client/course.html">Перегляд</a>' if status == 'published' else ''
        return f'''<a class="crumb" href="courses.html"><span aria-hidden="true">←</span> Усі курси</a>
{page_head('Робоча область курсу', 'Go: конкурентність без болю', 'Відредагуйте деталі та підготуйте курс до публікації.', pill(lbl, kind) + prev)}'''

    def tabs(active):
        names = [('Огляд', 'course-editor.html'), ('Уроки', 'course-editor--lessons.html'), ('Доступ', 'course-editor--access.html')]
        return '<nav class="tabs" aria-label="Розділи курсу">' + ''.join(
            f'<a href="{h}"{" aria-current=\"page\"" if n == active else ""}>{n}</a>' for n, h in names) + '</nav>'

    savebar = lambda dirty=False, msg='': f'''<div class="savebar" role="region" aria-label="Збереження">{msg}<span class="muted small" aria-live="polite">{"Незбережені зміни" if dirty else ""}</span><button class="btn btn-primary" type="button">Зберегти зміни</button></div>'''

    def overview(status='draft', dirty=False, instructor=False, msg='', price_state='paid'):
        slug_hint = 'Slug залишається незмінним після першої публікації.' if status != 'draft' else 'Використовуйте малі латинські літери, цифри й одинарні дефіси.'
        transition = {'draft': 'Опублікувати', 'published': 'Архівувати', 'archived': 'Відновити'}[status]
        owner = ('<div class="field"><label for="owner">Власник</label><input class="input" id="owner" value="Віктор Коваленко" readonly></div>' if instructor else
                 '<div class="field"><label for="owner">Власник</label><select class="select" id="owner"><option selected>Віктор Коваленко</option><option>Ірина Адмін</option></select></div>')
        status_note = '<p class="muted small">Збережіть зміни, перш ніж змінювати статус.</p>' if dirty else ''
        price = ''
        if not instructor:
            cur = 'Поточна ціна: 1 890,00 грн.' if price_state == 'paid' else 'Курс безкоштовний.'
            free_note = '<p class="muted small">Студенти, які вже мають прогрес у цьому курсі, збережуть доступ без оплати.</p>' if price_state == 'free' else ''
            dirty_note = '<p class="callout callout-warning small">' + ICON['info'] + 'Спершу збережіть зміни курсу — ціна зберігається окремо.</p>' if dirty else ''
            price = f'''<section class="card ed-card" aria-labelledby="price-h"><div class="card-head"><h2 id="price-h">Ціна курсу</h2><span class="chip chip-outline">Зберігається одразу</span></div>
      <p>{cur}</p>{free_note}{dirty_note}
      {field('Ціна, грн', 'price', inputmode='decimal', value='1890' if price_state == 'paid' else '', hint='Ціле число або з копійками, наприклад 1890 чи 1890,50.')}
      <div class="actions"><button class="btn btn-primary" type="button"{" disabled" if dirty else ""}>Зберегти ціну</button>{'<button class="btn btn-secondary" type="button">Зробити безкоштовним</button>' if price_state == 'paid' else ''}</div></section>'''
        danger = '''<section class="card ed-card danger-card" aria-labelledby="del-h"><h2 id="del-h">Видалити чернетку</h2><p class="muted">Видалення курсу незворотне, і видалити можна лише чернетку.</p><div><button class="btn btn-danger" type="button">Видалити чернетку</button></div></section>''' if status == 'draft' else ''
        title_val = 'Go: конкурентність без болю — оновлено' if dirty else 'Go: конкурентність без болю'
        return f'''{ed_head(status, instructor)}{tabs('Огляд')}{msg}
<div class="editor-grid">
  <div class="editor-main">
    <section class="card ed-card" aria-labelledby="info-h"><h2 id="info-h">Відомості про курс</h2>
      {field('Назва', 'ctitle', value=title_val, maxlength='200')}
      <div class="field"><label for="cslug">Slug</label><input class="input" id="cslug" value="go-concurrency"{" disabled" if status != 'draft' else ""} aria-describedby="cslug-hint"><p class="field-hint" id="cslug-hint">{slug_hint}</p></div>
      {field('Короткий опис', 'csum', textarea=True, value='Горутини, канали й контекст на реальних задачах бекенду — від гонок даних до graceful shutdown.', maxlength='500')}
      {field('Опис', 'cdesc', textarea=True, value='Курс для розробників, які вже пишуть на Go і хочуть упевнено працювати з конкурентністю.', maxlength='20000')}
      {owner}
    </section>
    {price}
  </div>
  <div class="editor-side">
    <section class="card ed-card" aria-labelledby="status-h"><h2 id="status-h">Статус курсу</h2><p class="muted small">Опублікуйте, щоб відкрити курс студентам; архівуйте, щоб сховати.</p>
      {'<p class="callout callout-info small">' + ICON['info'] + 'Відсутні транскрипти з’являться автоматично, щойно система розпізнає мовлення з відео уроків.</p>' if status == 'draft' else ''}
      <div><button class="btn btn-primary" type="button"{" disabled" if dirty else ""}>{transition}</button></div>{status_note}</section>
    <section class="card ed-card" aria-labelledby="short-h"><h2 id="short-h">Коротко</h2><dl class="facts-list"><div><dt>Уроки</dt><dd class="num">8</dd></div><div><dt>Студенти</dt><dd class="num">128</dd></div><div><dt>Оновлено</dt><dd class="num">2026-12-03</dd></div></dl></section>
    {danger}
  </div>
</div>
{savebar(dirty)}'''

    # ---- lessons tab
    def video_card(state):
        hdr = '<div class="card-head"><h4>Відео уроку</h4><span class="chip chip-outline">Зберігається одразу</span></div>'
        name = '<p class="muted small">goroutines-scheduler.mp4</p>'
        states = {
            'none': (pill('Немає відео', 'neutral'), '', '<label class="btn btn-secondary file-btn">Завантажити відео<input type="file" accept="video/mp4,video/quicktime,video/x-matroska"></label><p class="muted small">MP4, MOV або MKV, до 2 ГіБ.</p>'),
            'uploading': (pill('Завантаження', 'neutral'), name + '<div class="meter"><span class="small" id="up-l">Завантаження відео</span><progress value="62" max="100" aria-labelledby="up-l">62%</progress><span class="small muted num">62% · 1,24 з 2,00 ГіБ</span></div>', ''),
            'interrupted': (pill('Завантаження', 'neutral'), name + '<p class="callout callout-warning small">' + ICON['info'] + 'Завантаження перервано. Оберіть той самий файл, щоб продовжити, або скасуйте й почніть знову.</p>', '<label class="btn btn-secondary file-btn">Обрати файл для продовження<input type="file"></label><button class="btn btn-danger" type="button">Скасувати завантаження</button>'),
            'processing': (pill('Обробка', 'neutral'), name + '<div class="meter"><span class="small" id="pr-l">Обробка відео</span><progress max="100" aria-labelledby="pr-l"></progress></div>', ''),
            'awaiting': (pill('Очікує аудіодоріжку', 'warning'), name + '<p class="muted small">Відео оброблено, але в ньому немає звуку. Додайте аудіодоріжку нижче, щоб урок можна було переглядати.</p>', '<label class="btn btn-secondary file-btn">Замінити відео<input type="file"></label>'),
            'ready': (pill('Готово', 'success'), name, '<label class="btn btn-secondary file-btn">Замінити відео<input type="file"></label>'),
            'failed': (pill('Помилка', 'danger'), name + '<p class="callout callout-error small" role="alert">' + ICON['alert'] + 'Формат вихідного файла не підтримується.</p>', '<label class="btn btn-secondary file-btn">Завантажити відео<input type="file"></label><button class="btn btn-secondary" type="button">Повторити обробку відео</button>'),
        }
        p, body, acts = states[state]
        return f'<section class="sub-card" aria-label="Відео уроку">{hdr}<div class="row-between">{p}</div>{body}<div class="actions">{acts}</div></section>'

    audio = f'''<section class="sub-card" aria-label="Аудіодоріжки"><h4>Аудіодоріжки</h4>
      <ul class="track-list">
        <li><span><b>Українська</b> {pill('Готово', 'success')} {pill('За замовчуванням', 'outline')}</span><label class="checkbox"><input type="checkbox" role="switch"><span>Кілька мов</span></label><span class="row-actions"><button class="btn btn-quiet" type="button">Змінити</button></span><p class="muted small full">Остання готова доріжка: щоб її видалити, спершу додайте іншу.</p></li>
        <li><span><b>Англійська</b> {pill('Обробка', 'neutral')}</span><div class="meter full"><span class="small" id="tr-l">Обробка доріжки Англійська</span><progress max="100" aria-labelledby="tr-l"></progress></div></li>
      </ul>
      <fieldset class="add-track"><legend>Нова аудіодоріжка</legend>
        <div class="field"><label for="tl">Мова доріжки</label><select class="select" id="tl"><option>Польська</option><option>Німецька</option><option>Французька</option><option>Іспанська</option><option>Не визначено</option></select></div>
        {field('Назва доріжки', 'tn', maxlength='64', hint='Назва — від 1 до 64 символів, без лапок і керівних символів.')}
        <label class="checkbox"><input type="checkbox" role="switch"><span>Кілька мов</span></label>
        <div><button class="btn btn-secondary" type="button" disabled>Завантажити аудіо</button><p class="muted small">Оберіть мову й введіть назву, щоб вибрати файл.</p></div>
      </fieldset></section>'''
    lines = ''.join(f'''<li class="t-row"><span class="t-n num">{i}</span>
          <div class="field"><label for="ts{i}">Початок репліки {i}, мс</label><input class="input num" id="ts{i}" value="{s}" inputmode="numeric" aria-describedby="ts{i}-h"><p class="field-hint" id="ts{i}-h">{sr}</p></div>
          <div class="field"><label for="te{i}">Кінець репліки {i}, мс</label><input class="input num" id="te{i}" value="{e}" inputmode="numeric" aria-describedby="te{i}-h"><p class="field-hint" id="te{i}-h">{er}</p></div>
          <div class="field t-text"><label for="tt{i}">Текст репліки {i}</label><textarea class="textarea" id="tt{i}">{txt}</textarea></div>
          <fieldset class="t-docs"><legend>Матеріали репліки {i}</legend><label class="checkbox"><input type="checkbox"><span>Специфікація Go Memory Model</span></label></fieldset>
          {iconbtn('trash', f'Видалити репліку {i}', 'danger')}</li>''' for i, s, e, sr, er, txt in [
        (1, 0, 4200, '0:00.0', '0:04.2', 'Сьогодні подивимося, як Go запускає горутини.'),
        (2, 4200, 9800, '0:04.2', '0:09.8', 'Горутина не є потоком операційної системи.')])
    languages = f'''<section class="sub-card" aria-label="Мови уроку"><div class="card-head"><h4>Мови уроку</h4><span class="chip chip-outline">Зберігається одразу</span></div>
      <nav class="tabs tabs-sm" aria-label="Мови транскрипту"><a href="#" aria-current="page">Українська · За замовчуванням</a><a href="course-editor--lessons.html">Англійська</a></nav>
      <div class="asr"><h5>Розпізнавання мовлення</h5><p class="small" role="status">{pill('Чернетка готова', 'success')}</p><div class="actions"><button class="btn btn-secondary" type="button">Завантажити чернетку в редактор</button><button class="btn btn-quiet" type="button">Перегенерувати транскрипт</button></div></div>
      <div class="transcript-editor"><h5>Транскрипт уроку</h5><ol class="t-rows">{lines}</ol>
        <div class="actions"><button class="btn btn-secondary" type="button">{ic('plus')}Додати репліку</button><button class="btn btn-primary" type="button">Зберегти транскрипт</button></div></div>
    </section>'''

    def lesson_row(n, title, video='ready', open_=False, preview=False, transcript=True, saved=True, langs=True):
        summary = (f'<span class="chip chip-neutral">Відео: {dict(ready="Готово", none="Немає відео", processing="Обробка", failed="Помилка", awaiting="Очікує аудіодоріжку", uploading="Завантаження", interrupted="Завантаження")[video]}</span>'
                   f'<span class="chip chip-neutral">Транскрипт: {"Є" if transcript else "Немає"}</span>')
        link = '<a href="lesson-builder.html">Редагувати вміст уроку</a>' if saved else ''
        body = ''
        if open_:
            up = iconbtn("up", f"Перемістити урок {n} у модулі 1 вище") if n > 1 else ''
            body = f'<div class="lesson-body">{video_card(video)}{audio if video == "ready" else ""}{languages if video == "ready" and langs else ""}<div class="row-actions">{up}{iconbtn("down", f"Перемістити урок {n} у модулі 1 нижче")}{iconbtn("trash", f"Видалити урок {n} у модулі 1", "danger")}</div></div>'
        return f'''<fieldset class="lesson-row"><legend><h3>Урок {n}</h3></legend>
      {field(f'Назва уроку {n} у модулі 1', f'l{n}', value=title, maxlength='200')}
      <label class="checkbox"><input type="checkbox"{" checked" if preview else ""}><span>Відкритий до покупки — урок {n}, модуль 1</span></label>
      <div class="lesson-summary">{summary}{link}<button class="btn btn-quiet" type="button" aria-expanded="{"true" if open_ else "false"}">{"Згорнути" if open_ else "Розгорнути"}</button></div>
      {body}</fieldset>'''

    library = '''<section class="card ed-card" aria-labelledby="lib-h"><div class="card-head"><h2 id="lib-h">Матеріали курсу</h2><span class="chip chip-outline">Зберігається одразу</span></div>
      <ul class="link-list"><li><a href="#">Специфікація Go Memory Model</a>''' + iconbtn('trash', 'Видалити матеріал «Специфікація Go Memory Model»', 'danger') + '''</li><li><a href="#">Блог Go: Go Concurrency Patterns</a>''' + iconbtn('trash', 'Видалити матеріал «Блог Go: Go Concurrency Patterns»', 'danger') + '''</li></ul>
      <div><button class="btn btn-secondary" type="button" aria-expanded="false">Додати матеріал</button></div></section>'''

    def lessons_tab(instructor=False, lesson1='ready', lesson2='none'):
        lib = '' if instructor else library
        return f'''{ed_head('published')}{tabs('Уроки')}
<div class="editor-stack">{lib}
<section class="card ed-card" aria-labelledby="prog-h"><div class="card-head"><h2 id="prog-h">Модулі та уроки</h2><span class="muted small">3 модулі</span></div>
  <fieldset class="module"><legend class="sr-only">Модуль 1</legend>
    <div class="module-bar">{field('Назва модуля 1', 'm1', value='Основи конкурентності', maxlength='200')}<span class="row-actions">{iconbtn('down', 'Перемістити модуль 1 нижче')}{iconbtn('trash', 'Видалити модуль 1', 'danger')}</span></div>
    {lesson_row(1, 'Горутини і планувальник Go', lesson1, open_=True, preview=True, langs=not instructor)}
    {lesson_row(2, 'Канали: буферизовані й небуферизовані', lesson2, transcript=False)}
    {lesson_row(3, 'select і таймаути', 'processing', transcript=False)}
    <div><button class="btn btn-secondary" type="button">{ic('plus')}Додати урок до модуля 1</button></div>
  </fieldset>
  <div><button class="btn btn-secondary" type="button">{ic('plus')}Додати модуль</button></div>
</section></div>
{savebar()}'''

    video_gallery = f'''{ed_head('published')}{tabs('Уроки')}
<div class="editor-stack"><p class="muted small">Стани картки відео в рядку уроку (кожна — в окремому уроці):</p>
{''.join(f'<div class="card ed-card">{video_card(s)}</div>' for s in ['none', 'uploading', 'interrupted', 'processing', 'awaiting', 'ready', 'failed'])}
<div class="card ed-card"><section class="sub-card"><div class="card-head"><h4>Відео уроку</h4></div><p class="muted small">Збережіть курс, перш ніж додавати відео до цього уроку.</p></section></div></div>'''

    grant = lambda msg='': f'''{ed_head('published')}{tabs('Доступ')}
<div class="editor-stack narrow-left"><section class="card ed-card" aria-labelledby="grant-h"><div class="card-head"><h2 id="grant-h">Видати доступ до курсу</h2><span class="chip chip-outline">Зберігається одразу</span></div>
  <p class="muted small">Без оплати: доступ відкривається одразу, а видача записується в журнал разом із вашим обліковим записом і причиною.</p>
  <form class="form-stack" action="course-editor--access.html">
    <div class="field"><label for="gu">Користувач</label><input class="input" id="gu" role="combobox" aria-expanded="false" aria-describedby="gu-h" value="{"Андрій Мельник — andrii@example.com" if msg else ""}"><p class="field-hint" id="gu-h">Почніть вводити ім’я або email.</p></div>
    {field('Причина', 'gr', textarea=True, maxlength='500', hint='Обов’язково, до 500 символів — вона лишиться в журналі.', value='Стипендія для учасника бета-тесту' if msg else '')}
    {msg}
    <div><button class="btn btn-primary" type="submit">Видати доступ</button></div>
  </form></section></div>'''
    conflict = '<p class="callout callout-warning" role="alert">' + ICON['info'] + 'Курс змінився після завантаження. Це могло бути ваше власне збереження. Показано збережену версію — порівняйте її перед повторним збереженням.</p>'
    del_dlg = dialog('Видалити чернетку', '<p class="muted">Курс «Go: конкурентність без болю» буде видалено назавжди. Цю дію не можна скасувати.</p><div class="dialog-actions"><button class="btn btn-secondary" type="button">Скасувати</button><button class="btn btn-danger" type="button">Підтвердити видалення курсу</button></div>')
    screen('admin/course-editor', 'Редактор курсу', [
        ('', 'Огляд · чернетка', overview('draft')),
        ('published', 'Огляд · опубліковано', overview('published', price_state='free')),
        ('dirty', 'Незбережені зміни', overview('draft', dirty=True)),
        ('saved', 'Зміни збережено', overview('published', msg='<p class="callout callout-success" role="status">' + ICON['check'] + 'Зміни збережено.</p>')),
        ('conflict', 'Конфлікт збереження', overview('published', msg=conflict)),
        ('delete', 'Видалити чернетку', overview('draft'), {'after_main': del_dlg}),
        ('instructor', 'Огляд · викладач (скорочено)', overview('draft', instructor=True), {'viewer': 'instructor'}),
        ('lessons', 'Уроки', lessons_tab()),
        ('lessons-instructor', 'Уроки · викладач', lessons_tab(instructor=True), {'viewer': 'instructor'}),
        ('video-states', 'Стани відео', video_gallery),
        ('access', 'Доступ', grant()),
        ('access-done', 'Доступ видано', grant('<p class="callout callout-success" role="status">' + ICON['check'] + 'Доступ видано: Андрій Мельник.</p>')),
        ('access-error', 'Доступ уже є', grant('<p class="callout callout-error" role="alert">' + ICON['alert'] + 'У цього користувача вже є доступ до курсу.</p>')),
        ('access-instructor', 'Доступ · викладач (порожньо, так у продукті)', ed_head('published') + tabs('Доступ') + '<div class="editor-stack"></div>', {'viewer': 'instructor'}),
        ('loading', 'Завантаження', skeleton('Завантажуємо редактор курсу', 7, h1='Редактор курсу')),
    ], surface='admin', viewer='admin', current='courses', area='admin', title='Редактор курсу')

    # ============================================================ lesson document builder
    def builder(path_kind='admin', mode='edit', empty=False, msg='', viewer='admin'):
        sections = f'''<li class="b-section"><div class="b-bar"><span class="grip" aria-hidden="true">{ic('grip')}</span>{ic('video')}<b>Відео</b><span class="muted small num">01</span><span class="row-actions">{iconbtn('down', 'Пересунути вниз')}{iconbtn('trash', 'Видалити секцію', 'danger')}</span></div><p class="b-video">Тут грає відео уроку (додається окремо).</p></li>
<li class="b-section"><div class="b-bar"><span class="grip" aria-hidden="true">{ic('grip')}</span>{ic('text')}<b>Текст</b><span class="muted small num">02</span><span class="row-actions">{iconbtn('up', 'Пересунути вгору')}{iconbtn('down', 'Пересунути вниз')}{iconbtn('trash', 'Видалити секцію', 'danger')}</span></div>
  <div class="rte"><div class="rte-tools" role="toolbar" aria-label="Форматування тексту"><button type="button" aria-label="Жирний"><b>B</b></button><button type="button" aria-label="Курсив"><i>I</i></button><button type="button" aria-label="Заголовок">H2</button><button type="button" aria-label="Підзаголовок">H3</button><button type="button" aria-label="Маркований список">•</button><button type="button" aria-label="Нумерований список">1.</button><button type="button" aria-label="Посилання">🔗</button></div>
  <div class="rte-area" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Текст секції 02"><p>Горутина — це легкий потік виконання, яким керує рантайм Go.</p><h3>Модель G-M-P</h3><ul><li>G — горутина</li><li>M — потік ОС</li><li>P — логічний процесор</li></ul></div></div></li>
<li class="b-section"><div class="b-bar"><span class="grip" aria-hidden="true">{ic('grip')}</span>{ic('image')}<b>Зображення</b><span class="muted small num">03</span><span class="row-actions">{iconbtn('up', 'Пересунути вгору')}{iconbtn('down', 'Пересунути вниз')}{iconbtn('trash', 'Видалити секцію', 'danger')}</span></div>
  <label class="dropzone">{ic('image')}<span>Перетягніть зображення сюди або оберіть файл</span><span class="muted small">JPEG, PNG або WebP, до 5 МБ</span><input type="file" accept="image/jpeg,image/png,image/webp"></label>
  {field('Опис зображення', 'alt3', value='Схема G-M-P', required=False)}</li>
<li class="b-section"><div class="b-bar"><span class="grip" aria-hidden="true">{ic('grip')}</span>{ic('row')}<b>Ряд</b><span class="muted small num">04</span><span class="row-actions">{iconbtn('up', 'Пересунути вгору')}{iconbtn('down', 'Пересунути вниз')}{iconbtn('trash', 'Видалити секцію', 'danger')}</span></div>
  <div class="b-cols"><div class="b-col"><div class="row-between"><span class="small muted">Колонка 1 · Текст</span>{iconbtn('trash', 'Видалити колонку')}</div><div class="rte-area" contenteditable="true" role="textbox" aria-label="Текст колонки 1"><p>Буферизований канал</p></div></div><div class="b-col"><div class="row-between"><span class="small muted">Колонка 2 · Текст</span>{iconbtn('trash', 'Видалити колонку')}</div><div class="rte-area" contenteditable="true" role="textbox" aria-label="Текст колонки 2"><p>Небуферизований канал</p></div></div></div>
  <fieldset class="add-col"><legend>Додати колонку</legend><button class="btn btn-secondary" type="button">Текст</button><button class="btn btn-secondary" type="button">Зображення</button></fieldset></li>
<li class="b-section"><div class="b-bar"><span class="grip" aria-hidden="true">{ic('grip')}</span>{ic('task')}<b>Завдання</b><span class="muted small num">05</span><span class="row-actions">{iconbtn('up', 'Пересунути вгору')}{iconbtn('trash', 'Видалити секцію', 'danger')}</span></div>
  <div class="rte-area" contenteditable="true" role="textbox" aria-label="Текст секції 05"><p>Запустіть програму з GODEBUG=schedtrace=1000.</p></div></li>'''
        palette = ''.join(f'<button class="palette-tile" type="button">{ic(i)}<b>{n}</b><span class="muted small">{d}</span></button>' for i, n, d in [
            ('text', 'Текст', 'Пояснення та списки'), ('image', 'Зображення', 'Ілюстрація з описом'), ('row', 'Ряд', 'Контент у колонках'), ('task', 'Завдання', 'Практика для учнів')] + ([('video', 'Відео', 'Відео уроку')] if empty else []))
        if mode == 'preview':
            content = '<div class="preview-pane">' + load_src('lesson')[load_src('lesson').index('<div class="prose">'):load_src('lesson').index('</div>\n      </section>', load_src('lesson').index('<div class="prose">'))] + '</div></div>'
        elif empty:
            content = empty_state('У цьому уроці ще немає секцій', 'Оберіть тип у палітрі «Додати секцію» нижче, щоб почати наповнювати урок.', icon='book') + f'<fieldset class="palette"><legend>Додати секцію</legend>{palette}</fieldset>'
        else:
            content = f'<ol class="b-sections">{sections}</ol><fieldset class="palette"><legend>Додати секцію</legend>{palette}</fieldset>'
        status = 'Є незбережені зміни · 5' if msg == 'dirty' else ('Збережено · 0' if empty else 'Збережено · 5')
        note = '' if msg in ('', 'dirty') else msg
        return f'''{page_head('Документ уроку', 'Редактор уроку', 'Створіть урок, який хочеться читати.', '<button class="btn btn-secondary" type="button">Зберегти чернетку</button><button class="btn btn-primary" type="button">Опублікувати ›</button>')}
<div class="b-meta">{segmented('Режим перегляду', ['Редактор', 'Перегляд'], 'Перегляд' if mode == 'preview' else 'Редактор', 'mode')}<span class="save-dot{" dirty" if msg == "dirty" else ""}">{status}</span></div>
{note}
<div class="b-title"><p class="eyebrow">Назва</p><h2>Горутини і планувальник Go</h2><p class="muted small">Go: конкурентність без болю · Основи конкурентності</p></div>
{content}'''

    link_dlg = dialog('Додати посилання', f'<form class="dialog-form">{field("Адреса посилання", "href", "url", placeholder="https://", error="Адреса має починатися з http:// або https://", value="go.dev/ref/mem")}<div class="dialog-actions"><button class="btn btn-secondary" type="button">Скасувати</button><button class="btn btn-primary" type="submit">Додати посилання</button></div></form>')
    toast = '<div class="toast" role="status">' + ICON['check'] + '<p>Чернетку збережено</p><button class="icon-btn icon-btn-plain" type="button" aria-label="Закрити">' + ICON['x'] + '</button></div>'

    def builder_screen(base, surface_area, viewer, current):
        screen(base, 'Редактор уроку', [
            ('', 'Редактор', builder()),
            ('dirty', 'Незбережені зміни', builder(msg='dirty')),
            ('saved', 'Чернетку збережено', builder(), {'after_main': toast}),
            ('preview', 'Перегляд', builder(mode='preview')),
            ('empty', 'Порожній урок', builder(empty=True)),
            ('link', 'Додати посилання', builder(), {'after_main': link_dlg}),
            ('conflict', 'Конфлікт', builder(msg='<p class="callout callout-error" role="alert">' + ICON['alert'] + 'Документ змінили в іншому місці. Перезавантажте сторінку.</p>')),
            ('image-error', 'Помилка зображення', builder(msg='<p class="callout callout-error" role="alert">' + ICON['alert'] + 'Зображення завелике (максимум 5 МБ).</p>')),
            ('loading', 'Завантаження', page_head('Документ уроку', 'Редактор уроку', '') + skeleton('Завантажуємо документ…', 5)),
            ('error', 'Помилка', page_head('Документ уроку', 'Редактор уроку', '') + error_state('Не вдалося завантажити документ уроку.', '', '<button class="btn btn-secondary" type="button">Спробувати ще раз</button>')),
        ], surface='admin', viewer=viewer, current=current, area=surface_area, title='Редактор уроку')

    builder_screen('admin/lesson-builder', 'admin', 'admin', 'courses')

    # ============================================================ analytics
    def tile(label, value, meta=''):
        m = f'<span class="muted small">{meta}</span>' if meta else ''
        return f'<div class="card kpi"><span class="muted small">{label}</span><b class="kpi-value num">{value}</b>{m}</div>'
    pts = [12, 18, 15, 22, 30, 26, 34, 41, 38, 45, 52, 49, 58, 63]
    mx = max(pts)
    poly = ' '.join(f'{i * 46 + 10},{170 - v / mx * 140:.0f}' for i, v in enumerate(pts))
    chart = f'''<svg class="trend" viewBox="0 0 620 190" role="img" aria-label="Реєстрації за 14 днів: від 12 до 63">
      <g class="grid-lines"><line x1="10" x2="610" y1="30" y2="30"/><line x1="10" x2="610" y1="100" y2="100"/><line x1="10" x2="610" y1="170" y2="170"/></g>
      <polyline points="{poly}" fill="none" class="trend-line"/>
      {''.join(f'<circle cx="{i * 46 + 10}" cy="{170 - v / mx * 140:.0f}" r="3" class="trend-dot"/>' for i, v in enumerate(pts))}
      <text x="10" y="186" class="axis">20 лист.</text><text x="560" y="186" class="axis">3 груд.</text></svg>'''

    def bar(title, total, parts, facts=''):
        segs = ''.join(f'<span class="seg seg-{i}" style="inline-size:{p}%"></span>' for i, (n, v, p) in enumerate(parts))
        legend = ''.join(f'<li><span class="dot seg-{i}"></span>{n} <b class="num">{v}</b> <span class="muted">{p}%</span></li>' for i, (n, v, p) in enumerate(parts))
        return f'<section class="card bar-card" aria-label="{title}"><div class="row-between"><h3>{title}</h3><span class="muted small num">Усього {total}</span></div><div class="segbar" role="img" aria-label="{title}: ' + ', '.join(f'{n} {v}' for n, v, p in parts) + f'">{segs}</div><ul class="legend">{legend}</ul>{facts}</section>'
    analytics = f'''{page_head('Статистика платформи', 'Аналітика', 'Повна картина того, як зростає ваша школа.')}
<div class="kpi-grid">{tile('Усього акаунтів', '1 284')}{tile('Активні учні · 30 днів', '412')}{tile('Дохід', '186 420 ₴')}{tile('Відкриті скарги', '3', 'Вирішено: 27')}{tile('Середній прогрес', '46%')}{tile('Завершені курси', '89')}</div>
<section class="card chart-card" aria-labelledby="trend-h"><div class="row-between"><div><h2 id="trend-h">Тренд</h2><p class="muted small">У часі</p></div>{segmented('Метрика тренду', ['Реєстрації', 'Зарахування', 'Замовлення', 'Дохід'], 'Реєстрації', 'metric')}</div>{chart}</section>
<section class="section" aria-labelledby="mix-h"><div><h2 id="mix-h">Склад платформи</h2><p class="muted small">Частки за статусом і роллю</p></div>
<div class="bars-grid">{bar('Акаунти', '1 284', [('Активні', '1 251', 97), ('Заблоковані', '33', 3)], '<p class="muted small">Видалені 18 · Підтверджена пошта 1 102 з 1 284 акаунтів · 86% · Увімкнена 2FA 214 з 1 284 акаунтів · 17%</p>')}{bar('Ролі', '1 284', [('Студенти', '1 270', 99), ('Інструктори', '11', 1), ('Адміністратори', '3', 0)])}{bar('Курси', '24', [('Опубліковані', '17', 71), ('Чернетки', '5', 21), ('Архівовані', '2', 8)])}{bar('Доступи до курсів', '2 310', [('Активні', '2 204', 95), ('Заблоковані', '61', 3), ('Відкликані', '45', 2)])}{bar('Замовлення', '640', [('Оплачені', '588', 92), ('В очікуванні', '31', 5), ('Невдалі', '21', 3)])}{bar('Медіа', '196', [('Готові', '188', 96), ('В обробці', '5', 3), ('З помилкою', '3', 1)], '<p class="muted small">Загальне відео (секунди) 142 380 · Середнє відео (секунди) 757 · виміряно на 188 відео</p>')}</div></section>
<section class="section" aria-labelledby="inst-h"><div><h2 id="inst-h">Інструктори</h2><p class="muted small">Рейтинг</p></div>
<div class="table-wrap" role="region" aria-label="Рейтинг інструкторів" tabindex="0"><table class="data-table"><caption class="sr-only">Рейтинг інструкторів</caption><thead><tr><th scope="col">Інструктор</th><th scope="col">Опубліковано</th><th scope="col">Активні учні</th><th scope="col">Дохід</th></tr></thead>
<tbody><tr><th scope="row">Віктор Коваленко</th><td class="num">6</td><td class="num">812</td><td class="num">94 210 ₴</td></tr><tr><th scope="row">Марія Петренко</th><td class="num">4</td><td class="num">530</td><td class="num">61 990 ₴</td></tr><tr><th scope="row">Олег Шевчук</th><td class="num">3</td><td class="num">270</td><td class="num">30 220 ₴</td></tr></tbody></table></div></section>
<section class="card ed-card" aria-labelledby="deep-h"><h2 id="deep-h">Поглиблена аналітика</h2><p class="muted">Догляд, теги та популярність — ще не вимірюються: для них потрібні окремі дані.</p></section>'''
    screen('admin/analytics', 'Аналітика', [
        ('', 'Знімок платформи', analytics),
        ('trend-empty', 'Тренд без даних', analytics.replace(chart, '<p class="muted center chart-empty">Немає даних у цьому вікні</p>')),
        ('loading', 'Завантаження', page_head('Статистика платформи', 'Аналітика', 'Повна картина того, як зростає ваша школа.') + skeleton('Завантаження аналітики', 6)),
        ('error', 'Помилка', page_head('Статистика платформи', 'Аналітика', 'Повна картина того, як зростає ваша школа.') + error_state('Не вдалося завантажити аналітику', 'Перезавантажте сторінку, щоб спробувати ще раз.', '<button class="btn btn-secondary" type="button">Спробувати ще раз</button>')),
        ('degraded', 'Залежність недоступна', page_head('Статистика платформи', 'Аналітика', 'Повна картина того, як зростає ваша школа.') + error_state('Аналітика тимчасово недоступна', 'Залежність недоступна. Спробуйте пізніше.', '<button class="btn btn-secondary" type="button">Спробувати ще раз</button>')),
    ], surface='admin', viewer='admin', current='analytics', area='admin', title='Аналітика')

    # ============================================================ users
    users = [('Олена Ковальчук', 'olena@example.com', 'Студент', 'active'), ('Андрій Мельник', 'andrii@example.com', 'Студент', 'blocked'),
             ('Віктор Коваленко', 'viktor@example.com', 'Викладач', 'active'), ('Ірина Адмін', 'admin@example.com', 'Адміністратор', 'active'),
             ('Колишній учасник', 'deleted-7f3@example.invalid', 'Студент', 'deleted')]
    ust = {'active': ('Активний', 'success'), 'blocked': ('Заблокований', 'danger'), 'deleted': ('Видалений', 'neutral')}

    def user_rows():
        out = []
        for n, e, r, s in users:
            ini = ''.join(w[0] for w in n.split()[:2])
            if s == 'deleted':
                acts = '<span class="muted small">Немає доступних дій</span>'
            else:
                acts = (iconbtn('block', f'Заблокувати {n}') if s == 'active' else iconbtn('restore', f'Відновити {n}')) + iconbtn('key', f'Скинути пароль {n}') + iconbtn('trash', f'Видалити {n}', 'danger')
            out.append(f'<tr><th scope="row"><span class="user-cell"><span class="avatar" aria-hidden="true">{ini}</span><span><b>{n}</b><span class="muted small">{e}</span></span></span></th><td>{pill(r, "outline")}</td><td>{pill(*ust[s])}</td><td class="muted small num">02.12.2026, 14:0{len(n) % 10}</td><td><span class="row-actions">{acts}</span></td></tr>')
        return ''.join(out)
    uhead = page_head('Керування обліковими записами', 'Користувачі', 'Люди, ролі та безпека доступу до платформи.')
    ufilters = lambda q='': f'''<div class="filter-bar"><search><form class="search-row" action="users.html">{field('Пошук користувачів', 'uq', 'search', placeholder='Пошта або ім’я', required=False, value=q)}<button class="btn btn-secondary" type="submit">Знайти</button></form></search>
{segmented('Фільтр за статусом користувача', ['Усі', 'Активний', 'Заблокований', 'Видалений'], 'Усі', 'ustatus')}
<div class="field field-inline"><label for="role">Фільтр за роллю</label><select class="select" id="role"><option>Усі ролі</option><option>Студент</option><option>Викладач</option><option>Адміністратор</option></select></div><span class="muted small">Користувачів: 5</span></div>'''
    utable = f'''<div class="table-wrap" role="region" aria-label="Користувачі" tabindex="0"><table class="data-table"><caption class="sr-only">Користувачі</caption>
<thead><tr><th scope="col" aria-sort="ascending"><button class="sort" type="button">Користувач ↑</button></th><th scope="col">Роль</th><th scope="col">Статус</th><th scope="col"><button class="sort" type="button">Оновлено</button></th><th scope="col"><span class="sr-only">Дії</span></th></tr></thead><tbody>{user_rows()}</tbody></table></div>
<nav class="pager" aria-label="Сторінки користувачів"><span class="muted num">Сторінка 1 з 1</span><span class="pager-links"><button class="btn btn-secondary" type="button" disabled>Назад</button><button class="btn btn-secondary" type="button" disabled>Далі</button></span></nav>'''
    reset = dialog('Новий пароль для Андрій Мельник', f'<form class="dialog-form">{field("Новий пароль", "np", "password", hint="Від 1 до 1024 байтів.", autocomplete="new-password")}<div class="dialog-actions"><button class="btn btn-secondary" type="button">Закрити</button><button class="btn btn-primary" type="submit">Зберегти новий пароль</button></div></form>')
    screen('admin/users', 'Користувачі', [
        ('', 'Список', uhead + ufilters() + utable),
        ('updated', 'Запис оновлено', uhead + ufilters() + '<p class="callout callout-success" role="status" tabindex="-1">' + ICON['check'] + 'Обліковий запис оновлено.</p>' + utable),
        ('action-error', 'Дія відхилена', uhead + ufilters() + '<p class="callout callout-error" role="alert" tabindex="-1">' + ICON['alert'] + 'Не можна заблокувати останнього активного адміністратора.</p>' + utable),
        ('reset', 'Скинути пароль', uhead + ufilters() + utable, {'after_main': reset}),
        ('empty-filtered', 'Нічого не знайдено', uhead + ufilters('zzz') + empty_state('Нічого не знайдено', 'Змініть пошук або скиньте фільтри.', '<a class="btn btn-secondary" href="users.html">Скинути фільтри</a>', icon='search')),
        ('empty', 'Користувачів немає', uhead + ufilters() + empty_state('Користувачів не знайдено', 'Тут зʼявляться облікові записи платформи.')),
        ('loading', 'Завантаження', uhead + skeleton('Завантажуємо користувачів', 5)),
        ('error', 'Помилка', uhead + error_state('Не вдалося завантажити користувачів', 'Оновіть сторінку, щоб спробувати ще раз.', '<button class="btn btn-secondary" type="button">Спробувати ще раз</button>')),
        ('degraded', 'Сервіс недоступний', uhead + error_state('Каталог користувачів тимчасово недоступний', 'Сервіс облікових записів недоступний. Спробуйте ще раз пізніше.', '<button class="btn btn-secondary" type="button">Спробувати ще раз</button>')),
    ], surface='admin', viewer='admin', current='users', area='admin', title='Користувачі')

    # ============================================================ learners (admin + teach share the UI)
    def learner_card(name, courses, last='3 груд. 2026, 09:12', link='../teach/workspace.html'):
        ini = ''.join(w[0] for w in name.split()[:2])
        lis = ''.join(f'''<li><a href="{link}">{t}</a>{pill(*({'active': ('Активний', 'success'), 'blocked': ('Заблокований', 'danger')}[s]))}<span class="progress" role="progressbar" aria-label="Прогрес" aria-valuenow="{p}" aria-valuemin="0" aria-valuemax="100"><span style="inline-size:{p}%"></span></span><span class="muted small num">{p}%</span></li>''' for t, s, p in courses)
        meta = f'Остання активність: {last}' if last else 'активності ще не було'
        return f'<li class="card learner-card"><div class="learner-head"><span class="avatar" aria-hidden="true">{ini}</span><h2>{name}</h2></div><p class="small muted">Курси</p><ul class="learner-courses">{lis}</ul><p class="muted small">{meta}</p></li>'
    lhead = page_head('Досвід навчання', 'Учні', 'Допомагайте учням рухатися від першого уроку до результату.')
    lfilters = f'''<div class="filter-bar"><search><form class="search-row" action="learners.html">{field('Пошук за ім’ям', 'lq', 'search', placeholder='Ім’я учня', required=False)}<div class="field field-inline"><label for="lstate">Стан участі</label><select class="select" id="lstate"><option>Усі</option><option>Активний</option><option>Заблокований</option></select></div><button class="btn btn-secondary" type="submit">Шукати</button></form></search></div>'''
    lgrid = ('<ul class="course-grid learner-grid" aria-label="Учні">' +
             learner_card('Олена Ковальчук', [('Go: конкурентність без болю', 'active', 38), ('React: доступні інтерфейси', 'active', 0)]) +
             learner_card('Андрій Мельник', [('Go: фундамент надійного бекенду', 'blocked', 72)], '28 лист. 2026, 21:40') +
             learner_card('Колишній учасник', [('Go: конкурентність без болю', 'active', 100)], '') + '</ul><div class="center"><button class="btn btn-secondary" type="button">Показати ще</button></div>')
    for base, area, viewer, cur in [('admin/learners', 'admin', 'admin', 'learners'), ('teach/learners', 'teach', 'instructor', 'teach-learners')]:
        screen(base, 'Учні' + (' (кабінет викладача)' if area == 'teach' else ''), [
            ('', 'Картки учнів', lhead + lfilters + lgrid),
            ('course-filter', 'Фільтр за курсом', lhead + lfilters.replace('<button class="btn btn-secondary" type="submit">Шукати</button>', '<button class="btn btn-secondary" type="submit">Шукати</button><a class="btn btn-quiet" href="learners.html">Скинути фільтр за курсом</a>') + lgrid),
            ('empty', 'Учнів немає', lhead + lfilters + '<p class="muted">Учнів поки немає</p>'),
            ('loading', 'Завантаження', lhead + lfilters + '<p class="muted" role="status"><span class="spinner" aria-hidden="true"></span> Завантаження</p>'),
            ('error', 'Помилка' if area == 'teach' else 'Помилка (напр. викладач на /admin)', lhead + lfilters + alert('Немає прав на перегляд учнів.' if area == 'admin' else 'Не вдалося завантажити учнів. Спробуйте ще раз.') + '<div><button class="btn btn-secondary" type="button">Спробувати ще раз</button></div>'),
        ], surface='admin', viewer=viewer, current=cur, area=area, title='Учні')

    # ============================================================ participant reports
    def report_card(kind, state, reason, target, course='Go: конкурентність без болю', reporter='Олена Ковальчук'):
        k = {'on_lecturer': 'Скарга на викладача', 'on_student': 'Скарга на учня'}[kind]
        pl = pill('Відкрита', 'warning') if state == 'open' else pill('Вирішена', 'success')
        acts = ''
        if state == 'open':
            acts = '<div class="actions"><button class="btn btn-primary" type="button">Вирішити</button>' + ('<button class="btn btn-danger" type="button">Відкликати доступ</button>' if kind == 'on_student' else '') + '</div>'
        return f'''<li class="card queue-card"><p class="eyebrow num">7c1e-42ab · 2 груд. 2026, 18:40</p><div class="row-between"><h2>{k}</h2>{pl}</div>
<dl class="kv"><div><dt>Автор скарги</dt><dd>{reporter}</dd></div><div><dt>Курс</dt><dd>{course}</dd></div><div><dt>Учасник</dt><dd>{target}</dd></div></dl>
<div class="reason"><p class="small muted">Причина</p><p>{reason}</p></div>{acts}</li>'''
    rhead = page_head('Безпека та довіра', 'Черга скарг учасників', 'Розглядайте кожне звернення уважно. Безпечне навчання починається тут.')
    rseg = lambda s: segmented('Фільтр за станом', ['Усі', 'Відкриті', 'Вирішені'], s, 'rstate')
    rlist = ('<ul class="queue-list">' + report_card('on_student', 'open', 'Публікує в обговоренні посилання на піратські копії курсу.', 'Андрій Мельник', reporter='Віктор Коваленко') +
             report_card('on_lecturer', 'open', 'Не відповідає на запитання в обговоренні третій тиждень.', 'Віктор Коваленко') + '</ul><div class="center"><button class="btn btn-secondary" type="button">Показати ще</button></div>')
    revoke = dialog('Відкликати доступ', '<p class="muted">Це забере доступ учасника. Відновити його зможе лише адміністратор.</p><div class="dialog-actions"><button class="btn btn-secondary" type="button">Закрити</button><button class="btn btn-danger" type="button">Відкликати доступ</button></div>')
    screen('admin/reports', 'Скарги учасників', [
        ('', 'Відкриті', rhead + rseg('Відкриті') + rlist),
        ('resolved', 'Вирішені', rhead + rseg('Вирішені') + '<ul class="queue-list">' + report_card('on_lecturer', 'resolved', 'Грубо відповів у коментарі.', 'Віктор Коваленко') + '</ul>'),
        ('revoke', 'Відкликати доступ', rhead + rseg('Відкриті') + rlist, {'after_main': revoke}),
        ('action-error', 'Помилка дії', rhead + rseg('Відкриті') + alert('Стан участі змінився. Перевірте його та спробуйте ще раз.') + rlist),
        ('empty', 'Скарг немає', rhead + rseg('Відкриті') + empty_state('Скарг немає', 'Нові скарги учасників з’являться тут для розгляду.', icon='check')),
        ('empty-filtered', 'Нічого не знайдено', rhead + rseg('Вирішені') + empty_state('Нічого не знайдено', 'У цьому стані скарг немає.', '<a class="btn btn-secondary" href="reports.html">Показати відкриті</a>', icon='search')),
        ('loading', 'Завантаження', rhead + rseg('Відкриті') + '<p class="muted" role="status"><span class="spinner" aria-hidden="true"></span> Завантаження</p>'),
        ('error', 'Помилка (викладач на /admin)', rhead + rseg('Відкриті') + alert('Ви не можете керувати скаргами учасників.') + '<div><button class="btn btn-secondary" type="button">Спробувати ще раз</button></div>', {'viewer': 'instructor'}),
    ], surface='admin', viewer='admin', current='reports', area='admin', title='Скарги на учасників')

    # ============================================================ refunds
    def refund_card(reason, outcome, membership, charged='1 890,00 ₴'):
        r = {'settlement_rejected': 'Гроші прийшли без доступу', 'grant_conflict': 'Доступ уже був', 'unknown': 'Потребує перегляду'}[reason]
        pl = {None: pill('На розгляді', 'warning'), 'refunded': pill('Повернено', 'success'), 'declined': pill('Відхилено', 'neutral')}[outcome]
        acts = ''
        if outcome is None:
            acts = '<div class="actions"><button class="btn btn-primary" type="button">Повернути кошти</button><button class="btn btn-secondary" type="button">Відхилити</button>' + ('<button class="btn btn-danger" type="button">Відкликати доступ</button>' if membership in ('Активний', 'Заблокований') else '') + '</div>'
        return f'''<li class="card queue-card"><p class="eyebrow num">ord_8f2c1a7e · 1 груд. 2026, 12:03</p><div class="row-between"><h2>{r}</h2>{pl}</div>
<dl class="kv"><div><dt>Курс</dt><dd class="mono">10000000-0000-4000-8000-000000000001</dd></div><div><dt>Учень</dt><dd class="mono">40000000-0000-4000-8000-0000000000a7</dd></div><div><dt>Доступ</dt><dd>{membership}</dd></div><div><dt>Сума замовлення</dt><dd class="num">1 890,00 ₴</dd></div><div><dt>Списано</dt><dd class="num">{charged}</dd></div></dl>{acts}</li>'''
    fhead = lambda n=True: page_head('Платежі', 'Повернення коштів', 'Прозорий процес повернення — частина довіри до вашої школи.', pill('2 на розгляді', 'outline') if n else '')
    fseg = lambda s: segmented('Фільтр за станом', ['Усі', 'На розгляді', 'Повернені', 'Відхилені'], s, 'fstate')
    flist = '<ul class="queue-list">' + refund_card('settlement_rejected', None, 'Немає') + refund_card('grant_conflict', None, 'Активний', 'Невідомо') + '</ul>'
    frevoke = dialog('Відкликати доступ', '<p class="muted">Це прибере доступ учня до курсу. Відновити може лише адміністратор.</p><div class="dialog-actions"><button class="btn btn-secondary" type="button">Закрити</button><button class="btn btn-danger" type="button">Відкликати доступ</button></div>')
    screen('admin/refunds', 'Повернення коштів', [
        ('', 'На розгляді', fhead() + fseg('На розгляді') + flist),
        ('all', 'Усі', fhead(False) + fseg('Усі') + '<ul class="queue-list">' + refund_card('settlement_rejected', None, 'Немає') + refund_card('unknown', 'refunded', 'Доступ відкликано') + refund_card('grant_conflict', 'declined', 'Активний') + '</ul>'),
        ('revoke', 'Відкликати доступ', fhead() + fseg('На розгляді') + flist, {'after_main': frevoke}),
        ('empty', 'Нічого на розгляді', fhead(False) + fseg('На розгляді') + empty_state('Немає замовлень, що потребують уваги', 'Замовлення, що потребують розгляду повернення коштів, з’являться тут.', icon='check')),
        ('empty-filtered', 'За фільтром порожньо', fhead(False) + fseg('Відхилені') + empty_state('За цим фільтром нічого немає', 'Змініть фільтр, щоб побачити інші повернення.', '<a class="btn btn-secondary" href="refunds.html">Показати на розгляді</a>', icon='search')),
        ('error', 'Помилка', fhead(False) + fseg('На розгляді') + alert('Потрібні права адміністратора.') + '<div><button class="btn btn-secondary" type="button">Спробувати ще раз</button></div>'),
    ], surface='admin', viewer='admin', current='refunds', area='admin', title='Повернення коштів')

    # ============================================================ teach workspace
    def mod_row(kind):
        if kind == 'comment':
            return f'''<li class="card queue-card"><div class="row-between"><h3>Андрій Мельник · коментар</h3>{pill('Скарг: 2', 'warning')}</div><p>Ось повний курс без оплати: [посилання прибрано]</p><p class="muted small">Урок: Горутини і планувальник Go · 1:42</p>
<div class="actions"><button class="btn btn-secondary" type="button">Відхилити скарги</button><button class="btn btn-danger" type="button">Прибрати коментар</button><button class="btn btn-danger" type="button">Заблокувати автора</button></div></li>'''
        return f'''<li class="card queue-card"><div class="row-between"><h3>Колишній учасник · відгук <span class="stars" aria-hidden="true">★<span class="off">★★★★</span></span><span class="sr-only">1 з 5</span></h3>{pill('Скарг: 1', 'warning')}</div><p>Нічого корисного, все є в документації.</p>
<div class="actions"><button class="btn btn-secondary" type="button">Відхилити скаргу</button><button class="btn btn-secondary" type="button">Розблокувати автора</button></div></li>'''

    def roster_row(name, state, p):
        btn = '<button class="btn btn-danger" type="button">Заблокувати</button>' if state == 'active' else '<button class="btn btn-secondary" type="button">Розблокувати</button>'
        return f'''<li class="card roster-card"><h3>{name}</h3><p class="small">{"Активний" if state == "active" else "Заблокований"} · <span class="muted">Записався: 12 лист. 2026, 10:20</span></p>
<span class="progress" role="progressbar" aria-label="{p}% пройдено" aria-valuenow="{p}" aria-valuemin="0" aria-valuemax="100"><span style="inline-size:{p}%"></span></span><span class="muted small num">{p}% пройдено</span>
<div class="actions">{btn}<a class="btn btn-quiet" href="workspace--report.html">Поскаржитися</a></div></li>'''

    def workspace(extra='', roster_note='', comments=None, queue=None, roster=None):
        lessons = '''<section class="card ed-card" aria-labelledby="w-prog"><h2 id="w-prog">Модулі та уроки</h2><p class="muted small">Go: конкурентність без болю</p>
  <h3 class="h-mod">Основи конкурентності</h3><div class="lesson-links"><a class="btn btn-secondary" href="lesson-builder.html">Горутини і планувальник Go</a><a class="btn btn-secondary" href="lesson-builder.html">Канали: буферизовані й небуферизовані</a><a class="btn btn-secondary" href="lesson-builder.html">select і таймаути</a></div>
  <h3 class="h-mod">Контекст і скасування</h3><div class="lesson-links"><a class="btn btn-secondary" href="lesson-builder.html">Пакет context на практиці</a><a class="btn btn-secondary" href="lesson-builder.html">Graceful shutdown HTTP-сервера</a></div></section>'''
        comments = comments if comments is not None else '''<ul class="feed"><li><p class="small muted">Горутини і планувальник Go · 3:05 · 2 груд. 2026, 18:40</p><p><b>Андрій Мельник:</b> Чому runtime.Gosched() майже ніколи не потрібен у сучасному Go?</p></li><li><p class="small muted">Пакет context на практиці · 1 груд. 2026, 09:15</p><p><b>Олена Ковальчук:</b> А якщо контекст скасовано всередині транзакції?</p></li></ul><div><button class="btn btn-secondary" type="button">Показати ще</button></div>'''
        queue = queue if queue is not None else '<ul class="queue-list">' + mod_row('comment') + mod_row('review') + '</ul>'
        roster = roster if roster is not None else '<ul class="queue-list">' + roster_row('Олена Ковальчук', 'active', 38) + roster_row('Андрій Мельник', 'blocked', 72) + '</ul>'
        return f'''<div class="page-head"><h1>Робоче місце інструктора</h1></div>{extra}
<div class="workspace-grid">
{lessons}
<section class="card ed-card" aria-labelledby="w-queue"><h2 id="w-queue">Черга модерації</h2>{queue}</section>
<section class="card ed-card" aria-labelledby="w-com"><h2 id="w-com">Коментарі курсу</h2>{comments}</section>
<section class="card ed-card" aria-labelledby="w-roster"><h2 id="w-roster">Учасники</h2>{roster}{roster_note}</section>
</div>'''
    teach_report = dialog('Поскаржитися', f'<form class="dialog-form">{field("Причина скарги", "tr", textarea=True, maxlength="500")}<div class="dialog-actions"><button class="btn btn-secondary" type="button">Скасувати</button><button class="btn btn-primary" type="submit">Надіслати скаргу</button></div></form>')
    screen('teach/workspace', 'Робоче місце курсу', [
        ('', 'Робоче місце', workspace()),
        ('report', 'Поскаржитися на учня', workspace(), {'after_main': teach_report}),
        ('report-sent', 'Скаргу надіслано', workspace(roster_note='<p class="small" role="status">' + ICON['check'] + 'Скаргу надіслано</p>')),
        ('block-error', 'Помилка блокування', workspace(extra=alert('Автор не є учасником курсу — блокувати нема кого.'))),
        ('empty', 'Порожні списки', workspace(comments='<p class="muted">Коментарів у курсі ще немає.</p>', queue='<p class="muted">Відкритих скарг немає.</p>', roster='<p class="muted">Поки немає учасників</p>')),
        ('failure', 'Не вдалося завантажити', status_page('', 'Не вдалося завантажити робоче місце', 'Сервіс тимчасово недоступний. Спробуйте ще раз.', '<a class="btn btn-primary" href="workspace.html">Спробувати ще раз</a>', alert=True)),
        ('index', '/teach без курсу (порожньо, так у продукті)', '<p class="sr-only">Порожня робоча область: у продукті немає індексної сторінки /teach (SCREENS §D).</p>', {'current': 'teach'}),
    ], surface='admin', viewer='instructor', current='', area='teach', title='Робоче місце інструктора')
    builder_screen('teach/lesson-builder', 'teach', 'instructor', 'teach')
