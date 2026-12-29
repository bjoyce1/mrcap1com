// Test double only: an in-memory Base Sepolia plus an injected wallet. Never imported by the app.
import {
  decodeFunctionData, encodeAbiParameters, encodeErrorResult, encodeEventTopics, encodeFunctionResult, getAddress,
  keccak256, toHex, type Address, type Hex,
} from "viem";
import { ABI, BYTECODE, CAP, CHAIN_HEX, ERC20, PRICE, RUNTIME_HASH, USDC } from "../chain";

/** The runtime code sits at the end of the supplied creation code; its hash must be the supplied runtimeHash. */
export function runtimeFromCreation(): Hex {
  const body = BYTECODE.slice(2);
  for (let at = body.indexOf("6080604052", 2); at >= 0; at = body.indexOf("6080604052", at + 2)) {
    if (at % 2) continue;
    const code = `0x${body.slice(at)}` as Hex;
    if (keccak256(code) === RUNTIME_HASH) return code;
  }
  throw new Error("runtime code not found in the creation bytecode");
}

interface Contract { code: Hex; seller: Address; usdc: Address; price: bigint; counts: number[]; owners: Map<bigint, Address> }
interface Options { accounts?: Address[]; walletChain?: string; knowsBase?: boolean; eth?: bigint; usdc?: bigint }

export const ALICE = getAddress("0xa11ce00000000000000000000000000000000001");
export const BOB = getAddress("0xb0b0000000000000000000000000000000000002");
const key = (a: string) => a.toLowerCase();
const rpcError = (code: number, message: string, data?: Hex) => Object.assign(new Error(message), { code, data });

