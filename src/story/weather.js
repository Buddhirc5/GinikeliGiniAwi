// The weather: sun, clouds, wind, rain and thunder. It changes slowly on its own, or stays as you set it in the pause menu.
import * as THREE from 'three';
import { wind, wet, gale, moon } from './wind.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (r, dt) => 1 - Math.exp(-dt * r), PI = Math.PI;
/** clouds, rain, wind, dark, evening gold, morning mist: 0..1 */
const SKY = { sunny:[0, 0, 0, 0, 0, 0], golden:[0, 0, .2, 0, 1, .12], misty:[.12, 0, 0, 0, .1, 1], night:[0, 0, .1, 0, 0, 0, 1], windy:[.3, 0, 1, 0, 0, 0], cloudy:[1, 0, .25, .15, 0, .1], rain:[1, .62, .4, .55, 0, .1], storm:[1, 1, 1, 1, 0, 0] };
const NEXT = { sunny:['golden', 'golden', 'cloudy', 'windy'], golden:['night', 'night', 'cloudy'], night:['misty'], misty:['sunny'], windy:['sunny', 'cloudy', 'golden'], cloudy:['rain', 'rain', 'sunny', 'golden'], rain:['cloudy', 'storm', 'misty'], storm:['rain', 'cloudy'] }, STAY = { sunny:[90, 150], golden:[120, 180], night:[150, 210], misty:[60, 100], windy:[60, 110], cloudy:[50, 90], rain:[70, 120], storm:[45, 80] };
export const KINDS = ['auto', ...Object.keys(SKY)];

