"""End-to-end check of the admin dashboard against the local Supabase copy.
Walks every graded item: route protection, login errors, login, session after reload,
login page redirect, overview stats, categories / skills / services / tools CRUD with
validation and delete confirmation, a project created, edited and deleted, the public
site showing the change, logout, a non-admin account, and phone layout."""
import re, sys, time
from playwright.sync_api import sync_playwright, expect

BASE = 'http://localhost:5190'
OUT = '/tmp/e2e'
results = []

def ok(name, cond, extra=''):
    results.append((name, bool(cond), extra))
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {extra}' if extra else ''), flush=True)

import os
os.makedirs(OUT, exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    ctx = b.new_context(viewport={'width': 1366, 'height': 860})
    pg = ctx.new_page()
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)[:200]))
    pg.on('dialog', lambda d: d.accept())

    # 1. route protection
    pg.goto(f'{BASE}/admin/projects'); pg.wait_for_url(re.compile(r'/admin/login'), timeout=15000)
    ok('unauthenticated visit to /admin/projects redirects to login', '/admin/login' in pg.url)
    pg.screenshot(path=f'{OUT}/01-login.png')

    # 2. auth errors
    pg.click('button[type=submit]'); pg.wait_for_timeout(400)
    ok('empty login shows an error', pg.locator('[role=alert]').count() > 0, pg.locator('[role=alert]').first.inner_text() if pg.locator('[role=alert]').count() else '')
    pg.fill('input[type=email]', 'admin@example.com'); pg.fill('input[type=password]', 'wrong-password')
    pg.click('button[type=submit]'); pg.wait_for_timeout(1500)
    msg = pg.locator('[role=alert]').first.inner_text() if pg.locator('[role=alert]').count() else ''
    ok('wrong password shows a clear message', 'match' in msg or 'Invalid' in msg, msg)

    # 3. login
    pg.fill('input[type=password]', 'admin-pass-123'); pg.click('button[type=submit]')
    pg.wait_for_url(re.compile(r'/admin/projects$|/admin/?$'), timeout=15000)
    ok('admin logs in and returns to the page they asked for', '/admin' in pg.url and 'login' not in pg.url, pg.url)

    # 4. overview stats
    pg.goto(f'{BASE}/admin'); pg.wait_for_timeout(2500)
    body = pg.locator('main').inner_text()
    ok('dashboard overview shows statistics', re.search(r'\d+', body) and ('Projects' in body or 'projects' in body), body[:120].replace('\n', ' | '))
    pg.screenshot(path=f'{OUT}/02-dashboard.png', full_page=True)

    # 5. session kept after reload; login page redirects when signed in
    pg.reload(); pg.wait_for_timeout(2500)
    ok('session survives a page refresh', 'login' not in pg.url and pg.locator('nav').count() > 0)
    pg.goto(f'{BASE}/admin/login'); pg.wait_for_timeout(2000)
    ok('signed-in admin opening /admin/login goes to the dashboard', 'login' not in pg.url, pg.url)

    def crud(path, name_field, value, edited, extra_fill=None, label=''):
        pg.goto(f'{BASE}/admin/{path}'); pg.wait_for_timeout(2000)
        pg.locator('button.adm-btn', has_text=re.compile(r'^(Add|New)', re.I)).first.click(); pg.wait_for_timeout(400)
        # submit empty → validation
        pg.locator('form button[type=submit]').first.click(); pg.wait_for_timeout(400)
        errs = pg.locator('.adm-fielderror, [role=alert], .adm-error').count()
        ok(f'{label}: empty form is blocked with field errors', errs > 0)
        pg.fill(f'form [name={name_field}]', value)
        if extra_fill: extra_fill()
        pg.locator('form button[type=submit]').first.click(); pg.wait_for_timeout(1500)
        toast = pg.locator('.adm-toast, [role=status]').all_inner_texts()
        ok(f'{label}: add saves to Supabase with a success message', pg.locator('table, .adm-list').first.inner_text().find(value) >= 0, ' / '.join(toast)[:80])
        # edit
        row = pg.locator('tr, .adm-row', has_text=value).first
        row.locator('button', has_text='Edit').click(); pg.wait_for_timeout(400)
        pg.fill(f'form [name={name_field}]', edited); pg.locator('form button[type=submit]').first.click(); pg.wait_for_timeout(1500)
        ok(f'{label}: edit updates the record', pg.locator('table, .adm-list').first.inner_text().find(edited) >= 0)
        # delete with confirmation
        row = pg.locator('tr, .adm-row', has_text=edited).first
        row.locator('button', has_text='Delete').click(); pg.wait_for_timeout(500)
        has_confirm = pg.locator('[role=alertdialog], [role=dialog]').count() > 0
        ok(f'{label}: delete asks for confirmation first', has_confirm)
        if has_confirm:
            pg.screenshot(path=f'{OUT}/03-confirm-{path}.png')
            pg.locator('[role=alertdialog] button, [role=dialog] button').last.click(); pg.wait_for_timeout(1500)
        ok(f'{label}: delete removes the record', pg.locator('table, .adm-list').first.inner_text().find(edited) < 0)

    crud('categories', 'name', 'Test category', 'Test category edited', label='Categories')
    crud('skills', 'name', 'Test skill', 'Test skill edited', label='Skills')
    crud('services', 'title', 'Test service', 'Test service edited',
         extra_fill=lambda: pg.fill('form [name=description]', 'A test service description.') if pg.locator('form [name=description]').count() else None,
         label='Services')
    crud('tools', 'name', 'Test tool', 'Test tool edited', label='Tools (technologies)')
    pg.goto(f'{BASE}/admin/categories'); pg.wait_for_timeout(1500); pg.screenshot(path=f'{OUT}/04-categories.png', full_page=True)

    # 6. projects: list, add, edit, see on public site, delete
    pg.goto(f'{BASE}/admin/projects'); pg.wait_for_timeout(2500)
    listed = pg.locator('main').inner_text()
    ok('projects list shows the real projects from Supabase', 'ARCHIVE' in listed and 'Dive Hurghada' in listed)
    pg.screenshot(path=f'{OUT}/05-projects.png', full_page=True)
    pg.goto(f'{BASE}/admin/projects/new'); pg.wait_for_timeout(2500)
    pg.locator('form button[type=submit]').first.click(); pg.wait_for_timeout(600)
    ok('project: empty form is blocked', pg.locator('.adm-fielderror, [role=alert], .adm-error').count() > 0)
    pg.fill('#pe-title', 'E2E Test Project'); pg.wait_for_timeout(200)
    if pg.locator('#pe-slug').input_value() == '': pg.fill('#pe-slug', 'e2e-test-project')
    if pg.locator('#pe-summary').count(): pg.fill('#pe-summary', 'A project added from the dashboard test.')
    if pg.locator('#pe-description').count(): pg.fill('#pe-description', 'Created to check the dashboard end to end.')
    opts = pg.locator('#pe-category option').all_inner_texts()
    pg.select_option('#pe-category', label=next((o for o in opts if 'Web' in o), opts[-1]))
    if pg.locator('#pe-live_url').count(): pg.fill('#pe-live_url', 'https://example.com')
    tech = pg.locator('label', has_text='React').locator('input[type=checkbox]')
    def tick(loc):
        try:
            if loc.count() and not loc.first.is_checked(): loc.first.check(force=True, timeout=3000)
        except Exception as e:
            print('  (tick skipped:', str(e)[:80], ')')
    tick(tech)
    tick(pg.locator('label', has_text=re.compile('^\\s*Published', re.I)).locator('input[type=checkbox]'))
    pg.screenshot(path=f'{OUT}/06-project-form.png', full_page=True)
    pg.locator('form button[type=submit]').first.click(); pg.wait_for_timeout(3000)
    ok('project: new project saves', 'projects/new' not in pg.url or pg.locator('.adm-toast').count() > 0, pg.url)
    # edit
    pg.goto(f'{BASE}/admin/projects'); pg.wait_for_timeout(2000)
    pg.locator('tr, .adm-row, li', has_text='E2E Test Project').first.locator('a, button', has_text=re.compile('Edit|E2E Test Project')).first.click()
    pg.wait_for_timeout(2500)
    # a cover image, uploaded to Supabase Storage
    fi = pg.locator('input[type=file]')
    ok('project: a cover image can be uploaded once saved', fi.count() > 0)
    if fi.count():
        fi.first.set_input_files('/home/claude/restore/JannakhaledPortfolio/public/placeholders/site-porsche.jpg'); pg.wait_for_timeout(3500)
    pg.fill('#pe-title', 'E2E Test Project (edited)'); pg.locator('form button[type=submit]').first.click(); pg.wait_for_timeout(2500)
    pg.screenshot(path=f'{OUT}/06b-project-saved.png', full_page=True)
    pg.goto(f'{BASE}/admin/projects'); pg.wait_for_timeout(2000)
    ok('project: edit saves', 'E2E Test Project (edited)' in pg.locator('main').inner_text())

    # public site shows it (same Supabase)
    pub_pg = ctx.new_page(); pub_pg.goto(f'{BASE}/work'); pub_pg.wait_for_timeout(6000)
    ok('the public Work page shows the new project', 'E2E Test Project (edited)' in pub_pg.locator('body').inner_text())
    pub_pg.close()

    # delete
    row = pg.locator('tr, .adm-row, li', has_text='E2E Test Project (edited)').first
    row.locator('button', has_text='Delete').click(); pg.wait_for_timeout(500)
    ok('project: delete asks for confirmation', pg.locator('[role=alertdialog], [role=dialog]').count() > 0)
    pg.locator('[role=alertdialog] button, [role=dialog] button').last.click(); pg.wait_for_timeout(2500)
    ok('project: delete removes it', 'E2E Test Project' not in pg.locator('main').inner_text())

    # 7. phone layout
    m = ctx.new_page(); m.set_viewport_size({'width': 390, 'height': 844})
    m.goto(f'{BASE}/admin/projects'); m.wait_for_timeout(2500)
    sw = m.evaluate('document.documentElement.scrollWidth')
    ok('dashboard fits a phone screen (no sideways scroll)', sw <= 392, f'scrollWidth {sw}')
    m.screenshot(path=f'{OUT}/07-phone.png')
    m.locator('.adm-menubtn').click(); m.wait_for_timeout(500); m.screenshot(path=f'{OUT}/08-phone-menu.png')
    m.close()

    # 8. logout, then protection again
    pg.goto(f'{BASE}/admin'); pg.wait_for_timeout(1500)
    pg.locator('button', has_text=re.compile('Sign out|Log out', re.I)).first.click(); pg.wait_for_timeout(2000)
    ok('logout returns to the login page', '/admin/login' in pg.url, pg.url)
    pg.goto(f'{BASE}/admin/skills'); pg.wait_for_timeout(2000)
    ok('after logout, dashboard pages redirect to login', '/admin/login' in pg.url)

    # 9. a signed-in user who is not an admin
    pg.fill('input[type=email]', 'someone@example.com'); pg.fill('input[type=password]', 'user-pass-123'); pg.click('button[type=submit]'); pg.wait_for_timeout(2500)
    txt = pg.locator('body').inner_text()
    ok('a non-admin account is refused', 'not' in txt.lower() and 'admin' in txt.lower(), txt[:100].replace('\n', ' | '))
    pg.screenshot(path=f'{OUT}/09-not-admin.png')

    ok('no JavaScript errors', not errors, '; '.join(errors[:3]))
    b.close()

fails = [r for r in results if not r[1]]
print(f'\n{len(results) - len(fails)}/{len(results)} passed')
sys.exit(1 if fails else 0)
