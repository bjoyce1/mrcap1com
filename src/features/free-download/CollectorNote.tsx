import { Diamond, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { FREE_RELEASE } from "./release";

/**
 * The secondary link to the original Sunshade + Bet On Her collectible, with the Founders Club terms
 * exactly as the owner stated them. A plain outbound link: nothing here connects or reads a wallet.
 */
export default function CollectorNote({ className }: { className?: string }) {
  return (
    <aside aria-labelledby="collector-note-title" className={cn("rounded-2xl bg-card/50 p-5 shadow-[0_4px_24px_hsl(0_0%_0%/0.3)] sm:p-6", className)}>
      <p className="text-xs font-medium uppercase tracking-[0.3em] text-[hsl(var(--accent-gold))]">For collectors</p>
      <h2 id="collector-note-title" className="mt-2 font-display text-2xl leading-tight text-foreground">
        The original Sunshade + Bet On Her NFT
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Original purchasers and direct gift recipients are lifetime Founders Club members. Anyone who buys it after
        them has Founders Club benefits for as long as they hold it.
      </p>
      <a
        href={FREE_RELEASE.nftUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-sm font-semibold text-[hsl(var(--accent-gold))] shadow-[inset_0_0_0_1px_hsl(var(--accent-gold)/0.45)] transition-colors hover:bg-[hsl(var(--accent-gold)/0.1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--accent-gold))]"
      >
        <Diamond className="h-4 w-4" aria-hidden /> View it on OpenSea
        <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
      <p className="mt-3 text-xs text-muted-foreground">Viewing needs no wallet. The free MP3 does not depend on the NFT.</p>
    </aside>
  );
}
