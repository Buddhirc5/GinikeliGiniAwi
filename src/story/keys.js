// Keyboard, mouse and gamepad for story mode on a computer (and on tablets with a keyboard).
/** Filled in by the main program: what the game itself can do. */
export const act = {};
export const pc = document.documentElement.classList;
const HELP = {
  walk:[['W A S D', 'Move'], ['Shift', 'Run'], ['Mouse', 'Look and shoot'], ['Right click', 'Aim'], ['Space', 'Jump'], ['C', 'Crouch'], ['R', 'Reload'], ['Q', 'Other gun'], ['G', 'Bomb'], ['E', 'Use, get in'], ['M', 'Map']],
  car:[['W S', 'Drive, brake'], ['A D', 'Steer'], ['Space', 'Handbrake'], ['E', 'Get out']],
  plane:[['Mouse', 'Point the nose'], ['W S', 'Power'], ['A D', 'Roll'], ['Click', 'Rockets'], ['E', 'Get out']],
  heli:[['Space', 'Up'], ['C', 'Down'], ['W S', 'Forward, back'], ['Mouse', 'Turn'], ['E', 'Get out']],
  swim:[['W A S D', 'Swim'], ['Mouse', 'Look'], ['E', 'Get in a boat']],
  air:[['W', 'Faster'], ['S', 'Slower'], ['A D', 'Turn'], ['Space', 'Open the parachute']],
};

