// Joystick / mando por la Gamepad API: ejes con calibración (mín/centro/máx), zona muerta, curva e inversión;
// botones asignables a las acciones del teclado; detección de eje/botón; asistente de calibración.
// Sin DOM: getGamepads y storage se inyectan (se prueba en Node con mandos simulados).

export const JOY_STORAGE_KEY = 'a10.joystick.v1';

/** Funciones de eje. throttle es absoluto (0..1): la palanca de gases del HOTAS manda sobre W/S cuando se mueve. */
export const JOY_AXES = [
  { id: 'roll', label: 'Alabeo (palanca izq./der.)' },
  { id: 'pitch', label: 'Cabeceo (palanca adelante/atrás)' },
  { id: 'yaw', label: 'Pedales / guiñada (giro de la palanca)' },
  { id: 'throttle', label: 'Acelerador (palanca de gases)' },
];

/** Acciones asignables a botones (los ids son los del teclado, ver src/input/index.js). */
export const JOY_BUTTONS = [
  { id: 'gun', label: 'Cañón GAU-8 (gatillo)' },
  { id: 'missile', label: 'Disparar Maverick' },
  { id: 'lock', label: 'Fijar blanco / ciclar' },
  { id: 'unlock', label: 'Soltar blanco' },
  { id: 'speedbrake', label: 'Aerofrenos' },
  { id: 'throttleUp', label: 'Gases + (mantener)' },
  { id: 'throttleDown', label: 'Gases − (mantener)' },
  { id: 'trimPitchUp', label: 'Compensador: proa arriba' },
  { id: 'trimPitchDown', label: 'Compensador: proa abajo' },
  { id: 'cameraNext', label: 'Cambiar cámara' },
  { id: 'replay', label: 'Repetición' },
  { id: 'flaps', label: 'Flaps' },
  { id: 'gear', label: 'Tren de aterrizaje' },
  { id: 'brake', label: 'Frenos de ruedas' },
  { id: 'toggleHud', label: 'Mostrar/ocultar HUD' },
  { id: 'pause', label: 'Pausa / menú' },
];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fin = (v, d) => (Number.isFinite(+v) ? +v : d);
const expoCurve = (v, e) => (1 - e) * v + e * v * v * v;

/** Asignación por defecto según el tipo de mando. 'standard' = Xbox/PlayStation; otro = joystick/HOTAS genérico. */
export function defaultJoyConfig(pad) {
  const n = pad && pad.axes ? pad.axes.length : 4;
  const std = pad && pad.mapping === 'standard';
  const ax = (axis, invert = false, dz = 0.06, expo = 0.25) => ({ axis, invert, dz, expo });
  if (std) {
    return {
      axes: { roll: ax(0), pitch: ax(1), yaw: ax(2, false, 0.1, 0.2), throttle: ax(-1, false, 0.02, 0) },
      buttons: { gun: [7], brake: [6], missile: [0], lock: [1], unlock: [2], cameraNext: [3], speedbrake: [4], replay: [5], toggleHud: [8], pause: [9], flaps: [10], gear: [11], throttleUp: [12], throttleDown: [13], trimPitchDown: [14], trimPitchUp: [15] },
      cal: {},
    };
  }
  // joystick: X/Y = palanca; Z o deslizador = gases (adelante = −1 → invertir); giro de la palanca (Rz) = pedales
  const yawAxis = n > 5 ? 5 : n > 3 ? 3 : -1;
  return {
    axes: { roll: ax(0, false, 0.04, 0.2), pitch: ax(1, false, 0.04, 0.2), yaw: ax(yawAxis, false, 0.08, 0.2), throttle: ax(n > 2 ? 2 : -1, true, 0.02, 0) },
    buttons: { gun: [0], missile: [1], lock: [2], unlock: [3], speedbrake: [4], cameraNext: [5], replay: [6], pause: [7], trimPitchUp: [8], trimPitchDown: [9], flaps: [10], gear: [11] },
    cal: {},
  };
}

