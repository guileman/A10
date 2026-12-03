// Aeronaves disponibles sobre la misma base (mundo, física A10Sim, armas, HUD, VR). Cada entrada dice cómo cargar
// el modelo, la geometría y los parámetros de la física, el cañón y el perfil de sonido.
import { loadA10Model } from './a10model.js';
import { loadSchwalbeModel } from './schwalbemodel.js';
import { SCHWALBE_GEOMETRY } from './schwalbe.design.js';
import { SCHWALBE_PARAMS, SCHWALBE_GUN } from '../physics/schwalbe.params.js';
import A10_GEOMETRY from '../physics/a10.geometry.json';

export const AIRCRAFT = {
  a10: {
    id: 'a10', name: 'A-10C Thunderbolt II', short: 'A-10C',
    desc: 'Ataque a tierra: blindado, lento y estable. 2 × TF34 (40 kN c/u). Cañón GAU-8/A de 30 mm.',
    geometry: A10_GEOMETRY,
    /** El A-10 usa el CG algo adelante del tren principal (≈14 % de la carga en la proa). */
    fixGeometry(g) { g.cgModel = [0.32, (g.cgModel && g.cgModel[1]) || 0, 0]; return g; },
    params: null, gun: null,
    loadModel: (GLTFLoader) => loadA10Model(GLTFLoader),
    audio: 'turbofan', gunLabel: 'GAU-8', startSpeedKt: 300,
  },
  schwalbe: {
    id: 'schwalbe', name: 'Schwalbe-X (concepto estilo Me 262)', short: 'Schwalbe-X',
    desc: 'Ala en flecha y dos turborreactores bajo las alas con empuje desmesurado: 2 × 65 kN, empuje/peso ≈ 1,8. Trepa en vertical y roza Mach 1. 4 cañones de 30 mm.',
    geometry: SCHWALBE_GEOMETRY,
    fixGeometry: (g) => g,
    params: SCHWALBE_PARAMS, gun: SCHWALBE_GUN,
    loadModel: () => loadSchwalbeModel(),
    audio: 'turbojet', gunLabel: '4×30', startSpeedKt: 380,
  },
};
export const AIRCRAFT_IDS = Object.keys(AIRCRAFT);
export const getAircraft = (id) => AIRCRAFT[id] || AIRCRAFT.a10;
