// Renderer, cameras, lights, model cache and adaptive resolution. Draws the world, then the gun on top.
import { createPost, POST } from './post.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createFx } from './fx.js';
import { createGunView } from './gunview.js';

const LONG_FOV = THREE.MathUtils.degToRad(65);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Small studio: warm window, cool strip and dark floor. Baked once to a blurred cube, used for all reflections. */
function studio(renderer) {
  const s = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1), mats = [];
  const panel = (hex, k, x, y, z, w, h, d, back) => { const m = new THREE.MeshBasicMaterial({ color:new THREE.Color(hex).multiplyScalar(k), side:back ? THREE.BackSide : THREE.FrontSide }); mats.push(m); const o = new THREE.Mesh(box, m); o.position.set(x, y, z); o.scale.set(w, h, d); s.add(o); };
  panel(0x7c8388, .42, 0, 0, 0, 20, 12, 20, true);
  panel(0x2c2d30, .5, 0, -5.8, 0, 19.8, .3, 19.8);
  panel(0xfff4e4, 7, -5, 5.6, 2, 7, .2, 5); panel(0xfff0dc, 4, -9.6, 1.5, -2, .2, 5, 6);
  panel(0xbfe0ff, 6, 9.6, 2.2, -5, .2, 4, 3); panel(0xcfe4ff, 4.5, 3, 5.6, -7, 9, .2, 1.4);
  panel(0xffffff, 3, 0, 3, 9.7, 12, 1.2, .2); panel(0x11151a, 1, 5, -1, 9.6, 6, 6, .2); panel(0x14181c, 1, -9.5, -2.5, 5, .2, 4, 6);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .035, .1, 40); g.dispose(); box.dispose(); mats.forEach(m => m.dispose());
  return t;
}

const SMALL = 768;
/** Pictures inside models arrive as image bitmaps. three.js sets no direction for those and trusts the browser, but a bitmap it has to shrink, and any
 *  bitmap on an iPhone, then takes the direction of the picture before it: clothes land on the wrong part of the body. So: shrink them here, and set it. */
let most = 1e9; { const load = THREE.ImageBitmapLoader.prototype.load; THREE.ImageBitmapLoader.prototype.load = function (url, done, ...more) { return load.call(this, url, async im => { try { im = await smaller(im, most); } catch {} done?.(im); }, ...more); }; }
async function smaller(im, max) {
  const k = max / Math.max(im?.width || 0, im?.height || 0); if (!im || k >= 1) return im; const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  if (!globalThis.createImageBitmap) return c; const out = await createImageBitmap(c); c.width = c.height = 0; im.close?.(); return out;
}
/** A bitmap goes to the graphics chip the way it is, whatever was set for the picture before. */
function upright(gl) {
  let flip = false; const set = gl.pixelStorei; gl.pixelStorei = function (n, v) { if (n === gl.UNPACK_FLIP_Y_WEBGL) flip = !!v; set.call(gl, n, v); };
  for (const n of ['texImage2D', 'texSubImage2D', 'texSubImage3D']) { const f = gl[n]; gl[n] = function (...a) { if (!flip || !(globalThis.ImageBitmap && a[a.length - 1] instanceof ImageBitmap)) return f.apply(gl, a); set.call(gl, gl.UNPACK_FLIP_Y_WEBGL, false); f.apply(gl, a); set.call(gl, gl.UNPACK_FLIP_Y_WEBGL, true); }; }
}
/** The pictures of a model at the size a tired phone can hold. */
async function shrink(root) {
  const all = new Set(); root.traverse(o => { for (const m of [].concat(o.material || [])) for (const k in m) if (m[k]?.isTexture) all.add(m[k].source); });
  await Promise.all([...all].map(async s => {
    const im = s.data, o = await smaller(im, SMALL); if (o !== im) { s.data = o; s.needsUpdate = true; }
  }));
}

