import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { custom, decodeFunctionData, getAddress, keccak256, type Hex } from "viem";
import artifact from "./SPCSeries01Test.json";
import { createAdapter } from "./adapter";
import { ABI, BYTECODE, CHAIN_HEX, CHAIN_ID, ERC20, EXPLORER, PRICE, RPC_URL, RUNTIME_HASH, USDC, tokenParts } from "./chain";
import { explain } from "./errors";
import { guardProvider } from "./guard";
import { isTestnetHost } from "./host";
import { parseSaved, settleTx, upsertTx, emptySaved } from "./storage";
import { ALICE, BOB, createMockChain, type MockChain } from "./testing/mock-chain";

// Mocked wallet and mocked network only: nothing in this file reaches a real chain.
const setup = (options: Parameters<typeof createMockChain>[0] = {}) => {
  const chain = createMockChain({ accounts: [ALICE, BOB], ...options });
  const adapter = createAdapter({ provider: chain.provider, readTransport: custom({ request: ({ method, params }) => chain.rpc(method, params as any[]) }, { retryCount: 0 }), pollingInterval: 5, receiptTimeout: 400 });
  return { chain, adapter };
};
const deployed = async (chain: MockChain, adapter: ReturnType<typeof createAdapter>) => {
  await adapter.connect();
  return adapter.confirmDeploy(await adapter.deploy(ALICE));
};
const message = async (work: Promise<unknown>) => work.then(() => "resolved", (e) => explain(e));

describe("supplied contract artifact", () => {
  it("is the uploaded file, byte for byte, with its source saved for review", () => {
    const file = readFileSync("src/features/spc-cards-testnet/SPCSeries01Test.json");
    expect(createHash("sha256").update(file).digest("hex")).toBe("3130796ff7edeca813efdeba5dff0da4490eff0b5c9bdc577b137de2c95f7b56");
    expect(readFileSync("contracts/SPCSeries01Test.sol", "utf8")).toBe(artifact.source);
  });
  it("targets Base Sepolia, Circle test USDC and 19.87 at six decimals only", () => {
    expect([CHAIN_ID, CHAIN_HEX, RPC_URL, EXPLORER]).toEqual([84532, "0x14a34", "https://sepolia.base.org", "https://sepolia.basescan.org"]);
    expect(USDC).toBe("0x036CbD53842c5426634e7929541eC2318f3dCF7e");
    expect(PRICE).toBe(19870000n);
    expect(RUNTIME_HASH).toBe("0xc94c0370416ec99c7ac36915166307e2a52c76878467152c2f3abfe2e260309f");
    expect(artifact.runtimeHash).toBe(RUNTIME_HASH);
    expect(keccak256(createMockChain().runtime)).toBe(RUNTIME_HASH);
  });
  it("maps token numbers to artist and serial the way the contract does", () => {
    expect(tokenParts(1n)).toEqual({ i: 0, s: 1 });
    expect(tokenParts(87n)).toEqual({ i: 0, s: 87 });
    expect(tokenParts(88n)).toEqual({ i: 1, s: 1 });
    expect(tokenParts(1044n)).toEqual({ i: 11, s: 87 });
  });
});

describe("test page host gate", () => {
  it("opens on local development and this project's previews", () => {
    for (const host of ["localhost", "127.0.0.1", "id-preview--7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c.lovable.app", "id-preview-9--7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c.lovable.app"])
      expect(isTestnetHost(host), host).toBe(true);
  });
  it("fails closed everywhere else, the live site included", () => {
    for (const host of ["mrcap1.com", "www.mrcap1.com", "mrcap1com.lovable.app", "id-preview--00000000-72a0-4b6c-adeb-d26f44fc0b6c.lovable.app", "localhost.evil.com", "evil.com", ""])
      expect(isTestnetHost(host), host).toBe(false);
  });
});

