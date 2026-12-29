import {
  createPublicClient, createWalletClient, custom, encodeFunctionData, getAddress, http, isAddress, keccak256,
  parseEventLogs, type Address, type Hex, type Transport,
} from "viem";
import { ABI, ADD_CHAIN_PARAMS, ARTIST_COUNT, BYTECODE, CAP, CHAIN, CHAIN_HEX, CHAIN_ID, ERC20, PRICE, RPC_URL, RUNTIME_HASH, USDC, tokenParts } from "./chain";
import { fail } from "./errors";
import { guardProvider, toChainId, type Eip1193, type Permit } from "./guard";

export interface Validated { address: Address; seller: Address }
export interface Snapshot { eth: bigint; usdc: bigint; allowance: bigint | null; inventory: number[] | null }
export interface Minted { tokenId: bigint; serial: number; artist: number; hash: Hex }
export interface OwnedCard { tokenId: bigint; i: number; s: number }
export interface Options { provider?: Eip1193 | null; readTransport?: Transport; pollingInterval?: number; receiptTimeout?: number }

const same = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const MAX_OWNED = ARTIST_COUNT * CAP;
const PAGE = 20;

/**
 * Everything the test page may do on Base Sepolia. Reads go to the public Base Sepolia endpoint;
 * the wallet is asked only for the account, the network and the three reviewed transactions:
 * deploy the supplied contract, approve exactly 19.87 test USDC to a validated contract, mint one card.
 */
