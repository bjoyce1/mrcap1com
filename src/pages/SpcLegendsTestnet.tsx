import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatEther, formatUnits, getAddress, isAddress, type Address } from "viem";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import CardViewer from "@/features/spc-cards/CardViewer";
import { ARTISTS, EDITION_SIZE, STORE_PATH, cardId, editionLabel, frontUrl } from "@/features/spc-cards/model";
import { createAdapter, type Adapter, type Minted, type OwnedCard } from "@/features/spc-cards-testnet/adapter";
import { BYTECODE, CHAIN_ID, PRICE, PRICE_TEXT, RUNTIME_HASH, USDC, addressUrl, tokenUrl, txUrl } from "@/features/spc-cards-testnet/chain";
import { TestnetError, explain } from "@/features/spc-cards-testnet/errors";
import { toChainId } from "@/features/spc-cards-testnet/guard";
import { TESTNET_PATH, isTestnetHost } from "@/features/spc-cards-testnet/host";
import { TESTNET_KEY, parseSaved, settleTx, upsertTx, type Saved, type TxRecord } from "@/features/spc-cards-testnet/storage";
import { useWallets, type WalletOption } from "@/features/spc-cards-testnet/wallets";
import "@/features/spc-cards/spc-cards.css";
import "@/features/spc-cards-testnet/testnet.css";

type Mode = "browse" | "review" | "mine";
type Tone = "info" | "ok" | "error";
interface Status { tone: Tone; text: string; hash?: string }
interface Connection { option: WalletOption; adapter: Adapter }
interface Success extends Minted { account: Address; contract: Address }

const FINAL = ["reverted", "bad-receipt", "wrong-contract", "no-allowance"];
const KIND_LABEL = { deploy: "Deploy test contract", approve: "Approve 19.87 test USDC", mint: "Mint test card" } as const;
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const same = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const usdc = (v: bigint) => Number(formatUnits(v, 6)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
const eth = (v: bigint) => (v > 0n && v < 10n ** 12n ? "under 0.000001" : Number(formatEther(v)).toLocaleString("en-US", { maximumFractionDigits: 6 }));
const fee = (v: bigint | null | undefined) => (v == null ? "shown by your wallet" : `about ${eth(v)} test ETH`);
const loadSaved = (): Saved => { try { return parseSaved(window.localStorage.getItem(TESTNET_KEY)); } catch { return parseSaved(null); } };
const embedded = () => { try { return window.self !== window.top; } catch { return true; } };

const Out = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
);
const Addr = ({ value }: { value: string }) => <Out href={addressUrl(value)}><span className="s01t-mono" title={value}>{short(value)}</span></Out>;

/**
 * SPC Legends Series 01 on Base Sepolia: a real test mint with test funds, for previews and local hosts only.
 * Every transaction is reviewed here, then confirmed by the tester in their own wallet. Nothing is sent automatically,
 * and nothing here reads or writes the offline demo's saved copies, the backend or analytics.
 */
