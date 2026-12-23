// Back camera and phone direction.
import { Quaternion, Vector3 } from 'three';

const wait = ms => new Promise(r => setTimeout(r, ms));
const liveTrack = s => s?.getVideoTracks()[0]?.readyState === 'live';
const WHY = { NotAllowedError:'denied', PermissionDeniedError:'denied', SecurityError:'denied', NotReadableError:'busy', TrackStartError:'busy', AbortError:'busy', InvalidStateError:'busy' };

async function open() {
  const size = { width:{ ideal:1280 }, height:{ ideal:720 }, frameRate:{ ideal:60 } };
  const ask = video => navigator.mediaDevices.getUserMedia({ audio:false, video });
  let s;
  for (const [i, v] of [{ facingMode:{ ideal:'environment' }, ...size }, { facingMode:'environment' }, true].entries()) {
    try { s = await ask(v); break; }
    catch (e) {
      const why = WHY[e?.name] || 'none';
      if (why === 'denied' || i === 2) throw Object.assign(new Error(why), { why });
      if (why === 'busy') await wait(350);               // the last stream can take a moment to let go
    }
  }
  // Some Android phones hand over a zoom or macro lens. The main back camera is number 0.
  try {
    const label = s.getVideoTracks()[0].label, n = /camera2? (\d+), facing back/i.exec(label);
    if (n && n[1] !== '0') {
      const main = (await navigator.mediaDevices.enumerateDevices()).find(d => d.kind === 'videoinput' && /camera2? 0, facing back/i.test(d.label));
      if (main) { s.getTracks().forEach(t => t.stop()); s = await ask({ deviceId:{ exact:main.deviceId }, ...size }).catch(() => ask({ facingMode:'environment', ...size })); }
    }
  } catch (e) { if (!liveTrack(s)) throw Object.assign(new Error('busy'), { why:WHY[e?.name] || 'busy' }); }
  return s;
}

/** -> { ok, reason: null|'insecure'|'denied'|'busy'|'none', stop(), stream } */
export async function startCamera(video) {
  const no = reason => ({ ok:false, reason, stream:null, stop() {} });
  if (!window.isSecureContext) return no('insecure');
  if (!navigator.mediaDevices?.getUserMedia) return no('none');
  // iOS only plays a camera inside the page with these set before the stream arrives.
  video.muted = true; video.autoplay = true; video.playsInline = true; video.disablePictureInPicture = true;
  for (const a of ['muted', 'autoplay', 'playsinline', 'webkit-playsinline']) video.setAttribute(a, '');

  let stream = null, stopped = false, opening = false, timer = 0, lag = 0, slow = false;
  const play = () => { const p = video.play(); return p ? p.catch(() => {}) : Promise.resolve(); };
  async function attach() {
    stream = await open();
    if (stopped) { stream.getTracks().forEach(t => t.stop()); return; }
    const track = stream.getVideoTracks()[0];
    track.addEventListener('ended', later); track.addEventListener('unmute', play);
    video.srcObject = stream;
    try { if (track.getCapabilities?.().focusMode?.includes('continuous')) track.applyConstraints({ advanced:[{ focusMode:'continuous' }] }).catch(() => {}); } catch {}
    if (slow) dim();
    await Promise.race([play(), wait(2500)]);
    for (let i = 0; i < 40 && !(video.videoWidth && video.readyState >= 2) && !stopped; i++) await wait(50);
  }
  // Phone call, lock screen, another app: the picture freezes or the track dies. Get it back when we are on screen again.
  const later = () => { clearTimeout(timer); timer = setTimeout(resume, 400); };
  async function resume() {
    if (stopped || document.hidden || opening) return;
    if (liveTrack(stream)) { if (video.paused || video.readyState < 2) play(); return; }
    opening = true;
    try { stream?.getTracks().forEach(t => t.stop()); await attach(); } catch (e) { if (e.why !== 'denied' && !stopped) { clearTimeout(timer); timer = setTimeout(resume, 2500); } }
    opening = false;
  }
  /** A dark room needs longer light per picture than 60 a second allows. */
  function dim() { slow = true; try { stream?.getVideoTracks()[0]?.applyConstraints({ frameRate:{ ideal:30 } }).catch(() => {}); } catch {} }
  // How old is the picture on the screen? Chrome says when it was taken; elsewhere two pictures plus the screen is a fair guess.
  function age(_, m) {
    if (stopped) return; const a = m?.captureTime ? (m.expectedDisplayTime || performance.now()) - m.captureTime : 0;
    if (a > 5 && a < 250) lag += (a - lag) * (lag ? .05 : 1); video.requestVideoFrameCallback(age);
  }
  const poke = () => { if (!stopped && !document.hidden && (video.paused || !liveTrack(stream))) resume(); };
  function stop() {
    stopped = true; clearTimeout(timer);
    document.removeEventListener('visibilitychange', poke); removeEventListener('pageshow', poke); removeEventListener('pointerdown', poke);
    stream?.getTracks().forEach(t => { t.removeEventListener('ended', later); t.stop(); });
    if (video.srcObject === stream) video.srcObject = null;
  }
  try { await attach(); } catch (e) { stop(); return no(e.why || 'none'); }
  if (!video.videoWidth && !stopped) { stop(); return no('busy'); }
  document.addEventListener('visibilitychange', poke); addEventListener('pageshow', poke); addEventListener('pointerdown', poke, { passive:true });
  video.requestVideoFrameCallback?.(age);
  return { ok:true, reason:null, stop, dim, get stream() { return stream; }, get lag() { return lag || ((stream?.getVideoTracks()[0]?.getSettings?.().frameRate || 30) > 45 ? 45 : 70); } };
}