describe("wallet connection", () => {
  it("reports a missing wallet without asking for anything", async () => {
    const adapter = createAdapter({ provider: null });
    expect(adapter.hasWallet).toBe(false);
    expect(await message(adapter.connect())).toMatch(/No browser wallet/);
    expect(await message(adapter.deploy(ALICE))).toMatch(/No browser wallet/);
  });
  it("asks for the account only on connect and never asks for signatures or secrets", async () => {
    const { chain, adapter } = setup();
    expect(chain.state.walletCalls).toEqual([]);
    expect(await adapter.connect()).toEqual({ account: ALICE, chainId: 84532 });
    await deployed(chain, adapter);
    expect(new Set(chain.state.walletCalls)).toEqual(new Set(["eth_requestAccounts", "eth_accounts", "eth_chainId", "eth_sendTransaction"]));
    expect(chain.state.refused).toEqual([]);
  });
  it("explains a rejected connection", async () => {
    const { chain, adapter } = setup();
    chain.state.rejectNext = true;
    expect(await message(adapter.connect())).toMatch(/cancelled/);
  });
  it("refuses every write on the wrong network and sends nothing", async () => {
    const { chain, adapter } = setup({ walletChain: "0x2105" });
    await adapter.connect();
    const contract = chain.addContract("0x00000000000000000000000000000000000c0de1", ALICE);
    for (const work of [() => adapter.deploy(ALICE), () => adapter.approve(contract, ALICE), () => adapter.mint(contract, ALICE, 1)])
      expect(await message(work())).toMatch(/not on Base Sepolia/);
    expect(chain.state.sent).toEqual([]);
  });
  it("switches to Base Sepolia, adding it when the wallet has never seen it", async () => {
    const { chain, adapter } = setup({ walletChain: "0x1", knowsBase: false });
    await adapter.connect();
    expect((await adapter.switchChain()).chainId).toBe(84532);
    expect(chain.state.walletCalls).toContain("wallet_addEthereumChain");
  });
  it("refuses a write after the wallet account changes", async () => {
    const { chain, adapter } = setup();
    const { address } = await deployed(chain, adapter);
    chain.selectAccount(BOB);
    expect(await message(adapter.approve(address, ALICE))).toMatch(/account changed/);
    expect(chain.state.sent).toHaveLength(1);
  });
});

describe("wallet guard", () => {
  const guard = (chain: MockChain, permit: any) => guardProvider(chain.provider, () => { const p = permit; permit = null; return p; });
  it("blocks signing, other networks, ETH value and unreviewed transactions", async () => {
    const chain = createMockChain(); chain.state.connected = true;
    const tx = { from: ALICE, to: USDC, data: "0x1234" };
    const refused = async (g: ReturnType<typeof guard>, method: string, params?: unknown) => g.request({ method, params }).then(() => "sent", (e) => e.kind);
    expect(await refused(guard(chain, null), "personal_sign", ["0x00", ALICE])).toBe("blocked");
    expect(await refused(guard(chain, null), "eth_signTypedData_v4", [])).toBe("blocked");
    expect(await refused(guard(chain, null), "wallet_switchEthereumChain", [{ chainId: "0x2105" }])).toBe("blocked");
    expect(await refused(guard(chain, null), "eth_sendTransaction", [tx])).toBe("blocked");
    expect(await refused(guard(chain, tx), "eth_sendTransaction", [{ ...tx, value: "0x1" }])).toBe("blocked");
    expect(await refused(guard(chain, tx), "eth_sendTransaction", [{ ...tx, data: "0x9999" }])).toBe("blocked");
    expect(await refused(guard(chain, tx), "eth_sendTransaction", [{ ...tx, to: BOB }])).toBe("blocked");
    expect(await refused(guard(chain, tx), "eth_sendTransaction", [{ ...tx, chainId: "0x1" }])).toBe("blocked");
    expect(chain.state.sent).toEqual([]);
    const once = guard(chain, tx);
    expect(await refused(once, "eth_sendTransaction", [tx])).toBe("sent");
    expect(await refused(once, "eth_sendTransaction", [tx])).toBe("blocked");
    expect(chain.state.sent).toHaveLength(1);
  });
});

