// The three-wheeler is one model with one picture. This paints only its body: the windscreen, mirrors and lamps become
// real glass that reflects the sky and the street, and the wheels, seats and number plate keep their own colours.
import * as THREE from 'three';

const HEAD = `
varying vec3 vTp;
uniform vec3 uPaint;
float tuBox(vec2 p, vec2 c, vec2 h, float r) { vec2 q = abs(p - c) - h + r; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - r; }
float tuIn(float d) { float w = max(fwidth(d), .0012); return 1. - smoothstep(-w, w, d); }`;

/** A photo of the street all around one spot, taken once, for the glass and paint to reflect. */
export function streetPhoto(renderer, scene, at, hide) {
  const rt = new THREE.WebGLCubeRenderTarget(256, { type:THREE.HalfFloatType }), cam = new THREE.CubeCamera(.3, 160, rt), was = hide.map(o => o.visible); cam.position.copy(at);
  hide.forEach(o => { o.visible = false; }); cam.update(renderer, scene); hide.forEach((o, i) => { o.visible = was[i]; });
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromCubemap(rt.texture); pm.dispose(); rt.dispose(); return env;
}

/** many: the light model, drawn many times with a colour each. */
export function tukPaint(from, hex, many) {
  const m = from.clone(); m.color.set(0xffffff); m.envMapIntensity = 1; const paint = new THREE.Color(hex);
  m.onBeforeCompile = s => {
    s.uniforms.uPaint = { value:paint };
    // Model space: +x is the front, y up. The file keeps positions at twice the size.
    let fit = '.49985', turn = ''; if (many) { many.updateMatrixWorld(true); many.traverse(o => { if (o.isMesh) fit = o.matrixWorld.elements[0].toFixed(6); }); turn = ' mat3(instanceMatrix) *'; }
    s.vertexShader = 'varying vec3 vTp, vTn;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vTp = position * ${fit}; vTn = normalMatrix *${turn} vec3(.97, .26 + (vTp.y - .127) * 1.3, vTp.z * .9);`);
    s.fragmentShader = 'varying vec3 vTn;\n' + HEAD + '\n' + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 tA = diffuseColor.rgb; float tL = dot(tA, vec3(.3, .5, .2)), tS = max(tA.r, max(tA.g, tA.b)) - min(tA.r, min(tA.g, tA.b));
        float az = abs(vTp.z), top = (vTp.y - .05) / .15;
        float glass = tuIn(tuBox(vTp.zy, vec2(0., .127), vec2(.149 - .016 * clamp(top, 0., 1.), .068), .022)) * step(.235, vTp.x);
        glass *= smoothstep(.10, .24, tL);                                                    // the wiper and the rubber stay black
        float mirror = step(.186, az) * step(.085, vTp.y) * step(vTp.y, .15) * step(.2, vTp.x);
        float lamp = tuIn(length(vec2(az - .105, vTp.y + .063)) - .034) * step(.29, vTp.x), ring = tuIn(length(vec2(az - .105, vTp.y + .063)) - .041) * step(.29, vTp.x);
        float plate = tuIn(tuBox(vTp.zy, vec2(0., -.008), vec2(.058, .019), .004)) * step(.3, vTp.x);
        float wheel = max(step(.366, vTp.x) * step(vTp.y, -.115) * step(az, .062), step(vTp.x, -.2) * step(vTp.y, -.165) * smoothstep(.3, .1, length(vec2(vTp.x + .32, vTp.y + .245)) * 2.4));
        float seat = step(-.43, vTp.x) * step(vTp.x, -.12) * step(az, .165) * step(-.16, vTp.y);
        float body = (1. - max(max(max(glass, mirror), max(ring, plate)), max(wheel, seat))) * smoothstep(.02, .10, tL) * (1. - smoothstep(.12, .25, tS));
        diffuseColor.rgb = mix(tA, tA * ${many ? 'vColor.rgb' : 'uPaint'} * 1.25, body);`).replace('#include <color_fragment>', many ? '' : '#include <color_fragment>')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 tV = normalize(vViewPosition); float shiny = max(glass, mirror);
        if (glass > .01) { vec3 gn = normalize(vTn); if (dot(gn, tV) < 0.) gn = -gn; normal = normalize(mix(normal, gn, glass)); } else if (mirror > .5 || lamp > .01) normal = nonPerturbedNormal;
        float fres = .5 + .5 * pow(1. - clamp(dot(normal, tV), 0., 1.), 3.); vec3 glint = vec3(.86, .95, 1.);
        diffuseColor.rgb = mix(diffuseColor.rgb, glint * mix(fres, .95, mirror), shiny); metalnessFactor = mix(metalnessFactor, 1., shiny); roughnessFactor = mix(roughnessFactor, .05, shiny);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.88, .9, .92), lamp); roughnessFactor = mix(roughnessFactor, .12, lamp); metalnessFactor = mix(metalnessFactor, .55, lamp);
        float chrome = ring * (1. - lamp); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.75), chrome); metalnessFactor = mix(metalnessFactor, 1., chrome); roughnessFactor = mix(roughnessFactor, .2, chrome);
        roughnessFactor = mix(roughnessFactor, min(roughnessFactor, .34), body); metalnessFactor *= 1. - body * .8;`);
  };
  m.customProgramCacheKey = () => many ? 'tuks' : 'tuk'; return m;
}
