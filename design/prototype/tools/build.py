#!/usr/bin/env python3
"""Writes the static prototype pages (DP4).

The committed .html files are the deliverable and open directly from disk; this script only keeps
the shared shell, the state switcher and repeated components identical across ~100 pages.
Run: python3 design/prototype/tools/build.py  (Python 3.9+, standard library only).
Sources: tools/src/*.main.html (hand-written page bodies) and the page table below.
Content and copy follow SCREENS.md; names, courses and numbers are demo data.
"""
from __future__ import annotations

import html
import pathlib
import sys
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'tools' / 'src'
sys.path.insert(0, str(ROOT / 'tools'))
PAGES: list[dict] = []  # every written page, for the map

THEME_BTN = ("<button type=\"button\" onclick=\"var r=document.documentElement;"
             "r.dataset.theme=r.dataset.theme==='dark'?'light':'dark';\">Світла / темна</button>")
ICON = {
    'menu': '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    'check': '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    'x': '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    'alert': '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg>',
    'info': '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.01"/></svg>',
    'search': '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>',
    'lock': '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>',
    'mail': '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/></svg>',
    'book': '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H20v14H5.5A1.5 1.5 0 0 0 4 19.5z M4 19.5A1.5 1.5 0 0 0 5.5 21H20"/></svg>',
}


def esc(s: str) -> str:
    return html.escape(s, quote=True)


def rel(frm: str, to: str) -> str:
    """Relative link from page path `frm` (e.g. 'client/x.html') to `to` ('learn/y.html#a')."""
    depth = frm.count('/')
    return '../' * depth + to


# ---------------------------------------------------------------- client shell
USERS = {
    'guest': None,
    'student': ('Олена Ковальчук', 'ОК'),
    'instructor': ('Віктор Коваленко', 'ВК'),
    'admin': ('Ірина Адмін', 'ІА'),
}


def client_header(path: str, viewer: str, current: str, shell_state: str = '') -> str:
    L = lambda p: rel(path, p)
    nav = [('client/catalog.html', 'Каталог', 'catalog')]
    if viewer != 'guest':
        nav.append(('learn/my-learning.html', 'Моє навчання', 'learn'))
    nav_html = ''.join(
        f'<a href="{L(h)}"{" aria-current=\"page\"" if key == current else ""}>{t}</a>' for h, t, key in nav)
    lang = ('<fieldset class="lang-switch"><legend>Language / Мова</legend>'
            '<button type="button" aria-pressed="true">UA</button><button type="button" aria-pressed="false" disabled title="Англійська версія не входить у прототип">EN</button></fieldset>')
    if viewer == 'guest' and path.startswith('client/login'):
        # audit Р-015: the sign-in page itself carries no second «Увійти» in the header
        ident = ident_menu = beside = ''
    elif viewer == 'guest':
        ident = f'<a class="btn btn-primary" href="{L("client/login.html")}">Увійти</a>'
        ident_menu = f'<a class="btn btn-primary btn-block" href="{L("client/login.html")}">Увійти</a>'
        beside = f'<a class="btn btn-quiet compact-login" href="{L("client/login.html")}">Увійти</a>'
    else:
        name = USERS[viewer][0]
        extra = ''
        if viewer == 'admin':
            extra = f'<a class="btn btn-quiet" href="{L("admin/courses.html")}">В адмінку</a>'
        if viewer == 'instructor':
            extra = f'<a class="btn btn-quiet" href="{L("teach/workspace--index.html")}">Кабінет викладача</a>'
        out_btn = (f'<button class="btn btn-quiet signout" type="button" disabled><span class="spinner" aria-hidden="true"></span>Виходимо…</button>'
                   if shell_state == 'signing-out' else f'<a class="btn btn-quiet signout" href="{L("client/shell--signing-out.html")}">Вийти</a>')
        ident = (f'<span class="identity-name">{name}</span>'
                 f'<a class="btn btn-quiet" href="{L("client/account.html")}">Акаунт</a>{extra}' + out_btn)
        ident_menu = (f'<span class="identity-name">{name}</span>'
                      f'<a class="btn btn-secondary" href="{L("client/account.html")}">Акаунт</a>'
                      + extra.replace('btn-quiet', 'btn-secondary')
                      + out_btn.replace('btn-quiet', 'btn-secondary'))
        beside = ''
    return f'''<header class="site-header">
  <div class="shell header-row">
    <a class="wordmark" href="{L('client/home.html')}" aria-label="CourseForge — головна"><span class="wordmark-mark" aria-hidden="true">&lt;/&gt;</span><span>CourseForge</span></a>
    <nav class="primary-nav header-wide" aria-label="Основна навігація">{nav_html}</nav>
    <div class="header-end header-wide">{ident}{lang}</div>
    {beside}
    <button class="btn btn-secondary header-menu" type="button" aria-haspopup="dialog" onclick="document.getElementById('menu-card').showModal()">{ICON['menu']}Меню</button>
    <dialog class="dialog card menu-card" id="menu-card" aria-labelledby="menu-card-title">
      <div class="menu-card-head"><h2 id="menu-card-title">Меню</h2><button class="btn btn-secondary" type="button" onclick="this.closest('dialog').close()">Закрити меню</button></div>
      <nav aria-label="Основна навігація">{nav_html}</nav>
      {ident_menu}
      {lang}
    </dialog>
  </div>
</header>'''


