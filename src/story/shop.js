// Shops with real depth. Every front starts as a photo; its parts (shop room, windows, balcony, pillars, goods) are moved in or out,
// so you can look into a room, a balcony throws a shadow, and nothing is a flat picture.
import { seeded } from './wind.js';
import { puff } from './goods.js';
const KERB = .12;

/* ---------- which part of each photo stands where: [left, top, right, bottom, metres out (+) or in (-)], later ones win ---------- */
const win = (l, d = -.17) => l.flatMap(([a, t, b, u]) => [[a - .012, u, b + .012, u + .014, .1], [a, t, b, u, d]]), AC = (a, t, b, u) => [a, t, b, u, .42];
const RELIEF = [
  [[0, 0, 1, .085, .2], ...win([[.147, .162, .312, .402], [.424, .162, .594, .402], [.705, .162, .875, .402]]), AC(.045, .273, .176, .385), [0, .66, .09, 1, .05], [.93, .66, 1, 1, .05], [.098, .683, .475, .99, -.24], [.537, .683, .918, .99, -.24]],
  [[0, 0, 1, .088, .24], [.085, .11, .37, .39, -.45], [.405, .11, .62, .39, -.45], [.655, .11, .93, .39, -.45], [.143, .16, .314, .39, -.56], [.445, .16, .59, .39, -.56], [.697, .16, .855, .39, -.56], [.04, .39, .97, .515, .07], [0, .515, 1, .548, .24], [.117, .705, .914, 1, -2.4], [.137, .875, .318, 1, -.5], [.459, .72, .543, .9, -1.1, 2], [.459, .91, .543, 1, -1], [.547, .81, .762, 1, -.6], [.816, .86, .9, 1, -.5], [.133, .735, .246, .85, -.3, 2]],
  [[0, 0, 1, .03, .15], [.098, 0, .2, .48, .06], [.8, 0, .888, .48, .06], [.2, .145, .8, .48, -.2, 1], [.03, .318, .175, .435, .42], [.105, .655, .885, .985, -.12], [.123, .66, .871, .98, -.42, 1]],
  [[0, 0, 1, .165, .5], [.045, .165, .97, .41, -1], [.16, .21, .295, .41, -1.12], [.445, .21, .585, .41, -1.12], [.735, .21, .87, .41, -1.12], [.045, .165, .085, .41, .1], [.345, .165, .375, .41, .1], [.64, .165, .67, .41, .1], [.94, .165, .97, .41, .1], [.03, .41, .98, .535, .12], [0, .535, 1, .585, .3], [.14, .655, .325, 1, -1.3], [.4, .685, .625, 1, -1.3], [.69, .655, .89, 1, -1.3], [.435, .69, .595, .985, -1.42], [.18, .72, .305, .91, -1.4], [.725, .72, .845, .91, -1.4], [.055, .745, .145, .765, .07], [.32, .745, .405, .765, .07], [.62, .745, .7, .765, .07], [.885, .745, .965, .765, .07]],
  [[0, 0, 1, .068, .3], [.145, .105, .875, .355, -.22, 1], AC(.03, .225, .16, .335), [.095, .56, .92, 1, -.1], [.135, .57, .885, .99, -.34, 1], [.4, .635, .625, .97, -.8, 1]],
  [[0, 0, 1, .06, .3], ...win([[.14, .155, .315, .33], [.43, .155, .595, .33], [.72, .155, .87, .33]]), [.1, .615, .918, 1, -2.6], [.107, .73, .357, 1, -.5], [.37, .84, .49, 1, -.6], [.405, .745, .47, .84, -.66]],
  [[0, 0, 1, .06, .3], ...win([[.125, .125, .3, .315], [.405, .125, .585, .315], [.7, .125, .875, .315]]), [.085, .535, .9, 1, -2.4], [.105, .775, .236, .99, -.4], [.285, .815, .435, .99, -.5], [.105, .545, .225, .7, -.25, 2], [.5, .73, .645, .99, -1.1], [.645, .55, .75, .99, -.7], [.67, .85, .82, 1, -.35]],
  [[0, 0, 1, .07, .14], [.04, .07, .47, .285, -1.15], [.515, .07, .955, .285, -1.15], [.135, .155, .375, .285, -1.24], [.56, .155, .835, .285, -1.24], [.84, .125, .935, .215, -.75], [0, .455, 1, .49, .14], [.04, .49, .47, .765, -1.15], [.515, .49, .955, .765, -1.15], [.135, .56, .375, .765, -1.24], [.565, .56, .83, .765, -1.24], [.505, .655, .8, .76, -.05, 2], [.155, .28, .325, .405, .05, 2], [.025, .735, .28, .77, .1], [0, .945, 1, .965, .1]],
  [[0, 0, 1, .095, .26], ...win([[.155, .17, .3, .395], [.43, .17, .58, .395], [.7, .17, .855, .395]]), [.15, .4, .31, .465, .12], [.425, .4, .585, .465, .12], [.695, .4, .86, .465, .12], [0, .475, 1, .49, .14], [.04, .61, .99, .655, .32], [.05, .68, .95, 1, -2.4], [.475, .68, .5, .925, -.2], [.745, .68, .775, 1, -.2], [.095, .925, .775, 1, -.22], [.585, .78, .745, .925, -.4], [.12, .865, .345, .925, -.4]],
  [[0, 0, 1, .06, .5], ...win([[.22, .165, .4, .375], [.6, .165, .775, .375]]), [.165, .115, .43, .137, .38], [.57, .11, .83, .137, .38], [0, .455, 1, .495, .13], [.23, .615, .765, .985, -2.6], [.295, .77, .385, .945, -1.3], [.48, .77, .58, .945, -1.3], [.175, .615, .235, .995, .3], [.765, .615, .825, .995, .3]],
  [[0, 0, 1, .075, .46], ...win([[.11, .165, .46, .385], [.585, .165, .885, .385]]), [.11, .22, .19, .38, .1], [.24, .22, .33, .38, .12], [.4, .22, .455, .38, .1], [.655, .22, .74, .38, .12], [0, .475, 1, .5, .14], [.07, .66, .95, 1, -2.4], [.455, .66, .55, .83, -.1], [.075, .8, .28, 1, -.4], [.318, .835, .494, .97, -.5], [.5, .835, .695, .97, -.5], [.735, .8, .935, 1, -.4], [.305, .91, .7, 1, -.1], [0, .93, .23, 1, .3], [.785, .93, 1, 1, .3]],
  [[0, 0, 1, .08, .26], ...win([[.175, .21, .285, .42], [.445, .21, .565, .42], [.71, .21, .82, .42]]), [.165, .165, .295, .205, .1], [.43, .165, .58, .205, .1], [.7, .165, .83, .205, .1], [0, 0, .035, 1, .1], [.94, 0, 1, .55, .1], [0, .49, 1, .52, .16], [.05, .575, .945, .635, .42], [.07, .64, .94, .985, -.1], [.085, .65, .38, .905, -.55, 1], [.62, .65, .93, .905, -.55, 1], [.428, .66, .58, .965, -1]],
  [[0, 0, 1, .1, .12], [0, .1, 1, .13, .42], ...win([[.11, .175, .39, .38], [.58, .175, .875, .38]]), [.475, .385, .985, .47, .8], [.04, .565, .495, .69, .14], [.5, .565, .955, .69, .14], [.05, .69, .475, .985, -2.8], [.51, .69, .955, .985, -2.8], [.065, .86, .2, .965, -.4], [.845, .845, .91, .96, -.4], [.42, .9, .475, .985, -.3]],
  [[0, 0, 1, .065, .5], [0, .065, 1, .085, .12], ...win([[.14, .18, .26, .46], [.335, .18, .455, .46], [.54, .18, .66, .46], [.745, .18, .865, .46]], -.2), [.14, .38, .26, .46, .06], [.335, .38, .455, .46, .06], [.54, .38, .66, .46, .06], [.745, .38, .865, .46, .06], [0, .09, .09, 1, .1], [.91, .09, 1, 1, .1], [0, .49, 1, .53, .16], [.1, .56, .895, .975, -.14], [.135, .625, .35, .86, -.4], [.645, .625, .87, .86, -.4], [.39, .67, .615, .965, -.55], [.36, .57, .39, .97, .04], [.615, .57, .645, .97, .04], [.35, .975, .65, 1, .3]],
  [[0, 0, 1, .055, .22], ...win([[.145, .165, .41, .4], [.59, .165, .855, .4]]), [.465, .1, .54, .45, .1], [0, .1, .04, .5, .1], [.94, .1, 1, .5, .1], [.07, .62, .94, 1, -2.4], [.445, .6, .545, .8, 0], [.03, .695, .16, .765, .1, 2], [.475, .69, .65, .765, .1, 2], [.78, .69, .97, .765, .1, 2], [0, .79, .24, 1, .38], [.325, .84, .5, 1, .1], [.51, .845, .645, 1, .16], [.595, .9, .67, 1, .34], [.775, .8, 1, 1, .38]],
  [[0, 0, 1, .07, .16], [.06, .115, .94, .275, -1.1], [.345, .115, .38, .275, 0], [.635, .115, .67, .275, 0], [.06, .275, .94, .345, .04], [0, .345, 1, .368, .2], [.06, .395, .94, .56, -1.1], [.345, .395, .38, .56, 0], [.635, .395, .67, .56, 0], [.06, .56, .94, .63, .04], [0, .63, 1, .66, .2], [.115, .7, .325, .78, .18], [.67, .69, .91, .775, .18], [.095, .782, .345, .98, -.22], [.38, .77, .625, .98, -.22], [.66, .782, .905, .98, -.22]],
  // six more buildings, each cut from a picture without its roof: c is the part cut off at the top
  ...[[.05, [0, .05, 1, .078, .35], ...win([[.14, .22, .275, .425], [.43, .22, .57, .425], [.73, .22, .865, .425]], -.25), [0, .425, 1, .54, .7], [0, .535, 1, .57, .85], [0, .63, .09, .955, .06], [.315, .63, .385, .955, .25], [.615, .63, .68, .955, .25], [.91, .63, 1, .955, .06], [.1, .635, .315, .955, -.3], [.385, .635, .615, .955, -.3], [.68, .635, .905, .955, -.3], [0, .955, 1, 1, .14]],
    [.03, [0, .03, 1, .09, .3], [.115, .155, .27, .31, -.18], [.72, .155, .88, .31, -.18], [.355, .15, .475, .265, -.06], [.505, .17, .64, .37, -.9], AC(.03, .3, .1, .355), AC(.67, .3, .75, .355), [.07, .19, .925, .213, .7], [0, .372, 1, .402, .25], [.165, .435, .48, .585, -.18], [.67, .435, .83, .585, -.18], [.505, .45, .64, .66, -.9], [.09, .476, .9, .496, .7], [.505, .3, .64, .36, -.02, 2], [.505, .59, .64, .66, -.02, 2], [0, .675, 1, .722, .9], [.06, .745, .33, .975, -.3, 1], [.36, .745, .64, .975, -.5, 1], [.67, .745, .945, .975, -.3, 1]],
    [.06, [0, .06, 1, .155, .45], [.17, .275, .295, .51, -.35], [.44, .275, .565, .51, -.35], [.71, .275, .83, .51, -.35], [0, .3, .025, .51, -.35], [.975, .3, 1, .51, -.35], [.07, .155, .12, .5, .12], [.335, .155, .385, .5, .12], [.61, .155, .66, .5, .12], [.88, .155, .93, .5, .12], [0, .507, 1, .592, .2], [0, .59, 1, .615, .32], [.15, .735, .32, .99, -1.5], [.415, .735, .585, .99, -1.5], [.68, .735, .85, .99, -1.5], [0, .76, .055, .99, -1.5], [.945, .76, 1, .99, -1.5]],
    [.16, [.1, .17, .49, .46, -1.15], [.51, .17, .89, .46, -1.15], [.92, .17, 1, .46, -1.15], [.1, .46, .91, .5, .05], [.49, .17, .51, .5, .1], [.89, .17, .92, .5, .1], [0, .5, 1, .55, .16], [.1, .65, .49, .9, -1.15], [.51, .65, .9, .9, -1.15], [.92, .56, 1, .9, -1.15], [.075, .55, .1, .95, .08], [.49, .55, .51, .95, .08], [.89, .55, .93, .95, .08], [0, .9, .58, 1, .35], [.85, .9, 1, 1, .35], [.56, .9, .86, .95, .25], [.56, .95, .86, 1, .5]],
    [.175, [.06, .4, .27, .75, .1], [.73, .4, .945, .75, .1], [.28, .41, .725, .74, -1.2], [.25, .385, .75, .412, .35], [.29, .53, .45, .74, -.4], [.62, .6, .715, .74, -.5], [.24, .74, .76, .775, .42]],
    [.36, [.255, .36, .285, 1, .12], [.715, .36, .755, 1, .12], [.285, .36, .715, .415, .22], [0, .36, .255, .45, .22], [.755, .36, 1, .415, .22], [.38, .565, .62, .755, -1.1], [.05, .565, .15, .755, -1.1], [.86, .565, .96, .755, -1.1], [.36, .525, .64, .56, .45], [.31, .76, .7, .785, .42]]].map(([c, ...l]) => l.map(([a, t, b, u, ...m]) => [a, Math.max(0, (t - c) / (1 - c)), b, (u - c) / (1 - c), ...m])),
];
const CELL = [
  { sign:[.09, .47, .90, .615], aw:[0, .612, .99, .69, 1.1], side:[.83, .68, .36] }, { aw:[.045, .552, .975, .70, 1.5], side:[.62, .77, .5] }, { sign:[.07, .485, .935, .635], side:[.62, .63, .64] },
  { sign:[.205, .585, .82, .682], tile:1, side:[.82, .76, .62] }, { sign:[.08, .375, .935, .535], side:[.9, .92, .9] }, { sign:[.085, .35, .905, .49], aw:[0, .49, 1, .615, 1.4], side:[.9, .62, .5] }, { sign:[.07, .365, .935, .525], side:[.68, .64, .57] }, { side:[.76, .73, .66] },
  // eight old-town shops; their names are painted on the boards already
  { own:1, sign:[.176, .508, .722, .608], side:[.8, .74, .6] }, { own:1, tile:1, sign:[.206, .497, .772, .602], side:[.68, .76, .68] }, { own:1, tile:1, sign:[.383, .58, .607, .64], side:[.8, .74, .6] }, { own:1, sign:[.333, .415, .661, .495], side:[.84, .76, .56] },
  { own:1, sign:[.247, .497, .747, .562], side:[.8, .74, .58] }, { own:1, tile:1, sign:[.25, .428, .745, .546], side:[.84, .77, .62] }, { own:1, sign:[.255, .43, .745, .55], aw:[0, .553, 1, .597, 1.3], side:[.82, .78, .66] }, { own:1, flat:1, side:[.8, .74, .6] },
  { own:1, h:7.6, one:1, side:[.86, .76, .55] }, { h:9.6, one:1, flat:1, sign:[.1, .668, .9, .712], side:[.8, .78, .72] }, { own:1, h:8.6, one:1, flat:1, side:[.95, .95, .93] },
];
const WORDS = { 0:[0, 8, 6], 2:[4, 7], 3:[3], 4:[2], 5:[1, 8], 6:[5], 17:[0, 3, 5, 8] };   // which name fits which shop
/** Windows for plain walls: [cell, left, top, right, bottom], cut from the photos. */
export const WINDOWS = [[0, .135, .148, .322, .418], [5, .128, .14, .328, .345], [8, .14, .155, .312, .47], [9, .205, .15, .415, .39], [6, .11, .11, .315, .33], [11, .165, .165, .295, .43], [1, .13, .15, .325, .39]];

