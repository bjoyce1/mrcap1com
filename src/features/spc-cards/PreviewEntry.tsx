import { Link } from "react-router-dom";
import { ARTISTS, STORE_PATH, frontUrl } from "./model";
import "./spc-cards.css";

/** Entry point on the NFT gallery for the Series 01 trading card preview. */
const PreviewEntry = () => (
  <section className="s01-entry" aria-labelledby="s01-entry-title">
    <div className="container mx-auto px-4 max-w-5xl">
      <div className="s01-entry-card">
        <div>
          <span className="s01-label">Preview · demo only · nothing for sale</span>
          <h2 id="s01-entry-title">SPC Legends Series 01</h2>
          <p>
            Twelve South Park Coalition Legends as encased holographic trading cards, 87 numbered editions each.
            Turn them over, flip through the set and walk through a practice order. No wallet, no payment, no mint.
          </p>
          <Link to={STORE_PATH} className="s01-entry-cta">Preview the card store</Link>
        </div>
        <div className="s01-entry-fan" aria-hidden="true">
          {[1, 0, 3].map((i) => <img key={i} src={frontUrl(i)} alt="" loading="lazy" decoding="async" width={118} height={190} title={ARTISTS[i]} />)}
        </div>
      </div>
    </div>
  </section>
);

export default PreviewEntry;
