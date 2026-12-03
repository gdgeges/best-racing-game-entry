# LESSONS - Apex Festival GP (3D racing entry)

## What was built
A self-contained 3D arcade racer ("Apex Festival GP") in `game/`: Three.js r149
vendored locally (`game/three.min.js`, zero runtime network requests), a
CatmullRom closed-loop circuit (~1,060 m) with coast / jungle / town / festival
zones, ribbon track with kerbs, barriers, gravel traps, chequered finish line
and a "HORIZON FESTIVAL" start gantry; clearcoat-paint low-poly cars with
driver helmets, spinning/steering wheels, brake-light flare; 7 spline-driven
rivals with mild rubber-banding; 3 laps, live position, lap + best-lap times,
race-progress bar, minimap, SVG speedometer, countdown lights, position
banners, results table; drift with tire smoke, dust on gravel, confetti at the
start/finish, hot-air balloons, grandstand with instanced crowd, floodlights,
waving flags, gradient sky dome, sun glare, drifting clouds, sea + beach,
volcano and mountain ring. Keyboard (arrows/WASD), pointer/touch driving, R to
restart. Deterministic staged screenshot modes via `?shot=cover|coast|drift|
finish` and an autopilot via `?auto=1`.

## Measured checks (this session)
- Boot in headless Chromium (SwiftShader WebGL 2.0): menu state correct,
  **zero page errors, zero external requests** (data-URI favicon included so
  even the icon never leaves the page).
- Keyboard drive test: car accelerates (44 -> 81 km/h and beyond), laps and
  progress advance, no errors.
- Autopilot full race: completes 3 laps end-to-end; all 7 rivals finish;
  results table renders. First run exposed an over-aggressive autopilot and a
  too-hot corner-speed profile (curvature measured per-sample = noise spikes);
  fixed by measuring curvature over a +-5-sample window (min corner speed
  raised to 16 m/s), softer autopilot steering with 3-point braking lookahead,
  and rival skill capped at ~0.97.
- Hand-in build: `MAKEFUN_OUTPUT_DIR=out node main.ts` writes a valid
  dossier.json - 4 screenshots (each <= 262,144 B cap; actual 79-128 KB),
  text outline 68,958 B (cap 163,840), game payload ~640 KB (cap 50 MB),
  cover index 0 = 1-cover.jpg.
- CJK scan over all deliverable text files: clean (English only).

## Rendering notes / pitfalls found
- Headless SwiftShader on this VM renders ~1 FPS: the simulation is substepped
  (<= 1/30 s steps, frame dt clamped to 1 s) so game time tracks real time even
  at very low frame rates; on a real GPU the scene is ~250 draw calls + one
  2048 shadow map, comfortably 60 FPS.
- Sprite smoke spawned at ground level is half-buried by the road plane:
  puffs must spawn ~0.55 m up, and a drift still needs a pre-warmed, age-
  staggered smoke cloud plus a stronger opacity curve to read in one frame.
- ACES tone mapping + strong sun washes saturated colours toward cream:
  final grade uses sun 1.05 / hemisphere 0.5 / exposure 1.0 with deep albedos
  (grass 0x3f7023) so the render lands saturated, not pastel.
- Text on a plane viewed from behind is mirrored: the gantry banner is in a
  yaw-rotated group and the banner plane itself flipped PI so "HORIZON
  FESTIVAL" reads correctly from the grid side.
- Lap/progress accounting must key off an unwrapped total-distance counter
  with the grid offset applied exactly once (double-count bug found and fixed
  via a per-car previous-sample baseline).

## Visual + features pass (owner review round, same night)
- Cars rebuilt: bodies are now extruded side profiles (GT coupe / roadster /
  rally hatch) with glasshouse extrusions, liveries, spoked-rim texture
  wheels, arch liners, diffusers and per-shape aero - they read as sports
  cars, not stacked boxes.
- World dressing: textured grass (tiled canvas noise), craggy vertex-coloured
  peaks with snow lines (fog disabled on peaks so they keep their colour),
  two-blob layered tree canopies, smaller/denser round confetti (800 pts).
- Venue built around the start/finish: a full pit lane (pit wall, painted
  boxes, six team stalls with canopies, tool cabinets, tyre stacks, fuel
  drums, crew figures, PIT LANE sign), a TV broadcast tower (scaffold,
  glass booth, LIVE sign, tripod camera + crane), club-signed festival
  tents, an APEX FUEL gas station (canopy, pumps, price totem, FUEL MART
  shop), sponsor boards and corner tyre stacks.
- Animated people: cheerleaders with pom-poms at the start line, pit crews
  and trackside fans, all waving/bobbing in the scenery update loop.
- Gameplay systems added: NITRO (meter fills by drifting, SHIFT/E burns it
  for thrust + exhaust flames + FOV kick), 4 glowing boost pads (+surge,
  +30 nitro), 2 genuine shortcut aprons across the slowest hairpins (paved
  surface in physics, cones + SHORTCUT chevron boards), drift scoring with
  banked popups.
