// Modelo 3D procedural del Schwalbe-X (concepto estilo Me 262): fuselaje de sección triangular, ala en flecha,
// dos turborreactores bajo las alas, cola cruciforme, cabina con tablero y piloto, tren triciclo y superficies
// articuladas. Usa las mismas piezas con nombre que el modelo del A-10 (A10Model las articula con la física)
// y agrega las llamas de las toberas, que crecen con el empuje de cada motor.
import {
  Group, Mesh, BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, MeshBasicMaterial, CylinderGeometry,
  SphereGeometry, BoxGeometry, ConeGeometry, LatheGeometry, TorusGeometry, Vector2, Vector3, Color, CanvasTexture, AdditiveBlending, DoubleSide, SRGBColorSpace,
} from 'three';
import { A10Model } from './articulated.js';
import { WING, NACELLE, TAIL, EYE, SCHWALBE_GEOMETRY, wingLE, wingChord, wingY, wingT } from './schwalbe.design.js';

const D2R = Math.PI / 180;

// ---------------------------------------------------------------- pintura: camuflaje (arriba moteado, abajo celeste)
function hash(x, y, z) { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const f = (t) => t * t * (3 - 2 * t), u = f(xf), v = f(yf), w = f(zf);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const TOP_A = new Color(0x4a5a3c), TOP_B = new Color(0x6b6f4e), BOTTOM = new Color(0x9fb4bf), BAND = new Color(0xd9b232), NOSE = new Color(0x2f3a2c);
/** Colorea por vértice: parte superior verde oliva con manchas, inferior celeste; banda amarilla en el fuselaje trasero. */
function paint(geo, { band = false, offset = [0, 0, 0] } = {}) {
  geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal, col = new Float32Array(p.count * 3), c = new Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + offset[0], y = p.getY(i) + offset[1], z = p.getZ(i) + offset[2], ny = n.getY(i);
    const m = vnoise(x * 0.9, y * 0.9, z * 0.9) * 0.65 + vnoise(x * 2.3, y * 2.3, z * 2.3) * 0.35;
    c.copy(m > 0.52 ? TOP_B : TOP_A);
    const under = Math.min(1, Math.max(0, (-ny - 0.05) / 0.35));
    c.lerp(BOTTOM, under);
    if (band && x < -3.05 && x > -3.65) c.copy(BAND);
    if (band && x > 4.25 && ny > -0.4) c.lerp(NOSE, 0.6);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  return geo;
}
const camo = () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.25, name: 'camo' });

