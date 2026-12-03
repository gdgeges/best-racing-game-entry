# best-racing-game-entry

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/gdgeges/best-racing-game-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/gdgeges/best-racing-game-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Cinder Coast Grand Prix - an original top-down circuit racer that runs
entirely from static files in a desktop browser. Pick one of three car
classes (Kestrel S, Marlin GT, Bison V8 - they genuinely drive differently),
pick one of two circuits (the fast, flowing Cinder Coast or the tight
Juniper Pass switchbacks), and race seven AI rivals over three laps.
Corners reward braking early, the handbrake drift rotates the car through
hairpins, off-track excursions cost real speed, car-to-car contact sparks,
and a gentle rubber band keeps the whole field in one fight to the line.

Controls: WASD or arrow keys to drive, Space to drift, P pause, M mute,
R back to menu. The HUD shows lap counter, position, race clock, lap
times, a big speed readout, live standings and a minimap; the finish line
sits under a chequered gantry and crossing it on the last lap ends the race
with a full results table.

The source is split into single-job modules under game/src/ (config,
circuit geometry, vehicle physics, rival AI, race state, pre-rendered
scenery, renderer, HUD, staged scenes). Static scenery is painted once to
an offscreen layer; per frame only cars, skid marks and effects are drawn.
A deterministic autopilot (?auto=1) and staged scenes (?shot=cover|drift|
grid|finish) drive the playtest harness and produce the screenshots.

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
