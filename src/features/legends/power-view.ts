// The power-up strip under the controls: the meter, the two power-ups to pick from, and what is running now.
import { METER_FULL, POWERS, powerById, type PowerId, type PowerState } from "../../../supabase/functions/_shared/legends/bonus-play";

export type PowerView = { title: string; note: string; share: number; mode: "charging" | "ready" | "running" };
export function powerView(state: PowerState, armed: PowerId | null): PowerView {
  const running = state.left > 0 ? powerById(state.active) : null;
  if (running) return { mode: "running", title: running.name, note: `${running.text}. ${state.left} spin${state.left === 1 ? "" : "s"} left.`, share: state.left / running.spins };
  if (state.charge >= METER_FULL) {
    const chosen = powerById(armed);
    return { mode: "ready", title: chosen ? `${chosen.name} is ready` : "Pick a power-up", note: chosen ? "It starts on your next spin." : "Your meter is full.", share: 1 };
  }
  const togo = METER_FULL - state.charge;
  return { mode: "charging", title: "Power-up meter", note: `${togo} more spin${togo === 1 ? "" : "s"} to fill it.`, share: state.charge / METER_FULL };
}

/** `state` is null for players without a meter (guests) and while an account loads. */
export function renderPower(root: HTMLElement, state: PowerState | null, armed: PowerId | null, locked: boolean) {
  const strip = root.querySelector<HTMLElement>('[data-lg="power"]'); if (!strip) return;
  strip.hidden = !state; if (!state) { delete root.dataset.lgPower; return; }
  const view = powerView(state, armed), text = (id: string, value: string) => { const el = strip.querySelector(`[data-lg="${id}"]`); if (el && el.textContent !== value) el.textContent = value; };
  strip.dataset.mode = view.mode; text("power-title", view.title); text("power-note", view.note);
  const bar = strip.querySelector<HTMLElement>('[data-lg="power-bar"]'); if (bar) bar.style.transform = `scaleX(${view.share})`;
  if (view.mode === "running" && state.active) root.dataset.lgPower = state.active; else delete root.dataset.lgPower;
  strip.querySelectorAll<HTMLButtonElement>("[data-power]").forEach((button) => {
    button.disabled = view.mode !== "ready" || locked; button.setAttribute("aria-pressed", String(armed === button.dataset.power && view.mode === "ready"));
  });
}
export const POWER_PICKS = POWERS;
