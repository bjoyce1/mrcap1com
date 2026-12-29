import { Link } from "react-router-dom";
import { TESTNET_PATH, isTestnetHost } from "./host";
import "./entry.css";

/** Link from the offline demo to the Base Sepolia test page. Renders nothing on the live site. */
const TestnetEntry = () => {
  if (typeof window === "undefined" || !isTestnetHost(window.location.hostname)) return null;
  return (
    <aside className="s01t-entry" aria-label="Base Sepolia testnet option" data-testid="s01t-entry">
      <div>
        <b>Base Sepolia · testnet only</b>
        <strong>Try a real test mint</strong>
        <span>Connect a browser wallet and mint a numbered test card with test funds. No real money or value. This demo below stays offline.</span>
      </div>
      <Link to={TESTNET_PATH}>Open Base Sepolia test mint  →</Link>
    </aside>
  );
};

export default TestnetEntry;
