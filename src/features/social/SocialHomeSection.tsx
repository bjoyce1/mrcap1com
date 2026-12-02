// The home page's social section: every official account one tap away, TikTok's live numbers, and
// the latest TikToks playing on a phone. It points to /social for the full hub.
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTikTokFeed } from "@/hooks/useTikTokFeed";
import { account } from "./accounts";
import { SocialGlyph } from "./SocialGlyph";
import { AccountTiles, OutLink, PhoneFeed, TikTokStats } from "./SocialParts";
import "./social.css";

export default function SocialHomeSection() {
  const { data } = useTikTokFeed();
  const videos = data?.videos ?? [];

  return (
    <section className="sx sx-home" aria-labelledby="sx-home-title" id="social">
      <div className="sx-wrap sx-home__grid">
        <div className="sx-home__head">
          <p className="sx-eyebrow"><span className="sx-live" aria-hidden="true" /> Official social hub</p>
          <h2 id="sx-home-title" className="sx-title">Tap in. <em>Everywhere.</em></h2>
          <p className="sx-lede">Every official Mr. CAP account in one place. Follow along for new music, behind the scenes and what comes next.</p>
        </div>
        <div className="sx-home__body">
          <TikTokStats profile={data?.profile} />
          <AccountTiles placement="home" />
          <div className="sx-actions">
            <Button variant="flux" size="lg" className="rounded-full" asChild>
              <Link to="/social">Open the social hub <ArrowRight className="w-4 h-4" aria-hidden="true" /></Link>
            </Button>
            <Button variant="fluxOutline" size="lg" className="rounded-full" asChild>
              <OutLink a={account("tiktok")} placement="home-cta"><SocialGlyph id="tiktok" className="w-4 h-4" /> Follow @mrcapism</OutLink>
            </Button>
          </div>
        </div>
        <div className="sx-home__stage">
          {videos.length ? <PhoneFeed videos={videos} profile={data?.profile} placement="home" /> : <div className="sx-phone sx-phone--wait" aria-hidden="true"><div className="sx-phone__body"><div className="sx-phone__screen" /></div></div>}
        </div>
      </div>
    </section>
  );
}
