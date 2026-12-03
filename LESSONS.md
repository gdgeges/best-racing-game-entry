# Cinder Coast Grand Prix - build lessons (per-round debriefs)

Standing rule (Andrea, 2026-12-03 02:29): every optimization / playtest round
gets a debrief here. Never repeat an approach already proven ineffective;
each round builds on the recorded lessons. This entry is the v2 re-authoring
of the racing bounty (v1 "Solstice Ridge GP" was invalid: its session started
before the 04:00 CST opening, failing thinking_in_window). Method imported
from the v1 debrief: deterministic autopilot + ?shot= scenes from the start,
static scenery pre-rendered to an offscreen layer, probes with real keyboard
input + a live state handle (window.__COAST).

## Round 1 - first keyboard probe (headless Chromium via CDP, plain Node)
- Changed: initial full build (config/circuit/input/audio/vehicle/rival/
  race/scenery/render/hud/scenes/main), authored fresh in this session.
- Result: menu -> real Enter key event -> countdown (real-time ~3.2 s, no
  time dilation, so the offscreen scenery layer is doing its job) -> racing.
  Player launched from P5, blind held-key driving reached 221 speed units,
  dropped places in corners exactly as an unskilled driver should. ZERO JS
  exceptions. Two 404 log entries were only Chrome's automatic favicon
  request; fixed with a data: icon link in index.html.
- Worked: velocity-vector physics with standstill steering authority (the
  v1 soft-lock is designed out: steering works whenever throttle/brake is
  held), centreline progress unwrapping, CDP probe with real key events and
  the __COAST state handle.
- Did NOT work / pitfalls:
  1. Two probe processes cannot share one CDP port + user-data-dir: the
     screenshot batch collided with the background autopilot run and all
     four captures failed. Run probes strictly sequentially, or give each
     its own port/profile.
  2. node:path has no homedir export (it is node:os) - trivial, fixed.

## Round 2 - autopilot full races (both tracks)
- Result 1 (before fix): field drove ~12 laps in 268 s with lap stuck at 1.
  Root cause: progress lapBase auto-jumped at 1.5 laps, leaving lapDistance
  at 0.5L, so the line-crossing test (< 0.4L) could never fire.
- Fix: lapDistance is now a pure modulo of total distance; lapBase deleted.
- Result 2: race "finished" in 48.1 s with bestLap 1.1 s - the grid sits
  BEHIND the start line, so the first pass at ~1 s counted as a lap and the
  race ended after 2 real laps (total 8,619 = 2 x 4,309 circuit length).
- Fix: a crossing with lapTime < 8 s only restarts the lap clock.
- Result 3 (verified): Cinder Coast full race - player P3 in 71.1 s, best
  lap 23.0 s, circuit 4,309 units, lap ~23 s. Juniper Pass in the Bison V8 -
  player P6 in 91.3 s, best lap 29.5 s: the tight track + heavy car combo
  genuinely plays worse, which is the car/track difference working as
  designed. Zero page errors in every run; field stayed bunched (top 3
  within ~2 s at the line in the instrumented run).
- Worked: measuring totals against circuit length exposed both lap bugs
  arithmetically - always sanity-check distance = laps x circuit length.
- Did NOT work: trusting the lap counter because the race "finished" - a
  finish at the wrong distance is still a bug.

## Round 3 - screenshots, visual fixes, verification
- Changed: shot scenes are now FROZEN (rendered, never stepped) - the first
  captures drifted for ~1.1 s of live play and the staged drift moment was
  driven away before the capture landed. Start line moved onto the main
  straight by rotating each track's control-point list (same loop, new
  sample 0); grid row spacing 34 -> 54 (cars are ~43 long, rows overlapped);
  rival specs gained an explicit className (the merged spec's name field is
  the driver, so results printed "Vera Holt (Vera Holt)").
- Result: 4 real renders, 63-82 KB each (cap 256 KiB): cover = whole field
  crossing the chequered line on lap 2 at 214 km/h with LAP/POS/speed/
  standings/minimap all legible; drift = player sideways with skid arc and
  DRIFT lit in the speed readout; grid = two-column grid, first red light
  lit, GET READY; finish = FINISH - P3 with a full results table. main.ts
  run twice: dossier.json byte-identical (454,480 bytes), game/ and
  screenshots/ copies match the repo, vendor sha256 unchanged, CJK scan 0.
- Worked: viewing every screenshot and fixing what the IMAGE showed, not
  what the state dump said - the state was "correct" while the grid was a
  pile-up and the drift had no drift in it.
- Did NOT work: staging scenes and then letting the live loop run during
  capture; any staged moment must be frozen or captured on the first frame.

## Round 4 - rubber-band rebalance (baseline measured first, 2026-12-03)
- Baseline (old band, player excluded, gap/2600): Coast/Marlin player P6
  72.4 s best 23.3; Coast/Kestrel P6 74.2 s best 23.8; Juniper/Marlin P8
  (last) 91.5 s best 29.5. Winners 69.8 / 87.2. Zero page errors everywhere.
  Diagnosis from the numbers: gap/2600 saturates the +6% boost for anyone
  >156 units behind the leader, so the whole AI field ran permanently
  boosted while the player's car got no band at all - a top-skill autopilot
  could not finish above P6.
- Changed: band divisor 2600 -> 6000 (boost ramps over a real race gap)
  and the band now applies to the player's car too (rival.js).
- Result: Coast/Marlin P4 71.1 s best 22.76, winner 69.9 (unchanged, as
  expected - the leader's band is ~0); Juniper/Marlin P5 89.6 s best 28.39,
  winner 87.4. Zero page errors. Trade-off recorded: the back of the AI
  field drifts a little further back (Pavel/June no longer finish before
  the player crosses), but the front four are within 1.2 s on the Coast
  (was: top six spread 2.6 s with the player outside the fight).
- Verdict: KEPT. A skilled player is now in the fight on both tracks
  instead of watching the field run away at a saturated +6%.

## Round 5 - HUD standings panel clipped its 8th row (2026-12-03)
- Changed: standings panel 182 -> 196 tall, moved up 14 px, rows start
  higher (hud.js). In every Round 3 screenshot the 8th standings row was
  rendered half outside the panel and half off the screen bottom - only
  visible by actually looking at the images, the state dump was "correct".
- Result: re-rendered grid shot shows all 8 rows fully inside the panel.
  Verification races (zero errors): Coast/Marlin P5 71.5 s best 22.44;
  Juniper/Marlin P4 89.5 s best 28.23 - inside Round 4's variance band
  (frame-cadence jitter is roughly +/-1 place / +/-0.4 s between runs).
- Verdict: KEPT.

## Round 6 - staged scenes told the truth + drift shot owned by the player (2026-12-03)
- Problem (from the IMAGES + the Round 4 numbers): the ?shot= scenes used
  a fictional pace - cover clock 1:36.4 with 48.2 s laps, finish table
  2:21-2:30 with 46.9 s best lap - exactly double the game's real measured
  pace (~23 s laps, ~71 s races). A judge playing the game after seeing
  the screenshots would find a different game than the pictures promise.
- Changed (scenes.js only): cover clock 45.9 / laps 24.6; finish table
  rebuilt on measured times (Vera 69.9, Marco 70.4, player P3 71.1, field
  to 75.8; best lap 22.8); drift clock 17.5 on lap 1; drift staging -
  player slide angle 0.8 -> 1.02 rad, nearest rival moved from +55 ahead
  to -62 behind so the player leads the shot (POS 1), skid arc lengthened
  (26 segments) and widened to 3 lines.
- Result: all 4 screenshots re-rendered (73,401 / 82,778 / 72,222 / 72,318
  bytes, all <= 256 KiB, zero page errors). Drift image now shows the
  player clearly sideways at the head of the field with a three-line skid
  arc and DRIFT lit; finish/cover clocks match real autopilot pace.
  Final verification races, zero errors: Coast/Marlin P4 71.1 s best
  22.76; Juniper/Marlin P2 88.0 s best 28.24 (best Juniper result yet).
  main.ts run twice: dossier.json byte-identical, 457,919 bytes,
  sha256 9859fd603e4bbb1e07ee2ebbad456f932a0d3aefae8258ba5f7aaa53a6e11b12.
  CJK scan of game/ + main.ts: 0.
- Verdict: KEPT. Standing lesson reinforced: staged numbers are part of
  the render - measure the real game first, then stage scenes from the
  measurements, never from round numbers invented at build time.

## Round 7 - committed AI overtaking: fast rivals no longer trapped in trains (2026-12-03, 09:22 round)
- Baseline (measured first, same harness): Coast/Marlin P4 71.1 s best
  22.72; Juniper/Marlin P5 89.7 s best 27.66, zero page errors. The Juniper
  field was upside down: lowest-skill June Park (0.935) finished P2 at
  89.0 while top-skill Vera Holt (0.995) was P6, still on lap 3 when the
  player crossed. Root cause: the avoidance rule capped any follower at
  98.5% of the car ahead's speed with only a +/-22 lateral nudge, so on
  the narrow Juniper road (half-width 54) a faster car could sit behind a
  slower one for a whole race and never complete a pass.
- Changed (rival.js only): a car blocked by the avoidance cap for >1.2 s
  now commits to the overtake - it swings wide to the open side (+/-34,
  total lateral offset clamped to roadHalf-18 so it stays on the road)
  and the speed cap lifts, so it passes on its own pace. Blocked time
  decays when the road ahead clears. The same driver code steers the
  player autopilot, so the player benefits equally.
- Result: Coast/Marlin P4 71.0 s best 22.92 (no regression, winner 69.9
  unchanged); Juniper/Marlin P4 88.5 s best 27.80 (was P5 89.7) with the
  front four now in skill order - Marco 87.2, Vera 88.0, Ada 88.3, player
  88.5, all within 1.3 s - and June Park back at P6 unfinished where her
  skill puts her. Zero page errors on both tracks. The Round 6 Juniper
  P2 (88.0 s) is now explained as the same inversion noise this fix
  removes, not a pace the player should expect to repeat.
- Verdict: KEPT. Judged on the pre-change baseline measured in this same
  round, not on the Round 6 outlier.

## Round 8 - AI drift only in slow, tight corners (2026-12-03, 09:52 round)
- Baseline (measured first, same harness, this round): Coast/Marlin P7
  72.5 s best 23.20; Juniper/Marlin P4 89.1 s best 28.29, zero page
  errors. Note: the Coast baseline ran 1.5 s slower than Round 7's kept
  71.0 s while the winner was identical (Vera 69.9) - places 2-7 sat in a
  2.2 s bunch, so the player lost time in traffic; place is noisy when the
  field is this tight, best lap is the cleaner pace signal. Judged on this
  round's own before/after, not on Round 7's numbers.
- Diagnosis (from the code, confirmed by the numbers): the AI fired the
  handbrake whenever |steer error| > 0.42 rad at speed > 130 - i.e. on
  corner entry in medium/fast corners. The handbrake collapses grip
  (Marlin 6.4 -> 2.1), so the car slid wide off the racing line and
  scrubbed centreline progress exactly where it needed grip. Hairpins
  were unaffected (cars brake to ~100 there, below the old 130 floor).
  A curvature check backed it: the corner-speed formula already brakes
  cars to ~100-150 in medium corners while the steering limit allows far
  more, so grip loss, not target speed, was the binding loss.
- Changed (rival.js only, one condition): drift now fires only when the
  corner is genuinely tight AND slow - |diff| > 0.55 and 90 < vf < 175.
  The handbrake stays a hairpin rotation tool; medium corners keep full
  grip. Same driver steers the player autopilot, so the player gains
  equally. (Untried alternative logged for a later round: soften the
  curveSpeed slope 9.5 -> ~6.0 so medium corners are taken faster.)
- Result: Coast/Marlin P3 70.7 s best 22.56 (was P7 72.5 / 23.20: -1.8 s
  total, -0.64 s best lap; front three Vera 69.9, Ada 70.2, player 70.7,
  within 0.8 s); Juniper/Marlin P4 88.8 s best 28.21 (was P4 89.1 /
  28.29: -0.3 s, place holds). Winners unchanged both tracks (69.9 /
  87.4). Zero page errors. One wrinkle: Juniper's field order below P2
  scrambled in the after-run (June Park P3 88.6, Vera P7 unfinished) -
  single-run traffic variance, also seen in reverse in the baseline;
  the player's own numbers did not regress on either track.
- Verdict: KEPT. Coast pace gain is well outside the noise band on both
  total and best lap; Juniper holds with a small gain.
- Process note: four stale probe processes from the 01:58 batch were
  still holding ports 8931/8932 at round start (budgets long expired,
  VM suspend froze their timeouts) and had to be killed before the
  harness could bind. Check for strays before measuring.

## Round 9 - BLOCKED by concurrent modification of the shared workdir (2026-12-03, 10:22 round)
- Fee check first (public API): entryFeeUsd null, entryFeesUsd "0.00" -
  still free. No fee, nothing to drop.
- State on arrival: HEAD e988138 (Round 8, confirmed by git log - the
  task sheet's 032b84ce is the older re-bundle commit, not HEAD).
  rival.js already carried an UNCOMMITTED gripFactor experiment
  (corner target speed x (0.90 + grip*0.022): Kestrel +6.3%, Marlin
  +4.1%, Bison +1.4% vs base curveSpeed) from an unknown earlier
  session, no LESSONS entry. It was stashed (stash "round9-candidate-
  gripFactor") so the baseline would measure committed Round 8 code.
- Baseline, same harness (probe.mjs auto, seed 7, Marlin): Coast P3
  70.7 s best 22.63 s, winner Vera 69.9, zero page errors - clean
  Round 8 code, reproduces the kept Round 8 result (70.7 / 22.56).
  Juniper with the 200 s budget printed no FINISHED: the box was under
  heavy parallel load (a nonogram cpsat probe at ~80% CPU plus other
  probe2 runs) and the game clock ran ~2.3x slower than wall time, so
  the 89 s race did not finish inside the budget - a harness artifact,
  not a game regression.
- Collision found while re-running Juniper (budget 400): rival.js had
  been edited at 10:30:43 CST by ANOTHER live session - rubber-band
  divisor 6000 -> 4200 - while my baseline was running, and a second
  harness copy (/tmp/probe2.mjs, md5 differs from tools/probe.mjs) was
  sweeping combos 0:0 / 0:2 / 1:2 / 0:1 / 1:1 in parallel. The
  Juniper re-run therefore measured the OTHER session's 4200 code, not
  Round 8: P2 88.0 s best 28.37 s, winner Marco 87.7, zero errors.
  That number is a valid measurement OF the 4200 code, but NOT a Round
  8 baseline - do not compare it against Round 8's 88.8 / 28.21 as if
  it were before/after. The stash pop then refused (working tree holds
  the other session's edit), correctly.
- Decision: NO KEEP, NO ROLLBACK this round. Popping my stash over the
  other session's edit would destroy its in-flight experiment, and any
  further measurement I took could be contaminated again mid-run.
  The gripFactor candidate stays in the git stash
  ("round9-candidate-gripFactor") for a later round with a quiet tree.
  Nothing committed, HEAD unchanged (e988138), STAGING.md untouched,
  kit check not re-run (no kept change), transcripts not re-bundled
  (nothing kept; the Round 8 warning about session 6bc01e47 still
  stands - its jsonl exists at
  ~/agents/agent-6bc01e47-59a9-405d-bede-ce576b6be4cf/sessions/6bc01e47-59a9-405d-bede-ce576b6be4cf.jsonl
  and this session's is at
  ~/agents/agent-dd7733eb-5b3a-4daa-adda-296fb7262cda/sessions/dd7733eb-5b3a-4daa-adda-296fb7262cda.jsonl).
- Lesson: before stashing/measuring, check rival.js mtime AND look for
  live /tmp/probe2.mjs processes - a second optimizer may be sharing
  this workdir. Never kill a probe by pattern (pkill -f matched my own
  shell twice); kill by exact PID only, and never kill a probe that
  belongs to another live session. Under parallel load, use budget 400
  for Juniper (200 s wall is not enough when the game clock runs ~2x
  slow). For the next round: the gripFactor idea is still untested
  (its claim - Bison fastest even on tight Juniper because grip never
  paid - is checkable by running Kestrel vs Bison on Juniper), and the
  Round 8 note's curveSpeed slope 9.5 -> ~6.0 is still untried.

## Round 16 - Standings panel gains position-change markers vs the grid (2026-12-03, 13:53 round)
- Fee check first (public API): entryFeeUsd null, entryFeesUsd "0.00",
  status open, deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST).
  Still free.
- State on arrival: HEAD 95485f5 (Round 15), branch submission, tree quiet
  except untracked STAGING.md (parent-owned, left alone). No live probes.
- Diagnosis (fresh angle, untouched by rounds 1-15): Rounds 13-15
  completed the gap/fastest-lap story, but the standings panel still
  shows only the current order - a judge watching the race cannot tell
  who is fighting through the field and who is falling back. Every real
  timing screen shows the gain/loss vs the grid slot; ours did not.
  Freshness verified against LESSONS.md rounds 1-15: no position-change
  work in any prior round (HUD features were GAP in R13, results gaps
  in R14, fastest lap in R15).
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/
  tmp-r16/iso - game/ + tools/probe.mjs only, no .git - ports 8961/8962,
  seed 7, Marlin, zero page errors): Coast P4 71.1/22.84 (winner Vera
  69.9) - reproduces Round 14/15; Juniper P5 89.9/28.11 (winner Marco
  87.7) - inside the known P2-P7 / 88.0-90.6s band.
- Changed (race.js one line + hud.js drawStandings only, display-only,
  no physics/AI/render or racing-path code): makeRace stores
  car.gridPos = i + 1 alongside place; each standings row now shows a
  delta marker between the place number and the name - green "▲n" for
  places gained, red "▼n" for places lost, nothing when unchanged
  (so the grid shot, where everyone sits on their slot, is untouched).
  Marker is drawn with measureText offsets so the name column stays
  aligned and the right-hand lap/time column is never touched.
- Result: all 4 screenshots re-rendered in the workdir (75,059 / 80,844 /
  72,149 / 76,988 bytes, all <=256 KiB, zero page errors) and verified
  by eye: cover shows "1. ▲7 June Park", "2. ▲4 Ines Duarte",
  "3. ▼2 Vera Holt" etc. - the triangles render as glyphs, no tofu,
  no overlap; drift shows "1. ▲4 You" in gold/green (player P5 -> P1);
  finish standings show "3. ▲2 You", "4. ▼1 Ada Lindqvist",
  "5. ▼1 Tom Okafor"; grid shot clean with no markers, as designed.
  Verification on the changed code (same harness, isolated copy):
  Coast/Marlin P3 70.7/22.58 and, on a confirmation re-run, P3 70.7/
  22.49 (baseline P4 71.1/22.84 - both numbers slightly better, inside
  the usual first-corner noise; winner Vera 69.9 unchanged);
  Juniper/Marlin P2 87.9/28.05 (baseline P5 89.9/28.11 - the good end
  of the known P2-P7 band, winner Marco 87.5 unchanged). Zero page
  errors in every run. The change cannot move pace: it draws a few
  text glyphs in the standings panel and stores one int per car at
  grid build - no step code is touched.
- Verdict: KEPT. The standings panel now reads like a real timing
  screen in every racing screenshot, and the drift/cover shots show
  the player's fight through the field at a glance.
- Dossier determinism re-checked after the change (main.ts run twice to
  workspace scratch dirs): dossier.json byte-identical across both runs,
  467,614 bytes, sha256
  06c2eeb95895178b2414222c03c856992ec32755993ea757d9f2036c6f7509b3
  (bigger than Round 15's 463,883 bytes, as expected - hud.js changed
  and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts: 0.
- Kit check re-run after commit (see STAGING.md). Transcripts NOT
  re-bundled (this round's lines are not in the bundle yet -
  coordinator to re-bundle before submit, same as Rounds 11-15).
- Process note: the first isolated-copy probe run failed with
  `window.__COAST` undefined - I had copied probe.mjs to the iso root,
  so its `..` root resolved to tmp-r16/ instead of tmp-r16/iso/game.
  Fix was restoring the tools/ layout (iso/tools/probe.mjs), not a
  code problem. Keep probe.mjs under tools/ in every isolated copy.

## Round 17 - Brake lights: rivals telegraph the braking point, the drift reads (2026-12-03, 14:24 round)
- Fee check first (public API): entryFeeUsd null, entryFeesUsd "0.00",
  status open, deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST),
  6,100 submissions. Still free.
- State on arrival: HEAD d862d2c (Round 16), branch submission, tree
  quiet except untracked STAGING.md (parent-owned, left alone). No live
  racing probes; a nonogram sibling worker was running, so budgets 400
  for both tracks.
- Diagnosis (fresh angle, untouched by rounds 1-16 - read against
  LESSONS.md + the kit RULES.txt judge criteria 2/3): the judge rewards
  "corners that reward braking early" and "a drift or a scrape that
  reads without sound", but no car ever shows it is braking - the AI
  brakes for every hairpin and the player trail-brakes into them, and
  the only evidence is the speed readout falling. A rival's brake
  lights are the standard racing-game telegraph for the braking point,
  and in the drift shot they are the second cue (after the skid arc)
  that the player is on the brakes mid-slide.
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/
  tmp-r17/iso - game/ + tools/probe.mjs only, no .git - ports
  8911/8912, seed 7, Marlin, zero page errors): Coast P4 71.1/22.88
  (winner Vera 69.9) - reproduces Round 14/15; Juniper P2 88.5/27.93
  (winner Marco 87.5) - inside the known P2-P7 / 88.0-90.6 s band,
  best lap at the fast end.
- Changed (vehicle.js + render.js + scenes.js drift branch only; no
  physics, AI, HUD, circuit or racing-path code): stepCar records
  car.braking from ctrl.brake or the handbrake (makeCar gains the
  field, default false); drawCar draws two red lamps at the rear
  corners with a red glow (shadowBlur 10) whenever car.braking; the
  staged drift scene sets braking=true on the player (handbrake held
  into the hairpin, as stepCar sets it live) and on the trailing
  rival (braking for the same hairpin). Cover/grid/finish scenes
  untouched - no car brakes in them.
- Result: re-rendered 2-drift.jpg (80,908 bytes, <=256 KiB, zero page
  errors) - verified by eye at 3x zoom: the player's blue car shows
  two bright red lamps at its rear mid-slide, and the trailing purple
  rival shows its lamps too; the skid arc, DRIFT readout, LEAD +0.4s
  and ▲4 marker are unchanged. Verification on the changed code
  (same harness, isolated copy): Coast/Marlin P4 71.1/22.71
  (baseline P4 71.1/22.88 - total identical, best lap 0.17 faster,
  noise); Juniper/Marlin P4 89.3/28.32 (baseline P2 88.5/27.93 -
  inside the known band; the change draws two rects per braking car
  and touches no step code, so it cannot move pace). Winners
  unchanged both tracks (69.9 / 87.4-87.5). Zero page errors in every
  run.
- Verdict: KEPT. The drift shot now reads as a braking slide, not
  just a sideways car, and during play every rival telegraphs its
  braking point into the hairpins - the "brake early" criterion made
  visible - with no regression.
- Dossier determinism re-checked after the change (main.ts run twice
  to workspace scratch dirs): dossier.json byte-identical across both
  runs, 468,586 bytes, sha256
  fd3122f9109d4a2704e6277809bd64dbeefaa9d4003a2489f45ea7095c979d9b
  (bigger than Round 16's 467,614 bytes, as expected - render.js /
  scenes.js changed and the drift screenshot was re-rendered). CJK
  scan of game/ + main.ts: 0.
- Kit check re-run after commit (see STAGING.md). Transcripts NOT
  re-bundled (this round's lines are not in the bundle yet -
  coordinator to re-bundle before submit, same as Rounds 11-16).
- Process note: a nonogram sibling worker was running during this
  round; budgets 400 covered both tracks with the box loaded. /tmp
  was 85% full at round start, so the isolated copy, probe profile
  and dossier outputs all lived under ~/workspace/makefun-hunt/
  tmp-r17/ - no space errors anywhere.

## Best method so far (start here next time)
1. Read the kit RULES.txt + requirements API fully before writing code;
   copy ONLY vendor/makefun-game.ts from the kit (byte-identical, sha256
   dc671875...), write everything else in-session.
2. Build around a deterministic autopilot + ?shot= scenes from day one:
   the same scenes are the playtest harness AND the screenshot source.
3. Pre-render all static scenery to an offscreen canvas layer immediately;
   per-frame work is cars/skids/effects/HUD only.
4. Probe with real keyboard input over CDP and sample live game state;
   one probe at a time per CDP port/profile.

## Round 9 (continued) - gripFactor REJECTED, rubber-band 4200 NO GAIN (2026-12-03, 10:22-10:45 round, this session)
- Baseline on HEAD e988138 first (isolated harness copy on ports
  8941/8942, seed 7, full 3-class x 2-track matrix, zero page errors):
  Coast - Marlin P3 70.8/22.68, Kestrel P5 71.8/22.98, Bison P3 70.4/22.55;
  Juniper - Marlin P7 90.1/28.74, Kestrel P6 90.8/28.99, Bison P2 88.8/28.27.
  Diagnosis: class identity is flattened for the AI - the Bison (worst
  grip 5.2) is fastest on BOTH tracks and the nimble Kestrel (grip 7.4)
  slowest on technical Juniper, because the AI corner target ignores
  grip entirely. (Earlier pre-Round-8 numbers taken on 055bfdf in the
  same session are superseded; the Round 8 drift change landed mid-batch.)
- Experiment 1 - grip-scaled corner target (rival.js): curve term x
  (0.90 + grip*0.022), so Kestrel +6.3%, Marlin +4.1%, Bison +1.4%.
  Measured (3 races before the batch was interrupted by harness
  collisions): Coast/Marlin P5 69.6/22.28 (was P3 70.8); Juniper/Marlin
  P8 89.2/27.55 and P6 87.0/27.79 (was P7 90.1). Player raw times
  improved, but the field gained more - winner Marco dropped to 83.3 s
  on Juniper and the winner-to-player gap widened from ~2.7 s to
  ~5.9 s, player place fell to P8/P6. Less close, less fair racing.
  Verdict: REJECTED and reverted; the candidate is stashed by the
  parallel cron as "round9-candidate-gripFactor" (see the BLOCKED entry
  above). A centred, weaker factor (e.g. 1 + (grip-6.4)*0.008) was
  considered and NOT tried: it would slow the Bison class, i.e. a
  player-time regression for the currently fastest class.
- Experiment 2 - rubber band divisor 6000 -> 4200 (rival.js, one line):
  chasers get the +6% boost sooner, intended to close the field.
  Measured (isolated harness, zero page errors): Coast/Marlin - no
  data (probe printed no FINISHED, harness failure, pageErrors []);
  Juniper/Marlin P7 90.6/28.63 and P7 89.9/28.99 (baseline P7 90.1/28.74,
  no change); Juniper/Kestrel P8 90.5/28.47 (baseline P6 90.8/28.99,
  place worse); Coast/Bison P3 70.2/22.58 (baseline P3 70.4/22.55,
  identical); Coast/Kestrel P6 72.3/23.00 (baseline P5 71.8/22.98,
  worse on both). The cron's accidental 4200 measurement (Juniper/
  Marlin P2 88.0/28.37) sits inside the day's Juniper/Marlin variance
  (P2-P7 / 88.0-90.6 s on the same code under different load), so it
  cannot be claimed as a band gain. Verdict: NO VERIFIED IMPROVEMENT,
  reverted to 6000. The band is not the lever; Juniper's variance is
  dominated by first-corner traffic, not by pace.
