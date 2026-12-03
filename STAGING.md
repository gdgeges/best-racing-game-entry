# STAGING - best-racing-game entry (3D)

Competition: Make the best racing game
Bounty URL / About: https://make.fun/bounty/best-racing-game-20261202-2000
Slug: best-racing-game-20261202-2000
Deadline: 2026-12-04 04:00 Asia/Shanghai

## Submission form values
- Repository: gdgeges/best-racing-game-entry
- Branch: submission
- Commit: e50a045 (numbers + body-variety pass: game + screenshots;
  a follow-up commit adds this STAGING.md note only). Form should use the
  HEAD of branch submission AFTER the docs follow-up commit - read it from
  git log at staging time.
- About / website: https://make.fun/bounty/best-racing-game-20261202-2000
- Topics: makefun, racing-game, threejs, webgl, arcade-racing, browser-game
  (the literal topic `makefun` must be present - type it and press comma so
  GitHub does not autocomplete it into a different topic)
- README already carries the three live make.fun badges for
  gdgeges/best-racing-game-entry (competition badge + rank + reward, all
  linking to the bounty page).

## Repo file list (sizes in bytes)
- .makefun/owner.json - 57 - {"wallet":"CLBvuPPAWV91ZydrH6CyAtpVn7pa8ixk1GQMncTuSiCk"}
- LICENSE - 1,064 - MIT, Copyright (c) 2026 gdgeges
- README.md - 3,340
- LESSONS.md - 9,789
- main.ts - 1,506 - hand-in: copies game/ + screenshots/, writes dossier.json
- serve.ts - 1,189 - local static server on :8080
- shots.json - 183
- game/index.html - 8,535 - HUD + panels (all inline CSS), @GDGEGES credit
- game/three.min.js - 608,081 - Three.js r149, vendored (zero network at runtime)
- game/src/track.js - 17,066 - circuit, boost pads, shortcut aprons
- game/src/car.js - 17,350 - six spline-profile body styles, modelled wheels/lamps, number roundels
- game/src/scenery.js - 41,480 - world, pit lane, TV tower, fuel station, people
- game/src/game.js - 33,654 - race loop, nitro, prompts, HUD, PMREM env lighting
- screenshots/1-cover.jpg - 124,660 (cover)
- screenshots/2-coast.jpg - 102,586
- screenshots/3-drift.jpg - 103,311
- screenshots/4-finish.jpg - 143,278
- vendor/makefun-game.ts - 56,282 - competition kit library (used by main.ts)
- tools/probe.mjs - 7,777 - headless test/screenshot harness (dev only)

## Verified before staging
- Dossier build passes: `MAKEFUN_OUTPUT_DIR=out node main.ts` -> dossier.json
  with 4 images, text outline ~118.6 KB (cap 163,840), cover = 1-cover.jpg,
  every screenshot <= 262,144 B cap, game payload ~700 KB (cap 50 MB).
- Headless boot: zero console/page errors, zero external network requests.
- Full 3-lap race loop proven end-to-end on this physics core (previous
  build's autopilot race: laps counted 1->3, all rivals finished, results
  table rendered). Note: the enriched scene renders very slowly under
  SwiftShader on the shared test VM (a few frames/minute), so motion tests
  crawl there; on a real GPU the scene is light (~700 draw calls).
- All deliverable text is English only (CJK scan clean).
- Transcripts are NOT bundled here - the parent exports and bundles them
  after this build completes.

## Transcripts bundle (packaging finisher, 2026-12-04) - CURRENT
- Re-bundled after the numbers + body-variety pass at the new HEAD.
  This is the bundle to submit with.
- Bundle: transcripts.tar.gz (in this workdir)
- Size: 33,117,313 bytes
- SHA-256: 6c51afdc1bfe842d9e24d6c674a0208974d758f68b8f8159771943e8b5d9d426
- Repo HEAD bundled: 884f3d0dee53cdb9a3034634612c68911765b4f4 (branch submission)
- muse-usage.jsonl: 3 rows (builder 95711cf3-4027-424c-8457-7e6a78437104,
  model-pass 5cd521f1-a260-4a72-858e-9121eb564299, numbers/variety-pass
  5d1fbaca-8fbc-4310-bde6-33bc24be2806), exported with the kit's exact
  SELECT on agent.agent_message_token_usage JOIN agent.agents.
  NOTE: the builder's real agent id ends 4027-424c-8457-7e6a78437104; the
  id 95711cf3-9ba1-4b5d-9d4c-31b5d2d0fb0d has no session dir and no usage rows.
- Bundle route: --no-discover, --session builder + --session model-pass
  + --session numbers/variety-pass, --parent-session main chat session
  e72b7287-d7eb-4b9c-a7c4-73b60ed8b828,
  --no-family --mcp none --provider meta --effort default.
- Kit check (kit-racing-fresh): 14 passed / 0 failed (6 skipped,
  5 deferred to submission-time site checks: repo_public, repo_owner,
  repo_created_after_open, commit_in_repo, duplicate_snapshot).
  thinking_reproduces 93.3% authored (2417/2588; whole-deliverable 92.2%),
  thinking_in_window pass, thinking_revised pass, transcripts_run_record pass,
  snapshot at 884f3d0 (20 files, 1,285,707 bytes).