describe("one-time test contract setup", () => {
  it("deploys the supplied bytecode unchanged, adopts the receipt address and makes the deployer the seller", async () => {
    const { chain, adapter } = setup();
    const found = await deployed(chain, adapter);
    const [tx] = chain.state.sent;
    expect(tx.data ?? tx.input).toBe(BYTECODE);
    expect(tx.to ?? null).toBeNull();
    expect(tx.value ?? "0x0").toMatch(/^0x0*$/);
    expect(found.seller).toBe(ALICE);
    expect(chain.state.contracts.has(found.address.toLowerCase())).toBe(true);
  });
  it("reuses a saved address without deploying again", async () => {
    const { chain, adapter } = setup();
    const { address } = await deployed(chain, adapter);
    const saved = parseSaved(JSON.stringify({ contract: address, txs: [] }));
    const again = createAdapter({ provider: null, readTransport: custom({ request: ({ method, params }) => chain.rpc(method, params as any[]) }) });
    expect(await again.validate(saved.contract!)).toEqual({ address, seller: ALICE });
    expect(chain.state.sent).toHaveLength(1);
  });
  it("rejects wrong addresses before trusting them", async () => {
    const { chain, adapter } = setup();
    await adapter.connect();
    const wrongCode = chain.addContract("0x00000000000000000000000000000000000bad01", ALICE, { code: "0x6080604052" });
    const wrongToken = chain.addContract("0x00000000000000000000000000000000000bad02", ALICE, { usdc: BOB });
    const wrongPrice = chain.addContract("0x00000000000000000000000000000000000bad03", ALICE, { price: 1n });
    expect(await message(adapter.validate("not an address"))).toMatch(/not a valid contract address/);
    expect(await message(adapter.validate(BOB))).toMatch(/no contract at this address/);
    expect(await message(adapter.validate(wrongCode))).toMatch(/different code/);
    expect(await message(adapter.validate(wrongToken))).toMatch(/not paid in Circle test USDC/);
    expect(await message(adapter.validate(wrongPrice))).toMatch(/does not charge exactly/);
    for (const bad of [wrongCode, wrongToken, wrongPrice]) {
      expect(await message(adapter.approve(bad, ALICE))).toMatch(/rejected/);
      expect(await message(adapter.mint(bad, ALICE, 1))).toMatch(/rejected/);
    }
    expect(chain.state.sent).toEqual([]);
  });
  it("explains a cancelled deployment and a reverted one", async () => {
    const { chain, adapter } = setup();
    await adapter.connect();
    chain.state.rejectNext = true;
    expect(await message(adapter.deploy(ALICE))).toMatch(/cancelled/);
    chain.state.revertNext = true;
    expect(await message(adapter.confirmDeploy(await adapter.deploy(ALICE)))).toMatch(/reverted/);
  });
  it("stops a deployment from an account with no test ETH", async () => {
    const { chain, adapter } = setup({ eth: 0n });
    await adapter.connect();
    expect(await message(adapter.deploy(ALICE))).toMatch(/no Base Sepolia test ETH/);
    expect(chain.state.sent).toEqual([]);
  });
});

