import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { ARTISTS } from "./config";
import { VAULT, coinsFor, isOwned, vaultSongUrl } from "./vault";

describe("Legends Vault", () => {
  it("allows every cash catalog item, including PSK-13 at 99 cents, in the current purchase constraint", () => {
    const folder = new URL("../../../drizzle/migrations/", import.meta.url);
    let allowed: string[] = [];
    for (const file of readdirSync(folder).filter((name) => name.endsWith(".sql")).sort()) {
      const sql = readFileSync(new URL(file, folder), "utf8");
      for (const match of sql.matchAll(/(?:item_id text NOT NULL|ADD CONSTRAINT legends_vault_purchases_item_id_check)\s+CHECK\s*\(\s*item_id IN\s*\(([^)]+)\)/g)) {
        allowed = Array.from(match[1].matchAll(/'([^']+)'/g), (value) => value[1]);
      }
    }
    expect(allowed.sort()).toEqual(VAULT.filter((item) => item.priceCents).map((item) => item.id).sort());
    expect(allowed).toContain("legend-psk-13");
    expect(VAULT.find((item) => item.id === "legend-psk-13")?.priceCents).toBe(99);
  });
  it("spending coins never lowers XP: coins are XP minus spent, floored at 0", () => {
    expect(coinsFor(5000, 2000)).toBe(3000);
    expect(coinsFor(100, 500)).toBe(0);
  });
  it("offers every Legend at $0.99 USD", () => {
    const legends = VAULT.filter((i) => i.kind === "legend");
    expect(legends.map((i) => i.artist).sort()).toEqual(ARTISTS.map((a) => a.id).sort());
    expect(legends.map((i) => i.priceCents)).toEqual(ARTISTS.map(() => 99));
  });
  it("prices every skin at $0.99 USD", () => {
    expect(VAULT.filter((i) => i.kind === "skin").map((i) => i.priceCents)).toEqual([99, 99, 99]);
  });
  it("prices every title at $0.99 USD", () => {
    expect(VAULT.filter((i) => i.kind === "title").map((i) => i.priceCents)).toEqual([99, 99, 99, 99]);
  });
  it("keeps songs purchasable with earned coins", () => {
    for (const item of VAULT.filter((i) => i.kind === "song")) {
      expect(item.priceCents).toBeUndefined();
      expect(item.cost).toBe(1500);
    }
  });
  it("never sells spins", () => {
    expect(VAULT.some((i) => /spin/i.test(i.id))).toBe(false);
  });
  it("treats a Legend already found on the reels as owned", () => {
    const item = VAULT.find((i) => i.artist === ARTISTS[0].id);
    if (!item) throw new Error("Missing Legend");
    expect(isOwned(item, { unlocks: [], collection: [ARTISTS[0].id] })).toBe(true);
    expect(isOwned(item, { unlocks: [], collection: [] })).toBe(false);
  });
  it("every song unlock plays a real album file", () => {
    for (const s of VAULT.filter((i) => i.kind === "song")) expect(vaultSongUrl(s.name)).toMatch(/\.mp3$/);
  });
  it("has unique ids", () => {
    expect(new Set(VAULT.map((i) => i.id)).size).toBe(VAULT.length);
  });
});
