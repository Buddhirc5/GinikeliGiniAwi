// World effects. One instanced quad batch moves every particle on the GPU (no per-frame uploads), one InstancedMesh holds the brass.
import * as THREE from 'three';

const F = { glow:0, puff:1, streak:2, star:3, ring:4, feather:5, splat:6, square:7, chip:8, cross:9, fire:10, flame:11, shell:12 };
const SMOKE = 0, ADD = 1, SOLID = 2, TUMBLE = 3;
const rnd = (a, b) => a + Math.random() * (b - a), rs = a => (Math.random() * 2 - 1) * a;
const FLOOR = -1.45;

/** 4 x 4 sprite atlas painted once in a 2D canvas. */
let atlas;
function makeAtlas() {
  if (atlas) return atlas;
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S * 4;
  const g = c.getContext('2d'); let seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const cell = (i, fn) => { g.save(); g.beginPath(); g.rect(i % 4 * S, (i >> 2) * S, S, S); g.clip(); g.translate(i % 4 * S + S / 2, (i >> 2) * S + S / 2); fn(); g.restore(); };
  const rad = (x, y, R, stops) => { const q = g.createRadialGradient(x, y, 0, x, y, R); stops.forEach(([o, a]) => q.addColorStop(o, typeof a === 'string' ? a : `rgba(255,255,255,${a})`)); g.fillStyle = q; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); };
  const puff = (n, a, hot) => { for (let i = 0; i < n; i++) { const t = r() * 6.28, d = Math.sqrt(r()) * 38, R = 9 + r() * 19, v = hot ? `${255},${200 + r() * 55 | 0},${120 + r() * 120 | 0}` : (x => `${x},${x},${x}`)(190 + r() * 65 | 0); rad(Math.cos(t) * d, Math.sin(t) * d, R, [[0, `rgba(${v},${a})`], [1, `rgba(${v},0)`]]); } };
  cell(F.glow, () => rad(0, 0, 62, [[0, 1], [.12, .75], [.35, .25], [.7, .05], [1, 0]]));
  const soft = () => { g.globalCompositeOperation = 'destination-in'; rad(0, 0, 63, [[0, 1], [.45, .9], [1, 0]]); };
  cell(F.puff, () => { puff(90, .16); soft(); });
  cell(F.fire, () => { puff(50, .3, true); rad(0, 0, 40, [[0, .55], [1, 0]]); soft(); });
  cell(F.streak, () => { for (let y = -60; y < 60; y++) { const k = (y + 60) / 120, a = Math.pow(1 - k, 1.6) * Math.min(1, k * 14), w = 5 + 22 * (1 - k); const q = g.createLinearGradient(-w, 0, w, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.5, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-w, y, w * 2, 1); } });
  cell(F.star, () => { rad(0, 0, 34, [[0, 1], [.35, .8], [1, 0]]); for (let i = 0; i < 9; i++) { g.save(); g.rotate(i / 9 * 6.28 + r() * .5); const L = 34 + r() * 27, w = 5 + r() * 6, q = g.createLinearGradient(0, 0, L, 0); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.5, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, -w); g.quadraticCurveTo(L * .4, -w * .5, L, 0); g.quadraticCurveTo(L * .4, w * .5, 0, w); g.fill(); g.restore(); } });
  cell(F.flame, () => { for (let i = 0; i < 26; i++) { const k = i / 26, R = 6 + 17 * Math.sin(Math.min(1, k * 1.25) * 2.6) * (1 - k * .55); rad((r() - .5) * 9 * k, 52 - k * 104, Math.max(3, R), [[0, .55 * (1 - k * .6)], [1, 0]]); } });
  cell(F.ring, () => { const q = g.createRadialGradient(0, 0, 40, 0, 0, 62); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.7, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-64, -64, 128, 128); });
  cell(F.feather, () => { g.rotate(.3); const q = g.createLinearGradient(-20, 0, 20, 0); q.addColorStop(0, '#fff'); q.addColorStop(.5, '#d8d2c6'); q.addColorStop(1, '#f6f1e8'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 56); g.bezierCurveTo(-30, 30, -24, -30, 3, -56); g.bezierCurveTo(26, -28, 24, 28, 0, 56); g.fill(); g.strokeStyle = '#a89f90'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 62); g.quadraticCurveTo(-3, 0, 3, -52); g.stroke(); g.lineWidth = 1; for (let i = -40; i < 44; i += 7) { g.beginPath(); g.moveTo(0, i + 8); g.lineTo(-19, i - 4); g.moveTo(0, i + 8); g.lineTo(18, i - 4); g.stroke(); } });
  cell(F.splat, () => { g.fillStyle = 'rgba(255,252,240,.93)'; for (let i = 0; i < 13; i++) { const t = i / 13 * 6.28, d = 24 + r() * 14, R = 9 + r() * 10; g.beginPath(); g.arc(Math.cos(t) * d, Math.sin(t) * d, R, 0, 7); g.fill(); } g.beginPath(); g.arc(0, 0, 33, 0, 7); g.fill(); for (let i = 0; i < 6; i++) { const t = r() * 6.28; g.beginPath(); g.arc(Math.cos(t) * 54, Math.sin(t) * 54, 2 + r() * 4, 0, 7); g.fill(); } g.fillRect(-14, 20, 8, 38); g.fillRect(10, 20, 6, 28); rad(4, -3, 21, [[0, '#ffd23a'], [.75, '#ffab14'], [.95, '#f08c00'], [1, 'rgba(240,140,0,0)']]); rad(-3, -10, 7, [[0, .95], [1, 0]]); });
  cell(F.square, () => { g.fillStyle = '#fff'; g.fillRect(-34, -46, 68, 92); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(-34, 0, 68, 46); });
  const shard = () => { g.beginPath(); g.moveTo(-34, 12); g.lineTo(-10, -40); g.lineTo(30, -22); g.lineTo(38, 20); g.lineTo(-4, 42); g.fill(); };
  cell(F.chip, () => { g.fillStyle = '#fff'; shard(); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.moveTo(-34, 12); g.lineTo(4, -2); g.lineTo(38, 20); g.lineTo(-4, 42); g.fill(); });
  cell(F.shell, () => { g.fillStyle = '#f3dcc2'; shard(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(-4, -4, 16, 0, 7); g.fill(); });
  cell(F.cross, () => { rad(0, 0, 26, [[0, 1], [.4, .9], [1, 0]]); rad(0, 0, 60, [[0, .35], [1, 0]]); });
  atlas = new THREE.CanvasTexture(c); atlas.colorSpace = THREE.NoColorSpace; atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.premultiplyAlpha = false;
  return atlas;
}