export const at = (cell, a, t, b, q) => { const u0 = cell % 4 / 4 + .002, v1 = 1 - (cell % 8 >> 2) / 2 - .003; return [u0 + a * .246, v1 - q * .494, u0 + b * .246, v1 - t * .494]; };
const mat = c => c > 15 ? 'shopc' : c > 7 ? 'shopb' : 'shop';
const DEEP = -1.25;

/** A photo with depth. P(l, y, o): point l metres right, y up, o out. t0..t1: the rows of the photo to use. */
export function relief(B, k, P, cell, w, h, tint = [1, 1, 1], t0 = 0, t1 = 1, room = [.55, .52, .47]) {
  const all = RELIEF[cell].filter(r => r[1] < t1 && r[3] > t0), L = all.filter(r => r[5] !== 2), thin = all.filter(r => r[5] === 2), face = mat(cell) + k, cut = (lo, hi, i, j) => [...new Set([lo, hi, ...L.flatMap(r => [r[i], r[j]])].map(v => Math.min(hi, Math.max(lo, v))))].sort((a, b) => a - b);
  const U = cut(0, 1, 0, 2), T = cut(t0, t1, 1, 3), nu = U.length - 1, nt = T.length - 1, id = new Int16Array(nu * nt).fill(-1), D = i => i < 0 ? 0 : L[i][4], X = u => (u - .5) * w, Y = t => (t1 - t) / (t1 - t0) * h;
  L.forEach((r, n) => { for (let j = 0; j < nt; j++) if (T[j] >= r[1] - 1e-6 && T[j + 1] <= r[3] + 1e-6) for (let i = 0; i < nu; i++) if (U[i] >= r[0] - 1e-6 && U[i + 1] <= r[2] + 1e-6) id[j * nu + i] = n; });
  const c = (s, warm = 1) => [tint[0] * s, tint[1] * s, tint[2] * s * warm], used = new Uint8Array(nu * nt);
  for (let j = 0; j < nt; j++) for (let i = 0; i < nu; i++) {
    const n = id[j * nu + i]; if (used[j * nu + i]) continue; let a = i + 1, b = j + 1; while (a < nu && id[j * nu + a] === n && !used[j * nu + a]) a++;
    grow: while (b < nt) { for (let q = i; q < a; q++) if (id[b * nu + q] !== n || used[b * nu + q]) break grow; b++; } for (let y = j; y < b; y++) for (let x = i; x < a; x++) used[y * nu + x] = 1;
    const o = D(n), x0 = X(U[i]), x1 = X(U[a]), y0 = Y(T[b]), y1 = Y(T[j]), low = T[b] > .97 ? .8 : o < -.3 ? .84 : 1; B.quad(face, P(x0, y0, o), P(x1, y0, o), P(x1, y1, o), P(x0, y1, o), at(cell, U[i], T[j], U[a], T[b]), c(o > .02 ? 1.05 : o < DEEP ? .92 : 1), null, undefined, low);
    if (n >= 0 && L[n][5]) B.quad('glass' + k, P(x0, y0, o + .1), P(x1, y0, o + .1), P(x1, y1, o + .1), P(x0, y1, o + .1), undefined, [1, 1, 1]);
  }
  for (const [a, t, b, u, o] of thin) { const q = [P(X(a), Y(u), o), P(X(b), Y(u), o), P(X(b), Y(t), o), P(X(a), Y(t), o)]; B.quad(face, ...q, at(cell, a, t, b, u), c(1.05)); }   // washing, bananas, ropes
  // the edges between two depths: they carry the paint of the part that stands out
  const E = .012, big = (a, b) => Math.min(a, b) < DEEP, good = hi => hi < -.02 && hi > DEEP;   // good: a thing for sale, its sides show more of itself
  // a room's side wall shows the shelves next to it in the photo
  for (let j = 0; j < nt; j++) for (let i = 0; i <= nu; i++) {
    const a = i ? D(id[j * nu + i - 1]) : 0, b = i < nu ? D(id[j * nu + i]) : 0; if (Math.abs(a - b) < .004) continue; let e = j + 1; while (e < nt && (i ? D(id[e * nu + i - 1]) : 0) === a && (i < nu ? D(id[e * nu + i]) : 0) === b) e++;
    // draw a run once, from its first row
    if (j && (i ? D(id[(j - 1) * nu + i - 1]) : 0) === a && (i < nu ? D(id[(j - 1) * nu + i]) : 0) === b) continue;
    const x = X(U[i]), y0 = Y(T[e]), y1 = Y(T[j]), u = U[i], lo = Math.min(a, b), hi = Math.max(a, b), q = a > b ? [Math.max(0, u - E), u] : [u, Math.min(1, u + E)], deep = big(a, b), gd = deep && good(hi), S = gd ? .05 : .13, col = deep ? c(gd ? .8 : .95) : c(hi > .02 && lo > -.02 ? .84 : .66), key = face, uv = deep ? (gd ? (a > b ? at(cell, u, T[j], Math.max(0, u - S), T[e]) : at(cell, Math.min(1, u + S), T[j], u, T[e])) : a > b ? at(cell, Math.min(1, u + S), T[j], u, T[e]) : at(cell, u, T[j], Math.max(0, u - S), T[e])) : at(cell, q[0], T[j], q[1], T[e]);
    if (a > b) B.quad(key, P(x, y0, hi), P(x, y0, lo), P(x, y1, lo), P(x, y1, hi), uv, col, null, undefined, .8); else B.quad(key, P(x, y0, lo), P(x, y0, hi), P(x, y1, hi), P(x, y1, lo), uv, col, null, undefined, .8);
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j <= nt; j++) {
    const a = j ? D(id[(j - 1) * nu + i]) : 0, b = j < nt ? D(id[j * nu + i]) : 0; if (Math.abs(a - b) < .004) continue;   // a is above b
    if (i && (j ? D(id[(j - 1) * nu + i - 1]) : 0) === a && (j < nt ? D(id[j * nu + i - 1]) : 0) === b) continue; let e = i + 1; while (e < nu && (j ? D(id[(j - 1) * nu + e]) : 0) === a && (j < nt ? D(id[j * nu + e]) : 0) === b) e++;
    const y = Y(T[j]), x0 = X(U[i]), x1 = X(U[e]), lo = Math.min(a, b), hi = Math.max(a, b), t = T[j], EE = b > a && good(hi) ? .04 : E, q = a > b ? [Math.max(t0, t - EE), t] : [t, Math.min(t1, t + EE)], up = b > a, deep = big(a, b) && !(up && good(hi)), key = deep ? (up ? 'pave' : 'wall') + k : face, uv = deep ? [0, 0, (x1 - x0) / 2.4, (hi - lo) / 2.4] : at(cell, U[i], q[0], U[e], q[1]), col = deep ? room.map(v => v * (up ? 1.05 : .5)) : c(up ? 1.1 : .55);
    if (up) B.quad(key, P(x0, y, hi), P(x1, y, hi), P(x1, y, lo), P(x0, y, lo), uv, col); else B.quad(key, P(x0, y, lo), P(x1, y, lo), P(x1, y, hi), P(x0, y, hi), uv, col);
  }
}

