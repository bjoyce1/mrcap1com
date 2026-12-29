import { lazy, Suspense, memo, useEffect, useRef, type CSSProperties } from "react";
import SEO from "@/components/SEO";
import Footer from "@/components/Footer";
import { routeSeo } from "@/seo/routes";
import { canPreviewMoves, mountMoveDemo } from './signature-demo';
import { mountLegendsGame } from "./game";
import { applyVaultLook } from "./vault";
import { mountInstall } from "./install";
import { symbolUrl } from "./motion";
import { ARTISTS, HOUSTON_HOODS, PAYLINES } from "./config";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { SPIN_PACKS, DAILY_SPEND_CAP_CENTS, bonusPercent } from "../../../supabase/functions/_shared/legends/packs";
import { GAME_CONFIG } from "./config";
import { RECORDS } from "./career";
import { WinningLines } from './WinningLines';
import { PaparazziReview, BobbyJSpecialGuest } from './paparazzi/PaparazziReview';
import { Marquee } from "./Marquee";
import { Backdrop, Fireworks, HeaderCity, HeroRoad } from "./Backdrop";
import "@fontsource/russo-one/400.css";
import "@fontsource/alfa-slab-one/400.css";
import "./legends.css";
import "./environment.css";
import "./guardian.css";
import "./screw.css";
import "./install.css";
import "./polish.css";
import "./signature-game.css";
import "./reel-deck.css";
import "./career.css";
import "./blast.css";
import "./bonus-play.css";
import candyPaint from "./candy-paint.webp";
import { BONUS_COPY, bonusPlayOn } from "./bonus-on";
import { POWER_PICKS } from "./power-view";
import LegendsInformation from "@/features/legends-marketing/Information";

const bonusOn = bonusPlayOn();

/**
 * SPC Legends: Spin the Mix, the six reel South Park Coalition arcade game with account spins and PayPal packs.
 * The markup is static; mountLegendsGame drives it imperatively (reels, HUD, history, overlays),
 * so this component never re-renders its own content. See docs in the SPC Legends source package.
 */
