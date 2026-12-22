import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ARTISTS } from "./config";
import manifest from "./layers.json";
import { layersFor, layersReady, layerTextures, preloadLayers } from "./layers";
import { symbolUrl } from "./motion";

describe("Legend layers", () => {
  it("are cut from every Legend's current portrait", () => {
    // Fails after a portrait changes in Lovable: run `py -3 scripts/legends-layers.py <id>` to cut new layers.
    for (const a of ARTISTS) expect(layersFor(a.id), a.id).not.toBeNull();
  });

  it("cut Mr. CAP from the tile the reels show", () => {
    // His tile lives in the repo, so its hash names his layers. After replacing it: py -3 scripts/legends-layers.py mr-cap
    const hash = createHash("sha256").update(readFileSync(`public${symbolUrl("mr-cap")}`)).digest("hex").slice(0, 8);
    expect(layersFor("mr-cap")?.char).toContain(`/mr-cap.${hash}.`);
  });

  it("ship all four images for each Legend", () => {
    // A layer is either a file in the Legend's folder or, when the manifest overrides it, a hosted asset.
    const hosted = /^\/__l5e\/assets-v1\/[0-9a-f-]{36}\/[\w.-]+\.webp$/;
    expect(Object.keys(manifest).sort()).toEqual(ARTISTS.map((a) => a.id).sort());
    for (const [id, e] of Object.entries(manifest) as [string, Record<string, unknown>][]) {
      const layers = layersFor(id) as unknown as Record<string, string>;
      for (const f of ["rest", "bg", "char", "plate"]) {
        const override = e[f];
        if (typeof override === "string") {
          expect(override, `${id}/${f}`).toMatch(hosted);
          expect(layers[f], `${id}/${f}`).toBe(override);
        } else {
          const local = `/games/spc-legends/layers/${e.dir}/${f}.webp`;
          expect(layers[f], `${id}/${f}`).toBe(local);
          expect(existsSync(`public${local}`), `${e.dir}/${f}`).toBe(true);
        }
      }
    }
  });

  it("point the caricature trio's card and all four layers at the stored artwork", () => {
    // Rapper K, PSK-13 and Komodo DBX were cut from one approved sheet: the card, the resting layer and the moving
    // layers must all name the real stored files, so no older face can sit behind the new one.
    const pointer = (file: string) => JSON.parse(readFileSync(`src/assets/legends/${file}`, "utf8")) as { url: string; asset_id: string };
    for (const id of ["rapper-k", "psk-13", "komodo-dbx"]) {
      const card = pointer(`${id}-portrait.webp.asset.json`), layers = layersFor(id);
      expect((manifest as Record<string, { asset: string }>)[id].asset, id).toBe(card.asset_id);
      expect(layers?.rest, id).toBe(card.url);
      expect(symbolUrl(id), id).toBe(card.url);
      for (const f of ["bg", "char", "plate"] as const) expect(layers?.[f], `${id}/${f}`).toBe(pointer(`layers/${id}-caricature-${f}.webp.asset.json`).url);
      expect(existsSync(`src/assets/legends/${id}-portrait.png.asset.json`), id).toBe(false);
    }
  });

  it("are skipped when the portrait no longer matches", () => {
    const entries = { "k-rino": { asset: "old", dir: "k-rino.old", slam: true, split: 0.7 } };
    expect(layersFor("k-rino", entries, new Map([["k-rino", "new"]]))).toBeNull();
    expect(layersFor("k-rino", entries, new Map([["k-rino", "old"]]))).toEqual({
      rest: "/games/spc-legends/layers/k-rino.old/rest.webp",
      bg: "/games/spc-legends/layers/k-rino.old/bg.webp",
      char: "/games/spc-legends/layers/k-rino.old/char.webp",
      plate: "/games/spc-legends/layers/k-rino.old/plate.webp",
      slam: true,
      split: 0.7,
    });
  });

  it("place the plate's top where the character is cut", () => {
    for (const e of Object.values(manifest)) {
      expect(e.split).toBeGreaterThan(0.6);
      expect(e.split).toBeLessThan(0.9);
    }
  });

  describe("decoded textures", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("are kept per Legend and reused for every later win", async () => {
      let created = 0;
      vi.stubGlobal("Image", class { src = ""; constructor() { created++; } decode() { return Promise.resolve(); } });
      expect(layerTextures("mr-cap")).toBeNull();
      preloadLayers(["mr-cap", "mr-cap"]);
      await new Promise((done) => setTimeout(done));
      const first = layerTextures("mr-cap"), l = layersFor("mr-cap");
      expect(created).toBe(4);
      expect({ rest: first.rest.src, bg: first.bg.src, char: first.char.src, plate: first.plate.src })
        .toEqual({ rest: l.rest, bg: l.bg, char: l.char, plate: l.plate });
      // A repeat win must get the same decoded images, with nothing new to decode.
      preloadLayers(["mr-cap"]);
      expect(layerTextures("mr-cap")).toBe(first);
      expect(created).toBe(4);
      expect(layersReady("mr-cap")).toEqual(l);
    });

    it("are withheld when decoding fails or the symbol has no layers", async () => {
      vi.stubGlobal("Image", class { src = ""; decode() { return Promise.reject(new Error("decode")); } });
      preloadLayers(["k-water", "mic"]);
      await new Promise((done) => setTimeout(done));
      expect(layerTextures("k-water")).toBeNull();
      expect(layersReady("k-water")).toBeNull();
      expect(layerTextures("mic")).toBeNull();
    });
  });
});
