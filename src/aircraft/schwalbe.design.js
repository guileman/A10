// Schwalbe-X: avión conceptual inspirado en el Me 262 (ala en flecha, fuselaje de sección triangular,
// dos turborreactores colgados bajo las alas) pero con un empuje desmesurado. Este archivo es la ÚNICA fuente
// de la geometría: la usan la física (SCHWALBE_GEOMETRY, mismo formato que a10.geometry.json) y el modelo 3D.
// Marco cuerpo: x proa, y arriba, z derecha; metros; origen = CG de diseño (25 % de la CMA).

const D2R = Math.PI / 180;

/** Planta del ala (semiala derecha; z desde el plano de simetría). La izquierda es espejo. */
export const WING = {
  rootLE: 1.416,                 // x del borde de ataque en z = 0 (CG al 25 % de la CMA → origen)
  rootChord: 2.60, tipChord: 1.20, semispan: 6.30,
  sweepLEDeg: 18.5, dihedralDeg: 5.5,
  rootY: -0.10,                  // plano medio del ala en la raíz
  tRoot: 0.12, tTip: 0.09,       // espesor relativo
  fuselageZ: 0.62,               // el ala asoma del fuselaje a partir de aquí
};
export const wingLE = (z) => WING.rootLE - Math.tan(WING.sweepLEDeg * D2R) * z;
export const wingChord = (z) => WING.rootChord + (WING.tipChord - WING.rootChord) * (z / WING.semispan);
export const wingY = (z) => WING.rootY + Math.tan(WING.dihedralDeg * D2R) * z;
export const wingT = (z) => WING.tRoot + (WING.tTip - WING.tRoot) * (z / WING.semispan);

/** Góndolas (turborreactores) bajo el ala. */
export const NACELLE = { z: 2.40, y: -0.46, xFront: 1.98, xRear: -1.72, rMax: 0.50 };
export const TAIL = {
  stab: { rootLE: -4.52, rootChord: 1.35, tipChord: 0.75, semispan: 2.05, sweepLEDeg: 22, y: 0.40, t: 0.10, elevFrac: 0.34 },
  fin: { rootLE: -4.35, rootChord: 1.75, tipChord: 0.78, y0: 0.30, height: 1.62, sweepLEDeg: 36, t: 0.10, rudderFrac: 0.36 },
};
export const EYE = [1.55, 0.98, 0];

/** Geometría para la física (formato de a10.geometry.json, ver src/physics/a10.geometry.js). */
export const SCHWALBE_GEOMETRY = {
  _note: 'Schwalbe-X (concepto estilo Me 262). Marco cuerpo, metros, origen = CG al 25 % de la CMA. Diseño propio (src/aircraft/schwalbe.design.js).',
  frame: 'body',
  lengthM: 10.90, spanM: 12.60, heightM: 3.55,
  wing: { refAreaM2: 21.7, macM: 1.985, spanM: 12.6 },
  cgModel: [0, 0, 0],
  eyeModel: EYE.slice(),
  gun: { muzzle: [4.42, 0.16, 0], dir: [1, 0, 0] },
  gear: {
    nose: { axle: [3.02, -1.52, 0], wheelRadius: 0.33, tireWidth: 0.18, attach: [3.02, -0.48, 0], strokeM: 0.22, steerMaxDeg: 55 },
    mainL: { axle: [-0.52, -1.43, -1.68], wheelRadius: 0.42, tireWidth: 0.22, attach: [-0.52, -0.30, -1.58] },
    mainR: { axle: [-0.52, -1.43, 1.68], wheelRadius: 0.42, tireWidth: 0.22, attach: [-0.52, -0.30, 1.58] },
  },
  // empuje en el eje de cada góndola (por debajo del CG: momento de encabritado con potencia, como en el Me 262)
  engines: {
    L: { pos: [0.10, NACELLE.y, -NACELLE.z], dir: [1, 0, 0], exhaust: [NACELLE.xRear, NACELLE.y, -NACELLE.z] },
    R: { pos: [0.10, NACELLE.y, NACELLE.z], dir: [1, 0, 0], exhaust: [NACELLE.xRear, NACELLE.y, NACELLE.z] },
  },
  // estaciones bajo el ala, por fuera de las góndolas (las interiores primero para el reparto de Mavericks)
  stations: [
    { id: 'STA-L1', pos: [wingLE(3.75) - 0.75, wingY(3.75) - 0.20, -3.75] },
    { id: 'STA-R1', pos: [wingLE(3.75) - 0.75, wingY(3.75) - 0.20, 3.75] },
    { id: 'STA-L2', pos: [wingLE(4.75) - 0.65, wingY(4.75) - 0.18, -4.75] },
    { id: 'STA-R2', pos: [wingLE(4.75) - 0.65, wingY(4.75) - 0.18, 4.75] },
  ],
  // puntos de contacto de la estructura (aterrizaje sin tren, choques)
  hardpoints: [
    { id: 'gunMuzzle', pos: [4.42, 0.16, 0] }, { id: 'noseTip', pos: [4.66, 0.05, 0] },
    { id: 'noseBottom', pos: [3.8, -0.36, 0] }, { id: 'bellyFwd', pos: [2.0, -0.66, 0] },
    { id: 'bellyMid', pos: [-1.0, -0.64, 0] }, { id: 'bellyAft', pos: [-3.2, -0.46, 0] },
    { id: 'tailBumper', pos: [-5.3, -0.26, 0] }, { id: 'tailcone', pos: [-6.24, 0.06, 0] },
    { id: 'finTop', pos: [-5.9, 1.92, 0] },
    { id: 'stabTipL', pos: [-5.5, 0.40, -2.05] }, { id: 'stabTipR', pos: [-5.5, 0.40, 2.05] },
    { id: 'nacelleL', pos: [0.1, NACELLE.y - 0.5, -NACELLE.z] }, { id: 'nacelleR', pos: [0.1, NACELLE.y - 0.5, NACELLE.z] },
    { id: 'wingtipL', pos: [wingLE(6.3) - 0.6, wingY(6.3), -6.3] }, { id: 'wingtipR', pos: [wingLE(6.3) - 0.6, wingY(6.3), 6.3] },
  ],
};