/** Normaliza un valor crudo con la calibración del eje: [mín..centro..máx] → [−1..0..1]. */
export function normalizeAxis(raw, cal) {
  const c = cal || {}, mn = fin(c.min, -1), mx = fin(c.max, 1), ce = fin(c.center, 0);
  if (raw >= ce) return mx - ce > 1e-6 ? clamp((raw - ce) / (mx - ce), 0, 1) : 0;
  return ce - mn > 1e-6 ? clamp((raw - ce) / (ce - mn), -1, 0) : 0;
}
/** Eje bipolar procesado: calibración → invertir → zona muerta (reescalada) → curva. */
export function processAxis(raw, a, cal) {
  let v = normalizeAxis(raw, cal);
  if (a.invert) v = -v;
  const z = clamp(fin(a.dz, 0), 0, 0.5), m = Math.abs(v);
  if (m <= z) return 0;
  v = Math.sign(v) * (m - z) / (1 - z);
  return clamp(expoCurve(v, clamp(fin(a.expo, 0), 0, 0.95)), -1, 1);
}
/** Eje de acelerador: [mín..máx] → [0..1] (sin centro); zona muerta en ambos extremos. */
export function processThrottle(raw, a, cal) {
  const c = cal || {}, mn = fin(c.min, -1), mx = fin(c.max, 1);
  let t = mx - mn > 1e-6 ? clamp((raw - mn) / (mx - mn), 0, 1) : 0;
  if (a.invert) t = 1 - t;
  const z = clamp(fin(a.dz, 0), 0, 0.2);
  return clamp((t - z) / (1 - 2 * z), 0, 1);
}

/**
 * createJoystick({ getGamepads, storage, now }) → controlador del joystick.
 * poll() lee el mando activo y devuelve { connected, pitch, roll, yaw, throttle|null, holds:Set, pressed:[ids] }.
 */
