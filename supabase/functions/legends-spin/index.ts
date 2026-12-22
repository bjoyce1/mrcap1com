import { z } from "npm:zod@3";
import { admin, corsHeaders, json, requireUser } from "../_shared/legends/http.ts";
import { createBoard, evaluateBoard, secureRandomInt } from "../_shared/legends/engine.ts";
import { BONUS_PLAY_LIVE, METER_FULL, playSpin, powerById, powerForSpin, type PowerState } from "../_shared/legends/bonus-play.ts";

const Body = z.object({
  idempotencyKey: z.string().min(8).max(100).regex(/^[A-Za-z0-9_:.-]+$/),
  // The power-up the player picked for a full meter. Only a wish: the saved meter decides (powerForSpin).
  power: z.enum(["candy", "wild-reel"]).optional(),
});
const engine = { createBoard, evaluateBoard, randomInt: secureRandomInt };

/** A spin with Bonus Play on: free spins, jackpots, the wheel and power-ups are all decided here and saved with it. */
async function bonusSpin(db: ReturnType<typeof admin>, userId: string, key: string, pick: string | undefined, guardian: boolean) {
  // Dealt again at most once, for the rare case where another tab changed the power-up in between.
  for (let attempt = 0; ; attempt++) {
    const { data: row, error: readError } = await db.from("legends_players")
      .select("power_charge, power_active, power_left").eq("user_id", userId).maybeSingle();
    if (readError) throw readError;
    const state: PowerState = { charge: row?.power_charge ?? 0, active: powerById(row?.power_active)?.id ?? null, left: row?.power_left ?? 0 };
    const { power, picked } = powerForSpin(state, pick);
    const { board, outcome } = playSpin(engine, { guardian, power });
    const { data, error } = await db.rpc("legends_commit_play", {
      _user: userId, _key: key, _board: board, _outcome: outcome,
      _power: power, _picked: picked, _lasts: powerById(power)?.spins ?? 0, _full: METER_FULL,
    });
    if (error) throw error;
    const result = data as Record<string, unknown>;
    if (result.error !== "power_changed") return result;
    if (attempt) throw new Error("power state kept changing");
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const userId = await requireUser(req);
  if (!userId) return json({ error: "Sign in required" }, 401);

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "idempotencyKey is required" }, 400);

  try {
    // Board is generated and scored on the server with crypto randomness; every Legend is on the reels.
    // A.C. Chill (Legacy Blessing) joins them only when the owner sets LEGENDS_AC_CHILL_ENABLED=true; his blessing XP is
    // part of outcome.xp and its win entry is saved with the spin, so a replayed key never pays it twice.
    const db = admin(), key = parsed.data.idempotencyKey, guardian = Deno.env.get("LEGENDS_AC_CHILL_ENABLED") === "true";
    let result: Record<string, unknown>;
    if (BONUS_PLAY_LIVE) result = await bonusSpin(db, userId, key, parsed.data.power, guardian);
    else {
      const board = createBoard(undefined, { guardian });
      const o = evaluateBoard(board);
      const outcome = { wins: o.wins, hitCells: o.hitCells, xp: o.xp, found: o.found, highest: o.highest };
      const { data, error } = await db.rpc("legends_commit_spin", { _user: userId, _key: key, _board: board, _outcome: outcome });
      if (error) throw error;
      result = data as Record<string, unknown>;
    }
    if (result.error === "cooldown") return json({ error: "cooldown" }, 429);
    if (result.error === "no_spins") return json({ error: "no_spins", balance: result.balance }, 402);
    delete result.replayed;
    return json(result);
  } catch (e) {
    console.error("legends-spin failed", e);
    return json({ error: "Spin failed, please try again" }, 500);
  }
});
