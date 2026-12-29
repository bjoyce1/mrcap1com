const PROJECT = "7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c";

/**
 * Hosts allowed to show the Base Sepolia test page: local development and this project's own previews.
 * Everything else, mrcap1.com and the published address included, fails closed.
 * This picks what a page shows; it never authorises a person.
 */
export const isTestnetHost = (hostname: string) => {
  const h = String(hostname ?? "").toLowerCase();
  return h === "localhost" || h === "127.0.0.1" || h === "[::1]" ||
    new RegExp(`^id-preview(?:-[a-z0-9]+)?--${PROJECT}\\.lovable\\.app$`).test(h) ||
    new RegExp(`^${PROJECT}(?:-thr-[a-z0-9-]+)?\\.lovableproject\\.com$`).test(h);
};

export const TESTNET_PATH = "/nft/spc-legends/testnet";