export function createWeather({ stage, land, audio, group, onEvent }) {
  const now = [0, 0, 0, 0, 0, 0, 0], V = () => new THREE.Vector3(); let mode = 'auto', kind = 'sunny', left = 80, flash = 0, bolt = 9, thunder = [], roof = 0, look = 0, dryT = 0;
  /* ---------- drops: thin strips that fall round the camera ---------- */
  const N = 1500, box = new THREE.InstancedBufferGeometry(); box.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); box.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(N * 3); for (let i = 0; i < s.length; i++) s[i] = Math.random(); box.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s, 3));
  const u = { uAt:{ value:V() }, uT:{ value:0 }, uRain:{ value:0 }, uDry:{ value:0 }, uBlow:{ value:new THREE.Vector2() }, uLight:{ value:1 } };
  const drops = new THREE.Mesh(box, new THREE.ShaderMaterial({ uniforms:u, transparent:true, depthWrite:false, side:THREE.DoubleSide, vertexShader:`uniform vec3 uAt; uniform float uT; uniform float uDry; uniform vec2 uBlow; attribute vec3 aSeed; varying float vA; varying float vY;
    void main() { vec3 S = vec3(22., 13., 22.), v = vec3(uBlow.x, -11. - aSeed.y * 3., uBlow.y), p = aSeed * S; p.y += v.y * uT; p.xz += v.xz * uT; p = mod(p - uAt + S * .5, S) - S * .5; vec3 w = uAt + p, dir = normalize(v), side = normalize(cross(dir, w - cameraPosition)); float d = length(w.xz - cameraPosition.xz);
      w += dir * -(position.y * (.42 + aSeed.x * .3)) + side * position.x * (.0032 + d * .00062); vA = smoothstep(11., 7., d) * smoothstep(.5 + uDry * 4.5, 1.4 + uDry * 5., d); vY = position.y; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, fragmentShader:'uniform float uRain; uniform float uLight; varying float vA; varying float vY; void main() { gl_FragColor = vec4(vec3(.78, .84, .9) * uLight, vA * uRain * .42 * sin(vY * 3.14)); }' })); drops.frustumCulled = false; drops.renderOrder = 6; drops.visible = false; group.add(drops);
  /* ---------- rings where they hit the ground ---------- */
  const R = 260, rg = new THREE.InstancedBufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1], 3)); rg.setIndex([0, 1, 2, 0, 2, 3]); rg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s.slice(0, R * 3), 3)); const ru = { ...u, uY:{ value:0 } };
  const rings = new THREE.Mesh(rg, new THREE.ShaderMaterial({ uniforms:ru, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-8, vertexShader:`uniform vec3 uAt; uniform float uT; uniform float uY; uniform float uDry; attribute vec3 aSeed; varying vec2 vP; varying float vK;
    void main() { float t = uT * (1.9 + aSeed.y) + aSeed.z * 7., c = floor(t); vK = fract(t); vec2 q = fract(aSeed.xz + vec2(sin(c * 12.9 + aSeed.x * 78.), sin(c * 4.7 + aSeed.y * 37.)) * 43.) * 18.; q = mod(q - uAt.xz + 9., 18.) - 9.; float r = .03 + vK * .11; vP = position.xz; vK = mix(vK, 1., max(smoothstep(6., 9., length(q)), uDry * step(length(q), 5.))); gl_Position = projectionMatrix * viewMatrix * vec4(uAt.x + q.x + position.x * r, uY + .03, uAt.z + q.y + position.z * r, 1.); }`, fragmentShader:'uniform float uRain; uniform float uLight; varying vec2 vP; varying float vK; void main() { float d = length(vP), a = smoothstep(.55, .8, d) * smoothstep(1., .85, d) * (1. - vK); if (a < .01) discard; gl_FragColor = vec4(vec3(.85, .9, .95) * uLight, a * min(1., uRain * 1.4) * .6); }' })); rings.frustumCulled = false; rings.renderOrder = 5; rings.visible = false; group.add(rings);
  /* ---------- umbrellas for the people in the street ---------- */
  const uG = (() => { const p = [], c = [], n = 8, H = 0, tri = (a, b, d, g) => { p.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) c.push(g, g, g); }; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, b = (i + 1) / n * PI * 2, P = (t, r, y) => [Math.cos(t) * r, H + y, Math.sin(t) * r], g = i % 2 ? 1 : .9; for (const [r0, r1, y0, y1] of [[0, .3, .2, .15], [.3, .52, .15, 0]]) { tri(P(b, r1, y1), P(a, r1, y1), P(a, r0, y0), g); tri(P(b, r1, y1), P(a, r0, y0), P(b, r0, y0), g); } } for (const [r, t] of [[.012, 3]]) for (let i = 0; i < t; i++) { const a = i / t * 6.28, b = (i + 1) / t * 6.28; tri([Math.cos(a) * r, .2, Math.sin(a) * r], [Math.cos(b) * r, .2, Math.sin(b) * r], [Math.cos(a) * r, -.75, Math.sin(a) * r], .3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; })();
  const UM = 48, HUE = [0x1c1e22, 0x1c1e22, 0x7a1f24, 0x1f3f6e, 0x2c5a3c, 0xc08a2a, 0x6a4a86], brolly = new THREE.InstancedMesh(uG, new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide }), UM), m4 = new THREE.Matrix4(), col = new THREE.Color(); brolly.frustumCulled = false; brolly.castShadow = true; brolly.count = 0; for (let i = 0; i < UM; i++) brolly.setColorAt(i, col.setHex(0x111111)); group.add(brolly); let nb = 0;

  const api = {
    get kind() { return kind; }, get mode() { return mode; }, get now() { return now; },
    /** A name from KINDS. */
    set(m, quick) { if (!KINDS.includes(m)) m = 'auto'; mode = m; if (m !== 'auto') kind = m; else left = 20 + Math.random() * 40; if (quick) for (let i = 0; i < 7; i++) now[i] = SKY[kind][i] || 0; },
    begin() { nb = 0; },
    /** An umbrella over a walker. i: always the same number for the same person. */
    over(i, x, y, z, yaw) { if (now[1] < .12 || i % 5 > 2 || nb >= UM) return; m4.makeRotationY(yaw + i); m4.elements[12] = x + Math.cos(yaw) * .13; m4.elements[13] = y + 1.88; m4.elements[14] = z - Math.sin(yaw) * .13; brolly.setMatrixAt(nb, m4); brolly.setColorAt(nb++, col.setHex(HUE[i % HUE.length])); },
    /** at: the eye. floor: the ground under you. film: inside a train, no drops. sea: 0..1 how near the waves are. */
    update(dt, at, floor, { film = false, sea = 0 } = {}) {
      if (mode === 'auto' && (left -= dt) < 0) { const l = NEXT[kind]; kind = l[Math.random() * l.length | 0]; const [a, b] = STAY[kind]; left = a + Math.random() * (b - a); if (kind === 'rain') onEvent?.({ type:'note', text:'Rain is coming' }); else if (kind === 'storm') onEvent?.({ type:'note', text:'A storm is coming' }); }
      const to = SKY[kind], k = ease(mode === 'auto' ? .16 : .55, dt); for (let i = 0; i < 7; i++) now[i] += ((to[i] || 0) - now[i]) * (i === 1 && to[1] > now[1] && now[0] < .6 ? 0 : k); const [cloud, rain, blow, dark, gold, haze, night] = now; gale.value = blow; wet.value += (clamp(rain * 2.2, 0, 1) - wet.value) * ease(rain * 2.2 > wet.value ? .25 : .05, dt);
      // thunder: the light first, the sound after it
      if (dark > .8 && (bolt -= dt) < 0) { bolt = 9 + Math.random() * 14; flash = 1; thunder.push(1 + Math.random() * 2.4); } flash = Math.max(0, flash - dt * (flash > .55 ? 2.2 : 1.5)); for (let i = thunder.length; i--;) if ((thunder[i] -= dt) < 0) { thunder.splice(i, 1); audio.thunder(); }
      if ((dryT -= dt) < 0) { dryT = .3; roof = rain > .05 && land.solid.at(at.x, at.y + 1.3, at.z, .1) || [2.2, 3.2, 4.4].some(h => rain > .05 && land.solid.at(at.x, at.y + h, at.z, .1)) ? 1 : 0; } look += (roof - look) * ease(6, dt);
      const on = rain > .02 && !film; drops.visible = on; rings.visible = on && at.y - floor < 7; if (on) { const w = wind.uWind.value; u.uAt.value.copy(at); u.uT.value = (u.uT.value + dt) % 600; u.uRain.value = rain; u.uDry.value = look; u.uBlow.value.set(w.x * w.z * 3.2, w.y * w.z * 3.2); u.uLight.value = 1 - dark * .3 - night * .5 + flash * .6; ru.uY.value = floor; box.instanceCount = Math.round(N * clamp(.25 + rain, 0, 1) * (stage.quality < .62 ? .5 : 1)); }
      brolly.count = nb; brolly.visible = nb > 0; if (nb) { brolly.instanceMatrix.needsUpdate = brolly.instanceColor.needsUpdate = true; }
      land.mood(cloud, rain, dark, flash * flash, gold, haze, night); stage.fx.torch = film ? 0 : night; audio.rain(film ? rain * .35 : rain, roof, sea);
    },
    dispose() { for (const m of [drops, rings, brolly]) { m.geometry.dispose(); m.material.dispose(); } wet.value = gale.value = moon.value = 0; stage.fx.torch = 0; },
  };
  return api;
}