def client_footer(path: str, viewer: str) -> str:
    L = lambda p: rel(path, p)
    learn = f'<a href="{L("learn/my-learning.html")}">Моє навчання</a>' if viewer != 'guest' else ''
    return f'''<footer class="site-footer">
  <div class="shell footer-row">
    <div class="footer-brand">
      <a class="wordmark" href="{L('client/home.html')}"><span class="wordmark-mark" aria-hidden="true">&lt;/&gt;</span>CourseForge</a>
      <p>Знання, які стають практикою.</p>
    </div>
    <nav class="footer-nav" aria-label="Навчання"><strong>Навчання</strong><a href="{L('client/catalog.html')}">Каталог</a>{learn}</nav>
  </div>
</footer>'''


def banner_unverified() -> str:
    return f'''<div class="shell">
  <aside class="banner" aria-label="Підтвердження пошти">
    {ICON['mail']}
    <p>Підтвердіть пошту, щоб отримати доступ до відтворення уроків.</p>
    <span class="banner-actions"><button class="btn btn-secondary" type="button">Надіслати лист знову</button><button class="btn btn-quiet" type="button">Закрити</button></span>
  </aside>
</div>'''


SIGNOUT_FAILURE = 'Сеанс у браузері завершено, але сервер не підтвердив вихід. Спробуйте ще раз пізніше.'
SIGNOUT_HOME = {'admin': 'admin/shell--signing-out.html', 'teach': 'teach/shell--signing-out.html', 'client': 'client/shell--signing-out.html'}


def signout_failed_block(path: str) -> str:
    """Audit Р-003 (proposal): until the server confirms sign-out the identity stays signed in; the failure is a
    stable block whose retry goes through the «Виходимо…» state to the outcome."""
    area = path.split('/')[0]
    return (f'<div class="callout callout-warning signout-failed" role="alert">{ICON["alert"]}<div class="stack-sm">'
            '<p><b>Вихід не підтверджено</b></p><p>Сервер не підтвердив вихід, тому на цьому пристрої ви ще в системі. Спробуйте вийти ще раз.</p>'
            f'<a class="btn btn-secondary" href="{rel(path, SIGNOUT_HOME.get(area, SIGNOUT_HOME["client"]))}">Спробувати вийти ще раз</a></div></div>'
            '<p class="proto-note muted small">Прототип: пропозиція аудиту Р-003: у продукті сеанс у браузері вже завершено — шапка гостьова, '
            f'а сповіщення «{SIGNOUT_FAILURE}» зникає без кнопки повтору (SCREENS, оболонка, п. 5). '
            'Тут шапка лишається «увійшли», доки сервер не підтвердить вихід, а повтор веде через «Виходимо…».</p>')


