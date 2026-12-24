// The scooter and three-wheeler files have mirrors that hang in the air: the thin arm is missing. This takes the broken
// pieces out and puts in a round mirror on an arm. Works on the loaded file itself, once, before anything is copied from it.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** drop: [min, max] of the old pieces for the +side one, axis: which way is sideways, arm: points, dish: [middle, size]. */
const FIX = {
  scooter:{ side:'x', drop:[[.17, 1.09, .19], [.31, 1.23, .29]], arm:[[.196, .985, .236], [.205, 1.05, .243], [.236, 1.125, .24]], r:.0052, dish:[[.24, 1.165, .235], [.05, .042, .013]] },
  tuk:{ side:'z', drop:[[.243, .065, .179], [.285, .145, .24]], arm:[[.262, .062, .15], [.268, .085, .182], [.264, .108, .204]], r:.0024, dish:[[.262, .122, .213], [.0055, .027, .019]] },
};

export function mirrors(root, kind, near = true) {
  const F = FIX[kind], s = F.side; root.updateMatrixWorld(true); const all = []; root.traverse(o => { if (o.isMesh) all.push(o); });
  const mesh = all.find(o => /metal/i.test(o.material.name)) || all[0], g = mesh.geometry, P = g.attributes.position, I = g.index, inv = mesh.matrixWorld.clone().invert(), v = V(), keep = [], N = I ? I.count : P.count, at = i => I ? I.getX(i) : i;
  const old = i => { v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld); v[s] = Math.abs(v[s]); return v.x > F.drop[0][0] && v.y > F.drop[0][1] && v.z > F.drop[0][2] && v.x < F.drop[1][0] && v.y < F.drop[1][1] && v.z < F.drop[1][2]; };
  let was = 0; for (let i = 0; i < N; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2); if (old(a) && old(b) && old(c)) was = a; else keep.push(a, b, c); }
  const parts = []; for (const e of [1, -1]) { const p = ([x, y, z]) => s === 'x' ? V(x * e, y, z) : V(x, y, z * e); parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(F.arm.map(p)), near ? 8 : 3, F.r, near ? 7 : 4)); const [m, r] = F.dish; parts.push(new THREE.SphereGeometry(1, near ? 20 : 9, near ? 12 : 6).scale(...r).translate(...p(m).toArray())); }
  const more = parts.reduce((n, q) => n + q.attributes.position.count, 0), out = new THREE.BufferGeometry(), nm = new THREE.Matrix3().getNormalMatrix(inv);
  for (const [name, A] of Object.entries(g.attributes)) { const k = A.itemSize, a = new Float32Array((P.count + more) * k), get = ['getX', 'getY', 'getZ', 'getW']; for (let i = 0; i < P.count; i++) for (let j = 0; j < k; j++) a[i * k + j] = A[get[j]](i); let o = P.count * k;
    for (const q of parts) for (let i = 0; i < q.attributes.position.count; i++, o += k) { if (name === 'position') v.fromBufferAttribute(q.attributes.position, i).applyMatrix4(inv).toArray(a, o); else if (name === 'normal') v.fromBufferAttribute(q.attributes.normal, i).applyMatrix3(nm).normalize().toArray(a, o); else for (let j = 0; j < k; j++) a[o + j] = A[get[j]](was); }
    out.setAttribute(name, new THREE.BufferAttribute(a, k)); }
  let base = P.count; for (const q of parts) { for (const i of q.index.array) keep.push(base + i); base += q.attributes.position.count; q.dispose(); }
  out.setIndex(keep); out.computeBoundingSphere(); out.computeBoundingBox(); mesh.geometry = out; g.dispose();
}
