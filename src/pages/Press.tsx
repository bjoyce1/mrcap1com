import { useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Check, Download } from "lucide-react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import PressroomHero from "@/components/press/PressroomHero";
import SectionIntro from "@/components/blocks/SectionIntro";
import InfoStrip from "@/components/blocks/InfoStrip";
import CitationBlock from "@/components/blocks/CitationBlock";
import OfficialLinksBlock from "@/components/blocks/OfficialLinksBlock";
import PressTimelineNew from "@/components/press/PressTimelineNew";
import MediaKitBlock from "@/components/press/MediaKitBlock";
import QuoteBlock from "@/components/blocks/QuoteBlock";
import FeaturedSongPlayer from "@/components/press/FeaturedSongPlayer";
import PressKitContents from "@/components/press/PressKitContents";
import { Button } from "@/components/ui/button";
import { openPressKitPDF } from "@/content/pressKit";
import { pressPageData as data } from "@/content/press";
import { useSanityPressEntries, type SanityPressEntry } from "@/hooks/useSanity";
import { routeSeo } from "@/seo/routes";
import { pressListLd } from "@/seo/builders";

function sanityToTimeline(e: SanityPressEntry) {
  return {
    outlet: e.outlet,
    title: e.title,
    author: e.author,
    date: e.date,
    summary: e.summary,
    url: e.url,
  };
}

const CopyLinkButton = () => {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText("https://mrcap1.com/press");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={handleCopy}
      className="mt-4 inline-flex items-center gap-2 text-xs px-4 py-2 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
    >
      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? "Link Copied!" : "Copy Page Link"}
    </button>
  );
};

const Press = () => {
  const { data: sanityPress } = useSanityPressEntries();
  const hasSanity = sanityPress && sanityPress.length > 0;
  const timeline = hasSanity ? sanityPress.map(sanityToTimeline) : data.timeline;

  // the press list, from whichever source the page is showing (Sanity or the repo's archive)
  const pressExtraJsonLd = [
    pressListLd(
      timeline.map((e) => ({
        ...e,
        slug: (e as { slug?: string }).slug || e.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
      })),
    ),
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEO entry={routeSeo("/press")} extraJsonLd={pressExtraJsonLd} />
      <Navigation />

      <main>
        <PressroomHero />

        <SectionIntro body={data.intro} />

        <PressTimelineNew entries={timeline} />

        <InfoStrip label={data.infoStrip.label} body={data.infoStrip.body} />

        {/* Media References & Use This Page For */}
        <section className="py-12">
          <div className="container mx-auto px-4 max-w-3xl">
            <h2 className="text-2xl font-display font-bold text-foreground mb-6">Media References & Citations</h2>
            <p className="text-muted-foreground leading-relaxed mb-6">
              This page serves as the official press archive for Mr. CAP. Journalists, bloggers, and researchers are encouraged to reference this page for accurate press history, biographical details, and official media assets.
            </p>

            <div className="bg-card/40 border border-border/30 rounded-2xl p-6 mb-8">
              <h3 className="font-display font-bold text-foreground mb-3">Use This Page For</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>• Press coverage and editorial research</li>
                <li>• Interview preparation and background</li>
                <li>• Booking support and artist verification</li>
              </ul>
              <CopyLinkButton />
            </div>

            <QuoteBlock
              quote="The press doesn't define the legacy, but it documents it. This archive is the record."
              attribution="Mr. CAP"
            />
          </div>
        </section>

        <MediaKitBlock body={data.mediaKit.body} ctas={data.mediaKit.ctas} />

        {/* The press kit (this used to be the separate /opk pages) */}
        <section id="press-kit" aria-labelledby="press-kit-title" className="py-12 scroll-mt-28">
          <div className="container mx-auto px-4 max-w-3xl">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
              <div>
                <span className="font-mono text-[10px] tracking-[0.32em] uppercase text-[hsl(var(--accent-gold))]">Official Press Kit</span>
                <h2 id="press-kit-title" className="text-2xl font-display font-bold text-foreground mt-2">Bios, Photos & Logos</h2>
              </div>
              <Link to="/press-kit" className="text-sm text-[hsl(var(--accent-gold))] underline underline-offset-4 hover:text-foreground">Open the full press kit</Link>
              <Button variant="flux" className="rounded-none gap-2" onClick={openPressKitPDF}>
                <Download className="w-4 h-4" />
                Download Press Kit (PDF)
              </Button>
            </div>
            <div className="mb-10">
              <FeaturedSongPlayer showCredits />
            </div>
            <PressKitContents long />
          </div>
        </section>

        <div id="official-links">
          <OfficialLinksBlock />
        </div>

        <CitationBlock
          canonicalUrl={data.citation.canonicalUrl}
          description={data.citation.description}
          links={data.citation.links}
        />
      </main>

      <Footer />
    </div>
  );
};

export default Press;
