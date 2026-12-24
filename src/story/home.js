// Your things inside Mandiraya: furniture, the armoury with every gun, and what you can do there.
// Nothing is fetched before you come near, and only the floor you are on is drawn.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { loadStory } from './land.js';
import { PLAYABLE } from '../../shared/guns.js';
import { AXIS, PALACE as H, GARAGE, inEstate } from './ground.js';

const PI = Math.PI, W = PI / 2, BASE = import.meta.env?.BASE_URL ?? '/', F = H.y0 + .01, G = H.y1 + .01, C0 = H.y1 - .32, X = AXIS;
/** [model, x from the middle of the palace, y, z, yaw, size, walk through it?] */
const LOW = [
  ['chandelier', 0, H.top - .2 - 1.04 * 3.4, -123.7, 0, 3.4, 1], ['chandelier', -16.5, C0 - 1.25, -119.8, 0, 1.2, 1], ['chandelier', -16.5, C0 - 1.35, -131.8, 0, 1.3, 1], ['chandelier', 16.5, C0 - 1.25, -131.8, 0, 1.2, 1],
  ['bust', -3.6, F + 1, -127.6, 0, 1.5], ['bust', 3.6, F + 1, -127.6, 0, 1.5], ['plant', -10.1, F, -115, 0, 5], ['plant', 10.1, F, -115, 1, 5], ['plant', -10.1, F, -137, 2, 5], ['plant', 10.1, F, -137, 3, 5], ['arm', -8, F, -115.3, PI, 1.1], ['arm', 8, F, -115.3, PI, 1.1], ['vase', -9.9, F, -123.6, 0, 5], ['vase', 9.9, F, -123.6, 0, 5],
  ['elephant', -6.9, 1.33, H.z + H.d + 6.9, 0, 11, 1], ['elephant', 6.9, 1.33, H.z + H.d + 6.9, PI, 11, 1],
  // the sitting room
  ['sofa3', -16.5, F, -115.1, PI, 1.1], ['coffee', -16.5, F, -117.2, 0, 1], ['sofa', -20, F, -116.9, W, 1.3], ['arm', -13.3, F, -116.9, -W, 1.15], ['cabinet', -20, F, -125.2, 0, 1.1], ['commode', -12.9, F, -125.4, 0, 1.1], ['mirror', -12.9, F + 1.62, -125.84, 0, 1.7, 1], ['horse', -13.1, F + 1.33, -125.4, 0, 1.6, 1], ['plant', -21.2, F, -114.9, 1, 5.4], ['tv', -19.6, F + 2.6, -125.2, .2, .01, 1], ['frame', -11.17, F + 2.3, -123.7, -W, 3, 1], ['frame', -11.17, F + 2.3, -116.4, -W, 3, 1],
  // the dining room
  ['table', -16.5, F, -130.72, W, 1], ['table', -16.5, F, -132.92, W, 1], ...[-129.9, -131.2, -132.4, -133.7].flatMap(z => [['chair', -17.6, F, z, W, 1.05, 1], ['chair', -15.4, F, z, -W, 1.05, 1]]), ['chair', -16.5, F, -129.1, PI, 1.05, 1], ['chair', -16.5, F, -134.6, 0, 1.05, 1], ['lamp', -16.5, F + .88, -130.9, 0, 1.1, 1], ['lamp', -16.5, F + .88, -132.8, 0, 1.1, 1], ['commode', -11.6, F, -128, -W, 1.1], ['vase', -11.6, F + 1.33, -128, 0, 2.4, 1], ['cabinet', -20, F, -126.8, PI, 1.1], ['frame', -11.17, F + 2.4, -135.2, -W, 3.4, 1], ['plant', -12, F, -137, 0, 5],
  // the film room
  ['sofa3', 13.4, F, -130.6, 0, 1.15], ['arm', 10.5 + 5.7, F, -130.4, -.5, 1.15], ['coffee', 13.4, F, -128.6, 0, .9], ['table', 18, F, -134.6, 0, .8], ['chess', 18, F + .71, -134.6, 0, 1, 1], ['chair', 18, F, -133.6, PI, 1.05, 1], ['chair', 18, F, -135.6, 0, 1.05, 1], ['plant', 21.1, F, -137, 0, 5.2], ['tv', 11.9, F, -137.2, 0, 1.6], ['commode', 20, F, -126.8, PI, 1.1], ['elephant', 20, F + 1.33, -126.8, .3, 4, 1],
  // the armoury
  ['ammo', 15.6, F + .95, -117, .3, 1.4, 1], ['ammo', 15.95, F + .95, -116.8, -.2, 1.4, 1], ['ammo', 15.75, F + 1.2, -116.9, .1, 1.4, 1], ['crate', 12.1, F, -114.9, 0, 1.1], ['crate', 12.15, F + .51, -114.9, .06, 1.1, 1], ['crate', 20.9, F, -116.2, W, 1.1], ['crate', 20.9, F + .51, -116.2, W, 1.1, 1], ['chest', 20.9, F, -124.9, -W, 1.15], ['lion', 16.5, F + 4.25, -125.86, 0, 1.4, 1],
];
const UP = [
  ['bed', -19.4, G, -123.9, 0, 1.42], ['commode', -12.6, G, -125.4, 0, 1.1], ['mirror', -12.6, G + 1.62, -125.84, 0, 1.9, 1], ['arm', -13.4, G, -115.6, -2.4, 1.15], ['coffee', -15.2, G, -115.6, 0, .7], ['plant', -21.1, G, -114.9, 0, 5.4], ['commode', -21.3, G, -125.4, 0, .62], ['lamp', -21.3, G + .75, -125.4, 0, 1.1, 1], ['frame', -19.4, G + 2.9, -125.84, 0, 4, 1], ['chandelier', -16.5, H.top - 1.35, -119.8, 0, 1.2, 1], ['cabinet', -12, G, -122.2, -W, 1],
  ['sofa', -16.5, G, -134.6, 0, 1.4], ['sofa', -16.5, G, -129.4, PI, 1.4], ['coffee', -16.5, G, -132, 0, 1.1], ['chess', -16.5, G + .5, -132, 0, .8, 1], ['cabinet', -20, G, -126.8, PI, 1.1], ['plant', -12, G, -137, 1, 5], ['chandelier', -16.5, H.top - 1.35, -132, 0, 1.2, 1],
  ['table', 16.5, G, -122.6, 0, 1.05], ['arm', 16.5, G, -124.1, 0, 1.1], ['chair', 15.7, G, -120.9, PI, 1.05, 1], ['chair', 17.3, G, -120.9, PI, 1.05, 1], ['horse', 17.3, G + .93, -122.6, .4, 1.9, 1], ['lamp', 15.7, G + .93, -122.8, 0, 1, 1], ['cabinet', 12.4, G, -125.2, 0, 1.1], ['cabinet', 20.5, G, -125.2, 0, 1.1], ['frame', 16.5, G + 3.6, -125.84, 0, 3.6, 1], ['plant', 21.1, G, -114.9, 0, 5.4], ['chandelier', 16.5, H.top - 1.35, -119.8, 0, 1.2, 1],
  ['bed', 13.6, G, -128.1, PI, 1.42], ['commode', 18.4, G, -126.8, PI, 1.1], ['mirror', 18.4, G + 1.62, -126.16, PI, 1.7, 1], ['arm', 18, G, -136.2, -.5, 1.15], ['plant', 21.1, G, -137, 2, 5.2], ['chandelier', 16.5, H.top - 1.35, -132, 0, 1.2, 1],
  ['bust', -9.8, G, -114.9, .6, 2.2], ['bust', 9.8, G, -114.9, -.6, 2.2], ['plant', -10, G, -137, 0, 5], ['plant', 10, G, -137, 0, 5], ['sofa', -9.9, G, -125.2, W, 1.2], ['sofa', 9.9, G, -125.2, -W, 1.2],
];
const g0 = GARAGE[0] - X, YARD = [
  ['chest', g0 + 4, .03, -123.3, 0, 1.4], ['cart', g0 + 6.6, .03, -123, .15, 1], ['shelf', g0 + 11.6, .03, -123.4, 0, 1], ['chest', g0 + 20, .03, -123.3, 0, 1.4], ['shelf', g0 + 27.6, .03, -123.4, 0, 1], ['cart', g0 + 36.4, .03, -123, -.3, 1], ['shelf', g0 + 43.6, .03, -123.4, 0, 1], ['crate', g0 + 33, .03, -123.3, 0, 1.2],
  ...[-58, -70].flatMap(z => [['street', -5, 0, z, W, 1.15], ['street', 5, 0, z, -W, 1.15]]), ...[[-14.6, -96.5], [14.6, -96.5], [30, -85], [46, -85], [62, -85], [78, -85], [-14, -73], [14, -73], [-27, -112], [-27, -140], [-10, -152], [10, -152], [-4, -172], [40, -160]].map(([x, z]) => ['street', x, 0, z, 0, 1.15]),
];
const RACK = [['klb56', 0, 0], ['kadala', 0, 1], ['mama12', 0, 2], ['bambara', 1, 0], ['podi9', 1, 1], ['peek', 2, 0], ['ginikeli', 2, 1], ['kukula', 2, 2], ['thunpara', 3, 0], ['loku50', 3, 1]], LONG = { podi9:.42, loku50:.5, bambara:.85, peek:1.35, kukula:.95, ginikeli:.95 }, LX = [12.3, 14, 18.95, 20.65];

