// Cannon-es wrapper: pooled bodies, fixed timestep, sleeping, explosions. Plus the cheap ray tests the guns use.
import { World, Body, Plane, Box, Sphere, Cylinder, Vec3, Material, ContactMaterial, SAPBroadphase, Quaternion } from 'cannon-es';

const STEP = 1 / 60, MAX_SUB = 4, MAX_V = 16, MAX_W = 18;

/** Ray against a sphere. Returns the distance or -1. d must be unit length. */
export function raySphere(o, d, x, y, z, r) {
  const a = x - o.x, b = y - o.y, c = z - o.z, t = a * d.x + b * d.y + c * d.z;
  if (t < 0) return -1;
  const m = a * a + b * b + c * c - t * t, r2 = r * r;
  return m > r2 ? -1 : Math.max(0, t - Math.sqrt(r2 - m));
}
/** Ray against an axis aligned box {min:[x,y,z], max:[x,y,z]}. Returns the distance or -1. */
export function rayAABB(o, d, min, max) { return slab(o.x, o.y, o.z, d.x, d.y, d.z, min[0], min[1], min[2], max[0], max[1], max[2]); }
function slab(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz) {
  let lo = 0, hi = 1e9, a, b;
  if (Math.abs(dx) < 1e-9) { if (ox < ax || ox > bx) return -1; } else { a = (ax - ox) / dx; b = (bx - ox) / dx; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b; }
  if (Math.abs(dy) < 1e-9) { if (oy < ay || oy > by) return -1; } else { a = (ay - oy) / dy; b = (by - oy) / dy; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b; }
  if (Math.abs(dz) < 1e-9) { if (oz < az || oz > bz) return -1; } else { a = (az - oz) / dz; b = (bz - oz) / dz; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b; }
  return lo > hi ? -1 : lo;
}
const RO = new Vec3(), RD = new Vec3(), Q = new Quaternion();
/** Ray against a turned box: a body with half sizes hx, hy, hz. */
export function rayBody(o, d, body, hx, hy, hz) {
  body.quaternion.conjugate(Q);
  RO.set(o.x - body.position.x, o.y - body.position.y, o.z - body.position.z); Q.vmult(RO, RO);
  RD.set(d.x, d.y, d.z); Q.vmult(RD, RD);
  return slab(RO.x, RO.y, RO.z, RD.x, RD.y, RD.z, -hx, -hy, -hz, hx, hy, hz);
}
/** Squared distance from point (px,py) to segment a-b, all in 2D. */
export function segDist2(px, py, ax, ay, bx, by) {
  const x = bx - ax, y = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * x + (py - ay) * y) / (x * x + y * y || 1)));
  const u = px - ax - x * t, v = py - ay - y * t; return u * u + v * v;
}

const SHAPES = {
  box: (a, b, c) => new Box(new Vec3(a, b, c)),
  ball: r => new Sphere(r),
  can: (r, h) => new Cylinder(r, r, h, 9),
};

