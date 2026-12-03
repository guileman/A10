import sys, base64, os
from playwright.sync_api import sync_playwright
views = sys.argv[1:] or ['v=34']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    for q in views:
        pg = b.new_page(viewport={'width': 900, 'height': 560}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        pg.goto('file://' + os.path.abspath('dist/schwalbe-preview.html') + '?' + q)
        try: pg.wait_for_function('window.__done === true', timeout=120000)
        except Exception as e: print('timeout', q, errs); continue
        name = 'dist/sch_' + q.replace('=', '').replace('&', '_') + '.png'
        open(name, 'wb').write(base64.b64decode(pg.evaluate('window.__img').split(',')[1])); print(name, errs[:3]); pg.close()
    b.close()