/** A tile roof with two slopes, laid in rows that step down, with ridge caps, a gutter and rafters under the edge. */
export function tileRoof(B, k, sx, P, w, y0, rise, front, back, side) {
  const m = (front + back) / 2, a = w / 2 + .22, col = (i, s) => { const g = .94 + ((i * 7 + (s > 0 ? 3 : 0)) % 5 * .025); return [g, g * .99, g * .97]; };
  for (const s of [1, -1]) {
    const e = s > 0 ? front + .6 : back - .6, run = Math.abs(e - m), n = Math.max(6, Math.round(Math.hypot(run, rise) / .42)), q = s > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) { const p = i / n, r = (i + 1) / n, za = e + (m - e) * p, zb = e + (m - e) * r, ya = y0 + rise * p + .05, yb = y0 + rise * r, c = col(i, s);
      B.quad('tiles' + sx, P(-a * q, ya, za), P(a * q, ya, za), P(a * q, yb, zb), P(-a * q, yb, zb), [0, p * run / 3, w / 3.2, r * run / 3], c); B.quad('tiles' + sx, P(-a * q, ya - .055, za), P(a * q, ya - .055, za), P(a * q, ya, za), P(-a * q, ya, za), [0, 0, w / 3.2, .02], [.5, .46, .43]); }
    // under the edge: boards, rafters, gutter
    const z1 = s > 0 ? front : back; B.quad('board' + k, P(a * q, y0, e), P(-a * q, y0, e), P(-a * q, y0 + rise * .6 / run, z1), P(a * q, y0 + rise * .6 / run, z1), [0, 0, w / 2, .35], [.42, .34, .27]);
    for (let x = -a + .25; x < a; x += 1.25) B.tube('metal' + k, P(x, y0 - .03, e - s * .04), P(x, y0 + rise * .6 / run - .05, z1), .035, .035, { n:4, col:[2.2, 1.5, 1] });
    B.tube('metal' + k, P(-a, y0 - .02, e + s * .07), P(a, y0 - .02, e + s * .07), .075, .075, { n:7, col:[2.4, 2.4, 2.3] });
  }
  const yT = y0 + rise + .02; for (let i = 0, n = Math.round(w / .42); i < n; i++) B.tube('tiles' + sx, P(-a + i * 2 * a / n, yT, m), P(-a + (i + 1.12) * 2 * a / n, yT - .02, m), .15, .12, { n:7, s:1.4, col:[.92, .86, .82] });
  for (const s of [-1, 1]) { const x = s * w / 2, q = [P(x, y0, front), P(x, y0, back), P(x, yT - .08, m), P(x, yT - .08, m)]; if (s > 0) B.quad('stucco' + k, ...q, [0, .5, 1, .9], side); else B.quad('stucco' + k, q[1], q[0], q[2], q[3], [0, .5, 1, .9], side); }
}

