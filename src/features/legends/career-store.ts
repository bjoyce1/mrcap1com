// Reads a player's own saved spins and folds them into their career (career.ts). The server's spin records are the only
// source; this browser just keeps the running total and where it got to, so a return visit reads new spins only.
import { supabase } from "@/integrations/supabase/client";
import { GAME_CONFIG } from "./config";
import { emptyCareer, foldSpin, type Career, type CareerSpin } from "./career";

type Row = { created_at: string; xp: number; wins: unknown; board: unknown };
type Saved = { v: number; cursor: string | null; career: Career };
export type Page = (after: string | null, limit: number) => Promise<Row[]>;
type Store = Pick<Storage, "getItem" | "setItem">;

// Raise this when plays, goals or days are counted differently: saved totals are then rebuilt from the server.
const VERSION = 1;
export const PAGE_SIZE = 1000;
const MAX_PAGES = 40;
const keyFor = (userId: string) => `spc-legends-career:${userId}`;

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: GAME_CONFIG.timezone, year: "numeric", month: "2-digit", day: "2-digit" });
/** The Houston date a saved spin belongs to. */
export const houstonDay = (iso: string) => dayFormat.format(new Date(iso));

export function toCareerSpin(row: Row): CareerSpin {
  return {
    day: houstonDay(row.created_at),
    xp: Number(row.xp) || 0,
    wins: Array.isArray(row.wins) ? (row.wins as CareerSpin["wins"]) : [],
    board: Array.isArray(row.board) ? (row.board as string[][]) : [],
  };
}

function readSaved(store: Store | null, userId: string): Saved {
  try {
    const saved = JSON.parse(store?.getItem(keyFor(userId)) ?? "null") as Saved | null;
    if (saved?.v === VERSION && saved.career?.plays && saved.career?.days) return saved;
  } catch { /* unreadable: start again from the server */ }
  return { v: VERSION, cursor: null, career: emptyCareer() };
}

const fromServer: Page = async (after, limit) => {
  let query = supabase.from("legends_spins").select("created_at, xp, wins, board").order("created_at", { ascending: true }).limit(limit);
  if (after) query = query.gt("created_at", after);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Row[];
};

const browserStore = () => { try { return window.localStorage; } catch { return null; } };

export async function loadCareer(userId: string, page: Page = fromServer, store: Store | null = browserStore()): Promise<Career> {
  let { cursor, career } = readSaved(store, userId);
  for (let i = 0; i < MAX_PAGES; i++) {
    const rows = await page(cursor, PAGE_SIZE);
    for (const row of rows) career = foldSpin(career, toCareerSpin(row));
    if (rows.length) {
      cursor = rows[rows.length - 1].created_at;
      try { store?.setItem(keyFor(userId), JSON.stringify({ v: VERSION, cursor, career } satisfies Saved)); } catch { /* counted again next visit */ }
    }
    if (rows.length < PAGE_SIZE) break;
  }
  return career;
}