/** Superficie a partir de una grilla de anillos (cada anillo = lista de [x,y,z]); cerrada en el sentido del anillo si closed. */
function gridGeometry(rings, closed = true) {
  const nr = rings.length, nc = rings[0].length, pos = [], idx = [];
  for (const r of rings) for (const v of r) pos.push(v[0], v[1], v[2]);
  const cols = closed ? nc : nc - 1;
  for (let i = 0; i < nr - 1; i++) for (let j = 0; j < cols; j++) {
    const a = i * nc + j, b = i * nc + ((j + 1) % nc), c = (i + 1) * nc + j, d = (i + 1) * nc + ((j + 1) % nc);
    idx.push(a, c, b, b, c, d);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------- fuselaje: sección triangular redondeada
// [x, yInferior, ySuperior, semiancho abajo, semiancho arriba]
const FUSE = [
  [4.66, 0.04, 0.07, 0.02, 0.02], [4.50, -0.08, 0.20, 0.17, 0.11], [4.10, -0.26, 0.36, 0.36, 0.22], [3.40, -0.47, 0.50, 0.52, 0.30],
  [2.50, -0.60, 0.58, 0.61, 0.33], [1.40, -0.66, 0.61, 0.64, 0.34], [0.20, -0.66, 0.60, 0.64, 0.33], [-1.20, -0.62, 0.54, 0.59, 0.30],
  [-2.60, -0.52, 0.47, 0.48, 0.25], [-3.90, -0.39, 0.42, 0.34, 0.19], [-5.00, -0.26, 0.38, 0.20, 0.13], [-5.80, -0.10, 0.30, 0.09, 0.07],
  [-6.25, 0.04, 0.10, 0.02, 0.02],
];
function fuselageGeometry() {
  const N = 28, rings = [];
  for (const [x, yb, yt, wb, wt] of FUSE) {
    const yc = (yb + yt) / 2, hh = (yt - yb) / 2, ring = [];
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2;                     // 0 = arriba, sentido horario visto desde adelante
      const s = Math.cos(a), side = Math.sin(a);           // s: +1 arriba, −1 abajo
      const u = (1 - s) / 2;                               // 0 arriba, 1 abajo
      const w = (wt + (wb - wt) * Math.pow(u, 0.8)) * Math.pow(Math.abs(side), 0.62) * Math.sign(side);
      const y = yc + hh * Math.sign(s) * Math.pow(Math.abs(s), 0.85);
      ring.push([x, y, w]);
    }
    rings.push(ring);
  }
  return gridGeometry(rings, true);
}

// ---------------------------------------------------------------- superficies sustentadoras (perfil NACA 00xx)
const naca = (f, t) => 5 * t * (0.2969 * Math.sqrt(f) - 0.126 * f - 0.3516 * f * f + 0.2843 * f ** 3 - 0.1015 * f ** 4);
/**
 * Panel de ala entre las estaciones s0..s1 (envergadura) y las fracciones de cuerda f0..f1.
 * sec(s) → { le:[x,y,z] (borde de ataque), chord, t, dirSpan:[...] } y la cuerda va hacia −x.
 * mirror: espejo en z (semiala izquierda). Devuelve la geometría cerrada (incluye tapas).
 */
function panelGeometry(sec, s0, s1, f0, f1, { ns = 8, nc = 14, mirror = false, vertical = false } = {}) {
  const rings = [];
  for (let i = 0; i <= ns; i++) {
    const s = s0 + (s1 - s0) * (i / ns), S = sec(s), ring = [];
    const fs = []; for (let j = 0; j <= nc; j++) { const u = j / nc; fs.push(f0 + (f1 - f0) * (0.5 - 0.5 * Math.cos(Math.PI * u))); }
    const pt = (f, sgn) => {
      const x = S.le[0] - f * S.chord, th = naca(Math.max(f, 1e-4), S.t) * S.chord * sgn;
      return vertical ? [x, S.le[1], S.le[2] + th] : [x, S.le[1] + th, S.le[2]];
    };
    for (const f of fs) ring.push(pt(f, 1));                 // extradós de f0 a f1
    for (let j = fs.length - 1; j >= 0; j--) ring.push(pt(fs[j], -1)); // intradós de vuelta
    rings.push(ring);
  }
  const g = gridGeometry(rings, true);
  // tapas en los extremos
  const pos = g.attributes.position.array, idx = Array.from(g.index.array), nring = rings[0].length;
  for (const [ri, flip] of [[0, true], [rings.length - 1, false]]) {
    const base = ri * nring;
    for (let k = 1; k < nring / 2 - 1; k++) {
      const a = base + k, b = base + k + 1, c = base + nring - 1 - k, d = base + nring - 2 - k;
      if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  }
  g.setIndex(idx);
  if (mirror) {
    for (let i = 2; i < pos.length; i += 3) pos[i] = -pos[i];
    const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    g.attributes.position.needsUpdate = true;
  }
  return g;
}
const wingSec = (s) => ({ le: [wingLE(s), wingY(s), s], chord: wingChord(s), t: wingT(s) });
const stabSec = (s) => { const T = TAIL.stab; return { le: [T.rootLE - Math.tan(T.sweepLEDeg * D2R) * s, T.y, s], chord: T.rootChord + (T.tipChord - T.rootChord) * s / T.semispan, t: T.t }; };
const finSec = (h) => { const T = TAIL.fin; return { le: [T.rootLE - Math.tan(T.sweepLEDeg * D2R) * h, T.y0 + h, 0], chord: T.rootChord + (T.tipChord - T.rootChord) * h / T.height, t: T.t }; };

/**
 * Superficie móvil: pivote en la línea de bisagra (fracción de cuerda fHinge) entre s0 y s1, con el eje en
 * userData.axis tal que un ángulo + baja el borde de fuga (o lo lleva a la derecha en el timón).
 */
function movable(name, sec, s0, s1, fHinge, mat, { mirror = false, vertical = false, flipAxis = false } = {}) {
  const geo = panelGeometry(sec, s0, s1, fHinge, 1, { ns: 4, nc: 8, mirror, vertical });
  const A = sec(s0), B = sec(s1);
  const ha = [A.le[0] - fHinge * A.chord, A.le[1], A.le[2]], hb = [B.le[0] - fHinge * B.chord, B.le[1], B.le[2]];
  if (mirror) { ha[2] = -ha[2]; hb[2] = -hb[2]; }
  const mid = [(ha[0] + hb[0]) / 2, (ha[1] + hb[1]) / 2, (ha[2] + hb[2]) / 2];
  let ax = [hb[0] - ha[0], hb[1] - ha[1], hb[2] - ha[2]]; const l = Math.hypot(...ax); ax = ax.map((v) => v / l);
  // + = borde de fuga abajo: el eje debe apuntar a +z (superficies horizontales) / +y (timón)
  if ((vertical ? ax[1] : ax[2]) < 0) ax = ax.map((v) => -v);
  if (flipAxis) ax = ax.map((v) => -v);
  geo.translate(-mid[0], -mid[1], -mid[2]);
  paint(geo, { offset: mid });
  const pivot = new Group(); pivot.name = name; pivot.position.set(mid[0], mid[1], mid[2]); pivot.userData.axis = ax;
  pivot.add(new Mesh(geo, mat));
  return pivot;
}

// ---------------------------------------------------------------- góndola del turborreactor
function nacelle(side, mats) {
  const g = new Group(); g.name = 'Nacelle' + side;
  const L = NACELLE.xFront - NACELLE.xRear;
  // perfil (radio, posición desde la toma hacia atrás)
  const prof = [[0.34, 0], [0.43, 0.06], [0.48, 0.30], [0.50, 0.9], [0.49, 1.8], [0.45, 2.6], [0.38, 3.25], [0.33, L]];
  const pts = prof.map(([r, d]) => new Vector2(r, -d));
  const lathe = new LatheGeometry(pts, 32);
  lathe.rotateZ(-Math.PI / 2); // eje de revolución (y) → x: (r, −d) → x = −d (la toma adelante, la tobera atrás)
  lathe.translate(NACELLE.xFront, 0, 0);
  const geo = lathe.toNonIndexed(); paint(geo, { offset: [0, NACELLE.y, side === 'L' ? -NACELLE.z : NACELLE.z] });
  g.add(new Mesh(geo, mats.camo));
  // toma: interior oscuro y cono (ojiva) del arrancador
  const inner = new Mesh(new CylinderGeometry(0.33, 0.33, 0.6, 24, 1, true), mats.dark); inner.rotation.z = Math.PI / 2; inner.position.x = NACELLE.xFront - 0.3; g.add(inner);
  const bullet = new Mesh(new ConeGeometry(0.17, 0.45, 20), mats.metal); bullet.rotation.z = -Math.PI / 2; bullet.position.x = NACELLE.xFront - 0.05; g.add(bullet);
  const disc = new Mesh(new CylinderGeometry(0.32, 0.32, 0.02, 24), mats.dark); disc.rotation.z = Math.PI / 2; disc.position.x = NACELLE.xFront - 0.55; g.add(disc);
  // tobera: anillo metálico y cono de escape
  const ring = new Mesh(new CylinderGeometry(0.335, 0.31, 0.16, 28, 1, true), mats.metalDark); ring.rotation.z = Math.PI / 2; ring.position.x = NACELLE.xRear + 0.04; g.add(ring);
  const cone = new Mesh(new ConeGeometry(0.15, 0.42, 20), mats.metalDark); cone.rotation.z = Math.PI / 2; cone.position.x = NACELLE.xRear + 0.02; g.add(cone);
  const glow = new Mesh(new CylinderGeometry(0.30, 0.30, 0.02, 24), mats.glow); glow.rotation.z = Math.PI / 2; glow.position.x = NACELLE.xRear + 0.15; g.add(glow);
  // pilón al ala
  const z = side === 'L' ? -NACELLE.z : NACELLE.z;
  const py = new Mesh(new BoxGeometry(1.9, 0.30, 0.10), mats.camoFlat); py.position.set(0.15, 0.40, 0); g.add(py);
  g.position.set(0, NACELLE.y, z);
  // llama: tres conos aditivos anidados (núcleo blanco azulado, cuerpo naranja, envoltura tenue)
  const flame = new Group(); flame.name = 'Flame' + side; flame.position.set(NACELLE.xRear + 0.02, 0, 0);
  const mk = (r, l, color, op) => { const m = new Mesh(new ConeGeometry(r, l, 20, 1, true), new MeshBasicMaterial({ color, transparent: true, opacity: op, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })); m.rotation.z = Math.PI / 2; m.position.x = -l / 2; m.userData.len = l; return m; };
  flame.add(mk(0.30, 4.2, 0xff7a2a, 0.45), mk(0.22, 2.8, 0xffc070, 0.6), mk(0.13, 1.6, 0xd8e8ff, 0.85));
  // diamantes de choque
  for (let i = 0; i < 4; i++) { const d = new Mesh(new SphereGeometry(0.11 - i * 0.015, 10, 8), new MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false })); d.position.x = -0.6 - i * 0.65; d.scale.set(1.6, 1, 1); d.userData.shock = i; flame.add(d); }
  g.add(flame);
  return { group: g, flame };
}

