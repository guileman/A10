import test from 'node:test';
import assert from 'node:assert/strict';
import { A10Sim } from '../../src/physics/index.js';
import { SCHWALBE_PARAMS, SCHWALBE_GUN } from '../../src/physics/schwalbe.params.js';
import { SCHWALBE_GEOMETRY } from '../../src/aircraft/schwalbe.design.js';
import { WeaponSystem } from '../../src/game/weapons.js';
import { a10Controls, clamp } from './a10helpers.mjs';

const mk = () => new A10Sim({ params: SCHWALBE_PARAMS, geometry: SCHWALBE_GEOMETRY, seed: 1 });

test('Schwalbe-X: empuje desmesurado (2 × 65 kN) y empuje/peso ≈ 1,8 con carga normal', () => {
  const sim = mk();
  sim.reset({ state: 'cruise', speedKt: 300, altFt: 3000, fuelKg: 2600 });
  const tw = 2 * sim.p.engine.staticThrustN / (sim.getState().massKg * 9.80665);
  assert.ok(tw > 1.6 && tw < 2.1, 'T/W ' + tw.toFixed(2));
  assert.ok(sim.p.engine.staticThrustN / 8800 > 7, 'más de 7 veces el Jumo 004');
});

test('Schwalbe-X: se equilibra en vuelo nivelado de 250 a 450 kt', () => {
  const sim = mk();
  for (const kt of [250, 350, 450]) {
    sim.reset({ state: 'cruise', speedKt: kt, altFt: 3000, gearDown: false });
    assert.ok(sim.trimInfo.ok, 'trim a ' + kt);
    assert.ok(sim.trimInfo.throttle < 0.5, 'poco gas para volar nivelado: ' + sim.trimInfo.throttle.toFixed(2));
  }
});

test('Schwalbe-X: trepa en vertical acelerando y pasa los 30 000 ft en 40 s', () => {
  const sim = mk();
  sim.reset({ state: 'cruise', speedKt: 400, altFt: 2000, gearDown: false });
  const c = a10Controls({ throttle: 1, gearDown: false });
  let maxPitch = 0;
  for (let i = 0; i < 60 * 40; i++) {
    const s = sim.getState(), ref = Math.min(85, s.t * 15);
    c.pitch = clamp(0.08 * (ref - s.att.pitchDeg) - 0.25 * s.rates.q * 57.3 / 10, -1, 1);
    c.roll = clamp(0.04 * -s.att.rollDeg - 0.08 * s.rates.p * 5.73, -1, 1);
    sim.step(1 / 60, c); maxPitch = Math.max(maxPitch, s.att.pitchDeg);
  }
  const s = sim.getState();
  assert.ok(maxPitch > 80, 'llega a la vertical');
  assert.ok(s.pos[1] / 0.3048 > 30000, 'altitud ' + (s.pos[1] / 0.3048).toFixed(0));
  assert.equal(s.flags.crashed, false);
});

test('Schwalbe-X: a pleno empuje al nivel del mar llega al muro de Mach 1 sin pasarlo', () => {
  const sim = mk();
  sim.reset({ state: 'cruise', speedKt: 350, altFt: 1000, gearDown: false });
  const c = a10Controls({ throttle: 1, gearDown: false }), h0 = sim.pos[1];
  for (let i = 0; i < 60 * 120; i++) {
    const s = sim.getState();
    c.pitch = clamp(0.002 * (h0 - s.pos[1]) - 0.04 * s.vel[1] - 0.3 * s.rates.q * 57.3 / 10, -1, 1);
    c.roll = clamp(0.06 * -s.att.rollDeg - 0.1 * s.rates.p * 5.73, -1, 1);
    sim.step(1 / 60, c);
  }
  const s = sim.getState();
  assert.ok(s.air.machNo > 0.93 && s.air.machNo < 1.05, 'Mach ' + s.air.machNo.toFixed(3));
});

test('Schwalbe-X: en tierra apoya las tres ruedas; en ralentí desacelera hasta cerca de la pérdida', () => {
  const sim = mk();
  sim.reset({ state: 'parked' });
  const st = sim.getState();
  assert.equal(st.gear.units.filter((u) => u.contact).length, 3);
  assert.ok(Math.abs(st.att.pitchDeg) < 3);
  sim.reset({ state: 'cruise', speedKt: 220, altFt: 6000, gearDown: false });
  const c = a10Controls({ throttle: 0, gearDown: false }), h0 = sim.pos[1];
  for (let i = 0; i < 60 * 90; i++) {
    const s = sim.getState();
    c.pitch = clamp(0.004 * (h0 - s.pos[1]) - 0.06 * s.vel[1] - 0.3 * s.rates.q * 57.3 / 10, -1, 1);
    c.roll = clamp(0.04 * -s.att.rollDeg - 0.08 * s.rates.p * 5.73, -1, 1);
    sim.step(1 / 60, c);
  }
  const s = sim.getState();
  assert.ok(s.air.iasKt < 160 && s.air.iasKt > 110, 'desacelera a ' + s.air.iasKt.toFixed(0) + ' kt');
});

test('cañón configurable (4 × 30 mm) y Mavericks por fuera de las góndolas', () => {
  const sim = mk();
  const w = new WeaponSystem({ geometry: sim.geom, mavericks: 4, gun: SCHWALBE_GUN });
  assert.equal(w.ammo, 400); assert.equal(w.gun.rate, 40); assert.equal(w.pylons.length, 4);
  assert.ok(w.pylons.every((p) => Math.abs(p.pos[2]) > 3), 'Mavericks por fuera de las góndolas');
  const w2 = new WeaponSystem({ geometry: sim.geom, mavericks: 2 });
  assert.equal(w2.ammo, 1150, 'sin gun: el GAU-8 de siempre');
});
