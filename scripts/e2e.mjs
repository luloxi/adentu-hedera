// End-to-end test of the commission flow against a deployment (local `wrangler dev` or prod).
// Two guest accounts (collector and artist) go through the four milestones; approving the finals mints the
// certificate on HTS. Then the Mirror Node confirms the NFT and its metadata.
// Usage: BASE_URL=https://adentu.lulox.com.ar node scripts/e2e.mjs   (spends a little testnet HBAR)
import { createHash, randomBytes } from "node:crypto";
const BASE = process.env.BASE_URL || "http://localhost:8787";
const MIRROR = "https://testnet.mirrornode.hedera.com/api/v1";
const guest = () => { const secret = randomBytes(32).toString("hex"); return { secret, address: "0x" + createHash("sha256").update("adentu-account:" + secret).digest("hex").slice(0, 40) }; };
const post = async (p, b) => { const r = await fetch(BASE + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b || {}) }); const d = await r.json(); if (!r.ok) throw new Error(p + ": " + JSON.stringify(d)); return d; };
const get = async (p) => (await fetch(BASE + p)).json();
const ok = (c, m) => { if (!c) { console.error("FAIL", m); process.exit(1); } console.log("ok ", m); };

const col = guest(), art = guest();
const f = await post("/api/faucet", { address: col.address });
ok((await get(`/api/balance/${col.address}`)).balance > 0, "saldo de prueba cargado" + (f.hash ? ` (HCS ${f.hash})` : ""));
const as = (g, extra = {}) => ({ signer: g.address, secret: g.secret, ...extra });
const c = await post("/api/escrow/h/create", as(col, { artist: art.address, title: process.env.TITLE || "Obra de prueba e2e", brief: process.env.BRIEF || "Test automático", total: String(20n * 10_000_000n), deadlineSecs: Math.floor(Date.now() / 1000) + 86400 * 7, royaltyBps: 1000 }));
ok(c.id > 0, `encargo #${c.id} creado (HCS ${c.hash})`);
const fileHash = async (url) => {
  const buf = await fetch(url.startsWith("http") ? url : BASE + url).then((r) => r.arrayBuffer());
  return createHash("sha256").update(Buffer.from(buf)).digest("hex");
};
const id = c.id, h = await fileHash("/demo/molde-de-luna.svg");
for (const [who, op, extra] of [[art, "accept"], [art, "sketches", { url: "/demo/molde-de-luna.svg", hash: h }], [col, "approveSketches"], [art, "jpg", { url: "/demo/molde-de-luna.svg", hash: h }], [art, "finals", { url: "/demo/molde-de-luna.svg", hash: h }], [col, "approve"]]) {
  const r = await post(`/api/escrow/h/${id}/${op}`, as(who, extra));
  ok(true, `${op} → ${r.hash}`);
}
const v = await get(`/api/escrow/h/${id}`);
ok(v.status === 6 && v.released === v.total, "encargo completo, 100% liberado");
const cert = await get(`/api/escrow/h/${id}/certificate`);
ok(cert.token_id && cert.serial > 0, `certificado NFT ${cert.token_id} #${cert.serial}`);
await new Promise((r) => setTimeout(r, 6000));
const nft = await fetch(`${MIRROR}/tokens/${cert.token_id}/nfts/${cert.serial}`).then((r) => r.json());
ok(Buffer.from(nft.metadata, "base64").toString().endsWith(`/api/certificate/${id}.json`), "metadata del NFT apunta al JSON HIP-412");
const meta = await get(`/api/certificate/${id}.json`);
ok(meta.properties.sha256 === h && h !== "a".repeat(64) && meta.properties.royalties_pct === 10, "metadata HIP-412 con hash y regalías");
console.log(`\nHashScan: https://hashscan.io/testnet/token/${cert.token_id}/${cert.serial}`);
