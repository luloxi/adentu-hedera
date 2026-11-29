import { validateTerms, type ArtistTerms } from "./terms";
import { MAX_DONATION_USDC, MAX_PRICE_USDC } from "./config";
// Artist profiles. The featured artist lives here; every profile (that one included, once edited) is stored in KV.
export type CommissionType = {
  id: string; name: string; medium: string; blurb: string;
  priceUsdc: number; /** v1 only; v2 pays in 4 x 25% */ advancePct?: number; deliveryDays: number; royaltyPct: number; color: "sol" | "rosa" | "cielo";
  /** false = digital delivery only. Omitted: inferred from the medium (not "digital"). */
  physical?: boolean;
  /** Optional header image for the offer card (/media/…, /demo/… or https). */
  img?: string;
};
export type Artwork = { src: string; title: string; detail?: string; certified?: boolean };
export type Donation = { enabled: boolean; suggestedUsdc: number };
export type LinkItem = { label: string; url: string; handle: string };
/** Profile texts the artist writes in her own voice. Empty = first-person defaults from the UI language. */
export const COPY_KEYS = ["commissionTitle", "commissionSub", "commissionLede", "aboutTitle", "featuredTitle", "featuredLede", "donateTitle", "donateText"] as const;
export type CopyKey = (typeof COPY_KEYS)[number];
export type ProfileCopy = Partial<Record<CopyKey, string>>;
export type Artist = {
  slug: string; name: string; tagline: string; bio: string; place: string;
  address: string; // app address (0x…) that receives payments and owns the profile
  googleEmail?: string; // optional Google account that may also edit the profile
  avatar: string;
  portfolio: { label: string; url: string; note: string } | null;
  links: LinkItem[];
  awards: string[];
  works: Artwork[];
  types: CommissionType[];
  donation: Donation;
  copy?: ProfileCopy;
  /** "collector": a collector's own page (bio, links, works they own), no commission section. Default "artist". */
  kind?: "artist" | "collector";
  /** Commission terms the artist shows before a collector signs. Omitted = suggested defaults. */
  terms?: ArtistTerms;
};