describe("approve and mint", () => {
  it("approves exactly 19870000 units to the validated contract and nothing more", async () => {
    const { chain, adapter } = setup();
    const { address } = await deployed(chain, adapter);
    expect(await adapter.confirmApprove(await adapter.approve(address, ALICE), address, ALICE)).toBe(19870000n);
    const tx = chain.state.sent[1];
    expect(tx.to.toLowerCase()).toBe(USDC.toLowerCase());
    expect(decodeFunctionData({ abi: ERC20, data: tx.data ?? tx.input })).toEqual({ functionName: "approve", args: [address, 19870000n] });
    expect(tx.value ?? "0x0").toMatch(/^0x0*$/);
  });
  it("will not mint before approval, without test USDC, or for an artist outside 1 to 12", async () => {
    const { chain, adapter } = setup();
    const { address } = await deployed(chain, adapter);
    expect(await message(adapter.mint(address, ALICE, 3))).toMatch(/Approve exactly/);
    expect(await message(adapter.mint(address, ALICE, 0))).toMatch(/Pick one of the 12/);
    expect(await message(adapter.mint(address, ALICE, 13))).toMatch(/Pick one of the 12/);
    chain.state.usdc.set(ALICE.toLowerCase(), 5n);
    expect(await message(adapter.mint(address, ALICE, 3))).toMatch(/less than 19.87 test USDC/);
    expect(chain.state.sent).toHaveLength(1);
  });
  it("mints with a one-based artist, reads the serial from the contract's event and confirms ownership", async () => {
    const { chain, adapter } = setup();
    const { address } = await deployed(chain, adapter);
    chain.selectAccount(BOB);
    await adapter.confirmApprove(await adapter.approve(address, BOB), address, BOB);
    const hash = await adapter.mint(address, BOB, 4);
    const tx = chain.state.sent[2];
    expect(decodeFunctionData({ abi: ABI, data: tx.data ?? tx.input })).toMatchObject({ functionName: "mint", args: [4] });
    expect(await adapter.confirmMint(hash, address, BOB, 4)).toEqual({ tokenId: 262n, serial: 1, artist: 4, hash });
    // a second copy needs a new approval, then gets the next serial
    expect(await message(adapter.mint(address, BOB, 4))).toMatch(/Approve exactly/);
    await adapter.confirmApprove(await adapter.approve(address, BOB), address, BOB);
    expect(await adapter.confirmMint(await adapter.mint(address, BOB, 4), address, BOB, 4)).toMatchObject({ tokenId: 263n, serial: 2 });
    expect(await adapter.owned(address, BOB)).toEqual([{ tokenId: 262n, i: 3, s: 1 }, { tokenId: 263n, i: 3, s: 2 }]);
    expect(await adapter.owned(address, ALICE)).toEqual([]);
    const snap = await adapter.snapshot(address, BOB);
    expect(snap.inventory![3]).toBe(2);
    expect(snap.usdc).toBe(100_000_000n - 2n * PRICE);
    expect(chain.state.usdc.get(ALICE.toLowerCase())).toBe(100_000_000n + 2n * PRICE);
  });
  it("rejects a mint receipt for another artist or another account", async () => {
    const { chain, adapter } = setup();
    const { address } = await deployed(chain, adapter);
    await adapter.confirmApprove(await adapter.approve(address, ALICE), address, ALICE);
    const hash = await adapter.mint(address, ALICE, 2);
    expect(await message(adapter.confirmMint(hash, address, ALICE, 5))).toMatch(/no CardMinted event/);
    expect(await message(adapter.confirmMint(hash, address, BOB, 2))).toMatch(/no CardMinted event/);
  });
  it("reports sold out before the wallet is asked", async () => {
    const { chain, adapter } = setup();
    const { address } = await deployed(chain, adapter);
    await adapter.confirmApprove(await adapter.approve(address, ALICE), address, ALICE);
    chain.state.contracts.get(address.toLowerCase())!.counts[6] = 87;
    expect(await message(adapter.mint(address, ALICE, 7))).toMatch(/sold out/);
    expect(chain.state.sent).toHaveLength(2);
  });
  it("explains a cancelled mint, a reverted mint and a still-pending one", async () => {
    const { chain, adapter } = setup();
    const { address } = await deployed(chain, adapter);
    await adapter.confirmApprove(await adapter.approve(address, ALICE), address, ALICE);
    chain.state.rejectNext = true;
    expect(await message(adapter.mint(address, ALICE, 1))).toMatch(/cancelled/);
    chain.state.revertNext = true;
    expect(await message(adapter.confirmMint(await adapter.mint(address, ALICE, 1), address, ALICE, 1))).toMatch(/reverted/);
    chain.state.automine = false;
    const hash = await adapter.mint(address, ALICE, 1);
    expect(await adapter.included(hash)).toBe(false);
    expect(await message(adapter.confirmMint(hash, address, ALICE, 1))).toMatch(/still pending/);
    chain.mine();
    expect(await adapter.included(hash)).toBe(true);
    expect(await adapter.confirmMint(hash, address, ALICE, 1)).toMatchObject({ serial: 1, tokenId: 1n });
  });
  it("allows only one wallet request at a time", async () => {
    const { chain, adapter } = setup();
    const { address } = await deployed(chain, adapter);
    const [first, second] = await Promise.allSettled([adapter.approve(address, ALICE), adapter.approve(address, ALICE)]);
    expect(first.status).toBe("fulfilled");
    expect(second.status === "rejected" && explain(second.reason)).toMatch(/already open/);
    expect(chain.state.sent).toHaveLength(2);
  });
});

describe("saved test state", () => {
  it("keeps pending hashes for a later recheck and drops malformed entries", () => {
    const hash = `0x${"ab".repeat(32)}` as Hex, contract = getAddress("0x00000000000000000000000000000000000c0de1");
    let saved = upsertTx(emptySaved(), { hash, kind: "mint", account: ALICE, contract, artist: 4, status: "pending", at: 1 });
    saved = parseSaved(JSON.stringify({ ...saved, contract, txs: [...saved.txs, { hash: "0x12", kind: "mint" }, { hash, kind: "steal", status: "pending", account: ALICE }] }));
    expect(saved.txs).toHaveLength(1);
    expect(saved.txs[0]).toMatchObject({ hash, status: "pending", artist: 4 });
    expect(settleTx(saved, hash, "confirmed").txs[0].status).toBe("confirmed");
    expect(parseSaved("{bad").contract).toBeNull();
    expect(parseSaved(JSON.stringify({ contract: "0x123" })).contract).toBeNull();
  });
});
