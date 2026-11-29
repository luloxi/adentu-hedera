/** Network this build runs on: Hedera testnet only. */
export const NETWORK: "testnet" | "mainnet" = "testnet";
/** Operator account that signs every transaction (the Worker holds its key). */
export const OPERATOR_ID = "0.0.11655224";
/** HTS collection that holds the certificates (NON_FUNGIBLE_UNIQUE, royalty fee schedule). */
export const CONTRACT_ID = "0.0.11655271";
/** HCS topic: one message per commission step, donation and certificate. */
export const TOPIC_ID = "0.0.11655256";
export const EXPLORER = "https://hashscan.io/testnet";
/** HashScan accepts transaction ids as 0.0.x-seconds-nanos. */
export const txLink = (h: string) => `${EXPLORER}/transaction/${h.replace("@", "-").replace(/\.(\d+)$/, "-$1")}`;
/** App addresses (0x…) are not network accounts: they point to the operator that acts for them. */
export const accLink = (a: string) => `${EXPLORER}/${/^0\.0\.\d+$/.test(a) ? (a === CONTRACT_ID ? "token" : a === TOPIC_ID ? "topic" : "account") : "account"}/${/^0\.0\.\d+$/.test(a) ? a : OPERATOR_ID}`;

/** Active escrow: server-operated on Hedera (operator account + HCS + HTS). */
export const ESCROW_PROVIDER = "hedera" as "hedera" | "trustless";

/** Floor for one test-USD load. */
export const FAUCET_MIN_LOAD_USDC = 200;
export const FAUCET_LOAD_COMMISSIONS = 3;
export const FAUCET_LOAD_ROUND_USDC = 10;
/** Highest published commission price used to size a load (demo artist: 40). */
export const FAUCET_HIGHEST_PUBLISHED_PRICE_USDC = 40;
export const FAUCET_REFILL_CAP_MULTIPLE = 2.5;

export function faucetLoadFromMaxPrice(maxPriceUsdc: number): number {
  const raw = Math.max(FAUCET_MIN_LOAD_USDC, FAUCET_LOAD_COMMISSIONS * maxPriceUsdc);
  return Math.ceil(raw / FAUCET_LOAD_ROUND_USDC) * FAUCET_LOAD_ROUND_USDC;
}
export const FAUCET_LOAD_USDC = faucetLoadFromMaxPrice(FAUCET_HIGHEST_PUBLISHED_PRICE_USDC);
export const FAUCET_MAX_BALANCE_USDC = FAUCET_LOAD_USDC * FAUCET_REFILL_CAP_MULTIPLE;

export const priceCeiling = (network: "testnet" | "mainnet", testnetUsdc: number): number | null => (network === "testnet" ? testnetUsdc : null);
export const MAX_PRICE_USDC = priceCeiling(NETWORK, FAUCET_LOAD_USDC);
export const MAX_DONATION_USDC = priceCeiling(NETWORK, 50);

/** Landing demo video. Empty string hides the section. */
export const DEMO_VIDEO_URL = "";
export const DEMO_VIDEO_POSTER = "";
export const DEMO_VIDEO_YOUTUBE = "";