// Featured artist: public profile of Kathonejo, same handle as on her live page.
export const KATHO_SLUG = "kathonejo";
export const MALEN_SLUG = "malen";
export const KATHO: Artist = {
  "slug": "kathonejo",
  "name": "Kathonejo",
  "tagline": "Artista mágica · pintora y diseñadora",
  "place": "La Boca, Buenos Aires",
  "bio": "Pinto seres hechos de energías y elementos: están vivos y parecen conejos. Se nutren de la materialidad, el sol y la luna, las nubes y los símbolos que dan forma a pequeños universos. Trabajo con acrílico, acuarela, tinta y medios mixtos, y también en digital. Creer, crear, conectar.",
  "address": "0x691a28b8e5b3835305173ec5c4678fa2ca019745",
  "googleEmail": "kathonejo@gmail.com",
  "avatar": "/katho/katho.webp",
  "portfolio": {
    "label": "Portfolio",
    "url": "https://kathonejo.com",
    "note": "obras, muestras y novedades"
  },
  "links": [
    {
      "label": "Instagram",
      "url": "https://www.instagram.com/kathonejo",
      "handle": "@kathonejo"
    },
    {
      "label": "X",
      "url": "https://x.com/kathonejo",
      "handle": "@kathonejo"
    },
    {
      "label": "Farcaster",
      "url": "https://farcaster.xyz/kathonejo",
      "handle": "kathonejo"
    },
    {
      "label": "objkt",
      "url": "https://objkt.com/users/tz1RJrNjLgJfuJvWEvBgzBXdbeCnL5SKxMyj",
      "handle": "obras digitales"
    },
    {
      "label": "Blog mágico",
      "url": "https://portrait.so/kathonejo",
      "handle": "portrait.so"
    }
  ],
  "donation": {
    "enabled": true,
    "suggestedUsdc": 3
  },
  "copy": {
    "commissionTitle": "Comisiona a Kathonejo c:",
    "aboutTitle": "Sobre mí",
    "featuredTitle": "Mis obras",
    "donateTitle": "Invitame un café",
    "donateText": "Si te gusta lo que hago, podés mandarme una donación y apoyarme a esparcir magia, poder y conejitos por el mundo. ",
    "commissionSub": "lleva un poco de magia!",
    "commissionLede": "Dime  que estás imaginando y responderé a tu corazon, mira mis retratos personalizados y anímate a uno o da rienda suelta a mi imaginación y encarga una obra libre y solo para ti!"
  },
  "awards": [
    "1er lugar arte tradicional · B-Arte, LaBitconf 2025",
    "1er lugar · 155° aniversario de La Boca, 2025",
    "1er lugar NFT · LEO Art, Gamma.Stacks 2026"
  ],
  "works": [
    {
      "src": "/katho/proof-of-work.webp",
      "title": "Proof of Work and Genesis",
      "detail": "2025 · acrílico y medios mixtos · 50 × 40 cm",
      "certified": true
    },
    {
      "src": "/katho/dos-monedas.webp",
      "title": "Dos monedas y conejos de agua infinitos",
      "detail": "2026 · acrílico y medios mixtos · 55 × 37 cm",
      "certified": true
    },
    {
      "src": "/katho/la-boca-de-noche.webp",
      "title": "La Boca de Noche",
      "detail": "2025 · acrílico y medios mixtos · 50 × 40 cm",
      "certified": true
    },
    {
      "src": "/katho/conejitos-piedra-espada.webp",
      "title": "Conejitos de piedra y espada",
      "detail": "2026 · pintura fluorescente sobre lienzo · 60 × 50 cm",
      "certified": true
    },
    {
      "src": "/katho/conejos-dorados.webp",
      "title": "Conejos dorados bajo la luna",
      "detail": "2024 · medios mixtos con tinta dorada · 50 × 40 cm",
      "certified": true
    },
    {
      "src": "/katho/trebol-conejos.webp",
      "title": "Trébol × conejos"
    },
    {
      "src": "/katho/conejo-mago.webp",
      "title": "Conejo mago"
    },
    {
      "src": "/katho/conejos-rojos.webp",
      "title": "Conejos de fuego"
    },
    {
      "src": "/katho/manos-sol.webp",
      "title": "Manos y sol"
    },
    {
      "src": "/katho/conejos-amarillos.webp",
      "title": "Conejos amarillos"
    },
    {
      "src": "/katho/rosa.webp",
      "title": "Rosa"
    },
    {
      "src": "/katho/manos-conejo.webp",
      "title": "Manos y conejo"
    }
  ],
  "types": [
    {
      "id": "boceto",
      "name": "Obra pequeño formato 10x15 cms",
      "medium": "Pintura acrílica hecha a mano en papel de algodón encarcado",
      "blurb": "Dime la temática, qué imaginas y yo te ayudo! ",
      "priceUsdc": 44,
      "deliveryDays": 10,
      "royaltyPct": 3,
      "color": "cielo",
      "physical": true,
      "img": "/media/u/gbfptfvyhagu/c1810667a028c688.webp"
    },
    {
      "id": "digital",
      "name": "Retrato de tu mascota! 13x18 cms",
      "medium": "Comisiona a tu amigo en acrílico",
      "blurb": " Fondo negro y papel de acuarela 300grs",
      "priceUsdc": 25,
      "deliveryDays": 10,
      "royaltyPct": 0,
      "color": "rosa",
      "physical": false,
      "img": "/media/u/gbfptfvyhagu/8a456a6a7a1c29a2.webp"
    },
    {
      "id": "retrato",
      "name": "Michi retratos digitales! n x n ! ",
      "medium": "Arte digital, varios archivos",
      "blurb": "Comisiona a tu michi en una adorable imagen digital e imprela en varios formatos",
      "priceUsdc": 22,
      "deliveryDays": 7,
      "royaltyPct": 0,
      "color": "sol",
      "physical": true,
      "img": "/media/u/gbfptfvyhagu/207fb6ad17cbfbe8.webp"
    },
    {
      "id": "t87204",
      "name": "Arte editorial ",
      "medium": "Ilustracion digital + tipográfico",
      "blurb": "Ideal para editorial",
      "priceUsdc": 35,
      "deliveryDays": 7,
      "royaltyPct": 5,
      "color": "cielo",
      "physical": true,
      "img": "/media/u/gbfptfvyhagu/d91fe7c5508a46ca.webp"
    }
  ],
  "terms": {
    "mode": "builder",
    "builder": {
      "revisions": 2,
      "commercial": false,
      "credit": true,
      "reproduction": "personal",
      "shipping": "collector",
      "royalty": true
    }
  }
};

