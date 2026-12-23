// Pictures for the armory, drawn from the real 3D parts. Run `npx vite --port 5199`, then: node scripts/render-parts.cjs <empty folder>
// Then turn the PNG files into public/art/part_*.webp and gun_*.webp (see docs/ARCHITECTURE.md).
const { chromium } = require('playwright'), fs = require('fs'), out = process.argv[2];
const LIST = { optic:['iron', 'reddot', 'holo', 'x4', 'x8'], muzzle:['none', 'silencer', 'comp', 'choke'], mag:['std', 'ext', 'fast'], under:['none', 'grip', 'laser'], gun:['podi9', 'peek'] };
const NEAR = { reddot:[.42, .16], holo:[.45, .16] }, SMALL = { std:1.36, fast:1.36 };
const VIEW = { optic:[1.0, .22], muzzle:[1.05, .2], mag:[1.1, .12], under:[1.0, .06], gun:[Math.PI / 2 * -1, 0] };
(async () => {
  const b = await chromium.launch({ args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage();
  p.on('pageerror', e => console.log(e.message)); await p.goto('http://127.0.0.1:5199/scripts/parts.html'); await p.waitForFunction(() => window.ready, null, { timeout:60000 });
  for (const t in LIST) for (const id of LIST[t]) {
    const [w, h] = t === 'gun' ? [640, 260] : [360, 240], u = await p.evaluate(a => window.shot(...a), [t, id, w, h, ...(NEAR[id] || VIEW[t]), SMALL[id] || 1.06]);
    fs.writeFileSync(`${out}/${t === 'gun' ? 'gun' : 'part_' + t}_${id}.png`, Buffer.from(u.split(',')[1], 'base64'));
  }
  await b.close();
})();