/** A plain wall that has lived: rain marks, a plinth, windows with frames, pipes. Q(l, y, o) like P. */
export function sideWall(B, k, Q, w, y0, y1, col, r, windows = true) {
  const h = y1 - y0, U = Math.max(1, Math.round(w / 6)) , u0 = Math.floor(r() * 4) / 4; B.quad('stucco' + k, Q(-w / 2, y0, 0), Q(w / 2, y0, 0), Q(w / 2, y1, 0), Q(-w / 2, y1, 0), [u0, 0, u0 + w / 6, 1], col, null, undefined, .86);
  const slab = (a, b, c, d, o, m = 'stucco', cc = col.map(v => v * .92)) => { B.quad(m + k, Q(a, c, o), Q(b, c, o), Q(b, d, o), Q(a, d, o), [0, .4, (b - a) / 6, .43], cc); B.quad(m + k, Q(a, d, o), Q(b, d, o), Q(b, d, 0), Q(a, d, 0), [0, .4, (b - a) / 6, .41], cc.map(v => v * 1.1)); B.quad(m + k, Q(a, c, 0), Q(b, c, 0), Q(b, c, o), Q(a, c, o), [0, .4, (b - a) / 6, .41], cc.map(v => v * .5)); for (const [x, e, f] of [[a, 0, o], [b, o, 0]]) B.quad(m + k, Q(x, c, e), Q(x, c, f), Q(x, d, f), Q(x, d, e), [0, .4, .03, .43], cc.map(v => v * .75)); };
  if (y0 < .3) slab(-w / 2, w / 2, y0, y0 + .5, .07, 'stucco', [.5, .48, .45]); if (h > 5) slab(-w / 2, w / 2, y0 + 3.45, y0 + 3.65, .1); slab(-w / 2, w / 2, y1 - .16, y1, .12);
  if (!windows || w < 3) return; const n = Math.max(1, Math.floor(w / 2.9)), [c, a, t, b, q] = WINDOWS[r() * WINDOWS.length | 0], ww = 1.35, hh = 1.7;
  for (let f = 0; f < Math.floor(h / 3.3 + .1); f++) for (let i = 0; i < n; i++) {
    if (r() < .2) continue; const x = (i + .5) * w / n - w / 2, y = y0 + f * 3.5 + 1.15; if (y + hh > y1 - .1) continue;
    B.quad(mat(c) + k, Q(x - ww / 2, y, .015), Q(x + ww / 2, y, .015), Q(x + ww / 2, y + hh, .015), Q(x - ww / 2, y + hh, .015), at(c, a, t, b, q), [.96, .95, .92]); slab(x - ww / 2 - .12, x + ww / 2 + .12, y - .1, y, .16); slab(x - ww / 2 - .16, x + ww / 2 + .16, y + hh, y + hh + .09, .42); for (const s of [-1, 1]) slab(x + s * (ww / 2 + .04) - .04, x + s * (ww / 2 + .04) + .04, y, y + hh, .07);
    if (r() < .3) { const o = .4, X = x + ww / 2 + .75, Y = y + .3; if (X < w / 2 - .5) { B.quad('shop' + k, Q(X - .45, Y, o), Q(X + .45, Y, o), Q(X + .45, Y + .62, o), Q(X - .45, Y + .62, o), at(0, .045, .273, .176, .385)); slabBox(B, k, Q, X, Y, o); } }
  }
  const x = (r() < .5 ? -1 : 1) * (w / 2 - .35); B.tube('metal' + k, Q(x, y0, .12), Q(x, y1 - .1, .12), .055, .055, { n:6, col:[2.3, 2.25, 2.1] }); for (let y = y0 + 1; y < y1 - .5; y += 3.2) B.tube('metal' + k, Q(x - .1, y, .1), Q(x + .1, y, .1), .075, .075, { n:5, col:[1.5, 1.45, 1.4] });
  // what hangs on a wall: the light meter, a tap, a lamp, a dish, a camera
  const A = Q(0, 0, 0), Z = Q(0, 0, 1), yaw = Math.atan2(Z[0] - A[0], Z[2] - A[2]), on = (n, l, y, s, o = .02, deep = .7) => puff(B, k, n, ...Q(l, y, o), s, yaw, { deep, back:false }), L = l => (l - .5) * (w - 1.4);
  if (y0 < .3) { if (r() < .6) on('meter', L(.06), 1.25, .62); if (r() < .4) on('tap', L(.94), .15, .8); if (r() < .45) on('box', L(.2), 1.5, .42); if (r() < .5) on('walllamp', L(r()), 2.5, .55, .04, 1); if (r() < .35) on('camera', L(.02), 3, .3, .05, 1.2); } else if (r() < .4) on('dish', L(r()), y1 - 1.1, .85, .25, .5);
}
function slabBox(B, k, Q, x, y, o) { const g = [1.02, 1.02, .98]; for (const [a, b] of [[-1, 0], [1, 1]]) { const X = x + a * .45; B.quad('wall' + k, Q(X, y, b ? o : 0), Q(X, y, b ? 0 : o), Q(X, y + .62, b ? 0 : o), Q(X, y + .62, b ? o : 0), undefined, g); } B.quad('wall' + k, Q(x - .45, y + .62, o), Q(x + .45, y + .62, o), Q(x + .45, y + .62, 0), Q(x - .45, y + .62, 0), undefined, [.9, .9, .87]); }