// ---------------------------------------------------------------- tren de aterrizaje
function wheel(name, r, w, mats) {
  const g = new Group(); g.name = name;
  const tire = new Mesh(new CylinderGeometry(r, r, w, 24), mats.tire); tire.rotation.x = Math.PI / 2; g.add(tire);
  const hub = new Mesh(new CylinderGeometry(r * 0.55, r * 0.55, w * 1.04, 16), mats.metal); hub.rotation.x = Math.PI / 2; g.add(hub);
  const mark = new Mesh(new BoxGeometry(r * 0.9, r * 0.12, w * 1.06), mats.metalDark); g.add(mark); // se ve girar
  return g;
}
function gearLeg(name, attach, axle, axis, wheelName, r, w, mats) {
  const pivot = new Group(); pivot.name = name; pivot.position.set(...attach); pivot.userData.axis = axis;
  const rel = [axle[0] - attach[0], axle[1] - attach[1], axle[2] - attach[2]], len = Math.hypot(...rel);
  const leg = new Mesh(new CylinderGeometry(0.06, 0.07, len, 10), mats.metal);
  leg.position.set(rel[0] / 2, rel[1] / 2, rel[2] / 2);
  leg.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(rel[0] / len, rel[1] / len, rel[2] / len));
  pivot.add(leg);
  const strut = new Mesh(new CylinderGeometry(0.085, 0.085, 0.35, 10), mats.metalDark); strut.position.set(rel[0] * 0.75, rel[1] * 0.75, rel[2] * 0.75); pivot.add(strut);
  const wh = wheel(wheelName, r, w, mats); wh.position.set(...rel); pivot.add(wh);
  return pivot;
}

