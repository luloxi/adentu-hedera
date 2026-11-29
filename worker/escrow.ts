// Server-operated escrow on Hedera testnet.
// - Money is simulated test USD kept in KV (balances per app address); every movement is logged on HCS.
// - Each commission step submits one HCS message (TopicMessageSubmit) and returns its transaction id.
// - Approving the finals mints the certificate of origin as an NFT in the HTS collection (TokenMint, HIP-412 metadata).
import { configured, mintCertificate, submitMessage, type HEnv } from "./hts";
import { STATUS, allowedOp, ROLE_OF, splitQuarters, toView, type HRecord, type Op } from "../src/escrow/mapping";

export interface EscrowEnv extends HEnv { KV: KVNamespace; PUBLIC_URL: string }
type Ctx = {
  sessionAddress: (r: Request) => Promise<string | null>;
  priceOk: (artist: string, total: bigint, bps: number) => Promise<boolean>;
  names?: (r: HRecord) => Promise<{ artist_name: string; collector_name: string; owner_name: string }>;
};

export const TOKEN_ID = "0.0.11655271";
export const TOPIC_ID = "0.0.11655256";
const UNITS = 10_000_000n;
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const fail = (error: string, status = 400, detail?: string) => json({ error, ...(detail ? { detail } : {}) }, status);

const sha256hex = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((x) => x.toString(16).padStart(2, "0")).join("");
/** Trivial test fingerprints (e.g. 64 times "a") are not a real SHA-256. */
export const isDummyHash = (h: string) => { const hex = String(h || "").toLowerCase().replace(/^sha256:/, "").replace(/[^0-9a-f]/g, ""); return hex.length === 64 && /^([0-9a-f])\1{63}$/.test(hex); };
const HASH_RE = /^[0-9a-f]{64}$/;
async function realHash(raw: string, url: string) {
  const hex = String(raw || "").toLowerCase().replace(/^sha256:/, "").replace(/[^0-9a-f]/g, "").slice(0, 64);
  if (HASH_RE.test(hex) && !isDummyHash(hex)) return hex;
  return sha256hex(url || raw || "");
}
/** App address for a secret: 0x + 40 hex (same derivation as the browser). */
export const addressOf = async (secret: string) => "0x" + (await sha256hex("adentu-account:" + secret)).slice(0, 40);
export const ADDR_RE = /^0x[0-9a-f]{40}$/;
/** A guest proves its address with its secret (test accounts only). */
export async function guestOk(address: string, secret: string) { return !!secret && (await addressOf(secret)) === address; }

/** Log on HCS. Returns the transaction id, or a local id when the operator is not configured. */
export async function log(env: EscrowEnv, msg: Record<string, unknown>): Promise<string> {
  if (!configured(env)) return "";
  const r = await submitMessage(env, TOPIC_ID, { app: "adentu", ...msg, ts: new Date().toISOString() });
  return r.txId;
}

// ---------- balances (simulated test USD, 7 decimals like the UI expects) ----------
export const balanceOf = async (env: EscrowEnv, a: string): Promise<bigint | null> => { const v = await env.KV.get(`bal:${a}`); return v === null ? null : BigInt(v); };
const setBalance = (env: EscrowEnv, a: string, v: bigint) => env.KV.put(`bal:${a}`, v.toString());
async function move(env: EscrowEnv, from: string | null, to: string | null, amount: bigint) {
  if (from) { const b = (await balanceOf(env, from)) ?? 0n; if (b < amount) throw new Error("balance"); await setBalance(env, from, b - amount); }
  if (to) await setBalance(env, to, ((await balanceOf(env, to)) ?? 0n) + amount);
}

export async function faucet(env: EscrowEnv, address: string, loadUsd: number, maxUsd: number): Promise<Response> {
  if (!ADDR_RE.test(address)) return fail("bad_address");
  const b = (await balanceOf(env, address)) ?? 0n;
  if (b >= BigInt(maxUsd) * UNITS) return fail("enough");
  await move(env, null, address, BigInt(loadUsd) * UNITS);
  const hash = await log(env, { event: "faucet", to: address, usd: loadUsd }).catch(() => "");
  return json({ hash });
}

/** Who is acting: the session's address, or a guest proving its secret. */
async function actor(req: Request, ctx: Ctx, b: any): Promise<string | null> {
  const signer = String(b?.signer || "");
  if (!ADDR_RE.test(signer)) return null;
  if ((await ctx.sessionAddress(req)) === signer) return signer;
  return (await guestOk(signer, String(b?.secret || ""))) ? signer : null;
}

