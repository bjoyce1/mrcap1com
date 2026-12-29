import { getAddress, isAddress, isHash, type Address, type Hex } from "viem";

// Kept apart from the offline demo's storage key on purpose: the two never read each other.
export const TESTNET_KEY = "mrcap:spc-s01-testnet:v1";

export type TxKind = "deploy" | "approve" | "mint";
export type TxStatus = "pending" | "confirmed" | "failed";
export interface TxRecord { hash: Hex; kind: TxKind; account: Address; contract?: Address; artist?: number; status: TxStatus; note?: string; at: number }
export interface Saved { contract: Address | null; txs: TxRecord[] }

export const emptySaved = (): Saved => ({ contract: null, txs: [] });
const KINDS = ["deploy", "approve", "mint"], STATES = ["pending", "confirmed", "failed"];

/** Reads the saved test contract address and transaction list, dropping anything malformed. */
export function parseSaved(raw: string | null): Saved {
  try {
    const data = JSON.parse(raw ?? "");
    const txs: TxRecord[] = [];
    for (const t of Array.isArray(data?.txs) ? data.txs : []) {
      if (!t || !isHash(t.hash) || !KINDS.includes(t.kind) || !STATES.includes(t.status) || !isAddress(t.account)) continue;
      if (t.kind !== "deploy" && !isAddress(t.contract)) continue;
      if (t.kind === "mint" && !(Number.isInteger(t.artist) && t.artist >= 1 && t.artist <= 12)) continue;
      if (txs.some((x) => x.hash === t.hash)) continue;
      txs.push({
        hash: t.hash, kind: t.kind, status: t.status, account: getAddress(t.account), at: Number(t.at) || 0,
        ...(t.contract ? { contract: getAddress(t.contract) } : {}), ...(t.kind === "mint" ? { artist: t.artist } : {}),
        ...(typeof t.note === "string" ? { note: t.note.slice(0, 240) } : {}),
      });
    }
    return { contract: isAddress(data?.contract) ? getAddress(data.contract) : null, txs: txs.slice(0, 25) };
  } catch {
    return emptySaved();
  }
}

export const upsertTx = (saved: Saved, tx: TxRecord): Saved =>
  ({ ...saved, txs: [tx, ...saved.txs.filter((t) => t.hash !== tx.hash)].slice(0, 25) });
export const settleTx = (saved: Saved, hash: Hex, status: TxStatus, note?: string): Saved =>
  ({ ...saved, txs: saved.txs.map((t) => (t.hash === hash ? { ...t, status, note } : t)) });