// ---- direction
const RAD = Math.PI / 180, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const qa = new Quaternion(), va = new Vector3(), vb = new Vector3();
/**
 * DeviceOrientation angles (degrees) + screen rotation -> where the back camera looks, y up.
 * Built from three plain rotations, so it has no trouble with the phone held upright (beta 90).
 */
export function orientationToQuaternion(alpha, beta, gamma, screenAngle, out = new Quaternion()) {
  // W3C: R = Rz(alpha) Rx(beta) Ry(gamma) in an east-north-up world. Swap to y-up by turning -90 degrees about X.
  return out.setFromAxisAngle(X, -Math.PI / 2)
    .multiply(qa.setFromAxisAngle(Z, alpha * RAD)).multiply(qa.setFromAxisAngle(X, beta * RAD)).multiply(qa.setFromAxisAngle(Y, gamma * RAD))
    .multiply(qa.setFromAxisAngle(Z, -screenAngle * RAD)).normalize();
}
/** Heading in radians, 0 = facing -Z, left is positive. Steady even when looking straight up or down. */
export function yawOf(q) {
  const f = va.set(0, 0, -1).applyQuaternion(q);
  if (Math.abs(f.y) > .8) { const up = vb.set(0, 1, 0).applyQuaternion(q), s = f.y > 0 ? -1 : 1, k = (Math.abs(f.y) - .8) * 5; f.x += up.x * s * k; f.z += up.z * s * k; }
  return Math.atan2(-f.x, -f.z);
}
const screenAngle = () => screen.orientation?.angle ?? window.orientation ?? 0;

/**
 * Gyro with drag-to-look. The drag is an offset on top of the gyro, or the whole story when there is no gyro.
 * request() inside a tap -> 'granted' | 'denied' | 'none'. live = the gyro is sending. sensitivity: set it to 1/zoom while aiming.
 */