export function createMockChain(options: Options = {}) {
  const accounts = (options.accounts ?? [ALICE]).map((a) => getAddress(a));
  const state = {
    walletChain: options.walletChain ?? CHAIN_HEX, knowsBase: options.knowsBase ?? true, connected: false, selected: accounts[0],
    rejectNext: false, revertNext: false, automine: true, block: 100n, nonce: 0,
    eth: new Map<string, bigint>(accounts.map((a) => [key(a), options.eth ?? 10n ** 17n])),
    usdc: new Map<string, bigint>(accounts.map((a) => [key(a), options.usdc ?? 100_000_000n])),
    allowance: new Map<string, bigint>(),
    contracts: new Map<string, Contract>(),
    receipts: new Map<string, any>(), queued: new Map<string, any>(), txs: new Map<string, any>(),
    sent: [] as any[], walletCalls: [] as string[], refused: [] as string[],
  };
  const listeners = new Map<string, Set<(...a: any[]) => void>>();
  const emit = (event: string, ...args: any[]) => listeners.get(event)?.forEach((fn) => fn(...args));
  const runtime = runtimeFromCreation();

  const addContract = (address: Address, seller: Address, patch: Partial<Contract> = {}) => {
    address = getAddress(address.toLowerCase());
    state.contracts.set(key(address), { code: runtime, seller, usdc: USDC, price: PRICE, counts: Array(12).fill(0), owners: new Map(), ...patch });
    return address;
  };
  const revert = (errorName: string) => rpcError(3, "execution reverted", encodeErrorResult({ abi: ABI, errorName } as any));

  /** Applies or dry-runs a mint exactly as the contract would. */
  const mint = (c: Contract, address: Address, from: Address, artist: number, commit: boolean) => {
    if (artist === 0 || artist > 12) throw revert("InvalidArtist");
    if (c.counts[artist - 1] >= CAP) throw revert("SoldOut");
    const allowed = state.allowance.get(`${key(from)}>${key(address)}`) ?? 0n, balance = state.usdc.get(key(from)) ?? 0n;
    if (allowed < c.price || balance < c.price) throw rpcError(3, "execution reverted", encodeErrorResult({ abi: ABI, errorName: "SafeERC20FailedOperation", args: [USDC] } as any));
    const serial = c.counts[artist - 1] + 1, id = BigInt((artist - 1) * CAP + serial);
    if (commit) {
      c.counts[artist - 1] = serial; c.owners.set(id, from);
      state.allowance.set(`${key(from)}>${key(address)}`, allowed - c.price);
      state.usdc.set(key(from), balance - c.price);
      state.usdc.set(key(c.seller), (state.usdc.get(key(c.seller)) ?? 0n) + c.price);
    }
    return { id, serial };
  };

  const call = (tx: any): Hex => {
    const to = getAddress(tx.to), from = tx.from ? getAddress(tx.from) : ALICE, data = (tx.data ?? tx.input) as Hex;
    if (key(to) === key(USDC)) {
      const { functionName, args } = decodeFunctionData({ abi: ERC20, data }) as any;
      if (functionName === "balanceOf") return encodeFunctionResult({ abi: ERC20, functionName, result: state.usdc.get(key(args[0])) ?? 0n });
      if (functionName === "allowance") return encodeFunctionResult({ abi: ERC20, functionName, result: state.allowance.get(`${key(args[0])}>${key(args[1])}`) ?? 0n });
      return encodeFunctionResult({ abi: ERC20, functionName: "approve", result: true });
    }
    const c = state.contracts.get(key(to));
    if (!c) return "0x";
    const { functionName, args = [] } = decodeFunctionData({ abi: ABI, data }) as any;
    const out = (result: unknown) => encodeFunctionResult({ abi: ABI, functionName, result } as any);
    switch (functionName) {
      case "USDC": return out(c.usdc);
      case "PRICE": return out(c.price);
      case "seller": return out(c.seller);
      case "inventory": return out(c.counts);
      case "balanceOf": return out(BigInt([...c.owners.values()].filter((o) => key(o) === key(args[0])).length));
      case "tokenOfOwnerByIndex": {
        const ids = [...c.owners].filter(([, o]) => key(o) === key(args[0])).map(([id]) => id);
        if (Number(args[1]) >= ids.length) throw revert("ERC721EnumerableForbiddenBatchMint");
        return out(ids[Number(args[1])]);
      }
      case "ownerOf": return out(c.owners.get(args[0]) ?? "0x0000000000000000000000000000000000000000");
      case "mint": return out(mint(c, to, from, Number(args[0]), false).id);
      default: throw rpcError(-32601, `unexpected call ${functionName}`);
    }
  };

  const execute = (tx: any) => {
    const from = getAddress(tx.from), data = (tx.data ?? tx.input) as Hex;
    const hash = keccak256(toHex(`tx-${++state.nonce}`));
    const base = {
      transactionHash: hash, transactionIndex: "0x0", blockHash: keccak256(toHex(`block-${state.nonce}`)), from, to: tx.to ?? null,
      contractAddress: null as Address | null, cumulativeGasUsed: "0x5208", gasUsed: "0x5208", effectiveGasPrice: "0x3b9aca00",
      logs: [] as any[], logsBloom: `0x${"0".repeat(512)}`, status: "0x1", type: "0x2",
    };
    const apply = () => {
      const receipt = { ...base, blockNumber: toHex(++state.block) };
      if (state.revertNext) { state.revertNext = false; return { ...receipt, status: "0x0" }; }
      try {
        if (!tx.to) {
          if (data !== BYTECODE) throw new Error("unexpected deployment code");
          receipt.contractAddress = addContract(`0x${keccak256(toHex(`contract-${state.nonce}`)).slice(26)}` as Address, from);
        } else if (key(tx.to) === key(USDC)) {
          const { args } = decodeFunctionData({ abi: ERC20, data }) as any;
          state.allowance.set(`${key(from)}>${key(args[0])}`, args[1]);
        } else {
          const address = getAddress(tx.to), c = state.contracts.get(key(address))!;
          const { args } = decodeFunctionData({ abi: ABI, data }) as any;
          const { id, serial } = mint(c, address, from, Number(args[0]), true);
          const log = (extra: object) => ({ address, blockHash: receipt.blockHash, blockNumber: receipt.blockNumber, transactionHash: hash, transactionIndex: "0x0", removed: false, ...extra });
          receipt.logs = [
            // a look-alike event from a stranger contract must never be accepted
            log({ address: "0x000000000000000000000000000000000000dead", logIndex: "0x0", data: encodeAbiParameters([{ type: "uint8" }], [77]),
              topics: encodeEventTopics({ abi: ABI, eventName: "CardMinted", args: { buyer: from, tokenId: 9999n, artist: Number(args[0]) } } as any) }),
            log({ logIndex: "0x1", data: encodeAbiParameters([{ type: "uint8" }], [serial]),
              topics: encodeEventTopics({ abi: ABI, eventName: "CardMinted", args: { buyer: from, tokenId: id, artist: Number(args[0]) } } as any) }),
          ];
        }
      } catch { return { ...receipt, status: "0x0" }; }
      return receipt;
    };
    state.txs.set(hash, { hash, from, to: tx.to ?? null, input: data, value: "0x0", nonce: toHex(state.nonce), gas: "0x5208", gasPrice: "0x3b9aca00", type: "0x0",
      blockHash: null, blockNumber: null, transactionIndex: null, v: "0x1b", r: "0x1", s: "0x1" });
    if (state.automine) state.receipts.set(hash, apply()); else state.queued.set(hash, apply);
    return hash;
  };

  /** The public Base Sepolia endpoint: reads only. */
  const rpc = async (method: string, params: any[] = []): Promise<unknown> => {
    switch (method) {
      case "eth_chainId": return CHAIN_HEX;
      case "eth_blockNumber": return toHex(++state.block);
      case "eth_getCode": return state.contracts.get(key(params[0]))?.code ?? "0x";
      case "eth_getBalance": return toHex(state.eth.get(key(params[0])) ?? 0n);
      case "eth_gasPrice": return "0x3b9aca00";
      case "eth_maxPriorityFeePerGas": return "0x3b9aca00";
      case "eth_call": return call(params[0]);
      case "eth_estimateGas": if (params[0].to) call(params[0]); return "0x30d40";
      case "eth_getTransactionReceipt": return state.receipts.get(params[0]) ?? null;
      case "eth_getTransactionByHash": return state.txs.get(params[0]) ?? null;
      case "eth_getBlockByNumber": return { number: toHex(state.block), hash: keccak256(toHex("b")), timestamp: "0x1", baseFeePerGas: "0x1", transactions: [] };
      default: throw rpcError(-32601, `mock chain: ${method} is not supported`);
    }
  };

  /** The injected wallet. It records every request so tests can prove what was and was not asked. */
  const provider = {
    async request({ method, params }: { method: string; params?: any }) {
      state.walletCalls.push(method);
      const reject = () => { if (state.rejectNext) { state.rejectNext = false; throw rpcError(4001, "User rejected the request."); } };
      switch (method) {
        case "eth_chainId": return state.walletChain;
        case "eth_accounts": return state.connected ? [state.selected] : [];
        case "eth_requestAccounts": reject(); state.connected = true; return [state.selected];
        case "wallet_switchEthereumChain":
          reject();
          if (!state.knowsBase) throw rpcError(4902, "Unrecognized chain ID.");
          state.walletChain = params[0].chainId; emit("chainChanged", state.walletChain); return null;
        case "wallet_addEthereumChain":
          reject(); state.knowsBase = true; state.walletChain = params[0].chainId; emit("chainChanged", state.walletChain); return null;
        case "wallet_revokePermissions": state.connected = false; emit("accountsChanged", []); return null;
        case "eth_sendTransaction": reject(); state.sent.push(params[0]); return execute(params[0]);
        default: state.refused.push(method); throw rpcError(-32601, `wallet: ${method} is not supported`);
      }
    },
    on(event: string, fn: (...a: any[]) => void) { (listeners.get(event) ?? listeners.set(event, new Set()).get(event)!).add(fn); },
    removeListener(event: string, fn: (...a: any[]) => void) { listeners.get(event)?.delete(fn); },
  };

  return {
    state, provider, rpc, addContract, runtime,
    mine() { for (const [hash, apply] of state.queued) state.receipts.set(hash, apply()); state.queued.clear(); },
    selectAccount(account: Address) { state.selected = getAddress(account); emit("accountsChanged", [state.selected]); },
    setWalletChain(chainHex: string) { state.walletChain = chainHex; emit("chainChanged", chainHex); },
  };
}
export type MockChain = ReturnType<typeof createMockChain>;