/* ---------- one shop ---------- */
export function shop(B, box, rnd, cell, x, z, ox, oz, w, depth, name, end = 0, sx = '', open = 0) {
  const rx = oz, rz = -ox, c = CELL[cell], h = c.h ?? 7, face = mat(cell), a = w / 2, k = sx || `|${x < -50 ? 0 : x < 0 ? 1 : x < 50 ? 2 : 3}|${z < 24 ? 0 : 1}`, r = seeded(Math.abs(x * 131 + z * 977 | 0) + cell * 7 + 1);
  const P = (l, y, o) => [x + rx * l + ox * o, KERB + y, z + rz * l + oz * o], uv = (a, t, b, q) => at(cell, a, t, b, q), warm = r() * .1 - .05, g = .96 + r() * .1, tint = [g + warm, g, g - warm], side = c.side.map((v, i) => Math.min(1.25, (v + (v - .74) * .5) * 1.12) * (i ? 1 : 1 + warm));
  relief(B, k, P, cell, w, h, tint);
  let H = h; const more = !c.tile && !c.flat && !c.one && rnd() < .42; if (more) { relief(B, k, (l, y, o) => P(l, y + h, o), 7, w, 3.5, side.map(v => .5 + v * .55), 0, .5); H += 3.5; }
  // walls: [right end of the wall seen from outside, ...]
  const R = (l, y, o) => P(a + o, y, -depth / 2 - l), Lf = (l, y, o) => P(-a - o, y, -depth / 2 + l), K = (l, y, o) => P(-l, y, -depth - o), room = n => { rnd(); return n; };
  if (end > 0) { const e = rnd() < .5 ? 7 : 3; relief(B, k, R, e, depth, h, [.97, .96, .94]); if (H > h) sideWall(B, k, R, depth, h, H, side, r); } else { room(); sideWall(B, k, R, depth, 0, H, side, r, open > 0 || H > h); }
  room(); { const e = (x * 7.31 + z * 3.7 | 0) & 1 ? 7 : 3, q = .84 + ((x * 3.1 | 0) & 3) * .05; relief(B, k, K, e, w, h, [q, q * .98, q * .94]); if (H > h) sideWall(B, k, K, w, h, H, side, r); }
  if (end < 0) { const e = rnd() < .5 ? 7 : 3; relief(B, k, Lf, e, depth, h, [.97, .96, .94]); if (H > h) sideWall(B, k, Lf, depth, h, H, side, r); } else { room(); sideWall(B, k, Lf, depth, 0, H, side, r, open < 0 || H > h); }
  if (c.sign) {
    const [s0, t0, s1, t1] = c.sign, o = .34, X0 = -a + s0 * w, X1 = -a + s1 * w, Y1 = (1 - t0) * h, Y0 = (1 - t1) * h, dark = [.36, .36, .36];
    B.quad(face + k, P(X0, Y0, o), P(X1, Y0, o), P(X1, Y1, o), P(X0, Y1, o), uv(s0 + .012, t0 + .012, s1 - .012, t1 - .012), [1.08, 1.08, 1.08]);
    B.quad('wall' + k, P(X0, Y1, o), P(X1, Y1, o), P(X1, Y1, 0), P(X0, Y1, 0), undefined, [.5, .5, .5]); B.quad('wall' + k, P(X0, Y0, 0), P(X1, Y0, 0), P(X1, Y0, o), P(X0, Y0, o), undefined, dark); B.quad('wall' + k, P(X0, Y0, 0), P(X0, Y0, o), P(X0, Y1, o), P(X0, Y1, 0), undefined, dark); B.quad('wall' + k, P(X1, Y0, o), P(X1, Y0, 0), P(X1, Y1, 0), P(X1, Y1, o), undefined, dark);
    const f = .045, e = [1.7, 1.7, 1.65]; for (const [p, q, s, t] of [[X0, Y0, X1, Y0], [X0, Y1, X1, Y1], [X0, Y0, X0, Y1], [X1, Y0, X1, Y1]]) B.tube('metal' + k, P(p, q, o), P(s, t, o), f, f, { n:4, col:e, low:1 });
    for (const l of [.25, .75]) { const X = X0 + (X1 - X0) * l; if (w > 5) { B.tube('metal' + k, P(X, Y1, .1), P(X, Y1 + .22, o + .4), .018, .018, { n:4, col:[.8, .8, .8] }); B.tube('metal' + k, P(X - .12, Y1 + .2, o + .42), P(X + .12, Y1 + .2, o + .42), .06, .06, { n:6, col:[2.6, 2.6, 2.5] }); } }
    if (!c.own) { const N = WORDS[cell], n = name ?? N[rnd() * N.length | 0], hh = (Y1 - Y0) * .9, ww = Math.min(hh * 2.51, (X1 - X0) * .94), m = (X0 + X1) / 2, y = (Y0 + Y1) / 2, u = n % 2 / 2, v = 1 - (n >> 1) * .19922; B.quad('text' + sx, P(m - ww / 2, y - hh / 2, o + .012), P(m + ww / 2, y - hh / 2, o + .012), P(m + ww / 2, y + hh / 2, o + .012), P(m - ww / 2, y + hh / 2, o + .012), [u, v - .1992, u + .5, v], [1, 1, 1]); }
  }
  if (c.aw) {   // cloth or tin that hangs in waves, with a front edge and iron arms
    const [s0, t0, s1, t1, out] = c.aw, Y1 = (1 - t0) * h, Y0 = (1 - t1) * h, n = 14, tin = cell === 0 || cell === 14, X = i => -a + (s0 + (s1 - s0) * i / n) * w, dip = i => tin ? (i % 2 ? .035 : -.01) : -.07 * Math.sin(i / n * Math.PI * 4) ** 2;
    for (let i = 0; i < n; i++) { const p = s0 + (s1 - s0) * i / n, q = s0 + (s1 - s0) * (i + 1) / n, mid = (Y0 + Y1) / 2, om = out * .52, A = [X(i), Y0 + dip(i), out], C = [X(i + 1), Y0 + dip(i + 1), out], M0 = [X(i), mid + dip(i) * .8, om], M1 = [X(i + 1), mid + dip(i + 1) * .8, om], T0 = [X(i), Y1 + (tin ? dip(i) : 0), .06], T1 = [X(i + 1), Y1 + (tin ? dip(i + 1) : 0), .06], tm = (t0 + t1) / 2, hi = [1.12, 1.12, 1.12], lo = [.5, .48, .46];
      B.quad(face + k, P(...A), P(...C), P(...M1), P(...M0), uv(p, tm, q, t1), hi); B.quad(face + k, P(...M0), P(...M1), P(...T1), P(...T0), uv(p, t0, q, tm), hi); B.quad(face + k, P(...C), P(...A), P(...M0), P(...M1), uv(q, tm, p, t1), lo); B.quad(face + k, P(...M1), P(...M0), P(...T0), P(...T1), uv(q, t0, p, tm), lo);
      if (!tin) { const d = i % 2 ? .2 : .25, e = i % 2 ? .25 : .2; for (const f of [0, 1]) { const q0 = [P(A[0], A[1] - d, out + .01), P(C[0], C[1] - e, out + .01), P(...C), P(...A)]; B.quad(face + k, ...(f ? [q0[1], q0[0], q0[3], q0[2]] : q0), uv(f ? q : p, t1 - .03, f ? p : q, t1 - .002), f ? lo : [1, 1, 1]); } } }
    for (const l of [s0 + .02, (s0 + s1) / 2, s1 - .02]) { const q = -a + l * w; B.tube('metal' + k, P(q, Y0 - .02, out - .06), P(q, Y0 - .05, .02), .02, .02, { n:4 }); B.tube('metal' + k, P(q, Y0 - .02, out - .06), P(q, Y0 - .75, .02), .016, .016, { n:4 }); }
  }
  let tiled = false; if (c.tile || (!more && !c.flat && rnd() < .3)) { tiled = true; tileRoof(B, k, sx, P, w, H - .3, 2.35, 0, -depth, side); }
  else {
    const y = H - .35, C = side.map(v => v * .95); B.quad('conc' + k, P(-a, y, 0), P(a, y, 0), P(a, y, -depth), P(-a, y, -depth), [0, 0, 2, 2], [.62, .61, .58]);
    // parapet with a top stone, and what lives on a roof: tank, dish, door to the stairs, washing
    for (const [p, q, s, t] of [[-a, 0, a, 0], [a, 0, a, -depth], [a, -depth, -a, -depth], [-a, -depth, -a, 0]]) { const X = (p + s) / 2, Z = (q + t) / 2, lx = Math.abs(s - p), lz = Math.abs(t - q), e = P(X, 0, Z), al = Math.abs(rx) > .5; B.box('stucco' + k, e[0], KERB + y, e[2], al ? lx + .16 : lz + .16, .44, al ? lz + .16 : lx + .16, { s:6, col:C, low:.8 }); }
    if (rnd() < .5) { const l = (rnd() - .5) * w * .5, o = -2 - rnd() * 3; for (const [p, q] of [[-.55, -.55], [.55, -.55], [.55, .55], [-.55, .55]]) B.tube('metal' + k, P(l + p, y, o + q), P(l + p, y + 1.05, o + q), .05, .05, { n:4, col:[1.4, 1.2, 1] }); for (const q of [-.55, .55]) B.tube('metal' + k, P(l - .6, y + 1.05, o + q), P(l + .6, y + 1.05, o + q), .05, .05, { n:4, col:[1.4, 1.2, 1] }); const T = [[0, .62], [.12, .66], [.3, .62], [.42, .66], [.6, .62], [.72, .66], [.9, .62], [1.02, .6], [1.16, .42], [1.24, .2], [1.32, .2]], blk = [.42, .44, .47]; for (let i = 1; i < T.length; i++) B.tube('metal' + k, P(l, y + 1.08 + T[i - 1][0], o), P(l, y + 1.08 + T[i][0], o), T[i - 1][1], T[i][1], { n:14, col:blk, low:.9 }); B.tube('metal' + k, P(l + .5, y + 1.15, o), P(l + .5, y, o + .8), .03, .03, { n:4, col:[2.2, 2.2, 2.2] }); }
    if (r() < .45) { const l = (r() < .5 ? -1 : 1) * (a - 1.5), e = P(l, 0, -depth + 1.9), al = Math.abs(rx) > .5; B.box('stucco' + k, e[0], KERB + y, e[2], al ? 2.2 : 2.6, 2.3, al ? 2.6 : 2.2, { s:6, col:C, low:.8, top:false }); B.box('conc' + k, e[0], KERB + y + 2.3, e[2], al ? 2.6 : 3, .14, al ? 3 : 2.6, { s:3, col:[.7, .69, .66] }); B.quad('shop' + k, P(l - .45, y, -depth + 3.22), P(l + .45, y, -depth + 3.22), P(l + .45, y + 1.95, -depth + 3.22), P(l - .45, y + 1.95, -depth + 3.22), at(3, .44, .69, .59, .985)); }
    if (r() < .5) { const l = (r() - .5) * w * .6; B.tube('metal' + k, P(l, y, -.8), P(l, y + 2.1, -.8), .025, .02, { n:4, col:[2, 2, 2] }); for (let i = 0; i < 4; i++) { const q = .55 - i * .06; B.tube('metal' + k, P(l - q, y + 1.9, -1.2 + i * .16), P(l + q, y + 1.9, -1.2 + i * .16), .01, .01, { n:3, col:[2.4, 2.4, 2.4] }); } B.tube('metal' + k, P(l, y + 1.9, -1.25), P(l, y + 1.9, -.3), .012, .012, { n:3, col:[2.4, 2.4, 2.4] }); }
    if (r() < .5) { const z0 = -depth * .55, C5 = [[.85, .2, .2], [.95, .95, .92], [.2, .4, .75], [.95, .75, .2], [.3, .6, .4]]; for (const s of [-1, 1]) B.tube('metal' + k, P(s * a * .8, y, z0), P(s * a * .8, y + 1.9, z0), .03, .03, { n:4, col:[1.6, 1.6, 1.5] }); B.tube('metal' + k, P(-a * .8, y + 1.85, z0), P(a * .8, y + 1.85, z0), .01, .01, { n:3, col:[2, 2, 2] }); for (let q = -a * .7; q < a * .6; q += .75 + r() * .3) { if (r() < .25) continue; const ww = .35 + r() * .25, hh = .6 + r() * .5, m = C5[r() * 5 | 0]; B.quad('flag', P(q, y + 1.85 - hh, z0), P(q + ww, y + 1.85 - hh, z0), P(q + ww, y + 1.85, z0), P(q, y + 1.85, z0), undefined, m, null, [.6, .6, 0, 0]); } }
  }
  const e = P(0, 0, -depth / 2), hw = Math.abs(rx) * a + Math.abs(ox) * depth / 2, hd = Math.abs(rz) * a + Math.abs(oz) * depth / 2, top = tiled ? H + 1 : KERB + H - .35; box(e[0] - hw, e[0] + hw, e[2] - hd, e[2] + hd, top); box.roofs.push({ x0:e[0] - hw, x1:e[0] + hw, z0:e[2] - hd, z1:e[2] + hd, h:top, flat:!tiled });
}

