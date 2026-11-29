// End-to-end test against a running deployment (local `wrangler dev` or prod).
// Usage: BASE_URL=https://origen.lulox.com.ar node scripts/e2e.mjs
const BASE = process.env.BASE_URL || "http://localhost:8787";
const MIRROR = "https://testnet.mirrornode.hedera.com/api/v1";
const post = async (p, b) => { const r = await fetch(BASE + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b || {}) }); const d = await r.json(); if (!r.ok) throw new Error(p + ": " + d.error); return d; };
const assert = (c, m) => { if (!c) { console.error("FAIL", m); process.exit(1); } console.log("ok ", m); };

let c = await post("/api/commissions", { title: "Obra de prueba e2e", artist: "Artista de prueba", description: "Test automático", amount: 100, currency: "USD", royaltyPct: 7.5, milestones: ["Boceto", "Entrega"] });
assert(c.id && c.status === "en curso", "encargo creado " + c.id);
c = await post(`/api/commissions/${c.id}/milestones/0/complete`);
assert(c.milestones[0].done, "hito 1 completo" + (c.milestones[0].hcs ? " (HCS #" + c.milestones[0].hcs.seq + ")" : ""));
c = await post(`/api/commissions/${c.id}/milestones/1/complete`);
assert(c.status === "certificado", "certificado minteado (" + (c.error || c.status) + ")");
const { tokenId, serial } = c.cert;
await new Promise((r) => setTimeout(r, 6000)); // mirror node lag
const tok = await fetch(`${MIRROR}/tokens/${tokenId}`).then((r) => r.json());
assert(tok.type === "NON_FUNGIBLE_UNIQUE", "token NFT en mirror node " + tokenId);
assert(tok.custom_fees?.royalty_fees?.length === 1, "royalty fee schedule on-chain en la colección");
const meta = await fetch(`${BASE}/api/cert/${c.id}.json`).then((r) => r.json());
assert(meta.properties.sha256 === c.sha256 && meta.properties.royalties_pct === 7.5, "metadata HIP-412 con hash y royalties");
const nft = await fetch(`${MIRROR}/tokens/${tokenId}/nfts/${serial}`).then((r) => r.json());
assert(Buffer.from(nft.metadata, "base64").toString().endsWith(`/api/cert/${c.id}.json`), "metadata del NFT apunta al JSON HIP-412");
console.log(`\nHashScan: https://hashscan.io/testnet/token/${tokenId}/${serial}`);