export function createMotion(surface) {
  const quaternion = new Quaternion(), raw = new Quaternion(), smooth = new Quaternion(), pitchQ = new Quaternion(), yawQ = new Quaternion();
  // The last second of where the phone looked. The camera picture on the screen is a little old, so AR needs the past, not the present.
  const past = Array.from({ length:64 }, () => ({ t:-1e9, q:new Quaternion() })), shown = new Quaternion(); let head = 0;
  function lookBack(t, out) {
    let b = past[head]; if (t >= b.t) return out.copy(b.q);
    for (let i = 1; i < 64; i++) { const a = past[(head - i + 64) % 64]; if (a.t < 0) break; if (a.t <= t) return out.slerpQuaternions(a.q, b.q, (t - a.t) / Math.max(1e-6, b.t - a.t)); b = a; }
    return out.copy(b.q);
  }
  let base = 0, yaw = 0, pitch = 0, last = -1e9, has = false, fresh = false, listening = false, waiters = [];
  const api = { quaternion, sensitivity:1, gyro:true, delay:0,
    /** Where the phone itself looked in the picture shown at time t, without thumb drags. false: no gyro. */
    turnAt(t, out) { if (!has || !api.live) return false; lookBack(t - api.delay, out); return true; }, get pitch() { return pitch; },
    /** Turn by hand: story mode looks with the thumb only. */
    nudge(dy, dp) { yaw += dy; pitch = Math.max(-1.35, Math.min(1.35, pitch + dp)); }, face(y, p = 0) { base = 0; yaw = y; pitch = p; api.update(0); }, get live() { return performance.now() - last < 1500; }, get yaw() { return yawOf(quaternion); },
    recenter() {
      yaw = pitch = 0;
      if (has) { smooth.copy(raw); base = -yawOf(raw); fresh = false; } else fresh = true;
      api.update(0);
    },
    update(dt = 0) {
      if (has) {
        // Hand tremble is held still, a real turn passes straight through (under one frame behind).
        const gap = smooth.angleTo(raw); smooth.slerp(raw, dt <= 0 ? 0 : 1 - Math.exp(-dt * (28 + gap * 5000)));
        const t = performance.now(); if (dt > 0 && t > past[head].t) { head = (head + 1) % 64; past[head].t = t; past[head].q.copy(smooth); }
        if (api.delay > 0 && dt > 0) lookBack(t - api.delay, shown); else shown.copy(smooth);
      }
      yawQ.setFromAxisAngle(Y, base + yaw); pitchQ.setFromAxisAngle(X, pitch);
      quaternion.copy(yawQ); if (has && api.gyro) quaternion.multiply(shown); quaternion.multiply(pitchQ).normalize();
    },
    async request() {
      const E = window.DeviceOrientationEvent; if (!E) return 'none';
      if (typeof E.requestPermission === 'function') {
        let r; try { r = await E.requestPermission(); } catch { r = 'denied'; }
        if (r !== 'granted') { listen(); return api.live ? 'granted' : 'denied'; }       // some Androids say no and send readings all the same
      }
      listen(); if (api.live) return 'granted';
      return new Promise(ok => { const t = setTimeout(() => done('none'), 1200), done = v => { clearTimeout(t); waiters = waiters.filter(w => w !== done); ok(v); }; waiters.push(done); });
    },
    dispose() { removeEventListener('deviceorientation', onTilt); listening = false; for (const [n, f] of touch) surface?.removeEventListener(n, f); },
  };
  function onTilt(e) {
    if (e.alpha == null || e.beta == null || e.gamma == null || !Number.isFinite(e.alpha + e.beta + e.gamma)) return;   // desktops send one empty event
    orientationToQuaternion(e.alpha, e.beta, e.gamma, screenAngle(), raw); last = performance.now();
    if (!has || fresh) { has = true; fresh = false; smooth.copy(raw); base = -yawOf(raw); }        // face -Z, keep what was dragged so far
    waiters.forEach(w => w('granted'));
  }
  function listen() { if (!listening) { listening = true; addEventListener('deviceorientation', onTilt); } }

  let id = null, lx = 0, ly = 0, moved = 0;
  const touch = [
    ['pointerdown', e => { if (id !== null || e.button > 0 || e.target?.closest?.('button,a,input,select,[data-nolook]')) return; id = e.pointerId; lx = e.clientX; ly = e.clientY; moved = 0; try { surface.setPointerCapture?.(id); } catch {} }],
    ['pointermove', e => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (moved < 5) return;                             // a tap is not a drag
      const k = 2.1 / Math.max(innerWidth, innerHeight) * api.sensitivity; yaw -= dx * k; pitch -= dy * k;   // like any phone shooter: swipe right, look right
      const max = has && api.gyro ? .9 : 1.35; pitch = Math.max(-max, Math.min(max, pitch));
    }],
    ...['pointerup', 'pointercancel', 'lostpointercapture'].map(n => [n, e => { if (e.pointerId === id) id = null; }]),
  ];
  for (const [n, f] of touch) surface?.addEventListener(n, f, { passive:true });
  if (surface?.style) surface.style.touchAction = 'none';
  return api;
}