export function createHome({ land, group, stage, hud, P, S, onEvent, audio, fill, rides, calm, rest }) {
  const root = new THREE.Group(), low = new THREE.Group(), up = new THREE.Group(), yard = new THREE.Group(), guns = new THREE.Group(); root.add(low, up, yard, guns); group.add(root); root.visible = false; let asked = null; const solid = land.solid, shut = [];
  const T = [['low', low, LOW], ['up', up, UP], ['yard', yard, YARD]], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), UPV = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), sz = new THREE.Vector3();
  async function fetchAll() {
    const names = [...new Set([...LOW, ...UP, ...YARD].map(a => a[0]))];
    await Promise.all(names.map(async n => {
      const g = await loadStory('h_' + n), b = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()), y0 = new THREE.Box3().setFromObject(g).min.y; land.lit(g);
      for (const [, into, list] of T) { const mine = list.filter(a => a[0] === n && a[5] > .05); if (!mine.length) continue;
        g.traverse(o => { if (!o.isMesh) return; const im = new THREE.InstancedMesh(o.geometry, o.material, mine.length); mine.forEach(([, x, y, z, a, s], i) => im.setMatrixAt(i, m4.compose(at.set(X + x, y - y0 * s, z), q.setFromAxisAngle(UPV, a), sz.set(s, s, s)).multiply(o.matrixWorld))); im.castShadow = n !== 'frame' && n !== 'mirror'; im.receiveShadow = true; im.matrixAutoUpdate = false; im.computeBoundingSphere(); into.add(im); });
        for (const [, x, y, z, a, s, open] of mine) if (!open) { const k = n === 'plant' || n === 'street' ? .35 : 1, c = Math.abs(Math.cos(a)), e = Math.abs(Math.sin(a)), w = (b.x * c + b.z * e) * s / 2 * k, d = (b.x * e + b.z * c) * s / 2 * k; shut.push(solid.add(X + x - w, X + x + w, z - d, z + d, y + b.y * s, y - .1)); } }
    }));
    const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), box = new THREE.Box3();
    await Promise.all([...RACK.map(async ([id, c, row]) => {
      const m = (await L.loadAsync(`${BASE}models/${id}.glb`)).scene, h = new THREE.Group(); land.lit(m); box.setFromObject(m); box.getSize(sz); box.getCenter(at); const k = LONG[id] ? LONG[id] / Math.max(sz.x, sz.z) : 1.05; m.position.sub(at); h.add(m); if (sz.z > sz.x) m.position.applyAxisAngle(UPV, W), m.rotation.y = W; h.scale.setScalar(k * 1.3); h.position.set(X + LX[c], F + 2.72 - row * .72, -125.72); guns.add(h);
    }), L.loadAsync(`${BASE}models/polbomba.glb`).then(({ scene:m }) => { land.lit(m); for (let i = 0; i < 6; i++) { const c = m.clone(true); c.position.set(X + 16.7 + (i % 3) * .3, F + .95 + .1, -117.1 + (i / 3 | 0) * .3); c.rotation.y = i * 1.3; c.scale.setScalar(1.25); guns.add(c); } })]);
    root.traverse(o => { o.updateMatrix?.(); }); try { root.visible = low.visible = up.visible = yard.visible = guns.visible = true; await stage.renderer.compileAsync(root, stage.camera, stage.scene); } catch (e) { console.warn('home shaders', e); }
  }
  const near = (x, z, r, y) => Math.abs(P.y - y) < 1.4 && Math.hypot(P.x - X - x, P.z - z) < r;
  function armoury() { hud.pick('Your armoury', [['Bombs and bullets', 'Fill up', () => { fill(); onEvent({ type:'note', text:'Everything is full' }); }], ...PLAYABLE.map(g => [g.name, g.cls, () => { fill(true); onEvent({ type:'gun', id:g.id }); }])], 'guns'); }
  return {
    root, get ready() { return asked === true; },
    /** May a dialog stay open here? */
    near:() => near(16.5, -119.5, 7.5, F), at:() => inEstate(P.x, P.z) && P.y < 40,
    offer() {
      if (near(16.5, -120.5, 5.3, F) && P.z > -125.8) return ['Open the armoury', armoury];
      if (near(-18, -121.8, 2.4, G) || near(13.6, -130.4, 2.4, G)) return calm() ? ['Sleep', () => { hud.shade(2.6); rest(); }] : null; return null;
    },
    update() {
      const d = Math.max(Math.abs(P.x + 318) - 74, Math.abs(P.z + 130) - 70, 0); if (d < 120 && !asked) { asked = fetchAll().then(() => { asked = true; }, e => { console.warn('home', e); asked = null; }); } if (asked !== true) { root.visible = false; return; }
      root.visible = d < 60 && P.y < 60; if (!root.visible) return; const h = Math.max(Math.abs(P.x - X) - H.w, Math.abs(P.z - H.z) - H.d, 0), inside = h < .3; low.visible = h < 26 && (!inside || P.y < 4.5 || Math.abs(P.x - X) < 11.5); up.visible = h < 16 && (inside ? P.y > 1.6 || Math.abs(P.x - X) < 11.5 : P.y > 4); yard.visible = !inside || P.y < 4; guns.visible = near(16.5, -119.5, 11, F);
    },
    dispose() { for (const o of shut) o.on = false; void rides; void audio; void S; },
  };
}