const LegendsGame = memo(function LegendsGame() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(
    () => {
      if (!root.current) return undefined;
      const stop = mountLegendsGame(root.current);
      const stopInstall = mountInstall(root.current);
      const stopDemo = mountMoveDemo(root.current);
      // The cabinet is glass down to the foot of the reel deck; this tells its background where the controls begin.
      const shell = root.current.querySelector<HTMLElement>(".machine-shell"), hud = shell?.querySelector<HTMLElement>(".hud");
      const placeDeck = () => { if (shell && hud) shell.style.setProperty("--deck-end", `${hud.offsetTop}px`); };
      const deckWatch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(placeDeck);
      if (shell) deckWatch?.observe(shell);
      placeDeck();
      void applyVaultLook(root.current);
      return () => {
        deckWatch?.disconnect();
        stopDemo?.();
        stopInstall();
        stop();
      };
    },
    [],
  );
  return (
    <div ref={root} className="legends-world">
      <Backdrop />
      <div className="lg-smoke" aria-hidden="true"><span /><span /><span /></div>
      <section className="hero lg-container">
       <div className="hero-kicker lg-label">SOUTH PARK COALITION PRESENTS</div>
       <Marquee />
       <p className="hero-copy">{ARTISTS.length} legends. {HOUSTON_HOODS.length} H-Town hoods. Six reels. One Houston legacy. Collect your favorites and light up the board in a Houston arcade experience.</p>
       <div className="hero-tags"><span>6 REELS × 3 ROWS</span><span><i className="tiny-star">✦</i> {PAYLINES.length} PAYLINES</span><span>{GAME_CONFIG.welcomeSpins} FREE SPINS TO START</span><span>VIRTUAL XP ONLY</span></div>
       <button type="button" className="play-now" data-lg="play-now">PLAY FREE</button>
       <HeroRoad />
      </section>
      <section className="lg-container game-layout" data-lg="game" aria-label="SPC Legends game">
       <div className="cab-underglow" aria-hidden="true" />
       <div className="machine-shell">
        <div className="cab-decor" aria-hidden="true"><span className="cab-sheen" /><span className="cab-neon is-left" /><span className="cab-neon is-right" /><span className="cab-chainside is-left" /><span className="cab-chainside is-right" /><span className="cab-smoke"><i /><i /><i /></span><span className="cab-corner is-tl" /><span className="cab-corner is-tr" /><span className="cab-corner is-bl" /><span className="cab-corner is-br" /></div>
        <header className="cab-header has-crew">
         <HeaderCity side="left" /><HeaderCity side="right" />
         <Fireworks bursts={[[14, 30, "#ffd76a", 2], [86, 26, "#ff63d2", 2], [30, 14, "#7ce7ff", 3], [70, 12, "#ffd76a", 3]]} />
         <h2 className="sr-only">SPC Legends</h2>
         <div className="lg-crew" aria-hidden="true" />
         <div className="career-banner" data-lg="career-banner" role="status" aria-live="polite" />
         <div className="ch-plaque"><span className="ch-gem" aria-hidden="true" /><div className="supreme-player-title" data-lg="player-title" hidden><span aria-hidden="true">♛</span> SUPREME LEGENDARY <small>PLAYER TITLE</small></div><div className="vault-player-title" data-lg="vault-title" hidden /><span className="ch-gem" aria-hidden="true" /></div>
        </header>
        <div className="cabinet-inset"><i className="cab-bulbs" aria-hidden="true"><i /><i /></i><i className="bw-ambience" aria-hidden="true"><i className="is-light" /><i className="is-dust" /></i><div className="reel-headers"><span>01</span><span>02</span><span>03</span><span>04</span><span>05</span><span>06</span></div>
          <div className="reel-board" data-lg="board" aria-label="Six reels with three symbols each"><div data-lg="reels" className="reels"></div><div className="cab-burst" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ "--a": `${(i / 14) * 360}deg`, "--r": `${38 + (i % 3) * 9}%` } as CSSProperties} />)}</div></div>
          <div className="board-bottom"><span><span className="board-led"></span> SIX REELS ACTIVE<span className="board-hint"> · TAP ANY CARD FOR BIO</span></span><span className="board-tools"><button type="button" data-lg="sound" className="icon-button" aria-pressed="true" title="Mute sound effects" aria-label="Toggle sound effects"><span data-lg="sound-icon" aria-hidden="true">🔊</span></button><button type="button" data-lg="music" className="icon-button" aria-pressed="true" title="Mute win music" aria-label="Toggle win music"><span data-lg="music-icon" aria-hidden="true">♫</span></button><button type="button" data-lg="motion" className="icon-button" aria-pressed="false" title="Toggle reduced motion" aria-label="Toggle reduced motion"><span aria-hidden="true">◉</span></button><span className="board-tag">SPC // 713</span></span></div></div>
        <div className="hud">
         <div className="hud-block"><span className="hud-label" data-lg="spins-label">WELCOME SPINS</span><strong data-lg="spins">{GAME_CONFIG.welcomeSpins}</strong></div>
         <div className="hud-block"><span className="hud-label">LEGENDS XP</span><strong data-lg="xp">0</strong></div>
         <div className="hud-main"><img className="hud-crown" src="/games/spc-legends/marquee/crown.webp" alt="" aria-hidden="true" /><button type="button" data-lg="spin" className="spin-button"><span className="spin-star" aria-hidden="true">◆</span><span data-lg="spin-label">SPIN THE MIX</span><span className="spin-chevron" aria-hidden="true">◆</span></button>
          <div className="spin-modes"><button type="button" data-lg="auto" aria-pressed="false" hidden>AUTO SPIN</button><button type="button" data-lg="fast" aria-pressed="false" title="Shorter reel spins, same odds">FAST REELS</button></div></div>
         <div className="hud-block"><span className="hud-label">COLLECTED</span><strong data-lg="collected">0 / {ARTISTS.length}</strong></div>
         <div className="hud-block"><span className="hud-label">BEST SPIN</span><strong data-lg="best">0</strong></div>
        </div>
        <section className="power-strip" data-lg="power" aria-label="Power-ups" hidden>
         <div className="power-meter"><b data-lg="power-title" aria-live="polite" /><span className="power-track" aria-hidden="true"><i data-lg="power-bar" /></span><span data-lg="power-note" /></div>
         <div className="power-picks">
          {POWER_PICKS.map((p) => (
           <button key={p.id} type="button" data-power={p.id} aria-pressed="false" disabled><img src={p.id === "candy" ? candyPaint : symbolUrl("wild")} alt="" width={52} height={52} /><b>{p.name}</b><span>{p.text}, {p.spins} spins</span></button>
          ))}
         </div>
        </section>
        <div className="career-strip">
         <div className="career-rank">
          <span className="rank-disc" aria-hidden="true"><b data-lg="rank-level">1</b></span>
          <span className="career-copy"><small>YOUR RANK</small><b data-lg="rank-name">Rookie</b><span className="career-track" aria-hidden="true"><i data-lg="rank-bar" /></span><span data-lg="rank-next" /></span>
         </div>
         <button type="button" className="career-day" data-lg="set-jump">
          <span className="career-copy"><small>TODAY'S SET</small><b data-lg="set-count">0 of 3</b><span className="set-pips" data-lg="set-pips" aria-hidden="true"><i /><i /><i /></span><span data-lg="streak" /></span>
         </button>
        </div>
        <p className="panel-note" data-lg="balance-summary" aria-live="polite" />
        <Link to="/auth" state={{ returnTo: "/legends" }} data-lg="signin" className="signin-cta" hidden>SIGN IN FOR {GAME_CONFIG.welcomeSpins} FREE SPINS</Link>
        <nav className="reward-links" aria-label="Rewards"><Link to="/legends/artists">MEET THE LEGENDS</Link><Link to="/legends/vault">✦ COIN VAULT</Link><Link to="/legends/rewards">XP PAYOUTS</Link><Link to="/legends/terms">TERMS</Link><button type="button" className="install-link" data-lg="install" hidden>GET THE APP</button></nav>
        <div className="install-nudge" data-lg="install-nudge" role="region" aria-label="Get the SPC Legends app" hidden>
         <img src="/games/spc-legends/app/icon-192.png" alt="" width={48} height={48} />
         <div className="install-nudge-copy"><b>PUT SPC LEGENDS ON YOUR HOME SCREEN</b><span>Full screen, one tap from your phone. No app store needed.</span></div>
         <div className="install-nudge-actions"><button type="button" className="install-go" data-lg="install-go">GET THE APP</button><button type="button" className="install-later" data-lg="install-dismiss">Not now</button></div>
        </div>
        <div className="result" data-lg="result" role="status" aria-live="polite"><div className="result-kicker">READY TO ROLL</div><strong data-lg="result-title">THE SOUTH SIDE IS CALLING.</strong><span data-lg="result-desc">Press SPIN THE MIX to reveal your first lineup.</span></div>
        <button type="button" className="share-win" data-lg="share" hidden>SHARE THIS WIN</button>
        <button type="button" className="blessing-replay" data-lg="blessing-replay" hidden>Replay the Legacy Blessing</button>
        <WinningLines />
        {import.meta.env.DEV && <PaparazziReview />}
        <button type="button" className="buy-button" data-lg="shop-open" data-state="idle" aria-expanded="false" aria-controls="lg-shop" hidden>
         <span className="buy-sweep" aria-hidden="true" />
         <span className="buy-label">GET MORE SPINS</span>
         <span className="buy-orb" aria-hidden="true">
          <svg className="buy-ring" viewBox="0 0 48 48"><circle className="buy-ring-track" cx="24" cy="24" r="20" /><circle className="buy-ring-run" cx="24" cy="24" r="20" /></svg>
          <span className="buy-dot" />
          <svg className="buy-check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
         </span>
        </button>
        <section className="spin-shop" data-lg="shop" id="lg-shop" aria-label="Buy spins" hidden>
         <div className="lg-label">CHOOSE A SPIN PACK</div>
         <div className="pack-grid" role="radiogroup" aria-label="Spin packs">
          {SPIN_PACKS.map((p, i) => (
           <button key={p.id} type="button" role="radio" aria-checked={i === 0} data-pack={p.id} className={`pack-card${i === 0 ? " is-selected" : ""}`} aria-label={`${p.spins.toLocaleString()} spins for ${p.cents / 100} dollars`}>
            {p.label ? <span className="pack-tag">{p.label}</span> : null}
            <span className="pack-spins">{p.spins.toLocaleString()} SPINS</span>
            <span className="pack-price">${p.cents / 100}</span>
            <span className="pack-note">{bonusPercent(p) > 0 ? `${(p.cents / p.spins).toFixed(2).replace(/^0/, "")}¢ A SPIN` : "4¢ A SPIN"}</span>
           </button>
          ))}
         </div>
         <p>Paid spins never expire and are used after your free spins. Up to ${DAILY_SPEND_CAP_CENTS / 100} of packs a day. <Link to="/legends/terms">Purchase terms</Link>.</p>
         <label className="shop-age"><input type="checkbox" data-lg="shop-age" /> I am 18 or older</label>
         <div className="shop-checkout">
          <div className="lg-label">SECURE CHECKOUT</div>
          <div className="shop-address-tip" role="note" style={{ fontSize: "0.85rem", lineHeight: 1.5, margin: "0.5rem 0 0.75rem", opacity: 0.9 }}>
           <strong>Paying by card? Enter your billing address like this:</strong>
           <ul style={{ margin: "0.35rem 0 0", paddingLeft: "1.1rem", listStyle: "disc" }}>
            <li><b>Street address:</b> number and street only, for example <i>12635 Shadow Creek Pkwy</i></li>
            <li><b>City</b>, <b>State</b> and <b>ZIP code</b> go in their own boxes. Don't add them to the street line.</li>
            <li>Put apartment or suite numbers in the second address line, if one is shown.</li>
            <li>Use the address your bank has on file for this card.</li>
           </ul>
          </div>
          <div className="shop-paypal" data-lg="shop-paypal" />
         </div>
         <p className="shop-msg" data-lg="shop-msg" role="status" aria-live="polite" />
         <Button type="button" variant="secondary" data-lg="shop-retry" hidden>Retry payment confirmation</Button>
         <p className="shop-paid" data-lg="shop-paid" />
         <p className="shop-fine">Legends XP, coins, ranks, badges and Vault items have no cash value and cannot be exchanged for money or prizes. {bonusOn ? BONUS_COPY.notSaved : "Wins never pay out spins."} All sales are final unless the law requires a refund. Payments are handled by PayPal.</p>
        </section>
        <div className="game-disclaimer">{GAME_CONFIG.welcomeSpins} FREE SPINS TO START, THEN {GAME_CONFIG.dailySpins} FREE SPINS A DAY (HOUSTON TIME) • Spin packs from $1 • No cash, prizes or real-world rewards. Legends XP is for entertainment only.</div>
       </div>
       <aside className="sidebar">
         <section className="panel set-panel" data-lg="set-panel" aria-label="Today's set">
          <button type="button" className="star-card" data-lg="star-card"><img data-lg="star-img" alt="" width={84} height={84} /><span><span className="section-label">LEGEND OF THE DAY</span><b data-lg="star-name" /><small>Wins with this Legend count double toward a record today.</small></span></button>
          <h3>TODAY'S SET</h3>
          <ol className="goals" data-lg="goals" />
          <h3>YOUR WEEK</h3>
          <ol className="week" data-lg="week" />
          <p className="panel-note" data-lg="set-note" />
         </section>
         <section className="panel collection-panel" data-lg="collection-panel"><div className="panel-heading"><div><span className="section-label">YOUR LEGACY</span><h2>LEGENDS COLLECTION</h2></div><span data-lg="collection-count" className="small-chip">0 / {ARTISTS.length}</span></div><div className="collection-grid" data-lg="collection"></div><div className="guardian-shelf" data-lg="guardian-shelf" hidden><span className="section-label">LEGENDARY GUARDIAN</span><div data-lg="guardian-slot"></div></div><div className="progress-track"><div data-lg="collection-progress" className="progress-fill"></div></div><p data-lg="collection-note" className="panel-note">Spin to discover every artist. Tap any portrait to inspect.</p></section>
         <section className="panel panel-special"><div className="panel-heading"><div><span className="section-label">GAME CHANGERS</span><h2>SPECIAL SYMBOLS</h2></div></div><div className="special-grid"><div className="special" data-symbol-id="wild"><img src={symbolUrl("wild")} alt="SPC Wild symbol" /><b>SPC WILD</b><small>Substitutes in lines</small></div><div className="special" data-symbol-id="double-wild"><img src={symbolUrl("double-wild")} alt="713 Double Wild symbol" /><b>713 DOUBLE WILD</b><small>Wild + ×2 line XP</small></div><div className="special" data-symbol-id="bonus"><img src={symbolUrl("bonus")} alt="713 Bonus symbol" /><b>713 BONUS</b><small>{bonusOn ? "3+ win free spins" : "3+ on the board"}</small></div><div className="special" data-symbol-id="double"><img src={symbolUrl("double")} alt="713 Double Bonus symbol" /><b>713 DOUBLE BONUS</b><small>×2 XP on a winning spin</small></div><div className="special" data-symbol-id="triple"><img src={symbolUrl("triple")} alt="SPC Triple Bonus symbol" /><b>SPC TRIPLE BONUS</b><small>×3 XP on a winning spin</small></div></div></section>
         <section className="panel history-panel"><div className="panel-heading"><div><span className="section-label">YOUR LAST SETS</span><h2>SPIN HISTORY</h2></div></div><ol data-lg="history" className="history" /></section>
       </aside>
      </section>
      <section className="lg-container below-grid" data-lg="rules">
       <div className="panel rules-panel"><span className="section-label">HOW TO PLAY</span><h2>THE RULES OF THE MIX</h2><div className="rules-grid"><div><b>01 <span>SPIN</span></b><p>Sign in for {GAME_CONFIG.welcomeSpins} free spins, then get {GAME_CONFIG.dailySpins} free spins each Houston calendar day. Out of spins? Spin packs start at 25 for $1. Every reel stops in sequence.</p></div><div><b>02 <span>MATCH</span></b><p>Three or more contiguous matches from reel one on one of {PAYLINES.length} paylines earn virtual XP. Artist, music and Houston hood symbols all pay on paylines. Fill one reel top to bottom with the same artist for 250 base XP, or the same music or hood symbol for 125, a vertical stack. SPC Wilds substitute on paylines and stacks, and 713 Double Wilds both substitute and double that payline's XP.</p></div><div><b>03 <span>COLLECT</span></b><p>Discover {ARTISTS.map(artist => artist.name).join(', ')}. Every win a Legend is part of adds a play: {RECORDS.map(r => `${r.plays} plays for a ${r.label}`).join(', ')}. Ranks, records and daily goals are for show and never change the odds.</p></div><div><b>04 <span>CELEBRATE</span></b><p>Find three 713 symbols for a 300 XP bonus. Connect six different artists across the six reels, one per reel and moving at most one row from reel to reel, for SPC Unity: 500 base XP once per spin. A Legend anywhere on every reel earns Supreme Legendary: 250 base XP and a badge, and each of those Legends wears a crown. Land the SAME Legend on all six reels for a Legend Sweep: 25,000 XP and that artist's gold Legend card. A 713 Double Bonus doubles a winning spin's XP, an SPC Triple Bonus triples it, and both together multiply it by six.</p></div>{bonusOn && <><div><b>05 <span>FREE SPINS</span></b><p>{BONUS_COPY.freeSpins}</p></div><div><b>06 <span>JACKPOTS</span></b><p>{BONUS_COPY.jackpots}</p></div><div><b>07 <span>THE WHEEL</span></b><p>{BONUS_COPY.wheel}</p></div><div><b>08 <span>POWER-UPS</span></b><p>{BONUS_COPY.power}</p></div></>}</div></div>
       <div className="panel stat-panel"><span className="section-label">YOUR GAME FILE</span><h2>THE NUMBERS</h2><p data-lg="supreme-badge" className="supreme-badge" hidden>✦ SUPREME LEGENDARY</p><div className="supreme-prize"><span className="section-label">SUPREME REWARD</span><h3>THE GOLD CABINET</h3><p>Exclusive gold reel trim and a crowned Supreme Legendary player title.</p><p className="prize-status" data-lg="prize-status" aria-live="polite">LOCKED · WIN SUPREME LEGENDARY</p><Button type="button" variant="secondary" className="prize-equip" data-lg="prize-equip" aria-pressed="false" disabled>LOCKED</Button><small>Cosmetic reward only. No cash value or extra spins.</small></div><div className="stat-line"><span>Total Spins</span><strong data-lg="total-spins">0</strong></div><div className="stat-line"><span>Characters Found</span><strong data-lg="found">0/{ARTISTS.length}</strong></div><div className="stat-line"><span>Completion</span><strong data-lg="completion">0%</strong></div><div className="stat-line"><span>Mode</span><strong data-lg="mode">Guest</strong></div><p className="panel-note">Sign in and your spins, XP and collection are saved to your account.</p></div>
      </section>
      <section className="lg-container symbol-library">
        <div className="library-heading"><div><span className="section-label">THE WHOLE MIX</span><h2>SYMBOL SET</h2></div><p>{ARTISTS.length} artist legends, {HOUSTON_HOODS.length} historic Houston neighborhoods, five special symbols, eight studio &amp; Houston symbols — tap any card to inspect. <a href="/legends/rewards" style={{color:'#ffd76a',textDecoration:'underline'}}>See every XP reward</a> · <a href="/legends/vault" style={{color:'#ffd76a',textDecoration:'underline'}}>Spend coins in the Vault</a> · <Link to="/legends/artists" style={{color:'#ffd76a',textDecoration:'underline'}}>Read every artist bio</Link></p></div>
        <div className="library-group"><div className="lg-label">CHARACTER SYMBOLS</div><div className="library-grid is-eight" data-lg="lib-characters" /></div>
        {import.meta.env.DEV && <BobbyJSpecialGuest />}
        <div className="library-group"><div className="lg-label">HOUSTON HOOD SYMBOLS</div><div className="library-grid is-five" data-lg="lib-hoods" /></div>
        <div className="library-group"><div className="lg-label">SPECIAL SYMBOLS</div><div className="library-grid is-five" data-lg="lib-special" /></div>
        <div className="library-group"><div className="lg-label">MUSIC &amp; HOUSTON SYMBOLS</div><div className="library-grid is-eight" data-lg="lib-music" /></div>
      </section>
      <div className="install-sheet" data-lg="install-sheet" hidden role="dialog" aria-modal="true" aria-labelledby="lg-install-title">
        <div className="install-sheet-backdrop" data-lg="install-close" />
        <div className="install-sheet-card">
          <button type="button" className="install-sheet-close" data-lg="install-close" aria-label="Close">✕</button>
          <img className="install-sheet-icon" src="/games/spc-legends/app/apple-touch-icon.png" alt="" width={72} height={72} />
          <h3 id="lg-install-title">ADD SPC LEGENDS TO YOUR HOME SCREEN</h3>
          <ol>
            <li><span>Tap the <b>Share</b> button <svg className="install-share" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M7 10.5H5.5v10h13v-10H17" /></svg> in your browser bar.</span></li>
            <li><span>Scroll down and tap <b>Add to Home Screen</b>.</span></li>
            <li><span>Tap <b>Add</b>. SPC Legends opens full screen from its own icon.</span></li>
          </ol>
          <p>Your spins, XP and collection are saved to your account, so sign in inside the app if it asks.</p>
        </div>
      </div>
      <div className="share-sheet" data-lg="share-sheet" hidden role="dialog" aria-modal="true" aria-label="Share this win">
        <div className="install-sheet-backdrop" data-lg="share-close" />
        <div className="share-card">
          <button type="button" className="install-sheet-close" data-lg="share-close" aria-label="Close">✕</button>
          <div className="share-frame"><img data-lg="share-img" alt="" /></div>
          <div className="share-actions"><button type="button" className="is-main" data-lg="share-go" hidden>SHARE</button><a data-lg="share-save" download="spc-legends-win.jpg" hidden>SAVE PICTURE</a><button type="button" data-lg="share-copy">COPY LINK</button></div>
          <p data-lg="share-note" role="status" aria-live="polite" />
        </div>
      </div>
      <div className="lg-spotlight" data-lg="spotlight" hidden role="dialog" aria-modal="true" aria-labelledby="lg-spotlight-title">
        <div className="lg-spotlight-backdrop" data-lg="spotlight-close" />
        <div className="lg-spotlight-card">
          <button type="button" className="lg-spotlight-close" data-lg="spotlight-close" aria-label="Close spotlight">✕</button>
          <div className="lg-spotlight-art"><img data-lg="spotlight-img" src={symbolUrl("k-rino")} alt="" /></div>
          <div className="lg-spotlight-body">
            <span className="section-label" data-lg="spotlight-role">SPC LEGEND</span>
            <h3 id="lg-spotlight-title" data-lg="spotlight-title">K-Rino</h3>
            <div className="lg-spotlight-hood" data-lg="spotlight-hood">South Park (MLK Blvd)</div>
            <p className="lg-spotlight-bio" data-lg="spotlight-bio" />
            <div className="spotlight-record" data-lg="spotlight-record" hidden />
          </div>
        </div>
      </div>
    </div>
  );
});

const Review = canPreviewMoves ? lazy(() => import('./signature-review-page')) : null;

const LegendsPage = () => Review && new URLSearchParams(window.location.search).has('signatures') ? (
  <Suspense fallback={<p>Loading Legends…</p>}><Review /></Suspense>
) : (
  <>
    <SEO entry={routeSeo("/legends")} />
    <main className="legends-page">
      <LegendsGame />
      <LegendsInformation />
      {/* outside the game: a quiet pointer to the Series 01 card preview */}
      <p style={{margin:0,padding:"18px 16px 26px",textAlign:"center",fontSize:12,letterSpacing:".08em"}}><Link to="/nft/spc-legends" style={{color:"#bdb7c6",textDecoration:"underline"}}>Series 01 trading cards · preview demo</Link></p>
    </main>
    <Footer />
  </>
);

export default LegendsPage;
