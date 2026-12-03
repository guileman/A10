import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { buildSchwalbeRoot, SchwalbeModel } from '../../src/aircraft/schwalbemodel.js';

const base = (o = {}) => ({ pos: [0, 0, 0], quat: [0, 0, 0, 1], controlSurfaces: {}, gear: { extension: 1, units: [] }, engine: { rpmPct: 60, thrustLN: 0, thrustRN: 0 }, ...o });
const worldOf = (obj, local) => { obj.updateWorldMatrix(true, true); return new Vector3(...local).applyMatrix4(obj.matrixWorld); };

test('modelo Schwalbe-X: piezas con nombre para la física y la cámara', () => {
  const m = new SchwalbeModel(buildSchwalbeRoot());
  for (const n of ['AileronL', 'AileronR', 'ElevatorL', 'ElevatorR', 'RudderL', 'FlapInnerL', 'FlapInnerR', 'FlapOuterL', 'FlapOuterR',
    'NoseGear', 'MainGearL', 'MainGearR', 'NoseWheel', 'MainWheelL', 'MainWheelR', 'Pilot', 'AGM65', 'NacelleL', 'NacelleR', 'FlameL', 'FlameR'])
    assert.ok(m.parts[n], 'falta ' + n);
  assert.ok(m.maverickTemplate && m.maverickTemplate.visible === false, 'plantilla del misil oculta');
  assert.deepEqual(m.eyeLocal.toArray(), [1.55, 0.98, 0]);
});

test('modelo Schwalbe-X: alerón + baja el borde de fuga, timón + lo lleva a la derecha, el tren se retrae', () => {
  const m = new SchwalbeModel(buildSchwalbeRoot());
  const te = (name) => { const p = m.parts[name]; const box = p.children[0].geometry; box.computeBoundingBox(); return worldOf(p.children[0], [box.boundingBox.min.x, 0, 0]); };
  m.update(base(), [0, 0, 0]); const a0 = te('AileronR'), r0 = te('RudderL'); const w0 = worldOf(m.parts.MainWheelL, [0, 0, 0]);
  m.update(base({ controlSurfaces: { aileronRDeg: 20, aileronLDeg: 20, rudderDeg: 20 } }), [0, 0, 0]);
  const a1 = te('AileronR'), r1 = te('RudderL');
  assert.ok(a1.y < a0.y - 0.05, 'borde de fuga del alerón abajo');
  assert.ok(r1.z > r0.z + 0.05, 'borde de fuga del timón a la derecha');
  m.update(base({ gear: { extension: 0, units: [] } }), [0, 0, 0]);
  const w1 = worldOf(m.parts.MainWheelL, [0, 0, 0]);
  assert.ok(w1.y > w0.y + 0.6, 'rueda principal sube al retraer');
  assert.ok(w1.z > w0.z, 'la principal izquierda se retrae hacia adentro');
});

test('modelo Schwalbe-X: las llamas crecen con el empuje y se apagan en ralentí', () => {
  const m = new SchwalbeModel(buildSchwalbeRoot());
  m.update(base({ engine: { rpmPct: 50, thrustLN: 500, thrustRN: 500 } }), [0, 0, 0]);
  assert.equal(m.flames.L.visible, false);
  m.update(base({ engine: { rpmPct: 90, thrustLN: 30000, thrustRN: 30000 } }), [0, 0, 0]); const s1 = m.flames.L.scale.x;
  m.update(base({ engine: { rpmPct: 100, thrustLN: 65000, thrustRN: 65000 } }), [0, 0, 0]); const s2 = m.flames.L.scale.x;
  assert.ok(m.flames.L.visible && s2 > s1 * 1.4, `largo ${s1.toFixed(2)} → ${s2.toFixed(2)}`);
});
