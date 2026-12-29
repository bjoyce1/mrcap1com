import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import CardViewer from "@/features/spc-cards/CardViewer";
import {
  ARTISTS, EDITION_SIZE, NETWORK, PRICE_LABEL, STORAGE_KEY, STORE_PATH, cardId, countFor, distinctArtists,
  editionLabel, emptyState, frontUrl, parseState, purchase, remaining, soldOut, tokenNumber,
  type Copy, type DemoState,
} from "@/features/spc-cards/model";
import TestnetEntry from "@/features/spc-cards-testnet/TestnetEntry";
import "@/features/spc-cards/spc-cards.css";

type Mode = "browse" | "checkout" | "mine";

const load = (): DemoState => {
  try { return parseState(window.localStorage.getItem(STORAGE_KEY)); } catch { return emptyState(); }
};

/**
 * SPC Legends Series 01 trading card storefront, preview only.
 * Demo copies live in this browser alone: no wallet, payment, mint, analytics event or backend call.
 */
const SpcLegendsCards = () => {
  const [state, setState] = useState<DemoState>(load);
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<Mode>("browse");
  const [picked, setPicked] = useState<Copy | null>(null);
  const [justAdded, setJustAdded] = useState(false);
  const display = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* private mode: the demo still works until reload */ }
  }, [state]);

  const name = ARTISTS[index];
  const sold = soldOut(state, index);
  const serial = picked ? picked.s : sold ? EDITION_SIZE : countFor(state, index) + 1;
  const distinct = distinctArtists(state);
  const narrow = () => window.matchMedia("(max-width: 820px)").matches;
  const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const reveal = (el: HTMLElement | null, always = false) => {
    if (el && (always || narrow())) el.scrollIntoView({ block: "start", behavior: still() ? "auto" : "smooth" });
  };

  const browse = (i = index) => { setIndex(i); setPicked(null); setJustAdded(false); setMode("browse"); };
  const choose = (i: number, fromSet = false) => { browse(i); reveal(display.current, fromSet); };
  const openCollection = () => {
    const first = state.items[0] ?? null;
    if (first) setIndex(first.i);
    setPicked(first); setJustAdded(false); setMode("mine");
    if (narrow()) panel.current?.scrollIntoView({ block: "nearest" });
  };
  const view = (copy: Copy) => { setIndex(copy.i); setPicked(copy); setJustAdded(false); reveal(display.current); };
  const buy = () => {
    if (mode !== "checkout") return;
    const result = purchase(state, index);
    if (!result.copy) return;
    setState(result.state); setPicked(result.copy); setJustAdded(true); setMode("mine");
    reveal(display.current);
  };
  const reset = () => { setState(emptyState()); setIndex(0); setPicked(null); setJustAdded(false); setMode("browse"); };

  return (
    <div className="s01-page">
      <SEO
        title="SPC Legends Series 01 Cards Preview | Mr. CAP"
        description="Private preview of the SPC Legends Series 01 digital trading card storefront. Demo data only: no wallet, payment, mint, delivery or real inventory here."
        canonical={`https://mrcap1.com${STORE_PATH}`}
        noIndex
      />
      <Navigation />

      <p className="s01-demo-bar" role="note" data-testid="s01-demo-bar">
        <strong>PREVIEW DEMO</strong>
        <span>$0.00 charged</span>
        <span>No wallet, payment or mint</span>
        <span>Nothing ships, nothing is owned</span>
      </p>

      <main className="s01-wrap">
        <div className="s01-top">
          <Link to="/nft" className="s01-backlink">← NFT Gallery</Link>
          <span className="s01-brand">SPC <i>LEGENDS</i><small>Mr. CAP Legacy · Series 01</small></span>
          <button type="button" className="s01-pill" onClick={openCollection} aria-pressed={mode === "mine"}>
            My collection · {state.items.length}
          </button>
        </div>

        <TestnetEntry />

        <div className="s01-hero">
          <section className="s01-display" aria-label="Card preview" ref={display} style={{ scrollMarginTop: 150 }}>
            <div className="s01-label s01-plate" data-testid="s01-plate">
              <b>DEMO</b>{"  ·  "}{cardId(index)}{"  /  "}{picked ? "Collected" : "Preview"}{"  "}{editionLabel(serial)}
            </div>
            <CardViewer index={index} name={name} serial={serial} />
          </section>

          <section className="s01-info" aria-label="Card details">
            <div className="s01-label">South Park Coalition  /  Series 01</div>
            <h1 className="s01-name">{name}</h1>
            <p className="s01-summary">Houston, Texas · Holographic edition · Digital only · Preview</p>

            <div className="s01-panel" ref={panel} style={{ scrollMarginTop: 150 }}>
              {mode === "browse" && (
                <div>
                  <div className="s01-rule">
                    <strong id="s01-choose">Choose a Legend</strong>
                    <span className="s01-progress" data-testid="s01-progress">{distinct} / {ARTISTS.length} Legends collected</span>
                  </div>
                  <Meter state={state} />
                  <ul className="s01-roster" aria-labelledby="s01-choose">
                    {ARTISTS.map((artist, i) => (
                      <li key={artist}>
                        <button type="button" aria-pressed={i === index} onClick={() => choose(i)}>
                          <img src={frontUrl(i)} alt="" loading="lazy" decoding="async" width={26} height={42} />
                          <span>{artist}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="s01-price">
                    <div><span className="s01-label">Preview price</span><b>19.87</b> USDC</div>
                    <div className="s01-right-text">
                      <span className="s01-label">On {NETWORK} · demo stock</span>
                      <span data-testid="s01-stock">{remaining(state, index)} of {EDITION_SIZE} left in this demo</span>
                    </div>
                  </div>
                  <button type="button" className="s01-primary" disabled={sold} onClick={() => setMode("checkout")}>
                    {sold ? "Sold out in demo" : "Review demo order  →"}
                  </button>
                </div>
              )}

              {mode === "checkout" && (
                <div>
                  <h2>Review demo order</h2>
                  <div className="s01-line"><span>One digital card</span><strong>{name} · {cardId(index)}</strong></div>
                  <div className="s01-line"><span>Edition if this were live</span><strong>{editionLabel(serial)}</strong></div>
                  <div className="s01-line"><span>Network</span><strong>{NETWORK}</strong></div>
                  <div className="s01-line"><span>Preview price</span><strong>{PRICE_LABEL}</strong></div>
                  <div className="s01-line"><span>Charged today</span><strong>$0.00</strong></div>
                  <p>
                    This is a practice run. No wallet is connected, no payment is taken and nothing is minted or shipped.
                    In a live sale, the network fee would appear before you sign and your edition number would be assigned when the purchase goes through.
                  </p>
                  <button type="button" className="s01-primary" onClick={buy}>Simulate purchase</button>
                  <button type="button" className="s01-link" onClick={() => browse()}>Cancel and go back to the set</button>
                </div>
              )}

              {mode === "mine" && (
                <div>
                  <div className="s01-rule">
                    <h2 style={{ margin: 0 }}>My collection</h2>
                    <span className="s01-progress" data-testid="s01-progress">{distinct} / {ARTISTS.length} Legends collected</span>
                  </div>
                  <Meter state={state} />
                  <div role="status">
                    {justAdded && picked ? (
                      <p className="s01-success" data-testid="s01-success">
                        <b>Demo complete. {ARTISTS[picked.i]} {editionLabel(picked.s)} added.</b>
                        $0.00 charged. Nothing was minted and you do not own an NFT; this copy exists only in this browser.
                      </p>
                    ) : (
                      <p>{state.items.length ? "Select a numbered card to view both sides." : "Choose an artist and try a demo purchase to start your set."}</p>
                    )}
                  </div>
                  {state.items.length > 0 && (
                    <ul className="s01-owned" aria-label="Demo copies in this browser">
                      {state.items.map((copy) => (
                        <li key={tokenNumber(copy)}>
                          <button type="button" aria-pressed={picked?.i === copy.i && picked?.s === copy.s} onClick={() => view(copy)}>
                            <img src={frontUrl(copy.i)} alt="" loading="lazy" decoding="async" width={34} height={55} />
                            <span>
                              {ARTISTS[copy.i]}
                              <small>{editionLabel(copy.s)} · Token #{tokenNumber(copy)}<br />{cardId(copy.i)}</small>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <button type="button" className="s01-primary" onClick={() => browse()}>Browse the set  →</button>
                </div>
              )}
            </div>

            <p className="s01-note">
              Preview only. Demo copies are saved in this browser and nowhere else. No wallet, payment, NFT mint,
              physical card or delivery, and no real inventory or transactions are shown.
            </p>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button type="button" className="s01-reset" disabled={state.items.length === 0}>Reset demo</button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Reset this demo?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This clears the {state.items.length} demo {state.items.length === 1 ? "copy" : "copies"} saved in this browser and puts every card back to 01/87. Nothing real is affected.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep my demo set</AlertDialogCancel>
                  <AlertDialogAction onClick={reset}>Reset demo</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </section>
        </div>

        <section className="s01-set" aria-labelledby="s01-set-title">
          <div className="s01-set-head">
            <div>
              <span className="s01-label">The full set · 12 Legends</span>
              <h2 id="s01-set-title">Series 01 gallery</h2>
            </div>
            <p>Pick any card to bring it up top, then drag it or flip it to see the back. Every card is numbered out of {EDITION_SIZE}.</p>
          </div>
          <ul className="s01-grid">
            {ARTISTS.map((artist, i) => {
              const owned = countFor(state, i);
              return (
                <li key={artist}>
                  <button type="button" className="s01-tile" aria-pressed={i === index} onClick={() => choose(i, true)} aria-label={`View ${artist}, ${cardId(i)}`}>
                    <img src={frontUrl(i)} alt={`${artist} Series 01 card front`} loading="lazy" decoding="async" width={500} height={806} />
                    <span className="s01-label">{cardId(i)}</span>
                    <strong>{artist}</strong>
                    <small>{owned >= EDITION_SIZE ? "Sold out in demo" : `${EDITION_SIZE - owned} of ${EDITION_SIZE} left in demo`}{owned > 0 && <> · <em>{owned} in your set</em></>}</small>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="s01-foot"><span>Houston  ★  Est. 1987</span><span>12 artists  /  87 per artist  /  Preview demo</span></div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

const Meter = ({ state }: { state: DemoState }) => (
  <div className="s01-meter" aria-hidden="true">
    {ARTISTS.map((artist, i) => <span key={artist} data-on={countFor(state, i) > 0} />)}
  </div>
);

export default SpcLegendsCards;
