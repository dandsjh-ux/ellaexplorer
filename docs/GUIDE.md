# How to build a chapter

One chapter = one file in `src/chapters/`. `src/chapters/house.js` is the finished model: read it fully first, then skim `src/kit.js` (shapes and props), `src/world.js` (place) and `src/story.js` (script). Build only your own chapter file. Never edit the shared files; if something shared is broken or missing, work round it inside your file and say so in your report.

## Who it is for
Children of 5 and 6 who are starting to read. A teacher reads aloud, the class reads along, one child clicks. So:
- The script in `docs/STORIES.md` is final. Use its words exactly, in its order. You may only change a line when the scene makes it untrue, and then keep it as short and as easy. Never add long words. British spelling.
- Every sentence must match what is on screen at that moment (if it says the frog is on the log, it is).
- Things to click must be easy to recognise as that word at a glance: a clear, chunky, slightly cartoon shape, strong own colour, 1 to 3 obvious details. This is the most important art rule.
- Spooky and full of atmosphere, but kind. No blood, no weapons used, nobody hurt. Every scare turns out to be something nice or funny.

## File shape
```js
import * as K from '../kit.js';
import { wall, boards, tiles, ceiling, ground } from '../world.js';
export default {
  id, title, accent,                       // given in STORIES.md
  build(w, s) { const r = {}; ...; return r; },   // makes the whole place once. r = the things the script needs
  scenes: [
    { name: 'The Old House', at: [x, z, yaw], async run(s, r) { ... } },   // KEEP each scene starting on its own line with exactly "    { name: " (the test tool counts them)
  ],
};
```
The teacher can start at any scene. The engine then runs all earlier scenes in **fast mode** (`s.fast`): no waiting, no reading, moves jump to their end. So every lasting change (doors opened, things shown or hidden, creatures moved) must be done with `s.move`, `s.tween`, `s.run2`, or plain code inside `run`, never only inside a real-time timer. `at` is where Ella stands when a scene is started that way; it must match where the scene before leaves her. yaw 0 looks to -z, PI/2 to -x, -PI/2 to +x, PI to +z.

## Place (`w`)
- Metres. Ella's eyes are at 1.25. Rooms about 3 high, door holes at least 1.3 wide, paths at least 1.6 wide.
- `w.look({fog, near, far, shade, ambient, hatch, torch})` then `w.sky(...)`, `w.sun(...)` (one shadow light; also gives shape to indoor scenes), `w.lamp(x,y,z,{color,power,dist,flicker})` (warm pools; `lamp.userData.on = 0/1` switches). `shade` is the colour of everything in shadow: choose a rich colour, never grey or black. Pick a palette of your own for the chapter, clearly different from the house (purple and amber).
- Walking: `w.floor(x0,z0,x1,z1,surface)` / `w.round(x,z,r,surface)` add walkable ground (surface: wood grass stone tile metal, for footsteps); `w.solid(...)` / `w.post(x,z,r)` block; `w.gate(id,...)` blocks until `w.open(id)`. Set `w.height = (x,z)=>y` BEFORE `ground()` for gentle hills (keep walkable parts under 0.5 m of rise per 2 m). All floors must join up.
- `wall()` with `holes` also adds its own solids; only along x or z. For curved or rough places build your own meshes and solids.
- `w.add(obj, x,y,z, ry)`. If obj has `update(dt,t)` it runs every frame. `w.tick(fn)` for other movement.
- `w.motes(...)` for dust, fireflies, spores. Always have some life moving in every scene: swaying, flicker, drips, blinking eyes.
- `K.mesh(shapes...)` = one draw call however many shapes. Join everything that does not move on its own. Use `K.scatter(mesh, list)` for many copies (grass, stones, trees). Keep the chapter under about 220 draw calls and 160k triangles in any view.
- `K.glow(...)` ignores light (eyes, flames, lit windows, crystals). `K.ghost(...)` is see-through. `K.picture`, `K.sign`, `K.writing` put drawings and words on surfaces.
- Pull shapes about with `fn`, `wob`, `taper`, `lathe`, `tube`, `shape` so things look hand drawn, not like plain boxes. Fill places out: the view should have a near, middle and far layer.

## Things to click: `w.spot(id, obj, {...})`
- `word`: the word it teaches ('' for none; default id). `stand: [x,z]`: where Ella stands to look, 1.2 to 3 m away with a clear view: ALWAYS give it, and make sure it is walkable. `h`: height of the marker. `read`: list of pages, or `async s => {...}` for pages mixed with action. `nope`: pages for a wrong click. `sticker: {yaw,pitch,zoom}`: camera for its picture card. `pic: () => obj`: a different object for the picture. `zoom`: override the automatic zoom.
- `w.way(id, {x,z,dir,to:[x,z],word})`: a floor arrow to a place. dir 0 points to -z, PI/2 to -x, -PI/2 to +x, PI to +z. Its word always shows, so choosing the right arrow is reading.
- An object's origin should be its base centre, standing on y=0, facing +z.

