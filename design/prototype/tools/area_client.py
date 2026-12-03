"""Client area: home, catalog, course page, order, identity and account screens (SCREENS.md Part 1)."""
import re


def fix_links(body: str) -> str:
    return (body.replace('href="#login"', 'href="login.html"')
            .replace('href="#account"', 'href="../client/account.html"')
            .replace('href="#my-learning"', 'href="../learn/my-learning.html"'))


def build():
    # ------------------------------------------------------------ home
    hero = '''<section class="home-hero" aria-labelledby="home-h">
  <div class="home-copy">
    <span class="chip chip-outline">Практичне навчання для розробників</span>
    <h1 id="home-h">Навички, які працюють у <em>production</em></h1>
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
    notice = alert('Ми надіслали лист. Підтвердіть пошту, щоб захистити обліковий запис.', 'info')
    screen('client/home', 'Головна', [
        ('', 'Головна', hero, {'title': 'CourseForge — навчання через практику'}),
        ('notice', 'Після реєстрації (?notice=verify-email)', notice + hero,
         {'title': 'CourseForge — навчання через практику', 'viewer': 'student', 'banner': True}),
    ])

    # ------------------------------------------------------------ catalog
    cat = fix_links(load_src('catalog')).replace('<button class="btn btn-primary" type="submit">Знайти</button>', '<input type="hidden" name="limit" value="20"><button class="btn btn-primary" type="submit">Знайти</button>').replace('<a class="btn btn-secondary" href="catalog.html">Наступна →</a>', '<a class="btn btn-secondary" href="catalog--page-2.html">Наступна →</a>')
    head_end = cat.index('<ul class="course-grid">')
    head = cat[:head_end]
    loading_cards = '<ul class="course-grid" aria-hidden="true">' + ''.join(
        '<li class="card course-card"><span class="skeleton" style="inline-size:70%;block-size:1.4rem"></span>'
        '<span class="skeleton" style="inline-size:95%"></span><span class="skeleton" style="inline-size:60%"></span></li>' for _ in range(3)) + '</ul>'
    head_nocount = re.sub(r'<p class="muted small num">7 курсів</p>', '', head)
    screen('client/catalog', 'Каталог курсів', [
        ('', 'Список', cat),
        ('sorted', 'Сортування за назвою', cat.replace('<option value="recent" selected>Спочатку нові</option>\n            <option value="title">За назвою</option>', '<option value="recent">Спочатку нові</option>\n            <option value="title" selected>За назвою</option>'), {}),
        ('page-2', 'Сторінка 2', head + '<ul class="course-grid"><li class="card course-card"><h2><a href="course.html">Kotlin: корутини для бекенду</a></h2><p class="summary">Структурована конкурентність, канали та тестування корутин.</p><div class="card-foot"><span class="price num">1 190 ₴</span><span class="muted">Новий курс · 7 уроків</span><a class="more" href="course.html" aria-label="Детальніше: Kotlin: корутини для бекенду">Детальніше</a></div></li></ul><nav class="pager" aria-label="Сторінки каталогу"><span class="muted num">7–7 із 7</span><span class="pager-links"><a class="btn btn-secondary" href="catalog.html">← Попередня</a></span></nav>'),
        ('loading', 'Завантаження', head_nocount.replace('<form class="search-row"', '<form class="search-row" inert') +
         '<p class="sr-only" role="status">Завантажуємо курси</p>' + loading_cards),
        ('error', 'Помилка', head_nocount + error_state('Не вдалося завантажити курси',
         'Перевірте з’єднання та спробуйте ще раз. Ваш запит збережено в адресі сторінки.',
         '<a class="btn btn-secondary" href="catalog--error.html">Спробувати ще раз</a>')),
        ('empty', 'Нічого не знайдено', head.replace('7 курсів', '0 курсів').replace('placeholder="Назва або тема"', 'placeholder="Назва або тема" value="kubernetes"') +
         empty_state('Курсів не знайдено', 'Спробуйте інший запит або поверніться до всіх курсів.',
                     '<a class="btn btn-primary" href="catalog.html">Скинути пошук</a>', icon='search')),
        ('past-end', 'Сторінка за межами списку', head + empty_state('На цій сторінці немає курсів',
         'Список коротший за цю сторінку. Перейдіть до останньої сторінки з курсами.',
         '<a class="btn btn-primary" href="catalog.html">До останньої сторінки</a>', icon='search')),
    ], current='catalog', title='Каталог курсів')

    # ------------------------------------------------------------ course page
    course = fix_links(load_src('course'))
    m = re.search(r'<div class="card decide">.*?</div>\n    </aside>', course, re.S)
    assert m

    def box(inner):
        return course.replace(m.group(0), f'<div class="card decide">\n{inner}\n      </div>\n    </aside>')

    price = '<p class="price-big">1 890 ₴</p>'
    facts = '''<ul class="decide-facts"><li>''' + ICON['check'] + '''8 уроків у 3 модулях</li><li>''' + ICON['check'] + '''Перший урок можна переглянути до покупки</li></ul>'''
    learn_link = '<a class="btn btn-primary btn-block" href="../learn/lesson.html">Почати навчання</a>'
    report_btn = '<button class="btn btn-quiet btn-block" type="button">Поскаржитися на викладача</button>'

    def signed(body):  # reviews get the per-review report action for a signed-in viewer
        return body.replace('<div class="review-foot"><span class="chip chip-neutral">пройдено 100 %</span></div>',
                            '<div class="review-foot"><span class="chip chip-neutral">пройдено 100 %</span><button class="btn btn-quiet end" type="button">Поскаржитись</button></div>', 1)

    report_dialog = dialog('Поскаржитися на викладача', '''<form class="dialog-form">
  ''' + field('Причина скарги', 'reason', textarea=True, maxlength='500', hint='До 500 символів.') + '''
  <div class="dialog-actions"><button class="btn btn-secondary" type="button">Скасувати</button><button class="btn btn-primary" type="submit">Надіслати скаргу</button></div>
