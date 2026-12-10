import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Download, Mail } from "lucide-react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import PressKitContents from "@/components/press/PressKitContents";
import { Button } from "@/components/ui/button";
import { FEATURED_SONG, MEDIA_EMAIL, openPressKitPDF } from "@/content/pressKit";
import { BRANDS, brandParam, priceLabel, useCatalog } from "@/features/store/catalog";
import { loadPublishedContent } from "@/features/legends-marketing/api";
import { artistArtwork, contentPath } from "@/features/legends-marketing/content";
import { routeSeo } from "@/seo/routes";
import promo from "@/assets/mrcap-site-promo-live.mp4.asset.json";
import promoPoster from "@/assets/mrcap-site-promo-live-poster.jpg.asset.json";

const CARD = "bg-card/50 shadow-[0_4px_24px_hsl(0_0%_0%/0.3)]";
const EYEBROW = "font-mono text-[10px] tracking-[0.32em] uppercase text-[hsl(var(--accent-gold))]";
const GOLD_LINK = "inline-flex items-center gap-1.5 text-sm text-[hsl(var(--accent-gold))] hover:text-foreground transition-colors";

const Heading = ({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children?: React.ReactNode }) => (
  <div className="mb-8 max-w-2xl">
    <span className={EYEBROW}>{eyebrow}</span>
    <h2 id={id} className="mt-2 text-2xl md:text-3xl font-display font-bold text-foreground">{title}</h2>
    {children && <p className="mt-3 text-muted-foreground leading-relaxed">{children}</p>}
  </div>
);

