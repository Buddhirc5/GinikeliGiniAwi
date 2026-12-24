// What a fight leaves behind: holes where bullets hit, black ground where something blew up. And the light of street lamps at night.
import * as THREE from 'three';
import { DECALS } from './goodsmap.js';
import { moon, wind } from './wind.js';

const V = () => new THREE.Vector3(), MAX = 56;
export function createHoles({ T, group, ray }) {
  const g = new THREE.PlaneGeometry(1, 1), cell = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), m = new THREE.MeshLambertMaterial({ map:T.marks, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-5, polygonOffsetUnits:-5 }); g.setAttribute('aCell', cell);
  m.onBeforeCompile = s => { s.vertexShader = 'attribute vec4 aCell;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = mix(aCell.xy, aCell.zw, uv);'); }; m.customProgramCacheKey = () => 'holes';
  const im = new THREE.InstancedMesh(g, m, MAX), a = V(), b = V(), c = V(), n = V(), o = V(), d = V(), Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), r = new THREE.Quaternion(), M = new THREE.Matrix4(), S = V(); im.frustumCulled = false; im.count = 0; im.renderOrder = 1; group.add(im); let i = 0;
  function put(name, p, nn, size) { q.setFromUnitVectors(Z, nn); r.setFromAxisAngle(Z, Math.random() * 6.28); q.multiply(r); o.copy(p).addScaledVector(nn, .012); im.setMatrixAt(i, M.compose(o, q, S.set(size, size, 1))); const [u0, v0, u1, v1] = DECALS[name]; cell.setXYZW(i, u0, v0, u1, v1); cell.needsUpdate = im.instanceMatrix.needsUpdate = true; i = (i + 1) % MAX; im.count = Math.min(MAX, Math.max(im.count, i || MAX)); }
  return {
    /** A bullet from `from` along `dir` hit something hard at `p`. */
    shot(from, dir, p, wood) {
      const t = p.distanceTo(from), e = .02; a.set(-dir.z, 0, dir.x).normalize(); b.crossVectors(a, dir).normalize(); const hit = (u, v, out) => { d.copy(dir).addScaledVector(a, u * e).addScaledVector(b, v * e).normalize(); const l = ray(from, d, t + 6); out.copy(from).addScaledVector(d, l); return Math.abs(l - t) < .4 + t * .15; }; const h1 = hit(1, 0, c), h2 = hit(0, 1, n); if (!h1 || !h2) return; c.sub(p); n.sub(p); n.crossVectors(c, n).normalize(); if (n.dot(dir) > 0) n.negate(); if (!(n.lengthSq() > .5)) return;
      const floor = n.y > .7; put(floor ? 'dust' : wood ? 'wood' : ['plaster', 'concrete', 'plaster', 'brick'][Math.random() * 4 | 0], p, n, floor ? .22 : .13 + Math.random() * .08);
    },
    burn(p, size) { n.set(0, 1, 0); put('scorch', p, n, size); },
    clear() { im.count = i = 0; },
  };
}

/** Light round the lamps when it is dark: a glow at the lamp and a warm circle on the road. list: [x, y of the lamp, z, y of the ground] */
export function lampLight(group, list) {
  const g = new THREE.InstancedBufferGeometry(), a = [], k = []; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [x, y, z, f] of list) { a.push(x, y, z, x, f + .04, z); k.push(0, 1); }
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(a), 3)); g.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(k), 1)); g.instanceCount = k.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms:{ uMoon:moon, uWind:wind.uWind }, transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-6, vertexShader:`attribute vec3 aAt; attribute float aKind; uniform float uMoon; varying vec2 vP; varying float vK; varying float vA;
    void main() { vP = position.xy; vK = aKind; vec4 w = modelMatrix * vec4(aAt, 1.); float d = distance(w.xyz, cameraPosition); vA = uMoon * smoothstep(mix(900., 210., aKind), mix(500., 120., aKind), d); if (vA < .01) { gl_Position = vec4(2., 2., 2., 1.); return; } vec4 p; if (aKind > .5) p = viewMatrix * vec4(w.xyz + vec3(position.x, 0., position.y) * 7.5, 1.); else { p = viewMatrix * w; p.xy += position.xy * (1.1 + d * .008); } gl_Position = projectionMatrix * p; }`,
    fragmentShader:'varying vec2 vP; varying float vK; varying float vA; void main() { float d = length(vP); if (d > 1.) discard; float a = vK > .5 ? pow(1. - d, 1.7) * .34 : pow(1. - d, 3.) * .8 + exp(-d * 22.) * 1.2; gl_FragColor = vec4(vec3(1., .74, .42) * a * vA, 1.); }' })); m.frustumCulled = false; m.renderOrder = 4; m.matrixAutoUpdate = false; group.add(m); m.onBeforeRender = () => {}; return m;
}
