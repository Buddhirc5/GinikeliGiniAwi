// "Get the app": puts the game on the Home Screen. Android can show a real install window. Apple allows no button for
// this, so on iPhone we draw the three taps.
const ua = navigator.userAgent, mm = q => matchMedia(q).matches;
export const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const inside = /FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|BytedanceWebview|Snapchat|Twitter|WhatsApp|; wv\)/.test(ua);      // browsers inside other apps cannot install
const crIos = /CriOS|EdgiOS|FxiOS/.test(ua);
/** Read once at the start: later the game itself goes full screen and would look installed. */
export const installed = navigator.standalone === true || mm('(display-mode: standalone)') || mm('(display-mode: fullscreen)');

const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const A = {
  share:svg('<path d="M12 15V3M8 6.5 12 2.5l4 4M7.5 10H5v11h14V10h-2.5"/>'),
  dots:svg('<path stroke-width="3.4" d="M5 12h.01M12 12h.01M19 12h.01"/>'), dotsV:svg('<path stroke-width="3.4" d="M12 5v.01M12 12v.01M12 19v.01"/>'),
  plus:svg('<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>'),
  home:svg('<rect x="6.5" y="2" width="11" height="20" rx="2.5"/><path d="M12 7v7M9 11.500 12 14.500l3-3"/>'),
  globe:svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
};
function steps() {
  if (inside) return [[A.dots, 'Tap the menu of this app'], [A.globe, `Tap <b>Open in ${ios ? 'Safari' : 'Chrome'}</b>`], [A.home, 'Tap <b>Get app</b> again there']];
  if (ios) return [[A.share, crIos ? 'Tap <b>Share</b> next to the address' : 'Tap <b>Share</b>. No Share button? Tap <b>•••</b> first'], [A.plus, 'Scroll down. Tap <b>Add to Home Screen</b>'], [A.home, 'Tap <b>Add</b>, then open Machan Strike from your Home Screen']];
  return [[A.dotsV, 'Tap the browser menu'], [A.plus, 'Tap <b>Install app</b> or <b>Add to Home screen</b>'], [A.home, 'Open Machan Strike from your Home screen']];
}
export const paint = el => { el.innerHTML = steps().map(([i, t], n) => `<li><i>${n + 1}</i>${i}<span>${t}</span></li>`).join(''); };

/** Android's own install window. False when the phone has none to show. */
export async function ask() {
  const e = window.__install; if (!e) return false;
  window.__install = null; e.prompt(); await e.userChoice.catch(() => {}); return true;
}
export function keepOnPhone() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const go = async () => {
    try {
      await navigator.serviceWorker.register('/sw.js'); const r = await navigator.serviceWorker.ready;
      r.active?.postMessage({ keep:[...new Set(performance.getEntriesByType('resource').map(x => x.name))] });
    } catch {}
  };
  if (document.readyState === 'complete') setTimeout(go, 1500); else addEventListener('load', () => setTimeout(go, 1500), { once:true });
}