def signing_out_note(path: str) -> str:
    """The pending sign-out leads to its two outcomes (Р-003 sequence)."""
    area = path.split('/')[0]
    failed = f'{area}/shell--signout-failed.html' if area in ('admin', 'teach') else 'client/shell--signout-failed.html'
    return (f'<p class="proto-note muted small signing-out-note">Прототип: результат «Виходимо…» — '
            f'<a href="{rel(path, "client/home.html")}">вихід підтверджено (головна для гостя)</a> або '
            f'<a href="{rel(path, failed)}">вихід не підтверджено</a>.</p>')


def proto_bar(path: str, screen: str, states: list[tuple[str, str]], current_file: str, dark_only: bool = False) -> str:
    links = ''.join(
        f'<a href="{pathlib.PurePosixPath(f).name}"{" aria-current=\"page\"" if f == current_file else ""}>{esc(lbl)}</a>'
        for f, lbl in states)
    nav = f'<nav aria-label="Стани екрана">{links}</nav>' if len(states) > 1 else ''
    return f'''<div class="proto-bar" role="region" aria-label="Прототип">
  <strong>Прототип · демо-дані</strong>
  <a href="{rel(path, 'index.html')}">← Карта екранів</a>
  <span class="proto-screen">{esc(screen)}</span>
  {nav}
  {'<span class="muted">Лише темна тема</span>' if dark_only else THEME_BTN}
</div>'''


def write(path: str, title: str, body: str, *, screen: str, states: list[tuple[str, str]],
          surface: str = 'client', viewer: str = 'guest', current: str = '', banner: bool = False,
          after_main: str = '', area: str = 'client', group: str = '', description: str = '',
          shell_state: str = '') -> None:
    """shell_state: '' | 'signing-out' (the shell's «Вийти» shows its pending label) | 'signout-failed'
    (the shell shows the sign-out failure toast)."""
    css = rel(path, 'styles/prototype.css')
    # Р-003: every page of a screen names the sign-out failure state the same way
    states = [(f, 'Вихід не підтверджено (пропозиція: сеанс ще активний)' if f.endswith('--signout-failed.html') else l) for f, l in states]
    if shell_state == 'signout-failed' or 'сервер не підтвердив вихід' in after_main:
        # Р-003: the identity stays signed in until the server confirms; back-office pages keep their own shell
        after_main = re.sub(r'<div class="toast" role="status">.*?</div>', '', after_main, flags=re.S)
        area_dir = path.split('/')[0]
        if area_dir in ('admin', 'teach'):
            surface, viewer, current, body = 'admin', ('admin' if area_dir == 'admin' else 'instructor'), '', ''
        elif viewer == 'guest':
            viewer = 'student'
        body = signout_failed_block(path) + '\n' + body
        shell_state = ''
    if shell_state == 'signing-out':
        body = body + '\n' + signing_out_note(path)
    if path.startswith('client/login') and viewer == 'guest':
        body = ('<p class="proto-note muted small">Прототип: пропозиція аудиту Р-015: у продукті шапка гостя має «Увійти» і на сторінці входу '
                '(SCREENS, оболонка, п. 2–3); тут другого «Увійти» в шапці немає.</p>\n' + body)
    if surface == 'client':
        chrome_top = client_header(path, viewer, current, shell_state) + (banner_unverified() if banner else '')
        main = f'<main id="main" class="site-main shell page-container" tabindex="-1">\n{body}\n</main>'
        chrome_bottom = client_footer(path, viewer)
        html_attr = ''
        body_cls = ''
    else:
        chrome_top, main, chrome_bottom = admin_shell(path, viewer, current, body, shell_state)
        html_attr = ' data-theme="dark" data-surface="admin"'
        body_cls = ' class="admin-body"'
    # an open dialog makes the rest of the page inert, as the modal does in the product
    inert = ''  # showModal() makes the page behind an open dialog inert
    page_part = f'<div class="page-part"{inert}>\n{chrome_top}\n{main}\n{chrome_bottom}\n</div>'
    page = f'''<!doctype html>
<html lang="uk"{html_attr}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>{f'{chr(10)}<meta name="description" content="{esc(description)}">' if description else ''}
<link rel="stylesheet" href="{css}">
</head>
<body{body_cls}>
<a class="skip-link" href="#main">До основного вмісту</a>
{proto_bar(path, screen, states, path, surface != 'client')}
{page_part}
{after_main}
</body>
</html>
'''
    out = ROOT / path
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(page)
    PAGES.append({'path': path, 'screen': screen, 'state': dict(states).get(path, ''), 'area': area, 'group': group or screen})