export function createPhysics({ floorY = -1.45, boxes = [] } = {}) {
  const world = new World({ gravity:new Vec3(0, -9.82, 0) });
  world.broadphase = new SAPBroadphase(world); world.allowSleep = true;
  world.solver.iterations = 7; world.solver.tolerance = .01;
  const ground = new Material('ground'), stuff = new Material('stuff'), bouncy = new Material('bouncy');
  world.defaultContactMaterial.friction = .45; world.defaultContactMaterial.restitution = .2;
  world.addContactMaterial(new ContactMaterial(ground, stuff, { friction:.5, restitution:.28 }));
  world.addContactMaterial(new ContactMaterial(ground, bouncy, { friction:.35, restitution:.52 }));
  world.addContactMaterial(new ContactMaterial(stuff, bouncy, { friction:.3, restitution:.5 }));
  const floor = new Body({ mass:0, material:ground, shape:new Plane() });
  floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0); floor.position.y = floorY; world.addBody(floor);
  for (const b of boxes) {                                                  // houses, walls and carts never move
    const s = new Body({ mass:0, material:ground });
    s.addShape(new Box(new Vec3((b.max[0] - b.min[0]) / 2, (b.max[1] - b.min[1]) / 2, (b.max[2] - b.min[2]) / 2)));
    s.position.set((b.max[0] + b.min[0]) / 2, (b.max[1] + b.min[1]) / 2, (b.max[2] + b.min[2]) / 2); world.addBody(s);
  }
  const you = new Body({ mass:0, material:ground }); you.addShape(new Box(new Vec3(.55, 1.5, .55))); world.addBody(you);   // nothing rolls into the camera
  const free = new Map(), live = [];
  let acc = 0, alpha = 0;

  const api = {
    world, live, you,
    /** kind: box(hx,hy,hz) | ball(r) | can(r,h). Bodies are pooled per key. */
    add(key, kind, size, mass, x, y, z, { bounce = false, angular = .25, linear = .05, sleep = false } = {}) {
      let b = free.get(key)?.pop();
      if (!b) { b = new Body({ mass, material:bounce ? bouncy : stuff }); b.addShape(SHAPES[kind](...size)); b.key = key; b.allowSleep = true; b.sleepSpeedLimit = .28; b.sleepTimeLimit = .5; }
      b.angularDamping = angular; b.linearDamping = linear;
      b.position.set(x, y, z); b.previousPosition.copy(b.position); b.quaternion.set(0, 0, 0, 1); b.previousQuaternion.copy(b.quaternion);
      b.velocity.setZero(); b.angularVelocity.setZero(); b.force.setZero(); b.torque.setZero(); b.aabbNeedsUpdate = true; b.thud = 0; b.owner = null;
      world.addBody(b); live.push(b); if (sleep) b.sleep(); else b.wakeUp();
      return b;
    },
    remove(b) {
      const i = live.indexOf(b); if (i < 0) return;
      live.splice(i, 1); world.removeBody(b); b.owner = null; b.onThud = null;
      if (!free.has(b.key)) free.set(b.key, []); free.get(b.key).push(b);
    },
    turn(b, yaw, pitch = 0, roll = 0) { b.quaternion.setFromEuler(pitch, yaw, roll, 'YXZ'); b.previousQuaternion.copy(b.quaternion); b.aabbNeedsUpdate = true; },
    kick(b, vx, vy, vz, spin = 0) {
      b.wakeUp(); b.velocity.x += vx; b.velocity.y += vy; b.velocity.z += vz;
      if (spin) { b.angularVelocity.x += (Math.random() - .5) * 2 * spin; b.angularVelocity.y += (Math.random() - .5) * 2 * spin; b.angularVelocity.z += (Math.random() - .5) * 2 * spin; }
      limit(b);
    },
    /** Pushes every body away from a point. power is the speed given to a 10 kg body at the centre. */
    blast(x, y, z, radius, power) {
      for (const b of live) {
        const dx = b.position.x - x, dy = b.position.y - y, dz = b.position.z - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > radius) continue;
        const k = power * (1 - d / radius) * Math.min(1.5, Math.pow(10 / b.mass, .4)), i = 1 / Math.max(.3, d);
        api.kick(b, dx * i * k, Math.max(dy * i * k, 0) + k * .65, dz * i * k, k * .8);
      }
    },
    step(dt) {
      acc = Math.min(acc + dt, STEP * MAX_SUB);
      while (acc >= STEP) { world.step(STEP); acc -= STEP; for (const b of live) if (b.sleepState !== Body.SLEEPING) { limit(b); thud(b); } }
      alpha = acc / STEP;
    },
    /** Smoothed pose for drawing. */
    pose(b, pos, quat) {
      const p = b.previousPosition, c = b.position, q = b.previousQuaternion, r = b.quaternion, s = b.sleepState === Body.SLEEPING ? 1 : alpha;
      pos.set(p.x + (c.x - p.x) * s, p.y + (c.y - p.y) * s, p.z + (c.z - p.z) * s);
      const f = q.x * r.x + q.y * r.y + q.z * r.z + q.w * r.w < 0 ? -1 : 1;
      quat.set(q.x + (r.x * f - q.x) * s, q.y + (r.y * f - q.y) * s, q.z + (r.z * f - q.z) * s, q.w + (r.w * f - q.w) * s).normalize();
    },
    asleep:b => b.sleepState === Body.SLEEPING,
    clear() { while (live.length) api.remove(live[live.length - 1]); acc = 0; },
    dispose() { api.clear(); free.clear(); while (world.bodies.length) world.removeBody(world.bodies[world.bodies.length - 1]); },
  };
  function limit(b) {
    const v = b.velocity, w = b.angularVelocity, s = v.length(), a = w.length(), p = b.position;
    if (!(s < 1e4) || !(a < 1e4) || !Number.isFinite(p.x + p.y + p.z)) { v.setZero(); w.setZero(); p.set(6, floorY + 1, -6); b.quaternion.set(0, 0, 0, 1); b.previousPosition.copy(p); return; }
    if (s > MAX_V) v.scale(MAX_V / s, v); if (a > MAX_W) w.scale(MAX_W / a, w);
    if (p.y < floorY - .6) { p.y = floorY + .6; v.setZero(); }
  }
  // A sudden stop in the fall means it hit something: cheaper and calmer than contact events.
  function thud(b) { const v = b.velocity.y; if (b.onThud && v - b.thud > 2.4 && b.thud < -1.2) b.onThud(b, v - b.thud); b.thud = v; }
  return api;
}
