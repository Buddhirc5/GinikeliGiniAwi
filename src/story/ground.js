// Where the palace stands: level ground by the sea, a bridge over the canal, a pool and a private runway.
// Only numbers and heights live here, so every other file can ask without loading the palace.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const AXIS = -330, LAWN = [-396, -232, -190, -52], AIRFIELD = [-398, -146, -224, -190], DRIVE = [AXIS - 6, AXIS + 6, -40, 3], RUNWAY = [-392, -152, -214, -198], POOL = [-386, -362, -132, -118], POOLY = -.02, SPAN = [AXIS - 4.6, AXIS + 4.6];
/** The middle of the palace, half its width and depth, and the height of its floors. */
export const PALACE = { x:AXIS, z:-126, w:22, d:12, y0:.9, y1:5.9, top:10.3 }, GARAGE = [-292, -244, -124, -102], JETTY = [-452, -391, -161.6, -158.4], DOCK = [-455, -449, -176, -144], APRON = [-306, -234, -198, -168], SHED = [-262, -236, -192, -168], HELI = [-352, -178];
/** Where you stand when you come home, and look at the front doors. */
export const DOORSTEP = [AXIS, -98, Math.PI];
const far = ([a, b, c, d], x, z) => Math.hypot(Math.max(a - x, 0, x - b), Math.max(c - z, 0, z - d));
/** 1 on the level ground of the palace, 0 well outside. */
export const level = (x, z) => { if (x > -90 || x < -470) return 0; if (z > -50) return z > 20 ? 0 : smooth(12, 0, far(DRIVE, x, z)); if (z < -250) return 0; return smooth(20, 0, Math.min(far(LAWN, x, z), far(AIRFIELD, x, z))); };
export const inEstate = (x, z) => x > LAWN[0] && x < LAWN[1] && z > -190 && z < -52 || x > AIRFIELD[0] && x < AIRFIELD[1] && z > AIRFIELD[2] && z <= -190;
/** Nothing may grow or be built here. */
export const kept = (x, z) => x < -130 && x > -412 && z < -44 && z > -240 && far(LAWN, x, z) < 9 || x < -134 && far(AIRFIELD, x, z) < 14 || far(DRIVE, x, z) < 9;
export const inPool = (x, z) => x > POOL[0] && x < POOL[1] && z > POOL[2] && z < POOL[3];
export const poolBed = (x, z) => { const d = Math.min(x - POOL[0], POOL[1] - x, z - POOL[2], POOL[3] - z), e = POOL[1] - x; return Math.max(-1.5, -.28 * Math.floor(e / .4) - (d < .02 ? 0 : .28)) ; };
export const onBridge = (x, z) => x > SPAN[0] && x < SPAN[1] && z > -50 && z < -34;
/** Inside one of the buildings of the palace, where the lamps are on. */
export const roofed = (x, y, z) => x < -230 && (Math.abs(x - PALACE.x) < PALACE.w && Math.abs(z - PALACE.z) < PALACE.d && y > .5 && y < PALACE.top || y < 5 && x > GARAGE[0] && x < GARAGE[1] && z > GARAGE[2] && z < GARAGE[3] || y < 8 && x > SHED[0] && x < SHED[1] && z > SHED[2] && z < SHED[3]);