/** Photographed fire, smoke, flashes and water, 8 x 18. Until it has come, the painted ones are used. Numbers go on after the painted ones. */
const BLAST = 16, BLAZE = 25, CLOUD = 34, BURST = 43, WATER = 52, SPARK = 64, HIT = 73, EMBER = 81, VOLT = 86, GATE = 93, WAVE = 102, SHIELD = 109, HEAD = 112, HEAL = 120, LEVEL = 128, ARRIVE = 136, FIRE = 144, TRACE = 152, photo = { value:null }; let asked = false;
function film() { if (asked) return; asked = true; new THREE.TextureLoader().load(`${import.meta.env?.BASE_URL || '/'}tex/fx3.webp`, t => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 2; t.premultiplyAlpha = false; photo.value = t; }, undefined, () => { asked = false; }); }
const cloud = () => photo.value ? CLOUD + (Math.random() * 9 | 0) : F.puff;

/** Ring buffer of GPU particles. add() writes 20 floats, the shader does the rest. */
export class Particles {
  constructor(cap, floor = -1e3) {
    film(); this.cap = cap; this.i = 0; this.time = 0; this.until = 0; this.lo = cap; this.hi = -1;
    const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.d = new Float32Array(cap * 20).fill(-99); this.buf = new THREE.InstancedInterleavedBuffer(this.d, 20, 1); this.buf.setUsage(THREE.DynamicDrawUsage);
    ['aPos', 'aVel', 'aCol', 'aSize', 'aMisc'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    g.instanceCount = cap;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime:{ value:0 }, uMap:{ value:makeAtlas() }, uFilm:photo, uLight:{ value:1 }, uFloor:{ value:floor }, uThin:{ value:.0072 }, uOver:{ value:.32 } },
      transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor, blendSrcAlpha:THREE.OneFactor, blendDstAlpha:THREE.OneMinusSrcAlphaFactor,
      vertexShader:`
attribute vec4 aPos,aVel,aCol,aSize,aMisc; uniform float uTime,uLight,uFloor,uThin,uOver; varying vec2 vUv; varying vec3 vF; varying vec4 vC; varying float vA;
vec2 shot(float c, vec2 q){ return vec2((mod(c,8.)+q.x*.49+.5)/8., 1.-(floor(c/8.)-q.y*.49+.5)/18.); }
void main(){
  float t=uTime-aPos.w, life=aVel.w, k=t/life;
  if(t<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float mode=floor(aMisc.x/256.), fr=aMisc.x-mode*256., dr=aMisc.y, gr=aMisc.z;
  float ex=exp(-dr*t), e=dr>.001?(1.-ex)/dr:t;
  vec3 p=aPos.xyz+aVel.xyz*e, v=aVel.xyz*ex;
  if(dr>.001&&gr>0.){ float vt=gr/dr; p.y-=vt*(t-e); v.y-=vt*(1.-ex); } else { p.y-=.5*gr*t*t; v.y-=gr*t; }
  bool down=gr>0.&&p.y<uFloor+.02; if(down){ p.y=uFloor+.02; v*=.0; }
  float ku=1.-(1.-k)*(1.-k), s=mix(aSize.x,aSize.y,ku), rot=aSize.z+aSize.w*t*(down?0.:1.);
  float a = mode==1. ? 1.-k*k : mode==0. ? smoothstep(0.,.12,k)*(1.-k)*(1.-k*.3) : 1.-smoothstep(.75,1.,k);
  vec2 q=position.xy; vec4 m;
  if(aMisc.w>0.){
    m=viewMatrix*vec4(p,1.); s=max(s,-m.z*uThin)*step(.0001,s); vec3 vv=(viewMatrix*vec4(v,0.)).xyz; float sp=length(vv)+1e-4; vec3 ax=vv/sp;
    vec3 sd=cross(ax,normalize(m.xyz)); sd=length(sd)>1e-3?normalize(sd):vec3(1.,0.,0.);
    m.xyz+=ax*((q.y-1.)*.5*min(aMisc.w,t+.004)*sp+q.y*s*.5)+sd*q.x*s;
  } else {
    if(mode==3.){ q.x*=cos(rot*1.7)*.9+.1; p.x+=sin(t*2.6+aSize.z*9.)*.12*(1.-ex); }
    float c=cos(rot), n=sin(rot); m=viewMatrix*vec4(p,1.); m.xy+=mat2(c,n,-n,c)*q*s;
  }
  gl_Position=projectionMatrix*m;
  vUv=(vec2(mod(fr,4.),floor(fr/4.))+vec2(position.x,-position.y)*.48+.5)/4.; vUv.y=1.-vUv.y; vF=vec3(0.);
  if(fr>15.5){ float c=fr-16., at=c<.5?k*8.:c>8.5&&c<9.5?3.+abs(mod(t*9.+aSize.z*3.,10.)-5.):c>76.5&&c<77.5?min(8.,min(k*26.,(1.-k)*26.)):c>85.5&&c<86.5?k*6.:c>95.5&&c<96.5?4.+k*2.9:c==104.||c==112.||c==120.?k*6.99:0., f=floor(at); vUv=shot(c+f,position.xy); vF=vec3(shot(c+min(8.,f+1.),position.xy),1.+(at-f)); }
  vC=vec4(aCol.rgb*(mode==1.?1.:uLight),aCol.a*a); vA=mode==1.?uOver:1.;
}`,
      fragmentShader:`uniform sampler2D uMap; uniform sampler2D uFilm; varying vec3 vF; varying vec2 vUv; varying vec4 vC; varying float vA;
void main(){ vec4 t; if(vF.z>.5){ vec4 a1=texture2D(uFilm,vUv),a2=texture2D(uFilm,vF.xy); float m=vF.z-1.; t=mix(a1,a2,m); t.rgb=(a1.rgb*a1.a*(1.-m)+a2.rgb*a2.a*m)/max(.001,t.a); } else t=texture2D(uMap,vUv); float a=t.a*vC.a; if(a<.004) discard; gl_FragColor=vec4(t.rgb*vC.rgb*a,a*vA); }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.visible = false;
  }
  add(frame, mode, x, y, z, vx, vy, vz, life, s0, s1, hex, alpha = 1, drag = 0, grav = 0, stretch = 0, spin = 0, delay = 0) {
    const i = this.i, d = this.d, o = i * 20; this.i = (i + 1) % this.cap;
    d[o] = x; d[o+1] = y; d[o+2] = z; d[o+3] = this.time + delay; d[o+4] = vx; d[o+5] = vy; d[o+6] = vz; d[o+7] = life;
    d[o+8] = (hex >> 16 & 255) / 255; d[o+9] = (hex >> 8 & 255) / 255; d[o+10] = (hex & 255) / 255; d[o+11] = alpha;
    d[o+12] = s0; d[o+13] = s1; d[o+14] = stretch ? 0 : Math.random() * 6.283; d[o+15] = spin; d[o+16] = frame + mode * 256; d[o+17] = drag; d[o+18] = grav; d[o+19] = stretch;
    if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i;
    this.until = Math.max(this.until, this.time + delay + life);
  }
  update(dt) {
    this.time += dt; this.mat.uniforms.uTime.value = this.time; this.mesh.visible = this.until > this.time;
    if (this.hi >= 0) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(this.lo * 20, (this.hi - this.lo + 1) * 20); this.buf.needsUpdate = true; this.lo = this.cap; this.hi = -1; }
  }
  clear() { this.d.fill(-99); this.lo = 0; this.hi = this.cap - 1; this.until = 0; }
}
Particles.F = F; Particles.photo = photo; Particles.cloud = cloud; Particles.P = { BLAST, BLAZE, CLOUD, BURST, WATER, SPARK, HIT, EMBER, VOLT, GATE, WAVE, SHIELD, HEAD, HEAL, LEVEL, ARRIVE, FIRE, TRACE }; Particles.SMOKE = SMOKE; Particles.ADD = ADD; Particles.SOLID = SOLID; Particles.TUMBLE = TUMBLE;

const PARTY = [0xff3b5c, 0xffc21f, 0x2fd6c3, 0x8a5bff, 0xff7a1a, 0x5fe05a, 0xffffff];
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();

/** Cartridge case profile, 1 unit long. */
function caseGeo() {
  const g = new THREE.LatheGeometry([[0, -.5], [.16, -.5], [.16, -.44], [.12, -.42], [.14, -.38], [.14, .3], [.1, .4], [.1, .5], [.08, .5], [.08, .3], [0, .3]].map(p => new THREE.Vector2(...p)), 9);
  return g;
}

export function createFx({ scene, camera }) {
  const P = new Particles(1400, FLOOR); scene.add(P.mesh);
  const light = new THREE.PointLight(0xffa040, 0, 14, 1.6); scene.add(light); let glow = 0;
  const N = 28, brass = new THREE.InstancedMesh(caseGeo(), new THREE.MeshStandardMaterial({ color:0xffffff, metalness:.9, roughness:.28 }), N);
  brass.frustumCulled = false; brass.count = N; brass.visible = false; scene.add(brass);
  const sh = Array.from({ length:N }, () => ({ on:false, p:new THREE.Vector3(), v:new THREE.Vector3(), q:new THREE.Quaternion(), w:new THREE.Vector3(), t:0, s:1, rest:false }));
  _m.makeScale(0, 0, 0); for (let i = 0; i < N; i++) { brass.setMatrixAt(i, _m); brass.setColorAt(i, _c.set(0xd9a441)); }
  let floor = FLOOR, si = 0, trauma = 0, shakeT = 0, live = 0;
  const flash = (p, hex, power) => { light.position.copy(p); light.color.set(hex); glow = Math.max(glow, power); };
  /** Direction from the hit back to the player, lifted a little. */
  const back = p => _n.copy(camera.position).sub(p).normalize();

  /** Keeps the last picture upright. */
  const upright = () => { P.d[(P.i + P.cap - 1) % P.cap * 20 + 14] = 0; }, any = (a, n) => a + (Math.random() * n | 0);
  const fx = {
    particles:P, shakeQ:new THREE.Quaternion(), brass,
    /** Height of the ground that sparks and cases fall on. */
    floor(y = FLOOR) { floor = y; P.mat.uniforms.uFloor.value = y; },
    muzzle(power = 1, hex = 0xffb060) { if (!camera) return; _v.set(.1, -.1, -1).applyQuaternion(camera.quaternion).add(camera.position); flash(_v, hex, 5 * power); trauma = Math.min(1, trauma + .05 * power); },
    /** look: 0 white, 1 yellow, 2 orange, 3 red, 4 ice, 5 blue, 6 green, 7 amber. */
    tracer(from, to, hex = 0xffd890, look = 1) {
      _v.copy(to).sub(from); const d = _v.length(); if (d < .4) return; const sp = Math.max(70, d / .16); _v.multiplyScalar(sp / d);
      if (photo.value) P.add(TRACE + look, ADD, from.x, from.y, from.z, _v.x, _v.y, _v.z, d / sp, .16, .42, 0xffffff, 1, 0, 0, .06); else
      P.add(F.streak, ADD, from.x, from.y, from.z, _v.x, _v.y, _v.z, d / sp, .06, .11, hex, 1, 0, 0, .06);
      P.add(F.streak, ADD, from.x, from.y, from.z, _v.x, _v.y, _v.z, d / sp, .03, .05, 0xffffff, 1, 0, 0, .04);
      if (!photo.value) P.add(F.glow, ADD, from.x, from.y, from.z, _v.x, _v.y, _v.z, d / sp, .14, .3, hex, .9);
    },
    impact(p, kind = 'dust') {
      const n = back(p), x = p.x, y = p.y, z = p.z, k = Math.min(2.2, .6 + p.distanceTo(camera.position) * .09);  // far hits stay readable
      if (kind === 'spark' || kind === 'metal') {
        P.add(F.star, ADD, x, y, z, 0, 0, 0, .07, .16 * k, .24 * k, 0xffe2a0, 1);
        P.add(F.glow, ADD, x, y, z, 0, 0, 0, .14, .3 * k, .1 * k, 0xff9a30, .7);
        for (let i = 0; i < 14; i++) P.add(F.streak, ADD, x, y, z, n.x * 2.4 + rs(2.8), n.y * 2 + rnd(-.6, 3.4), n.z * 2.4 + rs(2.8), rnd(.22, .6), .008 * k, .003 * k, i % 3 ? 0xffb347 : 0xfff2c8, 1, 1.2, 9, .035);
        if (kind === 'metal') P.add(F.puff, SMOKE, x, y, z, n.x * .3, .3, n.z * .3, .7, .05 * k, .22 * k, 0x9a9a9a, .4, 1, -.2, 0, 1);
        if (photo.value) { P.add(any(SPARK, 9), ADD, x, y, z, 0, 0, 0, .13, .22 * k, .42 * k, 0xffffff, 1); P.add(any(EMBER, 5), ADD, x, y, z, n.x * .4, .5, n.z * .4, .5, .16 * k, .36 * k, 0xffffff, .8, 1, .8, 0, rs(1)); }
        flash(p, 0xffc070, 2.5);
      } else if (kind === 'head') {
        // Headshot: one white crack, a fast red spray out of the back, then dark drops. Over in half a second.
        const bx = -n.x, bz = -n.z;
        P.add(F.star, ADD, x, y, z, 0, 0, 0, .05, .2 * k, .42 * k, 0xffffff, 1); P.add(F.ring, ADD, x, y, z, 0, 0, 0, .13, .05 * k, .42 * k, 0xffd8c8, .5);
        if (photo.value) P.add(HEAD, ADD, x, y, z, bx * .5, .1, bz * .5, .34, .3 * k, .62 * k, 0xffffff, 1, 3);
        for (let i = 0; i < 7; i++) P.add(F.puff, SMOKE, x, y, z, bx * rnd(.6, 2.2) + rs(.8), rnd(.1, 1.3), bz * rnd(.6, 2.2) + rs(.8), rnd(.22, .42), .04 * k, rnd(.14, .24) * k, i % 2 ? 0x8d0a18 : 0xb30f1f, .8, 4, .6, 0, rs(2));
        for (let i = 0; i < 16; i++) P.add(F.streak, SOLID, x, y, z, bx * rnd(1, 4.5) + rs(2.2), rnd(-.3, 3.4), bz * rnd(1, 4.5) + rs(2.2), rnd(.25, .55), .014 * k, .005 * k, i % 3 ? 0xa00d1c : 0x5e0610, 1, .8, 10, .03);
        for (let i = 0; i < 6; i++) P.add(F.streak, ADD, x, y, z, n.x * 2.5 + rs(3), rnd(0, 3), n.z * 2.5 + rs(3), rnd(.1, .2), .008 * k, .003 * k, 0xfff0d0, 1, 1, 6, .035);
      } else if (kind === 'blood') {
        // Bright paint-red burst: arcade, not gore.
        P.add(F.glow, ADD, x, y, z, 0, 0, 0, .1, .22 * k, .1 * k, 0xff5a50, .6);
        for (let i = 0; i < 5; i++) P.add(F.puff, SMOKE, x, y, z, n.x + rs(.7), rnd(0, .9), n.z + rs(.7), rnd(.3, .55), .05 * k, .2 * k, 0xe01230, .85, 2.5, 1, 0, rs(3));
        for (let i = 0; i < 12; i++) P.add(F.cross, SOLID, x, y, z, n.x * 1.5 + rs(1.8), rnd(-.2, 2.6), n.z * 1.5 + rs(1.8), rnd(.35, .7), .02 * k, .006 * k, 0xd01028, 1, .5, 9, .02);
      } else {
        for (let i = 0; i < 7; i++) P.add(cloud(), SMOKE, x, y, z, n.x * rnd(.3, 1.4) + rs(.5), rnd(.1, 1.2), n.z * rnd(.3, 1.4) + rs(.5), rnd(.5, 1.1), .06 * k, rnd(.24, .46) * k, i % 2 ? 0xb8a78c : 0x8f8374, .6, 2.6, -.15, 0, rs(1.5));
        for (let i = 0; i < 9; i++) P.add(F.chip, SOLID, x, y, z, n.x * 1.6 + rs(1.5), rnd(.4, 3), n.z * 1.6 + rs(1.5), rnd(.4, .9), .018 * k, .012 * k, i % 2 ? 0x8a7d6a : 0x5d554a, 1, .4, 9.8, 0, rs(14));
        if (photo.value) P.add(any(HIT, 8), SMOKE, x + n.x * .03, y, z + n.z * .03, n.x * .3, .3, n.z * .3, .42, .16 * k, .5 * k, 0xe8dcc4, .95, 1.5);
        P.add(F.star, ADD, x, y, z, 0, 0, 0, .05, .1 * k, .14 * k, 0xffd9a0, .8);
      }
    },
    /** Somebody else's gun goes off. */
    bang(p, size = 1) { if (photo.value) P.add(BURST + [0, 3, 4, 7][Math.random() * 4 | 0], ADD, p.x, p.y, p.z, 0, 0, 0, .07, .3 * size, .42 * size, 0xffffff, 1); P.add(F.star, ADD, p.x, p.y, p.z, 0, 0, 0, .06, .2 * size, .3 * size, 0xffd890, 1); P.add(F.glow, ADD, p.x, p.y, p.z, 0, 0, 0, .09, .5 * size, .2 * size, 0xff9a30, .8); },
    /** A ring of fire that opens in the air, stays for a moment and closes: something comes through. */
    portal(p, size = 1.2, life = 1.1) { if (!photo.value) return false; P.add(GATE, ADD, p.x, p.y, p.z, 0, 0, 0, life, size, size, 0xffffff, 1, 0, 0, 0, 1.6); P.add(F.glow, ADD, p.x, p.y, p.z, 0, 0, 0, life, size * .7, size * 1.1, 0xff8a30, .35); return true; },
    /** A column of blue light stands on the ground and somebody is there. p is on the ground. */
    arrive(p, size = 1, life = .85) { if (!photo.value) return false; P.add(ARRIVE, ADD, p.x, p.y + .74 * size, p.z, 0, 0, 0, life, size, size, 0xffffff, 1.2); upright(); return true; },
    /** Green light for health. */
    heal(p, size = .6) { if (!photo.value) return; P.add(HEAL, ADD, p.x, p.y + .2 * size, p.z, 0, .25, 0, .95, size, size * 1.15, 0xffffff, 1.2); upright(); },
    /** A ring of golden sparks opens: a wave is done. */
    level(p, size = 1) { if (!photo.value) return; P.add(LEVEL, ADD, p.x, p.y, p.z, 0, 0, 0, .9, size, size * 1.1, 0xffffff, 1.1, 0, 0, 0, .5); },
    /** Electricity jumps out of a broken machine. */
    volt(p, size = .6, n = 3) { if (!photo.value) return; for (let i = 0; i < n; i++) P.add(any(VOLT, 7), ADD, p.x + rs(.12) * size, p.y + rs(.12) * size, p.z + rs(.12) * size, 0, 0, 0, rnd(.05, .1), size * rnd(.7, 1), size * rnd(.8, 1.2), 0xffffff, 1, 0, 0, 0, 0, i * .07); },
    /** A round shield lights up where it was hit. left: how much of it is left, 0..1. */
    shield(p, size, left) { if (!photo.value) return; P.add(SHIELD + (left > .6 ? 0 : left > 0 ? 1 : 2), ADD, p.x, p.y, p.z, 0, 0, 0, left > 0 ? .22 : .5, size, size * (left > 0 ? 1.04 : 1.7), 0xffffff, .85); },
    /** Dust under feet and wheels. */
    dust(x, y, z, size = 1, hex = 0xb09a80, a = .22) { P.add(cloud(), SMOKE, x + rs(.1), y + .06, z + rs(.1), rs(.3), rnd(.1, .4), rs(.3), rnd(.5, 1), .1 * size, .55 * size, hex, a, 1.4, -.05, rnd(0, 6), rs(1)); },
    /** Water thrown up by a bullet, feet or a boat. */
    splash(x, y, z, size = 1) { if (photo.value) for (let i = 0; i < 2; i++) { P.add(WATER + [0, 1, 3, 5, 6, 7][Math.random() * 6 | 0], SMOKE, x, y + .3 * size, z, 0, .25 * size, 0, .55, .25 * size, .6 * size, 0xf4faff, .95, 1, .6); P.d[(P.i + P.cap - 1) % P.cap * 20 + 14] = 0; } for (let i = 0; i < 8; i++) P.add(F.streak, SOLID, x, y + .05, z, rs(1.3) * size, rnd(1.2, 3.4) * size, rs(1.3) * size, rnd(.35, .7), .018 * size, .008 * size, 0xdfeef4, .8, .3, 9.8, .03); },
    /** A flame that goes on burning for a while. */
    blaze(x, y, z, size = 1, life = 1) { if (photo.value) { P.add(BLAZE, SOLID, x, y + size * .8, z, 0, 0, 0, life, size, size, 0xffffff, 1); P.d[(P.i + P.cap - 1) % P.cap * 20 + 14] = 0; } else P.add(F.fire, ADD, x, y + size * .5, z, 0, .8, 0, .6, size * .5, size * .2, 0xff7a1e, .8); },
    /** The lamp you carry at night: 0 off. */
    torch:0,
    explosion(p, size = 1) {
      const s = size, x = p.x, y = p.y, z = p.z;
      P.add(F.glow, ADD, x, y, z, 0, 0, 0, .22, 2.6 * s, 1.2 * s, 0xffd9a0, 1);
      P.add(F.star, ADD, x, y, z, 0, 0, 0, .12, 1.5 * s, 2 * s, 0xfff4d8, 1);
      P.add(F.ring, ADD, x, y, z, 0, 0, 0, .34, .3 * s, 2.6 * s, 0xffa860, .55);
      const film = photo.value; if (film) { P.add(WAVE, ADD, x, y, z, 0, 0, 0, .5, .8 * s, 3.4 * s, 0xffffff, .8); for (let i = 0; i < 3; i++) P.add(any(EMBER, 5), ADD, x + rs(.4) * s, y + rnd(.2, .9) * s, z + rs(.4) * s, rs(.8) * s, rnd(.6, 1.6) * s, rs(.8) * s, rnd(.7, 1.3), .7 * s, 1.9 * s, 0xffffff, .9, 1, .4, 0, rs(.8), .1 * i); P.add(BLAST, SOLID, x, y + .75 * s, z, 0, .9 * s, 0, .95, 2 * s, 3.1 * s, 0xffffff, 1, 1); P.d[(P.i + P.cap - 1) % P.cap * 20 + 14] = 0; for (let i = 0; i < 4; i++) P.add(BURST + [4, 7, 8, 4][i], ADD, x + rs(.7) * s, y + rnd(0, .8) * s, z + rs(.7) * s, rs(1.4) * s, rnd(.2, 1.6) * s, rs(1.4) * s, rnd(.22, .42), .8 * s, rnd(1.6, 2.2) * s, 0xffe0b0, .95, 2, 0, 0, rs(1), i * .05); }
      for (let i = 0; i < 13; i++) P.add(cloud(), SMOKE, x + rs(.3) * s, y + rs(.2) * s, z + rs(.3) * s, rs(1.7) * s, rnd(.3, 2) * s, rs(1.7) * s, rnd(1.4, 2.8), .6 * s, rnd(1.4, 2.4) * s, i % 3 ? 0x4a4440 : 0x857a70, .8, 1.7, -.5, 0, rs(1), .06);
      for (let i = 0; i < (film ? 9 : 20); i++) P.add(F.fire, ADD, x + rs(.2) * s, y + rs(.2) * s, z + rs(.2) * s, rs(4.6) * s, rnd(-.8, 5) * s, rs(4.6) * s, rnd(.35, .85), .5 * s, rnd(.9, 1.5) * s, i % 3 ? 0xff7a1e : 0xffc050, .75, 3.4, -.8, 0, rs(3));
      for (let i = 0; i < 30; i++) P.add(F.streak, ADD, x, y, z, rs(10) * s, rnd(0, 10) * s, rs(10) * s, rnd(.5, 1.3), .05 * s, .02 * s, i % 2 ? 0xffb03a : 0xffe9b0, 1, 1, 9, .04);
      for (let i = 0; i < 14; i++) P.add(F.chip, SOLID, x, y, z, rs(4.5) * s, rnd(1, 6) * s, rs(4.5) * s, rnd(1, 1.9), .05 * s, .04 * s, i % 2 ? 0x2c2826 : 0x57493c, 1, .3, 9.8, 0, rs(12));
      flash(p, 0xff9440, 60 * s); fx.shake(.55 * s * Math.min(1, 5 / Math.max(1, p.distanceTo(camera.position))));
    },
    fireworks(p) {
      const a = PARTY[Math.random() * 6 | 0], b = PARTY[Math.random() * 6 | 0], x = p.x, y = p.y, z = p.z;
      P.add(F.glow, ADD, x, y, z, 0, 0, 0, .3, 2.2, .8, 0xffffff, .9); P.add(F.star, ADD, x, y, z, 0, 0, 0, .1, 1, 1.4, 0xffffff, 1);
      const film = photo.value; if (film) { P.add(any(FIRE, 8), ADD, x, y, z, 0, -.25, 0, 1.5, .5, 3.4, 0xffffff, 1.2); P.add(any(FIRE, 8), ADD, x + rs(1.6), y + rnd(.3, 1.2), z + rs(1.6), 0, -.25, 0, 1.3, .3, 2.1, 0xffffff, 1.1, 0, 0, 0, 0, .22); }
      for (let i = 0; i < 110; i += film ? 3 : 1) {                         // even shell of stars, golden-angle spread
        const h = 1 - 2 * (i + .5) / 110, q = Math.sqrt(1 - h * h), t = i * 2.39996, sp = i % 3 ? 5.6 : 3;
        P.add(F.streak, ADD, x, y, z, Math.cos(t) * q * sp + rs(.3), h * sp + rs(.3), Math.sin(t) * q * sp + rs(.3), rnd(1, 1.7), .11, .04, i % 3 ? a : b, 1, 1.9, 1.6, .14);
      }
      for (let i = 0; i < (film ? 18 : 44); i++) { const t = rnd(0, 6.28), f = rs(1), q = Math.sqrt(1 - f * f) * rnd(1, 2.6); P.add(F.cross, ADD, x + Math.cos(t) * q, y + f * 2.2 - .3, z + Math.sin(t) * q, 0, -.3, 0, rnd(.1, .22), .15, .04, i % 2 ? 0xffffff : b, 1, 0, 0, 0, 0, rnd(.6, 1.6)); }
      for (let i = 0; i < 5; i++) P.add(F.puff, SMOKE, x + rs(.5), y + rs(.5), z + rs(.5), rs(.3), .2, rs(.3), 2, .5, 1.3, 0x8f8a94, .3, 1, -.1, 0, rs(.5), .1);
      flash(p, a, 40);
    },
    egg(p) {
      const n = back(p), x = p.x + n.x * .04, y = p.y, z = p.z + n.z * .04, k = Math.min(1.8, .7 + p.distanceTo(camera.position) * .06), i0 = P.i;
      P.add(F.splat, SOLID, x, y, z, 0, -.012, 0, 3.2, .14 * k, .22 * k, 0xffffff, 1); P.d[i0 * 20 + 14] = rs(.35);  // drips hang down
      for (let i = 0; i < 12; i++) P.add(F.cross, SOLID, x, y, z, n.x + rs(1.7), rnd(-.2, 2.2), n.z + rs(1.7), rnd(.4, .8), .026 * k, .012 * k, i % 3 ? 0xfff8e4 : 0xffb21a, 1, .6, 9, .02);
      for (let i = 0; i < 9; i++) P.add(F.shell, TUMBLE, x, y, z, n.x * 1.3 + rs(1.6), rnd(.5, 2.6), n.z * 1.3 + rs(1.6), rnd(.6, 1.1), .03 * k, .024 * k, 0xffffff, 1, .8, 9, 0, rs(9));
      fx.feathers(p, 3);
    },
    feathers(p, n = 12) { for (let i = 0; i < n; i++) P.add(F.feather, TUMBLE, p.x + rs(.15), p.y + rs(.2), p.z + rs(.15), rs(2.2), rnd(.4, 3), rs(2.2), rnd(1.8, 3.2), rnd(.05, .1), .07, [0xffffff, 0xf4e6d0, 0xc8452c, 0xe89a3c][i % 4], 1, 2.8, 1.5, 0, rs(4)); },
    confetti(p) {
      P.add(F.star, ADD, p.x, p.y, p.z, 0, 0, 0, .1, .5, .8, 0xffffff, .9);
      for (let i = 0; i < 80; i++) P.add(F.square, TUMBLE, p.x, p.y, p.z, rs(3.4), rnd(1.4, 6), rs(3.4), rnd(1.8, 3.4), rnd(.024, .045), .035, PARTY[i % 7], 1, 1.7, 3, 0, rs(8));
    },
    shake(a) { trauma = Math.min(1, trauma + a); },
    /** A steady tremble, for every frame. It never adds up. */
    hum(a) { trauma = Math.max(trauma, a); },
    /** One spent case. kind: brass | shot | none. Position and velocity in world space. */
    shell(p, v, kind = 'brass', size = 1) {
      const o = sh[si]; brass.setColorAt(si, _c.set(kind === 'shot' ? 0xd0281c : 0xe0ab48)); brass.instanceColor.needsUpdate = true; si = (si + 1) % N;
      o.on = true; o.rest = false; o.t = 0; o.p.copy(p); o.v.copy(v); o.s = (kind === 'shot' ? .06 : .034) * size; o.w.set(rs(24), rs(14), rs(24)); o.q.setFromEuler(_e.set(1.57 + rs(.4), rs(1), rs(.4))); brass.visible = true;
    },
    setLight(k) { P.mat.uniforms.uLight.value = k; },
    clear() { P.clear(); trauma = 0; glow = 0; for (const o of sh) o.t = 9; },
    update(dt) {
      P.update(dt);
      glow = glow < .02 ? 0 : glow * Math.exp(-dt * 16); light.intensity = glow; if (glow < 1 && fx.torch > .02) { _v.set(.2, .1, -2.2).applyQuaternion(camera.quaternion).add(camera.position); light.position.copy(_v); light.color.set(0xffe2b8); light.intensity = 9 * fx.torch; }
      live = 0;
      for (let i = 0; i < N; i++) {
        const o = sh[i]; if (!o.on) continue; o.t += dt; live++;
        if (!o.rest) {
          o.v.y -= 9.8 * dt; o.p.addScaledVector(o.v, dt); const w = o.w.length();
          if (w > .01) o.q.premultiply(_q.setFromAxisAngle(_s.copy(o.w).multiplyScalar(1 / w), w * dt));
          if (o.p.y < floor + .01) { o.p.y = floor + .01; if (Math.abs(o.v.y) < .5) { o.rest = true; o.q.setFromEuler(_e.set(1.571, 0, o.w.y)); } else { o.v.y *= -.38; o.v.x *= .6; o.v.z *= .6; o.w.multiplyScalar(-.55); } }
        }
        const k = o.s * Math.max(0, Math.min(1, (4 - o.t) * 3)); if (o.t > 4) o.on = false;
        brass.setMatrixAt(i, _m.compose(o.p, o.q, _s.set(k, k, k)));
      }
      if (live) brass.instanceMatrix.needsUpdate = true; else brass.visible = false;
      trauma = Math.max(0, trauma - dt * 1.7); shakeT += dt;
      const a = trauma * trauma * .075, t = shakeT;           // smooth pseudo-noise, no allocation
      fx.shakeQ.setFromEuler(_e.set(a * (Math.sin(t * 37) + Math.sin(t * 61 + 1)) * .5, a * (Math.sin(t * 43 + 2) + Math.sin(t * 71)) * .5, a * Math.sin(t * 31 + 4) * .7));
    },
  };
  return fx;
}
