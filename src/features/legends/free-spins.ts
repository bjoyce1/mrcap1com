// The Free Spins Round. The server already played every spin of it; this shows them on the real reels, one after the
// other, with a running total. Presentation only: it reads the round it is handed and never decides, credits or counts XP.
import { BONUS_RULES, JACKPOTS, WHEEL_WEDGES, type Award, type JackpotTier, type Round } from "../../../supabase/functions/_shared/legends/bonus-play";
import { anticipationReels, evaluateBoard } from "./engine";
import { animateCounter, animateReels, renderBoard, type ReelControl, type SynthSound } from "./motion";
import { blastFor } from "./blast";
import { shout } from "./blast-physics";
import "./bonus-play.css";

const RECORD = "/games/spc-legends/wheel/spc-gold-lp.webp";
/** Rounds longer than this run on turbo reels, so a jackpot's hundreds of spins keep moving. */
export const TURBO_OVER = BONUS_RULES.maxRound >= 25 ? 25 : BONUS_RULES.maxRound;
export type Phase = "intro" | "spins" | "total";

const plural = (n: number, one: string) => `${n.toLocaleString()} ${one}${n === 1 ? "" : "s"}`;
/** What to call a round: its biggest jackpot, or simply free spins, and where the spins came from. */
export function roundTitle(awards: readonly Award[]): { tier: JackpotTier | null; title: string; from: string } {
  const jackpot = awards.find((a) => a.kind === "jackpot"), tier = jackpot?.kind === "jackpot" ? jackpot.tier : null;
  const parts = awards.flatMap((a) => {
    if (a.kind === "jackpot") return [`${a.spins} for ${a.tier === "major" ? "the Legend Sweep" : a.tier === "grand" ? "6 in a row" : "5 in a row"}`];
    if (a.kind === "free-spins") return [`${a.spins} for ${a.count >= 4 ? "four or more" : "three"} 713s`];
    const wedge = WHEEL_WEDGES[a.index]; return wedge.kind === "spins" ? [`${wedge.amount} from the wheel`] : [];
  });
  return { tier, title: tier ? JACKPOTS.find((j) => j.tier === tier)!.name : "Free Spins", from: parts.join(" + ") };
}
/** How long the board rests after a free spin before the next one. */
export function restAfter({ xp, added, turbo }: { xp: number; added: number; turbo: boolean }) {
  if (added) return turbo ? 700 : 1250;
  if (turbo) return xp >= 1000 ? 420 : xp ? 200 : 90;
  return xp >= 1000 ? 1050 : xp ? 720 : 260;
}

type Options = { awards: readonly Award[]; round: Round; from: string[][]; reduced: boolean; onPhase?: (phase: Phase | null) => void; onSpin?: () => void; onLand?: (outcome: ReturnType<typeof evaluateBoard>) => void };

export class FreeSpinsShow {
  phase: Phase | null = null;
  private card = document.createElement("div"); private bar = document.createElement("div");
  private control: ReelControl = {}; private token = 0; private wake: (() => void) | null = null; private timer = 0; private jump = false;
  constructor(private board: HTMLElement, private reels: HTMLElement, private sound: SynthSound) {
    // The spin button and the result panel carry the words for assistive tech; these are the picture of them.
    this.card.className = "fs-card"; this.card.hidden = true; this.card.setAttribute("aria-hidden", "true");
    this.bar.className = "fs-bar"; this.bar.hidden = true; this.bar.setAttribute("aria-hidden", "true");
    this.bar.innerHTML = '<span class="fs-left"><b></b><i>FREE SPINS LEFT</i></span><span class="fs-xp"><i>ROUND XP</i><b>0</b></span>';
    board.append(this.card); board.before(this.bar);
    this.card.addEventListener("click", this.tapped);
  }
  private tapped = (e: Event) => { e.stopPropagation(); this.skip(); };
  /** The next step: start the round, jump to its total, or collect it. */
  skip() { if (this.phase === "spins") { this.jump = true; this.control.skip?.(); } this.wake?.(); }
  private rest(ms: number) {
    return new Promise<void>((done) => { const end = () => { clearTimeout(this.timer); this.wake = null; done(); }; this.wake = end; this.timer = window.setTimeout(end, ms); });
  }
  private enter(phase: Phase | null, onPhase?: Options["onPhase"]) { this.phase = phase; onPhase?.(phase); }
  private showCard(tier: string, parts: { title: string; count: string; unit: string; note: string }) {
    const el = this.card; el.dataset.tier = tier; el.replaceChildren();
    const disc = document.createElement("img"); disc.src = RECORD; disc.alt = ""; disc.className = "fs-disc";
    const title = document.createElement("strong"); title.className = "fs-title"; title.textContent = parts.title;
    const count = document.createElement("b"); count.className = "fs-count"; count.textContent = parts.count;
    const unit = document.createElement("span"); unit.className = "fs-unit"; unit.textContent = parts.unit;
    const note = document.createElement("span"); note.className = "fs-note"; note.textContent = parts.note;
    const face = document.createElement("div"); face.className = "fs-face"; face.append(disc, count);
    el.append(title, face, unit, note); el.hidden = false;
    return { count };
  }
  private left(n: number) { this.bar.querySelector(".fs-left b")!.textContent = n.toLocaleString(); this.bar.querySelector(".fs-left i")!.textContent = n === 1 ? "FREE SPIN LEFT" : "FREE SPINS LEFT"; }

