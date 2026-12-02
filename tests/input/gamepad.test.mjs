import test from 'node:test';
import assert from 'node:assert/strict';
import { createJoystick, defaultJoyConfig, processAxis, processThrottle, normalizeAxis, JOY_STORAGE_KEY } from '../../src/input/gamepad.js';
import { createInput } from '../../src/input/index.js';
import { JSDOM } from 'jsdom';

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m }; };
const B = (n) => Array.from({ length: n }, () => ({ pressed: false, value: 0 }));
const hotas = () => ({ index: 0, id: 'HOTAS Warthog Joystick', mapping: '', connected: true, axes: [0, 0, 1, 0, 0, 0], buttons: B(12) });
const xbox = () => ({ index: 1, id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: B(17) });

test('valores por defecto: mando estándar (RT = cañón) y joystick genérico (acelerador en el eje 2, invertido)', () => {
  const s = defaultJoyConfig(xbox());
  assert.equal(s.axes.pitch.axis, 1); assert.equal(s.axes.throttle.axis, -1); assert.deepEqual(s.buttons.gun, [7]);
  const g = defaultJoyConfig(hotas());
  assert.equal(g.axes.throttle.axis, 2); assert.equal(g.axes.throttle.invert, true); assert.equal(g.axes.yaw.axis, 5); assert.deepEqual(g.buttons.gun, [0]);
});

test('procesado de ejes: calibración asimétrica, zona muerta reescalada, curva e inversión', () => {
  const cal = { min: -0.8, center: 0.1, max: 0.9 };
  assert.equal(normalizeAxis(0.1, cal), 0); assert.equal(normalizeAxis(0.9, cal), 1); assert.equal(normalizeAxis(-0.8, cal), -1);
  assert.ok(Math.abs(normalizeAxis(0.5, cal) - 0.5) < 1e-9);
  const a = { invert: false, dz: 0.1, expo: 0 };
  assert.equal(processAxis(0.05, a), 0, 'dentro de la zona muerta');
  assert.ok(Math.abs(processAxis(0.55, a) - 0.5) < 1e-9, 'reescala después de la zona muerta');
  assert.equal(processAxis(1, a), 1); assert.equal(processAxis(-1, { ...a, invert: true }), 1);
  assert.ok(processAxis(0.5, { invert: false, dz: 0, expo: 0.5 }) < 0.5, 'curva: más fino al centro');
  const t = { invert: true, dz: 0.02 };
  assert.equal(processThrottle(1, t), 0); assert.equal(processThrottle(-1, t), 1);
  assert.ok(Math.abs(processThrottle(0, t) - 0.5) < 1e-9);
});

test('poll: ejes, acelerador absoluto, botones mantenidos y pulsaciones nuevas; se guarda por dispositivo', () => {
  const p = hotas(), st = mem();
  const j = createJoystick({ getGamepads: () => [p], storage: st });
  let r = j.poll();
  assert.equal(r.connected, true); assert.equal(r.throttle, 0, 'eje 2 en +1 e invertido = gases al mínimo');
  p.axes[0] = 1; p.axes[1] = -1; p.axes[2] = -1; p.buttons[0].pressed = true; p.buttons[1].pressed = true;
  r = j.poll();
  assert.equal(r.roll, 1); assert.equal(r.pitch, -1, 'palanca adelante = proa abajo'); assert.equal(r.throttle, 1);
  assert.ok(r.holds.has('gun')); assert.deepEqual(r.pressed.sort(), ['gun', 'missile']);
  r = j.poll(); assert.deepEqual(r.pressed, [], 'sin flanco nuevo'); assert.ok(r.holds.has('gun'));
  j.setAxis('pitch', { invert: true });
  assert.ok(JSON.parse(st.getItem(JOY_STORAGE_KEY)).devices['HOTAS Warthog Joystick'].axes.pitch.invert);
  const j2 = createJoystick({ getGamepads: () => [p], storage: st }); j2.poll();
  assert.equal(j2.getConfig().axes.pitch.invert, true, 'la configuración persiste');
  j.setEnabled(false); r = j.poll(); assert.equal(r.roll, 0); assert.equal(r.holds.size, 0);
});