const TestnetStore = () => {
  const queryClient = useQueryClient();
  const wallets = useWallets();
  const reader = useMemo(() => createAdapter(), []);
  const [saved, setSaved] = useState<Saved>(loadSaved);
  const [conn, setConn] = useState<Connection | null>(null);
  const [account, setAccount] = useState<Address | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<Mode>("browse");
  const [picked, setPicked] = useState<OwnedCard | null>(null);
  const [success, setSuccess] = useState<Success | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [deployOpen, setDeployOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const lock = useRef(false);
  const accountRef = useRef<Address | null>(null);
  const display = useRef<HTMLElement>(null);
  const setup = useRef<HTMLElement>(null);
  accountRef.current = account;

  useEffect(() => { try { window.localStorage.setItem(TESTNET_KEY, JSON.stringify(saved)); } catch { /* private mode: state lasts until reload */ } }, [saved]);

  const adapter = conn?.adapter ?? reader;
  const onChain = chainId === CHAIN_ID;
  const refresh = useCallback(() => queryClient.invalidateQueries({ queryKey: ["s01t"] }), [queryClient]);
  const forget = useCallback(() => { setSuccess(null); setPicked(null); setMode("browse"); }, []);

  // a contract address is trusted only after its code hash, token, price and seller all check out on chain
  const check = useQuery({
    queryKey: ["s01t", "contract", saved.contract], enabled: !!saved.contract, retry: false, staleTime: 0, gcTime: 0,
    queryFn: () => reader.validate(saved.contract!),
  });
  const valid = check.isSuccess && same(check.data.address, saved.contract) ? check.data : null;
  const contract = valid?.address ?? null;
  const rejected = check.error instanceof TestnetError && check.error.kind === "wrong-contract";

  const snap = useQuery({
    queryKey: ["s01t", "snap", contract, account], enabled: !!(contract || account), refetchInterval: 20_000,
    queryFn: () => reader.snapshot(contract, account),
  });
  const owned = useQuery({
    queryKey: ["s01t", "owned", contract, account], enabled: !!contract && !!account,
    queryFn: () => reader.owned(contract!, account!),
  });
  const counts = snap.data?.inventory ?? null;
  const minted = counts ? counts[index] : null;
  const soldOut = minted !== null && minted >= EDITION_SIZE;
  const allowanceOk = (snap.data?.allowance ?? 0n) >= PRICE;
  const ready = !!account && onChain && !!contract;
  const fees = useQuery({
    queryKey: ["s01t", "fees", contract, account, index, allowanceOk, deployOpen], enabled: !!account && onChain && (deployOpen || (mode === "review" && !!contract)),
    queryFn: () => reader.fees(account!, contract, index + 1),
  });

  // wallet events: a changed account or network drops anything shown for the old one
  useEffect(() => {
    const provider = conn?.option.provider;
    if (!provider?.on) return;
    const accounts = (list: string[]) => {
      const next = list?.[0] && isAddress(list[0]) ? getAddress(list[0]) : null;
      forget();
      if (!next) { setConn(null); setAccount(null); setChainId(null); setStatus({ tone: "info", text: "Your wallet disconnected from this page." }); return; }
      setAccount(next); setStatus({ tone: "info", text: `Wallet account changed to ${short(next)}. Balances and cards were re-read.` });
    };
    const chain = (id: unknown) => { forget(); setChainId(toChainId(id)); };
    const gone = () => accounts([]);
    provider.on("accountsChanged", accounts); provider.on("chainChanged", chain); provider.on("disconnect", gone);
    return () => { provider.removeListener?.("accountsChanged", accounts); provider.removeListener?.("chainChanged", chain); provider.removeListener?.("disconnect", gone); };
  }, [conn, forget]);

  /** Runs one user-started action at a time and always leaves the result on screen. */
  const run = async (label: string, work: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true; setBusy(label);
    try { await work(); } catch (e) { setStatus({ tone: "error", text: explain(e) }); }
    finally { lock.current = false; setBusy(null); refresh(); }
  };

  /** Waits for a sent transaction, checks it against the chain and records how it ended. */
  const finish = async (tx: TxRecord) => {
    try {
      if (tx.kind === "deploy") {
        const found = await reader.confirmDeploy(tx.hash);
        setSaved((s) => ({ ...settleTx(s, tx.hash, "confirmed", `Contract ${found.address}`), contract: s.contract ?? found.address }));
        setStatus({ tone: "ok", text: `Test contract deployed and verified at ${found.address}. The address is saved in this browser.`, hash: tx.hash });
      } else if (tx.kind === "approve") {
        await reader.confirmApprove(tx.hash, tx.contract!, tx.account);
        setSaved((s) => settleTx(s, tx.hash, "confirmed", "Allowance of exactly 19.87 test USDC confirmed"));
        setStatus({ tone: "ok", text: "Approval confirmed: the contract may take exactly 19.87 test USDC. You can mint now.", hash: tx.hash });
      } else {
        const card = await reader.confirmMint(tx.hash, tx.contract!, tx.account, tx.artist!);
        setSaved((s) => settleTx(s, tx.hash, "confirmed", `${ARTISTS[card.artist - 1]} ${editionLabel(card.serial)}, token #${card.tokenId}`));
        if (same(accountRef.current, tx.account)) {
          setSuccess({ ...card, account: tx.account, contract: tx.contract! });
          setIndex(card.artist - 1); setPicked({ tokenId: card.tokenId, i: card.artist - 1, s: card.serial }); setMode("mine");
          setStatus({ tone: "ok", text: `Minted on Base Sepolia: ${ARTISTS[card.artist - 1]} ${editionLabel(card.serial)}, token #${card.tokenId}.`, hash: tx.hash });
          display.current?.scrollIntoView({ block: "start" });
        }
      }
    } catch (e) {
      if (e instanceof TestnetError && FINAL.includes(e.kind)) setSaved((s) => settleTx(s, tx.hash, "failed", explain(e)));
      throw e;
    }
  };
  const send = async (tx: Omit<TxRecord, "hash" | "status" | "at">, submit: () => Promise<`0x${string}`>, prompt: string) => {
    setStatus({ tone: "info", text: prompt });
    const hash = await submit();
    const record: TxRecord = { ...tx, hash, status: "pending", at: Date.now() };
    setSaved((s) => upsertTx(s, record));
    setStatus({ tone: "info", text: "Sent. Waiting for Base Sepolia to confirm it. Keep this page open.", hash });
    await finish(record);
  };

  // pick saved pending transactions back up after a reload
  const recheck = useCallback(async (list: TxRecord[]) => {
    for (const tx of list) {
      try { if (await reader.included(tx.hash)) await finish(tx); } catch { /* still pending or already recorded as failed */ }
    }
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reader, refresh]);
  const pending = saved.txs.filter((t) => t.status === "pending");
  useEffect(() => { void recheck(loadSaved().txs.filter((t) => t.status === "pending")); }, [recheck]);

  const connect = (option: WalletOption) => run("connect", async () => {
    const next = createAdapter({ provider: option.provider });
    const now = await next.connect();
    forget(); setConn({ option, adapter: next }); setAccount(now.account); setChainId(now.chainId);
    setStatus(now.chainId === CHAIN_ID ? { tone: "ok", text: `Connected ${short(now.account!)} on Base Sepolia.` }
      : { tone: "info", text: `Connected ${short(now.account!)}, but the wallet is on another network. Switch to Base Sepolia to continue.` });
  });
  const switchChain = () => run("switch", async () => { const now = await adapter.switchChain(); setChainId(now.chainId); setStatus({ tone: "ok", text: "Wallet is on Base Sepolia." }); });
  const disconnect = () => run("disconnect", async () => {
    await adapter.disconnect(); forget(); setConn(null); setAccount(null); setChainId(null);
    setStatus({ tone: "info", text: "Disconnected. This page no longer reads your account." });
  });
  const deploy = () => run("deploy", () => send({ kind: "deploy", account: account! }, () => adapter.deploy(account!), "Review and confirm the deployment in your wallet."));
  const approve = () => run("approve", () => send({ kind: "approve", account: account!, contract: contract! }, () => adapter.approve(contract!, account!), "Confirm the approval of exactly 19.87 test USDC in your wallet."));
  const mint = () => run("mint", () => send({ kind: "mint", account: account!, contract: contract!, artist: index + 1 }, () => adapter.mint(contract!, account!, index + 1), `Confirm the mint of ${ARTISTS[index]} in your wallet.`));
  const useAddress = () => {
    const raw = manual.trim();
    if (!isAddress(raw, { strict: false })) { setStatus({ tone: "error", text: "That is not a valid contract address. It should be 0x followed by 40 characters." }); return; }
    forget(); setSaved((s) => ({ ...s, contract: getAddress(raw.toLowerCase()) })); setManual("");
    setStatus({ tone: "info", text: "Checking that address against the supplied contract on Base Sepolia." });
  };
  const forgetContract = () => { forget(); setSaved((s) => ({ ...s, contract: null })); setStatus({ tone: "info", text: "Contract address removed from this browser. The contract itself stays on Base Sepolia." }); };
  const copy = async () => {
    try { await navigator.clipboard.writeText(contract!); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    catch { setStatus({ tone: "info", text: `Copy this address by hand: ${contract}` }); }
  };

  const choose = (i: number, scroll = false) => { setIndex(i); setPicked(null); setSuccess(null); setMode("browse"); if (scroll) display.current?.scrollIntoView({ block: "start" }); };
  const view = (card: OwnedCard) => { setIndex(card.i); setPicked(card); if (window.matchMedia("(max-width: 820px)").matches) display.current?.scrollIntoView({ block: "start" }); };
  const openMine = () => { const first = owned.data?.[0] ?? null; if (first) setIndex(first.i); setPicked(first); setSuccess(null); setMode("mine"); };

  const name = ARTISTS[index];
  const serial = picked ? picked.s : minted === null ? 1 : Math.min(minted + 1, EDITION_SIZE);
  const sellerIsBuyer = !!valid && same(valid.seller, account);
  const working = busy !== null;
  const next = !wallets.length ? "No browser wallet found" : !account ? "Connect wallet to start" : !onChain ? "Switch wallet to Base Sepolia"
    : !saved.contract ? "Set up the test contract first" : !contract ? (check.isLoading ? "Checking the contract…" : "Fix the test contract first") : soldOut ? "Sold out on the test contract" : "Review test purchase  →";
  const primary = () => {
    if (!account) { if (wallets.length === 1) connect(wallets[0]); else setup.current?.scrollIntoView({ block: "start" }); }
    else if (!onChain) switchChain();
    else if (!contract) setup.current?.scrollIntoView({ block: "start" });
    else setMode("review");
  };

  return (
    <div className="s01-page s01t">
      <SEO
        title="SPC Legends Series 01 Base Sepolia Test Mint | Mr. CAP"
        description="Private Base Sepolia test page for SPC Legends Series 01 cards. Testnet only: no real money or value, public test transactions and no physical shipping."
        canonical={`https://mrcap1.com${TESTNET_PATH}`}
        noIndex
      />
      <Navigation />

      <p className="s01-demo-bar s01t-bar" role="note" data-testid="s01t-bar">
        <strong>TESTNET ONLY</strong>
        <span>No real money or value</span>
        <span>Transactions are public on Base Sepolia</span>
        <span>No physical shipping</span>
      </p>

      <main className="s01-wrap">
        <div className="s01-top">
          <Link to={STORE_PATH} className="s01-backlink">← Back to the offline demo</Link>
          <span className="s01-brand">SPC <i>LEGENDS</i><small>Series 01 · Base Sepolia test mint</small></span>
          <button type="button" className="s01-pill" onClick={openMine} aria-pressed={mode === "mine"}>
            My test NFTs{owned.data ? ` · ${owned.data.length}` : ""}
          </button>
        </div>

        {embedded() && (
          <p className="s01t-frame" data-testid="s01t-frame">
            <b>Open this page in its own browser tab.</b>
            Browser wallets usually cannot reach a page shown inside the editor. <Out href={window.location.href}>Open the standalone preview tab</Out>, then connect there.
          </p>
        )}

        <section className="s01t-setup" aria-label="Test setup" ref={setup} style={{ scrollMarginTop: 150 }}>
          <div className="s01t-card" data-testid="s01t-wallet">
            <span className="s01-label">Step 1</span>
            <h2>Browser wallet</h2>
            {!account ? (
              wallets.length === 0 ? (
                <p data-testid="s01t-nowallet">
                  <strong>No browser wallet was found in this tab.</strong> Install a wallet extension such as MetaMask, or open this page in your wallet app's browser, then reload. There is no other way to connect here.
                </p>
              ) : (
                <>
                  <p>Connecting only shares your public account address. This page never asks for a secret phrase, a private key or a signature.</p>
                  {wallets.map((w) => (
                    <button key={w.id} type="button" className="s01t-btn s01t-go" disabled={working} onClick={() => connect(w)}>
                      {w.icon && <img src={w.icon} alt="" />}Connect {w.name}
                    </button>
                  ))}
                </>
              )
            ) : (
              <>
                <div className="s01t-kv"><span>Account</span><strong><Addr value={account} /></strong></div>
                <div className="s01t-kv"><span>Network</span><strong data-testid="s01t-network">{onChain ? "Base Sepolia (84532)" : `Wrong network (chain ${chainId ?? "unknown"})`}</strong></div>
                <div className="s01t-kv"><span>Test ETH for gas</span><strong>{snap.data ? `${eth(snap.data.eth)} ETH` : "…"}</strong></div>
                <div className="s01t-kv"><span>Test USDC</span><strong>{snap.data ? `${usdc(snap.data.usdc)} USDC` : "…"}</strong></div>
                {!onChain && <button type="button" className="s01t-btn s01t-go" disabled={working} onClick={switchChain}>Switch to Base Sepolia</button>}
                <button type="button" className="s01t-btn" disabled={working} onClick={disconnect}>Disconnect</button>
              </>
            )}
          </div>

          <div className="s01t-card" data-testid="s01t-contract">
            <span className="s01-label">Step 2</span>
            <h2>Test contract</h2>
            {contract && valid ? (
              <>
                <p>Verified against the supplied contract: matching code, Circle test USDC, 19.87 price.</p>
                <div className="s01t-kv"><span>Collection</span><strong className="s01t-mono" data-testid="s01t-address">{contract}</strong></div>
                <div className="s01t-kv"><span>Seller</span><strong><Addr value={valid.seller} /></strong></div>
                <button type="button" className="s01t-btn" onClick={copy}>{copied ? "Copied" : "Copy address"}</button>
                <Out href={addressUrl(contract)}>View on BaseScan</Out>
                <p style={{ marginTop: 10 }}>Paste this address on another device to use the same contract there. No need to deploy again.</p>
                <button type="button" className="s01-reset" disabled={working} onClick={forgetContract}>Forget this address</button>
              </>
            ) : saved.contract ? (
              <>
                <div className="s01t-kv"><span>Address</span><strong className="s01t-mono">{saved.contract}</strong></div>
                {check.isLoading || check.isFetching ? <p>Checking this address on Base Sepolia…</p> : (
                  <p className="s01t-status" data-tone="error" role="alert" data-testid="s01t-contract-error">
                    {explain(check.error)} {rejected ? "Approvals and mints stay locked." : ""}
                  </p>
                )}
                {!rejected && !check.isFetching && <button type="button" className="s01t-btn" onClick={() => check.refetch()}>Check again</button>}
                <button type="button" className="s01-reset" disabled={working} onClick={forgetContract}>Forget this address</button>
              </>
            ) : (
              <>
                <p>No test contract yet. Deploy it once from your wallet, or paste the address of one you already deployed.</p>
                <button type="button" className="s01t-btn s01t-go" disabled={working || !account || !onChain} onClick={() => setDeployOpen(true)}>Review deployment</button>
                {(!account || !onChain) && <p style={{ marginTop: 8 }}>Connect a wallet on Base Sepolia to deploy.</p>}
                <label className="s01-label" htmlFor="s01t-manual" style={{ display: "block", marginTop: 14 }}>Use an existing test contract</label>
                <input id="s01t-manual" className="s01t-input s01t-mono" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="0x…" autoComplete="off" spellCheck={false} />
                <button type="button" className="s01t-btn" disabled={!manual.trim()} onClick={useAddress}>Check and use this address</button>
              </>
            )}
          </div>

          <div className="s01t-card">
            <span className="s01-label">What you need</span>
            <h2>Before you start</h2>
            <ul>
              <li>This page in a standalone preview tab, not inside the editor.</li>
              <li>A browser wallet such as MetaMask, set to <strong>Base Sepolia</strong> (chain 84532). This page can add the network for you.</li>
              <li>Base Sepolia test ETH for gas: <Out href="https://docs.base.org/get-started/get-funds">Base faucet guide</Out>. Pick Base Sepolia, not Ethereum Sepolia.</li>
              <li>Circle test USDC: <Out href="https://faucet.circle.com/">faucet.circle.com</Out>. Choose USDC and the network Base Sepolia.</li>
            </ul>
            <p>The on-chain token is a plain receipt image. The full interactive artwork lives here on this page.</p>
          </div>
        </section>

        <div className="s01-hero">
          <section className="s01-display" aria-label="Card preview" ref={display} style={{ scrollMarginTop: 150 }}>
            <div className="s01-label s01-plate" data-testid="s01t-plate">
              <b>TESTNET</b>{"  ·  "}{cardId(index)}{"  /  "}{picked ? "Minted" : minted === null ? "Artwork" : "Next"}{"  "}{editionLabel(serial)}
            </div>
            <CardViewer index={index} name={name} serial={serial} />
          </section>

          <section className="s01-info" aria-label="Card details">
            <div className="s01-label">South Park Coalition  /  Series 01  /  Test</div>
            <h1 className="s01-name">{name}</h1>
            <p className="s01-summary">Houston, Texas · Holographic edition · Base Sepolia test token · No value</p>

            <div className="s01-panel">
              {status && (
                <p className="s01t-status" data-tone={status.tone} role="status" data-testid="s01t-status">
                  {status.text}{status.hash && <> <Out href={txUrl(status.hash)}>View transaction</Out></>}
                </p>
              )}

              {mode === "browse" && (
                <div>
                  <div className="s01-rule">
                    <strong id="s01t-choose">Choose a Legend</strong>
                    <span className="s01-progress">{counts ? `${counts.reduce((a, b) => a + b, 0)} minted on chain` : "Stock loads from the contract"}</span>
                  </div>
                  <ul className="s01-roster" aria-labelledby="s01t-choose">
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
                    <div><span className="s01-label">Test price</span><b>19.87</b> test USDC</div>
                    <div className="s01-right-text">
                      <span className="s01-label">On Base Sepolia</span>
                      <span data-testid="s01t-stock">{minted === null ? "Stock unknown until a contract is set" : `${minted} of ${EDITION_SIZE} minted`}</span>
                    </div>
                  </div>
                  <button type="button" className="s01-primary" disabled={working || !wallets.length || soldOut || (!!saved.contract && !contract && check.isLoading)} onClick={primary}>{next}</button>
                </div>
              )}

              {mode === "review" && ready && valid && (
                <div>
                  <h2>Review test purchase</h2>
                  <div className="s01-line"><span>Legend</span><strong>{name} · {cardId(index)} · artist {index + 1} of 12</strong></div>
                  <div className="s01-line"><span>Serial</span><strong>Set by the contract at mint. Next is {editionLabel(serial)}</strong></div>
                  <div className="s01-line"><span>Minted so far</span><strong>{minted} of {EDITION_SIZE}</strong></div>
                  <div className="s01-line"><span>Price</span><strong>{PRICE_TEXT}<br /><small>{PRICE.toString()} units, six decimals</small></strong></div>
                  <div className="s01-line"><span>Seller</span><strong><Addr value={valid.seller} /></strong></div>
                  <div className="s01-line"><span>Buyer</span><strong><Addr value={account!} /></strong></div>
                  <div className="s01-line"><span>Collection</span><strong><Addr value={contract!} /></strong></div>
                  <div className="s01-line"><span>Test USDC token</span><strong><Addr value={USDC} /></strong></div>
                  <div className="s01-line"><span>Your balances</span><strong>{snap.data ? `${eth(snap.data.eth)} test ETH · ${usdc(snap.data.usdc)} test USDC` : "…"}</strong></div>
                  <div className="s01-line"><span>Approved so far</span><strong data-testid="s01t-allowance">{usdc(snap.data?.allowance ?? 0n)} test USDC</strong></div>
                  <div className="s01-line"><span>Test gas</span><strong>{allowanceOk ? `Mint: ${fee(fees.data?.mint)}` : `Approval: ${fee(fees.data?.approve)}. Mint fee shows after approval`}</strong></div>
                  <div className="s01-line"><span>ETH sent with either step</span><strong>0</strong></div>
                  {sellerIsBuyer && (
                    <p className="s01t-warn" data-testid="s01t-same">
                      <strong>Buyer and seller are the same account.</strong> The 19.87 test USDC leaves and returns to this wallet, so only gas is spent. Switch to a second account to see funds move.
                    </p>
                  )}
                  {snap.data && snap.data.usdc < PRICE && <p className="s01t-warn">This account holds less than 19.87 test USDC. Get more from the Circle faucet before minting.</p>}
                  <div className="s01t-steps">
                    <button type="button" className="s01-primary" data-done={allowanceOk} disabled={working || allowanceOk} onClick={approve}>
                      {allowanceOk ? "1. Approved: exactly 19.87 test USDC" : busy === "approve" ? "1. Approving… check your wallet" : "1. Approve exactly 19.87 test USDC"}
                    </button>
                    <button type="button" className="s01-primary" disabled={working || !allowanceOk || soldOut} onClick={mint}>
                      {busy === "mint" ? "2. Minting… check your wallet" : soldOut ? "Sold out on the test contract" : `2. Mint ${name} test card`}
                    </button>
                  </div>
                  <p>Each step opens your wallet for you to confirm. Nothing is sent without that. The approval is for this one purchase only.</p>
                  <button type="button" className="s01-link" disabled={working} onClick={() => setMode("browse")}>Cancel and go back to the set</button>
                </div>
              )}
              {mode === "review" && !(ready && valid) && (
                <div>
                  <p>The wallet, network or contract changed. Go back and review again.</p>
                  <button type="button" className="s01-primary" onClick={() => setMode("browse")}>Back to the set</button>
                </div>
              )}

              {mode === "mine" && (
                <div>
                  <div className="s01-rule">
                    <h2 style={{ margin: 0 }}>My test NFTs</h2>
                    <span className="s01-progress">{owned.data ? `${new Set(owned.data.map((c) => c.i)).size} / ${ARTISTS.length} Legends` : ""}</span>
                  </div>
                  {success && same(success.account, account) && (
                    <p className="s01-success" data-testid="s01t-success">
                      <b>Minted. {ARTISTS[success.artist - 1]} {editionLabel(success.serial)}</b>
                      Token #{success.tokenId.toString()} on Base Sepolia, owned by {short(success.account)}. Test token only, no value.{" "}
                      <Out href={txUrl(success.hash)}>Transaction</Out>{" · "}<Out href={tokenUrl(success.contract, success.tokenId)}>Token</Out>
                    </p>
                  )}
                  {!account || !contract ? <p>Connect your wallet and set the test contract to read your cards from Base Sepolia.</p>
                    : owned.isLoading ? <p>Reading your cards from the contract…</p>
                    : owned.isError ? <><p className="s01t-status" data-tone="error">{explain(owned.error)}</p><button type="button" className="s01t-btn" onClick={() => owned.refetch()}>Try again</button></>
                    : owned.data!.length === 0 ? <p>This account owns no test cards on this contract yet.</p>
                    : (
                      <>
                        <p>Read live from the contract for {short(account)}. Select a numbered card to view both sides.</p>
                        <ul className="s01-owned" aria-label="Test cards owned on Base Sepolia" data-testid="s01t-owned">
                          {owned.data!.map((card) => (
                            <li key={card.tokenId.toString()}>
                              <button type="button" aria-pressed={picked?.tokenId === card.tokenId} onClick={() => view(card)}>
                                <img src={frontUrl(card.i)} alt="" loading="lazy" decoding="async" width={34} height={55} />
                                <span>{ARTISTS[card.i]}<small>{editionLabel(card.s)} · Token #{card.tokenId.toString()}<br />{cardId(card.i)}</small></span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  <button type="button" className="s01-primary" onClick={() => choose(index)}>Browse the set  →</button>
                </div>
              )}
            </div>

            <p className="s01-note">
              Testnet only. Test tokens have no value and carry no commercial rights. Every transaction is public on Base Sepolia.
              Nothing ships. The offline demo and its saved copies are separate and untouched.
            </p>
          </section>
        </div>

        {saved.txs.length > 0 && (
          <section className="s01t-log" aria-labelledby="s01t-log-title" data-testid="s01t-log">
            <h2 id="s01t-log-title">Test transactions from this browser</h2>
            {pending.length > 0 && <button type="button" className="s01t-btn" disabled={working} onClick={() => run("recheck", () => recheck(pending))}>Check pending again</button>}
            <ol>
              {saved.txs.map((tx) => (
                <li key={tx.hash}>
                  <b>{KIND_LABEL[tx.kind]}</b>
                  <span className="s01t-tag" data-s={tx.status}>{tx.status}</span>
                  <Out href={txUrl(tx.hash)}><span className="s01t-mono">{short(tx.hash)}</span></Out>
                  <span>from {short(tx.account)}</span>
                  {tx.note && <small>{tx.note}</small>}
                </li>
              ))}
            </ol>
          </section>
        )}

        <section className="s01-set" aria-labelledby="s01t-set-title">
          <div className="s01-set-head">
            <div>
              <span className="s01-label">The full set · 12 Legends</span>
              <h2 id="s01t-set-title">Series 01 gallery</h2>
            </div>
            <p>Pick any card to bring it up top, then drag it or flip it to see the back. Every card is numbered out of {EDITION_SIZE}.</p>
          </div>
          <ul className="s01-grid">
            {ARTISTS.map((artist, i) => {
              const mine = owned.data?.filter((c) => c.i === i).length ?? 0;
              return (
                <li key={artist}>
                  <button type="button" className="s01-tile" aria-pressed={i === index} onClick={() => choose(i, true)} aria-label={`View ${artist}, ${cardId(i)}`}>
                    <img src={frontUrl(i)} alt={`${artist} Series 01 card front`} loading="lazy" decoding="async" width={500} height={806} />
                    <span className="s01-label">{cardId(i)}</span>
                    <strong>{artist}</strong>
                    <small>{counts ? (counts[i] >= EDITION_SIZE ? "Sold out on testnet" : `${counts[i]} of ${EDITION_SIZE} minted`) : "Test stock not loaded"}{mine > 0 && <> · <em>{mine} yours</em></>}</small>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="s01-foot"><span>Houston  ★  Est. 1987</span><span>12 artists  /  87 per artist  /  Base Sepolia test</span></div>
        </section>
      </main>

      <AlertDialog open={deployOpen} onOpenChange={setDeployOpen}>
        <AlertDialogContent className="s01t-review">
          <AlertDialogHeader>
            <AlertDialogTitle>Deploy the test contract?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div style={{ fontSize: 14, lineHeight: 1.55, color: "#bebdc8" }}>
                <p>This sends one transaction on Base Sepolia from your wallet. You confirm it there.</p>
                <ul style={{ margin: "10px 0", paddingLeft: 18 }}>
                  <li>Contract: SPCSeries01Test, the supplied compiled code, {(BYTECODE.length - 2) / 2} bytes, no settings to enter.</li>
                  <li>Seller forever: {account ? short(account) : "your account"}. Test USDC from every mint goes to this account and it can never be changed.</li>
                  <li>Price fixed at {PRICE_TEXT}. 12 Legends, 87 copies each.</li>
                  <li>Test gas: {fee(fees.data?.deploy)}. No ETH is sent beyond gas.</li>
                  <li style={{ overflowWrap: "anywhere" }}>Expected code hash: {RUNTIME_HASH}</li>
                </ul>
                <p>The transaction and the contract are public and permanent on the test network.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not now</AlertDialogCancel>
            <AlertDialogAction onClick={deploy}>Confirm in wallet</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Footer />
    </div>
  );
};

/** Fails closed: anywhere but a preview or local host, this page sends visitors back to the offline demo. */
const SpcLegendsTestnet = () =>
  isTestnetHost(window.location.hostname) ? <TestnetStore /> : <Navigate to={STORE_PATH} replace />;

export default SpcLegendsTestnet;
