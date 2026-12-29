import { parseAbi, type Abi, type Address, type Hex } from "viem";
import { baseSepolia } from "viem/chains";
import artifact from "./SPCSeries01Test.json";

// Base Sepolia only. Nothing in this folder knows another network.
export const CHAIN_ID = 84532;
export const CHAIN_HEX = "0x14a34";
export const RPC_URL = "https://sepolia.base.org";
export const EXPLORER = "https://sepolia.basescan.org";
export const CHAIN = { ...baseSepolia, rpcUrls: { default: { http: [RPC_URL] } } } as const;

/** Circle's test USDC on Base Sepolia. The only token this page ever approves. */
export const USDC: Address = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";
/** 19.87 test USDC at six decimals. */
export const PRICE = 19_870_000n;
export const PRICE_TEXT = "19.87 test USDC";
export const CAP = 87;
export const ARTIST_COUNT = 12;

/** Hash of the code a genuine test contract runs. Owner supplied; the artifact must agree. */
export const RUNTIME_HASH: Hex = "0xc94c0370416ec99c7ac36915166307e2a52c76878467152c2f3abfe2e260309f";

// The locally compiled artifact, used exactly as supplied.
export const ABI = artifact.abi as Abi;
export const BYTECODE = artifact.bytecode as Hex;
if (artifact.chainId !== CHAIN_ID || artifact.runtimeHash !== RUNTIME_HASH || !/^0x[0-9a-f]+$/.test(BYTECODE)) {
  throw new Error("SPCSeries01Test artifact does not match the expected Base Sepolia test contract.");
}

export const ERC20 = parseAbi([
  "function balanceOf(address owner) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
]);

export const txUrl = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const addressUrl = (address: string) => `${EXPLORER}/address/${address}`;
export const tokenUrl = (contract: string, tokenId: bigint | number) => `${EXPLORER}/nft/${contract}/${tokenId}`;

export const ADD_CHAIN_PARAMS = {
  chainId: CHAIN_HEX,
  chainName: "Base Sepolia",
  nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: [RPC_URL],
  blockExplorerUrls: [EXPLORER],
} as const;

/** Token IDs follow the contract: id = (artist - 1) * 87 + serial, artist 1..12. */
export const tokenParts = (tokenId: bigint) => {
  const n = Number(tokenId);
  return { i: Math.floor((n - 1) / CAP), s: ((n - 1) % CAP) + 1 };
};
