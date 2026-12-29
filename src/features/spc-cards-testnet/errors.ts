export type Kind =
  | "no-wallet" | "no-account" | "account-changed" | "wrong-chain" | "wrong-contract" | "busy" | "blocked"
  | "no-gas" | "no-usdc" | "no-allowance" | "sold-out" | "bad-artist" | "reverted" | "pending" | "bad-receipt";

export class TestnetError extends Error {
  kind: Kind;
  constructor(kind: Kind, message: string) { super(message); this.kind = kind; this.name = "TestnetError"; }
}
export const fail = (kind: Kind, message: string) => new TestnetError(kind, message);

const chain = (e: unknown) => {
  const out: any[] = [];
  for (let x: any = e, n = 0; x && n < 12; x = x.cause, n++) out.push(x);
  return out;
};

/** Turns wallet, network and contract failures into one sentence the tester can act on. */
export function explain(e: unknown): string {
  const links = chain(e);
  const own = links.find((x) => x instanceof TestnetError);
  if (own) return own.message;
  const text = links.map((x) => `${x?.shortMessage ?? ""} ${x?.message ?? ""} ${x?.details ?? ""}`).join(" ");
  if (links.some((x) => x?.code === 4001 || x?.name === "UserRejectedRequestError") || /user (rejected|denied)/i.test(text))
    return "You cancelled the request in your wallet. Nothing was sent.";
  if (links.some((x) => x?.code === -32002) || /already pending/i.test(text))
    return "Your wallet already has a request open. Open the wallet, finish or reject it, then try again.";
  const revert = links.find((x) => x?.name === "ContractFunctionRevertedError");
  const name = revert?.data?.errorName ?? revert?.reason ?? "";
  if (name === "SoldOut") return "This Legend is sold out on the test contract: all 87 copies are minted. Pick another Legend.";
  if (name === "InvalidArtist") return "That artist number is outside 1 to 12, so the contract refused it.";
  if (name === "TestnetOnly") return "The contract only works on Base Sepolia.";
  if (name === "WrongToken") return "Circle test USDC was not found on this network, so the contract cannot be deployed here.";
  if (name === "SafeERC20FailedOperation" || /transfer amount exceeds (balance|allowance)/i.test(text))
    return "The test USDC payment would fail. Check that this account holds at least 19.87 test USDC and has approved exactly that amount.";
  if (links.some((x) => x?.name === "InsufficientFundsError") || /insufficient funds/i.test(text))
    return "This account does not have enough Base Sepolia test ETH to pay the network fee. Get test ETH from a faucet, then try again.";
  if (links.some((x) => x?.name === "ChainMismatchError") || /chain mismatch|does not match the target chain/i.test(text))
    return "Your wallet is not on Base Sepolia. Switch the network, then try again.";
  if (links.some((x) => x?.name === "WaitForTransactionReceiptTimeoutError"))
    return "The transaction is still pending on Base Sepolia. Leave this page open or use Check again in the transaction list.";
  if (links.some((x) => x?.name === "HttpRequestError" || x?.name === "TimeoutError") || /failed to fetch|network request failed/i.test(text))
    return "Base Sepolia could not be reached just now. Check your connection and try again.";
  if (revert || /execution reverted/i.test(text)) return `The network rejected this in a dry run${name ? ` (${name})` : ""}, so nothing was sent to your wallet.`;
  const first: any = links[0];
  return String(first?.shortMessage ?? first?.message ?? "Something went wrong. Nothing was sent.").slice(0, 240);
}