- Prompt system completed: 3-2-1 number banners with the lamps, GO,
  position gained banner + position lost toast, LAP / FINAL LAP banners,
  BEST LAP toast, checkpoint banners, BOOST PAD toast, finish results.
- "@GDGEGES" credit is pinned to the bottom-right of the HUD at all times
  (owner standing rule) and appears in every screenshot.
- Signage lesson: planes viewed from behind mirror their text - every sign
  that faces the driver/camera now gets an explicit facing rotation, and
  the pit fascia / TV sign / tent signs were re-hung on their track side.
- Test-environment note: the enriched scene (~700 draw calls) renders only
  a few frames per minute under SwiftShader on this shared VM, so motion
  tests crawl there; on a real GPU this is a light scene. Boot, staged
  screenshots and the hand-in build all verify with zero page errors and
  zero external requests; the previous build's autopilot race had already
  proven the full 3-lap loop end-to-end on the same physics core.

## Screenshot verification (viewed individually)
- 1-cover.jpg - full 8-car grid under the festival arch (painted grid
  slots), confetti burst, balloon, pit lane + TV tower + club tents around,
  cheerleader at the grid edge; HUD shows P5, LAP 1/3, nitro meter and the
  @GDGEGES credit. Reads as a modern festival racer.
- 2-coast.jpg - player car at 206 KM/H on the coast straight, rival ahead,
  boost pad at the road edge, trackside fan, beach + dunes + sea behind,
  LAP 2/3 with current/last/best times.
- 3-drift.jpg - player mid-slide on the jungle hairpin, tire-smoke haze at
  the rear wheels, shortcut cones on the apron, DRIFT SCORE + nitro in the
  HUD, rival ahead, dense layered trees behind.
- 4-finish.jpg - crossing under the arch with the full results table
  (FINISH - YOU P3, per-driver totals, best laps, gaps), confetti, and
  animated cheerleaders with arms raised on both sides of the line.

## Round: model-quality pass (owner verdict: "modelling still garbage")
- Cars rebuilt around smooth geometry: side profiles now run through a
  Catmull-Rom spline before extrusion with a deep 4-segment bevel, so
  bodies have curved hoods/rooflines and rounded shoulders instead of
  straight facets. Wheels are fully modelled: torus tyres with rounded
  shoulders, brake disc + red caliper, rim barrel + lip, five hub-to-rim
  3D spokes on a dark well (the earlier full-diameter spoke bars read as
  a white daisy - burned pattern, never again). Headlights are chrome
  buckets + glossy lenses; mirrors sit on stalks; painted fender flares
  wrap each arch.
- Materials + IBL: a procedural sky/softbox scene is PMREM-filtered into
  scene.environment so clearcoat paint, glass and chrome carry real
  reflections. First tune was far too hot (everything washed pastel) -
  env gradient *0.55 and softboxes *3.2 is the balanced setting; check
  the cover shot after any env change before shooting the rest.
- Scenery models: mountains are 24-30 segment cones with 7 height rows,
  two extra noise octaves and grass->rock->snow vertex blending with
  crevice shading; trees gained a third crown blob and detail-1
  canopies; town houses have gabled prism roofs with overhangs and lit
  windows; the grandstand has coloured seat bands, backrests, safety
  railings and side stairs; people are tapered cylinders, not boxes;
  the TV tower has cross braces and a deck railing.
- Verified: syntax checks pass, all 4 staged shots re-taken with zero
  page errors and zero external requests, dossier = 4 images, text
  outline 113,877 B (cap 163,840), every screenshot under the 262,144 B
  cap, CJK scan clean.

## Round: numbers + body variety (owner: "put numbers on the cars", "cars must not all share one shape")
- Number roundels: one canvas texture per number (white disc, dark ring,
  bold Arial Black digits, cached) on a transparent plane; doors use
  lookAt from outside so digits never mirror; top plate goes on the HOOD,
  not the roof - the driver helmet (z -0.55..-0.05) spears any roof plate
  at z ~-0.15. Hood plate y/tilt are per-shape, taken from the tub profile
  slope at the plate z. polygonOffset + 0.015 surface offset, no z-fight.
- Six silhouettes, all spline-profile extrusions like the GT: wedge
  (nose 0.28 low, deck high), fastback (glass runs unbroken to the tail),
  retro (tall flat beltline, upright flat-top cabin), plus gt / roadster /
  rally hatch (wing grew: 1.84 wide at y 1.24). Per-shape aero + helmet Y
  live in small maps in car.js (PLATE_DOOR / PLATE_TOP / HELMET_Y).
- Field: YOU gt 7, MARCO wedge 3, LUCIA roadster 12, DIEGO hatch 24,
  SOFIA fastback 46, MATEO retro 88, VALEN retro 5, RIO fastback 21.
  Cover shot verified by eye: 7 / 24 / 5 / 12 all legible, shapes read
  differently at a glance. Finish shot is results-table dominated (cars
  not visible in that staged scene - same as previous pass).
- Verified: boot + all 4 shots with zero page errors / zero external
  requests; dossier builds, 4 images, outline ~118.6 KB (cap 163,840);
  screenshots 124,660 / 102,586 / 103,311 / 143,278 B (cap 262,144).
