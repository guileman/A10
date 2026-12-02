import time
from playwright.sync_api import sync_playwright
O='tests/e2e/'
INIT = '''
window.__pad = { index: 0, id: 'Thrustmaster HOTAS Warthog (Vendor: 044f Product: 0402)', mapping: '', connected: true, timestamp: 0,
  axes: [0.03, -0.02, 0.6, 0, 0, 0.01], buttons: Array.from({length: 19}, () => ({ pressed: false, value: 0, touched: false })) };
navigator.getGamepads = () => [window.__pad];
'''
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':1280,'height':900}); ctx.add_init_script(INIT)
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
    pg.goto('file://'+__import__('os').path.abspath('dist/a10-sim.html')+''); pg.wait_for_timeout(1500)
    pg.screenshot(path=O+'j0_menu.png')
    pg.get_by_text('Joystick / mando').first.click(); pg.wait_for_timeout(600)
    # mover la palanca para ver barras en vivo
    pg.evaluate('()=>{__pad.axes[0]=0.55; __pad.axes[1]=-0.3; __pad.buttons[0].pressed=true; __pad.buttons[3].pressed=true;}'); pg.wait_for_timeout(400)
    pg.screenshot(path=O+'j1_screen.png')
    pg.screenshot(path=O+'j1_full.png', full_page=True)
    pg.evaluate('()=>{__pad.buttons[0].pressed=false; __pad.buttons[3].pressed=false;}')
    # asistente de calibración
    pg.get_by_text('Calibrar ejes').first.click(); pg.wait_for_timeout(200)
    for v in [-0.93, 0.88, -0.9, 0.95]:
        pg.evaluate(f'()=>{{__pad.axes[0]={v}; __pad.axes[1]={-v}; __pad.axes[2]={v}; __pad.axes[5]={v*0.8};}}'); pg.wait_for_timeout(150)
    pg.locator('.hz-joy-raw').scroll_into_view_if_needed(); pg.wait_for_timeout(200)
    pg.screenshot(path=O+'j2_cal.png')
    pg.get_by_text('Siguiente →').first.click(); pg.wait_for_timeout(150)
    pg.evaluate('()=>{__pad.axes[0]=0.03; __pad.axes[1]=-0.02; __pad.axes[5]=0.01;}'); pg.wait_for_timeout(1200)
    pg.get_by_text('Guardar calibración').first.click(); pg.wait_for_timeout(300)
    print('cal', pg.evaluate('()=>JSON.parse(localStorage.getItem("a10.joystick.v1")).devices[__pad.id].cal'))
    # volar con el joystick
    pg.evaluate('()=>{__pad.axes[0]=0.03; __pad.axes[1]=-0.02;}')
    pg.evaluate('''()=>{const c=window.__a10Dev.getConfig(); c.source='demo'; c.quality='bajo'; c.extentKm=2; c.camera='chase'; c.mission=Object.assign({},c.mission,{startDistanceKm:4,startAltFt:3000}); window.__a10Dev.start(c);}''')
    t=time.time()
    while time.time()-t<240:
        pg.wait_for_timeout(2000)
        if pg.evaluate('()=>!!(window.__a10&&window.__a10.frames>2)'): break
    pg.evaluate('()=>{__pad.axes[0]=-0.9; __pad.axes[2]=-0.95; __pad.buttons[0].pressed=true;}')
    pg.wait_for_timeout(9000)
    print('ctl', pg.evaluate('()=>{const c=window.__a10Dev.input.getControls();return {roll:+c.roll.toFixed(2),pitch:+c.pitch.toFixed(2),thr:c.throttle,gun:c.triggerGun,joy:c.joystick}}'))
    print('att', pg.evaluate('()=>{const s=window.__a10.sim.getState();return {roll:Math.round(s.att.rollDeg), ammo:window.__a10.weapons.ammo}}'))
    pg.screenshot(path=O+'j3_fly.png', timeout=120000)
    pg.evaluate('()=>{__pad.buttons[0].pressed=false;}')
    print('errores', errs[:5]); b.close()