/** light: smaller pictures, for a phone that ran out of memory before. */
export async function createStage({ canvas, light = false }) {
  const dpr0 = Math.min(window.devicePixelRatio || 1, light ? 1.6 : 2);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:light || (window.devicePixelRatio || 1) < 2, powerPreference:'high-performance', stencil:false });
  renderer.debug.checkShaderErrors = !!import.meta.env?.DEV; renderer.setClearColor(0, 0); renderer.autoClear = false; renderer.info.autoReset = false;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.08;
  upright(renderer.getContext()); most = light ? SMALL : 1e9;
  if (light) renderer.capabilities.maxTextureSize = SMALL;            // three makes bigger pictures smaller by itself
  const post = light ? null : createPost(renderer, { smooth:(window.devicePixelRatio || 1) >= 2 }); POST.on = !!post;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(65, 1, .05, 400);
  let env = studio(renderer); scene.environment = env.texture; scene.environmentIntensity = .55;
  const hemi = new THREE.HemisphereLight(0xdfeaff, 0x6b5a48, 1.1), sun = new THREE.DirectionalLight(0xfff0d8, 2.2); sun.position.set(-3, 6, 3); scene.add(hemi, sun);

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), cache = new Map();
  const load = name => {
    if (!cache.has(name)) cache.set(name, loader.loadAsync(`${import.meta.env?.BASE_URL ?? '/'}models/${name}.glb`).then(async ({ scene:g }) => {
      g.traverse(o => { if (!o.isMesh) return; if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals(); for (const m of [].concat(o.material)) { m.flatShading = false; if (m.map) m.map.anisotropy = 4; } });
      if (light) await shrink(g);
      g.updateMatrixWorld(true); return g;
    }).catch(e => { cache.delete(name); throw e; }));
    return cache.get(name);
  };

  let w = 1, h = 1, zoomTo = 1, bright = .7, brightTo = .7, night = false;
  // Adaptive resolution
  let scale = 1, frames = 0, t0 = 0, good = 0, ceiling = 1, last = 0, before = 0, useless = 0, frozen = false, jerks = 0; const LOW = light ? .75 : .55;
  const applySize = () => { renderer.setPixelRatio(dpr0 * scale); renderer.setSize(w, h, false); };
  let wide = 0;
  const lens = () => { camera.fov = Math.min(100, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(stage.fovY / 2) / stage.zoom)) + wide); camera.updateProjectionMatrix(); };
  function adapt() {
    const now = performance.now(); if (now - last > 120 && (now - last > 250 || ++jerks < 6)) { frames = 0; t0 = now; } else if (now - last < 60) jerks = 0; last = now;      // tab was hidden, or something was loading: that says nothing about the speed
    if (!t0) t0 = now; if (++frames < 50) return;
    const fps = frames * 1000 / (now - t0); frames = 0; t0 = now; stage.fps = fps; if (frozen) return;
    if (before) { if (fps < before * 1.06) useless++; else useless = 0; before = 0; if (useless >= 2) { scale = 1; frozen = true; applySize(); return; } }  // capped by the system (low power mode): resolution is not the limit
    if (fps < 50 && stage.world && post && post.level > 1 && scale < .9) { post.level = 1; good = 0; }      // first without the costly light, then a smaller picture
    else if (fps < 50 && scale > LOW) { before = fps; ceiling = Math.max(LOW + .05, scale - .08); scale = Math.max(LOW, scale - .15); good = 0; applySize(); }
    else if (fps > 57 && scale < ceiling) { if (++good > 9) { good = 0; scale = Math.min(ceiling, scale + .08); applySize(); } }
  }

  const _q = new THREE.Quaternion();
  const stage = {
    /** true while the camera picture is the background: 3D things must not move against it. */
    anchored:false, world:null, light,
    /** Story mode brings its own sky, sun and fog. null puts the usual lights back. */
    setWorld(land) {
      stage.world = land; if (!land) post?.rest(); camera.far = land ? 1500 : 400; camera.updateProjectionMatrix(); hemi.visible = sun.visible = !land; scene.environment = land ? null : env.texture; scene.fog = land ? land.fog : null; stage.gun.setEnv(land ? land.env : env.texture);
      renderer.shadowMap.enabled = !!land; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFShadowMap; stage.fx.brass.material.envMap = land ? land.env : null; stage.fx.floor(land ? 0 : undefined); if (!land) { camera.position.set(0, 0, 0); stage.fx.setLight(1); } else stage.fx.setLight(1);
    },
    post, renderer, scene, camera, fovY:LONG_FOV, zoom:1, fps:60, wide:0,
    /** Height of the picture in CSS pixels. innerHeight can be too small on an iPhone that was turned. */
    get h() { return h; },
    get quality() { return scale; },
    /** Another place: what was too much there may be easy here. */
    fresh() { if (frozen) return; ceiling = 1; before = useless = good = frames = 0; t0 = 0; if (scale < .85) { scale = .85; applySize(); } },
    get info() { return renderer.info.render; },
    setZoom(z) { zoomTo = Math.max(1, z || 1); },
    resize() {
      const r = canvas.getBoundingClientRect(); w = Math.max(1, Math.round(r.width || window.innerWidth)); h = Math.max(1, Math.round(r.height || window.innerHeight));
      camera.aspect = w / h; stage.fovY = h >= w ? LONG_FOV : 2 * Math.atan(Math.tan(LONG_FOV / 2) * h / w); applySize(); lens(); stage.gun?.resize(w, h);
    },
    setLight(b, n = night) { brightTo = clamp(+b || 0, 0, 1); night = !!n; },
    /** Makes shaders ready for the way the story is drawn. */
    async ready(root) { const nice = post && stage.world; if (nice) post.begin(); const p = renderer.compileAsync(root, camera, root === scene ? undefined : scene); if (nice) renderer.setRenderTarget(null); return p; },
    async loadModel(name) { return (await load(name)).clone(true); },
    update(dt) {
      dt = Math.min(dt, .1);
      if (Math.abs(stage.wide - wide) > .05 || !stage.wide && wide) { wide += (stage.wide - wide) * (1 - Math.exp(-dt * 3)); if (!stage.wide && wide < .1) wide = 0; lens(); }
      const z = stage.zoom + (zoomTo - stage.zoom) * (1 - Math.exp(-dt * 13)), nz = Math.abs(z - zoomTo) < .002 ? zoomTo : z; if (nz !== stage.zoom) { stage.zoom = nz; lens(); }
      bright += (brightTo - bright) * (1 - Math.exp(-dt * 3)); const k = night ? .28 + bright * .5 : .45 + bright * .8;
      if (stage.world) { stage.gun.light(1.05, false); stage.gun.update(dt); stage.fx.update(dt); adapt(); return; }           // story: the place has its own sun
      hemi.intensity = 1.1 * k; sun.intensity = (night ? .9 : 2.2) * k; sun.color.set(night ? 0xbcd0ff : 0xfff0d8); scene.environmentIntensity = .55 * k; stage.fx.setLight(Math.min(1, .35 + k * .6));
      stage.gun.light(k, night); stage.gun.update(dt); stage.fx.update(dt); adapt();
    },
    render() {
      renderer.info.reset(); renderer.clear();
      _q.copy(camera.quaternion); if (!stage.anchored) camera.quaternion.multiply(stage.fx.shakeQ); camera.updateMatrixWorld();
      const nice = post && stage.world; if (nice) { post.begin(); renderer.clear(); } renderer.render(scene, camera); if (nice) post.end(camera);
      camera.quaternion.copy(_q); camera.updateMatrixWorld();
      if (stage.gun.visible) { renderer.clearDepth(); renderer.render(stage.gun.scene, stage.gun.camera); }
    },
  };
  stage.fx = createFx({ scene, camera });
  stage.gun = createGunView({ stage, load, env:env.texture });
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { env = studio(renderer); if (!stage.world) { scene.environment = env.texture; stage.gun.setEnv(env.texture); } });
  stage.resize();
  return stage;
}