const PressKit = () => {
  const catalog = useCatalog();
  const artists = useQuery({ queryKey: ["legends-published-content"], queryFn: loadPublishedContent, staleTime: 5 * 60 * 1000 });
  const bios = (artists.data ?? []).filter((r) => r.kind === "artist");
  const mailto = `mailto:${MEDIA_EMAIL}?subject=${encodeURIComponent("Media inquiry: Mr. CAP")}`;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEO entry={routeSeo("/press-kit")} />
      <Navigation />

      <main className="pt-28 md:pt-36">
        <header className="container mx-auto px-4 max-w-6xl pb-12">
          <span className={EYEBROW}>Official press kit</span>
          <h1 className="mt-3 text-4xl md:text-6xl font-display font-bold leading-[1.05]">Mr. CAP, for the media.</h1>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground leading-relaxed">
            One page for journalists, bookers and partners: the featured song, the promo, the merch lines, approved artist biographies, photos and a direct line for inquiries.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="flux" className="rounded-none gap-2">
              <a href={mailto}><Mail className="w-4 h-4" />Media inquiries</a>
            </Button>
            <Button variant="outline" className="rounded-none gap-2" onClick={openPressKitPDF}>
              <Download className="w-4 h-4" />Download press kit (PDF)
            </Button>
          </div>
        </header>

        <section aria-labelledby="pk-feature" className="container mx-auto px-4 max-w-6xl py-12 grid gap-10 md:grid-cols-[minmax(0,1fr)_320px] md:items-start">
          <div>
            <Heading id="pk-feature" eyebrow="Featured song" title={FEATURED_SONG.title}>
              {FEATURED_SONG.artist}. Released {FEATURED_SONG.year} on {FEATURED_SONG.label}. It is also the soundtrack of the promo on this page.
            </Heading>
            <div className={`${CARD} p-5`}>
              <audio controls preload="none" src={FEATURED_SONG.url} className="w-full" aria-label={`Play ${FEATURED_SONG.title}`} />
            </div>
            <div className="mt-6 flex flex-wrap gap-6">
              <Link to="/music" className={GOLD_LINK}>Hear the catalog <ArrowUpRight className="w-4 h-4" /></Link>
              <Link to="/mr-cap-discography" className={GOLD_LINK}>Full discography <ArrowUpRight className="w-4 h-4" /></Link>
            </div>
          </div>
          <div>
            <span className={EYEBROW}>The promo · 30 seconds</span>
            <video
              controls
              playsInline
              preload="none"
              poster={promoPoster.url}
              src={promo.url}
              aria-label="Mr. CAP Legacy website promo set to Cap International"
              className={`${CARD} mt-3 w-full aspect-[9/16] object-cover`}
            />
            <a href={promo.url} download="mrcap-legacy-promo.mp4" className={`${GOLD_LINK} mt-4`}>
              <Download className="w-4 h-4" />Download the promo
            </a>
          </div>
        </section>

        <section aria-labelledby="pk-merch" className="container mx-auto px-4 max-w-6xl py-12">
          <Heading id="pk-merch" eyebrow="Merch lineups" title="Three lines, one store.">
            Current products and prices, straight from the official store.
          </Heading>
          {catalog.isLoading && <p role="status" className="text-muted-foreground">Loading the lineups...</p>}
          {catalog.error && (
            <p role="alert" className="text-muted-foreground">
              The lineups could not be loaded right now. <Link to="/merch" className="text-[hsl(var(--accent-gold))] underline">Visit the store</Link>.
            </p>
          )}
          <div className="space-y-12">
            {BRANDS.map((brand) => {
              const items = (catalog.data ?? []).filter((p) => p.brand === brand);
              if (!items.length) return null;
              return (
                <div key={brand}>
                  <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
                    <h3 className="text-xl font-display font-bold">
                      {brand} <span className="ml-2 font-mono text-xs text-muted-foreground">{items.length} {items.length === 1 ? "piece" : "pieces"}</span>
                    </h3>
                    <Link to={`/merch?b=${brandParam(brand)}#shop`} className={GOLD_LINK}>Shop the line <ArrowUpRight className="w-4 h-4" /></Link>
                  </div>
                  <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {items.map((p) => (
                      <li key={p.id}>
                        <Link to={`/merch/${p.slug}`} className={`${CARD} group block h-full`}>
                          <div className="aspect-square overflow-hidden bg-[hsl(var(--foreground)/0.04)]">
                            <img src={p.images[0]} alt={p.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                          </div>
                          <div className="p-3">
                            <div className="text-sm leading-snug">{p.name}</div>
                            <div className="mt-1 font-mono text-xs text-[hsl(var(--accent-gold))]">{priceLabel(p)}</div>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="pk-artists" className="container mx-auto px-4 max-w-6xl py-12">
          <Heading id="pk-artists" eyebrow="Artist bios" title="The South Park Coalition roster.">
            Approved biographies with sources. Each links to the full profile.
          </Heading>
          {artists.isLoading && <p role="status" className="text-muted-foreground">Loading biographies...</p>}
          {artists.error && (
            <p role="alert" className="text-muted-foreground">
              Biographies could not be loaded right now. <Link to="/legends/artists" className="text-[hsl(var(--accent-gold))] underline">Open the artist directory</Link>.
            </p>
          )}
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {bios.map((a) => (
              <li key={a.id} className={`${CARD} flex gap-4 p-4`}>
                <img src={artistArtwork(a.slug)} alt={`${a.title} artwork`} loading="lazy" width={96} height={96} className="h-24 w-24 shrink-0 object-cover" />
                <div className="min-w-0">
                  <h3 className="font-display font-bold">{a.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground leading-relaxed line-clamp-4">{a.excerpt}</p>
                  <Link to={contentPath(a)} className={`${GOLD_LINK} mt-2`}>Read full bio <ArrowUpRight className="w-4 h-4" /></Link>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="pk-assets" className="container mx-auto px-4 max-w-3xl py-12">
          <Heading id="pk-assets" eyebrow="Mr. CAP" title="Bios, photos and logos." />
          <PressKitContents long />
        </section>

        <section aria-labelledby="pk-contact" className="container mx-auto px-4 max-w-3xl py-16">
          <div className={`${CARD} p-8 md:p-10 text-center`}>
            <span className={EYEBROW}>Media inquiries</span>
            <h2 id="pk-contact" className="mt-2 text-2xl md:text-3xl font-display font-bold">Interviews, features and bookings.</h2>
            <p className="mt-3 text-muted-foreground">
              Write to <a href={mailto} className="text-[hsl(var(--accent-gold))] underline">{MEDIA_EMAIL}</a> or send a booking request.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button asChild variant="flux" className="rounded-none gap-2">
                <a href={mailto}><Mail className="w-4 h-4" />Email the team</a>
              </Button>
              <Button asChild variant="outline" className="rounded-none">
                <Link to="/booking">Booking request</Link>
              </Button>
              <Button asChild variant="outline" className="rounded-none">
                <Link to="/press">Press archive</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default PressKit;
