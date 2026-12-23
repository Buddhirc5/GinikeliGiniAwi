// The number badges players wear in games of three or more. ARUCO_MIP_36h12, the first 32 codes, written out here so that
// drawing one does not need the detector library. test/vision.test.js compares them with js-aruco2.
const CODES = 'd2b63a09d 6001134e5 1206fbe72 ff8ad6cb4 85da9bc49 b461afe9c 6db51fe13 5248c541f 008f34503 8ea462ece eac2be76d 1af615c44 b48a49f27 2e4e1283b 78b1f2fa8 27d34f57e 89222fff1 4c1669406 bf49b3511 dc191cd5d 11d7c3f85 16a130e35 e29f27eff 428d8ae0c 90d548477 2319cbc93 c3b0c3dfc 0424bccc9 2a081d630 762743d96 d0645bf19 f38d7fd60'.split(' ');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);

/** SVG text, 10 x 10 squares with the white edge the camera needs. */
export function markerSVG(id) {
  const code = CODES[id]; if (!code) throw new RangeError(`No marker ${id}. Use 0 to ${CODES.length - 1}`);
  const bits = BigInt('0x' + code).toString(2).padStart(36, '0'); let d = '';
  for (let i = 0; i < 36; i++) if (bits[i] === '1') d += `M${2 + i % 6} ${2 + Math.floor(i / 6)}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" shape-rendering="crispEdges" role="img" aria-label="Player marker ${+id}"><path fill="#fff" d="M0 0h10v10H0z"/><path fill="#000" d="M1 1h8v8H1z"/><path fill="#fff" d="${d}"/></svg>`;
}

const CSS = `@page{size:A4 portrait;margin:8mm}
.gm-sheet{box-sizing:border-box;width:100%;max-width:194mm;margin:0 auto;padding:4mm 0;color:#000;background:#fff;text-align:center;font:500 5mm/1.45 "Barlow Condensed","Arial Narrow",Arial,sans-serif;break-inside:avoid}
.gm-sheet svg{display:block;width:100%;max-width:185mm;height:auto;margin:0 auto;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.gm-sheet h1{margin:0;font-size:15mm;line-height:1.15;font-weight:800;overflow-wrap:anywhere}
.gm-sheet p{margin:2mm auto 0;max-width:165mm}
.gm-bar{display:flex;gap:12px;justify-content:center;padding:14px}
.gm-bar button{min-height:48px;padding:0 26px;border:0;border-radius:10px;font:700 18px system-ui,sans-serif;background:#ff5a1f;color:#160600}
.gm-bar button+button{background:#e4e4e4;color:#111}
@media print{.gm-bar{display:none!important}}`;
const sheet = (id, name) => `<main class="gm-sheet"><h1>${esc(name) || 'Player'}</h1>${markerSVG(id)}
<p><b>Player ${+id}.</b> Print this page at full size. Tape it flat on your chest so the whole square and its white edge can be seen. Black and white is fine. Shiny plastic covers are not.</p></main>`;

/** Opens a page with one big badge and the print dialog. Falls back to a sheet over the game when pop-ups are blocked. */
export function printMarker(id, name) {
  const body = sheet(id, name), bar = '<div class="gm-bar"><button type="button" data-print>Print</button><button type="button" data-close>Close</button></div>';
  let w = null; try { w = window.open('', '_blank'); if (w && !w.document) w = null; } catch { w = null; }
  if (w) {
    w.document.open();
    w.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Marker ${+id}</title><style>body{margin:0;background:#fff}${CSS}</style></head><body>${bar}${body}</body></html>`);
    w.document.close();
    w.document.querySelector('[data-print]').onclick = () => w.print(); w.document.querySelector('[data-close]').onclick = () => w.close();
    setTimeout(() => { try { w.focus(); w.print(); } catch {} }, 350);
    return true;
  }
  document.getElementById('gm-over')?.remove();
  const o = document.createElement('div'); o.id = 'gm-over';
  o.innerHTML = `<style>${CSS}#gm-over{position:fixed;inset:0;z-index:99999;overflow:auto;background:#fff;-webkit-overflow-scrolling:touch}@media print{body>*:not(#gm-over){display:none!important}#gm-over{position:static;overflow:visible}html,body{height:auto!important;overflow:visible!important;background:#fff!important}}</style>${bar}${body}`;
  document.body.append(o);
  o.querySelector('[data-print]').onclick = () => window.print(); o.querySelector('[data-close]').onclick = () => o.remove();
  return true;
}