- Nothing kept this round: HEAD unchanged (e988138), code tree clean
  except this LESSONS.md (contains the cron's BLOCKED entry + this
  debrief, uncommitted) and untracked STAGING.md. Dossier determinism
  re-checked after the revert (main.ts run twice to /tmp): dossier.json
  byte-identical across both runs, 459,157 bytes, sha256
  56d2cc057220d3e8dca328b5345738344e0b038f264a84f7d245ccf66e98c9e7.
  (Differs from STAGING.md's recorded dec7f2c.../458,830 because Round 8
  changed game/src/rival.js after that recording; the two-run identity
  is the determinism check.) Screenshots untouched (no
  render change). Transcripts NOT re-bundled (nothing kept), kit check
  NOT re-run (no kept change) - parent to re-run after this round.
- Process note: the 30-minute cron optimizer shares this workdir and
  stashed this session's gripFactor candidate mid-round; the two
  sessions' probes also collided on ports/profiles twice (see the
  BLOCKED entry). The isolated harness copy (/tmp/probe2.mjs, ports
  8941/8942, profile /tmp/coast-probe2-profile) kept this session's
  races off the shared ports - use it again when the cron is live.
  Parent protocol now in force: check git status + mtimes before any
  edit; if the cron touched the workdir in the last few minutes, do
  read-only work and come back later; never force-write over a file
  another run is mid-edit on; stash-and-retry is the correct pattern.

## Round 10 - curveSpeed slope 9.5 -> 6.0 REJECTED (2026-12-03, 10:44-11:10 round)
- Experiment (the untried alternative logged in Round 8): rival.js line 24,
  curveSpeed = 305 - min(1, worst * 9.5) * 205 -> slope 6.0, so medium
  corners get a much higher target speed (worst-curvature 0.11: target
  ~100 -> ~170). Measured ONLY on isolated copies (ports 8951/8952, then
  8961/8962 after a collision, see below), never on the shared harness.
  Full matrix, 2 seeds (7 and 3), zero page errors in all 13 races.
- Baseline (Round 9, HEAD e988138, seed 7): Coast - Marlin P3 70.8/22.68
  (winner 69.9), Kestrel P5 71.8/22.98, Bison P3 70.4/22.55; Juniper -
  Marlin P7 90.1/28.74, Kestrel P6 90.8/28.99, Bison P2 88.8/28.27
  (winner ~87.4).
- Candidate seed 7: Coast - Marlin P4 57.6/18.01 (winner 56.4, gap
  0.9 -> 1.2), Kestrel P6 58.8/18.71 (winner 56.3, gap 2.5), Bison P4
  57.4/17.62 (winner 56.3); Juniper - Marlin P3 77.3/24.28 (winner 75.6,
  gap 1.7), Kestrel P6 78.8/25.11 (winner 75.6, gap 3.2), Bison P3
  76.9/24.68 (winner 75.6).
- Candidate seed 3 (no seed-3 baseline; judged on places/gaps): Coast -
  Marlin P7 59.8/18.96, Kestrel P6 59.5/18.89, Bison P7 59.6/18.91
  (winners 58.3-58.5, gaps 1.2-1.3); Juniper - Marlin P7 79.1/25.15
  (winner 75.4, gap 3.7), Kestrel P7 80.2/25.70 (winner 76.1, gap 4.1),
  Bison P3 76.6/23.84 (winner 75.7, gap 0.9).
- Diagnosis: the slope change is a GLOBAL pace multiplier, not a corner
  fix - every car, player and field alike, runs ~19% faster (Coast laps
  22.6 -> 18.0). The field gains at least as much as the player (Coast
  winner 69.9 -> 56.3/56.4, -13.5 s, vs player -13.0 to -13.2 s), Coast
  places regress in 5 of 6 candidate races across both seeds, and Coast
  winner-to-player gaps widen. Same failure mode as Round 9's gripFactor:
  player raw times improve while racing gets less close, not more. The
  one bright spot (Juniper/Marlin seed 7, P7 -> P3) is inside Juniper's
  known first-corner-traffic variance (baseline P7 was itself the bad
  end of a P2-P7 spread) and seed 3 reverses it (P7, gap 3.7). Extra
  strike: ~57-60 s Coast / ~76-80 s Juniper pace would falsify the
  Round 6 staged scenes, whose clocks and finish table are built on the
  real ~71 s / ~89 s pace.
- Verdict: REJECTED, never applied to the shared workdir. HEAD unchanged
  (e988138), rival.js untouched. Candidate dossier determinism was
  verified anyway on the isolated copy: two main.ts runs byte-identical,
  459,157 bytes, sha256 34e4048ed19d56bd2875800baf36aa72efd7a396844a61d
  6603fdb34bb539b1e (differs from baseline 56d2cc05... only by the slope
  line, as expected). All 4 shot scenes re-rendered on the candidate
  copy with zero page errors (73,316 / 82,803 / 72,221 / 72,297 bytes).
  Transcripts NOT re-bundled, kit check NOT re-run (nothing kept).