  /** Runs the whole round and resolves when the player has collected it, or at once if it is closed. */
  async play({ awards, round, from, reduced, onPhase, onSpin, onLand }: Options): Promise<void> {
    this.close();
    const token = ++this.token, live = () => token === this.token, blast = () => (reduced ? null : blastFor(this.board));
    const { tier, title, from: why } = roundTitle(awards), xpEl = this.bar.querySelector<HTMLElement>(".fs-xp b")!;
    this.jump = false; this.enter("intro", onPhase);
    this.showCard(tier ?? "free", { title: tier ? title : "Bonus Round", count: String(round.start), unit: round.start === 1 ? "Free spin" : "Free spins", note: why });
    this.sound.stinger(tier ? 3 : 2); this.sound.feel(tier ? [60, 40, 120] : [40]);
    const loud = blast(); loud?.leave(); loud?.measure(); loud?.pop(this.card, tier === "grand" ? "#ff4fd8" : "#ffd76a", tier ? 1 : .7); loud?.shake(tier ? 1 : .6);
    await this.rest(tier ? 3600 : 2600); if (!live()) return;

    this.card.hidden = true; this.enter("spins", onPhase);
    let shown = from, pool = round.start, xp = 0; const turbo = round.spins.length > TURBO_OVER;
    this.left(pool); xpEl.textContent = "0"; this.bar.hidden = false;
    for (let i = 0; i < round.spins.length && !this.jump; i++) {
      const spin = round.spins[i], scored = evaluateBoard(spin.board), hits = scored.hitCells as string[];
      this.left(pool - i - 1); onSpin?.(); blast()?.leave();
      if (reduced) renderBoard(this.reels, spin.board, hits);
      else {
        if (!turbo) this.sound.spinStart();
        await animateReels(this.reels, shown, spin.board, { fast: turbo ? "turbo" : true, hits, anticipate: turbo ? [] : anticipationReels(spin.board).map((t: boolean) => (t ? "bonus" : false)), control: this.control, onAnticipate: () => this.sound.tease(),
          onStop: (reel) => { if (!turbo || reel === 5) this.sound.stop(reel); } });
        if (!live()) return;
        renderBoard(this.reels, spin.board, hits);
      }
      shown = spin.board; if (this.jump) break;
      onLand?.(scored);
      animateCounter(xpEl, xp, xp + spin.xp, { duration: turbo ? 160 : 420, reducedMotion: reduced }); xp += spin.xp;
      const top = [...scored.wins].filter((w) => w.type !== "multiplier").sort((a, b) => b.xp - a.xp)[0], loudly = blast();
      if (spin.added) {
        pool += spin.added; this.left(pool - i - 1); this.sound.unlock(); this.sound.bust(.8);
        this.bar.classList.remove("is-more"); requestAnimationFrame(() => this.bar.classList.add("is-more"));
        loudly?.call({ text: `+${spin.added} SPINS!`, sub: `+${spin.xp.toLocaleString()} XP` }); loudly?.shake(.7);
      } else if (top && !turbo) {
        this.sound.strike(Math.min(5, Math.floor(spin.xp / 400)));
        loudly?.call({ text: shout(top)?.text ?? `+${spin.xp.toLocaleString()} XP`, sub: `+${spin.xp.toLocaleString()} XP` });
        if (spin.xp >= 1000) { this.sound.bust(.7); loudly?.shake(.6); }
      }
      await this.rest(restAfter({ xp: spin.xp, added: spin.added, turbo }) + (reduced && !turbo ? 500 : 0)); if (!live()) return;
    }
    if (!live()) return;

    blast()?.leave(); this.bar.hidden = true; this.enter("total", onPhase);
    const { count } = this.showCard("total", { title: "Round total", count: "0", unit: "Legends XP", note: `${plural(round.spins.length, "free spin")}. Best spin ${round.best.toLocaleString()} XP.` });
    animateCounter(count, 0, round.xp, { duration: 1100, reducedMotion: reduced }); this.sound.win(true);
    const finale = blast(); finale?.measure(); finale?.pop(this.card, "#ffd76a", .9);
    await this.rest(5200); if (!live()) return;
    count.textContent = round.xp.toLocaleString(); this.close(); onPhase?.(null);
  }
  /** Everything off the reels at once. A round in progress is dropped from the screen only; its XP is already saved. */
  close() {
    this.token++; clearTimeout(this.timer); this.control.skip?.(); this.phase = null; this.card.hidden = true; this.bar.hidden = true; this.bar.classList.remove("is-more");
    const wake = this.wake; this.wake = null; wake?.();
  }
  destroy() { this.close(); this.card.remove(); this.bar.remove(); }
}