/** on: the same handlers the thumb buttons use. mode(): walk, car, plane, heli or air. busy(): a window is open. */
export function createKeys(P, on, { mode, busy }) {
  const off = [], listen = (t, n, f, o) => { t.addEventListener(n, f, o); off.push(() => t.removeEventListener(n, f, o)); }, down = new Set(), $ = s => P.querySelector(s);
  const tip = document.createElement('div'); tip.className = 'keytip'; P.append(tip); let told = '', tipT = 0, aim = false, trig = false, unlocked = 0;
  const locked = () => document.pointerLockElement === P, stopped = () => !$('.paused').hidden, dead = () => !$('.dead').hidden, has = (...k) => k.some(x => down.has(x)) ? 1 : 0;
  const lock = () => { if (!pc.contains('pc') || locked() || stopped() || busy() || dead()) return; try { const p = P.requestPointerLock?.({ unadjustedMovement:true }); p?.catch?.(() => { try { P.requestPointerLock()?.catch?.(() => {}); } catch {} }); } catch {} };
  const fire = v => { if (trig !== v) { trig = v; act.fire?.(v); } }, ads = v => { if (aim !== v) { aim = v; act.ads?.(v); } };
  /** Which way the keys push now. */
  function push() {
    const x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'), y = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown'), m = mode();
    if (m === 'plane') { on.move(x, has('ArrowDown') - has('ArrowUp')); on.hold('up', !!has('KeyW', 'Space')); on.hold('dn', !!has('KeyS', 'KeyC', 'ControlLeft')); }
    else { on.move(x, y, !!has('ShiftLeft', 'ShiftRight')); on.hold('up', !!has('Space')); on.hold('dn', !!has('KeyC', 'ControlLeft')); } on.hold('brake', m === 'car' && !!has('Space'));
  }
  const drop = () => { if (!down.size && !trig && !aim) return; down.clear(); fire(false); ads(false); push(); };
  const click = s => $(s)?.click();
  listen(window, 'keydown', e => {
    if (e.target.matches?.('input') || e.metaKey || e.altKey) return; if (e.ctrlKey && e.code !== 'ControlLeft') { if (/Key[WSDRC]/.test(e.code)) e.preventDefault(); }
    if (/^(Space|Arrow|Tab)/.test(e.code)) e.preventDefault(); if (e.repeat) return;
    if (e.code === 'KeyP' || e.code === 'Escape' && !locked() && performance.now() - unlocked > 300) { if (busy()) return; click(stopped() ? '[data-act=resume]' : '[data-hud=pause]'); if (!stopped()) lock(); return; }
    if (stopped()) return; if (e.code === 'KeyM' && !busy()) { document.exitPointerLock?.(); on.map(); return; } if (busy()) return; down.add(e.code); push(); if (!told) help();
    switch (e.code) {
      case 'Space': if (mode() === 'air') on.use(); else if (mode() === 'walk') on.jump(); break; case 'KeyC': case 'ControlLeft': if (mode() === 'walk') on.duck(); break; case 'KeyE': case 'KeyF': on.use(); break;
      case 'KeyR': act.reload?.(); break; case 'KeyQ': case 'Digit1': case 'Digit2': act.swap?.(); break; case 'KeyG': act.bomb?.(); break; case 'Enter': on.skip(); break; case 'KeyH': help(true); break;
    }
  });
  listen(window, 'keyup', e => { if (down.delete(e.code)) push(); }); listen(window, 'blur', drop);
  listen(window, 'pointerdown', e => { if (e.pointerType === 'touch') { pc.add('touched'); return; } if (e.pointerType !== 'mouse' || e.target.closest('button,.pick,.bigmap,.paused,.dead') || stopped() || busy()) return; if (!locked()) { lock(); if (e.button === 0 && !mode().match(/walk|plane/)) return; if (P.requestPointerLock && pc.contains('pc')) return; } if (e.button === 0) fire(true); if (e.button === 2) ads(true); });
  listen(window, 'pointerup', e => { if (e.pointerType !== 'mouse') return; if (e.button === 0) fire(false); if (e.button === 2) ads(false); });
  // several buttons at once arrive as mouse events only
  listen(window, 'mousedown', e => { if (!locked() || stopped() || busy()) return; if (e.button === 0) fire(true); if (e.button === 2) ads(true); }); listen(window, 'mouseup', e => { if (e.button === 0) fire(false); if (e.button === 2) ads(false); });
  listen(window, 'mousemove', e => { if (locked() && !stopped() && Math.abs(e.movementX) < 400) on.look(e.movementX, e.movementY, true); });
  let wheel = 0; listen(window, 'wheel', e => { if (busy() || stopped() || mode() !== 'walk') return; const t = performance.now(); if (t - wheel > 350 && Math.abs(e.deltaY) > 3) { wheel = t; act.swap?.(); } }, { passive:true });
  listen(document, 'pointerlockchange', () => { if (locked()) return; unlocked = performance.now(); drop(); if (!busy() && !stopped() && !dead() && !document.hidden && P.offsetParent !== null) click('[data-hud=pause]'); });
  listen(P, 'click', e => { if (e.target.closest?.('[data-act=resume],.pick button')) lock(); });

  /** Shows the keys for what you are doing, once for each. H shows them again. */
  const seen = new Set(); function help(force) { const m = mode(); if (!pc.contains('pc') || !force && seen.has(m)) return; seen.add(m); told = m; tip.replaceChildren(...HELP[m].map(([k, t]) => { const r = document.createElement('p'), b = document.createElement('b'); b.textContent = k; r.append(b, t); return r; })); tip.classList.add('on'); tipT = 9; }
  /* gamepad: left stick moves, right stick looks, triggers shoot and aim */
  let pad = 0, was = [], padOn = false; const dz = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84;
  listen(window, 'gamepadconnected', () => { pad = 1; }); if ([...(navigator.getGamepads?.() || [])].some(Boolean)) pad = 1;
  function gamepad(dt) {
    const g = [...navigator.getGamepads()].find(x => x?.connected && x.mapping === 'standard'); if (!g) return; const b = i => g.buttons[i]?.pressed, hit = i => b(i) && !was[i], m = mode(), lx = dz(g.axes[0]), ly = -dz(g.axes[1]), rx = dz(g.axes[2]), ry = dz(g.axes[3]);
    if (hit(9)) click(stopped() ? '[data-act=resume]' : '[data-hud=pause]'); const live = !stopped() && !busy(), act1 = lx || ly || rx || ry || g.buttons.some(x => x.pressed);
    if (live && (act1 || padOn)) {
      padOn = !!act1; if (m === 'car') { on.move(lx, (g.buttons[7]?.value || 0) - (g.buttons[6]?.value || 0) || ly); on.hold('brake', b(0)); } else if (m === 'plane') { on.move(lx, -ly); on.hold('up', b(7)); on.hold('dn', b(6)); if (hit(5)) act.fire?.(true); } else if (m === 'heli') { on.move(lx, ly); on.hold('up', b(7)); on.hold('dn', b(6)); } else { on.move(lx, ly, b(10) || b(2) && ly > .5); if (m === 'walk') { fire(!!b(7)); ads(!!b(6)); if (hit(0)) on.jump(); if (hit(1)) on.duck(); if (hit(2)) act.reload?.(); if (hit(5)) act.bomb?.(); if (hit(4)) act.swap?.(); } }
      if (rx || ry) on.look(rx * Math.abs(rx) * 1150 * dt, ry * Math.abs(ry) * 760 * dt, true); if (hit(3)) on.use(); if (hit(8)) on.map();
    } was = g.buttons.map(x => x.pressed);
  }
  let last = '';
  return {
    get mouse() { return locked(); },
    tick(dt) { if (pad) gamepad(dt); const m = mode(); if (m !== last) { last = P.dataset.mode = m; if (down.size) push(); help(); } if (tipT > 0 && (tipT -= dt) <= 0) tip.classList.remove('on'); if (locked() && busy()) document.exitPointerLock(); },
    dispose() { off.forEach(f => f()); tip.remove(); if (locked()) document.exitPointerLock(); },
  };
}
