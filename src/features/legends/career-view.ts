// Draws the career (career.ts) into the cabinet: the rank strip under the controls, today's set, the week, the gold
// records on the collection and in the spotlight, and the banner that calls out what a spin just reached.
import { ARTISTS, SYMBOL_MAP } from "./config";
import { RANKS, dailySet, emptyDay, goalsDone, legendOfTheDay, rankFor, recordFor, streakOf, weekOf, type Career, type Moment } from "./career";
import { symbolUrl } from "./motion";

const WEEK_LABEL = { set: "set complete", played: "played", missed: "not played", today: "today, not played yet" } as const;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => {
  const node = document.createElement(tag); if (cls) node.className = cls; if (text) node.textContent = text; return node;
};
const setBar = (bar: HTMLElement | null, share: number) => { if (bar) bar.style.transform = `scaleX(${Math.max(0, Math.min(1, share))})`; };

/** `career` is null while an account's saved spins are loading or could not be read. */
export function renderCareer(root: HTMLElement, { xp, career, today, account }: { xp: number; career: Career | null; today: string; account: boolean }) {
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>(`[data-lg="${id}"]`);
  const text = (id: string, value: string) => { const node = $(id); if (node && node.textContent !== value) node.textContent = value; };
  const { rank, next, progress, toGo } = rankFor(xp);
  text("rank-level", String(rank.level)); text("rank-name", rank.name);
  text("rank-next", next ? `${toGo.toLocaleString()} XP to ${next.name}` : `Top rank, ${RANKS.length} of ${RANKS.length}`);
  setBar($("rank-bar"), progress);

  const stats = career?.days[today] ?? emptyDay(), done = career ? goalsDone(today, stats) : 0, streak = career ? streakOf(career.days, today) : 0;
  text("set-count", career ? `${done} of 3` : "Loading");
  text("streak", !career ? "" : streak > 1 ? `${streak} days in a row` : streak === 1 ? "Day 1 of your streak" : "Spin to start a streak");
  root.querySelectorAll<HTMLElement>('[data-lg="set-pips"] i').forEach((pip, i) => pip.classList.toggle("is-on", i < done));

  const star = legendOfTheDay(today), image = $<HTMLImageElement>("star-img");
  if (image && image.dataset.id !== star) { image.dataset.id = star; image.src = symbolUrl(star); }
  const card = $("star-card"); if (card) card.dataset.symbolId = star;
  text("star-name", SYMBOL_MAP[star]?.name ?? "");

  $("goals")?.replaceChildren(...dailySet(today).map((goal) => {
    const value = Math.min(goal.target, goal.value(stats)), finished = value >= goal.target, row = el("li", finished ? "is-done" : "");
    const track = el("span", "career-track"), bar = el("i");
    track.setAttribute("role", "progressbar"); track.setAttribute("aria-label", goal.text);
    track.setAttribute("aria-valuemin", "0"); track.setAttribute("aria-valuemax", String(goal.target)); track.setAttribute("aria-valuenow", String(value));
    setBar(bar, value / goal.target); track.append(bar);
    row.append(el("span", "goal-text", goal.text), el("b", "goal-count", finished ? "Done" : `${value.toLocaleString()} / ${goal.target.toLocaleString()}`), track);
    return row;
  }));
  $("week")?.replaceChildren(...weekOf(career?.days ?? {}, today).map((d) => {
    const item = el("li", `is-${d.state}${d.day === today ? " is-now" : ""}`), disc = el("i"); disc.setAttribute("aria-hidden", "true");
    item.append(disc, el("span", "", d.letter)); item.setAttribute("aria-label", `${d.day}: ${WEEK_LABEL[d.state]}`);
    return item;
  }));
  text("set-note", account ? "Goals reset at midnight, Houston time. Finish all three for a gold record on your week." : "Sign in to keep your rank, streak and records. Guest progress lasts for this visit.");
}

/** Adds a found Legend's record disc and progress to its collection tile. */
export function markRecord(tile: HTMLElement, id: string, plays: number) {
  const { tier, next, progress } = recordFor(plays), disc = el("i", `rec-disc${tier ? ` is-${tier.id}` : ""}`), track = el("i", "rec-track"), bar = el("i");
  disc.setAttribute("aria-hidden", "true"); track.setAttribute("aria-hidden", "true");
  setBar(bar, progress); track.append(bar); tile.append(...(tier ? [disc] : []), track);
  tile.title += `. ${plays.toLocaleString()} play${plays === 1 ? "" : "s"}${tier ? `, ${tier.label}` : ""}${next ? `, ${next.label} at ${next.plays}` : ""}`;
}

/** The record line in the spotlight; hidden for anything that is not a Legend. */
export function renderSpotlightRecord(root: HTMLElement, id: string, career: Career | null) {
  const box = root.querySelector<HTMLElement>('[data-lg="spotlight-record"]'); if (!box) return;
  box.hidden = !career || !ARTISTS.some((a) => a.id === id); if (box.hidden) return;
  const plays = career!.plays[id] ?? 0, { tier, next, progress } = recordFor(plays), track = el("span", "career-track"), bar = el("i"), disc = el("i", `rec-disc${tier ? ` is-${tier.id}` : ""}`);
  disc.setAttribute("aria-hidden", "true"); setBar(bar, progress); track.append(bar);
  box.replaceChildren(disc, el("b", "", tier ? tier.label : "No record yet"), el("span", "rec-plays", next ? `${plays.toLocaleString()} of ${next.plays} plays to ${next.label}` : `${plays.toLocaleString()} plays`), track);
}

const KICKER: Record<Moment["kind"], string> = { rank: "New rank", record: "New record", goal: "Today's set", set: "Today's set" };
/** The banner over the crew. Moments wait their turn; it never blocks a spin. */
export class CareerBanner {
  private queue: Moment[] = []; private timer = 0; private host: HTMLElement | null;
  constructor(root: HTMLElement, private onShow: (m: Moment) => void = () => {}) { this.host = root.querySelector('[data-lg="career-banner"]'); }
  add(moments: Moment[]) { this.queue.push(...moments.slice(0, 4)); if (!this.timer) this.next(); }
  private next() {
    const m = this.queue.shift(), host = this.host; this.timer = 0;
    if (!host) return;
    if (!m) { host.classList.remove("is-open"); return; }
    const disc = el("i", `rec-disc is-${m.tier ?? (m.kind === "goal" ? "silver" : "gold")}`); disc.setAttribute("aria-hidden", "true");
    const copy = el("span", "cb-copy"); copy.append(el("small", "", KICKER[m.kind]), el("b", "", m.title), el("span", "", m.detail));
    host.replaceChildren(disc, copy); host.classList.remove("is-open");
    requestAnimationFrame(() => requestAnimationFrame(() => host.classList.add("is-open")));
    this.onShow(m);
    this.timer = window.setTimeout(() => this.next(), m.kind === "goal" ? 2400 : 3400);
  }
  destroy() { clearTimeout(this.timer); this.queue = []; this.host?.replaceChildren(); }
}
