// @ts-nocheck -- first version, kept as is for its live URLs
import { COLLECTION_ROYALTY_PCT, configured, createCollection, createTopic, mintCertificate, setPaused, submitMessage, HEnv } from "./hts";
import { PAGE } from "./legacyPage";

// First version of the app (single-page commissions with milestones). Kept so the certificates minted then
// (NFT metadata at /api/cert/<id>.json) and their pages (/c/<id>) keep resolving.
interface Env extends HEnv { KV: KVNamespace; PUBLIC_URL: string; ADMIN_TOKEN?: string }

interface Milestone { title: string; done: boolean; doneAt?: string; hcs?: { seq: number; txId: string }; hcsError?: string }
interface Commission {
  id: string; title: string; artist: string; description: string; amount: number; currency: string; royaltyPct: number;
  sha256: string; hashSource: "archivo" | "descripción"; milestones: Milestone[]; createdAt: string;
  status: "en curso" | "minteando" | "certificado" | "error de mint";
  cert?: { tokenId: string; serial: number; createTx: string; mintTx: string; mintedAt: string; paused?: boolean };
  error?: string; hcsCreated?: { seq: number; txId: string };
}

const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });
const bad = (m: string, s = 400) => json({ error: m }, s);

async function sha256Hex(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const getC = async (env: Env, id: string) => (await env.KV.get<Commission>("c:" + id, "json"));
const putC = (env: Env, c: Commission) => env.KV.put("c:" + c.id, JSON.stringify(c));

async function topicId(env: Env) {
  let t = await env.KV.get("topic");
  if (!t) { const r = await createTopic(env); t = r.topicId; await env.KV.put("topic", t); await env.KV.put("topicTx", r.txId); }
  return t;
}

async function collection(env: Env) {
  let tokenId = await env.KV.get("token"), createTx = await env.KV.get("tokenTx");
  if (!tokenId) { const t = await createCollection(env); tokenId = t.tokenId; createTx = t.txId; await env.KV.put("token", tokenId); await env.KV.put("tokenTx", createTx); }
  return { tokenId, createTx: createTx || "" };
}

async function log(env: Env, msg: Record<string, unknown>) {
  if (!configured(env)) return { error: "sin cuenta operadora" };
  try { return await submitMessage(env, await topicId(env), { app: "adentu", ...msg, ts: new Date().toISOString() }); }
  catch (e: any) { return { error: String(e?.message || e).slice(0, 200) }; }
}

async function mint(env: Env, c: Commission) {
  c.status = "minteando"; c.error = undefined; await putC(env, c);
  try {
    const { tokenId, createTx } = await collection(env);
    const m = await mintCertificate(env, tokenId, `${env.PUBLIC_URL}/api/cert/${c.id}.json`);
    c.cert = { tokenId, serial: m.serial, createTx, mintTx: m.txId, mintedAt: new Date().toISOString() };
    c.status = "certificado"; await putC(env, c);
    await log(env, { event: "certificado", commission: c.id, tokenId, serial: m.serial, sha256: c.sha256 });
  } catch (e: any) { c.status = "error de mint"; c.error = String(e?.message || e).slice(0, 300); await putC(env, c); }
  return c;
}

const LEGACY_ID = "[0-9a-f]{8}";
export async function legacy(req: Request, env: Env, url: URL): Promise<Response | null> {
  const p = url.pathname;
  const mine = p.startsWith("/c/") || p.startsWith("/api/cert/") || p === "/api/legacy/config" || p === "/api/legacy/commissions"
    || new RegExp(`^/api/commissions/${LEGACY_ID}(/|$)`).test(p);
  if (!mine) return null;
  return handle(req, env, url);
}

async function handle(req: Request, env: Env, url: URL): Promise<Response> {
    const p = url.pathname.replace(/^\/api\/legacy\//, "/api/"); const M = req.method;
    if (p.startsWith("/c/")) return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8" } });
    if (p === "/favicon.svg") return new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#111"/><circle cx="32" cy="32" r="16" fill="none" stroke="#F5F5F3" stroke-width="6"/></svg>`, { headers: { "content-type": "image/svg+xml" } });

    if (p === "/api/config") return json({ network: "testnet", operator: env.HEDERA_ACCOUNT_ID || null, configured: configured(env), topicId: await env.KV.get("topic"), topicTx: await env.KV.get("topicTx"), tokenId: await env.KV.get("token"), tokenTx: await env.KV.get("tokenTx"), collectionRoyaltyPct: COLLECTION_ROYALTY_PCT });

    if (p === "/api/commissions" && M === "GET") {
      const ids: string[] = (await env.KV.get("index", "json")) || [];
      const list = (await Promise.all(ids.slice(-50).reverse().map((id) => getC(env, id)))).filter(Boolean);
      return json(list);
    }
    if (p === "/api/commissions" && M === "POST") {
      const b: any = await req.json().catch(() => null); if (!b) return bad("JSON inválido");
      const title = String(b.title || "").trim().slice(0, 120), artist = String(b.artist || "").trim().slice(0, 80);
      const description = String(b.description || "").trim().slice(0, 2000);
      const amount = Number(b.amount), royaltyPct = Number(b.royaltyPct);
      const milestones = (Array.isArray(b.milestones) ? b.milestones : []).map((s: any) => String(s).trim().slice(0, 120)).filter(Boolean).slice(0, 10);
      if (!title || !artist) return bad("Faltan título o artista");
      if (!(amount > 0)) return bad("El monto tiene que ser mayor a 0");
      if (!(royaltyPct >= 0 && royaltyPct <= 50)) return bad("Royalties entre 0 y 50 %");
      if (!milestones.length) return bad("Agregá al menos un hito");
      const fileHash = typeof b.fileSha256 === "string" && /^[0-9a-f]{64}$/.test(b.fileSha256) ? b.fileSha256 : null;
      const c: Commission = { id: crypto.randomUUID().slice(0, 8), title, artist, description, amount, currency: String(b.currency || "USD").slice(0, 8), royaltyPct,
        sha256: fileHash || await sha256Hex(`${title}\n${artist}\n${description}`), hashSource: fileHash ? "archivo" : "descripción",
        milestones: milestones.map((t: string) => ({ title: t, done: false })), createdAt: new Date().toISOString(), status: "en curso" };
      await putC(env, c);
      const ids: string[] = (await env.KV.get("index", "json")) || []; ids.push(c.id); await env.KV.put("index", JSON.stringify(ids));
      const r: any = await log(env, { event: "encargo", commission: c.id, title, artist, amount, currency: c.currency, royaltyPct, sha256: c.sha256 });
      if (r.txId) { c.hcsCreated = r; await putC(env, c); }
      return json(c, 201);
    }
    let m = p.match(/^\/api\/commissions\/([\w-]+)$/);
    if (m && M === "GET") { const c = await getC(env, m[1]); return c ? json(c) : bad("No existe", 404); }

    m = p.match(/^\/api\/commissions\/([\w-]+)\/milestones\/(\d+)\/complete$/);
    if (m && M === "POST") {
      const c = await getC(env, m[1]); if (!c) return bad("No existe", 404);
      const i = Number(m[2]); const ms = c.milestones[i]; if (!ms) return bad("Hito inexistente", 404);
      if (ms.done) return json(c);
      if (c.milestones.slice(0, i).some((x) => !x.done)) return bad("Completá los hitos anteriores primero");
      ms.done = true; ms.doneAt = new Date().toISOString(); await putC(env, c);
      const r: any = await log(env, { event: "hito", commission: c.id, index: i, title: ms.title, sha256: c.sha256 });
      if (r.txId) ms.hcs = r; else ms.hcsError = r.error;
      await putC(env, c);
      if (c.milestones.every((x) => x.done) && c.status === "en curso") return json(await mint(env, c));
      return json(c);
    }
    m = p.match(/^\/api\/commissions\/([\w-]+)\/mint$/);
    if (m && M === "POST") {
      const c = await getC(env, m[1]); if (!c) return bad("No existe", 404);
      if (c.status !== "error de mint") return bad("No hay mint pendiente");
      return json(await mint(env, c));
    }
    m = p.match(/^\/api\/commissions\/([\w-]+)\/(pause|unpause)$/);
    if (m && M === "POST") {
      if (!env.ADMIN_TOKEN || req.headers.get("authorization") !== "Bearer " + env.ADMIN_TOKEN) return bad("No autorizado", 401);
      const c = await getC(env, m[1]); if (!c?.cert?.serial) return bad("Sin certificado", 404);
      const txId = await setPaused(env, c.cert.tokenId, m[2] === "pause"); c.cert.paused = m[2] === "pause"; await putC(env, c);
      return json({ txId, paused: c.cert.paused });
    }
    m = p.match(/^\/api\/cert\/([\w-]+)\.(json|svg)$/);
    if (m) {
      const c = await getC(env, m[1]); if (!c) return bad("No existe", 404);
      if (m[2] === "svg") return new Response(certSvg(c), { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=300" } });
      // HIP-412 metadata
      return json({
        name: c.title, creator: c.artist, description: c.description || `Certificado de origen de "${c.title}"`,
        image: `${env.PUBLIC_URL}/api/cert/${c.id}.svg`, type: "image/svg+xml", format: "HIP412@2.0.0",
        properties: { obra: c.title, artista: c.artist, monto: c.amount, moneda: c.currency, royalties_pct: c.royaltyPct, sha256: c.sha256, hash_de: c.hashSource,
          hitos: c.milestones.map((x) => ({ titulo: x.title, completado: x.doneAt, hcs_seq: x.hcs?.seq })), hcs_topic: await env.KV.get("topic"), url: `${env.PUBLIC_URL}/c/${c.id}` },
      });
    }
    return bad("No encontrado", 404);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[ch]);
function certSvg(c: Commission) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560"><rect width="800" height="560" fill="#F5F5F3"/><rect x="24" y="24" width="752" height="512" fill="none" stroke="#111" stroke-width="2"/>
<text x="60" y="100" font-family="Georgia,serif" font-size="22" fill="#666">CERTIFICADO DE ORIGEN</text>
<text x="60" y="170" font-family="Georgia,serif" font-size="44" fill="#111">${esc(c.title.slice(0, 32))}</text>
<text x="60" y="220" font-family="Georgia,serif" font-size="24" fill="#111">${esc(c.artist.slice(0, 48))}</text>
<text x="60" y="300" font-family="monospace" font-size="16" fill="#333">Monto: ${c.amount} ${esc(c.currency)} · Royalties: ${c.royaltyPct} %</text>
<text x="60" y="330" font-family="monospace" font-size="16" fill="#333">Hitos: ${c.milestones.length}/${c.milestones.length}</text>
<text x="60" y="440" font-family="monospace" font-size="12" fill="#333">SHA-256 (${c.hashSource})</text>
<text x="60" y="462" font-family="monospace" font-size="12" fill="#333">${c.sha256}</text>
<text x="60" y="500" font-family="monospace" font-size="12" fill="#666">${c.cert ? `Hedera testnet · ${c.cert.tokenId} #${c.cert.serial}` : "Hedera testnet"}</text></svg>`;
}
