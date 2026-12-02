# TEST REPORT — EMBERKEEP (fresh-author rewrite session)

Rebuilt from scratch in this session from the design brief: no draft
source files were read or copied. All numbers below are seed 7.

## Headless simulation (Node, world + staging only)

- Staged cover scene (`?shot=play`): WAVE 4, SCORE 2190, 46 shattered,
  4 foes and 5 bolts on the frozen frame, 3 lives.
- Second fight scene (`?shot=wave2`): WAVE 4, SCORE 3240, 55 shattered.
- Game-over scene (`?shot=over`): FINAL SCORE 140, wave 2, 6 shattered,
  reason "A FROST SHARD BREACHED THE EMBER CRYSTAL".
- Autopilot, 40 s: score 1150, wave 3, 36 shattered, 3 lives kept.
- Determinism: the same seed run twice gives identical snapshots;
  the browser scenes reproduce the Node simulation exactly.

## Browser playtest (headless Chromium, puppeteer-core)

- Boot: title screen, `window.__EMBER` present, canvas live.
- Enter starts wave 1; autopilot run of 14 s reached wave 2, score
  245, 13 shattered, no lives lost.
- P pauses and resumes (state flag verified); R restarts instantly
  to wave 1, score 0.
- Zero page errors, zero console errors, zero non-local requests.

## Screenshots

Four fresh renders of this build's own code, 1280x720 JPEG, each
under 256 KiB: `1-action.jpg` (cover, wave 4 fight), `2-title.jpg`,
`3-wave2.jpg` (later wave 4 fight), `4-gameover.jpg` (final score
140, wave 2, 6 shattered, death reason shown). All visually inspected.

## Hand-in

- `node --check` passes on every file under `game/src/`.
- `main.ts` run twice with different `MAKEFUN_OUTPUT_DIR`s: outputs
  byte-identical (verified with `diff -r`), dossier.json written by
  the kit's `buildDossier`.
- `game/` holds plain files only, far under the gate caps; no
  `http(s)` references anywhere; zero CJK characters in all text
  deliverables.