export type DonateRec = { from: string; amount: number; hash: string; at: number };
export async function donate(req: Request, env: EscrowEnv, ctx: Ctx): Promise<Response> {
  const b: any = await req.json().catch(() => null);
  const from = await actor(req, ctx, { signer: b?.from, secret: b?.secret });
  if (!from) return fail("login", 401);
  const to = String(b?.to || ""), amount = Number(b?.amount);
  if (!ADDR_RE.test(to) || to === from || !(amount > 0 && amount <= 1000)) return fail("bad_request");
  try { await move(env, from, to, BigInt(Math.round(amount * 1e7))); } catch { return fail("balance"); }
  let hash = "";
  try { hash = await log(env, { event: "donation", from, to, usd: amount }); } catch {}
  const rec: DonateRec = { from, amount, hash: hash || crypto.randomUUID(), at: Date.now() };
  await env.KV.put(`donate:${to}:${rec.hash}`, JSON.stringify(rec));
  await env.KV.delete(`donateboard:${to}`);
  return json({ hash });
}

// ---------- commissions ----------
const getRec = async (env: EscrowEnv, id: number) => (await env.KV.get(`hc:${id}`, "json")) as HRecord | null;
const putRec = (env: EscrowEnv, r: HRecord) => env.KV.put(`hc:${r.id}`, JSON.stringify(r));
export const count = async (env: EscrowEnv) => Number((await env.KV.get("hc:count")) || 0);
export async function parties(env: EscrowEnv, id: number) {
  const r = await getRec(env, id);
  return r ? { artist: r.artist, collector: r.collector, title: r.title, status: r.status, work_url: r.finals.url, created_at: r.createdAt } : null;
}

async function mint(env: EscrowEnv, r: HRecord) {
  const m = await mintCertificate(env, TOKEN_ID, `${env.PUBLIC_URL}/api/certificate/${r.id}.json`);
  r.cert = { tokenId: TOKEN_ID, serial: m.serial, mintTx: m.txId, issuedAt: Math.floor(Date.now() / 1000), registry: "" };
  r.txs.mint = m.txId;
}