def screen(base: str, screen_name: str, variants: list, title: str = '', **kw) -> None:
    """variants: (suffix or '', state label, body[, overrides]). Writes base.html and base--suffix.html."""
    from msgs import MSG  # noqa: PLC0415
    if base in MSG and not any(v[0] == 'messages' for v in variants):
        variants = list(variants) + [('messages', 'Усі повідомлення', '<div class="page-head"><h1>' + screen_name + ': повідомлення</h1></div>' + messages(MSG[base]))]
    files = [(f'{base}.html' if not v[0] else f'{base}--{v[0]}.html', v[1]) for v in variants]
    for v, (f, _) in zip(variants, files):
        extra = v[3] if len(v) > 3 else {}
        t = extra.pop('title', None) or f'{title or screen_name} — CourseForge'
        write(f, t, v[2], screen=screen_name, states=files, **{**kw, **extra})


# ---------------------------------------------------------------- components
def status_page(path, h1, hint, actions, label='', alert=False):
    role = ' role="alert"' if alert else ''
    lab = f'<p class="status-label">{label}</p>' if label else ''
    return f'''<section class="status-page"{role}>
  {lab}<h1>{h1}</h1>
  <p class="lede">{hint}</p>
  <div class="actions">{actions}</div>
</section>'''


def a_btn(path, href, text, kind='primary'):
    return f'<a class="btn btn-{kind}" href="{rel(path, href) if not href.startswith("#") else href}">{text}</a>'


def empty_state(title, text, action='', icon='book', h='h2'):
    return f'''<div class="state" role="status">
  <span class="state-icon">{ICON[icon]}</span>
  <{h}>{title}</{h}>
  <p class="muted">{text}</p>
  {action}
</div>'''


def error_state(title, text, action='', h='h2'):
    return f'''<div class="state state-error" role="alert">
  <span class="state-icon">{ICON['alert']}</span>
  <{h}>{title}</{h}>
  <p class="muted">{text}</p>
  {action}
</div>'''


def skeleton(label, lines=3, h1=''):
    bars = ''.join(f'<span class="skeleton" style="inline-size:{w}%"></span>' for w in (90, 70, 80, 60, 75, 85, 65)[:lines])
    head = f'<h1 class="sr-only">{h1}</h1>' if h1 else ''
    return f'{head}<div class="skeleton-block" role="status" aria-busy="true"><span class="sr-only">{label}</span>{bars}<p class="muted small" aria-hidden="true">{label}</p></div>'


def field(label, fid, typ='text', *, placeholder='', hint='', error='', value='', required=True,
          readonly=False, textarea=False, autocomplete='', inputmode='', maxlength=''):
    desc = []
    hint_html = ''
    if hint:
        hint_html = f'<p class="field-hint" id="{fid}-hint">{hint}</p>'
        desc.append(f'{fid}-hint')
    err_html = ''
    if error:
        err_html = f'<p class="field-error" id="{fid}-err">{ICON["alert"]}{error}</p>'
        desc.append(f'{fid}-err')
    attrs = f' id="{fid}"'  # no name: the static prototype never submits typed values (passwords stay out of URLs)
    if placeholder:
        attrs += f' placeholder="{placeholder}"'
    if required:
        attrs += ' required'
    if readonly:
        attrs += ' readonly'
    if autocomplete:
        attrs += f' autocomplete="{autocomplete}"'
    if inputmode:
        attrs += f' inputmode="{inputmode}"'
    if maxlength:
        attrs += f' maxlength="{maxlength}"'
    if desc:
        attrs += f' aria-describedby="{" ".join(desc)}"'
    if error:
        attrs += ' aria-invalid="true"'
    if textarea:
        ctl = f'<textarea class="textarea"{attrs}>{value}</textarea>'
    else:
        v = f' value="{esc(value)}"' if value else ''
        ctl = f'<input class="input" type="{typ}"{attrs}{v}>'
    return f'<div class="field"><label for="{fid}">{label}</label>{ctl}{hint_html}{err_html}</div>'


