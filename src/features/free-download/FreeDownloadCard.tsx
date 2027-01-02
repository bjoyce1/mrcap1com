import { useEffect, useId, useState, type FormEvent } from "react";
import { Check, Loader2, Mail, ShieldCheck } from "lucide-react";
import { coverImg } from "@/components/music/catalog";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { EMAIL, call } from "./api";
import { BET_ON_HER_OFFER, type FreeOffer } from "./release";

type Offer = "checking" | "open" | "closed";
type Status = "idle" | "sending" | "sent" | "error";

const MESSAGES: Record<string, string> = {
  invalid_email: "Enter a valid email address.",
  invalid_request: "Enter a valid email address.",
  undeliverable: "We can't send to that address. Try a different email.",
  not_ready: "The free download isn't open yet. Check back soon.",
  delivery_unavailable: "We couldn't send the email just now. Try again in a few minutes.",
};
const FALLBACK = "That didn't go through. Try again in a moment.";

const CHECKS: [string, string][] = [
  ["file_stored", "Approved MP3 is in private storage"],
  ["file_matches_approved_copy", "Stored file matches the approved copy exactly"],
  ["signup_records", "Signup records are reachable"],
  ["email_sending", "Email sending is set up"],
];

/** Admins only: what still has to be in place before fans can use the offer. */
function OwnerCheck({ slug }: { slug: string }) {
  const { isAdmin, session } = useAuth();
  const [checks, setChecks] = useState<Record<string, boolean> | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!isAdmin || !session) return null;

  const run = async () => {
    setBusy(true);
    setFailed(false);
    const r = await call({ action: "readiness", slug }, session.access_token);
    setBusy(false);
    if (r.status === 200 && r.body.checks) setChecks(r.body.checks);
    else setFailed(true);
  };

  return (
    <div className="mt-6 rounded-xl bg-background/60 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-medium text-foreground">
          <ShieldCheck className="h-4 w-4 text-[hsl(var(--accent-gold))]" aria-hidden /> Owner setup check
        </p>
        <button
          type="button"
          onClick={run}
          disabled={busy}
          className="min-h-[44px] rounded-full bg-secondary px-4 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-70"
        >
          {busy ? "Checking..." : "Run check"}
        </button>
      </div>
      <p className="mt-1 text-muted-foreground">Only administrators see this box.</p>
      {failed && <p role="alert" className="mt-3 text-destructive">The check could not run. Try again.</p>}
      {checks && (
        <ul className="mt-3 space-y-1.5" aria-label="Setup checks">
          {CHECKS.map(([key, label]) => (
            <li key={key} className="flex items-start gap-2">
              <span className={cn("font-semibold", checks[key] ? "text-[hsl(var(--accent-gold))]" : "text-destructive")}>{checks[key] ? "Ready" : "Missing"}</span>
              <span className="text-foreground">{label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * The free MP3 offer: an email in, a private download link out. The form only shows once the server
 * says the approved file and email sending are both in place, so nobody signs up for nothing.
 */
export default function FreeDownloadCard({ id = "free-download", className, heading = "Get the MP3 free", release = BET_ON_HER_OFFER }: { id?: string; className?: string; heading?: string; release?: FreeOffer }) {
  const [offer, setOffer] = useState<Offer>("checking");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const emailId = useId();
  const consentId = useId();
  const noteId = useId();
  const titleId = `${id}-title`;

  useEffect(() => {
    let live = true;
    setOffer("checking");
    setStatus("idle");
    call({ action: "status", slug: release.slug }).then((r) => {
      if (live) setOffer(r.status === 200 && r.body.ready === true ? "open" : "closed");
    });
    return () => {
      live = false;
    };
  }, [release.slug]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    if (!EMAIL.test(address) || address.length > 254) {
      setStatus("error");
      setMessage(MESSAGES.invalid_email);
      return;
    }
    setStatus("sending");
    const r = await call({ action: "request", slug: release.slug, email: address, marketingConsent: consent, website });
    if (r.status === 200 && r.body.ok === true) {
      setStatus("sent");
      return;
    }
    if (r.body.error === "not_ready") setOffer("closed");
    setStatus("error");
    setMessage(MESSAGES[r.body.error] ?? FALLBACK);
  };

  return (
    <aside id={id} aria-labelledby={titleId} className={cn("scroll-mt-28 rounded-2xl bg-card/70 p-5 shadow-[0_4px_24px_hsl(0_0%_0%/0.3)] sm:p-7 md:p-8", className)}>
      <div className="flex flex-col gap-5 sm:flex-row sm:gap-7">
        <img
          {...coverImg(release.cover, "(min-width: 640px) 176px, 112px")}
          alt={`${release.title} cover art`}
          width={480}
          height={480}
          loading="lazy"
          className="h-28 w-28 shrink-0 rounded-lg object-cover shadow-xl shadow-black/50 sm:h-44 sm:w-44"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-[0.3em] text-[hsl(var(--accent-gold))]">Free download</p>
          <h2 id={titleId} className="mt-2 font-display text-3xl leading-tight text-foreground md:text-4xl">{heading}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {release.title} · {release.artist}
          </p>

          {offer === "checking" && (
            <p role="status" className="mt-5 flex items-center gap-2 text-base text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Checking the download...
            </p>
          )}

          {offer === "closed" && (
            <p role="status" className="mt-5 text-base text-foreground">
              {MESSAGES.not_ready} You can still play the song on this page.
            </p>
          )}

          {offer === "open" && status === "sent" && (
            <div role="status" className="mt-5 flex items-start gap-3 text-base text-foreground">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[hsl(var(--accent-gold)/0.14)] text-[hsl(var(--accent-gold))]">
                <Check className="h-4 w-4" aria-hidden />
              </span>
              <span>
                Check your inbox. Your private download link should arrive within a few minutes and works for 24 hours.
                If you asked in the last 10 minutes, use the email you already have.
              </span>
            </div>
          )}

          {offer === "open" && status !== "sent" && (
            <form onSubmit={submit} noValidate className="mt-5">
              <p className="text-base text-foreground">
                Enter your email and we'll send you a private link to the full MP3. No payment and no streaming account needed.
              </p>
              <label htmlFor={emailId} className="mt-4 block text-sm font-medium text-foreground">
                Email address
              </label>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <input
                  id={emailId}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={254}
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={status === "error"}
                  aria-describedby={noteId}
                  className="h-12 w-full min-w-0 rounded-full bg-background/80 px-5 text-base text-foreground shadow-[inset_0_0_0_1px_hsl(var(--accent-gold)/0.35)] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--accent-gold))] sm:flex-1"
                />
                <button
                  type="submit"
                  disabled={status === "sending"}
                  className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[hsl(var(--accent-gold))] px-6 text-base font-semibold text-black shadow-lg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-70"
                >
                  {status === "sending" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Mail className="h-4 w-4" aria-hidden />}
                  {status === "sending" ? "Sending..." : "Email me the MP3"}
                </button>
              </div>

              {/* Bots fill every field; people never see this one. */}
              <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label>
                  Website
                  <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
                </label>
              </div>

              <div className="mt-4 flex items-start gap-3">
                <input
                  id={consentId}
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded accent-[hsl(var(--accent-gold))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--accent-gold))]"
                />
                <label htmlFor={consentId} className="cursor-pointer text-sm leading-snug text-muted-foreground">
                  Optional: also email me news about new Mr. CAP music. The download is yours either way.
                </label>
              </div>

              <p id={noteId} role={status === "error" ? "alert" : undefined} className={cn("mt-3 min-h-[1.25rem] text-sm", status === "error" ? "text-destructive" : "text-muted-foreground")}>
                {status === "error" ? message : "We use your email to send this download. Nothing else unless you tick the box."}
              </p>
            </form>
          )}

          <OwnerCheck slug={release.slug} />
        </div>
      </div>
    </aside>
  );
}
