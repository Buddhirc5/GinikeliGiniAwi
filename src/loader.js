// Takes over the loading screen that index.html already shows (window.giniBoot) and gives it real numbers.
const wait = ms => new Promise(r => setTimeout(r, ms));
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
let queue = Promise.resolve();

/** Four painted bands slam over the screen. Resolves when it is fully covered, with a function that opens it again. */
async function cover() {
  const w = document.getElementById('wipe'), bands = [...w.children]; w.style.visibility = 'visible';
  const clean = () => { w.style.visibility = 'hidden'; bands.forEach(b => { b.getAnimations().forEach(a => a.cancel()); b.style.cssText = ''; }); };
  if (calm()) {
    const top = bands.at(-1); top.style.cssText = 'transform:none;clip-path:none';
    await top.animate({ opacity:[0, 1] }, { duration:160, fill:'both' }).finished;
    return async () => { await top.animate({ opacity:[1, 0] }, { duration:220, fill:'both' }).finished; clean(); };
  }
  const move = (from, to, order, easing) => Promise.all(bands.map((b, i) =>
    b.animate({ transform:[`translate3d(${from}%,0,0)`, `translate3d(${to}%,0,0)`] }, { duration:360, delay:order(i) * 55, easing, fill:'both' }).finished));
  await move(-101, 0, i => i, 'cubic-bezier(.6,0,.2,1)');
  return async () => { await move(0, 101, i => 3 - i, 'cubic-bezier(.7,0,.3,1)'); clean(); };
}

/**
 * Runs the tasks one after another (put parallel work inside one task; give heavy ones a `weight`).
 * The promise resolves while the screen is covered, so the caller can show the next screen and the bands open on it.
 * If a task fails the promise rejects: the first loading screen stays and offers "try again", later ones close.
 */
export function runLoader(opts) { const p = queue.then(() => run(opts)); queue = p.catch(() => {}); return p; }
async function run({ tasks = [], minMs = 0, slide } = {}) {
  const boot = window.giniBoot; boot.show(minMs, slide);
  const total = tasks.reduce((s, t) => s + (t.weight || 1), 0) || 1, base = Math.min(.12, boot.shown), results = [];
  let done = 0;
  try {
    for (const t of tasks) {
      const w = t.weight || 1, d = done, at = v => base + (1 - base) * .99 * (d + w * v) / total;
      boot.label(t.label, at(0));
      results.push(await t.run(v => boot.progress(at(Math.max(0, Math.min(1, +v || 0))))));
      boot.progress(at(1)); done += w;
    }
  } catch (e) { boot.first ? boot.broken() : boot.hide(); throw e; }
  await wait(Math.max(0, minMs - (performance.now() - boot.start)));
  boot.finish();
  await wait(calm() ? 60 : 260);                           // let the spark reach the end of the bar
  document.getElementById('loader').classList.add('boom');
  await wait(calm() ? 0 : 130);
  const open = await cover();
  boot.hide(); setTimeout(open, 90);
  return results;
}