def checkbox(label, fid, checked=False):
    c = ' checked' if checked else ''
    return f'<label class="checkbox" for="{fid}"><input type="checkbox" id="{fid}"{c}><span>{label}</span></label>'


def alert(text, kind='error'):
    role = 'alert' if kind == 'error' else 'status'
    icon = ICON['alert'] if kind == 'error' else (ICON['check'] if kind == 'success' else ICON['info'])
    return f'<div class="callout callout-{kind}" role="{role}">{icon}<p>{text}</p></div>'


def auth_card(eyebrow, h1, lede, inner):
    lede_html = f'<p class="muted">{lede}</p>' if lede else ''
    eyebrow_html = f'<p class="eyebrow">{eyebrow}</p>'
    if eyebrow == 'Кабінет студента':
        # audit Р-091 (owner accepted 2026-12-05): one sign-in for every role — no role eyebrow
        eyebrow_html = ''
        inner += ('<p class="proto-note muted small">Прототип: пропозиція аудиту Р-091 — у продукті над входом стоїть «Кабінет студента» '
                  '(SCREENS, вхід); вхід один для всіх ролей, тож напису ролі немає.</p>')
    return f'''<div class="auth-wrap">
  <section class="card auth-card">
    {eyebrow_html}
    <h1>{h1}</h1>
    {lede_html}
    {inner}
  </section>
</div>'''


def dialog(title, inner, labelled='dlg-title'):
    """Native modal <dialog>: focus moves into it, Esc closes it, the page behind is inert.
    Close/cancel buttons close it; this is the only script in the prototype besides the theme switch."""
    closing = ('Скасувати', 'Закрити')
    for lbl in closing:
        inner = inner.replace(f'<button class="btn btn-secondary" type="button">{lbl}</button>',
                              f'<button class="btn btn-secondary" type="button" onclick="this.closest(\'dialog\').close()">{lbl}</button>')
    return f'''<dialog class="dialog card" id="dlg" aria-labelledby="{labelled}">
  <h2 id="{labelled}">{title}</h2>
  {inner}
</dialog>
<script>(function(){{var d=document.getElementById('dlg');d.addEventListener('close',function(){{var t=document.querySelector('[data-opens-dialog]');if(t)t.focus();}});d.showModal();}})();</script>'''


def messages(groups):
    """A screen's remaining copy from SCREENS.md, shown together: each alert and each in-flight
    button label as it renders in the product. groups: [(heading, [(kind, text)])],
    kind = error | success | warning | info | pending | pending-secondary | pending-danger | announce | plain."""
    out = ['<div class="msg-sheet"><p class="muted small">Прототип: усі повідомлення й стани кнопок цього екрана з SCREENS.md, як вони виглядають у продукті. На робочих станах екрана показано по одному прикладу.</p>']
    for head, items in groups:
        rows = []
        for kind, text in items:
            if kind.startswith('pending'):
                style = {'pending': 'primary', 'pending-secondary': 'secondary', 'pending-danger': 'danger'}[kind]
                rows.append(f'<li><button class="btn btn-{style}" type="button" disabled><span class="spinner" aria-hidden="true"></span>{text}</button></li>')
            elif kind == 'announce':
                rows.append(f'<li><output class="announce" role="status">{text}</output> <span class="muted small">(оголошення для читача екрана)</span></li>')
            elif kind == 'plain':
                rows.append(f'<li><p class="muted">{text}</p></li>')
            else:
                rows.append('<li>' + alert(text, kind) + '</li>')
        out.append(f'<section class="msg-group"><h2>{head}</h2><ul class="msg-list">{"".join(rows)}</ul></section>')
    out.append('</div>')
    return ''.join(out)


def load_src(name: str) -> str:
    return (SRC / f'{name}.main.html').read_text()


