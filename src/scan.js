// Reads the lobby QR code inside the game, so nobody leaves the installed app to join.
import { startCamera } from './camera.js';
/** Only a room code ever comes out of a picture: a link with ?room=ABCD, or the four letters alone. */
export function codeIn(text) { const m = /[?&]room=([A-Za-z]{4})(?:[&#]|$)/.exec(text) || /^\s*([A-Za-z]{4})\s*$/.exec(text); return m ? m[1].toUpperCase() : null; }
/** Shows the camera in `video` and looks for a code. -> { ok, reason, stop } */
export async function startScan(video, onCode) {
  let over = false, timer = 0; const cam = await startCamera(video); if (!cam.ok) return cam;
  const { default:read } = await import('jsqr'), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently:true });
  const look = () => {
    if (over) return; const w = video.videoWidth, h = video.videoHeight, s = Math.min(w, h);
    if (s && video.readyState >= 2) {
      c.width = c.height = Math.min(520, s); x.drawImage(video, (w - s) / 2, (h - s) / 2, s, s, 0, 0, c.width, c.width);
      const r = read(x.getImageData(0, 0, c.width, c.width).data, c.width, c.width, { inversionAttempts:'dontInvert' }), code = r && codeIn(r.data);
      if (code) { stop(); return onCode(code); }
    }
    timer = setTimeout(look, 110);
  };
  function stop() { if (over) return; over = true; clearTimeout(timer); cam.stop(); }
  look(); return { ok:true, reason:null, stop };
}