/** Small houses that stand alone: the village shop, the beach hut under palm thatch, the big villa. yaw: a quarter turn at a time. */
export function hut(B, box, kind, x, y, z, yaw, k = '') {
  const C = Math.round(Math.cos(yaw)), S = Math.round(Math.sin(yaw)), [cell, w, h, d] = { kade:[20, 4.6, 3.1, 4], wadiya:[21, 5.6, 2.5, 4.4], villa:[19, 12, 6.4, 10] }[kind], r = seeded(Math.abs(x * 71 + z * 13 | 0) + 3), a = w / 2, P = (l, u, o) => [x + l * C + o * S, y + u, z - l * S + o * C];
  relief(B, k, P, cell, w, h); const R = (l, u, o) => P(a + o, u, -d / 2 - l), L = (l, u, o) => P(-a - o, u, -d / 2 + l), K = (l, u, o) => P(-l, u, -d - o), side = kind === 'villa' ? [1.08, 1.07, 1.03] : [.98, .88, .68];
  if (kind === 'wadiya') { for (const [Q, W] of [[R, d], [L, d], [K, w]]) B.quad('plank' + k, Q(-W / 2, 0, 0), Q(W / 2, 0, 0), Q(W / 2, h, 0), Q(-W / 2, h, 0), [0, 0, W / 1.6, h / 1.6], [.72, .54, .4], null, undefined, .8); }
  else for (const [Q, W] of [[R, d], [L, d], [K, w]]) sideWall(B, k, Q, W, 0, h, side, r, kind === 'villa');
  if (kind === 'villa') tileRoof(B, k, k, P, w, h, 2.7, 0, -d, side);
  else {   // two slopes in rows; thatch hangs over the edge in uneven tips
    const tin = kind === 'kade', key = (tin ? 'iron' : 'cadjan') + k, m = -d / 2, rise = tin ? 1 : 1.9, A = a + (tin ? .35 : .6), n = tin ? 1 : 7; for (const s of [1, -1]) { const e = s > 0 ? (tin ? .75 : .95) : -d - .6, q = s > 0 ? 1 : -1, y0 = h - (tin ? .12 : .2);
      for (let i = 0; i < n; i++) { const p = i / n, t = (i + 1) / n, za = e + (m - e) * p, zb = e + (m - e) * t, up = tin ? .02 : .13, ya = y0 + (rise + .2) * p + up, yb = y0 + (rise + .2) * t + .02, g = tin ? 1 : .8 + (i % 3) * .1, c = [g, g, g]; B.quad(key, P(-A * q, ya, za), P(A * q, ya, za), P(A * q, yb, zb), P(-A * q, yb, zb), tin ? [0, 0, w / 1.8, .9] : [i * .17, 0, i * .17 + w / 1.5, .5], c); B.quad(key, P(A * q, ya - .06, za), P(-A * q, ya - .06, za), P(-A * q, yb - .06, zb), P(A * q, yb - .06, zb), [0, 0, w / 1.5, .5], [.4, .37, .34]);
        if (!tin) for (let l = -A; l < A - .01; l += .28) { const b = .1 + r() * .16, f = Math.min(A, l + .28), T = [P(l * q, ya - b, za + s * .03), P(f * q, ya - b * .5, za + s * .03), P(f * q, ya, za), P(l * q, ya, za)]; B.quad(key, ...T, [l, .3, l + .2, .42], [g * .92, g * .9, g * .85]); } } }
    B.tube(key, P(-A, h + rise + .06, m), P(A, h + rise + .06, m), tin ? .06 : .16, tin ? .06 : .16, { n:7 }); const gy = h + rise - .05; for (const s of [-1, 1]) { const X = s * a, G = [P(X, h, 0), P(X, h, -d), P(X, gy, m), P(X, gy, m)], uv = [0, 0, d / 1.8, rise / 1.8]; B.quad((tin ? 'plank' : 'cadjan') + k, ...(s > 0 ? G : [G[1], G[0], G[2], G[3]]), uv, [.75, .66, .55]); } for (const s of [-1, 1]) B.tube('bark' + k, P(s * (A - .2), 0, tin ? .6 : .8), P(s * (A - .2), h - .1, tin ? .6 : .8), .06, .05, { n:6, col:[.9, .68, .45] });
  }
  const e = P(0, 0, -d / 2), hw = Math.abs(C) * a + Math.abs(S) * d / 2, hd = Math.abs(S) * a + Math.abs(C) * d / 2, top = y + h + (kind === 'villa' ? 1.4 : .5); box(e[0] - hw, e[0] + hw, e[2] - hd, e[2] + hd, top, y - 1); box.roofs?.push({ x0:e[0] - hw, x1:e[0] + hw, z0:e[2] - hd, z1:e[2] + hd, h:top, flat:false });
}