// Previous featured demo profile. Kept so /@malen and its certificates stay reachable; not listed on the landing.
export const MALEN: Artist = {
  slug: MALEN_SLUG,
  name: "Malen Rivas",
  tagline: "Ilustradora y muralista · retratos y paisajes del sur",
  place: "San Carlos de Bariloche",
  bio: "Pinto retratos que se mezclan con el paisaje: lagos, cordillera y viento. Trabajo en acrílico, tinta y digital, y también hago murales por encargo. Este es un perfil de demostración de Adentu.",
  address: "0xbd8ebaeb23a757f3d2b0011a0625e0438c9c843b",
  avatar: "/demo/malen.svg",
  portfolio: null,
  links: [
    { label: "Instagram", handle: "@malen.demo", url: "https://adentu.lulox.com.ar/sobre" },
  ],
  donation: { enabled: true, suggestedUsdc: 3 },
  copy: {
    commissionTitle: "Encargame una obra",
    commissionSub: "contame tu idea y la pinto para vos",
    commissionLede: "Elegí la técnica y contame qué imaginás. Me pagás por etapas y lo que todavía no se liberó es reembolsable. Cada paso queda registrado en Hedera.",
    aboutTitle: "Sobre mí",
    featuredTitle: "Mis obras",
    featuredLede: "Mis originales llevan certificado de origen como NFT en Hedera.",
    donateTitle: "Invitame un café",
    donateText: "Si te gusta lo que hago, podés mandarme una donación. Queda registrada en Hedera.",
  },
  awards: [],
  works: [
    { src: "/demo/molde-de-luna.svg", title: "Molde de luna", detail: "2026 · acrílico sobre lienzo · 50 × 40 cm", certified: true },
    { src: "/demo/retrato-del-viento.svg", title: "Retrato del viento", detail: "2026 · tinta y acuarela · 42 × 30 cm", certified: true },
    { src: "/demo/cordillera-interior.svg", title: "Cordillera interior", detail: "2025 · acrílico · 60 × 50 cm", certified: true },
    { src: "/demo/rostro-de-lago.svg", title: "Rostro de lago" },
    { src: "/demo/telar-de-sombras.svg", title: "Telar de sombras" },
    { src: "/demo/la-que-mira.svg", title: "La que mira" },
    { src: "/demo/semilla-y-hueso.svg", title: "Semilla y hueso" },
    { src: "/demo/mascara-del-sol.svg", title: "Máscara del sol" },
  ],
  types: [
    { id: "boceto", name: "Boceto", medium: "tinta sobre papel", blurb: "Un retrato rápido, a mano.", priceUsdc: 5, deliveryDays: 5, royaltyPct: 5, color: "cielo", physical: true, img: "/demo/retrato-del-viento.svg" },
    { id: "digital", name: "Retrato digital", medium: "ilustración digital", blurb: "Tu retrato mezclado con tu paisaje, listo para pantalla o impresión.", priceUsdc: 12, deliveryDays: 10, royaltyPct: 10, color: "rosa", physical: false, img: "/demo/la-que-mira.svg" },
    { id: "acuarela", name: "Retrato en acuarela", medium: "acuarela y lápices", blurb: "Vos, alguien que quieras o tu mascota, en un paisaje del sur.", priceUsdc: 20, deliveryDays: 14, royaltyPct: 10, color: "sol", physical: true, img: "/demo/rostro-de-lago.svg" },
    { id: "lienzo", name: "Pintura en lienzo", medium: "acrílico", blurb: "Una pieza única, pensada para vos.", priceUsdc: 40, deliveryDays: 30, royaltyPct: 15, color: "cielo", physical: true, img: "/demo/molde-de-luna.svg" },
  ],
};


