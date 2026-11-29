// Browser side of the Hedera integration. Nothing here holds a Hedera key: the Worker's operator account
// signs every transaction (HCS messages for each step, HTS mint for the certificate) and returns its id.
// Accounts in the app are app-level addresses (0x… derived from a secret the browser or the Worker keeps);
// money is simulated test USD tracked by the Worker, and every movement is logged on HCS.
import { err } from "./i18n";

export type Signer = { address: string; kind: "local" | "embedded"; sign: (payload: string) => Promise<string>; signMessage: (msg: string) => Promise<string> };

// ---------- guest keys (test only) ----------
// sha256 (sync, small) so an address can be derived synchronously from a guest secret
function sha256Sync(msg: string): string {
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  const b = new TextEncoder().encode(msg), l = b.length, n = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(n);
  m.set(b); m[l] = 0x80; const dv = new DataView(m.buffer); dv.setUint32(n - 4, l * 8); dv.setUint32(n - 8, Math.floor(l / 0x20000000));
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], W = new Uint32Array(64);
  const r = (x: number, k: number) => (x >>> k) | (x << (32 - k));
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) { const s0 = r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ (W[i - 15] >>> 3), s1 = r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ (W[i - 2] >>> 10); W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0; }
    let [a, bb, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + bb) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
}
/** App address for a secret: 0x + 40 hex (same derivation in the Worker). */
export const addressOf = (secret: string) => "0x" + sha256Sync("adentu-account:" + secret).slice(0, 40);
export const Keypair = {
  random: () => { const s = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join(""); return { secret: () => s, publicKey: () => addressOf(s) }; },
  fromSecret: (s: string) => ({ secret: () => s, publicKey: () => addressOf(s) }),
};
/** A guest account kept in this browser. Its "signature" is the secret itself, which the Worker checks against the address (test accounts only). */
export function localSigner(secret: string): Signer {
  return { address: addressOf(secret), kind: "local", sign: async (x) => x, signMessage: async () => secret };
}

// ---------- values ----------
export const toUnits = (usd: string | number) => BigInt(Math.round(Number(usd) * 1e7));
export const fromUnits = (u: bigint | number) => Number(u) / 1e7;

export type Commission = {
  id: number; collector: string; artist: string; token: string; title: string; brief: string;
  total: bigint; released: bigint; refunded: bigint; royalty_bps: number;
  created_at: bigint; deadline: bigint; status: number; sketch_url: string; sketch_hash: string; jpg_url: string; jpg_hash: string; work_url: string; work_hash: string; cert_id: number;
  ext_deadline: bigint; ext_reason: string; extensions: number;
  /** HTS token id of the certificate collection, once minted. */
  escrow?: string;
  txs?: Partial<Record<string, string>>;
  artist_name?: string; collector_name?: string; owner_name?: string;
};
export type Certificate = {
  id: number; commission_id: number; owner: string; collector: string; artist: string; title: string;
  work_url: string; work_hash: string; amount: bigint; token: string; royalty_bps: number; issued_at: bigint; registry: string;
  /** HTS NFT: token id, serial and the mint transaction. */
  token_id?: string; serial?: number; mint_tx?: string;
  txs?: Partial<Record<string, string>>;
  artist_name?: string; collector_name?: string; owner_name?: string;
};

async function call<T>(path: string, body?: unknown): Promise<T> {
  let r: Response;
  try { r = await fetch(path, body === undefined ? { credentials: "same-origin" } : { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); }
  catch { throw new Error(err("network")); }
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(err(String(j.error || "generic")));
  return j as T;
}

/** Simulated test-USD balance (null = account not set up yet). */
export async function usdcBalance(a: string): Promise<number | null> {
  try { return (await call<{ balance: number | null }>(`/api/balance/${a}`)).balance; } catch { return -1; }
}

// ---------- account setup (testnet) ----------
/** No network account to create: app addresses live in the Worker. Kept so the flow reads the same. */
export async function fundWithFriendbot(_a: string) {}
export async function ensureTrustline(_s: Signer) { return null; }
/** Test USD from the Worker; returns the HCS transaction id that logged the load. */
export async function requestUsdc(a: string): Promise<string> {
  const j = await call<{ hash: string }>("/api/faucet", { address: a });
  return j.hash;
}

export async function sha256(data: ArrayBuffer | string): Promise<string> {
  const buf = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  const h = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Donation in test USD to the artist, logged on HCS. Returns the HCS transaction id. */
export async function donate(s: Signer, to: string, amount: number): Promise<string> {
  const j = await call<{ hash: string }>("/api/donate", { from: s.address, to, amount, secret: s.kind === "local" ? await s.signMessage("") : undefined });
  return j.hash;
}