test('asistente de calibración: registra recorrido y centro; ejes quietos no se calibran', () => {
  const p = hotas(); p.axes = [0.05, -0.02, 0.9, 0, 0, 0];
  const j = createJoystick({ getGamepads: () => [p], storage: mem() }); j.poll();
  assert.ok(j.calibrationStart());
  for (const v of [-0.85, 0.3, 0.92, -0.2]) { p.axes[0] = v; p.axes[1] = -v; p.axes[2] = v; j.poll(); }
  assert.equal(j.calibration.phase, 'range'); assert.equal(j.calibration.min[0], -0.85);
  j.calibrationNext();
  for (let i = 0; i < 30; i++) { p.axes[0] = 0.9 - i * 0.05; j.poll(); }   // la palanca vuelve despacio…
  p.axes[0] = 0.04; p.axes[1] = -0.03; for (let i = 0; i < 15; i++) j.poll(); // …y queda en el centro
  j.calibrationNext();
  const cal = j.getConfig().cal;
  assert.deepEqual(Object.keys(cal).sort(), ['0', '1', '2']);
  assert.equal(cal[0].min, -0.85); assert.equal(cal[0].max, 0.92); assert.ok(Math.abs(cal[0].center - 0.04) < 1e-9);
  p.axes[0] = 0.04; assert.equal(j.poll().roll, 0, 'el centro calibrado da cero');
  p.axes[0] = 0.92; assert.equal(j.poll().roll, 1, 'el tope calibrado da 1');
});

test('detección: el eje que más se mueve y el botón recién apretado; un botón no queda en dos acciones', () => {
  const p = xbox();
  const j = createJoystick({ getGamepads: () => [p], storage: mem() }); j.poll();
  let got = null; j.detectAxis('yaw', (i) => { got = i; });
  p.axes[3] = 0.3; j.poll(); assert.equal(got, null, 'poco movimiento');
  p.axes[3] = -0.8; j.poll(); assert.equal(got, 3); assert.equal(j.getConfig().axes.yaw.axis, 3);
  let b = null, disp = null; j.detectButton('missile', (i, d) => { b = i; disp = d; });
  p.buttons[7].pressed = true; j.poll();
  assert.equal(b, 7); assert.deepEqual(disp, ['gun'], 'RT estaba en el cañón');
  assert.deepEqual(j.getConfig().buttons.gun, []); assert.deepEqual(j.getConfig().buttons.missile, [7]);
});

test('entrada: el joystick se suma a la palanca, maneja los gases y sus botones actúan como teclas', () => {
  const dom = new JSDOM('<!doctype html><body></body>');
  const input = createInput({ target: dom.window.document.body, storage: mem(), window: dom.window, document: dom.window.document });
  input.reset({ throttle: 0.5 });
  const acts = []; input.on('action', (a) => acts.push(a));
  input.applyJoystick({ connected: true, pitch: 0.4, roll: -0.6, yaw: 0.2, throttle: 0.9, holds: new Set(['gun']), pressed: ['missile', 'speedbrake'] });
  input.update(0.016);
  let c = input.getControls();
  assert.ok(Math.abs(c.pitch - 0.4) < 1e-9 && Math.abs(c.roll + 0.6) < 1e-9 && Math.abs(c.yaw - 0.2) < 1e-9);
  assert.equal(c.throttle, 0.9); assert.equal(c.triggerGun, true); assert.equal(c.speedbrake, 1); assert.equal(c.joystick, true);
  assert.deepEqual(acts, ['fireMissile', 'speedbrake']);
  input.applyJoystick({ connected: true, pitch: 0, roll: 0, yaw: 0, throttle: 0.9, holds: new Set(), pressed: [] });
  c = input.getControls(); assert.equal(c.triggerGun, false, 'soltar el gatillo');
  input.setThrottle(0.3);
  input.applyJoystick({ connected: true, pitch: 0, roll: 0, yaw: 0, throttle: 0.9, holds: new Set(), pressed: [] });
  assert.equal(input.getControls().throttle, 0.3, 'acelerador quieto: W/S siguen mandando');
  input.applyJoystick({ connected: false });
  assert.equal(input.getControls().joystick, false);
});