export function createJoystick({ getGamepads = () => [], storage = null, now = () => Date.now() } = {}) {
  let saved = {};
  try { const s = storage && storage.getItem(JOY_STORAGE_KEY); if (s) saved = JSON.parse(s) || {}; } catch { saved = {}; }
  if (!saved.devices) saved.devices = {};
  if (saved.enabled === undefined) saved.enabled = true;
  const persist = () => { try { if (storage) storage.setItem(JOY_STORAGE_KEY, JSON.stringify(saved)); } catch { /* sin almacenamiento */ } };

  let activeIndex = -1, activeId = '', cfg = null, prevButtons = [], detect = null, cal = null, lastSeen = new Set();
  const listeners = {};
  const emit = (n, ...a) => { for (const f of (listeners[n] || []).slice()) f(...a); };

  const pads = () => { let l = []; try { l = Array.from(getGamepads() || []); } catch { l = []; } return l.filter((p) => p && p.connected !== false); };
  const padByIndex = (i) => pads().find((p) => p.index === i) || null;

  function sanitizeCfg(c, pad) {
    const d = defaultJoyConfig(pad), o = { axes: {}, buttons: {}, cal: {} };
    for (const { id } of JOY_AXES) {
      const s = (c && c.axes && c.axes[id]) || {}, dd = d.axes[id];
      o.axes[id] = { axis: Number.isInteger(s.axis) ? s.axis : dd.axis, invert: s.invert !== undefined ? !!s.invert : dd.invert, dz: clamp(fin(s.dz, dd.dz), 0, 0.5), expo: clamp(fin(s.expo, dd.expo), 0, 0.95) };
    }
    const b = (c && c.buttons) || d.buttons;
    for (const { id } of JOY_BUTTONS) o.buttons[id] = Array.isArray(b[id]) ? b[id].filter((x) => Number.isInteger(x) && x >= 0).slice(0, 2) : [];
    const cl = (c && c.cal) || {};
    for (const k of Object.keys(cl)) { const v = cl[k]; if (v && [v.min, v.max, v.center].every((x) => Number.isFinite(+x))) o.cal[k] = { min: +v.min, max: +v.max, center: +v.center }; }
    return o;
  }
  function activate(pad) {
    activeIndex = pad ? pad.index : -1; activeId = pad ? pad.id : '';
    cfg = pad ? sanitizeCfg(saved.devices[pad.id], pad) : null;
    prevButtons = pad ? pad.buttons.map((b) => !!(b && (b.pressed || b.value > 0.5))) : [];
    if (pad) { saved.lastId = pad.id; persist(); }
    emit('change');
  }
  const save = () => { if (activeId && cfg) { saved.devices[activeId] = cfg; persist(); } emit('change'); };

  /** Elige el mando: el último usado si está conectado; si no, el primero. Avisa conexiones nuevas. */
  function refresh() {
    const list = pads(), ids = new Set(list.map((p) => p.index + '|' + p.id));
    for (const k of ids) if (!lastSeen.has(k)) { const [i] = k.split('|'); emit('connected', padByIndex(+i)); }
    for (const k of lastSeen) if (!ids.has(k)) emit('disconnected', k.split('|').slice(1).join('|'));
    lastSeen = ids;
    if (activeIndex >= 0 && !list.some((p) => p.index === activeIndex && p.id === activeId)) activate(null);
    if (activeIndex < 0 && list.length) activate(list.find((p) => p.id === saved.lastId) || list[0]);
    return list;
  }

  const out = { connected: false, id: '', pitch: 0, roll: 0, yaw: 0, throttle: null, holds: new Set(), pressed: [] };
  const api = {
    on(n, f) { (listeners[n] = listeners[n] || []).push(f); return () => { listeners[n] = listeners[n].filter((x) => x !== f); }; },
    get enabled() { return saved.enabled; },
    setEnabled(b) { saved.enabled = !!b; persist(); emit('change'); },
    list() { return refresh().map((p) => ({ index: p.index, id: p.id, mapping: p.mapping, axes: p.axes.length, buttons: p.buttons.length })); },
    get active() { const p = padByIndex(activeIndex); return p ? { index: p.index, id: p.id, mapping: p.mapping, axes: p.axes.length, buttons: p.buttons.length } : null; },
    select(index) { const p = padByIndex(index); if (p) activate(p); },
    getConfig() { return cfg ? JSON.parse(JSON.stringify(cfg)) : null; },
    setAxis(fn, patch) { if (!cfg || !cfg.axes[fn]) return; Object.assign(cfg.axes[fn], patch); cfg = sanitizeCfg(cfg, padByIndex(activeIndex)); save(); },
    setButton(action, buttons) {
      if (!cfg || !(action in cfg.buttons)) return [];
      const list = (Array.isArray(buttons) ? buttons : [buttons]).filter((x) => Number.isInteger(x) && x >= 0);
      const displaced = [];
      for (const k of Object.keys(cfg.buttons)) { if (k === action) continue; const n0 = cfg.buttons[k].length; cfg.buttons[k] = cfg.buttons[k].filter((b) => !list.includes(b)); if (cfg.buttons[k].length !== n0) displaced.push(k); }
      cfg.buttons[action] = list.slice(0, 2); save();
      return displaced;
    },
    resetDevice() { if (!activeId) return; delete saved.devices[activeId]; cfg = sanitizeCfg(null, padByIndex(activeIndex)); save(); },
    clearCalibration() { if (cfg) { cfg.cal = {}; save(); } },

    /** Lectura cruda del mando activo (para la pantalla de diagnóstico). */
    raw() {
      const p = padByIndex(activeIndex);
      return p ? { axes: p.axes.map((v) => fin(v, 0)), buttons: p.buttons.map((b) => ({ pressed: !!(b && (b.pressed || b.value > 0.5)), value: fin(b && b.value, 0) })) } : null;
    },
    /** Valor procesado de una función de eje (−1..1; acelerador 0..1) o null si no está asignada. */
    value(fn, rawAxes) {
      if (!cfg) return null;
      const a = cfg.axes[fn]; if (!a || a.axis < 0) return null;
      const r = rawAxes || (this.raw() || {}).axes; if (!r || a.axis >= r.length) return null;
      return fn === 'throttle' ? processThrottle(r[a.axis], a, cfg.cal[a.axis]) : processAxis(r[a.axis], a, cfg.cal[a.axis]);
    },

    // ---- detección (pantalla de configuración) ----
    /** Espera a que se mueva un eje (> 0,5 desde el reposo) y lo asigna a fn. cb(axisIndex). */
    detectAxis(fn, cb) { const r = this.raw(); detect = r ? { kind: 'axis', fn, base: r.axes.slice(), cb, t0: now() } : null; return () => { detect = null; }; },
    /** Espera a que se pulse un botón y lo asigna a la acción. cb(buttonIndex, displaced). */
    detectButton(action, cb) { const r = this.raw(); detect = r ? { kind: 'button', action, base: r.buttons.map((b) => b.pressed), cb, t0: now() } : null; return () => { detect = null; }; },
    get detecting() { return detect ? (detect.kind === 'axis' ? detect.fn : detect.action) : null; },

    // ---- asistente de calibración ----
    /** Paso 1: mover todos los ejes a sus topes (se registran mín/máx). Paso 2: soltar al centro (se registra el centro). */
    calibrationStart() { const r = this.raw(); if (!r) return false; cal = { phase: 'range', min: r.axes.slice(), max: r.axes.slice(), recent: [] }; emit('calibration', cal.phase); return true; },
    calibrationNext() {
      if (!cal) return;
      if (cal.phase === 'range') { cal.phase = 'center'; cal.recent = []; emit('calibration', cal.phase); return; }
      if (cal.phase === 'center' && cfg) {
        // centro = promedio de las últimas lecturas (≈ 0,25 s), no de todo el paso: la palanca tarda en volver al centro
        const r = this.raw(), rec = cal.recent.length ? cal.recent : (r ? [r.axes.slice()] : []);
        const center = rec.length ? rec[0].map((_, i) => rec.reduce((a, x) => a + x[i], 0) / rec.length) : [];
        const o = {};
        cal.min.forEach((mn, i) => {
          const mx = cal.max[i];
          if (mx - mn < 0.2) return;                         // eje que no se movió: no se calibra
          o[i] = { min: mn, max: mx, center: clamp(center[i], mn, mx) };
        });
        cfg.cal = o; cal = null; save(); emit('calibration', 'done');
      }
    },
    calibrationCancel() { cal = null; emit('calibration', 'cancel'); },
    get calibration() { return cal ? { phase: cal.phase, min: cal.min.slice(), max: cal.max.slice() } : null; },

    /** Lee el mando: ejes procesados, botones mantenidos (holds) y pulsaciones nuevas (pressed). */
    poll() {
      refresh();
      out.pressed = []; out.holds = new Set();
      const p = padByIndex(activeIndex);
      out.connected = !!p; out.id = p ? p.id : '';
      out.pitch = out.roll = out.yaw = 0; out.throttle = null;
      if (!p || !cfg) { prevButtons = []; return out; }
      const axes = p.axes.map((v) => fin(v, 0));
      const btn = p.buttons.map((b) => !!(b && (b.pressed || b.value > 0.5)));
      if (cal) {
        if (cal.phase === 'range') axes.forEach((v, i) => { if (v < cal.min[i]) cal.min[i] = v; if (v > cal.max[i]) cal.max[i] = v; });
        else { cal.recent.push(axes.slice()); if (cal.recent.length > 15) cal.recent.shift(); }
      }
      if (detect) {
        if (detect.kind === 'axis') {
          let best = -1, bd = 0.5;
          axes.forEach((v, i) => { const d = Math.abs(v - (detect.base[i] || 0)); if (d > bd) { bd = d; best = i; } });
          if (best >= 0) { const d = detect; detect = null; this.setAxis(d.fn, { axis: best }); d.cb && d.cb(best); }
        } else {
          const i = btn.findIndex((b, k) => b && !detect.base[k]);
          if (i >= 0) { const d = detect; detect = null; const disp = this.setButton(d.action, [i]); d.cb && d.cb(i, disp); prevButtons = btn; return out; }
          btn.forEach((b, k) => { if (!b) detect.base[k] = false; });
        }
      }
      if (saved.enabled && !detect && !cal) {
        out.roll = this.value('roll', axes) || 0;
        out.pitch = this.value('pitch', axes) || 0;
        out.yaw = this.value('yaw', axes) || 0;
        out.throttle = this.value('throttle', axes);
        for (const id of Object.keys(cfg.buttons)) {
          for (const b of cfg.buttons[id]) {
            if (btn[b]) out.holds.add(id);
            if (btn[b] && !prevButtons[b]) out.pressed.push(id);
          }
        }
      }
      prevButtons = btn;
      return out;
    },
  };
  return api;
}
