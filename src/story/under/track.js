// The race track: one closed line, and everything that follows it.
import * as THREE from 'three';
export const HALF = 3.5;
const PTS = [[-58, 60], [-44, 59.6], [-28, 59.6], [-10, 59.6], [2, 60.4], [9, 66], [8.6, 76], [-1, 81.5], [-14, 77], [-28, 73.5], [-38, 78], [-37, 89], [-24, 92.5], [-8, 91], [4, 93], [7, 101], [-2, 106.5], [-22, 105], [-42, 106.5], [-58, 105.5], [-65, 97], [-61, 86], [-55, 78], [-62, 69]];
export function createTrack() {
  const curve = new THREE.CatmullRomCurve3(PTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal'), N = 260, L = curve.getLength(), P = curve.getSpacedPoints(N).slice(0, N), T = P.map((p, i) => { const a = P[(i + N - 1) % N], b = P[(i + 1) % N], l = Math.hypot(b.x - a.x, b.z - a.z); return [(b.x - a.x) / l, (b.z - a.z) / l]; }), step = L / N;
  // how sharp it is: change of direction per metre
  const K = T.map((t, i) => { let s = 0; for (let j = -2; j < 3; j++) { const a = T[(i + j + N) % N], b = T[(i + j + 1 + N) % N]; s += a[0] * b[1] - a[1] * b[0]; } return s / 5 / step; });
  const track = {
    N, L, step, P, T, K, start:0,
    each(f) { for (let i = 0; i < N; i++) f(P[i].x, P[i].z, T[i][1], -T[i][0], i); },
    /** The place on the line nearest to x,z, looking round the last one. */
    near(x, z, from) { let b = from ?? 0, d = 1e9; const w = from == null ? N / 2 | 0 : 7; for (let j = -w; j <= w; j++) { const i = ((from ?? 0) + j + N) % N, e = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (e < d) { d = e; b = i; } } return b; },
    /** How far aside of the line: + is to the left of the driving direction. */
    side(i, x, z) { return (x - P[i].x) * T[i][1] - (z - P[i].z) * T[i][0]; },
    at(s, out) { s = ((s % N) + N) % N; const i = Math.floor(s), f = s - i, a = P[i], b = P[(i + 1) % N], t = T[i], u = T[(i + 1) % N]; out.x = a.x + (b.x - a.x) * f; out.z = a.z + (b.z - a.z) * f; out.a = Math.atan2(t[0] + (u[0] - t[0]) * f, t[1] + (u[1] - t[1]) * f); out.k = K[i]; return out; },
    build(B) {
      const rib = (mat, a, b, ya, yb, uv = .5, only) => { const q = B.get('kart|' + mat), s = q.p.length / 3; for (let i = 0; i <= N; i++) { const j = i % N, n = [T[j][1], -T[j][0]], hx = yb - ya, w = b - a, l = Math.hypot(hx, w); for (const [o, y] of [[a, ya], [b, yb]]) { q.p.push(P[j].x + n[0] * o, y, P[j].z + n[1] * o); q.n.push(-n[0] * hx / l * Math.sign(w || 1), Math.abs(w) / l, -n[1] * hx / l * Math.sign(w || 1)); q.u.push(o * uv, i * step * uv); } } for (let i = 0; i < N; i++) { if (only && !only(i)) continue; const c = s + i * 2; q.i.push(c, c + 1, c + 3, c, c + 3, c + 2, c, c + 3, c + 1, c, c + 2, c + 3); } };
      rib('asphalt', -HALF - .4, HALF + .4, .01, .01); rib('white', HALF - .5, HALF - .38, .016, .016); rib('white', -HALF + .38, -HALF + .5, .016, .016);
      // kerbs in the bends: red, white, and now and then gold
      const bend = i => Math.abs(K[i]) > .045; for (const [c, k] of [['kerbr', 0], ['kerbw', 1]]) for (const s of [-1, 1]) rib(c, s * (HALF - .35), s * (HALF + .35), .02, .075, .5, i => bend(i) && i % 2 === k);
      // soft walls with light on top
      for (const s of [-1, 1]) { rib('black', s * (HALF + .45), s * (HALF + .46), 0, .62); rib('black', s * (HALF + .45), s * (HALF + .8), .62, .62); rib('black', s * (HALF + .8), s * (HALF + .81), .62, 0); rib('pink', s * (HALF + .44), s * (HALF + .43), .5, .57, .5, i => i % 18 < 9 === s > 0); rib('cyan', s * (HALF + .44), s * (HALF + .43), .5, .57, .5, i => i % 18 < 9 !== s > 0); }
      // start line: a chess board
      const j = track.start; for (let a = 0; a < 14; a++) for (let b = 0; b < 3; b++) if ((a + b) & 1) { const x = P[j].x + T[j][0] * b * .5, z = P[j].z - HALF + a * .5; B.quad('kart', 'white', [x, .02, z + .5], [.5, 0, 0], [0, 0, -.5], [0, 0, 1, 1], 0); }
    },
  }; track.start = track.near(-16, 59.6); return track;
}
