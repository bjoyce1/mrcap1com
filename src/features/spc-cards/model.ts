// SPC Legends Series 01 preview storefront: demo rules only.
// Nothing here talks to a wallet, a payment service, analytics or the backend.

export const EDITION_SIZE = 87;
export const PRICE_LABEL = "19.87 USDC";
export const NETWORK = "Base";
export const STORAGE_KEY = "mrcap:spc-s01-preview:v1";
export const STORE_PATH = "/nft/spc-legends";

/** Roster in the supplied order; the index sets the card ID, the artwork files and the token number. */
export const ARTISTS = [
  "Mr. CAP", "K-Rino", "K-Water", "Point Blank", "Klondike Kat", "Cl’Che’",
  "Murder One", "Rapper K", "Dope-E", "Ganxsta NIP", "Komodo DBX", "PSK-13",
] as const;

/** One demo copy: zero-based artist index and its edition number, 1 to 87. */
export interface Copy { i: number; s: number }
export interface DemoState { items: Copy[] }

export const two = (n: number) => String(n).padStart(2, "0");
export const cardId = (i: number) => `SPC-S01-${String(i + 1).padStart(3, "0")}`;
export const editionLabel = (s: number) => `${two(s)}/${EDITION_SIZE}`;
/** token = (one-based artist index - 1) * 87 + serial */
export const tokenNumber = (copy: Copy) => copy.i * EDITION_SIZE + copy.s;
export const frontUrl = (i: number) => `/nft/spc-legends/cards/${two(i + 1)}-front.webp`;
export const backUrl = (i: number) => `/nft/spc-legends/cards/${two(i + 1)}-back.webp`;

export const emptyState = (): DemoState => ({ items: [] });
export const countFor = (state: DemoState, i: number) => state.items.reduce((n, c) => n + (c.i === i ? 1 : 0), 0);
export const remaining = (state: DemoState, i: number) => EDITION_SIZE - countFor(state, i);
export const soldOut = (state: DemoState, i: number) => countFor(state, i) >= EDITION_SIZE;
/** The edition the next demo copy of this artist would get; null once all 87 are gone. */
export const nextSerial = (state: DemoState, i: number) => (soldOut(state, i) ? null : countFor(state, i) + 1);
/** Distinct artists collected, out of 12. Repeats never raise it. */
export const distinctArtists = (state: DemoState) => new Set(state.items.map((c) => c.i)).size;

/** Adds one demo copy, newest first. A sold-out or unknown artist changes nothing. */
export function purchase(state: DemoState, i: number): { state: DemoState; copy: Copy | null } {
  const s = Number.isInteger(i) && i >= 0 && i < ARTISTS.length ? nextSerial(state, i) : null;
  if (s === null) return { state, copy: null };
  const copy = { i, s };
  return { state: { items: [copy, ...state.items] }, copy };
}

/** Reads saved demo copies, dropping anything that is not a valid, unique edition. */
export function parseState(raw: string | null): DemoState {
  try {
    const items = (JSON.parse(raw ?? "") as DemoState).items;
    if (!Array.isArray(items)) return emptyState();
    const seen = new Set<number>();
    const clean: Copy[] = [];
    for (const c of items) {
      if (!c || !Number.isInteger(c.i) || !Number.isInteger(c.s)) continue;
      if (c.i < 0 || c.i >= ARTISTS.length || c.s < 1 || c.s > EDITION_SIZE) continue;
      const token = tokenNumber(c);
      if (seen.has(token)) continue;
      seen.add(token);
      clean.push({ i: c.i, s: c.s });
    }
    // editions are handed out in order, so a saved set with gaps is not a real demo history
    for (let i = 0; i < ARTISTS.length; i++) {
      const serials = clean.filter((c) => c.i === i).map((c) => c.s).sort((a, b) => a - b);
      if (serials.some((s, n) => s !== n + 1)) return emptyState();
    }
    return { items: clean };
  } catch {
    return emptyState();
  }
}
