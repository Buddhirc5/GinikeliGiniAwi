# Machan Strike: build contract

Mobile-only AR shooter in the browser. Back camera is a full-screen `<video>`; a transparent WebGL canvas sits on top; HUD is DOM on top of that.
Modes: **Solo** (AR drones and roosters, waves), **Practice** (shoot a real friend, no network), **Online** (rooms, 2-8 phones, server scored).
Tone: realistic guns, funny Sri Lankan jokes. Plain vanilla ES modules, Vite, three 0.188, cannon-es. No framework, no TypeScript.

## Must hold everywhere
- iPhone Safari 16.4+ and Chrome Android first. Portrait and landscape. 60 fps target on a mid-range phone: no per-frame allocation in hot paths, pooled particles, no shadow maps, no post-processing, few draw calls.
- **This is an AR app.** Camera AR is the default and the main way to play every mode. The full 3D place (`world:true`) is only a fallback for a blocked camera or an explicit choice, and always comes second in the UI.
- Everything degrades, nothing throws: no camera, no gyro, no vibration, no GPU delegate, no network.
- No console errors. No text or logo from real games or brands. Short plain English in UI, light Sinhala flavour in names and jokes.
- Units are metres, y up, camera at the origin looking down -Z at yaw 0. The phone rotates only (no position tracking). Floor is y = -1.45.
- Use only the files you own. If you need a contract change, say so in your report instead of editing another owner's file. Do not git commit. Do not stop processes you did not start.

## Existing files (read them, do not edit)
- `shared/guns.js` GUNS, PLAYABLE, GUN, ATTACH, resolveGun(id, kit), damage(). `kit` = {optic, muzzle, mag, under, skin}. A loadout entry = {id, ...kit}.
- `shared/hit.js` hitPart(person,x,y,assist), distanceTo(person,frameH,fovY). `shared/match.js` rules and events. `server/index.js` room server + message protocol. `src/maps.js` MAPS.
- `src/gunmeta.json` per art gun, metres from the trigger hand (origin): muzzle [forward, up], eject [forward, up], sight (top of iron sights, y), rail (y where optics sit), back (forward position of the stock end, negative).
- `public/models/*.glb` (EXT_meshopt_compression + WebP, so GLTFLoader needs MeshoptDecoder from three/examples/jsm/libs/meshopt_decoder.module.js):
  - guns klb56, bambara, mama12, kadala, ginikeli, kukula: nodes `body` and (not ginikeli) `mag`. Muzzle points to -Z, origin at the trigger hand, right side is +X. For mama12 the node `mag` is the PUMP.
  - podi9 (scanned pistol, nodes service_pistol_pistol_a, _slide_a, _magazine_loaded, _magazine_empty, _bullet, _hammer_a, _trigger_a and a duplicate `_b` set laid out apart) and peek (scanned bolt rifle with _scope, _wrap, _bolt_a, _bolt_b, _bullet_54mm). Barrel runs along the X axis; check which end is the muzzle. Need hiding of spare parts, re-orienting and their own meta.
  - rooster (faces +Z, feet at y=0, 1.9 m tall, nodes body, wingL, wingR, legL, legR; geometry is in model space so set pivots yourself), drone (relief facing +Z, 1 m wide, centred).
  - loku50, thunpara: same layout as the other art guns. For loku50 the node `mag` is the CYLINDER.
  - crow (robot, faces +Z, 1.6 m wingspan, centred on its chest, nodes body, wingL, wingR), mosquito (robot, faces +Z, 1.5 m wide, nodes body, wingL, wingR; clear wings use alpha blend), polbomba (coconut grenade, 0.24 m tall, centred on the coconut).
  - tuk (1 m long along X, centred, scale about 2.7), gas (cooking gas cylinder, 0.64 m tall), crate (0.83 x 0.34 x 0.4 m), barrel (0.87 m tall).
- `public/tex/`: facades.webp (4 x 2 atlas of Sri Lankan shop fronts), g_asphalt.webp (tile), sky.webp (panorama).
- `public/art/*.webp`: logo, load_{uncle,aunty,driver,chicken,grandma,conductor,kottu,lawyer} (transparent waist-up cut-outs), bg_{colombo,fireworks,market,train,teahills} (pale line art, 9:16), gun_<id> (transparent side cut-outs for the 8 art guns), enemy_{rooster,drone,crow,mosquito}, polbomba. icon-180.png, icon-512.png.
- Fonts installed: `@fontsource/stick-no-bills` (display, Sri Lankan stencil sign face; weights 400-800), `@fontsource/barlow-condensed` (HUD and body).
- Palette taken from the logo: night teal #0b2f33, deep #061c1f, orange #ff5a1f, turmeric #ffb627, paper #fff3dc, lavender haze #dcd9f2, hit red #ff2d3d.

