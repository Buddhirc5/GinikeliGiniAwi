// Pure data, used by both the phone and the server. All names are original.
export const GUNS = [
  { id:'podi9', name:'Podi-9', cls:'Pistol', joke:'Small gun. Big attitude.', dmg:24, head:2, rpm:380, mag:15, reload:1.2, spread:.7, recoil:.8, range:14, snd:{f:190,d:.13,n:.7} },
  { id:'loku50', name:'Loku .50', cls:'Revolver', joke:'Six shots. Six apologies.', dmg:55, head:2, rpm:130, mag:6, reload:2.2, spread:.5, recoil:2.4, range:20, snd:{f:95,d:.3,n:1} },
  { id:'bambara', name:'Bambara-X', cls:'SMG', joke:'Bambara = hornet. Same energy.', dmg:15, head:1.6, rpm:900, mag:32, reload:1.7, spread:1.5, recoil:.55, range:10, auto:true, snd:{f:230,d:.09,n:.7} },
  { id:'klb56', name:'KLB-56', cls:'Assault', joke:'Faster than the 138 bus.', dmg:23, head:1.8, rpm:640, mag:30, reload:2, spread:.9, recoil:.9, range:22, auto:true, snd:{f:135,d:.16,n:.9} },
  { id:'thunpara', name:'Thun-Para', cls:'Burst', joke:'Says everything three times.', dmg:26, head:1.8, rpm:800, mag:24, reload:1.9, spread:.6, recoil:.8, range:24, burst:3, gap:260, snd:{f:160,d:.13,n:.85} },
  { id:'mama12', name:'Mama-12', cls:'Shotgun', joke:'Uncle is not happy with you.', dmg:88, head:1.3, rpm:75, mag:6, reload:2.6, spread:4, recoil:3, range:6, pellets:8, snd:{f:70,d:.34,n:1.2} },
  { id:'peek', name:'Peek-a-Boom', cls:'Sniper', joke:'You peek. It booms.', dmg:92, head:2, rpm:42, mag:5, reload:2.8, spread:2.2, ads:.04, recoil:3.6, range:60, snd:{f:60,d:.55,n:1.3} },
  { id:'kadala', name:'Kadala LMG', cls:'LMG', joke:'Hot peanuts, 80 at a time.', dmg:20, head:1.6, rpm:720, mag:80, reload:4, spread:1.8, recoil:.8, range:22, auto:true, snd:{f:105,d:.17,n:1} },
  { id:'ginikeli', name:'Rathinna 5000', cls:'Fireworks', joke:'Avurudu came early.', dmg:70, head:1.2, rpm:60, mag:4, reload:3, spread:1.2, recoil:2.6, range:18, boom:true, snd:{f:320,d:.6,n:.8,whistle:true} },
  { id:'kukula', name:'Kukula Cannon', cls:'Chicken', joke:'Fires eggs. No refunds.', dmg:34, head:2, rpm:170, mag:12, reload:1.6, spread:1, recoil:1.2, range:15, chicken:true, snd:{f:420,d:.16,n:.3,cluck:true} },
];
// Set soon:true on a gun to hide it until its art is ready.
export const PLAYABLE = GUNS.filter(g => !g.soon);
export const GUN = Object.fromEntries(GUNS.map(g => [g.id, g]));

export const ATTACH = {
  optic: [
    { id:'iron', name:'Iron sight', zoom:1.25 },
    { id:'reddot', name:'Red dot', zoom:1.5, spread:.92 },
    { id:'holo', name:'Holo', zoom:1.6, spread:.9 },
    { id:'x4', name:'4x scope', zoom:3, spread:.7, scope:true },
    { id:'x8', name:'8x scope', zoom:5, spread:.55, scope:true },
  ],
  muzzle: [
    { id:'none', name:'Bare' },
    { id:'silencer', name:'Silencer', recoil:.9, range:.85, quiet:true },
    { id:'comp', name:'Compensator', recoil:.7 },
    { id:'choke', name:'Long barrel', spread:.8, range:1.25 },
  ],
  mag: [
    { id:'std', name:'Standard' },
    { id:'ext', name:'Extended', mag:1.5, reload:1.2 },
    { id:'fast', name:'Fast mag', reload:.65 },
  ],
  under: [
    { id:'none', name:'Nothing' },
    { id:'grip', name:'Foregrip', recoil:.75 },
    { id:'laser', name:'Laser', spread:.75, laser:true },
  ],
  skin: [
    { id:'black', name:'Street black' }, { id:'jungle', name:'Jungle' }, { id:'night', name:'Night' }, { id:'tiger', name:'Tiger' }, { id:'gold', name:'Royal gold' },
    { id:'carbon', name:'Carbon' }, { id:'rust', name:'Old bus' }, { id:'lacquer', name:'Lacquer' }, { id:'lava', name:'Hot lava' }, { id:'batik', name:'Batik' },
  ],
  charm: [
    { id:'none', name:'Nothing' }, { id:'elephant', name:'Elephant' }, { id:'tuk', name:'Tuk-tuk' }, { id:'thambili', name:'Thambili' }, { id:'mask', name:'Mask' },
    { id:'chilli', name:'Chilli' }, { id:'fish', name:'Reef fish' }, { id:'lotus', name:'Lotus' }, { id:'drum', name:'Drum' }, { id:'rooster', name:'Rooster' },
  ],
};
const pick = (slot, id) => ATTACH[slot].find(a => a.id === id) || ATTACH[slot][0];

/** Final numbers for a gun with its accessories fitted. */
export function resolveGun(id, kit = {}) {
  const g = GUN[id] || GUNS[0], s = { ...g };
  const parts = ['optic','muzzle','mag','under'].map(k => pick(k, kit[k]));
  for (const p of parts) for (const k of ['spread','recoil','range','reload','mag']) if (p[k]) s[k] *= p[k];
  s.mag = Math.round(s.mag);
  const o = parts[0];
  s.zoom = o.zoom; s.scope = !!o.scope; s.quiet = !!parts[1].quiet; s.laser = !!parts[3].laser;
  s.adsSpread = g.ads ?? s.spread * .3;
  return s;
}
/** Damage after distance fall-off. Never below 45%. */
export function damage(g, part, dist) {
  const far = dist > g.range ? Math.max(.45, 1 - (dist - g.range) / (g.range * 2)) : 1;
  return Math.round(g.dmg * far * (part === 'head' ? g.head : part === 'limb' ? .75 : 1));
}
