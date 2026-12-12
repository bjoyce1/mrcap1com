# DJ Screw phase 2 integration boundary

This is the unmerged signature-moves draft only. No backend changes, spin requests or reward changes are included.

## Current integration points

- `signature-demo.ts`: `playWin(true)` uses `screwPreviewOutcome()` and the existing animateReels, HitShow and BigWin sequence before `ScrewTime.play`. The DJ Screw spin and quick Test DJ Screw alone pass `interactive:true`. Other artist sweeps and real gameplay remain timed.
- `signature-fixtures.ts`: six Texas Vinyl on the middle row and six Houston Skyline on the top row score two normal 750 XP lines, totaling 1,500 preview XP. Mixed nonmatching bottom fillers and no 713 bonus. Six vinyl alone score 750 under existing rules, so the extra normal line is intentional. Nothing is credited.
- `screw.ts`: cue/show retains the existing ticket guards, the >=1,000 XP trigger, song cue and 1x rate. `show` ends through `onEnd` after the deck cleanup. Real gameplay already calls it after HitShow and BigWin; retain those guards when adding a subsequent scene.
- `screw-deck.ts`: `mountDeck` returns idempotent cleanup ownership to ScrewTime. Interactive Finish mix completes the label return before `onSkip` ends the show; Escape and Skip end immediately. Use the parent's completion callback to chain a future scene rather than mounting overlapping shows.
- `screw-interaction.ts`: shared AudioContext, pointer capture, signed angle seam handling, per-disc inertia and filtered scratch pulses. The deck owns and destroys both interactions and all scratch/chop timers. No new audio files or remote scratch calls.

## 713 Pop the Trunk (phase 2, delivered)

- `fleetwood.ts` with its three plates, `slab-stage.ts`, `pop-trunk.ts`, `pop-trunk.css`: the 713 scene; the car rig and plates are owner-supplied.
- `trunk-show.ts`: `openTrunk` is the single entry for the game and the preview. It mounts the modal on the body, passes the shared audio context only while the sound switch is on, and sends `lg-music-duck` so game.ts lowers and restores the win song and the Screw song.
- `game.ts`: after HitShow and BigWin, a confirmed bonus of three or more 713s opens the scene once; its completion then starts Screw Time when that also qualifies. A spin counter, account and unmount guards void a late scene. Spin presses are ignored while it is open.
- `signature-demo.ts` and `signature-fixtures.ts`: the 713 Pop the Trunk button spins the supplied board (one 300 XP bonus) on the temporary reels, then opens the scene with preview on, which stays until Skip, Escape or Back to reels.

## Review boundary

Browser checks exercise only demo controls. No real spins or purchases. Automatic audio playback, 1x rate, chop seeks, muted playback, pointer scratch feedback, generated scratch voices, reduced motion and navigation cleanup are checked programmatically; the final sound mix still needs listening by the owner.