</form>''')
    soon = '<span class="chip chip-neutral">Скоро буде</span><p class="muted small">Уроки ще готуються. Курс відкриється, щойно з’явиться перший урок.</p>'
    no_program = re.sub(r'\s*<section class="section" aria-labelledby="programme">.*?</section>', '', course, flags=re.S)
    no_program = no_program.replace('<span class="chip">Перший урок безкоштовно</span>', '<span class="chip chip-neutral">Скоро буде</span>')
    no_program = re.sub(r'<span><b class="num">8</b> уроків у 3 модулях</span>', '', no_program)
    soon_course = no_program.replace(m.group(0), '<div class="card decide">\n<h2 id="decide-title">Скоро буде</h2>' + price +
                                     '<p class="muted small">Уроки ще готуються…</p>\n      </div>\n    </aside>')
    reviews_none = re.sub(r'<div class="rating-sum">.*?</ul>\s*<div><button class="btn btn-secondary" type="button">Показати ще</button></div>',
                          '<p class="muted">Ще немає відгуків</p>', course, flags=re.S)
    reviews_err = re.sub(r'<div class="rating-sum">.*?</ul>\s*<div><button class="btn btn-secondary" type="button">Показати ще</button></div>',
                         alert('Не вдалося завантажити відгуки') + '<div><button class="btn btn-secondary" type="button">Спробувати ще раз</button></div>', course, flags=re.S)
    reviews_more_err = course.replace('<div><button class="btn btn-secondary" type="button">Показати ще</button></div>',
                                      '<div class="stack-sm"><button class="btn btn-secondary" type="button">Показати ще</button>' + alert('Не вдалося завантажити відгуки') +
                                      '<button class="btn btn-quiet" type="button">Спробувати ще раз</button></div>')
    screen('client/course', 'Сторінка курсу', [
        ('', 'A7 · Гість', course.replace('href="../learn/lesson.html" aria-label="Горутини і планувальник Go — безкоштовний урок"', 'href="login.html" aria-label="Горутини і планувальник Go — безкоштовний урок"'), {'description': 'Горутини, канали й контекст на реальних задачах бекенду — від гонок даних до graceful shutdown.'}),
        ('guest-free', 'A7 · Гість, безкоштовний курс', box('<h2 id="decide-title">Готові почати?</h2><p class="price-big">Безкоштовно</p><a class="btn btn-primary btn-block" href="login.html">Увійти, щоб записатися</a>')),
        ('checking', 'A1 · Перевіряємо доступ', box('<h2 id="decide-title">Готові почати?</h2>' + price + '<p class="muted small" role="status"><span class="spinner" aria-hidden="true"></span> Перевіряємо доступ…</p>'), {'viewer': 'student'}),
        ('unavailable', 'A2 · Доступ не перевірено', box('<h2 id="decide-title">Готові почати?</h2>' + price + alert('Не вдалося перевірити доступ до курсу.') + '<button class="btn btn-secondary btn-block" type="button">Спробувати ще раз</button>'), {'viewer': 'student'}),
        ('owner', 'A3 · Автор курсу', box('<h2 id="decide-title">Це ваш курс</h2><a class="btn btn-primary btn-block" href="../teach/workspace.html">Редагувати курс</a>'), {'viewer': 'instructor'}),
        ('admin', 'A4 · Адміністратор', box('<h2 id="decide-title">Готові почати?</h2>' + price + learn_link), {'viewer': 'admin'}),
        ('member', 'A5 · Учасник', signed(box('<h2 id="decide-title">Ви учасник</h2>' + learn_link + report_btn)), {'viewer': 'student'}),
        ('member-blocked', 'A5 · Учасника обмежено', signed(box('<h2 id="decide-title">Ви учасник</h2><p class="callout callout-warning small" role="status">' + ICON['info'] + 'Доступ до контенту відкрито, участь в обговореннях обмежено</p>' + learn_link + report_btn)), {'viewer': 'student'}),
        ('report', 'A5 · Скарга на викладача', signed(box('<h2 id="decide-title">Ви учасник</h2>' + learn_link + report_btn)), {'viewer': 'student', 'after_main': report_dialog}),
        ('report-sent', 'A5 · Скаргу надіслано', signed(box('<h2 id="decide-title">Ви учасник</h2>' + learn_link + '<p class="muted small" role="status">' + ICON['check'] + 'Скаргу надіслано</p>')), {'viewer': 'student'}),
        ('soon', 'A6 · Скоро буде', soon_course),
        ('enrol', 'A8 · Записатися (безкоштовний)', signed(box('<h2 id="decide-title">Готові почати?</h2><p class="price-big">Безкоштовно</p><button class="btn btn-primary btn-block" type="button">Записатися</button><p class="muted small">Відкриємо перший незавершений урок за програмою курсу.</p>')), {'viewer': 'student'}),
        ('enrol-unverified', 'A8 · Пошту не підтверджено', signed(box('<h2 id="decide-title">Готові почати?</h2><p class="price-big">Безкоштовно</p><button class="btn btn-primary btn-block" type="button">Записатися</button>' + alert('Підтвердіть пошту, щоб записатися на курс.'))), {'viewer': 'student', 'banner': True}),
        ('buy', 'A9 · Купити', signed(box('<h2 id="decide-title">Готові почати?</h2>' + price + '<a class="btn btn-primary btn-block" href="order--pending.html">Купити курс</a>' + facts)), {'viewer': 'student'}),
        ('buy-error', 'A9 · Купити не вдалося', signed(box('<h2 id="decide-title">Готові почати?</h2>' + price + '<button class="btn btn-primary btn-block" type="button">Купити курс</button>' + alert('Не вдалося зв’язатися з сервером. Спробуйте ще раз.'))), {'viewer': 'student'}),
        ('loading', 'Сторінка завантажується', skeleton('Завантажуємо курс', 5, h1='Сторінка курсу')),
        ('not-found', 'Курс не знайдено', status_page('', 'Курс не знайдено', 'Можливо, його ще не опубліковано.', '<a class="btn btn-primary" href="catalog.html">Перейти до каталогу</a>', label='404'), {'title': 'Сторінку не знайдено'}),
        ('failure', 'Не вдалося завантажити', status_page('', 'Не вдалося завантажити курс', 'Перевірте з’єднання та спробуйте ще раз.', '<a class="btn btn-primary" href="course.html">Спробувати ще раз</a><a class="btn btn-secondary" href="catalog.html">Перейти до каталогу</a>', alert=True)),
        ('reviews-none', 'Відгуків ще немає', reviews_none),
        ('reviews-error', 'Відгуки не завантажились', reviews_err),
        ('reviews-more-error', 'Наступна сторінка відгуків не завантажилась', reviews_more_err),
    ], title='Go: конкурентність без болю', current='catalog')

    # ------------------------------------------------------------ order
    def order(status_html, actions, extra=''):
        return f'''<div class="narrow">
  <section class="card order-card">
    <p class="eyebrow">Замовлення № 2026-1204</p>
    <h1>Оплата курсу</h1>
    <dl class="order-facts"><div><dt>Курс</dt><dd>Go: конкурентність без болю</dd></div><div><dt>Сума</dt><dd class="num">1 890,00 ₴</dd></div></dl>
    {status_html}
    <div class="actions">{actions}</div>
    {extra}
  </section>
