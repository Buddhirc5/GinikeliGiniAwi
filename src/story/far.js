/** The door to Colombo: a second world, far east of the first, that is only there after the train has taken you to it. */
export const CX = 6000, FAR = 3000;
export const far = { city:null };
/** Height above the ground of the far world; at home it is simply the height. */
export const above = p => p.x > FAR && far.city?.above ? far.city.above(p) : p.y;
/** The real railway lines of the far worlds: z = z0 + k (x - x0), at height y. s: where they start on the scale of the ride. */
const line = (s, x0, z0, k, y) => ({ s, x0, z0, k, y, l:Math.hypot(1, k) });
export const LINES = { city:line(1e5, CX - 420, -1109.1, .0896, 0), isle:line(2e5, CX + 115, 2311, .168, 152.6) };
export const lineNow = () => LINES[far.city?.key] || LINES.city;
export const away = x => x > FAR;
