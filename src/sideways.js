// The game is best held sideways. Asks once before a match, and never forces anyone.
const wide = () => innerWidth > innerHeight; let skipped = false;
/** Android can turn the screen by itself, but only in full screen and inside a tap. */
export function lockSideways() {
  const el = document.documentElement; if (!/Android/i.test(navigator.userAgent)) return;
  const lock = () => screen.orientation?.lock?.('landscape').catch(() => {});
  try { if (document.fullscreenElement) lock(); else el.requestFullscreen?.({ navigationUI:'hide' }).then(lock, () => {}); } catch {}
}
export function sideways() {
  if (wide() || skipped) return Promise.resolve();
  return new Promise(done => {
    const box = document.createElement('div'); box.className = 'sideways'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Turn your phone');
    box.innerHTML = '<div class="turnph" aria-hidden="true"><i></i></div><h2>Turn your phone</h2><p>Sideways you see more, and the gun sits right in your hands.</p><p class="small">Nothing happens? Switch off the rotation lock on your phone.</p><button class="slab"><b>Play upright</b></button>';
    const end = () => { removeEventListener('resize', look); box.remove(); done(); };
    const look = () => { if (wide()) setTimeout(end, 260); };                // the new size settles a moment later
    box.querySelector('button').onclick = () => { skipped = true; end(); };
    addEventListener('resize', look); document.getElementById('ui').append(box);
  });
}