## Script (`s`)
- `await s.read('Page one. Two short sentences.', 'Ella!: Page two.')`. `*word*` marks the word being taught. Speakers: `Ella:` happy, `Ella!:` wow, `Ella?:` thinking, `Ella~:` scared; `s.speaker('zog','Zog',obj)` adds one, then `Zog: ...`.
- `await s.explore({goal, need:[ids], also:[ids]})`: free walking until all of need are read.
- `await s.find({goal, answer, among:[wrong ids], ok:[pages], no:{id:[pages]}})`: reading to do. Every wrong one needs a friendly page that names what it is and says the goal again. `await s.go(goal, wayId, okPages)` for one arrow.
- Questions: `s.ask(q, [answers], rightIndex, {pic})`, `s.yesno(q, true, {pic})`, `s.gap('The cup went ___.', ['up','in'], 0)`, `s.order('The house wants to play.')`, `s.spell(['f','r','o','g'], {pic})`, `s.match([ids])` (spots already read, with one-word names), `s.snap('a')` keeps a picture of the view and `s.sequence(['a','b','c'], 'Tell the story. What came first?')` uses them. For `s.snap`, first `await s.look(...)` at the thing so the picture shows clearly what happened.
- `pic` in a question is a spot id already read, or an object.
- Moving: `s.move(obj, {x,y,z,rx,ry,rz,s}, sec, ease)` (ease io out in back bounce lin), `s.wobble`, `s.tween`, `s.run2(creature, [[x,z],...], {speed, face:'ella', snd})`, `s.turnTo(obj,'ella')`, `s.wait`.
- Ella: `s.walk(x,z,{face})`, `s.look(obj or [x,y,z], sec)`, `s.cut(() => {...})` (picture closes, change things, opens again), `s.torch(false)`, `s.shake`, `s.flash`.
- Sound: `s.sfx(name,{at,vol,rate})`, `s.loop(name)` returns `{stop()}`, `s.amb(name)`, `s.music(mood)`. Names are listed at the bottom of this file. Give every action a sound.
- `await s.scare(() => {start the thing}, {at, hold})`: a jump scare. In fast mode act() still runs, so its end state must be right. Do not await inside act; `.catch(() => {})` any promise you do not await. Right after it, `s.look` at the friendly truth.
- A creature behind the reading card cannot be seen: `s.look` at whoever is being talked about before `s.read`, from 2 to 4 m away.
- `K.cat()` is Jet (0.45 m tall): `.sit()`, `.stand()`, `.walk`. Give Jet a `s.speaker('jet','Jet',jetObj)`. Jet is in every scene and leads the way.
- Last lines: `await s.irisClose(1); await s.finish('The end', '...');`

## Test (all from the project folder)
- `node tools/run.mjs play <id>`: a bot plays every scene at once (about 10 s). Must say `all clean`, and 10 to 13 minutes.
- `node tools/run.mjs play <id> --wrong`: the same with wrong clicks. `--whole`: one long run. Both must pass.
- `node tools/run.mjs shots <id>`: also saves pictures to `.shots/<id>/`. `python tools/sheet.py .shots/<id> .shots/<id>-1.jpg 0 20 5` makes a contact sheet; copy one scene's files (they start with the scene number) to a folder of their own for a sheet per scene. LOOK at every scene this way and at single pictures at full size, fix what is ugly, empty, too dark, cut off, blocked, or hard to recognise, and look again. Do at least three rounds. The pictures are the real test.
- `node tools/run.mjs eval <id> your-script.mjs --from n`: your own checks (put scripts in `.shots/`).
- Run at most three of these commands at the same time.

## Sound names
steps are automatic. ui: right wrong word star page torch_click. objects: door_open door_creak door_slam knock lock_click key_get drawer chair_scrape clock_tick clock_chime cup_rattle cup_smash piano_note music_box thud rattle creak bang_far. spooky: whoosh wind_gust sting_big sting_small heartbeat giggle whisper ghost_ooh rumble magic. animals: cat_meow cat_purr cat_hiss hoot howl croak buzz chirp growl bat_flap mouse_squeak. forest: snap_twig rustle splash plop. park: ride_motor (loop) ride_stop bell_ding bell_ring squeak clown_laugh power_up power_down horn boing pop fair_music (loop). school: chalk book_drop bones locker paper. cave: drip rocks_fall stone_slide gem.
Ambience: house forest park school cave menu. Music: calm tense warm chase menu.
