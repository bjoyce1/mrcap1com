import { CHAIN_HEX, CHAIN_ID } from "./chain";
import { fail } from "./errors";

export interface Eip1193 {
  request(args: { method: string; params?: unknown }): Promise<unknown>;
  on?(event: string, listener: (...args: any[]) => void): void;
  removeListener?(event: string, listener: (...args: any[]) => void): void;
}

/** One exact transaction the adapter is about to hand to the wallet. Used once, then gone. */
export interface Permit { from: string; to: string | null; data: string }

export const toChainId = (value: unknown) => {
  try { return typeof value === "number" ? value : Number(BigInt(String(value))); } catch { return NaN; }
};
const same = (a: unknown, b: unknown) => typeof a === "string" && typeof b === "string" && a.toLowerCase() === b.toLowerCase();
const TX_KEYS = new Set(["from", "to", "data", "input", "value", "gas", "gasPrice", "maxFeePerGas", "maxPriorityFeePerGas", "nonce", "type", "chainId"]);
const blocked = (what: string) => Object.assign(fail("blocked", `Blocked: ${what}. This page only sends the reviewed Base Sepolia test transactions.`), { code: 4200 });

/**
 * The only door to the wallet. It lets through account and network questions, a switch to Base Sepolia,
 * and a transaction only when it is byte for byte the one the adapter just reviewed, with no ETH attached.
 * Signing requests, other networks and anything unexpected are refused before the wallet sees them.
 */
export function guardProvider(provider: Eip1193, takePermit: () => Permit | null): Eip1193 {
  const ask = (method: string, params?: unknown) => provider.request(params === undefined ? { method } : { method, params });
  return {
    async request({ method, params }) {
      const list = Array.isArray(params) ? params : [];
      switch (method) {
        case "eth_chainId":
        case "eth_accounts":
        case "eth_requestAccounts":
          return ask(method);
        case "wallet_revokePermissions":
          return ask(method, [{ eth_accounts: {} }]);
        case "wallet_switchEthereumChain":
        case "wallet_addEthereumChain":
          if (toChainId((list[0] as any)?.chainId) !== CHAIN_ID) throw blocked("a network other than Base Sepolia");
          return ask(method, [{ ...(list[0] as object), chainId: CHAIN_HEX }]);
        case "eth_sendTransaction": {
          const permit = takePermit();
          const tx = (list[0] ?? {}) as Record<string, unknown>;
          if (!permit || list.length !== 1) throw blocked("a transaction that was not reviewed");
          for (const key of Object.keys(tx)) if (tx[key] !== undefined && !TX_KEYS.has(key)) throw blocked(`an unexpected transaction field (${key})`);
          const data = tx.data ?? tx.input;
          if (tx.data !== undefined && tx.input !== undefined && !same(tx.data, tx.input)) throw blocked("conflicting transaction data");
          if (!same(tx.from, permit.from)) throw blocked("a different sending account");
          if (permit.to === null ? tx.to != null : !same(tx.to, permit.to)) throw blocked("a different destination");
          if (!same(data, permit.data)) throw blocked("different transaction data");
          if (tx.value != null && toChainId(tx.value) !== 0) throw blocked("a transaction carrying ETH");
          if (tx.chainId != null && toChainId(tx.chainId) !== CHAIN_ID) throw blocked("a network other than Base Sepolia");
          const [chain, accounts] = await Promise.all([ask("eth_chainId"), ask("eth_accounts")]);
          if (toChainId(chain) !== CHAIN_ID) throw fail("wrong-chain", "Your wallet left Base Sepolia, so nothing was sent. Switch back and try again.");
          if (!same((accounts as string[])?.[0], permit.from)) throw fail("account-changed", "Your wallet account changed, so nothing was sent. Review the purchase again.");
          return ask(method, [tx]);
        }
        default:
          throw blocked(`the wallet request ${method}`);
      }
    },
  };
}
