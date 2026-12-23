// The opening: "Tap to start", then a trailer cut to the music. Phones allow sound only after a touch, so this one tap
// starts sound and picture together.
// When each picture comes: the real hits in public/snd/opening.mp3 (scripts/make-opening.py), in seconds. The last one is the logo.
const BEATS = [0, 1.8, 3.77, 5.83, 7.78, 9.2, 10.16, 11.74, 12.83, 14.26, 15.36, 16.81, 17.98], DARK = 17.55, END = 20.6;
const QUIET = [['teahills', 'A quiet island'], ['train', 'A hot afternoon'], ['colombo', 'Then the gang came to our street'], ['market', 'Wrong street, machan']];
const LOUD = [['uncle', 'colombo', 'Your camera', '#ff5a1f'], ['aunty', 'market', 'Your room', '#ffb627'], ['driver', 'colombo', 'Your friends', '#1fa58a'], ['grandma', 'train', '10 guns', '#ff5a1f'], ['kottu', 'market', '5 missions', '#ffb627'], ['lawyer', 'teahills', 'One big town', '#1fa58a'], ['chicken', 'fireworks', 'No mercy', '#ff5a1f'], ['', 'story', 'No brakes', '#ffb627']];

export function createTrailer(audio) {
  const el = document.createElement('div'); el.id = 'trailer'; el.hidden = true;
  const bg = n => `<img class="tb" src="/art/bg_${n}.webp" alt="" decoding="async">`;
  el.innerHTML = `<div class="tf">${QUIET.map(([b, t]) => `<div class="ts q">${bg(b)}<p>${t}</p></div>`).join('') + LOUD.map(([c, b, t, k], i) => `<div class="ts l${i % 2 ? ' odd' : ''}${c ? '' : ' full'}" style="--k:${k}">${bg(b)}${c ? `<img class="tc2 ${c}" src="/art/load_${c}.webp" alt="" decoding="async">` : ''}<p>${t}</p></div>`).join('')}
    <div class="ts z"><img src="/art/logo.webp" alt="Machan Strike"></div></div><i class="bar a"></i><i class="bar b"></i>
    <button class="go" type="button"><img class="tb" src="/art/bg_story.webp" alt=""><img class="lg" src="/art/logo.webp" alt="Machan Strike"><b>Tap to start</b></button><button class="skip" type="button" hidden>Skip</button>`;
  const go = el.querySelector('.go'), skip = el.querySelector('.skip'), shots = [...el.querySelectorAll('.ts')];
  const pics = Promise.allSettled([...el.querySelectorAll('img')].map(i => i.decode()));
  document.body.append(el);
  return {
    ready:Promise.race([pics, new Promise(r => setTimeout(r, 2500))]),
    /** Shows the start picture. Resolves when the trailer is over or skipped. */
    run() {
      el.hidden = false;
      return new Promise(done => {
        let raf = 0, over = false, at = -1;
        const end = () => { if (over) return; over = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', away); audio.trailer(null); audio.music(.7); done(() => { el.classList.add('out'); setTimeout(() => el.remove(), 420); }); };
        const away = () => document.hidden && end();
        go.addEventListener('click', () => {
          audio.unlock(); audio.trailer(true); go.classList.add('gone'); setTimeout(() => go.remove(), 300); skip.hidden = false; document.addEventListener('visibilitychange', away); const t0 = performance.now();
          const step = () => {
            const t = (performance.now() - t0) / 1000; let i = -1; if (t < DARK || t >= BEATS.at(-1)) while (i + 1 < BEATS.length && t >= BEATS[i + 1]) i++;       // black for a breath before the last hit
            if (i !== at) { shots[at]?.classList.remove('on'); shots[i]?.classList.add('on'); at = i; el.classList.toggle('open', i >= QUIET.length); }
            if (t >= END) end(); else raf = requestAnimationFrame(step);
          }; step();
        }, { once:true });
        skip.addEventListener('click', end, { once:true });
      });
    },
  };
}