# ---------------------------------------------------------------- admin / teach shell (dark-only)
ADMIN_ICONS = {
    'courses': '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H20v14H5.5A1.5 1.5 0 0 0 4 19.5z M4 19.5A1.5 1.5 0 0 0 5.5 21H20"/>',
    'analytics': '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    'learners': '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.5A6.5 6.5 0 0 1 21.5 20"/>',
    'users': '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    'reports': '<path d="M5 21V4h11l-1.5 4L16 12H5"/>',
    'refunds': '<path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v10M9.5 9.5h4a1.75 1.75 0 0 1 0 3.5h-3a1.75 1.75 0 0 0 0 3.5h4"/>',
    'moderation': '<path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/>',
}


def admin_nav(path, viewer, current):
    L = lambda p: rel(path, p)
    teach = path.startswith('teach/')
    if teach:
        groups = [('', [('teach/workspace--index.html', 'Модерація', 'moderation', 'teach')]),
                  ('Люди', [('teach/learners.html', 'Учні', 'learners', 'teach-learners')])]
    else:
        prim = [('admin/courses.html', 'Курси', 'courses', 'courses')]
        if viewer == 'admin':
            prim.append(('admin/analytics.html', 'Аналітика', 'analytics', 'analytics'))
            groups = [('', prim), ('Люди', [('admin/learners.html', 'Учні', 'learners', 'learners'),
                                            ('admin/users.html', 'Користувачі', 'users', 'users')]),
                      ('Модерація', [('admin/reports.html', 'Скарги учасників', 'reports', 'reports'),
                                     ('admin/refunds.html', 'Повернення', 'refunds', 'refunds')])]
        else:
            # audit Р-075 (proposal): learners, reports and refunds refuse an instructor — not offered; the role's own area is
            prim = [('admin/courses--instructor.html', 'Курси', 'courses', 'courses')]  # the instructor's own course list
            groups = [('', prim), ('Кабінет викладача', [('teach/workspace--index.html', 'Модерація', 'moderation', 'teach')])]
    out = []
    for title, items in groups:
        head = f'<p class="side-group">{title}</p>' if title else ''
        links = ''.join(
            f'<a href="{L(h)}"{" aria-current=\"page\"" if key == current else ""}><svg class="icon" viewBox="0 0 24 24" aria-hidden="true">{ADMIN_ICONS[ic]}</svg>{t}</a>'
            for h, t, ic, key in items)
        out.append(f'{head}<div class="side-links">{links}</div>')
    area = 'Кабінет викладача' if teach else 'Адмінка'
    if not teach and viewer != 'admin':
        out.append('<p class="proto-note muted small side-note">Прототип: пропозиція аудиту Р-075: у продукті викладач бачить тут також «Учні», '
                   '«Скарги учасників» і «Повернення», які йому відмовляють (SCREENS, адмінка §0).</p>')
    nav = (f'<div class="side-brand"><span class="wordmark-mark" aria-hidden="true">&lt;/&gt;</span><span><b>CourseForge</b><span class="muted small">{area}</span></span></div>'
           f'<nav class="side-nav" aria-label="Основна навігація">{"".join(out)}</nav>'
           f'<a class="side-exit" href="{L("client/home.html")}"><span aria-hidden="true">←</span> На клієнт</a>')
    return nav


