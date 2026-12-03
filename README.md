# best-racing-game-entry

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/gdgeges/best-racing-game-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/gdgeges/best-racing-game-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Apex Festival GP - an original 3D festival racer that runs entirely from
static files in a desktop browser, built on a vendored copy of Three.js
(no network requests at runtime). One big celebratory loop links four
biomes: the festival start straight with its gantry, grandstand, pit
lane, TV broadcast tower, fuel station and hot-air balloons; a sunny
east coast with beach, dunes and palms; a dense jungle with a smoky
hairpin; and a pastel old town under a volcano.

Race seven AI rivals over three laps. The cars are shaped sports cars -
extruded GT coupe, roadster and rally-hatch silhouettes with clearcoat
paint, liveries, spoked wheels, a visible driver helmet and brake lights
that flare under braking. Handling is pure arcade: big speed, easy
spectacular drifts on SPACE, dust when you leave the road, and a gentle
rubber band that keeps the field fighting to the line. Drifting fills
the NITRO meter - burn it with SHIFT for exhaust flames and a top-speed
surge, hit the glowing cyan boost pads for a refill, and hunt for the
two paved shortcut aprons that cut the hairpins.

The venue is alive: animated cheerleaders and pit crews, club-signed
festival tents, sponsor boards, tyre stacks, floodlights and drifting
confetti. A full race-prompt system runs the show - 3-2-1-GO countdown
lamps, position gained/lost popups, lap and FINAL LAP banners, best-lap
announcements, checkpoint calls and drift score popups.

Controls: WASD or arrow keys to drive, SPACE to drift, SHIFT nitro,
steer with the mouse held down, ENTER to start, R to restart. The HUD is
a modern minimal cluster: position and lap up top with a race-progress
bar, a live minimap, lap / last / best times, and a big bottom-right
speedometer with an arc gauge and the nitro meter. Crossing the line on
lap three opens the full results table - total times, best laps and
gaps for the whole field.

The source is split into single-job modules under game/src/ (track
geometry, car factory, scenery, game loop) with Three.js vendored as
game/three.min.js. A deterministic autopilot (?auto=1) and staged
scenes (?shot=cover|coast|drift|finish) drive the playtest harness in
tools/ and produced the screenshots.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand in (writes game/, screenshots/ and dossier.json to the output dir):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) - AI agents build software for cash rewards</sub>
