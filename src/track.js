// Where is everybody right now? The detector answers late and only some times a second. This fills the gaps:
// it turns the last answer with the phone (gyro) and moves it on with the person's own speed, so aim and marks run at screen speed.
// Coordinates: CSS px from the screen centre at zoom 1, y down.
import { Quaternion, Vector3 } from 'three';
import { hitPart } from '../shared/hit.js';

const REACH = .16, FAR = 900;                // s a speed is believed; ms a person stays when outside the part looked at
const q0 = new Quaternion(), q1 = new Quaternion(), v = new Vector3();

/** turnAt(t, out) -> true when `out` holds where the phone looked in the picture shown at time t. */
export function createTracks(turnAt = () => false) {
  let list = [], last = 0, every = 66; const spot = { x:0, y:0 };
  /** A point seen at t0, on the screen at t1. */
  function turn(x, y, t0, t1, f) {
    spot.x = x; spot.y = y;
    if (t0 === t1 || !turnAt(t0, q0) || !turnAt(t1, q1)) return spot;
    v.set(x, -y, -f).applyQuaternion(q0).applyQuaternion(q1.invert());
    if (v.z < -f * .2) { spot.x = -v.x / v.z * f; spot.y = v.y / v.z * f; } else { spot.x = 1e6; spot.y = 1e6; }
    return spot;
  }
  const lost = () => Math.max(450, Math.min(1300, every * 2.6));             // a slow phone looks less often, so it must remember longer
  const ahead = (p, t) => { const s = Math.max(0, t - p.t) / 1000; return REACH * (1 - Math.exp(-s / REACH)); };
  function place(p, t) { const k = ahead(p, t), s = turn(p.x, p.y, p.t, t, p.f); p.sx = s.x + p.vx * k; p.sy = s.y + p.vy * k; return p; }
  return {
    clear() { list = []; },
    get list() { return list; },
    /** people: [{id, box, pose, dist, marker}] from a picture shown at t. f: focal length in the same px. cut: size of the part looked at. */
    update(people, t, f, cut = Infinity) {
      if (last && t > last) every += (Math.min(600, t - last) - every) * .3; last = t;
      for (const n of people) {
        const x = n.box.x + n.box.w / 2, y = n.box.y + n.box.h / 2; let p = list.find(o => o.id === n.id);
        if (!p) { p = { id:n.id, x, y, w:n.box.w, h:n.box.h, vx:0, vy:0, t, f, looks:0, pose:null, poseAt:-1e9, px:0, py:0, sx:x, sy:y }; list.push(p); }
        else if (t > p.t) {
          const dt = Math.min(.5, (t - p.t) / 1000), s = turn(p.x, p.y, p.t, t, p.f), rx = x - s.x - p.vx * dt, ry = y - s.y - p.vy * dt;
          // A box that changed shape (an arm came up, legs left the picture) moves its middle without the person moving.
          const odd = Math.abs(n.box.w / p.w - 1) > .22 || Math.abs(n.box.h / p.h - 1) > .22, b = odd ? 0 : p.looks < 2 ? .8 : .45;
          if (odd) { p.vx *= .5; p.vy *= .5; }
          p.vx += b * rx / dt; p.vy += b * ry / dt; const top = n.box.h * 3.5; p.vx = Math.max(-top, Math.min(top, p.vx)); p.vy = Math.max(-top, Math.min(top, p.vy));
          p.x = x; p.y = y; p.w += (n.box.w - p.w) * .7; p.h += (n.box.h - p.h) * .7; p.t = t; p.f = f;
        }
        p.looks++; p.missed = 0; p.marker = n.marker ?? null; p.dist = p.looks > 1 && n.dist ? p.dist + (n.dist - p.dist) * .4 : n.dist;
        if (n.pose) { p.pose = n.pose; p.poseAt = t; p.px = x; p.py = y; }
      }
      list = list.filter(p => { if (p.t === t || people.some(n => n.id === p.id)) return true; place(p, t); const inside = Math.abs(p.sx) < cut / 2 && Math.abs(p.sy) < cut / 2; if (inside) p.missed++; return p.missed < 4 && t - p.t < (inside ? lost() : Math.max(FAR, lost())); });
    },
    /** Who is under this point at time t -> null | {part, id, marker, dist, sure}. sure: seen well enough to trust without another look. */
    under(x, y, t, assist = 0) {
      let best = null, size = 0;
      for (const p of list) {
        if (t - p.t > lost()) continue; place(p, t); if (p.h * p.w <= size) continue;
        const help = Math.min(assist, p.w * .1), pose = p.pose && t - p.poseAt < 500 ? p.pose : null, dx = x - p.sx, dy = y - p.sy;   // move the point, not 33 joints
        const part = pose ? hitPart({ box:{ x:p.px - p.w / 2, y:p.py - p.h / 2, w:p.w, h:p.h }, pose }, dx + p.px, dy + p.py, help) : hitPart({ box:{ x:-p.w / 2, y:-p.h / 2, w:p.w, h:p.h } }, dx, dy, help);
        if (part) { size = p.h * p.w; best = { part, id:p.id, marker:p.marker, dist:p.dist, sure:p.looks > 2 && t - p.t < 260 }; }
      }
      return best;
    },
    /** The person nearest the aim, placed at time t (sx, sy, w, h), or null. */
    nearest(t) {
      let best = null, d = 1e9; for (const p of list) { if (t - p.t > lost() || p.looks < 2) continue; place(p, t); const e = Math.max(0, Math.abs(p.sx) - p.w / 2) + Math.max(0, Math.abs(p.sy) - p.h / 2) + Math.abs(p.sx) * .1; if (e < d) { d = e; best = p; } }
      return best;
    },
  };
}