def admin_shell(path, viewer, current, body, shell_state=''):
    teach = path.startswith('teach/')
    title = 'Кабінет викладача' if teach else 'Адміністрування'
    name = USERS.get(viewer, USERS['admin'])[0] if viewer != 'guest' else ''
    nav = admin_nav(path, viewer, current)
    drawer_nav = nav.replace('id="', 'id="drawer-')
    out_btn = ('<button class="btn btn-secondary" type="button" disabled><span class="spinner" aria-hidden="true"></span>Виходимо…</button>'
               if shell_state == 'signing-out' else
               f'<a class="btn btn-secondary" href="{rel(path, ("admin" if viewer == "admin" else "teach") + "/shell--signing-out.html")}">Вийти</a>')
    toast = ''
    if shell_state == 'signout-failed':
        toast = ('<div class="toast" role="status">' + ICON['info'] +
                 '<p>Сеанс у браузері завершено, але сервер не підтвердив вихід. Спробуйте ще раз пізніше.</p>'
                 '<button class="icon-btn icon-btn-plain" type="button" aria-label="Закрити" onclick="this.parentNode.remove()">' + ICON['x'] + '</button></div>')
    top = f'''<div class="admin-layout">
<aside class="side" aria-label="Бічна панель">{nav}</aside>
<div class="admin-main">
<header class="topbar">
  <button class="icon-btn icon-btn-plain drawer" type="button" aria-label="Основна навігація" aria-haspopup="dialog" onclick="document.getElementById('drawer').showModal()"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
  <dialog class="drawer-panel" id="drawer" aria-label="Основна навігація">
    <button class="btn btn-secondary drawer-close" type="button" onclick="this.closest('dialog').close()">{ICON['x']}Закрити меню</button>
    {drawer_nav}
  </dialog>
  <p class="topbar-title">{title}</p>
  <span class="identity-name">{name}</span>
  <fieldset class="lang-switch"><legend>Language / Мова</legend><button type="button" aria-pressed="true">UA</button><button type="button" aria-pressed="false" disabled title="Англійська версія не входить у прототип">EN</button></fieldset>
  {out_btn}
</header>{toast}'''
    main = f'<main id="main" class="admin-content" tabindex="-1">\n{body}\n</main>'
    bottom = '</div>\n</div>'
    return top, main, bottom


# ---------------------------------------------------------------- map
def build_index() -> None:
    groups: dict[str, dict[str, list[dict]]] = {}
    for p in PAGES:
        groups.setdefault(p['area'], {}).setdefault(p['group'], []).append(p)
    names = {'client': 'Гість і студент', 'learn': 'Навчання', 'teach': 'Викладач (/teach) — темна поверхня',
             'admin': 'Адміністратор (/admin) — темна поверхня'}
    sections = []
    for area in ('client', 'learn', 'teach', 'admin'):
        if area not in groups:
            continue
        rows = []
        for g, pages in groups[area].items():
            first = pages[0]
            states = ' · '.join(f'<a href="{p["path"]}">{esc(p["state"])}</a>' for p in pages[1:])
            rows.append(f'<li class="map-row"><a class="map-main" href="{first["path"]}">{esc(g)}</a>'
                        f'<span class="muted small">{esc(first["state"])}{" · " + states if states else ""}</span></li>')
        sections.append(f'<section class="section" aria-labelledby="g-{area}"><h2 id="g-{area}">{names[area]}</h2>'
                        f'<ul class="rule-list map-list">{"".join(rows)}</ul></section>')
    total = len(PAGES)
    (ROOT / 'index.html').write_text(f'''<!doctype html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Карта екранів — прототип CourseForge</title>
<link rel="stylesheet" href="styles/prototype.css">
</head>
<body>
<div class="proto-bar" role="region" aria-label="Прототип">
  <strong>Прототип · демо-дані</strong>
  <span>Статичний HTML + CSS, відкривається як файли. Дані вигадані.</span>
  {THEME_BTN}
</div>
<main id="main" class="site-main shell" tabindex="-1">
  <div class="flow">
    <div class="page-head measure">
      <h1>Карта екранів</h1>
      <p class="lede">Прототип CourseForge за функціональним переліком екранів (<code>SCREENS.md</code>): {total} сторінок станів. Перше посилання в рядку — основний стан екрана, далі — інші стани.</p>
    </div>
    {''.join(sections)}
  </div>
</main>
</body>
</html>
''')


# ---------------------------------------------------------------- areas
import importlib.util  # noqa: E402

for mod in ('client', 'learn', 'teach', 'admin'):
    f = ROOT / 'tools' / f'area_{mod}.py'
    if f.exists():
        spec = importlib.util.spec_from_file_location(f'area_{mod}', f)
        m = importlib.util.module_from_spec(spec)
        m.__dict__.update({k: v for k, v in globals().items() if not k.startswith('__')})
        spec.loader.exec_module(m)
        m.build()





build_index()
print(f'wrote {len(PAGES)} pages + index.html')