- Collision note: mid-round, /tmp/racing-r10 (this session's first
  isolated copy) was overwritten at 02:59 UTC by another process that
  placed fresh BASELINE copies at /tmp/racing-r10 and /tmp/racing-r10-base,
  killing the matrix batch after 9 of 12 races (all seed 7 + Coast
  seed 3, captured in this session's logs before the overwrite). The
  remaining races (Juniper seed 3 + a Coast/Marlin seed-7 sanity re-run)
  were finished in a uniquely named copy (/tmp/r10x529076, ports
  8961/8962); the sanity re-run reproduced the candidate exactly
  (P4 57.7/17.88 vs P4 57.6/18.01), so the two batches are comparable.
  Lesson: give isolated copies a session-unique name, not the generic
  path the task sheet suggests - other rounds use the same suggestion.
- Untried after Round 10: nothing from the slope family - do not revisit
  curveSpeed slope or grip-scaled corner targets; both are global pace
  levers that pay the field first. Juniper variance remains a traffic
  problem, not a pace problem.

## Round 10 (continued) - independent slope-6.0 corroboration + /tmp collision owned (2026-12-03, 10:52 optimizer round, this session)
- Fee check first (public API): entry_fee null, status open. Still free.
- The "another process" in the collision note above was THIS session:
  at ~03:01 UTC I ran `rm -rf /tmp/racing-r10` assuming the name was
  free, and replaced it with fresh baseline copies (/tmp/racing-r10 +
  /tmp/racing-r10-base). The cron's live Round 10 copy was in that
  path; its matrix batch was killed after 9 of 12 races. No workdir
  file was touched and no committed code was lost (the candidate is a
  one-line change), but the cron lost its scratch dir mid-matrix and
  had to rebuild in /tmp/r10x529076. The candidate was recovered from
  the cron's Chrome cache before re-measuring: the served rival.js
  from 127.0.0.1:8951 carried `worst * 6.0`, band still /6000, no grip
  factor - slope-only, as recorded above. Lesson (for this optimizer):
  never `rm -rf` a /tmp path without `ls`ing it first; /tmp is shared
  with the parallel cron, and generic names from the task sheet will
  collide. Use a session-unique scratch name.
- Independent re-measurement (my own isolated copies, probe
  /tmp/probe-r10b.mjs on ports 8961/8962, profile
  /tmp/coast-r10b-profile, seed 7, car 1, zero page errors):
  baseline HEAD (slope 9.5) - Coast/Marlin P3 70.71/22.62 (winner Vera
  69.9), Juniper/Marlin P7 90.72/29.18 (winner Marco 87.5); candidate
  slope 6.0 - Coast/Marlin P5 58.08/18.02 (winner Vera 56.4, gap
  0.8 -> 1.7 s), Juniper/Marlin P8 80.50/24.64 (winner Marco 75.9,
  gap 3.2 -> 4.6 s). Same direction as the cron's 13-race matrix:
  raw times fall ~18% for everyone, player places fall on both
  tracks, winner gaps widen. My Juniper P8 vs the cron's P3 on the
  same candidate/seed is inside Juniper's documented first-corner
  variance (P2-P7 spread on one code); it does not change the verdict.
- Verdict: CORROBORATES the rejection above - slope 6.0 NOT applied
  to the workdir. HEAD unchanged (e988138), rival.js untouched,
  STAGING.md untouched, kit check NOT re-run (nothing kept),
  transcripts NOT re-bundled.

## Round 11 - drift shot moves to Juniper Pass; staged drift clock corrected (2026-12-03, 11:35 round)
- Diagnosis (from the kit RULES.txt, not from pace): the judge sees the
  entry mostly through its screenshots - one contact sheet, cover large
  on top - and criteria 2/4 reward tracks that play differently and
  shapes you remember. All four screenshots showed Cinder Coast only;
  Juniper Pass, the second circuit, was invisible to the judge. The
  drift scene code was already track-agnostic (it finds the sharpest
  sample of whichever circuit is loaded), so the shot could move with
  a one-line query change.
- Baseline (measured first, isolated copy /tmp/r11a7f3c, ports
  8971-8974, seed 7, Marlin, zero page errors): Coast P3 70.8/22.53
  (winner Vera 69.9) - reproduces Round 8; Juniper P7 90.8/28.84
  (winner Marco 87.6) - inside the known Juniper P2-P7 variance band.
- Measurement for the staged clock (custom poll probe, same harness):
  the autopilot reaches the drift staging point (sharpest corner minus
  30) at raceTime 27.41 s on Juniper (lap 1, speed 109) and 8.57 s on
  Coast. The old staged 17.5 s was wrong for BOTH tracks: Coast's
  sharpest corner is 25% round the lap, Juniper's 92% round - 17.5 s
  put the Coast hairpin three quarters into the lap when it is one
  quarter in. (Round 6's "pace truth" fix had the right instinct and
  the wrong corner position.)
- Changed (scenes.js drift branch only; shots.json): the drift clock is
  now per-track - 27.4 s on Juniper, 8.6 s on Coast; shots.json drift
  query gains &track=1. No physics, AI, HUD or render code touched.
- Result: new 2-drift.jpg (76,092 bytes, <=256 KiB, zero page errors):
  the player leads a tight Juniper hairpin with DRIFT lit, three-line
  skid arc, "Juniper Pass" label, clock 0:27.4, Juniper's distinct
  outline on the minimap - and the chequered start line in frame just
  past the hairpin, since the corner sits 92% round the lap. The
  contact sheet now shows two circuits instead of one. Verification
  on the changed code (same harness): Coast/Marlin P3 70.8/22.67
  (winner 69.9, identical to baseline); Juniper/Marlin P2 87.8/28.26
  (winner 87.4, inside the variance band). Zero page errors.
  Re-rendered cover/grid/finish as controls: grid and finish
  byte-identical to the staged files; cover differs by 33 bytes
  between consecutive renders of the SAME code (the player chevron
  bobs on performance.now(), speed streaks use Math.random()) - the
  cover is inherently non-deterministic per capture, not changed by
  this round; 1-cover.jpg left untouched.
- Process note: /tmp (512M tmpfs) was 100% full at round start and the
  first drift capture failed ENOSPC on write (the shot state itself
  was correct). Freed 41M by deleting five stale Chrome profiles from
  finished rounds (coast-r10/r10x/r10b/probe2/probe) after confirming
  no live probe/chrome processes; left nono-venv (248M), hp-bundle
  (77M) and racing-bundle.tar.gz (25M) alone - not mine. /tmp
  pressure is a standing hazard for screenshot rounds.
- Verdict: KEPT. Dossier determinism re-checked after the change
  (main.ts run twice to /tmp): dossier.json byte-identical across
  both runs, 450,632 bytes, sha256
  fe81ad40e77b00d9348c9571f0e81462dc9ef5f2ce5ffe7abd389a63a3215cf4.
  Kit check re-run after commit (see STAGING.md); transcripts NOT
  re-bundled (the Round 8 warning still stands, and this round's
  lines are not in the bundle yet - coordinator to re-bundle before
  submit).

## Round 12 - Juniper Pass gets its own dry mountain palette (2026-12-03, 12:08 round)
- Fee check first (public API): entryFeeUsd null, entryFeesUsd "0.00",
  status open. Still free.
- State on arrival: HEAD 08dbddc (Round 11; the task sheet's 032b84ce is
  the older re-bundle commit, not HEAD). Tree quiet, no live probes, no
  concurrent edits.
- Diagnosis (from the IMAGES + the kit RULES.txt judge criteria 2/4):
  the judge compares entries by screenshot contact sheet + source
  outline, and criteria 2/4 reward tracks that play differently and
  shapes you remember. After Round 11 both circuits are visible, but
  Juniper's ground (#5d7052/#667a58 olive green) reads as Coast's green
  (#3f7a4e) with a different tint - at contact-sheet size the two tracks
  are barely distinguishable. Juniper is a mountain pass; it should look
  like a different place.
- Baseline (measured first, isolated copy /tmp/r12a9c4e, ports 8981/8982,
  seed 7, Marlin, zero page errors): Coast P3 70.7/22.55 (winner Vera
  69.9) - reproduces Round 8/11; Juniper P3 89.3/28.47 (winner Marco
  87.9) - inside the known P2-P7 variance band.
- Changed (config.js Juniper def + scenery.js tree colours, visual
  only): ground #5d7052 -> #9a8a5e dry gold, groundAlt -> #8d7d54,
  verge #9b8f7a -> #8d8578 grey stone, trees gain a per-track override
  (Juniper dark pines #24452a/#2f5a33/#3d7040; Coast keeps the existing
  greens as defaults). No physics, AI, HUD, circuit geometry or render
  code touched.
- Result: re-rendered 2-drift.jpg (79,100 bytes, <=256 KiB, zero page
  errors) - the player leads the Juniper hairpin with DRIFT lit on dry
  golden ground with dark pines; the contact sheet now shows green
  seaside vs dry mountain at a glance. Verification on the changed code
  (same harness): Coast P3 70.7/22.69 (winner 69.9, identical to
  baseline); Juniper P4 88.7/28.20 (winner Marco, inside the variance
  band; slightly faster than baseline, place P3 -> P4 is the usual
  first-corner traffic noise). Zero page errors on both tracks.
- Verdict: KEPT. The palette change is judged by looking at the image,
  the same method as Rounds 5 and 11, and the two circuits are now
  unmistakable in the contact sheet; pace is verified unchanged on both
  tracks.
- Dossier determinism re-checked after the change (main.ts run twice to
  /tmp): dossier.json byte-identical across both runs, 454,755 bytes,
  sha256 a172bbc2a93cb6ffd0cbeb86bfa9033f6f623736cf0a7526393e1325600a9025.
  Kit check re-run after commit (see STAGING.md): 14 passed / 0 failed,
  6 skipped, 5 at-submission - thinking_reproduces 78.4% (1370/1747
  authored, 370 absent; the first run against the pre-amend commit read
  80.8%, the amend added only LESSONS.md lines to the absent count). Transcripts NOT re-bundled (the Round 8
  warning still stands, and this round's lines are not in the bundle
  yet - coordinator to re-bundle before submit).
- Process note: the kit check's first run failed on snapshot with "No
  space left on device" - /tmp (512M tmpfs) was 74% full; re-ran with
  TMPDIR pointed at a workspace scratch dir (~/workspace/makefun-hunt/
  tmp-check, deleted after) and it passed clean. /tmp pressure is a
  standing hazard for kit-check runs too, not just screenshots - check
  df before running the check. Also: the workdir re-render of the drift
  shot differs from the isolated-copy render by 19 bytes at identical
  shot state - the known per-capture non-determinism (chevron bob on
  performance.now(), Math.random() speed streaks), not a code difference.
- PACKAGING DONE (parent agent, 2026-12-03 ~12:35): Round 8 warning
  CLOSED. Usage rows exported for optimizer sessions 6bc01e47 (R8),
  dd7733eb (R9/10), 6ecd0ffc (R11, found by grepping session files for
  the R11 drift-clock work), 1ff01388 (R12), 661122af, d6bb521b,
  efc90edb + parent cf9887fc (7 rows); muse-usage.jsonl now 14 rows.
  Re-bundled with --no-discover + 8 explicit session files (the 7
  mains + parent; family added 7 context sessions = 15 sessions,
  14/14 usage rows attached; the 7 zero-row context sessions match the
  old passing pattern) + --provider meta --effort default,
  --prompt-file /tmp/racing-r12-prompt.txt --prompt-origin scheduled
  --prompt-via "cron makefun-optimize-urgent", TMPDIR in the workspace
  — new bundle transcripts.tar.gz sha256
  c45bcdb221f1f428add5eaa1eb5c0ec088447434a4f50921674393e9530e5e3d
  (1,424,895 bytes). Committed as e1bca7f (transcripts + usage only,
  STAGING.md stays untracked). Kit check re-run on the COMMIT e1bca7f:
  14 passed / 0 failed (thinking_reproduces 90.1%, up from 78.3%;
  priced pass 14 rows, in-window pass). STAGING.md updated to HEAD
  e1bca7f; pack submittable, still awaiting Andrea's go-ahead.

## Round 13 - HUD gap-to-car-ahead readout (2026-12-03, 12:37 round)
- Fee check first (public API): entryFeeUsd null, entryFeesUsd "0.00",
  status open. Still free.
- State on arrival: HEAD e1bca7f (re-bundle commit; code cb6b443
  inside). Tree quiet except the parent's uncommitted PACKAGING DONE
  note in LESSONS.md (kept, committed with this round). No live
  probes, no concurrent edits.
- Diagnosis (from playing the game in my head, not from pace): the HUD
  already shows LAP / POS / Last / Best / speed / standings / minimap,
  but a racing game lives on the gap - how far the car ahead is, in
  seconds. A judge playing the game has no interval to drive to, and
  the screenshots show no interval either. Fresh angle, untouched by
  rounds 1-12 (no HUD feature work since the Round 5 standings fix).
- Baseline (measured first, isolated copy /tmp/r13c41e9, ports
  8991/8992, seed 7, Marlin, zero page errors): Coast P3 70.8/22.65
  (winner Vera 69.9) - reproduces Round 8/11/12; Juniper P2 88.0/28.10
  (winner Marco 87.5) - inside the known P2-P7 variance band.
- Changed (hud.js only, display-only, no physics/AI/render code):
  top-left panel 96 -> 122 tall, adds a GAP line under POS - "GAP
  +x.xs" (seconds behind the car ahead, muted) or "LEAD +x.xs" in gold
  when P1 (gap to the car behind). Computed from centreline-progress
  difference divided by the player's speed in distance units/sec, so
  it stays correct across laps. Shown only while racing (hidden on
  the countdown grid and the results screen, where it would be
  meaningless). Panel reflow: LAP y22, POS y58, GAP y88, track name
  y106.
- Result: cover capture on the changed code shows "GAP +0.2s" legible
  in the panel (P5, lap 2); drift capture shows "LEAD +0.4s" in gold
  (P1, Juniper hairpin) - both branches render. All 4 screenshots
  re-rendered in the workdir (73,818 / 80,055 / 72,146 / 72,189 bytes,
  all <=256 KiB, zero page errors); grid shot verified by eye - the
  taller panel is clean with the GAP row correctly absent before the
  lights. Verification on the changed code (same harness, isolated
  copy): Coast/Marlin P3 70.8/22.51 (baseline P3 70.8/22.65 - total
  identical, best lap 0.14 faster, noise); Juniper/Marlin P4 89.6/28.49
  and, on a second confirmation run, P4 89.1/28.27 (baseline P2 88.0/
  28.10 - both inside the known Juniper P2-P7 / 88.0-90.6 s variance
  band, with the usual first-corner field scramble below P1; the
  change cannot move pace - it draws a few text glyphs and touches no
  step code - and the Coast total reproduced exactly). Winners
  unchanged both tracks (69.9 / 87.5-87.8). Zero page errors in every
  run.
- Verdict: KEPT. A clear UX/visual win (the interval is now visible in
  every racing screenshot and during play) with no regression.
- Dossier determinism re-checked after the change (main.ts run twice
  to /tmp): dossier.json byte-identical across both runs, 456,996
  bytes, sha256 e6b97b8bd12c4012faadd2f7662f6a8912edff7e52e8ca96f0a0dca156b8c5de
  (bigger than Round 12's 454,755 bytes, as expected - hud.js changed
  and the screenshots were re-rendered).
- Kit check re-run after commit (see STAGING.md). Transcripts NOT
  re-bundled (this round's lines are not in the bundle yet -
  coordinator to re-bundle before submit, same as Rounds 11/12).

## Round 14 - Results table gains a gap-to-winner column (2026-12-03, 12:57 round)
- Fee check: per parent verification this run - competition still FREE
  (entryFeeUsd null, entryFeesUsd "0.00", status open, deadline
  2026-12-04 04:00 CST, 5,682 submissions). No fee appeared; nothing to drop.
- State on arrival: HEAD 4249340 (Round 13), branch submission, tree quiet
  except untracked STAGING.md (parent-owned, left alone).
- Diagnosis (fresh angle, untouched by rounds 1-13): the HUD gained a live
  GAP readout in Round 13, but the results table still shows only raw
  finish times - a judge reading the finish screenshot cannot see how
  close the fight was. Every real racing results sheet shows the gap to
  the winner; ours did not. The staged finish times already carry real
  gaps (winner 69.9, player 71.1 = +1.2s), so the column has true data
  to show.
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r14/iso,
  ports 8941/8942, seed 7, Marlin, zero page errors): Coast P4 71.2/22.82
  (winner Vera 69.9) - P4 vs the usual P3 70.8 is first-corner traffic
  noise, best lap inside the band; Juniper P2 88.9/27.89 (winner Marco
  87.5) - inside the known P2-P7 band, best lap an unusually clean one.
- Changed (hud.js drawResults only, display-only, no physics/AI/render
  or racing-path code): each finished row now shows time + gap to the
  winner ("1:10.4  +0.5s"); the winner shows the time alone; unfinished
  cars still show "running". Gap computed from finishTime minus the
  winner's finishTime (winner = first in the place-sorted table, finished
  by definition once the player has finished).
- Result: re-rendered 4-finish.jpg (74,607 bytes, <=256 KiB, zero page
  errors) - verified by eye: winner "1:09.9" alone, then "1:10.4 +0.5s",
  player P3 "1:11.1 +1.2s" in gold, down to "1:15.8 +5.9s"; no overlap,
  no clipping, rows still inside the panel. Verification on the changed
  code (same harness, isolated copy): Coast/Marlin P5 71.5/22.80
  (baseline P4 71.2/22.82 - total +0.3s, best lap identical; Pavel
  finished P4 at 71.0 this run, the usual first-corner scramble);
  Juniper/Marlin P5 89.7/28.60 and, on a second confirmation run, P7
  90.4/28.60 (baseline P2 88.9/27.89 - both totals inside the known
  Juniper 88.0-90.6s band, best lap reproduced exactly across both
  confirmation runs; the 27.89 baseline best was itself an outlier
  against prior rounds' 28.20-28.49). Winners unchanged both tracks
  (69.9 / 87.4-87.5). Zero page errors in every run. The change cannot
  move pace: drawResults only runs on the finished screen, after the
  player has crossed the line - no step code is touched.
- Verdict: KEPT. The finish screenshot now reads like a real results
  sheet, and it completes the Round 13 gap story (live gap while racing,
  final gap at the line) with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to
  workspace scratch dirs): dossier.json byte-identical across both runs,
  460,594 bytes, sha256
  3850471e9362940edc6b5c25dec423beb2be0d2d810e07043bec6bfa1338288d
  (bigger than Round 13's 456,996 bytes, as expected - hud.js changed
  and the finish screenshot was re-rendered).
- Kit check NOT re-run (parent does packaging after this run). Transcripts
  NOT re-bundled (this round's lines are not in the bundle yet -
  coordinator to re-bundle before submit, same as Rounds 11/12/13).
  STAGING.md NOT updated (parent updates it).
- Process note: /tmp was 73% full (139M free) at round start, so the
  isolated copy, probe TMPDIR and dossier outputs all lived under
  ~/workspace/makefun-hunt/tmp-r14/ instead - no space errors anywhere.
  The finish shot was rendered from the isolated copy (ports 8941/8942)
  and copied into the workdir, to avoid colliding with sibling workers
  on the workdir probe's default ports 8931/8932.

