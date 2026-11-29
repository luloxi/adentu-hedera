// Pure model of a commission held by the server-operated escrow on Hedera (four 25% milestones).
// Shared by the Worker (decisions) and the browser (display); no I/O here.

export const STROOPS_PER_UNIT = 10_000_000n;
/** Status codes: 0 created · 1 budget ok (25%) · 2 sketches sent · 3 sketches ok (50%) · 4 JPG (75%) · 5 finals sent · 6 completed (100% + cert) · 7 refunded */
export const STATUS = { created: 0, budget: 1, sketches: 2, sketchesOk: 3, jpg: 4, finals: 5, completed: 6, refunded: 7 } as const;
export type StatusCode = (typeof STATUS)[keyof typeof STATUS];

export const OPS = ["accept", "sketches", "approveSketches", "jpg", "finals", "approve", "refund", "requestExtension", "acceptExtension", "rejectExtension", "registry"] as const;
export type Op = (typeof OPS)[number];
export const ROLE_OF: Record<Op, "collector" | "artist"> = {
  accept: "artist", sketches: "artist", jpg: "artist", finals: "artist", requestExtension: "artist",
  approveSketches: "collector", approve: "collector", refund: "collector", acceptExtension: "collector", rejectExtension: "collector", registry: "collector",
};
/** HCS transaction id of each step, keyed by step name. */
export type TxLabel = "create" | Op | "mint";

/** What the Worker keeps in KV for one commission. */
export type HRecord = {
  id: number; collector: string; artist: string; title: string; brief: string;
  total: string; released: string; refunded: string; royaltyBps: number;
  createdAt: number; deadline: number; status: StatusCode;
  sketch: { url: string; hash: string }; jpg: { url: string; hash: string }; finals: { url: string; hash: string };
  extension: { deadline: number; reason: string } | null; extensions: number;
  cert: { tokenId: string; serial: number; mintTx: string; issuedAt: number; registry: string } | null;
  txs: Partial<Record<TxLabel, string>>;
};

export type CommissionView = {
  id: number; collector: string; artist: string; token: string; title: string; brief: string;
  total: string; released: string; refunded: string; royalty_bps: number; created_at: number; deadline: number; status: StatusCode;
  sketch_url: string; sketch_hash: string; jpg_url: string; jpg_hash: string; work_url: string; work_hash: string;
  cert_id: number; ext_deadline: number; ext_reason: string; extensions: number;
  escrow: string; txs: HRecord["txs"];
};

export function toStroops(amount: number): bigint {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError("amount");
  return BigInt(Math.round(amount * 1e7));
}
export const toUnits = (stroops: bigint) => Number(stroops) / 1e7;

/** Four quarters; the last one absorbs the remainder. */
export function splitQuarters(total: bigint): [bigint, bigint, bigint, bigint] {
  if (total <= 0n) throw new RangeError("total");
  const q = total / 4n;
  return [q, q, q, total - 3n * q];
}

/** Which action is allowed in which status. */
export function allowedOp(op: Op, r: HRecord, now: number): boolean {
  const s = r.status;
  switch (op) {
    case "accept": return s === STATUS.created;
    case "sketches": return s === STATUS.budget || s === STATUS.sketches;
    case "approveSketches": return s === STATUS.sketches;
    case "jpg": return s === STATUS.sketchesOk;
    case "finals": return s === STATUS.jpg || s === STATUS.finals;
    case "approve": return s === STATUS.finals;
    // before the artist accepts, or once the deadline passed without finals
    case "refund": return s === STATUS.created || (s <= STATUS.jpg && now > r.deadline);
    case "requestExtension": return s >= STATUS.budget && s <= STATUS.jpg && !r.extension;
    case "acceptExtension": case "rejectExtension": return !!r.extension;
    case "registry": return s === STATUS.completed;
  }
}

export function toView(r: HRecord, token: string): CommissionView {
  return {
    id: r.id, collector: r.collector, artist: r.artist, token, title: r.title, brief: r.brief,
    total: r.total, released: r.released, refunded: r.refunded, royalty_bps: r.royaltyBps, created_at: r.createdAt, deadline: r.deadline, status: r.status,
    sketch_url: r.sketch.url, sketch_hash: r.sketch.hash, jpg_url: r.jpg.url, jpg_hash: r.jpg.hash, work_url: r.finals.url, work_hash: r.finals.hash,
    cert_id: r.cert ? r.id : 0, ext_deadline: r.extension?.deadline ?? 0, ext_reason: r.extension?.reason ?? "", extensions: r.extensions,
    escrow: r.cert?.tokenId ?? "", txs: r.txs,
  };
}