// ---------------------------------------------------------------- cabina: tablero con instrumentos, butaca, palanca, piloto
function panelTexture() {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const x = cv.getContext('2d');
  x.fillStyle = '#1c1f1d'; x.fillRect(0, 0, 512, 256);
  const dial = (cx, cy, r, label, n = 10) => {
    x.fillStyle = '#060807'; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#9aa39b'; x.lineWidth = 2; x.stroke();
    x.strokeStyle = '#e8e6d8'; x.lineWidth = 1.5;
    for (let i = 0; i < n; i++) { const a = -Math.PI * 0.75 + i / (n - 1) * Math.PI * 1.5; x.beginPath(); x.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78); x.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92); x.stroke(); }
    x.strokeStyle = '#ffffff'; x.lineWidth = 2.5; const a = -0.6 + hash(cx, cy, r) * 2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72); x.stroke();
    x.fillStyle = '#c9cbbf'; x.font = '11px monospace'; x.textAlign = 'center'; x.fillText(label, cx, cy + r * 0.5);
  };
  [['VEL', 70, 70], ['ALT', 170, 70], ['HOR', 270, 70], ['RUMBO', 370, 70], ['VAR', 450, 70], ['RPM I', 90, 180], ['RPM D', 190, 180], ['T. GAS', 290, 180], ['COMB', 390, 180]]
    .forEach(([l, cx, cy]) => dial(cx, cy, 40, l));
  x.fillStyle = '#c23b22'; x.fillRect(440, 160, 46, 46); x.fillStyle = '#fff'; x.font = 'bold 12px sans-serif'; x.textAlign = 'center'; x.fillText('ARMA', 463, 188);
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; return t;
}
function cockpit(mats) {
  const g = new Group(); g.name = 'Cockpit';
  const tub = new Mesh(new BoxGeometry(1.70, 0.40, 0.50), mats.interior); tub.position.set(1.45, 0.30, 0); g.add(tub);
  const tex = panelTexture();
  const panel = new Mesh(new BoxGeometry(0.05, 0.27, 0.56), new MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.8 }));
  panel.position.set(2.16, 0.63, 0); panel.rotation.z = -0.30; g.add(panel);
  const glare = new Mesh(new BoxGeometry(0.20, 0.035, 0.58), mats.interior); glare.position.set(2.22, 0.78, 0); g.add(glare);
  // mira réflex (cristal inclinado sobre el tablero)
  const sight = new Mesh(new BoxGeometry(0.01, 0.13, 0.12), new MeshStandardMaterial({ color: 0x9fe8c0, transparent: true, opacity: 0.25, name: 'glass-sight' })); sight.position.set(2.14, 0.86, 0); sight.rotation.z = 0.45; g.add(sight);
  const seat = new Mesh(new BoxGeometry(0.45, 0.10, 0.48), mats.interior); seat.position.set(1.25, 0.32, 0); g.add(seat);
  const back = new Mesh(new BoxGeometry(0.10, 0.75, 0.48), mats.interior); back.position.set(1.02, 0.70, 0); back.rotation.z = 0.18; g.add(back);
  const stick = new Mesh(new CylinderGeometry(0.018, 0.022, 0.42, 8), mats.metalDark); stick.position.set(1.62, 0.52, 0); stick.name = 'Stick'; g.add(stick);
  const grip = new Mesh(new CylinderGeometry(0.03, 0.03, 0.12, 8), mats.dark); grip.position.set(1.62, 0.76, 0); g.add(grip);
  const thr = new Mesh(new BoxGeometry(0.30, 0.06, 0.08), mats.metalDark); thr.position.set(1.45, 0.60, -0.30); g.add(thr);
  // piloto (se oculta en primera persona)
  const pilot = new Group(); pilot.name = 'Pilot';
  const torso = new Mesh(new BoxGeometry(0.30, 0.55, 0.42), mats.suit); torso.position.set(1.18, 0.66, 0); torso.rotation.z = 0.15; pilot.add(torso);
  const head = new Mesh(new SphereGeometry(0.13, 16, 12), mats.helmet); head.position.set(EYE[0] - 0.08, EYE[1] + 0.02, 0); pilot.add(head);
  g.add(pilot);
  return g;
}
function canopy(mats) {
  const g = new Group(); g.name = 'Canopy';
  // burbuja: media elipse estirada sobre el fuselaje
  const geo = new SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  geo.scale(0.98, 0.56, 0.345); geo.translate(1.50, 0.585, 0);
  const glass = new Mesh(geo, mats.glass); g.add(glass);
  // marcos: medios aros sobre la burbuja (arco en el plano y-z)
  for (const x of [0.80, 2.32]) {
    const k = Math.sqrt(Math.max(0, 1 - ((x - 1.5) / 0.98) ** 2));
    const ring = new Mesh(new TorusGeometry(1, 0.03 / Math.max(0.25, 0.5 * k), 6, 24, Math.PI), mats.frame);
    ring.rotation.y = Math.PI / 2; ring.scale.set(1, 0.56 * k + 0.01, 0.345 * k + 0.01); ring.position.set(x, 0.585, 0);
    g.add(ring);
  }
  return g;
}

