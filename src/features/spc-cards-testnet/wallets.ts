import { useEffect, useState } from "react";
import type { Eip1193 } from "./guard";

export interface WalletOption { id: string; name: string; icon?: string; provider: Eip1193 }

/**
 * Finds injected browser wallets: EIP-6963 announcements first, window.ethereum as the fallback.
 * Finding a wallet asks it nothing; accounts are only requested when the tester clicks Connect.
 */
export function useWallets(): WalletOption[] {
  const [wallets, setWallets] = useState<WalletOption[]>([]);
  useEffect(() => {
    const found = new Map<string, WalletOption>();
    const publish = () => {
      const list = [...found.values()];
      const legacy = (window as any).ethereum as Eip1193 | undefined;
      if (!list.length && legacy && typeof legacy.request === "function") list.push({ id: "injected", name: "Browser wallet", provider: legacy });
      setWallets(list);
    };
    const announce = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (!detail?.provider || typeof detail.provider.request !== "function") return;
      const id = String(detail.info?.uuid ?? detail.info?.rdns ?? detail.info?.name ?? found.size);
      const icon = typeof detail.info?.icon === "string" && detail.info.icon.startsWith("data:image/") ? detail.info.icon : undefined;
      found.set(id, { id, name: String(detail.info?.name ?? "Browser wallet").slice(0, 40), icon, provider: detail.provider });
      publish();
    };
    window.addEventListener("eip6963:announceProvider", announce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    publish();
    // some wallets inject a moment after the page loads
    const late = window.setTimeout(publish, 1200);
    return () => { window.removeEventListener("eip6963:announceProvider", announce); window.clearTimeout(late); };
  }, []);
  return wallets;
}
