// Parámetros del Schwalbe-X (concepto estilo Me 262 con empuje desmesurado). Se fusionan sobre A10_PARAMS
// (mismo motor de física A10Sim). Unidades SI. Todo ESTIMADO: es un avión conceptual; ver docs/SCHWALBE.md.
const LB = 0.45359237, LBF = 4.4482216;

export const SCHWALBE_PARAMS = {
  mass: {
    emptyKg: 4600,                // Me 262 ≈ 3 800 kg; turbinas mucho más grandes
    pilotKg: 100,
    fuelMaxKg: 2600,              // ≈ 3 250 l; a pleno empuje alcanza para ≈ 9 min
    mtowKg: 8600,
    ammoMaxKg: 280,               // 4 × 30 mm
    Ixx: 15000, Iyy: 30000, Izz: 43000, Ixz: 900,
    fuelRadiusGyr: { roll: 1.4, pitch: 1.2, yaw: 1.6 },
    fuelCgOffset: [0.05, -0.05, 0],
    ammoCgOffset: [3.6, 0.05, 0],
    pilotCgOffset: null,
  },
  aero: {
    S: 21.7, b: 12.6, cbar: 1.985,
    sweepQcDeg: 15.5,
    CL0: 0.10,
    alphaStallDeg: 15, kneeDeg: 4, postStallWidthDeg: 2, postStallCLfrac: 0.72,
    CD0: 0.019, pylonsCD0: 0.002, oswald: 0.78,
    // ala en flecha de perfil delgado: Mcrit alto y "muro" de resistencia de onda pronunciado cerca de Mach 1
    mach: { Mcrit: 0.80, waveK: 75 },
    staticMargin: 0.10,
    Cm0: 0.0,
    CmQ: -12, CmAlphaDot: -4,
    CmDeltaE: -1.30, CLDeltaE: 0.35,
    CYbeta: -0.60, Clbeta: -0.12, Cnbeta: 0.11,
    Clp: -0.42, Cnr: -0.18, Clr: 0.12, Cnp: -0.05,
    ClDeltaA: 0.080, CnDeltaA: -0.005,
    CnDeltaR: -0.070, ClDeltaR: 0.008, CYDeltaR: 0.12,
    flaps: { dCL: [0, 0.20, 0.55], dCD: [0, 0.008, 0.045], dCm: [0, -0.015, -0.05], dAlphaStallDeg: [0, -0.5, -1.5] },
    gear: { dCD: 0.020, dCDtransit: 0.008 },
    speedbrake: { dCD: 0.060, dCL: -0.02, dCm: 0.004 },
    groundEffect: true,
    wingDrop: { dCl: 0.03, tau: 0.5 },          // ala en flecha: caída de ala más brusca que el A-10
  },
  controls: {
    elevatorUpDeg: 25, elevatorDownDeg: 18,
    aileronDeg: 20, rudderDeg: 25,
    surfaceRateDegS: 60,
    trimRangeDeg: [-10, 10], trimRateDegS: 2,
    rollTrimRangeDeg: 3, yawTrimRangeDeg: 4,
    flapDeg: [0, 10, 30],
    flapRateDegS: 6,
    flapBlowbackKt: 240,
    speedbrakeMaxDeg: 50, speedbrakeRateDegS: 40,
    sas: { pitchGain: 0.9, yawGain: 1.2, betaGain: 0.25, washoutS: 1.5, authorityFrac: 0.25 },
  },
  engine: {
    count: 2,
    staticThrustN: 65000,         // 65 kN c/u: ≈ 7,4 × el Jumo 004 real (8,8 kN). Empuje/peso ≈ 1,8
    // Turborreactor: casi nada de empuje en ralentí y crecimiento fuerte con las RPM.
    thrustTable: [[45, 0.012], [55, 0.05], [65, 0.12], [75, 0.27], [85, 0.48], [92, 0.70], [96, 0.85], [100, 1.0]],
    idleN1: 45, maxN1: 100,
    accelTau: 0.55, decelTau: 0.6, lowTauMul: 2.2, accelRateMax: 32, decelRateMax: 30,
    // Lapso de turborreactor: ∝ σ^0,9 y casi constante con Mach (recuperación de presión dinámica)
    altExp: 0.90, machK1: 0.10, machK2: 0.45,
    tsfc: 1.05 * LB / (LBF * 3600),
    tsfcMachK: 0.45, tsfcPartK: 0.20,
    idleFuelKgS: 0.07,
  },
  gear: {
    designMassKg: 7600,
    units: {
      nose: { travel: 0.22, staticFrac: 0.6, armLength: 0.30, armStaticDeg: 15, pivotForward: false, unsprungKg: 30,
        tireK: 4.0e5, tireC: 1.2e3, tireMaxDefl: 0.07, wheelInertia: 0.6, brake: false, castor: false,
        steerMaxDeg: 50, steerHighSpeedDeg: 6, steerLowKt: 8, steerHighKt: 40, steerRateDegS: 45 },
      main: { travel: 0.30, staticFrac: 0.65, armLength: 0.40, armStaticDeg: 14, pivotForward: true, unsprungKg: 70,
        tireK: 8.0e5, tireC: 2.4e3, tireMaxDefl: 0.09, wheelInertia: 2.0, brake: true, brakeTorqueMax: 14000, castor: false },
    },
    extendTimeS: 4, retractTimeS: 4, limitSpeedKt: 240,
    noseShare: 0.12, cgHeightM: 1.85,
  },
  limits: { vneKt: 640, gMax: 8.0, gMin: -3.5 },
};

/** Cañones: 4 × 30 mm en la nariz (estilo MK 108, más rápidos y con más alcance para el juego). */
export const SCHWALBE_GUN = {
  rounds: 400, rate: 40, spinUp: 0.05, muzzleVel: 760, decel: 4.2e-4,
  spread: 0.006, roundKg: 0.48, recoilN: 14000, damage: 9, maxLife: 5,
};