// ---------------------------------------------------------------- misil (plantilla tipo Maverick)
function missileTemplate(mats) {
  const g = new Group(); g.name = 'AGM65'; g.userData.hidden = true;
  const body = new Mesh(new CylinderGeometry(0.15, 0.15, 2.4, 16), mats.missile); body.rotation.z = Math.PI / 2; g.add(body);
  const nose = new Mesh(new SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mats.seeker); nose.rotation.z = -Math.PI / 2; nose.position.x = 1.2; g.add(nose);
  for (let i = 0; i < 4; i++) {
    const fin = new Mesh(new BoxGeometry(0.55, 0.008, 0.34), mats.missile); fin.position.set(-0.85, 0, 0); fin.rotation.x = i * Math.PI / 2 + Math.PI / 4; g.add(fin);
    const wing = new Mesh(new BoxGeometry(0.9, 0.006, 0.28), mats.missile); wing.position.set(0.15, 0, 0); wing.rotation.x = i * Math.PI / 2 + Math.PI / 4; g.add(wing);
  }
  const rail = new Mesh(new BoxGeometry(1.2, 0.10, 0.06), mats.metalDark); rail.position.set(0, 0.17, 0); g.add(rail);
  return g;
}

/** Arma el grupo raíz con todas las piezas con nombre (en el marco cuerpo, origen = CG de diseño). */
export function buildSchwalbeRoot() {
  const mats = {
    camo: camo(), camoFlat: new MeshStandardMaterial({ color: 0x4f5d40, roughness: 0.7, metalness: 0.2 }),
    dark: new MeshStandardMaterial({ color: 0x111312, roughness: 0.9 }), metal: new MeshStandardMaterial({ color: 0x8c9094, roughness: 0.35, metalness: 0.8 }),
    metalDark: new MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.45, metalness: 0.7 }), tire: new MeshStandardMaterial({ color: 0x161616, roughness: 0.95 }),
    interior: new MeshStandardMaterial({ color: 0x2f3430, roughness: 0.85 }), suit: new MeshStandardMaterial({ color: 0x5b4a36, roughness: 0.9 }), helmet: new MeshStandardMaterial({ color: 0x3b2d22, roughness: 0.7 }),
    glass: new MeshStandardMaterial({ color: 0xbfd8e6, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, name: 'glass', side: DoubleSide }),
    frame: new MeshStandardMaterial({ color: 0x46523a, roughness: 0.6, metalness: 0.3, side: DoubleSide }),
    glow: new MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0.0, blending: AdditiveBlending, depthWrite: false }),
    missile: new MeshStandardMaterial({ color: 0xc9cbc3, roughness: 0.5, metalness: 0.3 }), seeker: new MeshStandardMaterial({ color: 0x223040, roughness: 0.1, metalness: 0.6 }),
  };
  const root = new Group(); root.name = 'schwalbe';
  const add = (geo, mat, name) => { const m = new Mesh(geo, mat); if (name) m.name = name; root.add(m); return m; };
  add(paint(fuselageGeometry(), { band: true }), mats.camo, 'Fuselage');

  // ala: parte fija (entera hasta el 72 % de la cuerda; borde de fuga fijo donde no hay superficies)
  const H = 0.72, FL = [[WING.fuselageZ * 0.4, 1.55], [3.05, 4.05]], AIL = [4.15, 6.05];
  for (const mirror of [false, true]) {
    const sfx = mirror ? 'L' : 'R';
    add(paint(panelGeometry(wingSec, 0, WING.semispan, 0, H, { ns: 16, nc: 16, mirror })), mats.camo, 'Wing' + sfx);
    // borde de fuga fijo entre superficies
    for (const [a, b] of [[1.55, 3.05], [4.05, 4.15], [6.05, WING.semispan]]) add(paint(panelGeometry(wingSec, a, b, H, 1, { ns: 3, nc: 6, mirror })), mats.camo);
    root.add(movable('FlapInner' + sfx, wingSec, FL[0][0], FL[0][1], H, mats.camo, { mirror }));
    root.add(movable('FlapOuter' + sfx, wingSec, FL[1][0], FL[1][1], H, mats.camo, { mirror }));
    root.add(movable('Aileron' + sfx, wingSec, AIL[0], AIL[1], H, mats.camo, { mirror }));
    // estabilizador y timón de profundidad
    const T = TAIL.stab;
    add(paint(panelGeometry(stabSec, 0, T.semispan, 0, 1 - T.elevFrac, { ns: 6, nc: 10, mirror })), mats.camo, 'Stab' + sfx);
    root.add(movable('Elevator' + sfx, stabSec, 0.12, T.semispan, 1 - T.elevFrac, mats.camo, { mirror }));
  }
  // deriva y timón
  const F = TAIL.fin;
  add(paint(panelGeometry(finSec, -0.15, F.height, 0, 1 - F.rudderFrac, { ns: 8, nc: 12, vertical: true })), mats.camo, 'Fin');
  add(paint(panelGeometry(finSec, -0.15, 0.16, 1 - F.rudderFrac, 1, { ns: 2, nc: 6, vertical: true })), mats.camo);
  root.add(movable('RudderL', finSec, 0.16, F.height, 1 - F.rudderFrac, mats.camo, { vertical: true }));
  // góndolas con llamas
  const flames = {};
  for (const side of ['L', 'R']) { const n = nacelle(side, mats); root.add(n.group); flames[side] = n.flame; }
  // cabina, capota
  root.add(cockpit(mats)); root.add(canopy(mats));
  // cañones (4 bocas en la nariz)
  for (const [y, z] of [[0.16, -0.12], [0.16, 0.12], [0.02, -0.20], [0.02, 0.20]]) {
    const b = new Mesh(new CylinderGeometry(0.03, 0.03, 0.5, 8), mats.metalDark); b.rotation.z = Math.PI / 2; b.position.set(4.20, y, z); root.add(b);
  }
  // tren: proa se retrae hacia atrás; principales hacia adentro (al ala/fuselaje)
  const G = SCHWALBE_GEOMETRY.gear;
  root.add(gearLeg('NoseGear', G.nose.attach, G.nose.axle, [0, 0, -1], 'NoseWheel', G.nose.wheelRadius, G.nose.tireWidth, mats));
  root.add(gearLeg('MainGearL', G.mainL.attach, G.mainL.axle, [-1, 0, 0], 'MainWheelL', G.mainL.wheelRadius, G.mainL.tireWidth, mats));
  root.add(gearLeg('MainGearR', G.mainR.attach, G.mainR.axle, [1, 0, 0], 'MainWheelR', G.mainR.wheelRadius, G.mainR.tireWidth, mats));
  root.add(missileTemplate(mats));
  root.userData.flames = flames; root.userData.glow = mats.glow;
  return root;
}