export async function handleEscrow(req: Request, env: EscrowEnv, p: string, ctx: Ctx): Promise<Response> {
  const sub = p.replace(/^\/api\/escrow\/h/, "");
  if (sub === "/count") return json({ count: await count(env) });
  if (sub === "/create" && req.method === "POST") {
    const b: any = await req.json().catch(() => null);
    const collector = await actor(req, ctx, b);
    if (!collector) return fail("forbidden", 403);
    const artist = String(b?.artist || ""), title = String(b?.title || "").trim().slice(0, 120), brief = String(b?.brief || "").slice(0, 2000);
    let total: bigint; try { total = BigInt(String(b?.total)); } catch { return fail("bad_request"); }
    const royaltyBps = Number(b?.royaltyBps), deadline = Number(b?.deadlineSecs);
    if (!ADDR_RE.test(artist) || artist === collector || !title || total <= 0n || !(royaltyBps >= 0 && royaltyBps <= 5000) || !(deadline > Date.now() / 1000)) return fail("bad_request");
    if (!(await ctx.priceOk(artist, total, royaltyBps))) return fail("bad_price");
    try { await move(env, collector, null, total); } catch { return fail("provider_rejected", 502, "balance"); }
    const id = (await count(env)) + 1;
    await env.KV.put("hc:count", String(id));
    const r: HRecord = { id, collector, artist, title, brief, total: total.toString(), released: "0", refunded: "0", royaltyBps,
      createdAt: Math.floor(Date.now() / 1000), deadline, status: STATUS.created, sketch: { url: "", hash: "" }, jpg: { url: "", hash: "" }, finals: { url: "", hash: "" },
      extension: null, extensions: 0, cert: null, txs: {} };
    const hash = await log(env, { event: "create", commission: id, collector, artist, title, usd: Number(total) / 1e7, royaltyBps, deadline }).catch(() => "");
    r.txs.create = hash;
    await putRec(env, r);
    return json({ id, hash });
  }
  const m = sub.match(/^\/(\d+)(?:\/(\w+))?$/);
  if (!m) return fail("not_found", 404);
  const id = Number(m[1]), action = m[2];
  const r = await getRec(env, id);
  if (!r) return fail("not_found", 404);
  if (!action && req.method === "GET") return json({ ...toView(r, "USD"), ...(ctx.names ? await ctx.names(r) : {}) });
  if (action === "certificate" && req.method === "GET") {
    if (!r.cert) return fail("not_found", 404);
    return json({ id: r.id, commission_id: r.id, owner: r.collector, collector: r.collector, artist: r.artist, title: r.title, work_url: r.finals.url, work_hash: r.finals.hash,
      amount: r.total, token: "USD", royalty_bps: r.royaltyBps, issued_at: r.cert.issuedAt, registry: r.cert.registry, token_id: r.cert.tokenId, serial: r.cert.serial, mint_tx: r.cert.mintTx,
      txs: r.txs, ...(ctx.names ? await ctx.names(r) : {}) });
  }
  if (req.method !== "POST" || !action || !(action in ROLE_OF)) return fail("not_found", 404);
  const op = action as Op;
  const b: any = await req.json().catch(() => ({}));
  const who = await actor(req, ctx, b);
  if (!who) return fail("forbidden", 403);
  if (who !== (ROLE_OF[op] === "artist" ? r.artist : r.collector)) return fail("forbidden", 403);
  const now = Math.floor(Date.now() / 1000);
  if (!allowedOp(op, r, now)) return fail(op === "refund" && r.status <= STATUS.jpg ? "deadline_not_reached" : "bad_state", 409);
  const q = splitQuarters(BigInt(r.total));
  const release = async (i: number) => { await move(env, null, r.artist, q[i]); r.released = (BigInt(r.released) + q[i]).toString(); };
  const evidence = async () => {
    const url = String(b?.url || "").slice(0, 500);
    return { url, hash: await realHash(String(b?.hash || ""), url) };
  };
  switch (op) {
    case "accept": r.status = STATUS.budget; await release(0); break;
    case "sketches": r.sketch = await evidence(); r.status = STATUS.sketches; break;
    case "approveSketches": r.status = STATUS.sketchesOk; await release(1); break;
    case "jpg": r.jpg = await evidence(); r.status = STATUS.jpg; await release(2); break;
    case "finals": r.finals = await evidence(); r.status = STATUS.finals; break;
    case "approve": r.status = STATUS.completed; await release(3); break;
    case "refund": {
      const back = BigInt(r.total) - BigInt(r.released);
      await move(env, null, r.collector, back); r.refunded = back.toString(); r.status = STATUS.refunded; break;
    }
    case "requestExtension": {
      const nd = Number(b?.newDeadline);
      if (!(nd > r.deadline)) return fail("bad_request");
      r.extension = { deadline: nd, reason: String(b?.reason || "").slice(0, 300) }; break;
    }
    case "acceptExtension": r.deadline = r.extension!.deadline; r.extension = null; r.extensions++; break;
    case "rejectExtension": r.extension = null; break;
    case "registry": r.cert!.registry = String(b?.registry || "").slice(0, 200); break;
  }
  let hash = "";
  const evHash = op === "sketches" ? r.sketch.hash : op === "jpg" ? r.jpg.hash : op === "finals" ? r.finals.hash : "";
  try { hash = await log(env, { event: op, commission: id, by: who, status: r.status, ...(evHash && !isDummyHash(evHash) ? { sha256: evHash } : {}) }); } catch {}
  r.txs[op] = hash;
  if (op === "approve") {
    try { await mint(env, r); hash = r.txs.mint || hash; } catch (e: any) { await putRec(env, r); return fail("provider_unavailable", 503, String(e?.message || e).slice(0, 200)); }
    try { await log(env, { event: "certificate", commission: id, tokenId: r.cert!.tokenId, serial: r.cert!.serial, sha256: r.finals.hash }); } catch {}
  }
  await putRec(env, r);
  return json({ hash });
}

/** HIP-412 metadata for a certificate minted from the commission flow. */
export async function certificateJson(env: EscrowEnv, id: number, labels: (a: string) => Promise<string>): Promise<Response> {
  const r = await getRec(env, id);
  if (!r?.cert) return fail("not_found", 404);
  const artist = await labels(r.artist), collector = await labels(r.collector);
  return json({
    name: r.title, creator: artist || r.artist, description: r.brief || `Certificado de origen de "${r.title}"`,
    image: r.finals.url ? (r.finals.url.startsWith("http") ? r.finals.url : env.PUBLIC_URL + r.finals.url) : `${env.PUBLIC_URL}/icons/icon-512.png`,
    type: "image/webp", format: "HIP412@2.0.0",
    properties: { obra: r.title, artista: artist || r.artist, artista_direccion: r.artist, coleccionista: collector || r.collector, monto_usd: Number(r.total) / 1e7,
      royalties_pct: r.royaltyBps / 100, sha256: r.finals.hash, hcs_topic: TOPIC_ID, hcs_txs: r.txs, url: `${env.PUBLIC_URL}/certificado/${id}` },
  });
}
