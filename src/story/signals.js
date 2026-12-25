// Traffic lights with stop lines and crossings. Every road that meets at a junction gets its own turn, so nobody turns across anybody.
import * as THREE from 'three';
import { Kit } from './machines.js';

const PI = Math.PI, SLOT = 9, GREEN = 6, AMBER = 7.7, SIG = 40, LAMP = [3.62, 3.3, 2.98], LIT = [[0x3a0a08, 0x3a2606, 0x25ff7a], [0x3a0a08, 0xffb020, 0x08301a], [0xff2a1c, 0x3a2606, 0x08301a]];
/** arm: { x, z, yaw } the pole, { cx, cz, w } the middle of the road at the stop line and its width, set: whose turn. junction: { x, z, off, sets, arms }. */
export function createSignals({ group, land, P, time, height, ok = () => true, paint = true }) {
  const J = [], root = new THREE.Group(), k = new Kit(), dark = 0x1b1d1f, m4 = new THREE.Matrix4(), v = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), col = new THREE.Color();
  k.rod([0, 0, 0], [0, .5, 0], .1, 0x3d4347).rod([0, 0, 0], [0, 3.9, 0], .062, 0x70767a, .055, 12); k.box(0, 3.3, -.12, .34, 1.06, .2, dark, { r:.04 }); k.rod([0, 3.86, 0], [-2.9, 4.75, 0], .045, 0x70767a, .035, 10); k.box(-2.9, 4.6, -.1, .34, 1.06, .2, dark, { r:.04 });
  for (const [x, y] of [[0, 3.3], [-2.9, 4.6]]) for (const o of [.32, 0, -.32]) k.add(new THREE.CylinderGeometry(.14, .14, .17, 14, 1, true, PI / 2, PI).rotateX(PI / 2).translate(x, y + o, -.29), dark);
  const mesh = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; root.add(o); return o; }, pm = k.mesh(new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.6, metalness:.2, side:THREE.DoubleSide }));
  const pole = mesh(pm.geometry, pm.material, SIG), bulbs = mesh(new THREE.CircleGeometry(.115, 16).rotateY(PI), new THREE.MeshBasicMaterial({ toneMapped:false }), SIG * 6); pole.castShadow = true; for (let i = 0; i < SIG * 6; i++) bulbs.setColorAt(i, col.setHex(0x222222));
  // the paint on the road: a line to stop at on the left half, and bars to walk over. x runs from kerb to kerb, -.5 to .5
  let lines = null; if (paint) { const p = [], add = (x0, x1, z0, z1) => p.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0); add(.02, .47, -.35, 0); for (let i = 0; i < 7; i++) add(-.46 + i * .134, -.385 + i * .134, .75, 2.75); const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), n = new Float32Array(p.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); lines = mesh(g, new THREE.MeshStandardMaterial({ color:0xd9d6cc, roughness:.8, transparent:true, opacity:.86, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-8 }), SIG); lines.receiveShadow = true; lines.renderOrder = 1; }
  land.lit(root); group.add(root); root.visible = false;
  /** Gives every direction its turn: roads that come from the same side go together. */
  const turns = j => { j.sets = 0; const seen = []; for (const a of j.arms) { let i = seen.findIndex(y => Math.cos(y - a.yaw) > .72); if (i < 0) { i = seen.length; seen.push(a.yaw); } a.set = i; } j.sets = Math.max(2, seen.length); };
  /** 0 green, 1 amber, 2 red */
  const light = a => { const t = (time() + a.j.off) % (a.j.sets * SLOT) - a.set * SLOT; return t < 0 || t >= AMBER ? 2 : t < GREEN ? 0 : 1; };
  let shown = [], sx = 1e9, sz = 1e9;
  return {
    J, light, turns, get shown() { return shown; },
    step(x0 = 0) {
      root.visible = true; if (Math.hypot(P.x - sx, P.z - sz) > 14) {
        sx = P.x; sz = P.z; shown = J.filter(j => Math.hypot(j.x + x0 - P.x, j.z - P.z) < 170).flatMap(j => j.arms).filter(ok).slice(0, SIG);
        shown.forEach((a, i) => {
          const s = Math.sin(a.yaw), c = Math.cos(a.yaw), y = height(a.x, a.z); q.setFromEuler(e.set(0, a.yaw, 0)); pole.setMatrixAt(i, m4.compose(v.set(a.x, y, a.z), q, s3.set(1, 1, 1))); for (let n = 0; n < 6; n++) { const x = n < 3 ? 0 : -2.9, h = LAMP[n % 3] + (n < 3 ? 0 : 1.3); bulbs.setMatrixAt(i * 6 + n, m4.compose(v.set(a.x + c * x - s * .23, y + h, a.z - s * x - c * .23), q, s3)); } a.was = -1;
          if (lines) { const h = (f, l) => height(a.cx + s * f + c * l, a.cz + c * f - s * l), r = a.w * .4, up = Math.atan2(h(0, 0) - h(2.7, 0), 2.7), tilt = Math.atan2(h(1.2, r) - h(1.2, -r), r * 2); q.setFromEuler(e.set(up, a.yaw, tilt)); lines.setMatrixAt(i, m4.compose(v.set(a.cx, h(0, 0) + .035, a.cz), q, s3.set(a.w, 1, 1))); }
        }); pole.count = shown.length; bulbs.count = shown.length * 6; pole.instanceMatrix.needsUpdate = bulbs.instanceMatrix.needsUpdate = true; if (lines) { lines.count = shown.length; lines.instanceMatrix.needsUpdate = true; }
      }
      let hit = false; for (let i = 0; i < shown.length; i++) { const a = shown[i], l = light(a); if (l === a.was) continue; a.was = l; hit = true; for (let n = 0; n < 6; n++) bulbs.setColorAt(i * 6 + n, col.setHex(LIT[l][n % 3])); } if (hit) bulbs.instanceColor.needsUpdate = true;
    },
    /** Did this vehicle just drive over a stop line at red? Ask every frame. */
    jumped(t) { const p = t.g.position; for (const a of shown) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw), dx = p.x - a.cx, dz = p.z - a.cz, f = dx * s + dz * c, l = Math.abs(dx * c - dz * s), was = a.mine; a.mine = l < a.w * .6 && Math.abs(f) < 6 ? f : null; if (was != null && a.mine != null && was < t.hl && f >= t.hl && t.v > 3 && Math.cos(t.yaw - a.yaw) > .6 && light(a) === 2) return a; } return null; },
    hide() { root.visible = false; sx = 1e9; }, dispose() { group.remove(root); for (const m of [pole, bulbs, lines]) if (m) { m.dispose(); m.geometry.dispose(); m.material.dispose(); } },
  };
}
