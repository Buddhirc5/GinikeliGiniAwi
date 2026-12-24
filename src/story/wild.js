// Wild life with its own bones: goats on the grass, flamingos and crocodiles at the lake, kites over the coast. Loaded only when you come near.
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadStory } from './land.js';
import { water, lakeAt, LAKE } from './south.js';
const PI = Math.PI, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k, dt) => 1 - Math.exp(-k * dt), rnd = (a, b) => a + Math.random() * (b - a);
/** A point on the edge of the lake: turn round it, 1 is the water line. */
const shore = (a, e) => { let k = 1; for (let i = 0; i < 4; i++) k *= e / lakeAt(LAKE[0] + Math.cos(a) * LAKE[2] * k, LAKE[1] + Math.sin(a) * LAKE[3] * k); return [LAKE[0] + Math.cos(a) * LAKE[2] * k, LAKE[1] + Math.sin(a) * LAKE[3] * k]; };
const HERDS = [
  { file:'a_flamingo', see:120, at:[...Array(9)].map((_, i) => [...shore(-.42 + i * .045 + (i % 2) * .02, .9 + (i % 3) * .035), rnd(0, 6), rnd(.95, 1.1)]) },
  { file:'a_croc', see:110, at:[[...shore(-1.15, 1.09), 2.4, .95], [...shore(-1.32, 1.1), 1.2, .8], [LAKE[0] + 8, LAKE[1] + 4, 0, .9]] },
  { file:'a_goat', see:80, at:[[...shore(-2.3, 1.24), .4, .72], [...shore(-2.36, 1.3), 2.2, .66], [...shore(-2.24, 1.31), 4, .7], [...shore(-2.29, 1.35), 5.2, .5], [150, -20, 1, .7], [153, -17, 3, .68]] },
  { file:'a_deer', see:95, at:[[-128, 158, .5, 1], [-124, 161, 2, .86], [-131, 163, 4, .8], [-121, 156, 5.4, .92], [44, -92, 1, 1], [47, -96, 3, .85], [130, 214, 2, 1], [134, 218, 4, .84], [127, 220, 1, .88], [206, 96, 1.6, 1], [208, 102, 1.4, .85]] },
  { file:'a_horse', see:120, at:[[-70, 232, 1, 1], [-64, 236, 3, .94], [-76, 238, 5, .97], [150, 262, 2, 1]] },
  { file:'a_kite', see:260, at:[[-300, 30, 0, 1], [-318, -60, 2, .95], [-100, 118, 4, 1]] },
];
export function createWild({ land, group, P, solid, free, noisy }) {
  const all = []; let gone = false;
  function put(h, src) {
    for (const [x, z, yaw, s] of h.at) {
      const root = new THREE.Group(), g = clone(src), mixer = new THREE.AnimationMixer(g), act = {}, skins = []; root.add(g); root.scale.setScalar(s); g.traverse(o => { if (o.isSkinnedMesh) { o.castShadow = h.file !== 'a_kite'; o.frustumCulled = false; skins.push(o); } });
      for (const c of src.clips) { const a = act[c.name] = mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); a.time = Math.random() * c.duration; }
      const b = { kind:h.file.slice(2), see:h.see, root, mixer, act, skins, home:[x, z], tx:x, tz:z, yaw, v:0, wait:rnd(1, 9), t:rnd(0, 60), up:0, w:{} }; root.position.set(x, land.ground(x, z, .5), z); root.rotation.y = yaw; land.lit(root); group.add(root); all.push(b);
    }
  }
  const blend = (b, want, dt) => { for (const n in b.act) { const w = b.w[n] = (b.w[n] ?? 0) + ((n === want ? 1 : 0) - (b.w[n] ?? 0)) * ease(5, dt); b.act[n].setEffectiveWeight(w); b.act[n].enabled = w > .01; } };
  function walk(b, dt, v, turn) { const p = b.root.position, x = b.tx - p.x, z = b.tz - p.z, l = Math.hypot(x, z), go = l > .4 ? v : 0; b.v += (go - b.v) * ease(3, dt); if (b.v > .04) { b.yaw += Math.max(-turn * dt, Math.min(turn * dt, wrap(Math.atan2(x, z) - b.yaw))); p.x += Math.sin(b.yaw) * b.v * dt; p.z += Math.cos(b.yaw) * b.v * dt; } b.root.rotation.y = b.yaw; return l; }
  function step(b, dt) {
    const p = b.root.position, d = Math.hypot(p.x - P.x, p.z - P.z); if (!(b.root.visible = d < b.see)) return; b.t += dt; const scared = noisy() && d < 45 || b.kind === 'deer' && d < 9;
    if (b.kind === 'kite') { const r = 17 + 6 * Math.sin(b.t * .07), a = b.t * 7 / r; p.set(b.home[0] + Math.cos(a) * r, 27 + Math.sin(b.t * .23) * 5, b.home[1] + Math.sin(a) * r); b.root.rotation.set(0, -a, .32, 'YXZ'); blend(b, Math.sin(b.t * .5) > .55 ? 'Fly' : 'Glide', dt); }
    else if (b.kind === 'flamingo') {
      if (scared && b.up <= 0) { b.up = rnd(11, 16); b.a = rnd(0, 6.28); }
      if (b.up > 0) { b.up -= dt; b.a += dt * .5; const home = b.up < 4.5, tx = home ? b.home[0] : LAKE[0] + Math.cos(b.a) * 36, tz = home ? b.home[1] : LAKE[1] + Math.sin(b.a) * 22, y0 = water(b.home[0], b.home[1]) - .32, ty = home ? y0 : 9 + Math.sin(b.t) * 1.2, k = ease(home ? 1.1 : .7, dt), x = tx - p.x, z = tz - p.z; if (Math.hypot(x, z) > .6) b.yaw += wrap(Math.atan2(x, z) - b.yaw) * ease(3, dt); p.x += x * k; p.z += z * k; p.y += (ty - p.y) * k; b.root.rotation.y = b.yaw; blend(b, 'Fly', dt); if (b.up <= 0) { b.up = Math.hypot(b.home[0] - p.x, b.home[1] - p.z) > .5 ? .2 : 0; b.tx = p.x; b.tz = p.z; } }
      else { if ((b.wait -= dt) < 0) { b.wait = rnd(6, 16); b.peck = Math.random() < .5; const x = b.home[0] + rnd(-2, 2), z = b.home[1] + rnd(-2, 2), e = lakeAt(x, z); if (e > .87 && e < 1) { b.tx = x; b.tz = z; } } const l = walk(b, dt, .45, 1.8); p.y += (Math.max(land.ground(p.x, p.z, p.y + .5), water(p.x, p.z) - .32) - p.y) * ease(8, dt); blend(b, l > .4 ? 'Walk' : b.peck ? 'Peck' : 'Idle', dt); }
    } else if (b.kind === 'croc') {
      const wet = lakeAt(b.home[0], b.home[1]) < .8; if (wet) { const a = b.t * .035; b.tx = LAKE[0] + Math.cos(a) * 30; b.tz = LAKE[1] + Math.sin(a) * 13; walk(b, dt, .8, .6); p.y = water(p.x, p.z) - .47 * b.root.scale.x; blend(b, 'Swim', dt); }
      else { p.y = land.ground(p.x, p.z, p.y + .5); blend(b, d < 9 ? 'Idle' : 'Bask', dt); if (d < 1.3) { P.x += (P.x - p.x) * .1; P.z += (P.z - p.z) * .1; } }
    } else {
      if (scared && b.t > (b.rush || 0)) { b.rush = b.t + 4; b.tx = p.x + (p.x - P.x) / d * 12; b.tz = p.z + (p.z - P.z) / d * 12; } const run = b.t < (b.rush || 0);
      if ((b.wait -= dt) < 0 && !run) { b.wait = rnd(7, 18); const x = b.home[0] + rnd(-5, 5), z = b.home[1] + rnd(-5, 5); if (free(x, z)) { b.tx = x; b.tz = z; } }
      const big = b.kind === 'horse' || b.kind === 'deer', l = walk(b, dt, run ? big ? 8 : 4 : big ? 1 : .75, run ? 6 : 1.8); if (b.v > .05 && (solid.push(p, .4, p.y) || water(p.x, p.z) > land.height(p.x, p.z))) { b.tx = p.x; b.tz = p.z; if (water(p.x, p.z) > land.height(p.x, p.z)) { p.x += (b.home[0] - p.x) * .02; p.z += (b.home[1] - p.z) * .02; } }
      p.y = land.ground(p.x, p.z, p.y); blend(b, l > .4 ? run ? b.act.Run ? 'Run' : 'Gallop' : 'Walk' : b.act.Graze ? 'Graze' : 'Idle', dt); if (d < .6) { P.x += (P.x - p.x) * .1; P.z += (P.z - p.z) * .1; }
    }
    if (d < 45 || (b.skip = !b.skip)) b.mixer.update(d < 45 ? dt : dt * 2);
  }
  return {
    all,
    update(dt) { for (const h of HERDS) if (!h.asked && h.at.some(a => Math.hypot(a[0] - P.x, a[1] - P.z) < h.see + 25)) { h.asked = true; loadStory(h.file).then(g => { if (!gone) put(h, g); }).catch(() => { h.asked = false; }); } for (const b of all) step(b, dt); },
    dispose() { gone = true; for (const h of HERDS) h.asked = false; for (const b of all) { b.mixer.stopAllAction(); for (const s of b.skins) s.skeleton.dispose(); } },
  };
}
