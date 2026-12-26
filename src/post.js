// The last touch on the story picture: soft dark where things meet, real reflections on water and wet roads, sun rays, glow, film colours.
// The world is drawn with bright light values first. The alpha of that picture says how much a spot mirrors: 1 not at all, 0 like water.
import * as THREE from 'three';

/** Read by the materials when they are made: without the last touch they must not write a mirror value. */
export const POST = { on:false };
/** For a see-through water skin: its cover becomes the mirror value. */
export const mirrorBlend = m => { if (POST.on) Object.assign(m, { blending:THREE.CustomBlending, blendSrc:THREE.SrcAlphaFactor, blendDst:THREE.OneMinusSrcAlphaFactor, blendSrcAlpha:THREE.ZeroFactor, blendDstAlpha:THREE.OneMinusSrcAlphaFactor, depthWrite:true }); return m; };
/** For a solid skin: how much it mirrors, as GLSL. */
export const mirror = (s, k) => { if (POST.on) s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n gl_FragColor.a = 1. - clamp(${k}, 0., 1.);`); return s; };

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const DEPTH = `uniform highp sampler2D tDepth; uniform vec4 uCam; // near, far, tan of half the view across and up
  float lin(vec2 q) { float d = textureLod(tDepth, q, 0.).r; return uCam.x * uCam.y / (uCam.y - d * (uCam.y - uCam.x)); }
  vec3 at(vec2 q, float z) { return vec3((q * 2. - 1.) * uCam.zw * z, -z); }
  float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }\n`;

export function createPost(renderer, { smooth = false } = {}) {
  const gl = renderer.getContext(); if (!renderer.capabilities.isWebGL2 && renderer.capabilities.isWebGL2 !== undefined) return null; if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const quad = new THREE.Mesh(tri, null), room = new THREE.Scene(); quad.frustumCulled = false; room.add(quad);
  const H = { type:THREE.HalfFloatType, depthBuffer:false, stencilBuffer:false, generateMipmaps:false }, rt = o => new THREE.WebGLRenderTarget(4, 4, { ...H, ...o });
  const mat = (fragmentShader, uniforms, o) => new THREE.ShaderMaterial({ vertexShader:VERT, fragmentShader, uniforms, depthTest:false, depthWrite:false, toneMapped:false, ...o });
  const uCam = { value:new THREE.Vector4() }, uPx = { value:new THREE.Vector2() }, tDepth = { value:null }, tScene = { value:null };
  let main = null, ao, rays, glow, up, w = 0, h = 0;

  const aoM = mat(DEPTH + `varying vec2 vUv; uniform vec2 uPx;
    void main() { float z = lin(vUv); if (z > 70.) { gl_FragColor = vec4(1.); return; } vec3 p = at(vUv, z); vec2 e = uPx;
      float l = lin(vUv - vec2(e.x, 0.)), r = lin(vUv + vec2(e.x, 0.)), b = lin(vUv - vec2(0., e.y)), t = lin(vUv + vec2(0., e.y));
      vec3 dx = abs(l - z) < abs(r - z) ? p - at(vUv - vec2(e.x, 0.), l) : at(vUv + vec2(e.x, 0.), r) - p, dy = abs(b - z) < abs(t - z) ? p - at(vUv - vec2(0., e.y), b) : at(vUv + vec2(0., e.y), t) - p; vec3 n = normalize(cross(dx, dy));
      float R = .55 + z * .02, s = 0., a = grain(gl_FragCoord.xy) * 6.2831853, k = grain(gl_FragCoord.yx + 17.); vec2 rad = min(vec2(R / (z * uCam.z), R / (z * uCam.w)) * .5, vec2(.12, .2));
      for (int i = 0; i < 9; i++) { float f = (float(i) + k) / 9.; a += 2.3999632; vec2 q = vUv + vec2(cos(a), sin(a)) * rad * (f * f * .9 + .04); vec3 v = at(q, lin(q)) - p; float d = dot(v, v); s += max(0., dot(v, n) - .012 - z * .0022) / (d + .02) * max(0., 1. - d / (R * R)) * sqrt(d + .0004); }
      gl_FragColor = vec4(clamp(1. - s * .27, 0., 1.), sqrt(z / 70.), 0., 1.); }`, { tDepth, uCam, uPx:{ value:new THREE.Vector2() } });

  // the bright parts, and in the alpha the open sky near the sun
  const brightM = mat(DEPTH + `varying vec2 vUv; uniform sampler2D tScene; uniform vec2 uPx; uniform vec3 uSunV; uniform float uHot;
    void main() { vec3 c = vec3(0.); float a = 0.; for (int i = 0; i < 4; i++) { vec2 q = vUv + (vec2(i & 1, i >> 1) * 2. - 1.) * uPx; vec3 s = min(textureLod(tScene, q, 0.).rgb, vec3(9.)); float m = max(s.r, max(s.g, s.b)); c += s * max(0., m - uHot) / max(m, .001) / (1. + m * .25); if (textureLod(tDepth, q, 0.).r >= .99999) { float f = max(0., dot(normalize(at(q, 1.)), uSunV)); a += pow(f, 14.) * min(m, 1.6); } } gl_FragColor = vec4(c, a) * .25; }`, { tScene, tDepth, uCam, uPx, uSunV:{ value:new THREE.Vector3() }, uHot:{ value:1.05 } });
  const downM = mat(`varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx; void main() { vec4 c = texture2D(tMap, vUv) * .25; for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1) * 2. - 1.; c += texture2D(tMap, vUv + o * uPx * 1.6) * .1875; } gl_FragColor = c; }`, { tMap:{ value:null }, uPx:{ value:new THREE.Vector2() } });
  const upM = mat(`varying vec2 vUv; uniform sampler2D tMap; uniform sampler2D tBig; uniform vec2 uPx; void main() { vec4 c = vec4(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1) * 2. - 1.; c += texture2D(tMap, vUv + o * uPx); } gl_FragColor = c * .25 * .85 + texture2D(tBig, vUv) * .6; }`, { tMap:{ value:null }, tBig:{ value:null }, uPx:{ value:new THREE.Vector2() } });
  const rayM = mat(`varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uAt; float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
    void main() { vec2 d = (uAt - vUv) * .62 / 14., q = vUv + d * grain(gl_FragCoord.xy); float s = 0., k = 1.; for (int i = 0; i < 14; i++) { s += texture2D(tMap, q).a * k; k *= .93; q += d; } gl_FragColor = vec4(s / 9.); }`, { tMap:{ value:null }, uAt:{ value:new THREE.Vector2() } });

  const uni = { tScene, tDepth, uCam, uPx, tAo:{ value:null }, tGlow:{ value:null }, tRays:{ value:null }, uAoPx:{ value:new THREE.Vector2() }, uInv:{ value:new THREE.Matrix3() }, uEye:{ value:new THREE.Vector3() }, uSunW:{ value:new THREE.Vector3() }, uSunC:{ value:new THREE.Color() }, uK:{ value:new THREE.Vector4(1, 1, 1, 1) }, uT:{ value:0 }, uExp:{ value:.86 }, uNight:{ value:0 } };
  const endM = mat(DEPTH + `varying vec2 vUv; uniform sampler2D tScene, tAo, tGlow, tRays; uniform vec2 uPx, uAoPx; uniform mat3 uInv; uniform vec3 uEye, uSunW, uSunC; uniform vec4 uK; uniform float uT, uExp, uNight;
    float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); } float soft(vec3 c) { float l = lum(c); return l / (1. + l); }
    vec3 film(vec3 c) { c *= uExp; c = max(c, 0.); c = (c * (c * 2.51 + .03)) / (c * (c * 2.27 + .62) + .16); return clamp(c, 0., 1.); }
    void main() { vec4 px = textureLod(tScene, vUv, 0.); vec3 c = px.rgb;
      #ifdef SMOOTH
      { float m = soft(c), a = soft(textureLod(tScene, vUv + vec2(-.5, -.5) * uPx, 0.).rgb), b = soft(textureLod(tScene, vUv + vec2(.5, -.5) * uPx, 0.).rgb), d = soft(textureLod(tScene, vUv + vec2(-.5, .5) * uPx, 0.).rgb), e = soft(textureLod(tScene, vUv + vec2(.5, .5) * uPx, 0.).rgb), lo = min(m, min(min(a, b), min(d, e))), hi = max(m, max(max(a, b), max(d, e)));
        if (hi - lo > max(.03, hi * .11)) { vec2 g = vec2(-((d + e) - (a + b)), (d + a) - (e + b)); g = clamp(g / (min(abs(g.x), abs(g.y)) + max((a + b + d + e) * .03, .008)), -6., 6.) * uPx; vec3 A = .5 * (textureLod(tScene, vUv - g * .167, 0.).rgb + textureLod(tScene, vUv + g * .167, 0.).rgb), B = A * .5 + .25 * (textureLod(tScene, vUv - g * .5, 0.).rgb + textureLod(tScene, vUv + g * .5, 0.).rgb); float l = soft(B); c = l < lo || l > hi ? A : B; } }
      #endif
      float raw = textureLod(tDepth, vUv, 0.).r, z = uCam.x * uCam.y / (uCam.y - raw * (uCam.y - uCam.x)); vec3 v = at(vUv, 1.), rd = normalize(uInv * v); bool sky = raw >= .99999;
      if (!sky && uK.x > 0. && z < 68.) { float s = 0., n = .0001, zz = sqrt(z / 70.); for (int i = 0; i < 4; i++) { vec2 t = textureLod(tAo, vUv + (vec2(i & 1, i >> 1) * 2. - 1.) * uAoPx, 0.).rg; float k = max(.0005, 1. - abs(t.g - zz) * 70. / (1. + z * .1)); s += t.r * k; n += k; } float o = mix(1., s / n, uK.x * smoothstep(68., 30., z)); o = mix(o, 1., clamp(lum(c) * .34, 0., .5)); c *= mix(vec3(o), vec3(1.), vec3(.10, .04, .0) * (1. - o)); }
      float mir = 1. - px.a; if (mir > .03 && !sky && uK.y > 0.) {   // water, wet road, polished stone
        vec3 P = uEye + (uInv * at(vUv, z)); float wat = smoothstep(.72, .8, mir), far = 1. / (1. + z * .05); vec2 q = P.xz; vec2 rp = vec2(sin(q.x * 1.7 + uT * 1.3 + sin(q.y * .9 + uT * .7) * 1.4) + .6 * sin(q.x * 4.1 - q.y * 2.3 + uT * 2.1), sin(q.y * 1.9 - uT * 1.1 + sin(q.x * 1.1 - uT * .8) * 1.3) + .6 * sin(q.y * 4.7 + q.x * 2.9 - uT * 1.9));
        vec3 n = normalize(vec3(rp.x * .022 * wat * far, 1., rp.y * .022 * wat * far)), rr = reflect(rd, n); float F = .03 + .97 * pow(1. - clamp(dot(-rd, n), 0., 1.), 4.2); vec3 vp = at(vUv, z), rv = transpose(uInv) * rr; float t = .12 + z * .012, step = t, last = 0.; vec2 hq = vec2(0.); float hit = 0.; float jit = grain(gl_FragCoord.xy);
        t *= .6 + .8 * jit; for (int i = 0; i < 22; i++) { vec3 s = vp + rv * t; if (s.z > -.1) break; vec2 u = s.xy / (-s.z * uCam.zw) * .5 + .5; if (u.x < 0. || u.x > 1. || u.y > 1. || u.y < 0.) break; float d = -s.z - lin(u); if (d > 0.) { if (d < step * 1.3 + .25) { float a = last, b = t; for (int j = 0; j < 4; j++) { float m = (a + b) * .5; s = vp + rv * m; u = s.xy / (-s.z * uCam.zw) * .5 + .5; if (-s.z - lin(u) > 0.) b = m; else a = m; } hq = u; hit = 1.; break; } } last = t; step *= 1.32; t += step; }
        if (hit > 0.) { vec2 e = smoothstep(vec2(0.), vec2(.09, .06), hq) * smoothstep(vec2(1.), vec2(.91, .92), hq); hit = e.x * e.y * smoothstep(1.02, .9, abs(rr.y)); vec3 m = min(textureLod(tScene, hq, 0.).rgb, vec3(3.)); c = mix(c, m * mix(vec3(1.), vec3(.86, .94, .95), wat), hit * mir * F * uK.y); } }
      // the air between you and far things catches the sun
      float s = max(0., dot(rd, uSunW)), d = sky ? 900. : z; c += uSunC * (pow(s, 6.) * .085 + pow(s, 40.) * .10) * (1. - exp(-d * .0042)) * uK.z * (sky ? .55 : 1.);
      c += textureLod(tGlow, vUv, 0.).rgb * mix(.3, .85, uNight); c += uSunC * textureLod(tRays, vUv, 0.).r * uK.w;
      c = film(c); float l = lum(c); c = mix(vec3(l), c, 1.16); c = mix(c * vec3(.965, .99, 1.045), c * vec3(1.025, 1.004, .965), smoothstep(.08, .75, l)); vec2 o = vUv - .5; c *= 1. - dot(o, o) * .34; gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb += (grain(gl_FragCoord.xy + 3.) - .5) / 255.; }`, uni, { defines:smooth ? { SMOOTH:1 } : {} });

  const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(room, cam); };
  const v = new THREE.Vector3(), m3 = new THREE.Matrix3();
  function size() {
    renderer.getDrawingBufferSize(v2); if (main && v2.x === w && v2.y === h) return; w = v2.x; h = v2.y;
    if (!main) { main = rt({ depthBuffer:true, samples:smooth ? 0 : 4, minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter }); main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); ao = rt({ type:THREE.UnsignedByteType }); rays = rt({ type:THREE.HalfFloatType }); glow = [rt(), rt(), rt(), rt()]; up = [rt(), rt(), rt()]; }
    main.setSize(w, h); const f = n => [Math.max(2, Math.ceil(w / n)), Math.max(2, Math.ceil(h / n))]; ao.setSize(...f(2)); glow.forEach((g, i) => g.setSize(...f(4 << i))); up.forEach((g, i) => g.setSize(...f(4 << i))); rays.setSize(...f(4));
    tScene.value = main.texture; tDepth.value = main.depthTexture; uPx.value.set(1 / w, 1 / h); aoM.uniforms.uPx.value.set(1 / ao.width, 1 / ao.height); uni.uAoPx.value.set(1 / ao.width, 1 / ao.height); uni.tAo.value = ao.texture; uni.tGlow.value = up[0].texture; uni.tRays.value = rays.texture;
  }
  const v2 = new THREE.Vector2();
  const post = {
    /** 2 all, 1 without the costly parts. */
    level:2,
    /** What the place says about its light. */
    sun:new THREE.Vector3(0, 1, 0), sunC:new THREE.Color(1, 1, 1), day:1, night:0, air:1, time:0,
    /** The picture the world goes to; also needed while shaders are made ready. */
    begin() { size(); renderer.setRenderTarget(main); },
    end(camera) {
      const full = post.level > 1, t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), old = renderer.shadowMap.autoUpdate; uCam.value.set(camera.near, camera.far, t * camera.aspect, t); uni.uInv.value.setFromMatrix4(camera.matrixWorld); uni.uEye.value.setFromMatrixPosition(camera.matrixWorld); uni.uSunW.value.copy(post.sun); uni.uSunC.value.copy(post.sunC); uni.uT.value = post.time % 1000; uni.uNight.value = post.night;
      m3.copy(uni.uInv.value).transpose(); v.copy(post.sun).applyMatrix3(m3); brightM.uniforms.uSunV.value.copy(v); brightM.uniforms.uHot.value = 1.12 - post.night * .4;
      const see = -v.z > .12 && post.day > .05, k = uni.uK.value; k.set(full ? 1 : 0, full ? 1 : 0, post.air, 0);
      if (full) draw(aoM, ao);
      draw(brightM, glow[0]); for (let i = 1; i < 4; i++) { downM.uniforms.tMap.value = glow[i - 1].texture; downM.uniforms.uPx.value.set(1 / glow[i - 1].width, 1 / glow[i - 1].height); draw(downM, glow[i]); }
      let from = glow[3]; for (let i = 2; i >= 0; i--) { upM.uniforms.tMap.value = from.texture; upM.uniforms.tBig.value = glow[i].texture; upM.uniforms.uPx.value.set(1 / from.width, 1 / from.height); draw(upM, up[i]); from = up[i]; }
      if (see && full) { const u = rayM.uniforms; u.tMap.value = glow[1].texture; u.uAt.value.set(v.x / (-v.z * uCam.value.z) * .5 + .5, v.y / (-v.z * uCam.value.w) * .5 + .5); draw(rayM, rays); k.w = .16 * post.day * Math.min(1, (-v.z - .12) * 3); }
      draw(endM, null); renderer.shadowMap.autoUpdate = old;
    },
    /** Gives the memory back when you leave the story. */
    rest() { if (!main) return; main.depthTexture.dispose(); for (const r of [main, ao, rays, ...glow, ...up]) r.dispose(); main = null; },
  };
  return post;
}

/* ---------- two shadow pictures of one sun: a sharp one round you, a wide one for the rest ---------- */
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]+;/, m => `#if NUM_DIR_LIGHT_SHADOWS > 1
		#if UNROLLED_LOOP_INDEX == 0
		if ( receiveShadow ) { vec2 cE = abs( vDirectionalShadowCoord[ 0 ].xy - .5 ) * 2.; float cK = smoothstep( .84, .98, max( cE.x, cE.y ) );
			float sA = cK < 1. ? getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.;
			float sB = cK > 0. ? getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, 1., directionalLightShadows[ 1 ].shadowBias, 1., vDirectionalShadowCoord[ 1 ] ) : 1.;
			directLight.color *= mix( sA, sB, cK ); }
		#endif
		#else
		${m}
		#endif`).replace(/(#endif\s+)(RE_Direct\( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight \);)(\s+\}\s+#pragma unroll_loop_end\s+#endif\s+#if \( NUM_RECT)/, '$1#if ! ( NUM_DIR_LIGHT_SHADOWS > 1 && UNROLLED_LOOP_INDEX == 1 )\n\t\t$2\n\t\t#endif$3');
/** This thing throws its shadow only on the wide picture: things that are drawn just from far. */
export const wideShade = m => { let all = 0; const many = m.isInstancedMesh; m.castShadow = true; m.onBeforeShadow = (r, o, c, sc) => { if (many) { all = m.count; if (!sc.userData.wide) m.count = 0; } else { all = m.geometry.drawRange.count; if (!sc.userData.wide) m.geometry.drawRange.count = 0; } }; m.onAfterShadow = () => { if (many) m.count = all; else m.geometry.drawRange.count = all; }; return m; };
