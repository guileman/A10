// Vista previa del modelo Schwalbe-X desde varios ángulos (render sin pantalla para revisar el modelo).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadSchwalbeModel } from '../../src/aircraft/schwalbemodel.js';
const P = new URLSearchParams(location.search);
const W = 900, H = 560;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9ab3c8);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;
const sun = new THREE.DirectionalLight(0xfff0dd, 2.6); sun.position.set(5, 8, 6); scene.add(sun); scene.add(new THREE.HemisphereLight(0xbfd6ff, 0x6b5a45, 0.8));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x6f7d5a })); ground.rotation.x = -Math.PI / 2; ground.position.y = -1.85; scene.add(ground);
const model = await loadSchwalbeModel();
scene.add(model.group);
const gearExt = +(P.get('gear') ?? 1), thr = +(P.get('thr') ?? 0);
model.setPylons([{ pos: [-0.41, 0.06, -3.75], loaded: true }, { pos: [-0.41, 0.06, 3.75], loaded: true }]);
const st = { pos: [0, 0, 0], quat: [0, 0, 0, 1], controlSurfaces: { aileronLDeg: +(P.get('ail') || 0), aileronRDeg: -(P.get('ail') || 0), elevatorDeg: +(P.get('ele') || 0), rudderDeg: +(P.get('rud') || 0), flapsDeg: +(P.get('flap') || 0) }, gear: { extension: gearExt, state: gearExt ? 'down' : 'up', units: [] }, engine: { rpmPct: thr ? 100 : 50, thrustLN: thr * 65000, thrustRN: thr * 65000 } };
model.update(st, [0, 0, 0]);
model.setFirstPerson(P.get('fp') === '1');
const cam = new THREE.PerspectiveCamera(+(P.get('fov') || 35), W / H, 0.05, 500);
const views = { '34': [9, 3.5, 11], side: [0, 0.3, 18], top: [0.01, 22, 0], front: [16, 1, 0.01], rear: [-14, 2.5, 6], below: [6, -6, 9], eye: null };
const v = P.get('v') || '34';
if (v === 'eye') { cam.position.set(1.55, 0.98, 0); cam.lookAt(10, 0.6, 0); cam.fov = 70; }
else { cam.position.set(...views[v]); cam.lookAt(-0.5, 0, 0); }
cam.updateProjectionMatrix();
renderer.render(scene, cam);
window.__img = renderer.domElement.toDataURL('image/png'); window.__done = true;
