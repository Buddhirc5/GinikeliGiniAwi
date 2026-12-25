// Police: officers at the crossings, and a jeep with blue lights that comes when you drive through red or run people over.
// The jeep follows the way you drove yourself, so it never gets lost. Stop and you pay a fine; get far enough away and they give up.
import * as THREE from 'three';
import { Kit } from './machines.js';
import { loosen } from './crash.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (r, dt) => 1 - Math.exp(-dt * r), MEN = 10;
/** White paint, a blue band and the word on the doors. */
function livery(o, hl) {
  o.updateMatrix(); const m = o.material;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#123f8c'; x.fillRect(0, 0, 1024, 128); x.fillStyle = '#f2c21b'; x.fillRect(0, 0, 1024, 12); x.fillRect(0, 116, 1024, 12); x.fillStyle = '#fff'; x.font = '800 84px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('P O L I C E', 470, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const q = m.clone(), was = m.onBeforeCompile; q.onBeforeCompile = (s, r) => { was?.call(m, s, r); s.uniforms.uBand = { value:t }; s.uniforms.uM = { value:o.matrix }; s.vertexShader = 'uniform mat4 uM; varying vec3 vOb;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOb = (uM * vec4(position, 1.)).xyz;');
    s.fragmentShader = 'uniform sampler2D uBand; varying vec3 vOb;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n { vec3 a = diffuseColor.rgb; float l = dot(a, vec3(.3, .55, .15)), paint = smoothstep(.16, .26, l) * smoothstep(1.02, 1.12, a.r / max(a.b, .001)) * (1. - smoothstep(2.6, 3.4, a.r / max(a.b, .001))); diffuseColor.rgb = mix(a, vec3(.95) * clamp(l * 2.3, .6, 1.05), paint);
   if (abs(vOb.x) > .72 && vOb.y > UY0 && vOb.y < UY1) { vec2 u = vec2(.5 + (vOb.x > 0. ? -vOb.z : vOb.z) / ${(hl * 2).toFixed(2)}, (vOb.y - UY0) / (UY1 - UY0)); diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uBand, u).rgb * .9, step(.25, paint)); } }`).replaceAll('UY0', '.92').replaceAll('UY1', '1.2'); }; q.customProgramCacheKey = () => 'police'; return q;
}

export function createPolice({ group, land, garage, cars, crash, P, S, people, sound, onEvent, fine, floor, time }) {
  const K = { top:25, acc:7 }, jeep = garage.make('aliya', [-9e4, 0, 0], true), trail = []; jeep.police = true; jeep.g.position.set(-9e4, -500, 0); jeep.v = 0; loosen(jeep); jeep.dressed = o => livery(o, jeep.hl);
  const k = new Kit(); k.box(0, 0, 0, 1.15, .1, .3, 0x1a1c1f, { r:.03 }); const bar = new THREE.Group(), blue = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(.085, .34, 4, 12).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color:0x2050ff, toneMapped:false })); m.position.set(i ? .3 : -.3, .1, 0); return m; }); bar.add(k.mesh(new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.5 })), ...blue); bar.position.set(0, 2.1, -.05); jeep.b.add(bar); land.lit(bar);
  const glow = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, uniforms:{ k:{ value:0 } }, vertexShader:'varying vec2 u; void main(){ u = uv * 2. - 1.; vec4 p = modelViewMatrix * vec4(0., 0., 0., 1.); p.xy += position.xy; gl_Position = projectionMatrix * p; }', fragmentShader:'varying vec2 u; uniform float k; void main(){ float d = max(0., 1. - length(u)); gl_FragColor = vec4(vec3(.12, .3, 1.) * d * d * k, 1.); }' })); m.position.copy(blue[i].position); m.position.y += .02; bar.add(m); return m; });
  // officers: a white cap with a dark band and a peak
  const ck = new Kit(); ck.add(new THREE.CylinderGeometry(.128, .116, .06, 20).translate(0, .05, 0), 0x1b2230); ck.add(new THREE.SphereGeometry(.152, 20, 8, 0, 6.2832, 0, 1.45).scale(1, .5, 1.05).translate(0, .075, 0), 0xf3f2ec); ck.add(new THREE.CylinderGeometry(.125, .15, .012, 20, 1, false, -1.05, 2.1).rotateX(.24).translate(0, .02, .035), 0x15181c); ck.box(0, .06, .124, .04, .045, .012, 0xd9b13a, { r:.004 });
  const cm = ck.mesh(new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.55, side:THREE.DoubleSide })), caps = new THREE.InstancedMesh(cm.geometry, cm.material, MEN), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3(); caps.frustumCulled = false; caps.castShadow = true; land.lit(caps); group.add(caps); let men = 0;
  let heat = 0, why = '', at = 0, held = 0, lost = 0, cry = 0, off = 0, park = 0;
  const near = () => Math.hypot(jeep.g.position.x - P.x, jeep.g.position.z - P.z);
  const gone = () => { jeep.g.position.set(-9e4, -500, 0); jeep.g.visible = false; heat = 0; park = 0; jeep.v = 0; trail.length = 0; };
  /** Calls the police. 1: a red light, 2: somebody was hit. */
  function call(n, text) { if (S.ride || S.air || S.dead) return; jeep.want = true; if (!heat) { at = time() + (n > 1 ? 2.5 : 1.2); lost = held = 0; onEvent({ type:'warn', text }); } why = n > 1 || why && heat > 1 ? 'Dangerous driving' : 'Red light'; heat = Math.max(heat, n); }
  return {
    call, gone, jeep, get heat() { return heat; }, get chasing() { return heat > 0 && jeep.g.position.y > -400; },
    /** Stands at a crossing: l is a list of { x, z, yaw }. */
    officers(l) { men = 0; for (const a of l) { if (men >= MEN) break; const d = Math.hypot(a.x - P.x, a.z - P.z); if (d > 85) continue; const s = Math.sin(a.yaw), c = Math.cos(a.yaw), x = a.x + s * 1.5 + c * .5, z = a.z + c * 1.5 - s * .5, y = floor(x, z, 0), yaw = a.yaw + Math.PI + Math.sin(time() * .22 + a.x) * .7, look = 'man'; people.add(look, 'idle', time() + a.x, x, y, z, yaw, 1, -1, d < 28); const h = people.kinds[look].head.idle; q.setFromAxisAngle(UP, yaw); caps.setMatrixAt(men++, m4.compose(pos.set(x + Math.sin(yaw) * h[2], y + h[1] - .008, z + Math.cos(yaw) * h[2]), q, one)); } caps.count = men; caps.visible = men > 0; if (men) caps.instanceMatrix.needsUpdate = true; },
    step(dt) {
      const p = jeep.g.position, T = time(); if (S.ride || S.air || S.dead) { if (jeep.g.position.y > -400) gone(); heat = 0; trail.length = 0; return; }
      const e = trail.at(-1); if (!e || Math.hypot(e[0] - P.x, e[1] - P.z) > 1.8) { if (e && Math.hypot(e[0] - P.x, e[1] - P.z) > 30) { trail.length = 0; if (p.y > -400) gone(); } trail.push([P.x, P.z]); if (trail.length > 90) trail.shift(); }
      const here = p.y > -400; if (heat && !here && T > at && trail.length > 14 && jeep.ready) { let i = Math.max(0, trail.length - 34); const a = trail[i], b = trail[i + 1]; p.set(a[0], floor(a[0], a[1], P.y + 1), a[1]); jeep.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); jeep.v = 9; jeep.k.x = jeep.k.z = jeep.w = jeep.harm = 0; jeep.g.visible = true; jeep.i = i; }
      if (!here) return; const d = near(); jeep.t = (jeep.t || 0) + dt; const on = heat > 0, f = on ? Math.sin(T * 15) : 0; blue.forEach((m, i) => { const w = on ? Math.max(0, i ? -f : f) : 0; m.material.color.setRGB(.05 + w * .3, .12 + w * .7, .4 + w * 2.4); glow[i].material.uniforms.k.value = w * 1.5; });
      if (on && T > cry) { cry = T + 1.18; sound('siren', p, 1); }
      // the way: the nearest point of your own trail, then a few steps on; close to you it drives straight at you
      let want = 0; if (on || park < 1) { let n = 0, best = 1e9; for (let i = 0; i < trail.length; i++) { const l = Math.hypot(trail[i][0] - p.x, trail[i][1] - p.z); if (l < best) { best = l; n = i; } } const g = d < 10 ? [P.x, P.z] : trail[Math.min(trail.length - 1, n + 3 + (Math.abs(jeep.v) * .22 | 0))], a = wrap(Math.atan2(g[0] - p.x, g[1] - p.z) - jeep.yaw); want = on ? clamp((d - 6.5) * 1.5, 0, K.top) * (1 - Math.min(.7, Math.abs(a) * .7)) : 0; jeep.yaw += clamp(a * 3, -1.9, 1.9) * Math.min(1, jeep.v / 3) * dt; jeep.steer += (clamp(-a * 2, -1, 1) - jeep.steer) * ease(7, dt); }
      jeep.v += clamp(want - jeep.v, -13 * dt, K.acc * dt); const s = Math.sin(jeep.yaw), c = Math.cos(jeep.yaw); p.x += (s * jeep.v + jeep.k.x) * dt; p.z += (c * jeep.v + jeep.k.z) * dt; jeep.yaw += jeep.w * dt; jeep.k.x *= Math.exp(-dt * 5); jeep.k.z *= Math.exp(-dt * 5); jeep.w *= Math.exp(-dt * 4); crash.wall(jeep); crash.against(jeep); jeep.loose = 0;
      const y0 = floor(p.x + s * 1.5, p.z + c * 1.5, p.y), y1 = floor(p.x - s * 1.5, p.z - c * 1.5, p.y); p.y += ((y0 + y1) / 2 - p.y) * ease(12, dt); jeep.pitch = (jeep.pitch || 0) + (clamp(Math.atan2(y1 - y0, 3), -.4, .4) - (jeep.pitch || 0)) * ease(9, dt); crash.springs(jeep, dt, 0, 0); jeep.g.rotation.set(jeep.pitch + jeep.sp, jeep.yaw, jeep.rp, 'YXZ'); if (jeep.wheels) for (const w of jeep.wheels) { w.w.rotation.x += jeep.v / jeep.wr * dt; if (w.front) w.o.rotation.y = -jeep.steer * .5; }
      if (on) { const v = S.drive ? Math.abs(S.drive.v) : S.speed; held = d < 11 && v < 2 ? held + dt : Math.max(0, held - dt * 2); lost = d > 105 ? lost + dt : 0; if (held > 1.6) { const n = heat > 1 ? 300 : 100; fine(n); onEvent({ type:'warn', text:`${why}. You pay a fine of ${n} points` }); heat = 0; why = ''; park = 1; off = T; } else if (lost > 5) { onEvent({ type:'note', text:'You got away from the police' }); gone(); why = ''; } }
      else if (d > 70 || T - off > 40 && d > 30) gone();
    },
    dispose() { group.remove(caps); caps.dispose(); const i = cars.indexOf(jeep); if (i >= 0) cars.splice(i, 1); },
  };
}
