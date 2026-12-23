// The opening: "Tap to start", then a trailer cut to the music. Phones allow sound only after a touch, so this one tap
// starts sound and picture together. Put a finished film at public/art/trailer.mp4 and set FILM to play that instead.
const FILM = '';                                                             // '/art/trailer.mp4'
const DROP = 7.78, CUT = 1.275, HIT = 17.98, END = 20.6;                     // seconds in public/snd/theme.mp3 (scripts/make-theme.py)
const QUIET = [['teahills', 'A quiet island'], ['train', 'A hot afternoon'], ['colombo', 'Then the gang came to our street'], ['market', 'Wrong street, machan']];
const LOUD = [['uncle', 'colombo', 'Your camera', '#ff5a1f'], ['aunty', 'market', 'Your room', '#ffb627'], ['driver', 'colombo', 'Your friends', '#1fa58a'], ['grandma', 'train', '10 guns', '#ff5a1f'], ['kottu', 'market', '5 missions', '#ffb627'], ['lawyer', 'teahills', 'One big town', '#1fa58a'], ['chicken', 'fireworks', 'No mercy', '#ff5a1f'], ['', 'story', 'No brakes', '#ffb627']];

export function createTrailer(audio) {
  const el = document.createElement('div'); el.id = 'trailer'; el.hidden = true;
  const bg = n => `<img class="tb" src="/art/bg_${n}.webp" alt="" decoding="async">`;
  el.innerHTML = `<div class="tf">${FILM ? `<video src="${FILM}" playsinline muted preload="auto"></video>` : QUIET.map(([b, t]) => `<div class="ts q">${bg(b)}<p>${t}</p></div>`).join('') + LOUD.map(([c, b, t, k], i) => `<div class="ts l${i % 2 ? ' odd' : ''}${c ? '' : ' full'}" style="--k:${k}">${bg(b)}${c ? `<img class="tc2 ${c}" src="/art/load_${c}.webp" alt="" decoding="async">` : ''}<p>${t}</p></div>`).join('')}
    <div class="ts z"><img src="/art/logo.webp" alt="Machan Strike"></div></div><i class="bar a"></i><i class="bar b"></i>
    <button class="go" type="button"><img class="tb" src="/art/bg_story.webp" alt=""><img class="lg" src="/art/logo.webp" alt="Machan Strike"><b>Tap to start</b></button><button class="skip" type="button" hidden>Skip</button>`;
  const go = el.querySelector('.go'), skip = el.querySelector('.skip'), shots = [...el.querySelectorAll('.ts')], film = el.querySelector('video');
  const starts = FILM ? [] : [...QUIET.map((_, i) => i * DROP / 4), ...LOUD.map((_, i) => DROP + i * CUT), HIT];
  const pics = Promise.allSettled([...el.querySelectorAll('img')].map(i => i.decode()));
  document.body.append(el);
  return {
    ready:Promise.race([pics, new Promise(r => setTimeout(r, 2500))]),
    /** Shows the start picture. Resolves when the trailer is over or skipped. */
    run() {
      el.hidden = false;
      return new Promise(done => {
        let raf = 0, over = false, at = -1;
        const end = () => { if (over) return; over = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', away); film?.pause(); audio.music(.7); done(() => { el.classList.add('out'); setTimeout(() => el.remove(), 420); }); };
        const away = () => document.hidden && end();
        go.addEventListener('click', () => {
          audio.unlock(); audio.theme(); go.classList.add('gone'); setTimeout(() => go.remove(), 300); skip.hidden = false; document.addEventListener('visibilitychange', away); const t0 = performance.now();
          if (film) { film.onended = film.onerror = end; film.play().catch(end); return; }
          let hit = false; const step = () => {
            const t = (performance.now() - t0) / 1000; let i = -1; if (t < 17.4 || t >= HIT) while (i + 1 < starts.length && t >= starts[i + 1]) i++;       // black for a breath before the last hit
            if (i !== at) { shots[at]?.classList.remove('on'); shots[i]?.classList.add('on'); at = i; el.classList.toggle('open', i >= QUIET.length); }
            if (t >= HIT && !hit) { hit = true; audio.play('sting'); }
            if (t >= END) end(); else raf = requestAnimationFrame(step);
          }; step();
        }, { once:true });
        skip.addEventListener('click', end, { once:true });
      });
    },
  };
}
