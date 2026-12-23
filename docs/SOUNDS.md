# Sounds
Made by `scripts/make-sounds.py` (cuts, equalises, adds the same street echo, evens the loudness) into `public/snd` and `public/lanka`.

| In the game | Source |
|---|---|
| Music loop | "Battle Theme A" by cynicmusic, CC0, https://opengameart.org/content/battle-theme-a (via npm `@netforge/asset-library-files`), with a far-away battle mixed under it |
| Intro, wave, go, streak, respawn, dead, win, lose | Our own, written in the script |
| Guns, silencer, magazines, bolts, explosions | gunsoundeffect.com (names starting with `gse-` in the script) and recordings uploaded by users of myinstants.com. Neither site gives a licence for them |
| Footsteps (`steps.mp3`: 6 street, 6 dry leaves, cut by `scripts/make-steps.py`) | Recordings uploaded by users of myinstants.com: `footsteps-2`, `forest-footsteps`, `98491__tec-studio__walking1-gravel_01`. The site gives no licence for them |
| Lanka clips | Uploaded by users of myinstants.com. The site gives no licence for them |
| Clicks, enemy growls, hits | Made by code in `src/audio.js` |

Before selling the game or putting it in an app store, replace them with licensed ones: keep the same file names in `public/snd` and nothing else has to change.