</div>'''
    back = '<a class="btn btn-quiet" href="../learn/lesson.html">Повернутися до курсу</a>'
    st = lambda text, kind: f'<p class="order-status order-{kind}" role="status">{ICON["check"] if kind == "paid" else (ICON["x"] if kind == "failed" else ICON["info"])}{text}</p>'
    screen('client/order', 'Оплата курсу', [
        ('pending', 'Очікує оплати', order(st('Оплату ще не завершено. Якщо ви вже оплатили, сторінка оновиться сама.', 'pending'), '<button class="btn btn-primary" type="button">Перейти до оплати</button>' + back)),
        ('', 'Оплачено', order(st('Оплату зараховано — курс відкрито.', 'paid'), '<a class="btn btn-primary" href="../learn/lesson.html">Перейти до курсу</a>')),
        ('failed', 'Оплата не пройшла', order(st('Оплата не пройшла. Можна спробувати ще раз.', 'failed'), '<button class="btn btn-primary" type="button">Спробувати ще раз</button>' + back)),
        ('reopened', 'Спроба вже відкрита', order(st('Оплату ще не завершено. Якщо ви вже оплатили, сторінка оновиться сама.', 'pending'), '<button class="btn btn-primary" type="button" disabled>Переходимо до оплати…</button>' + back, alert('Ця спроба оплати вже відкрита. Створюємо нову спробу…', 'info'))),
        ('checkout-error', 'Помилка переходу до оплати', order(st('Оплату ще не завершено. Якщо ви вже оплатили, сторінка оновиться сама.', 'pending'), '<button class="btn btn-primary" type="button">Перейти до оплати</button>' + back, alert('Не вдалося зв’язатися з сервером. Спробуйте ще раз.'))),
        ('loading', 'Завантаження', '<div class="narrow"><section class="card order-card" aria-busy="true"><h1>Оплата курсу</h1>' + skeleton('Завантажуємо замовлення…', 3) + '</section></div>'),
        ('error', 'Помилка завантаження', '<div class="narrow"><section class="card order-card"><h1>Оплата курсу</h1>' + alert('Не вдалося зв’язатися з сервером. Спробуйте ще раз.') + '<div class="actions">' + back + '</div></section></div>'),
        ('not-found', 'Не знайдено', '<div class="narrow"><section class="card order-card" role="alert"><h1>Замовлення не знайдено</h1><div class="actions"><a class="btn btn-primary" href="catalog.html">До каталогу</a></div></section></div>'),
        ('session', 'Перевіряємо сеанс', skeleton('Перевіряємо сеанс', 3, h1='Оплата курсу')),
        ('session-failed', 'Сеанс не перевірено', error_state('Не вдалося перевірити сеанс', 'Оновіть сторінку або спробуйте ще раз.', '<a class="btn btn-secondary" href="order--session-failed.html">Спробувати ще раз</a>', h='h1')),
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
        ('pending', 'Перевіряємо сеанс', '<div class="auth-wrap"><section class="card auth-card">' + skeleton('Перевіряємо сеанс', 3, h1='Вхід у кабінет') + '</section></div>'),
        ('route-error', 'Сеанс не перевірено', status_page('', 'Не вдалося перевірити сеанс', 'Оновіть сторінку або спробуйте ще раз.', '<a class="btn btn-primary" href="login.html">Спробувати ще раз</a>', alert=True)),
    ], title='Вхід')

    reg = lambda err='', email='': f'''<form class="form-stack" action="home--notice.html">
      {field('Ім’я', 'name', autocomplete='name', maxlength='100', value='Олена Ковальчук' if err else '')}
      {field('Електронна пошта', 'email', 'email', placeholder='you@example.com', autocomplete='email', maxlength='254', value=email, error=('Ця пошта вже зареєстрована.' if err == 'taken' else ''))}
      {'<p class="small"><a href="password-forgot.html">Скинути пароль</a></p>' if err == 'taken' else ''}
      {field('Пароль', 'password', 'password', autocomplete='new-password', maxlength='128', error=('Пароль не відповідає вимогам.' if err == 'weak' else ''))}
      <button class="btn btn-primary btn-block" type="submit">Зареєструватися</button>
    </form>
    <p class="muted small center">Вже маєте обліковий запис? <a href="login.html">Увійти</a></p>'''
    screen('client/register', 'Реєстрація', [
        ('', 'Форма', auth_card('Новий обліковий запис', 'Створити обліковий запис', 'Після реєстрації ви одразу зможете почати навчання.', reg())),
        ('taken', 'Пошта зайнята', auth_card('Новий обліковий запис', 'Створити обліковий запис', 'Після реєстрації ви одразу зможете почати навчання.', reg('taken', 'olena@example.com'))),
        ('weak', 'Слабкий пароль', auth_card('Новий обліковий запис', 'Створити обліковий запис', 'Після реєстрації ви одразу зможете почати навчання.', reg('weak', 'olena@example.com'))),
    ], title='Реєстрація')

    # ------------------------------------------------------------ verify email
    v = lambda h1, body, actions='': auth_card('Підтвердження пошти', h1, body, f'<div class="actions">{actions}</div>' if actions else '')
    resend_guest = f'''<form class="form-stack" action="verify-email.html">{field('Електронна пошта', 'email', 'email', maxlength='254', placeholder='you@example.com')}<button class="btn btn-primary" type="submit">Надіслати лист знову</button></form>'''
    screen('client/verify-email', 'Підтвердження пошти', [
        ('', 'Підтверджено (студент)', v('Пошту підтверджено', '', '<a class="btn btn-primary" href="../learn/my-learning.html">До навчання</a>'), {'viewer': 'student'}),
        ('guest', 'Підтверджено (гість)', v('Пошту підтверджено', '', '<a class="btn btn-primary" href="login.html">Увійти</a>')),
        ('offline', 'Немає з’єднання', v('Підтверджуємо пошту', 'Чекаємо на з\'єднання…')),
        ('checking', 'Перевіряємо', v('Підтверджуємо пошту', 'Перевіряємо посилання…')),
        ('already', 'Уже підтверджено', v('Пошту вже підтверджено', 'Це посилання не спрацювало, але пошту вашого облікового запису вже підтверджено.', '<a class="btn btn-primary" href="../learn/my-learning.html">До навчання</a>'), {'viewer': 'student'}),
        ('dead-guest', 'Посилання не працює (гість)', auth_card('Підтвердження пошти', 'Посилання не працює', 'Посилання недійсне або вже використане.', resend_guest)),
        ('dead-signed', 'Посилання не працює (студент)', auth_card('Підтвердження пошти', 'Посилання не працює', 'Посилання недійсне або вже використане.', '<button class="btn btn-primary" type="button">Надіслати лист знову</button>' + alert('Запит прийнято. Якщо прийде новий лист, відкрийте посилання з нього. Якщо посилання не спрацює або листа немає кілька хвилин, перевірте спам і запросіть лист ще раз.', 'success')), {'viewer': 'student', 'banner': True}),
        ('rate-limited', 'Забагато спроб', auth_card('Підтвердження пошти', 'Посилання не працює', 'Посилання недійсне або вже використане.', resend_guest + alert('Забагато спроб. Спробуйте трохи пізніше.'))),
        ('failed', 'Інша помилка', auth_card('Підтвердження пошти', 'Не вдалося перевірити посилання', '', alert('Сервіс тимчасово недоступний. Спробуйте пізніше. Можливо, пошту вже підтверджено.') + '<div class="actions"><button class="btn btn-primary" type="button">Спробувати ще раз</button></div>')),
    ], title='Підтвердження пошти')

    forgot_form = lambda err='': f'''<form class="form-stack" action="password-forgot--sent.html">{field('Електронна пошта', 'email', 'email', placeholder='you@example.com', autocomplete='email')}{err}<button class="btn btn-primary btn-block" type="submit">Надіслати посилання</button></form>
    <p class="muted small center">Згадали пароль? <a href="login.html">Увійти</a></p>'''
    screen('client/password-forgot', 'Скидання пароля', [
        ('', 'Форма', auth_card('Відновлення пароля', 'Скинути пароль', 'Вкажіть пошту, пов’язану з обліковим записом.', forgot_form())),
        ('sent', 'Лист надіслано', auth_card('Відновлення пароля', 'Перевірте пошту', 'Якщо акаунт існує, лист для скидання пароля надіслано.', '<a class="btn btn-secondary btn-block" href="login.html">Повернутися до входу</a>')),
        ('rate-limited', 'Забагато спроб', auth_card('Відновлення пароля', 'Скинути пароль', 'Вкажіть пошту, пов’язану з обліковим записом.', forgot_form(alert('Спробуйте пізніше.')))),
    ], title='Скидання пароля')
    screen('client/password-reset', 'Новий пароль', [
        ('', 'Форма', auth_card('Новий пароль', 'Створіть новий пароль', '', f'<form class="form-stack" action="login--reset-notice.html">{field("Новий пароль", "password", "password", autocomplete="new-password")}<button class="btn btn-primary btn-block" type="submit">Зберегти пароль</button></form>')),
        ('weak', 'Слабкий пароль', auth_card('Новий пароль', 'Створіть новий пароль', '', f'<form class="form-stack" action="login--reset-notice.html">{field("Новий пароль", "password", "password", autocomplete="new-password", error="Пароль не відповідає вимогам.")}<button class="btn btn-primary btn-block" type="submit">Зберегти пароль</button></form>')),
        ('dead', 'Посилання не працює', auth_card('Новий пароль', 'Посилання не працює', '', alert('Посилання для скидання пароля недійсне або вже використане. Запросіть нове — лист прийде на вашу пошту.') + '<a class="btn btn-primary btn-block" href="password-forgot.html">Запросити нове посилання</a>')),
    ], title='Новий пароль')
    to_settings = '<a class="btn btn-primary" href="account.html">Перейти до налаштувань акаунта</a>'
    screen('client/email-change', 'Підтвердження нової пошти', [
        ('', 'Пошту змінено', auth_card('Підтвердження пошти', 'Пошту змінено', 'Нову адресу підтверджено.', '<a class="btn btn-primary" href="account.html">Налаштування акаунта</a>'), {'viewer': 'student'}),
        ('offline', 'Немає з’єднання', auth_card('Підтвердження пошти', 'Підтверджуємо нову пошту', 'Чекаємо на з\'єднання…', '')),
        ('checking', 'Перевіряємо', auth_card('Підтвердження пошти', 'Підтверджуємо нову пошту', 'Перевіряємо посилання…', '')),
        ('taken', 'Адреса зайнята', auth_card('Підтвердження пошти', 'Пошту не змінено', '', alert('Ця адреса вже зайнята. Перевірте поточну адресу в налаштуваннях.') + to_settings), {'viewer': 'student'}),
        ('dead', 'Посилання не працює', auth_card('Підтвердження пошти', 'Посилання не працює', 'Посилання недійсне або вже використане. Перевірте поточну адресу в налаштуваннях; якщо зміна ще потрібна, запросіть її знову.', to_settings)),
        ('failed', 'Інша помилка', auth_card('Підтвердження пошти', 'Не вдалося перевірити посилання', '', alert('Сервіс тимчасово недоступний. Спробуйте пізніше. Можливо, пошту вже змінено. Перевірте адресу в налаштуваннях.') + '<div class="actions"><button class="btn btn-secondary" type="button">Спробувати ще раз</button>' + to_settings + '</div>')),
    ], title='Підтвердження нової пошти')

    # ------------------------------------------------------------ account
    def account(pw='', em='', tfa=None):
        tfa = tfa or '''<p>Захист 2FA ще не ввімкнено.</p><div><a class="btn btn-primary" href="account--2fa-setup.html">Увімкнути 2FA</a></div>'''
        return f'''<div class="page-head measure"><p class="eyebrow">Акаунт</p><h1>Налаштування акаунта</h1></div>
