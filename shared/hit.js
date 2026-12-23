// Which part of a detected person is under the bullet? All coordinates are pixels in one frame.
const V = (p, i) => p[i] && (p[i].v ?? 1) > .35 ? p[i] : null;
const segDist = (x, y, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx*dx + dy*dy || 1;
  const t = Math.max(0, Math.min(1, ((x-a.x)*dx + (y-a.y)*dy) / l));
  return Math.hypot(x - a.x - t*dx, y - a.y - t*dy);
};
/** person: {box:{x,y,w,h}, pose?:[{x,y,v}]} -> 'head' | 'body' | 'limb' | null */
export function hitPart(person, x, y, assist = 0) {
  const { box, pose } = person;
  if (pose) {
    const ls = V(pose,11), rs = V(pose,12);
    if (ls && rs) {
      const lh = V(pose,23), rh = V(pose,24);
      const mid = { x:(ls.x+rs.x)/2, y:(ls.y+rs.y)/2 };
      const hip = lh && rh ? { x:(lh.x+rh.x)/2, y:(lh.y+rh.y)/2 } : null;
      // Side-on shoulders look narrow, so torso length keeps the scale honest.
      const sw = Math.max(Math.hypot(ls.x-rs.x, ls.y-rs.y), hip ? Math.hypot(mid.x-hip.x, mid.y-hip.y)*.55 : 0, 4);
      const face = [0,7,8].map(i => V(pose,i)).filter(Boolean);
      if (face.length) {
        const hx = face.reduce((s,p)=>s+p.x,0)/face.length, hy = face.reduce((s,p)=>s+p.y,0)/face.length - sw*.06;
        const dx = (x-hx)/(sw*.3+assist), dy = (y-hy)/(sw*.42+assist);
        if (dx*dx + dy*dy <= 1) return 'head';
        // The neck: without this a shot between chin and collar went straight through.
        if (y > hy && y < mid.y && segDist(x, y, { x:hx, y:hy }, mid) <= sw*.2 + assist) return 'body';
      }
      const low = hip || { x:mid.x, y:Math.max(mid.y + sw*1.4, box.y + box.h) };
      if (segDist(x, y, mid, low) <= sw*.52 + assist && y > mid.y - sw*.2) return 'body';
      if (segDist(x, y, ls, rs) <= sw*.18 + assist) return 'body';
      for (const [a,b] of [[11,13],[13,15],[12,14],[14,16],[23,25],[25,27],[24,26],[26,28]]) {
        const p = V(pose,a), q = V(pose,b);
        if (p && q && segDist(x, y, p, q) <= sw*.2 + assist) return 'limb';
      }
      return null;
    }
  }
  // Box only (far away): ignore the empty corners beside the head and legs.
  const u = (x - box.x) / box.w, v = (y - box.y) / box.h, a = assist / box.w;
  if (v < 0 || v > 1 || u < -a || u > 1 + a) return null;
  const tall = box.h > box.w * 1.5, headH = tall ? .16 : .38;
  if (v < headH) return Math.abs(u - .5) < .2 + a ? 'head' : null;
  if (tall && v > .55) return Math.abs(u - .5) < .38 + a ? 'limb' : null;
  return Math.abs(u - .5) < .44 + a ? 'body' : null;
}
/** Rough metres to a person. frameH = pixels covering `fovY` radians. */
export function distanceTo(person, frameH, fovY) {
  const perPx = 2 * Math.tan(fovY / 2) / frameH, p = person.pose; let near = Infinity;
  if (p) {
    const ls = V(p,11), rs = V(p,12), lh = V(p,23), rh = V(p,24);
    if (ls && rs && lh && rh) {
      const t = Math.hypot((ls.x+rs.x-lh.x-rh.x)/2, (ls.y+rs.y-lh.y-rh.y)/2);
      if (t > 2) return .5 / (t * perPx);
    }
    // No hips in the picture: the box may be only the top half of someone, and the shoulders know better.
    if (ls && rs) near = .36 / (Math.max(Math.hypot(ls.x-rs.x, ls.y-rs.y), 2) * perPx);
  }
  return Math.min(near, (person.box.h > person.box.w * 1.5 ? 1.65 : .7) / (person.box.h * perPx));
}