export function createAdapter({ provider = null, readTransport, pollingInterval = 2000, receiptTimeout = 180_000 }: Options = {}) {
  const pub = createPublicClient({ chain: CHAIN, transport: readTransport ?? http(RPC_URL, { retryCount: 1 }), pollingInterval });
  let permit: Permit | null = null;
  let writing = false;
  const guarded = provider ? guardProvider(provider, () => { const p = permit; permit = null; return p; }) : null;
  const wallet = guarded ? createWalletClient({ chain: CHAIN, transport: custom(guarded, { retryCount: 0 }) }) : null;
  const need = () => { if (!guarded || !wallet) throw fail("no-wallet", "No browser wallet is connected."); return guarded; };

  const live = async () => {
    const g = need();
    const [accounts, chain] = await Promise.all([g.request({ method: "eth_accounts" }), g.request({ method: "eth_chainId" })]);
    const first = (accounts as string[])?.[0];
    return { account: first && isAddress(first) ? getAddress(first) : null, chainId: toChainId(chain) };
  };
  /** Rechecks the live wallet. Called before every simulation and again right before the wallet prompt. */
  const ready = async (account: Address) => {
    const now = await live();
    if (!now.account) throw fail("no-account", "Your wallet is locked or disconnected. Connect it again.");
    if (!same(now.account, account)) throw fail("account-changed", "Your wallet account changed. Review again with the account you want to use.");
    if (now.chainId !== CHAIN_ID) throw fail("wrong-chain", "Your wallet is not on Base Sepolia. Switch the network, then try again.");
  };
  const exclusive = async <T,>(work: () => Promise<T>): Promise<T> => {
    if (writing) throw fail("busy", "A wallet request is already open. Finish or reject it in your wallet first.");
    writing = true;
    try { return await work(); } finally { permit = null; writing = false; }
  };
  const read = (address: Address, functionName: string, args: unknown[] = []) =>
    pub.readContract({ address, abi: ABI, functionName, args } as any) as Promise<any>;

  /** Proves an address runs the supplied contract before anything trusts it. */
  const validate = async (input: string): Promise<Validated> => {
    const raw = String(input ?? "").trim();
    if (!isAddress(raw, { strict: false })) throw fail("wrong-contract", "That is not a valid contract address. It should be 0x followed by 40 characters.");
    const address = getAddress(raw);
    const code = await pub.getCode({ address });
    if (!code || code === "0x") throw fail("wrong-contract", "There is no contract at this address on Base Sepolia.");
    if (keccak256(code) !== RUNTIME_HASH) throw fail("wrong-contract", "This address runs different code than the SPC Legends test contract, so it was rejected.");
    const [usdc, price, seller] = await Promise.all([read(address, "USDC"), read(address, "PRICE"), read(address, "seller")]);
    if (!same(usdc, USDC)) throw fail("wrong-contract", "This contract is not paid in Circle test USDC, so it was rejected.");
    if (price !== PRICE) throw fail("wrong-contract", "This contract does not charge exactly 19.87 test USDC, so it was rejected.");
    if (!isAddress(seller) || /^0x0{40}$/i.test(seller)) throw fail("wrong-contract", "This contract has no seller, so it was rejected.");
    return { address, seller: getAddress(seller) };
  };

  const inventory = async (contract: Address): Promise<number[]> => {
    const counts = (await read(contract, "inventory")) as readonly (number | bigint)[];
    if (!Array.isArray(counts) || counts.length !== ARTIST_COUNT) throw fail("wrong-contract", "The contract returned an unexpected inventory.");
    return counts.map(Number);
  };
  const usdcBalance = (account: Address) => pub.readContract({ address: USDC, abi: ERC20, functionName: "balanceOf", args: [account] } as any) as Promise<bigint>;
  const allowanceOf = (account: Address, contract: Address) => pub.readContract({ address: USDC, abi: ERC20, functionName: "allowance", args: [account, contract] } as any) as Promise<bigint>;

  const snapshot = async (contract: Address | null, account: Address | null): Promise<Snapshot> => {
    const [eth, usdc, allowance, counts] = await Promise.all([
      account ? pub.getBalance({ address: account }) : 0n,
      account ? usdcBalance(account) : 0n,
      account && contract ? allowanceOf(account, contract) : null,
      contract ? inventory(contract) : null,
    ]);
    return { eth, usdc, allowance, inventory: counts };
  };

  const settled = async (hash: Hex) => {
    const receipt = await pub.waitForTransactionReceipt({ hash, timeout: receiptTimeout, pollingInterval });
    if (receipt.status !== "success") throw fail("reverted", "The transaction was included but reverted on Base Sepolia. Nothing changed except the test gas spent.");
    return receipt;
  };
  const approveArgs = (contract: Address) => ({ address: USDC, abi: ERC20, functionName: "approve", args: [contract, PRICE] }) as const;
  const mintArgs = (contract: Address, artist: number) => ({ address: contract, abi: ABI, functionName: "mint", args: [artist] }) as const;
  const checkArtist = (artist: number) => {
    if (!Number.isInteger(artist) || artist < 1 || artist > ARTIST_COUNT) throw fail("bad-artist", "Pick one of the 12 Legends first.");
  };

  return {
    hasWallet: !!guarded,
    live,
    validate,
    snapshot,
    inventory,

    /** Asks the wallet for the account. Only ever called from an explicit click. */
    async connect() {
      const accounts = (await need().request({ method: "eth_requestAccounts" })) as string[];
      if (!accounts?.[0] || !isAddress(accounts[0])) throw fail("no-account", "Your wallet did not share an account.");
      return live();
    },
    /** Switches to Base Sepolia, offering to add it when the wallet has never seen it. */
    async switchChain() {
      const g = need();
      try {
        await g.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_HEX }] });
      } catch (e: any) {
        const unknown = [e, e?.cause, e?.data?.originalError].some((x) => x?.code === 4902) || /unrecognized chain|not been added|wallet_addEthereumChain/i.test(String(e?.message));
        if (!unknown) throw e;
        await g.request({ method: "wallet_addEthereumChain", params: [ADD_CHAIN_PARAMS] });
      }
      const now = await live();
      if (now.chainId !== CHAIN_ID) throw fail("wrong-chain", "Your wallet is still on another network. Choose Base Sepolia in the wallet.");
      return now;
    },
    /** Best effort: asks the wallet to forget this site. The page forgets the account either way. */
    async disconnect() {
      try { await guarded?.request({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] }); } catch { /* not every wallet supports it */ }
    },

    /** Test gas estimates in wei for the review screens; null where a dry run cannot succeed yet. */
    async fees(account: Address, contract: Address | null, artist: number | null) {
      const price = await pub.getGasPrice();
      const quote = async (run: () => Promise<bigint>) => { try { return (await run()) * price; } catch { return null; } };
      return {
        deploy: contract ? null : await quote(() => pub.estimateGas({ account, data: BYTECODE })),
        approve: contract ? await quote(() => pub.estimateContractGas({ account, ...approveArgs(contract) })) : null,
        mint: contract && artist ? await quote(() => pub.estimateContractGas({ account, ...mintArgs(contract, artist) } as any)) : null,
      };
    },

    /** Deploys the supplied bytecode with no arguments. The confirming account becomes the seller for good. */
    deploy: (account: Address) => exclusive(async () => {
      need(); await ready(account);
      if ((await pub.getBalance({ address: account })) === 0n) throw fail("no-gas", "This account has no Base Sepolia test ETH for the network fee. Get test ETH from a faucet first.");
      await pub.estimateGas({ account, data: BYTECODE });
      await ready(account);
      permit = { from: account, to: null, data: BYTECODE };
      return wallet!.deployContract({ abi: ABI, bytecode: BYTECODE, account, chain: CHAIN } as any);
    }),
    async confirmDeploy(hash: Hex): Promise<Validated> {
      const receipt = await settled(hash);
      if (receipt.to || !receipt.contractAddress) throw fail("bad-receipt", "That transaction did not create a contract.");
      for (let attempt = 0; ; attempt++) {
        try {
          const found = await validate(receipt.contractAddress);
          if (!same(found.seller, receipt.from)) throw fail("wrong-contract", "The new contract reports a different seller than its deployer, so it was rejected.");
          return found;
        } catch (e: any) {
          // a just-mined contract can take a moment to appear on the public endpoint
          if (attempt >= 4 || !/no contract at this address/i.test(String(e?.message))) throw e;
          await new Promise((r) => setTimeout(r, pollingInterval));
        }
      }
    },

    /** Approves exactly 19.87 test USDC, never more, to a contract validated a moment ago. */
    approve: (contract: Address, account: Address) => exclusive(async () => {
      need(); await ready(account);
      const target = (await validate(contract)).address;
      await pub.simulateContract({ account, ...approveArgs(target) });
      await ready(account);
      permit = { from: account, to: USDC, data: encodeFunctionData(approveArgs(target)) };
      return wallet!.writeContract({ account, chain: CHAIN, ...approveArgs(target) });
    }),
    async confirmApprove(hash: Hex, contract: Address, account: Address) {
      const receipt = await settled(hash);
      if (!same(receipt.to, USDC) || !same(receipt.from, account)) throw fail("bad-receipt", "That transaction is not this account's test USDC approval.");
      const allowance = await allowanceOf(account, contract);
      if (allowance < PRICE) throw fail("no-allowance", "The approval confirmed, but the allowance is below 19.87 test USDC. Approve again.");
      return allowance;
    },

    /** Mints one card for a one-based artist number, after re-reading stock, balance and allowance. */
    mint: (contract: Address, account: Address, artist: number) => exclusive(async () => {
      need(); checkArtist(artist); await ready(account);
      const target = (await validate(contract)).address;
      const now = await snapshot(target, account);
      if (now.inventory![artist - 1] >= CAP) throw fail("sold-out", "This Legend is sold out on the test contract: all 87 copies are minted. Pick another Legend.");
      if (now.usdc < PRICE) throw fail("no-usdc", "This account holds less than 19.87 test USDC. Get Base Sepolia test USDC from the Circle faucet first.");
      if ((now.allowance ?? 0n) < PRICE) throw fail("no-allowance", "Approve exactly 19.87 test USDC first, then mint.");
      if (now.eth === 0n) throw fail("no-gas", "This account has no Base Sepolia test ETH for the network fee. Get test ETH from a faucet first.");
      await pub.simulateContract({ account, ...mintArgs(target, artist) } as any);
      await ready(account);
      permit = { from: account, to: target, data: encodeFunctionData(mintArgs(target, artist)) };
      return wallet!.writeContract({ account, chain: CHAIN, ...mintArgs(target, artist) } as any);
    }),
    /** Reads the serial from the contract's own CardMinted event, then confirms ownership on chain. */
    async confirmMint(hash: Hex, contract: Address, account: Address, artist: number): Promise<Minted> {
      const receipt = await settled(hash);
      const events = parseEventLogs({ abi: ABI, eventName: "CardMinted", logs: receipt.logs.filter((log) => same(log.address, contract)) }) as any[];
      const hit = events.find((ev) => same(ev.args.buyer, account) && Number(ev.args.artist) === artist);
      if (!hit) throw fail("bad-receipt", "The transaction confirmed, but it holds no CardMinted event from this contract for this account and Legend.");
      const tokenId = BigInt(hit.args.tokenId), serial = Number(hit.args.serial);
      const parts = tokenParts(tokenId);
      if (parts.i !== artist - 1 || parts.s !== serial) throw fail("bad-receipt", "The minted token number does not match its serial, so it was not accepted.");
      const owner = await read(contract, "ownerOf", [tokenId]);
      if (!same(owner, account)) throw fail("bad-receipt", "The card minted, but this account no longer owns it.");
      return { tokenId, serial, artist, hash };
    },

    /** The account's cards straight from the contract, in bounded pages. Never reads demo storage. */
    async owned(contract: Address, account: Address): Promise<OwnedCard[]> {
      const total = Math.min(Number(await read(contract, "balanceOf", [account])), MAX_OWNED);
      const out: OwnedCard[] = [];
      for (let start = 0; start < total; start += PAGE) {
        const ids = await Promise.all(Array.from({ length: Math.min(PAGE, total - start) }, (_, n) => read(contract, "tokenOfOwnerByIndex", [account, BigInt(start + n)])));
        for (const id of ids) out.push({ tokenId: BigInt(id), ...tokenParts(BigInt(id)) });
      }
      return out.sort((a, b) => (a.tokenId < b.tokenId ? -1 : 1));
    },

    /** Whether a saved transaction has been included yet; used to pick pending ones back up. */
    async included(hash: Hex) {
      try { return !!(await pub.getTransactionReceipt({ hash })); } catch (e: any) {
        if (e?.name === "TransactionReceiptNotFoundError") return false;
        throw e;
      }
    },
  };
}

export type Adapter = ReturnType<typeof createAdapter>;
