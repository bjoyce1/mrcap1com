import { useCallback, useEffect, useMemo, useState } from "react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { useAlbums, useAllTracks, useMostPlayedTracks } from "@/hooks/useStreamingData";
import { EarlyAccessSection } from "@/components/music/EarlyAccess";
import { trackEvent } from "@/components/GoogleAnalytics";
import { useMotionOk } from "@/components/whois/motionUtils";
import CatalogList from "@/features/recordstore/CatalogList";
import RecordStore from "@/features/recordstore/RecordStore";
import { hasWebGL } from "@/lib/webgl";
import { routeSeo } from "@/seo/routes";
import { musicPlaylistLd } from "@/seo/builders";

/**
 * /music: Mr. CAP's record shop. The 3D room comes first when the device and the
 * visitor's motion setting allow it; the inventory list is always on the page.
 */
const Listen = () => {
  const { data: albums } = useAlbums();
  const { data: allTracks } = useAllTracks();
  const { data: mostPlayed, isFetched } = useMostPlayedTracks(5);
  const motion = useMotionOk();
  const [failed, setFailed] = useState(false);
  const [asked, setAsked] = useState(false);
  const can = !failed && hasWebGL();
  const open = can && (motion || asked);
  // once the shop is open, turning motion off keeps it open and just stops the gliding
  useEffect(() => {
    if (motion) setAsked(true);
  }, [motion]);
  const top = useMemo(() => mostPlayed ?? [], [mostPlayed]);

  useEffect(() => {
    trackEvent("player_loaded", { page_path: "/music", source: "music" });
  }, []);

  const ready = !!allTracks && !!albums && isFetched;
  const toList = useCallback(() => {
    trackEvent("shop_list");
    const el = document.getElementById("list");
    el?.scrollIntoView({ behavior: "instant" as ScrollBehavior });
    document.getElementById("list-title")?.focus({ preventScroll: true });
  }, []);
  const fail = useCallback(() => setFailed(true), []);

  // links like /music#early-access land once the sections above have their height
  useEffect(() => {
    if (!ready || !window.location.hash) return;
    const el = document.getElementById(window.location.hash.slice(1));
    if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: "instant" as ScrollBehavior }));
  }, [ready]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEO entry={routeSeo("/music")} extraJsonLd={allTracks?.length ? [musicPlaylistLd(allTracks)] : undefined} />
      <Navigation />

      <main id="main">
        {ready ? (
          <>
            {open && <RecordStore albums={albums} tracks={allTracks} mostPlayed={top} calm={!motion} onList={toList} onFail={fail} />}
            <CatalogList albums={albums} tracks={allTracks} top={!open} onShop={can && !open ? () => setAsked(true) : undefined} />
            <EarlyAccessSection source="music" />
          </>
        ) : (
          <div className="min-h-[100svh] bg-[#0c0714]" aria-busy="true" aria-label="Loading the shop" />
        )}
        <div className="h-24" />
      </main>

      <Footer />
    </div>
  );
};

export default Listen;