<div class="settings-grid">
  <section class="card settings-card" aria-labelledby="pw-h">
    <div class="settings-card-head"><h2 id="pw-h">Змінити пароль</h2><p class="muted small">Після зміни інші сеанси буде завершено.</p></div>
    <form class="form-stack" action="account.html">
      {field('Поточний пароль', 'cur', 'password', autocomplete='current-password', error='Поточний пароль неправильний.' if pw == 'err' else '')}
      {field('Новий пароль', 'new', 'password', autocomplete='new-password')}
      {alert('Пароль змінено. Інші сеанси завершено.', 'success') if pw == 'ok' else ''}
      <div><button class="btn btn-primary" type="submit">Змінити пароль</button></div>
    </form>
  </section>
  <section class="card settings-card" aria-labelledby="em-h">
    <div class="settings-card-head"><h2 id="em-h">Змінити електронну пошту</h2><p class="muted small">Поточна пошта: <b>olena@example.com</b></p></div>
    <form class="form-stack" action="account.html">
      {field('Нова електронна пошта', 'newmail', 'email', autocomplete='email', error='Ця пошта вже використовується.' if em == 'err' else '')}
      {alert('Підтвердіть зміну за посиланням у листі на нову адресу. Якщо листа немає кілька хвилин, перевірте спам і запросіть зміну ще раз.', 'success') if em == 'ok' else ''}
      <div><button class="btn btn-secondary" type="submit">Змінити пошту</button></div>
    </form>
  </section>
  <section class="card settings-card" aria-labelledby="tfa-h">
    <div class="settings-card-head"><h2 id="tfa-h">Двофакторна автентифікація</h2></div>
    {tfa}
  </section>