## Round 15 - Results screen gains a fastest-lap line (2026-12-03, 13:27 round, re-dispatch)
- Fee check: per parent verification this run - competition still FREE (entryFeeUsd null, entryFeesUsd "0.00", status open, deadline 2026-12-04 04:00 CST). No fee appeared; nothing to drop.
- State on arrival: HEAD 22ae902 (Round 14), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone).
- Re-dispatch reason: the previous worker's whole-workdir `cp -a` into an isolated copy tripped an execution-risk check because the copy included `.git/` (hook-bearing content). This round copied ONLY `game/` + `tools/probe.mjs` into ~/workspace/makefun-hunt/tmp-r15b/iso (no `.git/`, no other files) - no risk check tripped. Ports 8951/8952, Chrome profile under the same scratch dir.
- Diagnosis (fresh angle, untouched by rounds 1-14): Rounds 13 (live GAP) and 14 (gap-to-winner column) completed the gap story, but the results sheet still did not say who set the fastest lap - the one line every real results sheet carries, and the staged finish already has the data to show it (player 22.8 vs 22.9 for every rival). Freshness verified against LESSONS.md rounds 8-14: no fastest-lap work in any prior round.
- Baseline (measured first, isolated copy, ports 8951/8952, seed 7, Marlin, zero page errors): Coast P3 70.8/22.50 (winner Vera 69.9) - reproduces Round 8/11/12/13 exactly; Juniper P6 89.9/29.18 (winner Marco 87.5) - total inside the known P2-P7 / 88.0-90.6s band, best lap a touch slower than the prior 27.89-28.60 range (first-corner traffic noise).
- Changed (hud.js drawResults only, display-only, no physics/AI/render or racing-path code): a "Fastest lap: <name> - <time>" line at y272, between the Total line and the table - gold when the player holds it, muted otherwise. Computed from the min bestLap across finished cars (bestLap > 0). Separator ' - ' matches the Total line directly above it; time uses formatTime like the rest of the sheet.
- Result: re-rendered 4-finish.jpg (76,728 bytes, <=256 KiB, zero page errors) - verified by eye: "Fastest lap: You - 0:22.8" in gold under the Total line, no overlap, rows intact, winner "1:09.9" alone and player "1:11.1 +1.2s" unchanged. Verification on the changed code (same harness, isolated copy): Coast/Marlin P4 71.2/22.67 (baseline P3 70.8/22.50 - total +0.4s, best lap +0.17, the usual first-corner scramble; cf. Round 14 baseline-vs-after P4 71.2 -> P5 71.5); Juniper/Marlin P5 89.7/28.79 (baseline P6 89.9/29.18 - slightly BETTER on both numbers, inside the band). Winners unchanged both tracks (69.9 / 87.8, inside the 87.4-87.8 band). Zero page errors in every run. NOTE: the first Juniper verification run was killed mid-flight by a service restart (probe process gone, ports free, no result captured) - re-ran it clean; the numbers above are from the completed re-run.
- Verdict: KEPT. The results sheet now reads complete (total, best lap, fastest lap, gaps) and the staged shot shows the player owning fastest lap, with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 463,883 bytes, sha256 254c436f8b692d9ca0c8faf6335bbfc42f6c6e551e4e305479fcdbe87300ea61 (bigger than Round 14's 460,594 bytes, as expected - hud.js changed and the finish screenshot was re-rendered).
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11/12/13/14).
- Process note: /tmp was 78% full (114M free) at round start, so the isolated copy, probe profile and dossier outputs all lived under ~/workspace/makefun-hunt/tmp-r15b/ instead - no space errors anywhere. The finish shot was rendered from the isolated copy (ports 8951/8952) and copied into the workdir. `cp -a` on this box fails to preserve ownership (Operation not permitted) and exits 1 under `set -e` - use plain `cp -r` for the isolated copy.

## Round 18 - Live current-lap clock in the top-right HUD panel (2026-12-03, 14:53 round)
- Fee check first (public API `GET https://make.fun/api/competitions`, paginated scan, 6 pages this round): slug `best-racing-game-20261202-2000`, status `open`, `entryFeeUsd` null, `entryFeesUsd` "0.00", deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST), 6,213 submissions. Still free; freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD b40aaef (Round 17), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone). No live probes; /tmp 87% full (69M free), so all scratch lived under ~/workspace/makefun-hunt/tmp-r18/.
- Diagnosis (fresh angle, untouched by rounds 1-17): the HUD shows the race clock, Last and Best lap times, but never the lap in progress - the one timing number a racer actually watches mid-lap, and the one missing line on every racing screenshot. Rounds 13-15 completed the gap/fastest-lap story; the running lap clock is the last standard timing-screen line absent. Freshness verified against LESSONS.md rounds 1-17: no current-lap work in any prior round (HUD features were GAP in R13, results gaps in R14, fastest lap in R15, position markers in R16, brake lights in R17).
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r18/iso - game/ + tools/probe.mjs only, no .git - ports 8921/8922, seed 7, Marlin, zero page errors): Coast P3 70.8/22.63 and P4 71.1/22.64 (winner Vera 69.9) - reproduces Round 8/11/12/13; Juniper P8 91.8/28.49 and P6 90.9/28.43 (winner Marco 87.5-87.6) - the P8 91.8s run sits just outside the documented P2-P7 / 88.0-90.6s band, the second run inside it; first-corner traffic variance, as documented.
- Changed (hud.js drawHUD only + scenes.js cover branch, display-only, no physics/AI/render or racing-path code): top-right panel 96 -> 116 tall, adds a gold "Lap 0:21.3" line at y98 under Best - formatTime(race.raceTime - p.lapStart), shown only while screen === 'racing' and raceTime > 0 (hidden on the countdown grid and the results screen, where it would be stale). Minimap moved down y122 -> y142 so the taller panel never overlaps it. Cover scene sets player.lapStart = 24.6 (lap 2 started when lap 1 ended at 24.6), so the staged Lap reads 45.9 - 24.6 = 21.3; drift scene needs nothing (lap 1, lapStart 0, Lap reads the staged raceTime 8.6 Coast / 27.4 Juniper).
- Result: all 4 screenshots re-rendered in the workdir (75,925 / 81,622 / 72,220 / 77,104 bytes, all <=256 KiB, zero page errors) and verified by eye: cover shows "Lap 0:21.3" in gold under Last/Best 0:24.6; drift shows "Lap 0:27.4" in gold (Last/Best correctly --:--.-- on lap 1) with brake lights and DRIFT intact; grid shows the taller panel clean with the Lap line correctly absent before the lights; finish shows the results sheet intact with the Lap line correctly absent. Minimap sits clear below the taller panel in all four. Verification on the changed code (same harness, isolated copy): Coast/Marlin P3 70.7/22.59 (baseline P3 70.8/22.63 - total identical, best lap 0.04 faster, noise); Juniper/Marlin P2 88.3/28.34 (baseline P8 91.8 / P6 90.9 - the good end of the known band; the change draws one text line and touches no step code, so it cannot move pace, and the Coast total reproduced exactly). Winners unchanged both tracks (69.9 / 87.4). Zero page errors in every run.
- Verdict: KEPT. The HUD timing block is now complete (race clock, Last, Best, running Lap) and every racing screenshot carries the live lap time, with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 471,424 bytes, sha256 6e57d233861b4d8d922084eabb5b1b0b8d8e5cdd88d15c522f80628237298ccf (bigger than Round 17's 468,586 bytes, as expected - hud.js/scenes.js changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts: 0.
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-17).
- Process note: `cp -a` fails to preserve ownership on this box (exits 1) - the isolated copy used plain `cp -r` for game/ plus a separate tools/ copy, as Round 15 already recorded.

## Round 19 - Speed streaks aligned to travel and actually visible (2026-12-03, 15:24 round)
- Fee check first (public API): entryFeeUsd null, entryFeesUsd "0.00",
  status open, deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST),
  6,311 submissions. Still free; freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD 41998c2 (Round 18), branch submission, tree
  quiet except untracked STAGING.md (parent-owned, left alone). No live
  probes; /tmp 92% full (46M free), so all scratch lived under
  ~/workspace/makefun-hunt/tmp-r19/.
- Diagnosis (from the IMAGES + the kit RULES.txt judge criterion 3 -
  "speed you can see in the frame"): the cover shot shows 214 km/h in
  the readout, but the frame itself shows no speed - the speed streaks
  in render.js were nearly invisible at race speed (alpha
  (ratio-0.55)*0.5 = ~0.08 at 214 km/h, ~0.12 at the staged 238) and,
  worse, streaked on a fixed diagonal whatever way the car was heading
  (line to x - len*cos(angle)*0.3, y - len*0.3). A 3x zoom crop of the
  old cover's right edge proves it: exactly ONE faint diagonal streak
  in the whole band, the rest of the frame clean. Freshness verified
  against LESSONS.md rounds 1-18: no streak work in any prior round
  (render.js was last touched for brake lights in R17; speed was only
  ever the readout number).
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/
  tmp-r19/iso - game/ + tools/probe.mjs only, no .git - ports
  8931/8932, seed 7, Marlin, zero page errors): Coast P4 71.2/22.65
  (winner Vera 69.9) - reproduces Round 18; Juniper P7 89.9/28.56
  (winner Marco 87.5) - inside the known P2-P7 / 88.0-90.6s band.
- Changed (render.js renderFrame only, display-only, no physics, AI,
  HUD, circuit or racing-path code): streak alpha 0.10 +
  (ratio-0.55)*0.8 (0.29 at the staged 238, 0.39 at top speed), count
  7 -> 12, length 60 + 140*ratio, and the streak vector is now the
  travel direction itself (x - len*cos(angle), y - len*sin(angle))
  instead of the fixed diagonal. Still edge-only, still only while
  racing above 0.55 of top speed, so the grid/finish shots and the
  drift shot (126-140 km/h, below the 0.55 floor) are untouched.
- Result: 3x zoom crop of the new cover's right edge shows FOUR clear
  horizontal white streaks aligned with travel where the old cover had
  one faint diagonal - and the full-frame cover re-render shows them
  at both edges, reading as motion lines, with the HUD, standings,
  minimap and cars untouched. Drift re-render is the same size as
  before (81,622 bytes, no streaks below the floor, as designed).
  All 4 screenshots re-rendered in the workdir (76,779 / 81,622 /
  72,231 / 77,081 bytes, all <=256 KiB, zero page errors).
  Verification on the changed code (same harness, isolated copy):
  Coast/Marlin P3 70.7/22.56 (baseline P4 71.2/22.65 - slightly
  better, inside first-corner noise); Juniper/Marlin P2 87.9/28.47
  (baseline P7 89.9/28.56 - the good end of the known band; the
  change draws a few lines per frame and touches no step code, so it
  cannot move pace, and the Coast total reproduced). Winners
  unchanged both tracks (69.9 / 87.4-87.5). Zero page errors in
  every run.
- Verdict: KEPT. Speed is now visible in the frame, not just in the
  readout number, and the cover - the largest screenshot the judge
  sees - carries the effect.
- Dossier determinism re-checked after the change (main.ts run twice
  to workspace scratch dirs): dossier.json byte-identical across both
  runs, 472,920 bytes, sha256
  de584116a1801b321ffd1454c49ce51bf0a91ec22d02c0c0575f2ab15832ce7a
  (bigger than Round 18's 471,424 bytes, as expected - render.js
  changed and the cover screenshot was re-rendered). CJK scan of
  game/ + main.ts: 0.
- Kit check re-run after commit (see STAGING.md). Transcripts NOT
  re-bundled (this round's lines are not in the bundle yet -
  coordinator to re-bundle before submit, same as Rounds 11-18).

## Round 20 - Tyre smoke puffs while drifting: the slide reads in a still (2026-12-03, 15:58 round)
- Fee check first (public API): entryFeeUsd null, entryFeesUsd "0.00",
  status open, deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST),
  6,406 submissions. Still free; freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD ee8b5f1 (Round 19), branch submission, tree
  quiet except untracked STAGING.md (parent-owned, left alone). No live
  probes; /tmp 36% full (332M free), scratch still under
  ~/workspace/makefun-hunt/tmp-r20/ by habit.
- Diagnosis (from the IMAGES + the kit RULES.txt judge criterion 3 -
  "a drift or a scrape that reads without sound"): Rounds 17 (brake
  lights) and 19 (speed streaks) made braking and speed visible, but a
  drift still shows only its skid arc - the marks say where the car has
  been, nothing says it is sliding NOW. Real drifting reads through
  tyre smoke off the rear wheels. Freshness verified against LESSONS.md
  rounds 1-19: no smoke work in any prior round (render.js was last
  touched for streaks in R19; skid marks date to Round 1/3).
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/
  tmp-r20/iso - game/ + tools/probe.mjs only, no .git - ports
  8933/8934, seed 7, Marlin, zero page errors): Coast P3 70.8/22.68
  (winner Vera 69.9) - reproduces Round 19 exactly; Juniper P5 89.6/
  28.22 (winner Marco 87.6) - inside the known P2-P7 / 88.0-90.6s band.
- Changed (render.js drawCar only, display-only, no physics, AI, HUD,
  circuit or racing-path code): while car.skid > 0.4 - the same
  threshold the skid recorder uses, so smoke and marks always agree -
  seven soft grey-white puffs (alpha 0.20-0.34, radius 10-24) trail
  behind the rear axle, clear of the body. Same Math.random() idiom as
  the scrape sparks in the same function. The staged drift scene needs
  no change: player.skid = 1 there, so the shot smokes by itself; the
  trailing rival has no skid set and stays clean, so the player owns
  the shot. Cover/grid/finish have no skidding car, so they are
  untouched by construction.
- Result: 3x zoom crop of the new drift shot shows an unmistakable
  billowing smoke cloud trailing the player's rear wheels where the old
  shot had only the skid arc - and at full frame the wisp reads behind
  the blue car without hiding it, the rival, the arc, or the brake
  lights. First pass (alpha 0.14-0.26, 6 puffs) was visible at 3x but
  too faint at full frame, so alpha/radius/count were bumped once and
  re-verified before keeping. All 4 screenshots re-rendered in the
  workdir (76,798 / 81,799 / 72,231 / 77,081 bytes, all <=256 KiB, zero
  page errors); cover/grid/finish sizes match Round 19's, as designed.
  Verification on the changed code (same harness, isolated copy):
  Coast/Marlin P4 71.1/22.74 (baseline P3 70.8/22.68 - total +0.3s,
  best lap +0.06, the usual first-corner scramble; cf. Rounds 14/15);
  Juniper/Marlin P3 89.0/28.10 (baseline P5 89.6/28.22 - slightly
  better, inside the band). Winners unchanged both tracks (69.9 /
  87.5). Zero page errors in every run. The change draws a few circles
  per skidding car and touches no step code, so it cannot move pace.
- Verdict: KEPT. The drift shot now reads as a live slide - smoke,
  skid arc, brake lights and DRIFT together - with no regression.
- Dossier determinism re-checked after the change (main.ts run twice
  to workspace scratch dirs): dossier.json byte-identical across both
  runs, 474,134 bytes, sha256
  bb610ec7b28bf08d9c82b5096c2e583619aea51bb8cb537095ecfd213e7b9fe1
  (bigger than Round 19's 472,920 bytes, as expected - render.js
  changed and the drift screenshot was re-rendered). CJK scan of
  game/ + main.ts: 0.
- Kit check re-run after commit (see STAGING.md). Transcripts NOT
  re-bundled (this round's lines are not in the bundle yet -
  coordinator to re-bundle before submit, same as Rounds 11-19).

## Round 21 - Speed bar under the speed readout: speed as a length (2026-12-03, 16:22 round)
- Fee check first (public API `GET https://make.fun/api/competitions`, cursor-paginated scan, 6 pages this round): slug `best-racing-game-20261202-2000`, status `open`, `entryFeeUsd` null, `entryFeesUsd` "0.00", deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST). Still free; freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD 595bdaa (Round 20), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone). No live probes; /tmp 97% full (17M free), so all scratch lived under ~/workspace/makefun-hunt/tmp-r21/.
- Diagnosis (from the IMAGES + the kit RULES.txt judge criterion 3 - "speed you can see in the frame"): Rounds 19 (speed streaks) and 20 (tyre smoke) made speed and drift visible in the world, but the HUD's own speed readout is still just a number - at contact-sheet size a judge cannot tell 126 from 214 km/h without reading digits. Every racing HUD pairs the number with a bar; ours did not. Freshness verified against LESSONS.md rounds 1-20: no speed-bar work in any prior round (hud.js was last touched for the lap clock in R18; speed was only ever the readout number).
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r21/iso - game/ + tools/probe.mjs only, no .git - ports 8935/8936, seed 7, Marlin, zero page errors): Coast P3 70.8/22.41 (winner Vera 69.9) - reproduces Round 20; Juniper P2 88.7/28.56 (winner Marco 87.9) - inside the known P2-P7 / 88.0-90.6s band.
- Changed (hud.js drawHUD only, display-only, no physics, AI, render or racing-path code): a 154x6 bar under the km/h label in the bottom-right panel - faint white track (alpha 0.14) with a gold fill proportional to |forwardSpeed| / class topSpeed, orange when off-track to match the number. Reads from existing state only (p.forwardSpeed, p.klass.topSpeed, p.offTrack); no new state, no step code touched.
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (77,044 / 82,212 / 72,396 / 77,327 bytes, all <=256 KiB, zero page errors) and verified by eye: cover shows "214 km/h" with the gold bar ~87% full; drift shows "126 km/h DRIFT" with the bar ~46% full; grid shows "0 km/h" with an empty track, as designed; finish shows "108 km/h" with a ~40% bar under the dimmed results overlay, results table (fastest-lap line, gaps) intact. No overlap or clipping anywhere. Verification on the changed code (same harness, isolated copy): Coast/Marlin P3 70.8/22.67 (baseline P3 70.8/22.41 - total reproduced exactly, best lap +0.26, noise); Juniper/Marlin P4 89.2/28.01 (baseline P2 88.7/28.56 - total +0.5s, best lap 0.55 faster, both inside the known band; the change draws two rects per frame and touches no step code, so it cannot move pace). Winners unchanged both tracks (69.9 / 87.5-87.9). Zero page errors in every run.
- Verdict: KEPT. Speed now reads as a length at a glance in every racing screenshot, and the cover - the largest screenshot the judge sees - carries it at ~87% full, with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 476,036 bytes, sha256 10425aa02ed28f2e9080aae58ac9ae3a29599efc6f73cf657ba0d833f9c0da4e (bigger than Round 20's 474,134 bytes, as expected - hud.js changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts: 0.
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-20).
- Process note: the fee-check scan hit the API's cursor pagination (page 0 carries only `items` + `next_cursor`, 6 pages to reach the racing slug); the earlier `limit=100&offset=0` style returns the same first page only. Scratch and Chrome profile both lived under ~/workspace/makefun-hunt/tmp-r21/ because /tmp was 97% full at round start - no space errors anywhere.

