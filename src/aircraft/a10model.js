// Modelo 3D del A-10 (GLB por partes) articulado con el estado de la física.
// Marco del grupo = marco cuerpo con origen en el origen del modelo (x proa, y arriba, z derecha).
import { A10Model } from './articulated.js';
import GLB_B64 from '../../assets/a10.glb';

function b64ToBuf(s) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }

export function loadA10Model(GLTFLoader) {
  return new Promise((resolve, reject) => {
    new GLTFLoader().parse(b64ToBuf(GLB_B64), '', (gltf) => resolve(new A10Model(gltf.scene)), reject);
  });
}

export { A10Model };
