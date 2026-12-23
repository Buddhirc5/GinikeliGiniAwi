# Sounds
Made by `scripts/make-sounds.py` (cuts, equalises, adds the same street echo, evens the loudness) into `public/snd` and `public/lanka`.

| In the game | Source |
|---|---|
| Music loop | `theme.mp3` and `sting.mp3`: cut from a video the owner supplied, by `scripts/make-theme.py`. The licence of that music is not known |
| Intro, wave, go, streak, respawn, dead, win, lose | Our own, written in the script |
| Guns, silencer, magazines, bolts, explosions | gunsoundeffect.com (names starting with `gse-` in the script) and recordings uploaded by users of myinstants.com. Neither site gives a licence for them |
| Trailer (`trailer.mp3`) | `theme.mp3` and `sting.mp3` with a narrator made with the owner's ElevenLabs account (voice "Atlas - The Epic Voice"), mixed by `scripts/make-trailer.py` |
| Footsteps (`steps.mp3`: 6 street, 6 dry leaves, cut by `scripts/make-steps.py`) | Recordings uploaded by users of myinstants.com: `footsteps-2`, `forest-footsteps`, `98491__tec-studio__walking1-gravel_01`. The site gives no licence for them |
| Lanka clips | Uploaded by users of myinstants.com. The site gives no licence for them |
| Clicks, enemy growls, hits | Made by code in `src/audio.js` |

Before selling the game or putting it in an app store, replace them with licensed ones: keep the same file names in `public/snd` and nothing else has to change.

Trailer film (`public/art/film1.mp4`): AI generated clip made and supplied by the owner, cut to the music by `scripts/make-film.py`; its own sound is not used. New film: new file name (phones keep the old one), then change `FILM` in `src/trailer.js`.