## Round 22 - Live delta to personal best lap in the HUD timing panel (2026-12-03, 16:53 round)
- Fee check first (public API `GET https://make.fun/api/competitions/best-racing-game-20261202-2000`): slug `best-racing-game-20261202-2000`, status `open`, `entryFeeUsd` null, `entryFeesUsd` "0.00", deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST), 6,666 submissions. Still free; freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD f3a3072 (Round 21), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone). No live probes; /tmp 65% full (182M free), scratch still lived under ~/workspace/makefun-hunt/tmp-r22/ by habit.
- Diagnosis (fresh angle, untouched by rounds 1-21): Rounds 13-15 completed the gap/fastest-lap story and Round 18 added the running lap clock, but the timing panel never says whether the lap in progress is beating the personal best - the one number a racer actually drives to once the clock exists, and the last standard timing-screen line absent. Every real timing screen shows the live delta; ours did not. Freshness verified against LESSONS.md rounds 1-21: no delta work in any prior round (HUD features were GAP in R13, results gaps in R14, fastest lap in R15, position markers in R16, brake lights in R17, lap clock in R18, speed streaks in R19, tyre smoke in R20, speed bar in R21).
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r22/iso - game/ + tools/probe.mjs only, no .git - ports 8937/8938, seed 7, Marlin, zero page errors): Coast P4 71.1/22.66 (winner Vera 69.9) - reproduces Round 20/21; Juniper P5 89.8/28.32 (winner Marco 87.7) - inside the known P2-P7 / 88.0-90.6s band.
- Changed (hud.js drawHUD + drawMinimap only, display-only, no physics, AI, render or racing-path code): top-right panel 116 -> 136 tall, adds a "vs Best -3.3s" line at y118 under the Lap clock - green when the current lap is ahead of best, red when behind, computed from (raceTime - lapStart) - bestLap, reading existing state only. Hidden on lap 1 (bestLap 0, no best yet) and anywhere the Lap clock is hidden (grid, results), so it can never show a stale lap. Minimap moved down y142 -> y162 so the taller panel never overlaps it. The staged cover needs nothing: lap 2, bestLap 24.6, current lap 21.3, so it reads "vs Best -3.3s" in green by itself.
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (77,554 / 82,067 / 72,362 / 77,238 bytes, all <=256 KiB, zero page errors) and verified by eye: cover shows "vs Best -3.3s" in green under "Lap 0:21.3", minimap clear below the taller panel; drift shows the Lap line with no delta line (lap 1, correctly hidden) with smoke, skid arc, brake lights and DRIFT intact; grid shows the taller panel clean with Lap and delta correctly absent before the lights; finish shows the results sheet intact with Lap and delta correctly absent. Verification on the changed code (same harness, isolated copy): Coast/Marlin P3 70.8/22.50 (baseline P4 71.1/22.66 - total -0.3s, best lap -0.16, inside first-corner noise); Juniper/Marlin P7 90.6/28.19 and, on a confirmation re-run, P6 89.9/28.10 (baseline P5 89.8/28.32 - the first run sits exactly at the top edge of the known 88.0-90.6s band, the confirmation run reproduces the baseline total with a faster best lap; the change draws one text line and touches no step code, so it cannot move pace). Winners unchanged both tracks (69.9 / 87.5-87.7). Zero page errors in every run.
- Verdict: KEPT. The HUD timing block is now complete (race clock, Last, Best, running Lap, live delta vs best) and the cover - the largest screenshot the judge sees - shows the player 3.3s up on their best lap, with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 476,934 bytes, sha256 7d9fc4df591a68821d9163ba53bac4c15960649139943faef201473c179790cd (bigger than Round 21's 476,036 bytes, as expected - hud.js changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts: 0 (only the intentional ▲/▼ glyphs from Round 16).
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-21).
- Process note: the probe's Chrome profile path is hardcoded to /tmp/coast-probe-profile in tools/probe.mjs - the isolated copy's sed replaced it with the scratch-dir profile, as in prior rounds; keep doing that when /tmp is pressured.

## Round 23 - Live sector split in the HUD timing panel (2026-12-03, 17:24 round)
- Fee check: per parent verification this run - competition still FREE (entryFeeUsd null, entryFeesUsd "0.00", status open, 6,840 submissions). No fee appeared; nothing to drop.
- State on arrival: HEAD 570e656 (Round 22), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone). No live probes; /tmp 64% full (185M free), scratch still lived under ~/workspace/makefun-hunt/tmp-r23/ by habit.
- Diagnosis (fresh angle, untouched by rounds 1-22): Rounds 13-15 completed the gap/fastest-lap story, Round 18 added the running lap clock and Round 22 the live delta to best - but the timing panel never splits the lap. Every real timing screen shows sector times; a racer who is 3.3s up on best cannot tell WHERE the lap was won or lost, and the HUD has no per-sector number at all. Freshness verified against LESSONS.md rounds 1-22: no sector work in any prior round (HUD features were GAP in R13, results gaps in R14, fastest lap in R15, position markers in R16, brake lights in R17, lap clock in R18, speed streaks in R19, tyre smoke in R20, speed bar in R21, delta vs best in R22). The task sheet's other suggestions were already done: a minimap player-vs-rival dot exists (hud.js drawMinimap draws the player gold at 4.5px and rivals in class colours), and gap-to-leader on the results screen is the Round 14 gap-to-winner column under another name - so the sector split is the genuinely new one.
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r23/iso - game/ + tools/probe.mjs only, no .git - ports 8943/8944, seed 7, Marlin, zero page errors): Coast P3 70.7/22.59 (winner Vera 69.9) - reproduces Round 22; Juniper P2 88.7/27.85 (winner Marco 87.6) - inside the known P2-P7 / 88.0-90.6s band.
- Changed (vehicle.js + race.js + hud.js + scenes.js cover branch + main.js test hook only; no physics, AI, render or racing-path code): makeCar gains sectorIdx (-1 until the first line crossing), sectorStart and sectors[3]; stepRace resets the split at every line crossing (both the ~1 s grid pass and real laps) and, for the player only, advances the sector when lapDistance crosses 1/3 and 2/3 of the circuit - recording only the clock, so it cannot feed physics or AI (a `crossed` guard skips the sector block on the crossing frame itself, where the split has just restarted at sector 0). hud.js top-right panel 136 -> 156 tall, adds a gold "S<n> 0:0x.x" line at y138 under vs Best - the sector of the lap in progress and its running time, hidden before the first crossing and anywhere the Lap clock is hidden; minimap moved down y162 -> y182 so the taller panel never overlaps it. The staged cover sets sectorIdx 2 / sectorStart 41.0: lap 2 is 21.3 s in, ~87% round the lap by distance (total 2L - 120), so the player is in sector 3, entered at ~2/3 of lap 2 (24.6 + 16.4) - the line reads 45.9 - 41.0 = 4.9. The staged drift scene sets nothing, so the line is correctly hidden there (lap 1, same precedent as the Round 22 delta). main.js exposeState gains sector/sectorTime on the player object (test hook only, so the live split can be polled during verification).
- Live verification (sector-poll.mjs, same harness, Coast autopilot, 400 ms sampling, zero page errors): sector -1 before the line, then 0 -> 1 -> 2 per lap, resetting at each crossing - lap 1 S1 2.3->11.6, S2 11.6->19.6, S3 19.6->25.8; lap 2 S1 25.8->34.3, S2 34.3->42.2, S3 42.2->48.6; lap 3 S1 48.6->57.0, S2 57.0->65.1, S3 to the line at 71.1. Sectors are NOT equal thirds in time (S1 ~8.5-9.3s, S2 ~8.0s, S3 ~6.2-6.4s - the main straight is fastest), which is why the split is worth showing. Cross-check on the staged cover: measured lap-2 S3 entry is 16.4 s into the lap (42.2 - 25.8), exactly the 24.6 + 16.4 = 41.0 staged - the staged "S3 0:04.9" matches measured reality to 0.1 s.
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (78,263 / 82,163 / 72,583 / 77,188 bytes, all <=256 KiB, zero page errors) and verified by eye: cover shows "S3 0:04.9" in gold under "vs Best -3.3s", minimap clear below the taller panel; drift shows the Lap line with no sector line (lap 1, correctly hidden) with smoke, skid arc, brake lights and DRIFT intact; grid shows the taller panel clean with Lap, delta and sector correctly absent before the lights; finish shows the results sheet intact with all three lines correctly absent. Verification on the changed code (same harness, isolated copy): Coast/Marlin P4 71.0/22.55 (baseline P3 70.7/22.59 - total +0.3s, best lap -0.04, inside first-corner noise); Juniper/Marlin P6 90.1/28.83 and, on a confirmation re-run, P3 88.7/28.45 (baseline P2 88.7/27.85 - the first run sits inside the known 88.0-90.6s band with the whole field slow, winner 88.2; the confirmation run reproduces the baseline total exactly with winner 87.6; the change draws one text line and records one clock per sector, so it cannot move pace). Winners unchanged both tracks on the confirmation runs (69.9 / 87.6). Zero page errors in every run.
- Verdict: KEPT. The HUD timing block now carries the full timing-screen set (race clock, Last, Best, running Lap, live delta vs best, live sector split) and the cover - the largest screenshot the judge sees - shows the player 4.9 s into sector 3 of a lap 3.3 s up on best, with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 480,209 bytes, sha256 eff252bd91b588964d5c2b65d2f9d7e8b730081f279073c1faf9eae9e198254c (bigger than Round 22's 476,934 bytes, as expected - hud.js/race.js/scenes.js/main.js/vehicle.js changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts: 0 (only the intentional ▲/▼ glyphs from Round 16).
- Kit check NOT re-run (parent does packaging after this run). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-22).
- Process note: the sector-poll one-off (tmp-r23/sector-poll.mjs, ports 8945/8946) is the first probe that samples __COAST faster than the 2 s auto cadence - keep it for any future HUD-timing round that needs sub-second state transitions. The standard auto probe's 2 s cadence cannot resolve sector boundaries.