/** Modelo articulado: A10Model + llamas de tobera que crecen con el empuje de cada motor. */
export class SchwalbeModel extends A10Model {
  constructor(root) {
    super(root);
    this.group.name = 'schwalbe';
    this.flames = root.userData.flames; this.glowMat = root.userData.glow;
    this.maxThrust = 65000; this._t = 0;
    this.eyeLocal.set(EYE[0], EYE[1], EYE[2]);
  }
  setFirstPerson(on) { super.setFirstPerson(on); }
  update(state, cg) {
    super.update(state, cg);
    const e = state.engine || {}, rpm = (e.rpmPct || 0) / 100;
    this._t += 0.016;
    for (const side of ['L', 'R']) {
      const f = this.flames[side]; if (!f) continue;
      const th = Math.max(0, (side === 'L' ? e.thrustLN : e.thrustRN) ?? (e.thrustN || 0) / 2) / this.maxThrust;
      const k = Math.min(1.3, th);
      f.visible = rpm > 0.4 && k > 0.02;
      const flick = 0.92 + 0.08 * Math.sin(this._t * 47 + (side === 'L' ? 0 : 2)) + 0.05 * Math.sin(this._t * 113);
      f.scale.set(0.25 + 0.85 * Math.pow(k, 0.8) * flick, 0.55 + 0.45 * k, 0.55 + 0.45 * k);
      for (const m of f.children) if (m.userData.shock !== undefined) m.visible = k > 0.55;
    }
    if (this.glowMat) this.glowMat.opacity = Math.min(0.9, 0.15 + rpm * 0.6);
    this.group.updateMatrixWorld(true);
  }
}

export function loadSchwalbeModel() { return Promise.resolve(new SchwalbeModel(buildSchwalbeRoot())); }
