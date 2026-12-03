# Recorre el menú, elige el Schwalbe-X y vuela: pleno empuje, cañones, cámaras. Capturas en tests/e2e/s*.png
import time, os
from playwright.sync_api import sync_playwright
O = 'tests/e2e/'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 800}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.goto('file://' + os.path.abspath('dist/a10-sim.html')); pg.wait_for_timeout(1500)
    pg.get_by_text('Volar', exact=True).first.click(); pg.wait_for_timeout(600)
    pg.get_by_text('Schwalbe-X', exact=True).first.click(); pg.wait_for_timeout(300)
    pg.locator('h3', has_text='Avión').scroll_into_view_if_needed()
    pg.screenshot(path=O + 's0_menu.png')
    print('aircraft', pg.evaluate("()=>window.__a10Dev.getConfig().aircraft"))
    pg.evaluate('''()=>{const c=window.__a10Dev.getConfig(); c.source='demo'; c.quality='bajo'; c.extentKm=2; c.camera='chase'; c.mission=Object.assign({},c.mission,{startDistanceKm:4,startAltFt:2500,startSpeedKt:350}); window.__a10Dev.start(c);}''')
    t = time.time()
    while time.time() - t < 240:
        pg.wait_for_timeout(2000)
        if pg.evaluate('()=>!!(window.__a10&&window.__a10.frames>2)'): break
    print('avión', pg.evaluate('()=>window.__a10.aircraft.id'), 'empuje máx', pg.evaluate('()=>window.__a10.sim.p.engine.staticThrustN'))
    pg.keyboard.down('KeyW'); pg.wait_for_timeout(8000); pg.keyboard.up('KeyW')
    pg.wait_for_timeout(6000)
    print(pg.evaluate('()=>{const s=window.__a10.sim.getState();return {kias:Math.round(s.air.iasKt), mach:+s.air.machNo.toFixed(2), thrust:Math.round(s.engine.thrustN/1000)+"kN", rpm:Math.round(s.engine.rpmPct)}}'))
    pg.screenshot(path=O + 's1_chase.png', timeout=120000)
    pg.keyboard.press('KeyC'); pg.keyboard.press('KeyC'); pg.wait_for_timeout(2500)
    pg.keyboard.down('Space'); pg.wait_for_timeout(5000)
    print('modo', pg.evaluate('()=>window.__a10.rig.mode'), 'munición', pg.evaluate('()=>window.__a10.weapons.ammo'))
    pg.screenshot(path=O + 's2_pilot.png', timeout=120000)
    pg.keyboard.up('Space')
    print('errores', errs[:5]); b.close()