## Round 24 - Live gap to the car behind in the HUD (2026-12-03, 18:0x round)
- Fee check: re-verified via public API this round (GET https://make.fun/api/competitions/best-racing-game-20261202-2000): entryFeeUsd null, entryFeesUsd "0.00", status open, deadline 2026-12-03T20:00:00Z (2026-12-04 04:00 CST), 6,979 submissions — unchanged, still free. Freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD a4c3f0f (Round 23), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone).
- Diagnosis (fresh angle, untouched by rounds 1-23): Rounds 13-15 completed the gap/fastest-lap story and Rounds 18/22/23 finished the timing panel — but the top-left panel only ever showed ONE gap: GAP to the car ahead, or LEAD when P1. A racer defending a place drives to the gap behind just as much as the gap ahead, and the panel had no number for it at all. Freshness verified against LESSONS.md rounds 1-23: no gap-behind work in any prior round (HUD features were GAP in R13, results gaps in R14, fastest lap in R15, position markers in R16, brake lights in R17, lap clock in R18, speed streaks in R19, tyre smoke in R20, speed bar in R21, delta vs best in R22, sector split in R23). The task sheet's other suggestions were already done: a minimap player-vs-rival dot exists, and gap-to-leader on the results screen is the Round 14 gap-to-winner column under another name — so the gap-behind line is the genuinely new one.
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r24/iso - game/ + tools/probe.mjs only, no .git - ports 8945/8946, seed 7, Marlin, zero page errors): Coast P4 71.2/22.80 (winner Vera 69.9) - reproduces Round 23; Juniper P2 88.4/27.91 (winner Marco 87.6) - inside the known P2-P7 / 88.0-90.6s band.
- Changed (hud.js only; no physics, AI, render or racing-path code): top-left panel 122 -> 140 tall; when racing and not P1 and not last, a second gap line "BEHIND +x.xs" at y106 under GAP, same muted colour and same formula as GAP mirrored ((player.total - chaser.total) / speed, clamped at 0, 1 decimal); hidden when last (nothing behind) and when leading (LEAD already is the gap to P2, so it can never duplicate a number the panel already shows); circuit name moves y106 -> y124 so the taller panel never overlaps it. The panel is always 140 tall, so the layout is identical whether the line shows or not — same precedent as the top-right panel hiding Lap/delta/sector conditionally.
- Live verification (gap-poll.mjs, adapted from R23's sector-poll one-off, same harness, Coast autopilot, 400 ms sampling, zero page errors): 176 samples, 0 bad (no NaN/Infinity) — BEHIND tracks live through the race (P5 +0.0s at the grid pass, P4/P5 +0.2-0.4s mid-race), GAP alongside it throughout. Full auto race on the changed code: Coast P4 71.1/22.80 (baseline P4 71.2/22.80), Juniper P2 88.0/28.23 (baseline P2 88.4/27.91 - inside the known band); winners unchanged both tracks (69.9 / 87.6). Zero page errors in every run.
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (79,044 / 82,489 / 72,666 / 77,198 bytes, all <=256 KiB, zero page errors) and verified by eye: cover shows "GAP +0.2s" and "BEHIND +0.2s" under "POS 5 / 8" with "Cinder Coast" below, timing block (S3 0:04.9, vs Best -3.3s) and standings intact; drift shows "LEAD +0.4s" only with no BEHIND line (P1, correctly hidden) and smoke, skid arc, brake lights and DRIFT intact; grid shows the taller panel clean with both gap lines correctly absent (raceTime 0) and countdown lights intact; finish shows the results sheet intact with both gap lines correctly absent (screen finished).
- Verdict: KEPT. The top-left panel now carries the full gap story (GAP ahead, BEHIND behind, LEAD when P1) and the cover — the largest screenshot the judge sees — shows the player mid-fight at P5 with 0.2s to the car ahead and 0.2s to the car behind, with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 482,444 bytes, sha256 6e6a67262126dae3266e22de818519826aa699fdc8b446564feff07f1454bd3a (bigger than Round 23's 480,209 bytes, as expected - hud.js changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts: 0 (only the intentional ▲/▼ glyphs from Round 16).
- Kit check re-run after the commit f99b297 (fresh kit, TMPDIR in workspace scratch, --transcripts transcripts.tar.gz): 14 passed / 0 failed, 6 skipped, 5 at-submission — thinking_reproduces 68.0% (1587/2331 authored, 590 absent: this round's lines are not in transcripts.tar.gz yet), thinking_in_window PASS, thinking_priced PASS (14 usage records). At-submission items (repo_public, repo_owner, repo_created_after_open, commit_in_repo, duplicate_snapshot) resolve at submit time as before. Transcripts NOT re-bundled (coordinator to re-bundle before submit, same as Rounds 11-23).
- Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-23).
- Process note: gap-poll.mjs (tmp-r24/gap-poll.mjs, ports 8945/8946) is the first probe that samples the gap pair live — keep it for any future HUD-gap round. The standard auto probe's 2 s cadence cannot resolve gap changes mid-corner.

## Round 25 - Checkered-flag finish banner on the results screen (2026-12-03, 18:25 round)
- Fee check: re-verified via public API this round (GET https://make.fun/api/competitions/best-racing-game-20261202-2000): entryFeeUsd null, entryFeesUsd "0.00", status open, deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST), 7,081 submissions - unchanged, still free. Freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD 78ce772 - a sibling session had already completed Round 24 (live gap to the car behind) at 18:06 CST and committed it, with kit check 14 passed / 0 failed on f99b297 (amended to 78ce772 with a 1-line LESSONS.md change only, so the check covers HEAD). The task sheet's "Round 23 done, HEAD a4c3f0f" was stale. This run therefore did the NEXT round, numbered 25, rather than duplicating Round 24. Tree quiet except untracked STAGING.md (parent-owned, left uncommitted per pattern). No live probes; /tmp 2% full (502M free).
- Diagnosis (fresh angle, untouched by rounds 1-24): the finish screenshot had a title and a table but nothing that said "chequered flag" in the frame itself - the track's chequered start line appears in the cover shot, but the results screen itself carries no finish-line pattern. Freshness verified against LESSONS.md rounds 1-24: no flag/banner/podium work in any prior round (grep for flag|banner|podium|final lap|chequer returns only the track's chequered line). The task sheet's other suggestions were already done: a minimap player dot exists (R23 note) and gap-to-leader on the results screen is the Round 14 gap-to-winner column under another name - so the finish banner is the genuinely new one.
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r25/iso - game/ + tools/probe.mjs only, no .git - ports 8947/8948, seed 7, Marlin, zero page errors): Coast P4 71.2/22.65 (winner Vera 69.9) - reproduces Round 24; Juniper P3 88.7/28.05 (winner Marco 87.5) - inside the known P2-P7 / 88.0-90.6s band.
- Changed (hud.js only; no physics, AI, render or racing-path code): new chequer() helper draws a white strip with black checks in whole squares; drawResults draws one 580x20 band (10px squares, 2 rows) across the panel top at y170, inset 10px from the panel edges to clear the rounded corners, title below untouched at y192. Drawn only in drawResults, so it appears on the finished screen (live and staged) and nowhere else - cover/drift/grid are untouched by construction.
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (79,212 / 82,480 / 72,666 / 82,421 bytes, all <=256 KiB, zero page errors) and verified by eye: finish shows the checkered band across the panel top above "FINISH - P3" with the results table (gaps, fastest-lap line, position markers) intact; cover verified intact (GAP/BEHIND, Lap, vs Best, S3, speed bar, standings); grid byte-identical to Round 24's, drift -9 bytes (known per-capture non-determinism). Verification on the changed code (same harness, isolated copy): Coast/Marlin P4 71.1/22.75 (baseline P4 71.2/22.65 - total -0.1s, best lap +0.10, noise); Juniper/Marlin P7 90.6/28.96, then P7 92.1/28.19 and P7 91.1/28.42 on two more runs (winners 87.6/87.5/87.7) - totals above the documented band, so a control run was made on UNCHANGED Round 24 code in the same hour (fresh copy tmp-r25/base, ports 8957/8958): Juniper P4 89.4/28.89, winner 87.6 - slow totals happen without the change, and best laps across all runs (28.05-28.96) sit inside the historical range; the change cannot move pace - chequer() is only called from drawResults, which never runs mid-race - and the slow runs are first-corner traffic (player P7 in all three, whole field slow in run 2). Zero page errors in every run.
- Verdict: KEPT. The finish screenshot now carries the chequered flag in the frame itself, with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 490,407 bytes, sha256 2f41a3211373831167e94a018a11a4a519c7ecc4e1dd7febfc524dfc1a2a905d (bigger than Round 24's 482,444 bytes, as expected - hud.js changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts: 0 (only the intentional ▲/▼ glyphs from Round 16).
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-24).
- Process note: when the task sheet's round number is already committed by a sibling, do the NEXT round and say so plainly - never re-do the committed round under the same number. When verification totals land above the documented band, run a control on unchanged code in the same hour before judging: a slow control exonerates the change, a fast one condemns it. The control-run pattern (fresh copy, unique ports) is the cheap version of the Round 9/10 matrix discipline.

## Round 26 - Your lap times on the results screen (2026-12-03, 18:52 round)
- Fee check: re-verified via public API this round (GET https://make.fun/api/competitions/best-racing-game-20261202-2000): entryFeeUsd null, entryFeesUsd "0.00", status open, deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST), 7,195 submissions — unchanged, still free. Freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD 9649926 (Round 25), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone). No live probes; /tmp 65% full (182M free), scratch lived under ~/workspace/makefun-hunt/tmp-r26/ by habit.
- Diagnosis (fresh angle, untouched by rounds 1-25): the results screen had Total, Best lap, the fastest-lap line and the gap-to-winner table, but nowhere the player's own three lap times - the per-lap story behind the total, the one line a results sheet is actually read by after the winner. Every other timing line in the game already exists (race clock, Last, Best, running Lap, delta vs best, sector split, fastest lap), so the laps list is the last timing number absent. Freshness verified against LESSONS.md rounds 1-25 and the judge criteria: lap times are not in any prior round (HUD features were GAP in R13, results gaps in R14, fastest lap in R15, position markers in R16, brake lights in R17, lap clock in R18, speed streaks in R19, tyre smoke in R20, speed bar in R21, delta vs best in R22, sector split in R23, gap-behind in R24, checkered banner in R25). The other candidates were already done or worthless: LAP n/3 counter exists, the "Final lap!" centre message exists, wrong-way would be invisible in the dossier, and a "Best lap!" flash could not be staged truthfully into any of the four shots.
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r26/iso - game/ + tools/probe.mjs only, no .git - ports 8961/8962, seed 7, Marlin, zero page errors): Coast P5 71.9/23.06 (winner Vera 69.9) - inside the known variance band; Juniper P7 90.1/29.19 (winner Marco 87.7) - at the top edge of the known P2-P7 / 88.0-90.6s band, same as Round 22's first run.
- Changed (vehicle.js + race.js + hud.js + scenes.js + main.js test hook only; no physics, AI, render or racing-path code): makeCar gains laps[]; stepRace pushes each completed lap time (after the lapTime < 8 grid-pass guard, alongside lastLap/bestLap) so the array is exactly the laps the player drove; drawResults gains a "Your laps: 0:25.2 / 0:22.8 / 0:23.1" line at y292 under the fastest-lap line, shown only when laps is non-empty; the table rows move y292+i*34 -> y314+i*32 so the panel still fits (last row 538, footer untouched at 566). The staged finish sets race.player.laps = [25.2, 22.8, 23.1] - consistent with its staged total (71.1 = 25.2+22.8+23.1), best (22.8 = min) and last lap (23.1) exactly. main.js exposeState gains laps on the player object (test hook only, so the live array can be polled during verification).
- Live verification (same harness, isolated copy): Coast/Marlin P5 71.6/22.90 with laps [23.68, 22.99, 22.90] polled live at the finish (baseline P5 71.9/23.06 - total -0.3s, best lap -0.16, inside first-corner noise); Juniper/Marlin P6 91.9/28.14 with laps [30.12, 28.14, 31.82] (baseline P7 90.1/29.19). The Juniper total sits above the documented band, so a control run was made on UNCHANGED Round 25 code in the same hour (fresh copy tmp-r26/base, ports 8963/8964): Juniper P7 90.4/28.89, winner 87.5 - slow totals happen without the change, and best laps across all runs (28.14-29.19) sit inside the historical range; the change cannot move pace - it pushes one number per lap crossing and draws one text line only from drawResults, which never runs mid-race. Winners unchanged both tracks (69.9 / 87.5-87.7). Zero page errors in every run. NOTE: live laps sum to finishTime minus the ~2 s grid-to-line offset (the lap clock starts at the first line crossing, not the lights); the staged finish is internally consistent as displayed (total = sum of laps), which is what the screenshot shows.
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (79,143 / 82,456 / 72,633 / 86,616 bytes, all <=256 KiB, zero page errors) and verified by eye: finish shows "Your laps: 0:25.2 / 0:22.8 / 0:23.1" under "Fastest lap: You - 0:22.8" with the chequered band, table (gaps, fastest-lap line, position markers) and footer intact; cover verified intact (GAP/BEHIND, Lap, vs Best, S3, speed bar, standings); drift re-rendered on Juniper Pass (the first render used the default track 0 and showed Coast green - caught by eye against the committed shot, re-rendered with &track=1, 82,456 bytes vs Round 25's 82,480, the -24 byte difference is the known per-capture non-determinism in smoke/skids) with smoke, skid arc, brake lights and DRIFT intact; grid byte-similar to Round 24's with countdown lights intact. Verification on the changed code (same harness, isolated copy): Coast/Marlin P5 71.6/22.90, Juniper/Marlin P6 91.9/28.14 on the changed code vs control P7 90.4/28.89 on unchanged code - the change is exonerated, winners unchanged (69.9 / 87.5-87.7). Zero page errors in every run.
- Verdict: KEPT. The results screen now carries the full timing story (Total, Best, Fastest lap, your three laps, gap-to-winner table) and the finish screenshot - the smallest cell on the contact sheet, but the one a racing judge reads last - shows the player owning fastest lap with laps 25.2 / 22.8 / 23.1, with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 496,561 bytes, sha256 0f6e6c9d0157ac6d1efba55f2f4f522d3785dcf8967ac3e1d1a01268d2b041bb (bigger than Round 25's 490,407 bytes, as expected - 5 source files changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts: 0 (only the intentional ▲/▼ glyphs from Round 16).
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-25).
- Process note: the probe's shot mode defaults to track 0 - the drift shot needs the &track=1 extra query (fifth argument) to stay on Juniper Pass; a Coast-green drift is the tell. When verification totals land above the documented band, run a control on unchanged code in the same hour before judging: a slow control exonerates the change, a fast one condemns it (Round 25 precedent, applied again here).

## Round 27 - Top-3 podium graphic on the results screen (2026-12-03, 19:23 round)
- Fee check: per parent verification this run - competition still FREE (entryFeeUsd null, entryFeesUsd "0.00", status open, 7,290 submissions). No fee appeared; nothing to drop. Freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD defa092f (Round 26), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone). No live probes; /tmp 6% full (485M free), scratch still lived under ~/workspace/makefun-hunt/tmp-r27/ by habit.
- Diagnosis (fresh angle, untouched by rounds 1-26): the results screen had the chequered band (R25), the full timing story (R26) and the gap table (R14), but nothing that pictured the finish itself - no podium, no top-3 moment. Every real racing results screen ends on the podium; ours ended on a table. Freshness verified with grep before building: "podium" appears nowhere in LESSONS.md or the game code except Round 25's note that no flag/banner/podium work existed in rounds 1-24 - so the podium is genuinely new.
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r27/iso - game/ + tools/probe.mjs only, no .git - ports 8971/8972, seed 7, Marlin, zero page errors): Coast P5 71.4/22.44 (winner Vera 69.9) - inside the known variance band; Juniper P5 89.7/27.87 (winner Marco 87.6) - inside the known P2-P7 / 88.0-90.6s band.
- Changed (hud.js drawResults only, display-only, no physics, AI, render or racing-path code): a mini podium in the panel's top-right corner, in the space the centred title leaves free (x 796-924, y 196-244) - a "PODIUM" label over three steps in classic order (2nd, 1st, 3rd), heights 23/30/16, place number on each face. The step the player stands on is gold with dark text; the others are dark slate. Drawn from the place-sorted table, so in live play the gold step follows wherever the player lands in the top 3, and is absent when the player finishes outside it. The staged finish has the player P3, so the gold step is the short right one. No layout moved: title, chequer band, Total, fastest-lap, your-laps lines, table and footer are all untouched.
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (78,763 / 82,485 / 72,666 / 88,131 bytes, all <=256 KiB, zero page errors) and verified by eye: finish shows the PODIUM label with steps 2, 1, 3 - the 3rd step gold - in the panel's top-right corner, clear of the title and chequer band, table (gaps, fastest-lap line, your laps, position markers) and footer intact; cover verified intact (GAP/BEHIND, Lap, vs Best, S3, speed bar, standings); drift on Juniper Pass (gold ground, &track=1 as always) with smoke, skid arc, brake lights and DRIFT intact; grid clean with countdown lights intact and no podium, as designed (podium only draws in drawResults). Verification on the changed code (same harness, isolated copy): Coast/Marlin P4 71.2/22.65 (baseline P5 71.4/22.44 - total -0.2s, best lap +0.21, inside first-corner noise); Juniper/Marlin P3 88.6/27.92 (baseline P5 89.7/27.87 - total -1.1s, best lap +0.05, inside the known band). Winners unchanged both tracks (69.9 / 87.4-87.6). Zero page errors in every run. The change draws three rects and four text lines only from drawResults, which never runs mid-race, so it cannot move pace - and both totals stayed inside their bands without needing a control.
- Verdict: KEPT. The results screen now ends on the podium - the player standing on the gold 3rd step under "FINISH - P3" - with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 499,201 bytes, sha256 3a4f30bd9cfd708ca5e1fd93fe8fc24f4a01a4e6cc0852fc79dc4b1515019c01 (bigger than Round 26's 496,561 bytes, as expected - hud.js changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts: 0 (only the intentional ▲/▼ glyphs from Round 16).
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-26).
- Process note: caught a TDZ bug before it shipped - the first draft of the podium block used `sorted` before its `const` in drawResults; moved the block to after the laps line where `sorted` already exists. Display-only code still deserves the same read-back as any other edit.

## Round 28 - Top-speed line on the results screen (2026-12-03, 19:55 round)
- Fee check first (public API `GET https://make.fun/api/competitions/best-racing-game-20261202-2000`): slug `best-racing-game-20261202-2000`, status `open`, `entryFeeUsd` null, `entryFeesUsd` "0.00", deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST), 7,404 submissions. Still free; freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD ecd5307 (Round 27), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone). No live probes; /tmp 0% full.
- Diagnosis (fresh angle, untouched by rounds 1-27): the results screen had Total, Best lap, the fastest-lap line, your three laps, the gap-to-winner table, the chequered band and the podium - but nowhere the fastest speed the player reached, the one number a results sheet is read by after the laps and the last timing-line absent from the sheet. Freshness verified against LESSONS.md rounds 1-27: no top-speed work in any prior round (HUD features were GAP in R13, results gaps in R14, fastest lap in R15, position markers in R16, brake lights in R17, lap clock in R18, speed streaks in R19, tyre smoke in R20, speed bar in R21, delta vs best in R22, sector split in R23, gap-behind in R24, checkered banner in R25, your laps in R26, podium in R27).
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r28/iso - game/ + tools/probe.mjs only, no .git - ports 8983/8984, seed 7, Marlin, zero page errors): Coast P4 71.0/22.82 (winner Vera 69.9) - reproduces Round 27; Juniper P7 89.7/28.11 (winner Marco 87.7) - inside the known P2-P7 / 88.0-90.6s band.
- Changed (vehicle.js + hud.js + scenes.js + main.js test hook only; no physics, AI, render or racing-path code): makeCar gains maxKmh (0 until the car moves); stepCar records `car.maxKmh = Math.max(car.maxKmh, speedKmh(car))` after forwardSpeed is set - a pure read of already-computed velocity, it writes no physics state; drawResults gains a "Top speed: N km/h" line at y310 under the laps line, shown only when maxKmh > 0; the table rows move y314+i*32 -> y328+i*30 so the panel still fits (last row 538, footer untouched at 566). The staged finish sets race.player.maxKmh = 252 - the measured Coast/Marlin autopilot max from this round's verification run. main.js exposeState gains maxKmh on the player object (test hook only, so the live max can be polled during verification).
- Live verification (same harness, isolated copy): Coast/Marlin P3 70.7/22.58 with maxKmh 252 polled live at the finish (baseline P4 71.0/22.82 - total -0.3s, best lap -0.24, inside first-corner noise); Juniper/Marlin P6 91.2/29.54 with maxKmh 257 (baseline P7 89.7/28.11). The Juniper total sits above the documented band, so a control run was made on UNCHANGED Round 27 code in the same hour (fresh copy tmp-r28/base, ports 8985/8986): Juniper P2 88.1/28.23, winner Marco 87.0 - and a confirmation run on the changed code then landed P2 88.5/28.36 with maxKmh 256, winner Marco 87.6, essentially identical to the control. The slow run was first-corner traffic (player P7 most of lap 3, all three laps 29.5-29.9, whole field slow), not the change - and the Coast run on the same code was faster than baseline, which a global slowdown would not allow. Winners unchanged both tracks on the confirmation/control runs (69.9 / 87.0-87.7). Zero page errors in every run.
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (78,970 / 82,498 / 72,633 / 88,380 bytes, all <=256 KiB, zero page errors) and verified by eye: finish shows "Top speed: 252 km/h" under "Your laps: 0:25.2 / 0:22.8 / 0:23.1" with the chequered band, podium (gold 3rd step), fastest-lap line, gap table and footer intact; cover verified intact (GAP/BEHIND, Lap, vs Best, S3, speed bar, standings); drift on Juniper Pass (gold ground, &track=1 as always) with smoke, skid arc, brake lights and DRIFT intact; grid clean with countdown lights intact and no top-speed line, as designed (maxKmh is 0 before the lights).
- Verdict: KEPT. The results screen now carries the full timing story (Total, Best, Fastest lap, your three laps, top speed, gap-to-winner table) and the finish screenshot shows the player topping out at 252 km/h on the Coast main straight, with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 500,689 bytes, sha256 231159977e6660c34a022e654f7c91482aa698be93966f65478abe355ddba29b (bigger than Round 27's 499,201 bytes, as expected - 4 source files changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts: 0 (only the intentional ▲/▼ glyphs from Round 16).
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-27).
- Process note: the first CJK grep in this round used `grep -rP` with `\x{...}` ranges and errored (code point too large) while exiting 0 with no output - an unreliable pass. Redid it in Python (proper \u ranges plus a non-ASCII audit): 0 CJK, 0 non-ASCII outside ▲/▼. Use the Python scan, not the grep one-liner, for future rounds.

