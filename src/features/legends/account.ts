// Talks to the SPC Legends backend: the player's row, recent spins, server spins and spin pack checkout.
// Every outcome and balance comes from the server; the browser only animates what it is told.
import { supabase } from "@/integrations/supabase/client";
import { balanceFromRow, type Balance, type PlayerRow } from "./balance";
import { BONUS_PLAY_LIVE, powerById, type BonusOutcome, type PowerId, type PowerState } from "../../../supabase/functions/_shared/legends/bonus-play";
import { ownedLegends } from "../../../supabase/functions/_shared/legends/reel-access";

export type Profile = { xp: number; best: number; totalSpins: number; collection: string[]; badges: string[]; lastBoard: string[][] | null; balance: Balance; /** The power-up meter; null while Bonus Play is off. */ power: PowerState | null };
export type HistoryItem = { xp: number; wins: { type: string; count?: number; symbol?: string | null; multiplier?: number; wildMultiplier?: number; tier?: string; swept?: string[] }[] };
export type SpinWin = { type: string; payline?: number; count?: number; symbol?: string; multiplier?: number; wildMultiplier?: number; guardian?: string; tier?: string; swept?: string[]; xp: number; cells: string[] };
export type SpinResult = {
  board: string[][];
  outcome: { wins: SpinWin[]; hitCells: string[]; xp: number; found: string[]; highest: number; multiplier?: number; /** The reel a Wild Reel power-up turned wild. */ wildReel?: number; /** The wheel, jackpots and Free Spins Round this spin won, already played and credited by the server. */ bonus?: BonusOutcome };
  newCharacters: string[];
  source: "welcome" | "daily" | "paid";
  balance: Balance;
  /** The meter after this spin, while Bonus Play is on. */
  power?: PowerState;
};
type Failure<E extends string> = { error: E; balance?: Balance };

/** Read the error body of a non-2xx edge function response. */
async function failure(error: unknown): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = (error as { context?: Response })?.context;
  if (!(response instanceof Response)) return { status: 0, body: {} };
  return { status: response.status, body: await response.json().catch(() => ({})) };
}

const PLAYER_COLUMNS = "welcome_left, paid_spins, spins_today, day, xp, best, total_spins, collection, unlocks, badges, last_board" as const;
/** The meter's columns arrive with migration 0012, so they are read only once Bonus Play is live. */
async function loadPower(userId: string): Promise<PowerState | null> {
  if (!BONUS_PLAY_LIVE) return null;
  const { data, error } = await supabase.from("legends_players").select("power_charge, power_active, power_left").eq("user_id", userId).maybeSingle()
    .overrideTypes<{ power_charge: number; power_active: string | null; power_left: number } | null, { merge: false }>();
  if (error) throw error;
  return { charge: data?.power_charge ?? 0, active: powerById(data?.power_active)?.id ?? null, left: data?.power_left ?? 0 };
}

export async function loadProfile(userId: string): Promise<Profile> {
  const [{ data, error }, power] = await Promise.all([
    supabase.from("legends_players").select(PLAYER_COLUMNS).eq("user_id", userId).maybeSingle(),
    loadPower(userId),
  ]);
  if (error) throw error;
  return {
    xp: Number(data?.xp ?? 0),
    best: data?.best ?? 0,
    totalSpins: data?.total_spins ?? 0,
    collection: ownedLegends(data ?? {}),
    badges: data?.badges ?? [],
    lastBoard: (data?.last_board as string[][] | null) ?? null,
    balance: balanceFromRow(data as PlayerRow),
    power,
  };
}

/** Artists this player has swept (same artist on all six reels), read from their own spin records. */
export async function loadSweeps(): Promise<string[]> {
  // A sweep on the reels, or one inside a Free Spins Round (its Legends are listed in `swept`).
  const having = (part: object) => supabase.from("legends_spins").select("wins").filter("wins", "cs", JSON.stringify([part]));
  const [reels, rounds] = await Promise.all([having({ type: "sweep" }), having({ swept: [] })]);
  if (reels.error ?? rounds.error) throw reels.error ?? rounds.error;
  const swept = [...(reels.data ?? []), ...(rounds.data ?? [])].flatMap((row) => ((row.wins as HistoryItem["wins"]) ?? []).flatMap((w) => (w.type === "sweep" ? [w.symbol as string] : w.swept ?? [])));
  return [...new Set(swept)];
}

/** True once this player has had A.C. Chill's Legacy Blessing: it unlocks his memorial card. */
export async function loadBlessed(): Promise<boolean> {
  const { data, error } = await supabase.from("legends_spins").select("id").filter("wins", "cs", JSON.stringify([{ type: "legacy_blessing" }])).limit(1);
  if (error) throw error;
  return (data ?? []).length > 0;
}

export async function loadHistory(): Promise<HistoryItem[]> {
  const { data, error } = await supabase.from("legends_spins").select("xp, wins").order("created_at", { ascending: false }).limit(6);
  if (error) throw error;
  return (data ?? []).map((row) => ({ xp: row.xp, wins: (row.wins as HistoryItem["wins"]) ?? [] }));
}

/** One spin, decided on the server. Retrying with the same key never spends a second spin. `power` is the power-up the
 * player picked for a full meter; the server checks it against the saved one. */
export async function requestSpin(idempotencyKey: string, power: PowerId | null = null): Promise<SpinResult | Failure<"cooldown" | "no_spins" | "signed_out" | "failed">> {
  const { data, error } = await supabase.functions.invoke("legends-spin", { body: { idempotencyKey, ...(power ? { power } : {}) } });
  if (!error) return data as SpinResult;
  const { status, body } = await failure(error);
  if (status === 429) return { error: "cooldown" };
  if (status === 402) return { error: "no_spins", balance: body.balance as Balance };
  if (status === 401) return { error: "signed_out" };
  // Keep diagnostic status without exposing the server body, player ID, or credentials.
  console.warn("Legends spin not confirmed", { status: status || "transport" });
  return { error: "failed" };
}

/** Opens a PayPal order for one spin pack (an id from packs.ts); the server sets its price and spins. */
export async function startCheckout(pack: string): Promise<{ orderID: string } | Failure<"not_on_sale" | "signed_out" | "cap" | "failed">> {
  const { data, error } = await supabase.functions.invoke("legends-spins-checkout", { body: { pack } });
  if (!error) return data as { orderID: string };
  const { status } = await failure(error);
  if (status === 503) return { error: "not_on_sale" };
  if (status === 401) return { error: "signed_out" };
  if (status === 429) return { error: "cap" };
  return { error: "failed" };
}

/** Captures an approved pack order; the server verifies it and adds 25 paid spins once. */
export async function capturePack(orderID: string): Promise<{ balance: Balance } | Failure<"not_completed" | "failed">> {
  const { data, error } = await supabase.functions.invoke("legends-spins-capture", { body: { orderID } });
  if (!error) return data as { balance: Balance };
  const { status } = await failure(error);
  return { error: status === 402 || status === 409 ? "not_completed" : "failed" };
}

/** The site's configured PayPal client ID, so buttons approve orders on the same account. */
export async function paypalClientId(): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke("paypal-checkout?action=client-id");
  const clientId = (data as { clientId?: string })?.clientId;
  return error || !clientId || clientId === "sb" ? null : clientId;
}
