# DJ Screw phase 2 integration boundary

This is the unmerged signature-moves draft only. No trunk scene, backend changes, spin requests or reward changes are included.

## Current integration points

- `signature-demo.ts`: `playWin(true)` uses `screwPreviewOutcome()` and the existing animateReels, HitShow and BigWin sequence before `ScrewTime.play`. The DJ Screw spin and quick Test DJ Screw alone pass `interactive:true`. Other artist sweeps and real gameplay remain timed.
- `signature-fixtures.ts`: six Texas Vinyl on the middle row and six Houston Skyline on the top row score two normal 750 XP lines, totaling 1,500 preview XP. Mixed nonmatching bottom fillers and no 713 bonus. Six vinyl alone score 750 under existing rules, so the extra normal line is intentional. Nothing is credited.
- `screw.ts`: cue/show retains the existing ticket guards, the >=1,000 XP trigger, song cue and 1x rate. `show` ends through `onEnd` after the deck cleanup. Real gameplay already calls it after HitShow and BigWin; retain those guards when adding a subsequent scene.
- `screw-deck.ts`: `mountDeck` returns idempotent cleanup ownership to ScrewTime. Interactive Finish mix completes the label return before `onSkip` ends the show; Escape and Skip end immediately. Use the parent's completion callback to chain a future scene rather than mounting overlapping shows.
- `screw-interaction.ts`: shared AudioContext, pointer capture, signed angle seam handling, per-disc inertia and filtered scratch pulses. The deck owns and destroys both interactions and all scratch/chop timers. No new audio files or remote scratch calls.

## Future 713 scene

Wait for owner-supplied art and code. Chain it after ScrewTime cleanup using the existing spin ticket and current player/unmount guards. Keep demo fixtures and rewards separate. Do not introduce reward scoring from visual state or use real spin actions to test the scene.

## Review boundary

Browser checks exercise only demo controls. No real spins or purchases. Automatic audio playback, 1x rate, chop seeks, muted playback, pointer scratch feedback, generated scratch voices, reduced motion and navigation cleanup are checked programmatically; the final sound mix still needs listening by the owner.