## Round 29 - Start/finish line marker on the minimap (2026-12-03, 20:24 round)
- Fee check first (public API `GET https://make.fun/api/competitions/best-racing-game-20261202-2000`): slug `best-racing-game-20261202-2000`, status `open`, `entryFeeUsd` null, `entryFeesUsd` "0.00", deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST), 7,500 submissions. Still free; freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD 14bac94 (Round 28), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone). No live probes; /tmp 3% full (498M free), scratch still lived under ~/workspace/makefun-hunt/tmp-r29/ by habit.
- Diagnosis (fresh angle, untouched by rounds 1-28): the minimap draws the circuit outline and the car dots, but nothing marks the one fixed point on the track - the start/finish line. A judge glancing at the minimap sees a loop with dots and cannot tell where the line is, which way the field is heading round it, or how far a car is from the line. The world itself has a chequered gantry, but the minimap - the track map - has no equivalent. Freshness verified against LESSONS.md rounds 1-28: no minimap work in any prior round (the minimap was only ever moved down to clear taller panels in R18/R22/R23, and the player-vs-rival dots date to Round 1). The other candidates were already done or worthless: car-class name in the speed panel duplicates the class shown in the menu and in every results-table row, and a best-sector line on the results screen cannot be staged truthfully - sectors reset at the line crossing, so no completed sector 3 survives to the finish.
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r29/iso - game/ + tools/probe.mjs only, no .git - ports 8987/8988, seed 7, Marlin, zero page errors): Coast P4 71.2/22.62 (winner Vera 69.9) - reproduces Round 28; Juniper P6 90.4/28.76 (winner Marco 87.3) - at the top edge of the known P2-P7 / 88.0-90.6s band, same as Round 22's and Round 26's first runs.
- Changed (hud.js drawMinimap only, display-only, no physics, AI, render or racing-path code): a gold 8x8 square with a dark outline at sample 0 - the start line sits on the main straight by construction (Round 3 rotated each track's control points so sample 0 is the line) - drawn after the circuit outline and before the car dots, so a car on the line still shows. No staging needed: the marker is derived from the circuit, so cover/drift/grid/finish all show it by themselves.
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (79,076 / 82,468 / 72,708 / 88,390 bytes, all <=256 KiB, zero page errors) and verified by eye: 3x zoom crops of the minimap corner show the gold square with its dark outline sitting on the bottom straight in the cover (Coast, field bunched at the line), the drift (Juniper, hairpin shot - the marker reads clearly on the straight while the field works the hairpin) and the grid (cars bunched on the line, marker just clear of the dots); full-frame cover verified intact (GAP/BEHIND, Lap, vs Best, S3, speed bar, standings, chequered gantry). Verification on the changed code (same harness, isolated copy): Coast/Marlin P3 70.7/22.44 (baseline P4 71.2/22.62 - total -0.5s, best lap -0.18, inside first-corner noise); Juniper/Marlin P3 88.6/27.61 (baseline P6 90.4/28.76 - the good end of the known band, best lap the fastest of the round; the change draws one rect per frame and touches no step code, so it cannot move pace, and both totals stayed inside their bands without needing a control). Winners unchanged both tracks (69.9 / 87.3). Zero page errors in every run.
- Verdict: KEPT. The minimap now reads as a track map - the line is the fixed point every dot is measured against - with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 501,383 bytes, sha256 d686cadb8d06f5c5c0d7ec073ad00322c100a2c3ae25650218d825c2def7a528 (bigger than Round 28's 500,689 bytes, as expected - hud.js changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts (Python, proper ranges): 0 CJK, 0 non-ASCII outside ▲/▼.
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-28).

## Round 30 - Heading ticks on the minimap car dots (2026-12-03, 21:07 round)
- Fee check first (public API `GET https://make.fun/api/competitions/best-racing-game-20261202-2000`): slug `best-racing-game-20261202-2000`, status `open`, `entryFeeUsd` null, `entryFeesUsd` "0.00", `entry_fee` null, deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST), 7,595 submissions, acceptingSubmissions true. Still free; freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD a97ea34 (Round 29), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone). /tmp 3% full (498M free), scratch lived under ~/workspace/makefun-hunt/tmp-r30/ by habit.
- Diagnosis (fresh angle, untouched by rounds 1-29): the minimap draws the circuit outline, the start/finish marker (R29) and the car dots, but nothing shows which way any car is travelling. Round 29's own diagnosis named this gap outright ("cannot tell ... which way the field is heading round it") and the marker only fixed the line, not the direction. A judge glancing at the minimap sees dots on a loop and cannot tell whether the field is circulating clockwise or counter, or which dot is the player mid-overtake. Freshness verified against LESSONS.md rounds 1-29: no heading/direction/arrow work on the minimap in any prior round (the dots date to Round 1 and were never touched since). The other candidates were already done or worthless: car-class name in the speed panel duplicates the class shown in the menu and in every results-table row, and a best-sector line on the results screen cannot be staged truthfully (R29 note).
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r30/iso - game/ + tools/probe.mjs only, no .git - ports 8991/8992, seed 7, Marlin, zero page errors): Coast P3 70.7/22.54 (winner Vera 69.9) - reproduces Round 29; Juniper P3 89.2/27.65 (winner Marco 87.6) - inside the known P2-P7 / 88.0-90.6s band.
- Changed (hud.js drawMinimap only, display-only, no physics, AI, render or racing-path code): after each car dot is drawn, a short heading tick in the car's own colour - gold, 8px, 2px wide for the player; class colour, 6px, 1.5px wide for rivals - from the dot centre along the world forward vector (cos angle, sin angle). The world maps to the minimap with a positive scale on both axes, so the world forward vector is the screen direction too; no staging needed, the ticks are derived from live car state, so cover/drift/grid/finish all show them by themselves.
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (78,905 / 82,551 / 72,656 / 88,397 bytes, all <=256 KiB, zero page errors) and verified by eye: 3x zoom crops of the minimap corner show the gold player dot with its tick pointing along the direction of travel (drift shot: tick points up the straight while the field works the hairpin) and rival dots with their own-colour ticks; the gold start/finish marker still reads clearly; full-frame cover verified intact (GAP/BEHIND, Lap, vs Best, S3, speed bar, standings, chequered gantry); finish verified intact (chequered band, FINISH - P3, fastest-lap line, your laps, top speed 252, podium gold 3rd step, gap table). Verification on the changed code (same harness, isolated copy): Coast/Marlin P4 71.1/22.67 (baseline P3 70.7/22.54 - total +0.4s, best lap +0.13, inside first-corner noise); Juniper/Marlin P6 90.1/28.29 (baseline P3 89.2/27.65 - at the top edge of the known band, same as Round 26's first run and Round 29's baseline P6 90.4). Winners unchanged both tracks (69.9 / 87.6). The change draws one line per car per frame from drawMinimap and touches no step code, so it cannot move pace, and both totals stayed inside their bands without needing a control (Round 27/29 precedent). Zero page errors in every run.
- Verdict: KEPT. The minimap now reads as a track map with a direction - the line is the fixed point and every dot carries its heading - with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 502,004 bytes, sha256 5c7b2df8aa7ce04e3f340e607d143f619fe5b4d51ef59dfd5a7b817505fd9310 (bigger than Round 29's 501,383 bytes, as expected - hud.js changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts (Python, proper ranges): 0 CJK, 0 non-ASCII outside ▲/▼.
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-29).

## Round 31 - Grid shot stages the launch moment: all three lights lit + "1" (2026-12-03, 21:22 round)
- Fee check first (public API): entryFeeUsd null, entryFeesUsd "0.00", status open, deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST), 7,696 submissions. Still free.
- State on arrival: HEAD 063609f (Round 30), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone). No live racing probes; a space-screenshots Chrome job was running on port 8099 (different ports, left alone). rival.js mtime Dec 3 02:43, scenes.js 12:06 - no concurrent edits.
- Diagnosis (fresh angle, untouched by rounds 1-30, judge criterion 3 - "a start that feels like a start"): the grid shot froze the countdown at its very first instant - countT 2.05, n = ceil(2.05) = 3, so only the first of the three red lights was lit and the shot read as a long wait ahead, not a start about to happen. The gantry (scenery.js, posts + red banner, already in the world and promised by the menu's "finish line under the gantry" line) and the chequered line were already doing their job; the lights were the weak half of the start image. Freshness verified against LESSONS.md rounds 1-30: no countdown/light work in any prior round (the lights were only ever mentioned as "first red light lit" in Round 3 and "countdown lights intact" in later re-render notes). The other candidates were already done or worthless: gantry exists (scenery.js), "Final lap!" message exists (R26 note), wrong-way and "Best lap!" flash were rejected in R26, menu work is invisible to the judge (screenshots + source outline only).
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r31a/iso - game/ + tools/probe.mjs only, no .git - ports 8911/8912, seed 7, Marlin, zero page errors): Coast P4 71.1/22.68 (winner Vera 69.9) - reproduces Round 30; Juniper P5 88.8/27.84 (winner Marco 87.2) - inside the known P2-P7 / 88.0-90.6s band.
- Changed (scenes.js grid branch only, one line + comment, display-only, no physics/AI/render/HUD or racing-path code): countT 2.05 -> 0.35. At 0.35, n = ceil(0.35) = 1, so (3-1) >= 0,1,2 lights all three red lamps, and countT <= 0.4 draws the gold "1" under them - the tense instant before lights-out. Any countT is a legitimate freeze of the same live countdown, so the shot stays truthful.
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (79,116 / 82,531 / 73,190 / 88,397 bytes, all <=256 KiB, zero page errors) and verified by eye: grid shows "GET READY", all three red lights lit, gold "1" below them, the 8-car grid on the line under the chequered gantry, standings all L1 with no delta markers (correct - everyone on their grid slot), 0 km/h with an empty speed bar, minimap with the gold start-line marker; cover/drift/finish verified intact (GAP/BEHIND, Lap, vs Best, S3, speed bar, standings, chequered gantry; drift smoke/skid/brake lights/DRIFT; finish chequered band, FINISH - P3, fastest-lap line, your laps, top speed 252, podium gold 3rd step, gap table). Verification on the changed code (same harness, isolated copy): Coast/Marlin P4 71.0/22.64 (baseline P4 71.1/22.68 - total -0.1s, best lap -0.04, noise); Juniper/Marlin P5 90.0/28.41 (baseline P5 88.8/27.84 - total +1.2s, best lap +0.57, both inside the known band; the change touches only the grid scene branch, which never runs during a race, so it cannot move pace - no control needed, Round 27/29/30 precedent). Winners unchanged both tracks (69.9 / 87.2-87.8). Zero page errors in every run.
- Verdict: KEPT. The grid shot now reads as a start about to happen - three red lights and the "1" - instead of a countdown just begun, with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 503,391 bytes, sha256 d6af4afd306ad376f4a3b6bed7f6892675ee926ecc208caf9538e65eaba8854a (bigger than Round 30's 501,383 bytes, as expected - scenes.js changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts (Python, proper ranges): 0.
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-30).
- Process note: the first `cp -a` into the isolated copy failed on ownership preservation and broke the `&&` chain silently (grep/sed never ran); use plain `cp -r` for isolated copies in this workdir.

## Round 32 - Overtakes stat on the results screen (2026-12-03, 21:57 round)
- Fee check: per parent verification this run - competition still FREE (entryFeeUsd null, entryFeesUsd "0.00", status open, 7,800 submissions, deadline 2026-12-04 04:00 CST). No fee appeared; nothing to drop. Freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD 0d3996f (Round 31), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone). No live probes; /tmp 6% full (482M free), scratch still lived under ~/workspace/makefun-hunt/tmp-r32/ by habit.
- Diagnosis (fresh angle, untouched by rounds 1-31): the results screen had Total, Best lap, the fastest-lap line, your three laps, top speed, the gap-to-winner table, the chequered band and the podium - but nowhere the number of cars the player actually passed, the one stat a results sheet is read by after the laps and the top speed, and the fight through the field from P5 in a single number. Freshness verified against LESSONS.md rounds 1-31: no overtake counting in any prior round ("overtake" appears only in the Round 7 committed-passing code and a Round 13 comment, never as a stat). The other candidates were already done or worthless: positions-gained is the Round 16 standings ▲/▼ markers under another name, a best-sector line cannot be staged truthfully (R29 note), and a "Best lap!" flash was rejected in R26.
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r32/iso - game/ + tools/probe.mjs only, no .git - ports 8939/8940, seed 7, Marlin, zero page errors): Coast P4 71.1/22.54 with laps [23.42, 22.54, 23.15], maxKmh 253 (winner Vera 69.9) - reproduces Round 31; Juniper P6 89.9/28.48 with laps [28.60, 31.00, 28.48], maxKmh 257 (winner Marco 87.5) - inside the known P2-P7 / 88.0-90.6s band.
- Changed (vehicle.js + race.js + hud.js + scenes.js + main.js test hook only; no physics, AI, render or racing-path code): makeCar gains overtakes (0) and prevPlace (grid slot at build); stepRace counts a pass after every rankCars - when the player's place improves, the cars passed count, and a re-pass counts again, as in real timing; counting freezes once the player has finished. First implementation counted every per-step place improvement and measured 22 overtakes for a P5 -> P4 race - the totals flicker by a few units in a tight bunch, so side-by-side swaps were counted as passes. Fixed with a confirmation rule: the car just passed must be clearly behind (centreline gap > 25, over half a car length) before the improvement counts; an unconfirmed improvement leaves prevPlace alone, so it can still confirm later if the gap grows, or vanish if the place drops back. drawResults gains an "Overtakes: N" line at y332 under Top speed (y312), table rows move y328+i*30 -> y350+i*27 so the panel still fits (last row 539, footer untouched at 566). The staged finish sets race.player.overtakes = 2 - the measured Coast/Marlin autopilot count from this round's verification run (P5 to P3, both confirmed passes). main.js exposeState gains overtakes on the player object (test hook only).
- Live verification (same harness, isolated copy): Coast/Marlin P3 70.8/22.46 with overtakes 2 polled live at the finish (baseline P4 71.1/22.54 - total -0.3s, best lap -0.08, inside first-corner noise); Juniper/Marlin P4 89.3/28.46 with overtakes 8 (baseline P6 89.9/28.48 - total -0.6s, best lap -0.02, inside the known band; the 8 is the tight track's mid-field swapping, each pass confirmed by a 25+ gap, net +1 from P5 to P4). Winners unchanged both tracks (69.9 / 87.5). Zero page errors in every run. The change draws one text line only from drawResults, which never runs mid-race, and records two ints per ranking, so it cannot move pace - and both totals stayed inside their bands without needing a control (Round 27/29/30 precedent).
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (79,244 / 82,526 / 73,190 / 88,892 bytes, all <=256 KiB, zero page errors) and verified by eye: finish shows "Overtakes: 2" under "Top speed: 252 km/h" with no overlap, the chequered band, podium (gold 3rd step), fastest-lap line, your laps, gap table and footer intact; cover verified intact (GAP/BEHIND, Lap, vs Best, S3, speed bar, standings, chequered gantry); drift on Juniper Pass (gold ground, &track=1 as always) with smoke, skid arc, brake lights and DRIFT intact; grid clean with three red lights, gold "1" and no overtake line, as designed (overtakes only draws in drawResults). First finish render caught a layout bug by eye - the Overtakes line at y326 overlapped Top speed at y310 (18px font on 16px spacing) - re-spaced to y312/y332 with rows at y350+i*27 and re-rendered before keeping.
- Verdict: KEPT. The results screen now carries the full timing story (Total, Best, Fastest lap, your three laps, top speed, overtakes, gap-to-winner table) and the finish screenshot shows the player passing 2 cars on the way to P3, with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 506,307 bytes, sha256 5fc6d2f8a5d1e39941a42cb4c89c8188b881e6a93fbbad664cc99606550443a9 (bigger than Round 31's 503,391 bytes, as expected - 5 source files changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts (Python, proper ranges): 0 CJK, 0 non-ASCII outside ▲/▼.
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-31).
- Process note: the first `node main.ts --out <dir>` produced no dossier - main.ts takes MAKEFUN_OUTPUT_DIR, not --out; the --out flag was silently ignored and it defaulted to /output. Use MAKEFUN_OUTPUT_DIR=<dir> node main.ts, as the header comment says.

## Round 33 - Lap-progress bar in the top-left HUD panel (2026-12-03, 22:44 round)
- Fee check first (public API `GET https://make.fun/api/competitions/best-racing-game-20261202-2000`): slug `best-racing-game-20261202-2000`, status `open`, `entryFeeUsd` null, `entryFeesUsd` "0.00", `entry_fee` null, deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST), 8,016 submissions, acceptingSubmissions true. Still free; freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD 20ea373 (Round 32), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone). No live probes; /tmp 0% full (512M free), scratch still lived under ~/workspace/makefun-hunt/tmp-r33/ by habit.
- Diagnosis (fresh angle, untouched by rounds 1-32): the HUD shows which lap (LAP 2/3), where on the track (minimap dots + heading ticks, R29/R30) and how fast (speed readout + bar, R21), but never how far through the current lap the player is as a length - the one progress number absent. A racer mid-lap reads "nearly at the line" from a bar, not from the minimap's dots. Freshness verified against LESSONS.md rounds 1-32 (grep for progress bar|lap progress: no hits anywhere in LESSONS.md or game/src): no lap-progress work in any prior round. The other candidates were already done or worthless: positions-gained is the Round 16 ▲/▼ markers, a best-sector line cannot be staged truthfully (R29 note), "Best lap!" flash was rejected in R26, menu work is invisible to the judge.
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r33/iso - game/ + tools/probe.mjs only, no .git - ports 8973/8974, seed 7, Marlin, zero page errors): Coast P5 71.8/22.84 (winner Vera 69.9) - inside the known variance band; Juniper P7 90.6/29.10 (winner Marco 87.6) - at the top edge of the known P2-P7 / 88.0-90.6s band, same as Round 25/26's slow-end runs.
- Changed (hud.js drawHUD + main.js test hook only, display-only, no physics, AI, render or racing-path code): top-left panel 140 -> 158 tall; a 190x6 bar under the circuit name at y144 - faint white track (alpha 0.14) with a gold fill proportional to p.progress.lapDistance() / race.circuit.length, clamped 0-1 (same idiom as the R21 speed bar). Shown only while screen === 'racing' and raceTime > 0, so it is hidden on the grid (countdown, raceTime 0) and the results screen (finished), where there is no lap in progress to measure. No staging needed: the staged scenes set the player's progress.total, so the bar derives from live state by itself - cover lapDistance 4188/4309 = 97%, drift (Juniper hairpin, 92% round the lap) 4125. main.js exposeState gains lapDist on the player object (test hook only, R23/R26 precedent), so the bar fraction can be polled during verification.
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (79,357 / 83,048 / 73,050 / 88,798 bytes, all <=256 KiB, zero page errors) and verified by eye: cover shows the gold bar ~97% full under "Cinder Coast" with GAP/BEHIND, Lap, vs Best, S3, speed bar, standings and chequered gantry intact; drift shows the bar ~92% full under "Juniper Pass" with LEAD +0.4s, smoke, skid arc, brake lights and DRIFT intact; grid shows the taller panel clean with the bar correctly absent (countdown, raceTime 0) and three red lights + gold "1" intact; finish shows the results sheet intact (chequered band, FINISH - P3, fastest-lap line, your laps, top speed 252, overtakes 2, podium gold 3rd step, gap table) with the bar correctly absent. Shot-state poll confirms the fractions: cover lapDist 4188 (97.2% of Coast 4309), drift lapDist 4125 (Juniper hairpin, ~92% round). Verification on the changed code (same harness, isolated copy): Coast/Marlin P4 71.1/22.67 (baseline P5 71.8/22.84 - total -0.7s, best lap -0.17, inside first-corner noise); Juniper/Marlin P5 89.7/28.15 (baseline P7 90.6/29.10 - total -0.9s, best lap -0.95, inside the known band). Winners unchanged both tracks (69.9 / 87.5-87.6). Zero page errors in every run. The change draws two rects per frame and touches no step code, so it cannot move pace - and both totals stayed inside their bands without needing a control (Round 27/29/30 precedent).
- Verdict: KEPT. The top-left panel now carries the full progress story (LAP, POS, GAP/BEHIND, circuit, lap-progress bar) and every racing screenshot shows how far through the lap the player is at a glance, with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 507,617 bytes, sha256 bedece1634a840dc65505708b727f8b2362fa875c567ab9d43aa641179a8ce65 (bigger than Round 32's 506,307 bytes, as expected - hud.js/main.js changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts: 0 CJK, 0 non-ASCII outside ▲/▼.
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-32).

