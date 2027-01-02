import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Download, Loader2 } from "lucide-react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { coverImg } from "@/components/music/catalog";
import { useTrackBySlug } from "@/hooks/useStreamingData";
import { call, signedUrl } from "@/features/free-download/api";
import FreeDownloadCard from "@/features/free-download/FreeDownloadCard";
import { catalogOffer } from "@/features/free-download/release";

type State = "ready" | "working" | "started" | "expired" | "limit" | "invalid" | "unavailable";

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const tokenFrom = (hash: string) => new URLSearchParams(hash.replace(/^#/, "")).get("t") ?? "";

const COPY: Record<Exclude<State, "ready" | "working">, { title: string; text: string }> = {
  started: { title: "Your download has started", text: "Check your downloads folder. On an iPhone, look in the Files app under Downloads." },
  expired: { title: "This link has expired", text: "Links work for 24 hours. Enter your email below and a fresh one is on its way." },
  limit: { title: "This link has been used up", text: "Each link works a handful of times. Enter your email below for a fresh one." },
  invalid: { title: "This link isn't valid", text: "Open the link straight from your email, or enter your email below for a new one." },
  unavailable: { title: "The download isn't available right now", text: "Nothing was used up. Try again in a few minutes." },
};

const Shell = ({ children }: { children: ReactNode }) => (
  <div className="min-h-screen bg-background text-foreground">
    <Navigation />
    <main className="mx-auto max-w-2xl px-5 pb-24 pt-28">{children}</main>
    <Footer />
  </div>
);

/**
 * Where an emailed free MP3 link lands for a catalog single. The private key rides after the #
 * so it never reaches a server log, and the server decides again whether the song is given away.
 */
export default function TrackDownload() {
  const { trackSlug = "" } = useParams<{ trackSlug: string }>();
  const { hash } = useLocation();
  const token = tokenFrom(hash);
  const { data: track, isLoading } = useTrackBySlug(trackSlug);
  const offer = catalogOffer(track);
  const [state, setState] = useState<State>(TOKEN.test(token) ? "ready" : "invalid");
  const [url, setUrl] = useState("");

  useEffect(() => {
    setState(TOKEN.test(token) ? "ready" : "invalid");
    setUrl("");
  }, [token, trackSlug]);

  const seo = (
    <SEO
      title={offer ? `Download ${offer.title} | Mr. CAP` : "Download | Mr. CAP"}
      description="Private download page for a free MP3 from Mr. CAP. Open the link from your email to download."
      canonical={`https://mrcap1.com/track/${encodeURIComponent(trackSlug)}/download`}
      noIndex
    />
  );

  if (isLoading) {
    return (
      <Shell>
        {seo}
        <p role="status" className="flex items-center justify-center gap-2 pt-10 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading...
        </p>
      </Shell>
    );
  }

  if (!offer) {
    return (
      <Shell>
        {seo}
        <section className="rounded-2xl bg-card/70 p-6 text-center shadow-[0_4px_24px_hsl(0_0%_0%/0.3)] sm:p-10">
          <h1 className="font-display text-3xl leading-tight sm:text-4xl">This download isn't available</h1>
          <p className="mt-4 text-base text-muted-foreground">There is no free MP3 at this address.</p>
          <p className="mt-6 text-sm">
            <Link to="/music" className="font-medium text-[hsl(var(--accent-gold))] underline underline-offset-4">Go to the music</Link>
          </p>
        </section>
      </Shell>
    );
  }

  const download = async () => {
    setState("working");
    const r = await call({ action: "redeem", token });
    // A link for a different song is not accepted on this song's page.
    if (r.status === 200 && typeof r.body.path === "string" && r.body.slug === offer.slug) {
      const href = signedUrl(r.body.path);
      setUrl(href);
      setState("started");
      window.location.assign(href);
      return;
    }
    setState(r.status === 410 ? "expired" : r.status === 429 ? "limit" : r.status === 404 || r.status === 200 ? "invalid" : "unavailable");
  };

  const pending = state === "ready" || state === "working";
  const needsNew = state === "expired" || state === "limit" || state === "invalid";
  const megabytes = offer.bytes ? Math.max(1, Math.round(offer.bytes / 1_000_000)) : null;
  const facts = [
    (track as any)?.producers && { role: "Producer", name: String((track as any).producers) },
    track?.isrc && { role: "ISRC", name: track.isrc },
  ].filter(Boolean) as { role: string; name: string }[];

  return (
    <Shell>
      {seo}
      <section aria-labelledby="download-title" className="rounded-2xl bg-card/70 p-6 text-center shadow-[0_4px_24px_hsl(0_0%_0%/0.3)] sm:p-10">
        <img
          {...coverImg(offer.cover, "224px")}
          alt={`${offer.title} cover art`}
          width={480}
          height={480}
          className="mx-auto h-44 w-44 rounded-lg object-cover shadow-xl shadow-black/50 sm:h-56 sm:w-56"
        />
        <p className="mt-6 text-xs font-medium uppercase tracking-[0.3em] text-[hsl(var(--accent-gold))]">Free MP3</p>
        <h1 id="download-title" className="mt-2 break-words font-display text-3xl leading-tight sm:text-4xl">
          {pending ? `${offer.title} is ready for you` : COPY[state].title}
        </h1>
        <p className="mt-1 break-words text-sm text-muted-foreground">{offer.artist}</p>

        <div role="status" aria-live="polite" className="mt-5">
          <p className="text-base text-muted-foreground">
            {pending ? `MP3${megabytes ? `, about ${megabytes} MB` : ""}. Tap the button to save it to this device.` : COPY[state].text}
          </p>
        </div>

        {pending && (
          <button
            type="button"
            onClick={download}
            disabled={state === "working"}
            className="mx-auto mt-6 flex h-12 items-center justify-center gap-2 rounded-full bg-[hsl(var(--accent-gold))] px-8 text-base font-semibold text-black shadow-lg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-70"
          >
            {state === "working" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
            {state === "working" ? "Preparing..." : "Download the MP3"}
          </button>
        )}

        {state === "started" && url && (
          <p className="mt-5 text-sm text-muted-foreground">
            Nothing happened?{" "}
            <a href={url} className="font-medium text-[hsl(var(--accent-gold))] underline underline-offset-4">
              Download it directly
            </a>{" "}
            within the next two minutes.
          </p>
        )}

        {state === "unavailable" && (
          <button type="button" onClick={() => setState("ready")} className="mx-auto mt-6 flex h-12 items-center rounded-full bg-secondary px-6 text-base font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            Try again
          </button>
        )}

        {facts.length > 0 && (
          <dl className="mx-auto mt-8 grid max-w-md grid-cols-1 gap-x-8 gap-y-3 text-left text-sm sm:grid-cols-2">
            {facts.map((c) => (
              <div key={c.role} className="min-w-0">
                <dt className="text-[11px] uppercase tracking-widest text-muted-foreground">{c.role}</dt>
                <dd className="break-words text-foreground">{c.name}</dd>
              </div>
            ))}
          </dl>
        )}

        <p className="mt-8 text-sm">
          <Link to={offer.page} className="font-medium text-[hsl(var(--accent-gold))] underline underline-offset-4">
            Back to {offer.title}
          </Link>
        </p>
      </section>

      {needsNew && <FreeDownloadCard id="new-link" heading="Get a fresh link" className="mt-8" release={offer} />}
    </Shell>
  );
}
