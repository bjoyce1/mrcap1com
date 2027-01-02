// ============================================================
// App.tsx — CODE-SPLIT VERSION
// Replace your current App.tsx with this file.
// Every page is lazy-loaded so only the current route's JS ships.
// ============================================================

import { Suspense, lazy, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { AuthProvider } from "@/hooks/useAuth";

const Index = lazy(() => import("@/pages/Index"));

// ── Keep these synchronous (they appear on every page) ──────
import GoogleAnalytics from "@/components/GoogleAnalytics";
import PageTransition from "@/components/PageTransition";
import { NavigationManagedContext, PersistentNavigation } from "@/components/Navigation";
import ScrollToTop from "@/components/ScrollToTop";
import StickyPlayer from "@/components/player/StickyPlayer";
import MobileBottomNav from "@/components/MobileBottomNav";
import MotionToggle from "@/components/MotionToggle";
import { TESTNET_PATH, isTestnetHost } from "@/features/spc-cards-testnet/host";
import IntroGate from "@/components/intro/IntroGate";
import { useIntroStore } from "@/stores/introStore";
import GreatDayAdminGate from "@/features/greatday/AdminGate";
import { PRIVATE_GREATDAY_PATHS } from "@/features/greatday/model";

// The "Step inside the ISM" intro — replayable at /intro
const IntroReplay = lazy(() => import("@/components/intro/IntroReplay"));


// ── Lazy-loaded pages ───────────────────────────────────────
const Live = lazy(() => import("./pages/Live"));
const Press = lazy(() => import("./pages/Press"));
const PressKit = lazy(() => import("./pages/PressKit"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const NFTGallery = lazy(() => import("./pages/NFTGallery"));
const SelfLove = lazy(() => import("./pages/SelfLove"));
const SouthParkCoalition = lazy(() => import("./pages/SouthParkCoalition"));
const WhoIsMrCap = lazy(() => import("./pages/WhoIsMrCap"));
const Discography = lazy(() => import("./pages/Discography"));
const Auth = lazy(() => import("./pages/Auth"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Admin = lazy(() => import("./pages/Admin"));
const Booking = lazy(() => import("./pages/Booking"));
const Links = lazy(() => import("./pages/Links"));
const SocialPage = lazy(() => import("./features/social/SocialPage"));
const NotFound = lazy(() => import("./pages/NotFound"));
const AnalyticsRedirect = lazy(() => import("./pages/AnalyticsRedirect"));
const SkillsRedirect = lazy(() => import("./pages/SkillsRedirect"));
const SelfLoveRoom2024 = lazy(() => import("./pages/SelfLoveRoom2024"));
const SelfLoveStory = lazy(() => import("./pages/SelfLoveStory"));
const SelfLoveStoryModal = lazy(() => import("./components/SelfLoveStoryModal"));
const StorePage = lazy(() => import("./features/store/StorePage"));
const ProductPage = lazy(() => import("./features/store/ProductPage"));
const AlbumPage = lazy(() => import("./pages/AlbumPage"));
const TrackPage = lazy(() => import("./pages/TrackPage"));
const AdminLibrary = lazy(() => import("./pages/AdminLibrary"));
const AdminRoadmap = lazy(() => import("./pages/AdminRoadmap"));
const PantiesOnMyPiano = lazy(() => import("./pages/PantiesOnMyPiano"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe"));
const Videos = lazy(() => import("./pages/Videos"));
const PressPost = lazy(() => import("./pages/PressPost"));
const BetOnHer = lazy(() => import("./pages/BetOnHer"));
const BetOnHerDownload = lazy(() => import("./pages/BetOnHerDownload"));
const TrackDownload = lazy(() => import("./pages/TrackDownload"));
const HoustonHipHopHistory = lazy(() => import("./pages/HoustonHipHopHistory"));
const ArtOfIsm = lazy(() => import("./pages/ArtOfIsm"));
const Library = lazy(() => import("./pages/Library"));
const Listen = lazy(() => import("./pages/Listen"));
const AdminApi = lazy(() => import("./pages/AdminApi"));
const AdminCaptions = lazy(() => import("./pages/AdminCaptions"));
const ApiDocs = lazy(() => import("./pages/ApiDocs"));
const GreatDayPreview = lazy(() => import("./features/greatday/GreatDayPreview"));
const GreatDayStudio = lazy(() => import("./features/greatday/GreatDayStudio"));
const SpcLegendsCards = lazy(() => import("./pages/SpcLegendsCards"));
// Wallet code loads only on this route, and the route exists only on preview and local hosts.
const SpcLegendsTestnet = lazy(() => import("./pages/SpcLegendsTestnet"));
const LegendsPage = lazy(() => import("./features/legends/LegendsPage"));
const LegendsRewardsPage = lazy(() => import("./features/legends/LegendsRewardsPage"));
const LegendsVaultPage = lazy(() => import("./features/legends/LegendsVaultPage"));
const LegendsStorefrontPage = lazy(() => import("./features/legends/LegendsStorefrontPage"));
const LegendsTermsPage = lazy(() => import("./features/legends/LegendsTermsPage"));
const LegendsEditorialPage = lazy(() => import("./features/legends-marketing/EditorialPage"));
const LegendsMarketingAdmin = lazy(() => import("./features/legends-marketing/MarketingAdmin"));

// ── Loading fallback (matches site theme) ───────────────────
const PageLoader = () => (
  <div className="min-h-screen bg-background flex items-center justify-center">
    <div className="flex flex-col items-center gap-4">
      <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      <span className="text-xs text-muted-foreground tracking-widest uppercase">Loading</span>
    </div>
  </div>
);

const GA_MEASUREMENT_ID = "G-PBL8BBQMK4";

const queryClient = new QueryClient();

const ExternalRedirect = ({ url }: { url: string }) => {
  useEffect(() => { window.location.href = url; }, [url]);
  return null;
};

function AppRoutes() {
  const location = useLocation();
  const state = location.state as { backgroundLocation?: Location } | null;
  const introActive = useIntroStore((s) => s.active);
  const greatdayPrivate = PRIVATE_GREATDAY_PATHS.some((path) => path === location.pathname);
  // the store brings its own header; the music player and phone tab bar stay
  const storeRoute = location.pathname === "/merch" || location.pathname.startsWith("/merch/");

  return (
    <>
      <GoogleAnalytics measurementId={GA_MEASUREMENT_ID} />
      <ScrollToTop />
      
      <div hidden={introActive || greatdayPrivate || storeRoute || location.pathname === "/intro"}>
        <PersistentNavigation />
      </div>
      <NavigationManagedContext.Provider value={!greatdayPrivate}>
        <Suspense fallback={<PageLoader />}>
          <Routes location={state?.backgroundLocation || location}>
            <Route path="/analytics" element={<AnalyticsRedirect />} />
            <Route path="/skills" element={<SkillsRedirect />} />
            <Route path="/greatday-preview" element={<GreatDayAdminGate><GreatDayPreview /></GreatDayAdminGate>} />
            <Route path="/admin/greatday" element={<GreatDayAdminGate><GreatDayStudio /></GreatDayAdminGate>} />
            <Route path="/" element={<PageTransition><IntroGate><Index /></IntroGate></PageTransition>} />
            <Route path="/intro" element={<IntroReplay />} />
            {/* Page consolidation redirects */}
            <Route path="/about" element={<Navigate to="/who-is-mr-cap" replace />} />
            <Route path="/houston-rapper-mr-cap" element={<Navigate to="/who-is-mr-cap" replace />} />
            <Route path="/innovation" element={<Navigate to="/who-is-mr-cap" replace />} />
            <Route path="/legacy" element={<Navigate to="/who-is-mr-cap" replace />} />
            <Route path="/press-kit" element={<PageTransition><PressKit /></PageTransition>} />
            <Route path="/for-media" element={<Navigate to="/press" replace />} />
            <Route path="/discography" element={<Navigate to="/mr-cap-discography" replace />} />
            <Route path="/music" element={<PageTransition><Listen /></PageTransition>} />
            <Route path="/listen" element={<Navigate to="/music" replace />} />
            <Route path="/live" element={<PageTransition><Live /></PageTransition>} />
            <Route path="/press" element={<PageTransition><Press /></PageTransition>} />
            <Route path="/press/:pressSlug" element={<PageTransition><PressPost /></PageTransition>} />
            <Route path="/blog" element={<PageTransition><Blog /></PageTransition>} />
            <Route path="/blog/:slug" element={<PageTransition><BlogPost /></PageTransition>} />
            <Route path="/cities" element={<Navigate to="/live" replace />} />
            <Route path="/city/:citySlug" element={<Navigate to="/live" replace />} />
            <Route path="/nft" element={<PageTransition><NFTGallery /></PageTransition>} />
            <Route path="/nft/spc-legends" element={<PageTransition><SpcLegendsCards /></PageTransition>} />
            {isTestnetHost(window.location.hostname) && <Route path={TESTNET_PATH} element={<PageTransition><SpcLegendsTestnet /></PageTransition>} />}
            <Route path="/art" element={<Navigate to="/self-love" replace />} />
            <Route path="/south-park-coalition-houston" element={<Navigate to="/south-park-coalition" replace />} />
            <Route path="/south-park-coalition" element={<PageTransition><SouthParkCoalition /></PageTransition>} />
            <Route path="/texas-underground-hip-hop" element={<Navigate to="/houston-hip-hop-history" replace />} />
            <Route path="/houston-hip-hop-history" element={<PageTransition><HoustonHipHopHistory /></PageTransition>} />
            <Route path="/who-is-mr-cap" element={<PageTransition><WhoIsMrCap /></PageTransition>} />
            <Route path="/mr-cap-discography" element={<PageTransition><Discography /></PageTransition>} />
            <Route path="/booking" element={<PageTransition><Booking /></PageTransition>} />
            <Route path="/links" element={<PageTransition><Links /></PageTransition>} />
            <Route path="/social" element={<PageTransition><SocialPage /></PageTransition>} />
            <Route path="/auth" element={<PageTransition><Auth /></PageTransition>} />
            <Route path="/auth/callback" element={<Auth />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/admin" element={<PageTransition><Admin /></PageTransition>} />
            <Route path="/admin/library" element={<PageTransition><AdminLibrary /></PageTransition>} />
            <Route path="/admin/roadmap" element={<PageTransition><AdminRoadmap /></PageTransition>} />
            <Route path="/biography" element={<Navigate to="/who-is-mr-cap" replace />} />
            <Route path="/new-releases" element={<Navigate to="/music" replace />} />
            <Route path="/privacy" element={<PageTransition><Privacy /></PageTransition>} />
            <Route path="/unsubscribe" element={<PageTransition><Unsubscribe /></PageTransition>} />
            <Route path="/epk" element={<Navigate to="/press" replace />} />
            <Route path="/digital-art" element={<Navigate to="/nft" replace />} />
            <Route path="/videos" element={<PageTransition><Videos /></PageTransition>} />
            <Route path="/tour" element={<Navigate to="/live" replace />} />
            <Route path="/panties-on-my-piano" element={<PageTransition><PantiesOnMyPiano /></PageTransition>} />
            <Route path="/bet-on-her" element={<PageTransition><BetOnHer /></PageTransition>} />
            <Route path="/bet-on-her/download" element={<PageTransition><BetOnHerDownload /></PageTransition>} />
            <Route path="/art-of-ism" element={<PageTransition><ArtOfIsm /></PageTransition>} />
            <Route path="/vinyl" element={<Navigate to="/albums/the-art-of-ism" replace />} />
            <Route path="/art-of-ism-vinyl" element={<Navigate to="/albums/the-art-of-ism" replace />} />
            <Route path="/opk" element={<Navigate to="/press" replace />} />
            <Route path="/opk/music" element={<Navigate to="/booking" replace />} />
            <Route path="/opk/press" element={<Navigate to="/press" replace />} />
            <Route path="/opk/brands" element={<Navigate to="/booking" replace />} />
            <Route path="/opk/media" element={<Navigate to="/booking" replace />} />
            {/* Legacy EPK Redirects */}
            <Route path="/epk/music" element={<Navigate to="/booking" replace />} />
            <Route path="/epk/press" element={<Navigate to="/press" replace />} />
            <Route path="/epk/brands" element={<Navigate to="/booking" replace />} />
            <Route path="/epk/media" element={<Navigate to="/booking" replace />} />
            {/* Self Love Installation Routes */}
            <Route path="/self-love" element={<PageTransition><SelfLove /></PageTransition>} />
            <Route path="/self-love/2024" element={<PageTransition><SelfLoveRoom2024 /></PageTransition>} />
            <Route path="/self-love/2024/:slug" element={<PageTransition><SelfLoveStory /></PageTransition>} />
            <Route path="/self-love/2025" element={<Navigate to="/self-love" replace />} />
            <Route path="/self-love/2026" element={<Navigate to="/self-love" replace />} />
            {/* Merch & Streaming */}
            <Route path="/merch" element={<PageTransition><StorePage /></PageTransition>} />
            <Route path="/merch/:slug" element={<PageTransition><ProductPage /></PageTransition>} />
            <Route path="/legends" element={<PageTransition><LegendsPage /></PageTransition>} />
            {["about", "how-to-play", "artists", "news", "media", "faq"].map(page => <Route key={page} path={`/legends/${page}`} element={<PageTransition><LegendsEditorialPage /></PageTransition>} />)}
            <Route path="/legends/artists/:slug" element={<PageTransition><LegendsEditorialPage /></PageTransition>} />
            <Route path="/legends/news/:slug" element={<PageTransition><LegendsEditorialPage /></PageTransition>} />
            <Route path="/legends/history" element={<Navigate to="/houston-hip-hop-history" replace />} />
            <Route path="/legends/houston-culture" element={<Navigate to="/houston-hip-hop-history" replace />} />
            <Route path="/admin/legends-marketing" element={<PageTransition><LegendsMarketingAdmin /></PageTransition>} />
            <Route path="/legends/rewards" element={<PageTransition><LegendsRewardsPage /></PageTransition>} />
            <Route path="/legends/vault" element={<PageTransition><LegendsVaultPage /></PageTransition>} />
            <Route path="/legends/storefront" element={<PageTransition><LegendsStorefrontPage /></PageTransition>} />
            <Route path="/legends/spend" element={<PageTransition><LegendsStorefrontPage spend /></PageTransition>} />
            <Route path="/legends/terms" element={<PageTransition><LegendsTermsPage /></PageTransition>} />
            <Route path="/music/:trackSlug" element={<PageTransition><TrackPage /></PageTransition>} />
            <Route path="/albums/:albumSlug" element={<PageTransition><AlbumPage /></PageTransition>} />
            <Route path="/album/:albumSlug" element={<PageTransition><AlbumPage /></PageTransition>} />
            <Route path="/track/:trackSlug" element={<PageTransition><TrackPage /></PageTransition>} />
            <Route path="/track/:trackSlug/download" element={<PageTransition><TrackDownload /></PageTransition>} />
            <Route path="/library" element={<PageTransition><Library /></PageTransition>} />
            <Route path="/tiktok" element={<Navigate to="/videos" replace />} />
            <Route path="/admin/api" element={<PageTransition><AdminApi /></PageTransition>} />
            <Route path="/admin/captions" element={<PageTransition><AdminCaptions /></PageTransition>} />
            <Route path="/api/docs" element={<PageTransition><ApiDocs /></PageTransition>} />
            <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
          </Routes>
        </Suspense>
      </NavigationManagedContext.Provider>

      {state?.backgroundLocation && (
        <Suspense fallback={null}>
          <Routes>
            <Route path="/self-love/2024/:slug" element={<SelfLoveStoryModal />} />
          </Routes>
        </Suspense>
      )}

      {/* StickyPlayer stays mounted during the intro (hidden + paused) so its <audio> and stream counts survive */}
      <div hidden={introActive || greatdayPrivate}>
        <StickyPlayer />
      </div>
      {!introActive && !greatdayPrivate && (
        <>
          <MobileBottomNav />
          {/* SPC Legends has its own motion switch; the floating pill would cover its HUD on phones. */}
          {location.pathname !== "/legends" && location.pathname !== "/music" && !location.pathname.startsWith("/nft/spc-legends") && !storeRoute && <MotionToggle />}
        </>
      )}
      
    </>
  );
}

const App = () => (
  <HelmetProvider>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter future={{ v7_startTransition: true }}>
            <AppRoutes />
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  </HelmetProvider>
);

export default App;
