# Schwalbe-X — avión conceptual estilo Me 262 con empuje desmesurado

Segunda aeronave sobre la misma base del simulador. Comparte el mundo, la física de cuerpo rígido (`A10Sim`), las armas, el HUD, la repetición, el joystick y la VR. Se elige en **Volar → Avión → Schwalbe-X**.

![Schwalbe-X](renders/schwalbe-3-4.png)

## Concepto
- Planta del Me 262: ala en flecha de 18,5° en el borde de ataque, con 5,5° de diedro; fuselaje de sección triangular («tiburón»); dos turborreactores en góndolas colgadas bajo las alas; cola cruciforme; tren triciclo.
- **Empuje desmesurado**: 2 × 65 kN, unas **7,4 veces** el Jumo 004 real (8,8 kN). Con unos 7,6 t de masa, el **empuje/peso es ≈ 1,8**.
- Armas: **4 cañones de 30 mm** en la nariz (40 disparos/s en total, 760 m/s, 400 disparos) y hasta 4 Mavericks bajo las alas, por fuera de las góndolas.

## Archivos
| Archivo | Qué contiene |
|---|---|
| `src/aircraft/schwalbe.design.js` | Única fuente de la geometría: planta del ala, góndolas, cola, ojo y `SCHWALBE_GEOMETRY` (mismo formato que `a10.geometry.json`, con tren, motores, cañón, estaciones y puntos de contacto). |
| `src/physics/schwalbe.params.js` | Parámetros físicos, que se fusionan sobre los del A-10, y `SCHWALBE_GUN`. |
| `src/aircraft/schwalbemodel.js` | Modelo 3D procedural: fuselaje por secciones, alas y cola con perfil NACA, góndolas por revolución, cabina con tablero de relojes (textura de canvas), mira réflex, piloto, capota, tren articulado y camuflaje moteado por vértice (verde arriba, celeste abajo, banda amarilla). Agrega las **llamas de tobera**, que crecen con el empuje de cada motor y muestran diamantes de choque a más del 55 %. |
| `src/aircraft/articulated.js` | Clase genérica que articula superficies, tren y ruedas con la física; la usan los dos aviones. |
| `src/aircraft/registry.js` | Registro de aeronaves: modelo, geometría, parámetros, cañón, perfil de sonido y velocidad inicial. |

## Física (ESTIMADA: es un concepto)
- Masa vacía 4 600 kg, combustible 2 600 kg y munición 280 kg. Inercias Ixx 15 000, Iyy 30 000 e Izz 43 000 kg·m².
- Ala: S 21,7 m², b 12,6 m, CMA 1,985 m, flecha al 25 % de 15,5°, Oswald 0,78, CD0 0,019. Mcrit 0,80, con un **muro de onda** fuerte (`waveK` 75, ∝ (M − Mcrit)⁴).
- Turborreactor: ralentí al 45 % de RPM con el 1,2 % del empuje; aceleración rápida (τ 0,55 s); lapso ∝ σ^0,9; casi constante con Mach (recuperación dinámica); TSFC 1,05 lb/(lbf·h).
- El empuje actúa 0,46 m por debajo del CG, así que dar potencia encabrita, como en el Me 262. El SAS y el compensador lo absorben.

Resultados verificados (`tests/physics/schwalbe.test.mjs` y pruebas en Node):

| Prueba | Resultado |
|---|---|
| Equilibrio en vuelo nivelado | 250–450 kt con 15–38 % de gases |
| Velocidad máxima al nivel del mar | ≈ 640 KIAS, **Mach ≈ 0,99**: el muro de onda la frena |
| Velocidad máxima a 25 000 ft | Mach ≈ 1,0 |
| Trepada a 85° desde 400 kt | Acelera; de 2 000 a **≈ 36 000 ft en 40 s** (≈ 58 000 ft/min) |
| Alabeo a 350 kt | ≈ 116 °/s |
| Desaceleración en ralentí | Llega a ≈ 143 kt con sacudimiento; pérdida ≈ 135 kt |
| En la pista | Los frenos no lo retienen a pleno empuje: despega solo |

## Sonido
Usa el perfil `turbojet` (`audio.setProfile`):
- aullido más grave que el silbido del TF34;
- rugido escalado al empuje total;
- **crepitar** del chorro (impulsos al azar) y **trueno** grave, que crecen con el empuje y suenan mucho más fuertes desde afuera que en la cabina.

El cañón usa el mismo tren de pulsos del GAU-8 reproducido a 40/65 del ritmo (`setGunRate`), por eso suena más lento y golpeado.

## Vistas
![Pleno empuje](renders/schwalbe-pleno-empuje.png) ![Cabina](renders/schwalbe-cabina.png)

La vista previa del modelo se genera con `node tools/preview/build.mjs && python3 tools/preview/render.py "v=34" "v=eye&fp=1"`. Vistas disponibles: `34`, `side`, `top`, `front`, `rear`, `below`, `eye`. Parámetros: `thr`, `gear`, `ail`, `ele`, `rud`, `flap`.