export const RESERVED = new Set(["crear", "create", "api", "media", "demo", "admin", "adentu", "login", "editar", "new"]);
export const SLUG_RE = /^[a-z0-9_]{3,24}$/;

const isUrl = (u: unknown) => typeof u === "string" && u.length <= 500 && /^(https:\/\/|http:\/\/|\/media\/|\/demo\/|\/katho\/)/.test(u);
const str = (v: unknown, max: number) => typeof v === "string" && v.length <= max;

/** Limits shared by the editor (maxLength, hints, client check) and the Worker. One source of truth. */
export const LIMITS = {
  name: 60, tagline: 120, place: 80, bio: 1200, url: 500, award: 120, awards: 8,
  linkLabel: 40, linkHandle: 60, links: 12, workTitle: 80, workDetail: 120, works: 16,
  portfolioNote: 120, types: 6, typeName: 60, typeMedium: 60, typeBlurb: 200,
  /** Price ceilings: testnet only (what one faucet load can pay); null = none, as on mainnet. See config.ts. */
  priceMax: MAX_PRICE_USDC as number | null, daysMax: 365, royaltyMax: 50, donationMax: MAX_DONATION_USDC as number | null,
  copyShort: 120, copyLong: 400, email: 120, imageBytes: 3 * 1024 * 1024,
} as const;
export const IMAGE_TYPES = /^image\/(webp|png|jpeg|gif)$/;

/** Which field is wrong and why, so the editor can say it in words and focus the field. `path` is e.g. "types.2.priceUsdc". */
export type Problem = { path: string; rule: "required" | "max" | "range" | "url" | "format" | "count"; limit?: number };
const P = (path: string, rule: Problem["rule"], limit?: number): Problem => ({ path, rule, ...(limit === undefined ? {} : { limit }) });
const len = (v: unknown, max: number, path: string, required = false): Problem | null =>
  typeof v !== "string" ? P(path, "format") : required && !v.trim() ? P(path, "required") : v.length > max ? P(path, "max", max) : null;
const first = (...ps: (Problem | null)[]) => ps.find(Boolean) || null;