</div>'''
    setup = f'''<p class="muted">Відскануйте цей QR-код застосунком-автентифікатором або введіть секрет вручну.</p>
    <div class="qr" role="img" aria-label="QR-код для двофакторної автентифікації"></div>
    {field('Секрет для ручного налаштування', 'secret', textarea=True, readonly=True, required=False, value='JBSWY3DPEHPK3PXP')}
    <form class="form-stack" action="account--2fa-codes.html">{field('Код автентифікатора або резервний код', 'tfacode', inputmode='numeric', autocomplete='one-time-code')}
    <div class="actions"><button class="btn btn-primary" type="submit">Підтвердити 2FA</button><a class="btn btn-secondary" href="account.html">Скасувати</a></div></form>'''
    codes = ''.join(f'<li>{c}</li>' for c in ['7f3k-2m9q', 'p8x4-d1za', 'c6v0-r5ty', 'n2b8-h7we', 'q9s3-k4lu', 'z5m1-j8fo', 'e4w7-t2gi', 'u1r6-y9pa', 'h3n5-x0sd', 'b8c2-v6kl'])
    recovery = f'''<p><b>2FA увімкнено.</b> Збережіть ці резервні коди: вдруге їх не буде показано.</p>
    <ol class="codes">{codes}</ol>
    <div class="actions"><button class="btn btn-secondary" type="button">Скопіювати коди</button><a class="btn btn-primary" href="account--2fa-on.html">Готово</a></div>'''
    enabled = f'''<p class="callout callout-success" role="status">{ICON['check']}2FA увімкнено.</p>
    <form class="sub-form" action="account--2fa-codes.html"><h3>Резервні коди</h3><p class="muted small">Нові коди замінять попередні.</p>
      {field('Код автентифікатора або резервний код', 'regen', inputmode='numeric', autocomplete='one-time-code')}
      <div><button class="btn btn-secondary" type="submit">Отримати нові резервні коди</button></div></form>
    <form class="sub-form" action="account.html"><h3>Вимкнути 2FA</h3>
      {field('Поточний пароль', 'dpw', 'password', autocomplete='current-password')}
      {field('Код автентифікатора або резервний код', 'dcode', inputmode='numeric', autocomplete='one-time-code')}
      <div><button class="btn btn-danger" type="submit">Вимкнути 2FA</button></div></form>'''
    unknown = f'''{alert('Стан 2FA міг змінитися. Оновіть сторінку, щоб побачити поточний.', 'warning')}<div><a class="btn btn-secondary" href="account.html">Оновити сторінку</a></div>'''
    screen('client/account', 'Налаштування акаунта', [
        ('', '2FA вимкнено', account()),
        ('saved', 'Пароль і пошту змінено', account('ok', 'ok')),
        ('errors', 'Помилки форм', account('err', 'err')),
        ('2fa-setup', '2FA: налаштування', account(tfa=setup)),
        ('2fa-codes', '2FA: резервні коди', account(tfa=recovery)),
        ('2fa-on', '2FA увімкнено', account(tfa=enabled)),
        ('2fa-unknown', '2FA: стан невідомий', account(tfa=unknown)),
    ], viewer='student', title='Налаштування акаунта')

    # ------------------------------------------------------------ global states
    hint = 'Можливо, посилання застаріло або сторінку перенесли.'
    toast = '<div class="toast" role="status">' + ICON['info'] + '<p>Сеанс у браузері завершено, але сервер не підтвердив вихід. Спробуйте ще раз пізніше.</p><button class="icon-btn icon-btn-plain" type="button" aria-label="Закрити">' + ICON['x'] + '</button></div>'
    screen('client/not-found', 'Сторінка не знайдена та помилки', [
        ('', '404 · гість', status_page('', 'Сторінку не знайдено', hint, '<a class="btn btn-primary" href="catalog.html">Перейти до каталогу</a><a class="btn btn-secondary" href="home.html">На головну</a>', label='404'), {'title': 'Сторінку не знайдено'}),
        ('signed-in', '404 · студент', status_page('', 'Сторінку не знайдено', hint, '<a class="btn btn-primary" href="../learn/my-learning.html">Моє навчання</a><a class="btn btn-secondary" href="catalog.html">Каталог</a>', label='404'), {'viewer': 'student', 'title': 'Сторінку не знайдено — CourseForge'}),
        ('admin-path', '404 · шлях /admin', status_page('', 'Сторінку не знайдено', hint, '<a class="btn btn-primary" href="../admin/courses.html">Повернутися до адміністрування</a>', label='404'), {'viewer': 'student', 'title': 'Сторінку не знайдено — CourseForge'}),
        ('error', 'Помилка сторінки', status_page('', 'Не вдалося відкрити сторінку', 'Оновіть сторінку, щоб спробувати ще раз.', '<a class="btn btn-primary" href="not-found--error.html">Спробувати ще раз</a><a class="btn btn-secondary" href="home.html">На головну</a>', alert=True)),
        ('session-pending', 'Перевіряємо сеанс', skeleton('Перевіряємо сеанс', 3, h1='Перевіряємо сеанс')),
        ('session-failed', 'Сеанс не перевірено', error_state('Не вдалося перевірити сеанс', 'Оновіть сторінку або спробуйте ще раз.', '<a class="btn btn-secondary" href="not-found--session-failed.html">Спробувати ще раз</a>', h='h1')),
        ('signout-failed', 'Вихід не підтверджено', status_page('', 'Сторінку не знайдено', hint, '<a class="btn btn-primary" href="catalog.html">Перейти до каталогу</a>', label='404'), {'after_main': toast}),
    ], title='Сторінку не знайдено')
