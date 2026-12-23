// The match rules. The server owns one Match per room; phones only send claims.
import { GUN, resolveGun, damage } from './guns.js';
export const DEATHS = [
  '{k} sent {v} to buy bread', '{k} gave {v} a free haircut', '{v} went to meet the ancestors, thanks to {k}',
  '{k} cancelled {v}', '{v} forgot to duck. {k} did not forget', '{k} turned {v} into kottu',
  '{v} has left the family WhatsApp group ({k})', '{k} put {v} on airplane mode',
];
export const HEADS = ['{k} opened a window in {v}\'s head', '{k} gave {v} an instant headache', '{v} should have worn a pot. {k} agrees'];
export const STREAK = { 2:'DOUBLE ROTI', 3:'TRIPLE KOTTU', 4:'FULL RICE PACKET', 5:'UNSTOPPABLE THREE-WHEELER', 7:'SOMEBODY CALL THEIR AMMA' };
const RESPAWN = 5000, SHIELD = 3000, MAX = 8, DOWN = 4000;

export class Match {
  /** open: nobody wears a number. Any person in the camera is a target, and players race for kills. */
  constructor({ mode = 'ffa', open = false, limit = 10, minutes = 5, now = Date.now, rand = Math.random } = {}) {
    Object.assign(this, { mode, open, limit, minutes, now, rand });
    this.players = new Map(); this.phase = 'lobby'; this.events = [];
  }
  emit(type, data = {}, to) { this.events.push({ type, to, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }
  add(id, name) {
    if (this.players.size >= MAX) return null;
    const used = new Set([...this.players.values()].map(p => p.marker));
    let marker = 1; while (used.has(marker)) marker++;
    const count = t => [...this.players.values()].filter(p => p.team === t).length;
    const p = { id, name, marker, team: count(0) <= count(1) ? 0 : 1, loadout:[], online:true,
      hp:100, alive:true, kills:0, deaths:0, score:0, streak:0, shield:0, respawnAt:0, lastHurt:0, budget:new Map(), prey:new Map() };
    if (this.phase === 'live') p.shield = Math.max(this.liveAt, this.now()) + SHIELD;     // walked into a running match
    this.players.set(id, p); return p;
  }
  remove(id) { this.players.delete(id); if (this.phase === 'live' && this.canStart()) this.end(); }     // nobody left to fight
  enemies(p) { return [...this.players.values()].filter(o => o !== p && (this.mode === 'ffa' || o.team !== p.team)); }
  canStart() {
    if (this.players.size < 2) return 'Need at least 2 players';
    if (this.mode === 'tdm' && new Set([...this.players.values()].map(p => p.team)).size < 2) return 'Both teams need a player';
    return null;
  }
  start() {
    const err = this.canStart(); if (err) return err;
    this.phase = 'live'; this.endsAt = this.now() + 4000 + this.minutes * 60000; this.liveAt = this.now() + 4000;
    for (const p of this.players.values()) Object.assign(p, { hp:100, alive:true, kills:0, deaths:0, score:0, streak:0, shield:this.liveAt + SHIELD, budget:new Map(), prey:new Map() });
    this.emit('start', { liveIn:4000, minutes:this.minutes });
    return null;
  }
  /** A phone says "I hit someone". Checks everything that can be checked. */
  hit(id, { gun, part, dist, marker, who }) {
    const p = this.players.get(id), t = this.now(), kit = p?.loadout.find(l => l.id === gun);
    if (!p || this.phase !== 'live' || t < this.liveAt || !p.alive || !Object.hasOwn(GUN, gun) || !kit) return 'ignored';
    if (!['head','body','limb'].includes(part)) return 'ignored';
    // Fire-rate limit: a small bucket that refills at the real speed of the gun.
    const gap = 60000 / GUN[gun].rpm, b = p.budget.get(gun) || { n:4, t };
    b.n = Math.min(4, b.n + (t - b.t) / gap); b.t = t; p.budget.set(gun, b);
    if (b.n < .9) return 'ignored';
    b.n -= 1;
    if (this.open) return this.hitAnyone(p, kit, gun, part, dist, who, t);
    let v;
    if (this.players.size === 2) v = this.enemies(p)[0];
    else {
      v = [...this.players.values()].find(o => o.marker === marker);
      if (!v || v === p) { this.emit('noid', {}, id); return 'noid'; }
      if (this.mode === 'tdm' && v.team === p.team) { this.emit('friendly', { name:v.name }, id); return 'friendly'; }
    }
    if (!v || !v.alive || !v.online) return 'ignored';
    if (v.shield > t) { this.emit('shielded', { name:v.name }, id); return 'shielded'; }
    const d = Number.isFinite(dist) ? Math.max(0, Math.min(100, dist)) : 5;
    const dmg = damage(resolveGun(gun, kit), part, d);
    v.hp = Math.max(0, v.hp - dmg); v.lastHurt = t;
    this.emit('hitok', { dmg, part, name:v.name }, id);
    this.emit('hurt', { hp:v.hp, by:p.name, gun, part }, v.id);
    p.score += Math.round(dmg / 5);
    if (v.hp === 0) this.kill(p, v, gun, part, d);
    return 'hit';
  }
  /** No numbers: the phone only knows "a person", so each person it sees has their own 100 health for this shooter. */
  hitAnyone(p, kit, gun, part, dist, who, t) {
    const key = Number.isSafeInteger(who) ? who : 0; let v = p.prey.get(key);
    if (t < (p.nextAt || 0)) return 'ignored';                                   // the camera may give a fallen person a new id
    if (v && t < v.upAt) { this.emit('down', {}, p.id); return 'down'; }
    if (!v || v.hp <= 0) { p.prey.delete(key); v = { hp:100, upAt:0 }; p.prey.set(key, v); if (p.prey.size > 24) p.prey.delete(p.prey.keys().next().value); }
    const d = Number.isFinite(dist) ? Math.max(0, Math.min(100, dist)) : 5, dmg = damage(resolveGun(gun, kit), part, d);
    v.hp = Math.max(0, v.hp - dmg); this.emit('hitok', { dmg, part }, p.id); p.score += Math.round(dmg / 5);
    if (v.hp === 0) { v.upAt = t + DOWN; p.nextAt = t + 800; this.kill(p, null, gun, part, d); }
    return 'hit';
  }
  kill(p, v, gun, part, dist) {
    const t = this.now(), pool = part === 'head' ? HEADS : DEATHS;
    if (v) { v.alive = false; v.deaths++; v.streak = 0; v.respawnAt = t + RESPAWN; }
    p.kills++; p.streak++; p.score += 100 + (part === 'head' ? 50 : 0) + (p.streak > 1 ? 25 * p.streak : 0);
    const text = pool[Math.floor(this.rand() * pool.length)].replace(/\{([kv])\}/g, (_, c) => c === 'k' ? p.name : v ? v.name : 'somebody');
    this.emit('kill', { killer:p.id, victim:v?.id ?? null, k:p.name, v:v?.name ?? 'somebody', gun, head:part === 'head', dist:Math.round(dist), text, streak:STREAK[p.streak] || null, respawn:RESPAWN });
    const total = this.mode === 'tdm' ? [...this.players.values()].filter(o => o.team === p.team).reduce((s,o) => s + o.kills, 0) : p.kills;
    if (total >= this.limit) this.end();
  }
  end() { this.phase = 'over'; this.emit('over', { board:this.board() }); }
  tick() {
    if (this.phase !== 'live') return;
    const t = this.now();
    if (t >= this.endsAt) return this.end();
    for (const p of this.players.values()) {
      if (!p.alive && t >= p.respawnAt) { Object.assign(p, { alive:true, hp:100, shield:t + SHIELD }); this.emit('respawn', { shield:SHIELD }, p.id); }
      else if (p.alive && p.hp < 100 && t - p.lastHurt > 5000) { p.hp = Math.min(100, p.hp + 5); this.emit('heal', { hp:p.hp }, p.id); }
    }
  }
  board() { return [...this.players.values()].map(({ id,name,team,marker,kills,deaths,score,alive,online }) => ({ id,name,team,marker,kills,deaths,score,alive,online })).sort((a,b) => b.score - a.score); }
  state() { return { mode:this.mode, open:this.open, limit:this.limit, minutes:this.minutes, phase:this.phase, left:this.phase === 'live' ? Math.max(0, this.endsAt - this.now()) : 0, players:this.board() }; }
}