/** Shared validation (the editor runs it before sending; the Worker runs it before saving). Returns the first problem or null. */
export function checkProfile(p: any, caps: { priceMax: number | null; donationMax: number | null } = LIMITS): Problem | null {
  if (!p || typeof p !== "object") return P("profile", "format");
  if (!SLUG_RE.test(p.slug || "")) return P("slug", "format");
  let r = first(len(p.name, LIMITS.name, "name", true), len(p.tagline, LIMITS.tagline, "tagline"), len(p.place, LIMITS.place, "place"), len(p.bio, LIMITS.bio, "bio"));
  if (r) return r;
  if (p.avatar && !isUrl(p.avatar)) return P("avatar", "url");
  if (p.portfolio) {
    if (!isUrl(p.portfolio.url)) return P("portfolio.url", "url");
    if (!str(p.portfolio.note, LIMITS.portfolioNote)) return P("portfolio.note", "max", LIMITS.portfolioNote);
  }
  if (!Array.isArray(p.links)) return P("links", "format");
  if (p.links.length > LIMITS.links) return P("links", "count", LIMITS.links);
  for (let i = 0; i < p.links.length; i++) {
    const l = p.links[i] || {};
    r = first(len(l.label, LIMITS.linkLabel, `links.${i}.label`), len(l.handle, LIMITS.linkHandle, `links.${i}.handle`), isUrl(l.url) ? null : P(`links.${i}.url`, "url"));
    if (r) return r;
  }
  if (!Array.isArray(p.awards)) return P("awards", "format");
  if (p.awards.length > LIMITS.awards) return P("awards", "count", LIMITS.awards);
  for (let i = 0; i < p.awards.length; i++) if ((r = len(p.awards[i], LIMITS.award, `awards.${i}`))) return r;
  if (!Array.isArray(p.works)) return P("works", "format");
  if (p.works.length > LIMITS.works) return P("works", "count", LIMITS.works);
  for (let i = 0; i < p.works.length; i++) {
    const w = p.works[i] || {};
    r = first(isUrl(w.src) ? null : P(`works.${i}.src`, "url"), len(w.title, LIMITS.workTitle, `works.${i}.title`), w.detail === undefined ? null : len(w.detail, LIMITS.workDetail, `works.${i}.detail`));
    if (r) return r;
  }
  if (p.kind !== undefined && p.kind !== "artist" && p.kind !== "collector") return P("kind", "format");
  if (!Array.isArray(p.types)) return P("types", "format");
  if (p.kind !== "collector" && p.types.length < 1) return P("types", "required");
  if (p.types.length > LIMITS.types) return P("types", "count", LIMITS.types);
  for (let i = 0; i < p.types.length; i++) {
    const t = p.types[i] || {}, k = `types.${i}.`;
    if (!str(t.id, 24)) return P(k + "id", "format");
    if ((r = first(len(t.name, LIMITS.typeName, k + "name", true), len(t.medium, LIMITS.typeMedium, k + "medium"), len(t.blurb, LIMITS.typeBlurb, k + "blurb")))) return r;
    if (!(Number.isFinite(t.priceUsdc) && t.priceUsdc > 0 && (caps.priceMax === null || t.priceUsdc <= caps.priceMax))) return P(k + "priceUsdc", "range", caps.priceMax ?? undefined);
    if (!(Number.isInteger(t.deliveryDays) && t.deliveryDays >= 1 && t.deliveryDays <= LIMITS.daysMax)) return P(k + "deliveryDays", "range", LIMITS.daysMax);
    if (!(t.royaltyPct >= 0 && t.royaltyPct <= LIMITS.royaltyMax)) return P(k + "royaltyPct", "range", LIMITS.royaltyMax);
    if (!["sol", "rosa", "cielo"].includes(t.color)) return P(k + "color", "format");
    if (t.physical !== undefined && typeof t.physical !== "boolean") return P(k + "physical", "format");
    if (t.img !== undefined && !isUrl(t.img)) return P(k + "img", "url");
  }
  if (!p.donation || typeof p.donation.enabled !== "boolean") return P("donation", "format");
  if (!(Number.isFinite(p.donation.suggestedUsdc) && p.donation.suggestedUsdc > 0 && (caps.donationMax === null || p.donation.suggestedUsdc <= caps.donationMax))) return P("donation.suggestedUsdc", "range", caps.donationMax ?? undefined);
  if (p.copy !== undefined) {
    if (typeof p.copy !== "object" || p.copy === null) return P("copy", "format");
    for (const [k, v] of Object.entries(p.copy)) {
      if (!(COPY_KEYS as readonly string[]).includes(k)) return P(`copy.${k}`, "format");
      if (!str(v, k === "commissionLede" || k === "donateText" ? LIMITS.copyLong : LIMITS.copyShort)) return P(`copy.${k}`, "max", k === "commissionLede" || k === "donateText" ? LIMITS.copyLong : LIMITS.copyShort);
    }
  }
  if (p.googleEmail !== undefined && p.googleEmail !== "" && !(str(p.googleEmail, LIMITS.email) && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.googleEmail))) return P("googleEmail", "format");
  if (p.terms !== undefined) {
    const e = validateTerms(p.terms);
    if (e) return P("terms.custom", p.terms?.mode === "custom" && !(p.terms.custom || "").trim() ? "required" : "max", 4000);
  }
  return null;
}

/** Coarse error key, kept for the Worker's `invalid_<key>` responses. */
export function validateProfile(p: any): string | null {
  const pr = checkProfile(p);
  if (!pr) return null;
  const root = pr.path.split(".")[0];
  return ["slug", "name", "avatar", "portfolio", "links", "works", "types", "donation", "terms"].includes(root) ? root
    : root === "googleEmail" ? "email" : root === "profile" || root === "kind" ? "bad" : "text";
}

/** A physical original (paper, canvas, etc.), as opposed to a digital file. */
export const isPhysical = (t: { id?: string; medium?: string; title?: string; physical?: boolean }) =>
  t.physical !== undefined ? !!t.physical : !/digital/i.test(`${t.id || ""} ${t.medium || ""} ${t.title || ""}`);