## Modules
### A. `src/stage.js`, `src/gunview.js`, `src/fx.js`
```js
const stage = await createStage({ canvas });      // transparent, alpha, antialias off if DPR>=2
stage.renderer; stage.scene; stage.camera;        // world camera. main.js sets camera.quaternion each frame
stage.fovY                                        // radians, unzoomed vertical fov. Base: 65 degrees along the LONG screen side
stage.zoom; stage.setZoom(z)                      // eased; camera fov follows. main.js scales the video by the same number
stage.resize(); stage.update(dt); stage.render()  // render: world, clearDepth, then gun view scene
stage.setLight(0..1, night?)                      // camera brightness -> gun and world lighting
stage.loadModel(name) -> Promise<Group>           // cached; returns a fresh clone
stage.quality                                     // adaptive DPR: drops under 50 fps, recovers slowly
stage.gun: preload(ids), equip(id, kit) -> Promise, fire(), reload(seconds), setAds(bool), adsAmount 0..1, ready,
           muzzleWorld(outVec3), show(bool), inspect(bool) (armory turntable: whole gun centred in the upper half, auto-rotate, drag by inspectDrag(dx))
stage.fx:  muzzle() (called by gun.fire), tracer(from,to), impact(point,kind) kind: spark|dust|blood|metal, explosion(point,size), fireworks(point), egg(point), feathers(point,n), shake(amount), confetti(point)
```
Gun view: lower right in hip pose, stock running out of the bottom right corner, muzzle converging to the screen centre; aim down sights centres iron sight or optic. Procedural sway, bob, spring recoil, pump/slide/mag animation, visible reload, equip raise. All accessories from ATTACH are visible: red dot (glowing dot), holo, x4 and x8 tubes (hidden with the gun when fully aimed: UI draws the scope), silencer, compensator, long barrel, extended mag, foregrip, laser with a dot. Skins tint/pattern the gun without losing art detail.
### B. `src/physics.js`, `src/world.js`, `src/solo.js`
```js
const solo = await createSolo({ stage, audio, map, world /* true: full 3D place, false: AR over camera */, onEvent });
solo.start(); solo.update(dt); solo.dispose();
solo.shoot({ origin, dir, gun /* resolveGun() */ }) -> null | { point, dist, part:'head'|'body'|'limb'|'prop', name, killed }   // one pellet
solo.throwBomb() -> bool                          // coconut grenade "Pol Bomba", 3 per wave
onEvent({type:'wave',n,title,bombs}) ({type:'kill',text,points,head,streak,score,kills}) ({type:'hurt',hp,by}) ({type:'heal',hp}) ({type:'left',n}) ({type:'over',score,kills,wave,text})
```
`audio` API (built by main): audio.play(name, {volume, rate, pan}) with names boom, cluck, crow, drone, laser, hurt, hit, throw, bounce, crate, firework, wave; audio.say(text).
### C. `src/camera.js`, `src/vision.js`, `src/vision.worker.js`, `src/net.js`, `src/marker.js`, `scripts/fetch-models.mjs`, `test/server.test.js`
```js
startCamera(video) -> Promise<{ok, reason, stop()}>       // environment camera, 1280x720 ideal, playsinline
const motion = createMotion(surfaceEl);                   // gyro with drag-to-look fallback
motion.request() -> Promise<'granted'|'denied'|'none'>    // call inside a tap (iOS)
motion.update(dt); motion.quaternion /* THREE.Quaternion, yaw 0 at recenter */; motion.recenter(); motion.live
const vision = createVision({ video, getFovY });
vision.load(onProgress 0..1) -> Promise<bool>; vision.start(); vision.stop(); vision.setZoom(z); vision.setNeedIds(bool)
vision.shoot({ dx, dy }) -> Promise<null | { part, dist, marker }>   // CSS px from screen centre, already includes spread
vision.target /* null | {part, dist, marker} under the crosshair now */; vision.people; vision.ms; vision.brightness 0..1
const net = createNet({ onMessage, onStatus });           // status: connecting|online|lost
net.join({ name, code?, mode, limit, minutes, loadout }); net.send(msg); net.leave(); net.ping
markerSVG(id) -> string; printMarker(id, name)            // ArUco ARUCO_MIP_36h12 via js-aruco2
```
`src/track.js` keeps people at screen speed between two looks of the detector: gyro turn + the person's own speed, limits follow the phone's real pace. `vision.target` and `vision.near` (the HUD lock mark) read from it, and `test/track.test.js` measures it (turning phone 56 -> 2 px, walking person 13 -> 5 px mean error at 90 ms delay).
Joining: link, 4 letters, `src/scan.js` (QR, only ever returns a room code), or nearby rooms: `near` lists lobbies with the same public address without their code, `knock` asks the host, `letin` answers. One refusal ends that socket's knocks. Mobile data shares addresses between strangers, so the host's yes is always needed.
### D. `index.html`, `src/style.css`, `src/loader.js`, `src/ui.js`
```js
runLoader({ tasks:[{ label, run(report 0..1) -> Promise }], minMs }) -> Promise<results[]>
const ui = createUI(handlers); ui.show('gate'|'home'|'maps'|'online'|'lobby'|'armory'|'ready'|'play'|'results')
handlers: solo({map, world}), practice(), create({mode,limit,minutes}), join(code), start(), team(), leave(), armory(open), equip(slot 0|1, {id,...kit}), inspectDrag(dx),
          grant() /* tap that asks for camera+motion */, fire(down), ads(on), reload(), swap(), bomb(), pause(bool), again(), home(), name(text), sound(on), recenter()
ui.setProfile({ name, loadout }); ui.error(text); ui.toast(text)
ui.lobby(state, meId, code, joinUrl)                       // state from the server: {mode,limit,minutes,players,host}
ui.results({ title, board, me, solo })
ui.hud: mode('solo'|'practice'|'online'), weapon(name, slotNames), ammo(n,max), hp(n), score(text), timer(seconds|null), bombs(n), left(n), reloading(seconds),
        crosshair(spreadPx, 'none'|'body'|'head'|'friend'), hitmarker('hit'|'head'|'kill'), points(text), feed(text, mine), banner(title, sub), hurt(amount, gun), dead({text,seconds}|null), scope(zoom|null), target(text|null), board(rows|null), status(text|null), shield(seconds)
```
### E. `src/main.js`, `src/audio.js`, `vite.config.js`, deploy files, integration: lead.

## Pictures and styles
- `node scripts/render-parts.cjs` draws the accessory and gun pictures in `public/art/part_*.webp` from the same 3D parts the game uses. Run it again after changing a part.
- `src/style.css` holds the base layout; `src/look.css` loads after it and holds the look of every screen, the play buttons and the kill mark.