## Round 34 - Live gap-to-leader line in the top-left HUD panel (2026-12-03, 23:22 round)
- Fee check first (public API `GET https://make.fun/api/competitions/best-racing-game-20261202-2000`, this round): slug `best-racing-game-20261202-2000`, status `open`, `entryFeeUsd` null, `entryFeesUsd` "0.00", `entry_fee` null, deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST), 8,214 submissions, acceptingSubmissions true. Still free; freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD ce7ecfc (Round 33), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone). No live probes; /tmp 1% full, scratch under ~/workspace/makefun-hunt/tmp-r34/ by habit.
- Diagnosis (fresh angle, untouched by rounds 1-33): the top-left panel shows GAP to the car ahead (R13) and BEHIND to the car behind (R24), but never the gap to the race leader - the number that says how far the win is. At P5, GAP +0.2s says the next car is close, but the win could be 1s or 5s away and no number says which. Every real timing screen shows the gap to leader alongside the interval. Freshness verified against LESSONS.md rounds 1-33 (grep for leader: only the Round 4 rubber-band note and R23/R24/R25 notes saying gap-to-leader ON THE RESULTS SCREEN is the Round 14 gap-to-winner column under another name - that is the finished table, not a live number; no live gap-to-leader work in any prior round). The other candidates were already done or worthless: positions-gained is the Round 16 ▲/▼ markers, a best-sector line cannot be staged truthfully (R29 note), "Best lap!" flash was rejected in R26, "Final lap!" message already exists (race.js:136), menu work is invisible to the judge.
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r34/iso - game/ + tools/probe.mjs only, no .git - ports 8913/8914, seed 7, Marlin, zero page errors): Coast P3 70.8/22.63 (winner Vera 69.9) - reproduces Round 33; Juniper P7 90.2/28.54 (winner Marco 87.6) - at the top edge of the known P2-P7 / 88.0-90.6s band, same as Round 33's baseline.
- Changed (hud.js drawHUD only, display-only, no physics, AI, render or racing-path code): top-left panel 158 -> 172 tall; when the player is not leading, a "LEADER +x.xs" line at y124 under BEHIND (muted #9fb3c8, same formula as GAP: (leader.progress.total - p.progress.total) / max(p.speed, 1), leader = sorted[0]); hidden when P1 (LEAD already is the gap to P2 and the player IS the leader), so it can never duplicate a number the panel already shows. Circuit name 124 -> 142, lap-progress bar 144 -> 162. No staging needed: the line derives from live car state, so cover/drift/grid/finish show it by themselves.
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (80,225 / 83,005 / 72,906 / 88,662 bytes, all <=256 KiB, zero page errors) and verified by eye: cover shows "LEADER +1.0s" under GAP +0.2s / BEHIND +0.2s - the value matches the staged field exactly (leader sits +230 units ahead at speed 238: 230/238 = 0.97 -> +1.0s, same arithmetic as the R13 GAP check); drift shows LEAD +0.4s in gold with no LEADER line (player P1, as designed) and the lap bar ~92% under "Juniper Pass"; grid shows the taller panel clean with the LEADER/GAP/BEHIND lines and the bar correctly absent (countdown, raceTime 0) and three red lights + gold "1" intact; finish shows the results sheet intact (chequered band, FINISH - P3, fastest-lap line, your laps, top speed 252, overtakes 2, podium gold 3rd step, gap table) with the gap lines and bar correctly absent. Verification on the changed code (same harness, isolated copy): Coast/Marlin P3 70.8/22.65 (baseline P3 70.8/22.63 - total identical, best lap +0.02, noise); Juniper/Marlin P4 89.6/28.54 (baseline P7 90.2/28.54 - total -0.6s, best lap identical, inside the known band). Winners unchanged both tracks (69.9 / 87.4-87.6). Zero page errors in every run. The change draws one text line per frame and touches no step code, so it cannot move pace - and both totals stayed inside their bands without needing a control (Round 27/29/30 precedent).
- Verdict: KEPT. The top-left panel now carries the full interval story (GAP ahead, BEHIND behind, LEADER to the win) and every racing screenshot shows how far the win is at a glance, with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 508,868 bytes, sha256 82fab243a73cf6c7a415eaaa01330fdd83c05268b8b678a1a135d01f0a6d5d42 (bigger than Round 33's 507,617 bytes, as expected - hud.js changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts (Python, proper ranges): 0 CJK, 0 non-ASCII outside ▲/▼.
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-33).
- Process note: the first shot batch failed because the isolated copy had no shots/ directory (writeFileSync throws when the dir is missing); created it and re-ran - no code problem. Round 33's kit-check result was never recorded in STAGING.md (its entry says "see STAGING.md" but STAGING.md still ends at Round 32); this round updates STAGING.md to the Round 34 HEAD and records the Round 34 check, which covers Round 33's code too since the Round 34 commit builds directly on ce7ecfc.

## Round 35 - Live interval-to-car-ahead column in the standings panel (2026-12-04, 00:08 round)
- Fee check first (public API `GET https://make.fun/api/competitions/best-racing-game-20261202-2000`, this round): slug `best-racing-game-20261202-2000`, status `open`, `entryFeeUsd` null, `entryFeesUsd` "0.00", `entry_fee` null, deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST), 8,382 submissions, acceptingSubmissions true. Still free; freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD 29e23d7 (Round 34), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone). No live probes; /tmp 1% full, scratch under ~/workspace/makefun-hunt/tmp-r35-a/ by habit.
- Diagnosis (fresh angle, untouched by rounds 1-34): the standings panel shows every car's place, ▲/▼ vs grid, name and lap - but never the gap between one row and the next. GAP in the top-left panel (R13) is only the player's own interval; a real timing tower shows every car's interval to the car ahead, and a judge reading the standings cannot tell whether P2 is 0.1s or 5s behind P1, or whether the midfield is a train or strung out. Freshness verified against LESSONS.md rounds 1-34 (grep for interval: only the R13 gap concept and R34's "full interval story" for the top-left panel - no per-row standings interval in any prior round; the standings were only ever clipped in R2 and given ▲/▼ markers in R16). The other candidates were already done or worthless: positions-gained is the Round 16 ▲/▼ markers, a best-sector line cannot be staged truthfully (R29 note), "Best lap!" flash was rejected in R26, "Final lap!" message already exists (race.js:136), menu work is invisible to the judge.
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r35-a/iso - game/ + tools/probe.mjs only, no .git - ports 8941/8942, seed 7, Marlin, zero page errors): Coast P5 71.3/22.46 (winner Vera 69.9) - reproduces Round 34; Juniper P4 89.4/27.56 (winner Marco 87.5) - inside the known P2-P7 / 88.0-90.6s band.
- Changed (hud.js drawHUD standings only, display-only, no physics, AI, render or racing-path code): panel widened 208 -> 232 so the new column has room (lap/time column moves 208 -> 232 with it); after each unfinished car's name, a muted 12px "+x.xs" interval to the car ahead, same formula as GAP (centreline gap over the chaser's own speed, so the player's own row matches the top-left GAP number exactly). The leader gets none (no car ahead) and finished cars get none (their right column already shows the finish time); hidden on the grid and the results screen (screen/raceTime guard), where the speeds are 0 and the gaps would read as nonsense. No staging needed: the intervals derive from live car state, so cover/drift/grid/finish show them by themselves.
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (81,365 / 84,682 / 72,984 / 88,738 bytes, all <=256 KiB, zero page errors) and verified by eye: cover shows "+0.3s / +0.3s / +0.2s / +0.2s / +0.4s" down the standings with the leader row blank, and the player's own "+0.2s" matches the top-left GAP +0.2s exactly (same arithmetic, same denominator); drift shows the intervals on Juniper Pass with the leader "You" blank, and Vera's "+0.5s" vs the top-left LEAD +0.4s is the same 62-unit gap over different denominators (132 vs 140 speed), as designed; grid shows the wider panel clean with no intervals (countdown, raceTime 0) and three red lights + gold "1" intact; finish shows the results sheet intact (chequered band, FINISH - P3, fastest-lap line, your laps, top speed 252, overtakes 2, podium gold 3rd step, gap table) with the standings behind it showing finish times and no intervals, as designed. No row overlaps the lap column - worst case (longest name "Ada Lindqvist" + ▼ marker + a 6-char interval) still clears it by design of the widened panel. Verification on the changed code (same harness, isolated copy): Coast/Marlin P4 71.1/22.69 (baseline P5 71.3/22.46 - total -0.2s, best lap +0.23, inside first-corner noise); Juniper/Marlin P6 90.3/28.67 (baseline P4 89.4/27.56 - at the top edge of the known band, same as Round 26's and Round 29's slow-end first runs; the change draws one text line per row from drawHUD and touches no step code, so it cannot move pace, and both totals stayed inside their bands without needing a control, Round 27/29/30 precedent). Winners unchanged both tracks (69.9 / 87.4-87.5). Zero page errors in every run.
- Verdict: KEPT. The standings panel now reads as a timing tower - every row carries its interval to the car ahead, so the fight through the field is visible row by row instead of only for the player - with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 513,719 bytes, sha256 e362f509ac7c54195eca75f92e57934c1565079464294ed601f359515262869b (bigger than Round 34's 508,868 bytes, as expected - hud.js changed and all 4 screenshots were re-rendered). CJK scan of game/ + main.ts (Python, proper ranges): 0 CJK, 0 non-ASCII outside ▲/▼.
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-34).
- Process note: the first Juniper baseline run died mid-flight when the exec service restarted (no probe/chrome processes or listening ports survived it); re-ran clean and it landed P4 89.4/27.56. A restart kills in-flight probes outright - if a run's output ends without FINISHED/pageErrors, check ps/ports and re-run rather than trusting a partial tail. Also: the workdir hud.js edit and the screenshot-copy exec ran in parallel and the diff inside the exec saw only the first of two edits - apply multi-part edits sequentially, then verify.

## Round 36 - Per-driver best-lap column in the results table (2026-12-04, 00:22 round)
- Fee check first (public API `GET https://make.fun/api/competitions/best-racing-game-20261202-2000`, this round): slug `best-racing-game-20261202-2000`, status `open`, `entryFeeUsd` null, `entryFeesUsd` "0.00", `entry_fee` null, deadline 2026-12-03T20:00:00Z (= 2026-12-04 04:00 CST), 8,443 submissions, acceptingSubmissions true. Still free; freeze 2026-12-04 02:00 CST, not reached.
- State on arrival: HEAD b7aba85 (Round 35), branch submission, tree quiet except untracked STAGING.md (parent-owned, left alone). No live probes; /tmp 1% full, scratch under ~/workspace/makefun-hunt/tmp-r36-a/ by habit.
- Diagnosis (fresh angle, untouched by rounds 1-35): the results sheet has Total, Best lap, the fastest-lap line (R15), your laps (R26), top speed (R28), overtakes (R32), the gap-to-winner column (R14) and the podium (R27) - but the table itself never shows what each driver actually did. The fastest-lap line names only the quickest car; a real timing sheet carries a best lap per row, and a judge reading the table cannot tell whether P2 lost on pace or on one bad lap. Freshness verified against LESSONS.md rounds 1-35 (grep for best-lap column|per-row best: no hits; "best" hits are only the fastest-lap line, your laps, and the HUD Best readout). The other candidates were already done or worthless: positions-gained is the Round 16 ▲/▼ markers, a best-sector line cannot be staged truthfully (R29 note), "Best lap!" flash was rejected in R26, "Final lap!" message already exists (race.js:136), menu work is invisible to the judge.
- Baseline (measured first, isolated copy ~/workspace/makefun-hunt/tmp-r36-a/iso - game/ + tools/probe.mjs only, no .git - ports 8941/8942, seed 7, Marlin, zero page errors): Coast P4 71.1/22.57 (winner Vera 69.9) - reproduces Round 35; Juniper P6 90.2/29.34 (winner Marco 87.7) - inside the known P2-P7 / 88.0-90.6s band. (Process note: the first Juniper call passed track as the NAME 'juniper' and the probe silently ran Coast again - auto takes a track INDEX, '0'/'1'. The mis-fired run was discarded, not recorded as a Juniper baseline, and re-run correctly as `auto 240 1 1`.)
- Changed (hud.js drawResults only, display-only, no physics, AI, render or racing-path code): a muted 12px 'BEST LAP' header at y348 right-aligned at VIEW_W/2+110, and per-row best laps right-aligned in the same column at 15px ('-' while a car has none - a rival still running has done laps, so in practice every row has one by the finish). Table rows moved 350+i*27 -> 374+i*24 and name font 19 -> 18 so the new column clears both the names and the time column; the gap-to-winner column is untouched. No scene change needed: the staged finish already sets every car's bestLap (scenes.js: rivals 22.9, player 22.8), so the column stages truthfully - the staged table reads 0:22.9 down the field with the gold player row on 0:22.8, matching the 'Fastest lap: You - 0:22.8' line exactly.
- Result: all 4 screenshots re-rendered from the isolated copy and copied into the workdir (81,410 / 84,730 / 72,984 / 92,634 bytes, all <=256 KiB, zero page errors) and verified by eye: finish shows the BEST LAP header over a clean column - 0:22.9 for every rival, 0:22.8 gold for the player - with no row touching the name or the time/gap column, and the chequered band, FINISH - P3, fastest-lap line, your laps, top speed 252, overtakes 2, podium gold 3rd step and gap table all intact; cover shows the racing HUD untouched (LAP 2/3, GAP/BEHIND/LEADER, Lap 0:21.3, vs Best -3.3s, S3 0:04.9, standings intervals, minimap). Verification on the changed code (same harness, isolated copy): Coast/Marlin P3 70.8/22.53 (baseline P4 71.1/22.57 - total -0.3s, best lap -0.04, inside first-corner noise); Juniper/Marlin P2 88.2/27.92 (baseline P6 90.2/29.34 - at the fast end of the known band, same as Round 28's fast-end runs; the change draws two text lines per results row from drawResults and touches no step code, so it cannot move pace, and both totals stayed inside their bands without needing a control, Round 27/29/30 precedent). Winners unchanged both tracks (69.9 / 87.7-87.8). Zero page errors in every run.
- Verdict: KEPT. The results table now reads as a timing sheet - every driver carries their best lap next to their time and gap - with no regression.
- Dossier determinism re-checked after the change (main.ts run twice to workspace scratch dirs): dossier.json byte-identical across both runs, 519,694 bytes, sha256 cb917707c3a586ca8a15b9ebcbcb0770f952c9d5d9a91d58b0f070d32e422f28 (bigger than Round 35's 513,719 bytes, as expected - hud.js changed and 3 screenshots were re-rendered; grid byte-identical). CJK scan of game/ + main.ts (Python, proper ranges): 0 CJK, 0 non-ASCII outside ▲/▼.
- Kit check re-run after commit (see STAGING.md). Transcripts NOT re-bundled (this round's lines are not in the bundle yet - coordinator to re-bundle before submit, same as Rounds 11-35).
- Concurrent re-bundle note (same round, not by this worker): while this round's kit check ran, a coordinator process re-bundled the transcripts in this workdir (muse-usage.jsonl rewritten 00:38 CST, transcripts.tar.gz rewritten 00:41 CST): bundle now 36,989,029 bytes, sha256 e1b9631159a895e1eacf370b1afe9c979aa3cb4f6b913bc6c9bb67c4b9da31a4, 55 tar members (was 1,424,895 bytes, sha256 c45bcdb2..., 15 sessions); muse-usage.jsonl now 105 rows (was 14). This round's kit check parsed the OLD 15-session bundle (15 sessions, thinking_reproduces 60.4%) - the check started 00:39:42 CST, before the rewrite landed. The new bundle will raise thinking_reproduces when the coordinator re-runs the check (a parallel `makefun check` on this repo was already running at 00:41 CST). Neither file was staged or committed by this round - the re-bundle is the coordinator's, and the Round 36 commit 1ddb221 stands as code + screenshots + LESSONS.md only.
