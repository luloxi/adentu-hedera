import type { Certificate, Commission, Signer } from "../hedera";
import { CONTRACT_ID } from "../config";
import { EscrowError, isEscrowErrorCode } from "./errors";
import type { CommissionView } from "./mapping";
import type { EscrowProvider, TxResult } from "./provider";

async function call<T>(path: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/escrow/h${path}`, body === undefined ? { credentials: "same-origin" } : {
      method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    });
  } catch {
    throw new EscrowError("provider_unavailable");
  }
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new EscrowError(isEscrowErrorCode(j.error) ? j.error : "provider_unavailable", j.detail);
  return j as T;
}

/** Guest accounts prove themselves with their secret; signed-in accounts with the session cookie. */
const who = async (s: Signer) => ({ signer: s.address, secret: s.kind === "local" ? await s.signMessage("") : undefined });
async function op(s: Signer, id: number, name: string, extra: Record<string, unknown> = {}): Promise<TxResult> {
  const r = await call<{ hash: string }>(`/${id}/${name}`, { ...(await who(s)), ...extra });
  return { hash: r.hash, value: null };
}

const fromView = (v: CommissionView): Commission => ({
  ...v, total: BigInt(v.total), released: BigInt(v.released), refunded: BigInt(v.refunded),
  created_at: BigInt(v.created_at), deadline: BigInt(v.deadline), ext_deadline: BigInt(v.ext_deadline),
});

/** Server-operated escrow on Hedera: the Worker's operator account logs every step on HCS and mints the certificate on HTS. */
export const hederaProvider: EscrowProvider = {
  name: "hedera",
  certContract: CONTRACT_ID,
  count: async () => (await call<{ count: number }>("/count")).count,
  get: async (id) => fromView(await call<CommissionView>(`/${id}`)),
  certificate: async (id) => {
    const c = await call<any>(`/${id}/certificate`);
    return { ...c, amount: BigInt(c.amount), issued_at: BigInt(c.issued_at) } as Certificate;
  },
  create: async (s, p) => {
    const r = await call<{ id: number; hash: string }>("/create", { ...(await who(s)), ...p, total: p.total.toString(), deadlineSecs: Math.floor(Date.now() / 1000) + p.deadlineSecs });
    return { hash: r.hash, value: r.id };
  },
  accept: (s, id) => op(s, id, "accept"),
  submitSketches: (s, id, url, hash) => op(s, id, "sketches", { url, hash }),
  approveSketches: (s, id) => op(s, id, "approveSketches"),
  deliverJpg: (s, id, url, hash) => op(s, id, "jpg", { url, hash }),
  deliverFinals: (s, id, url, hash) => op(s, id, "finals", { url, hash }),
  approve: (s, id) => op(s, id, "approve"),
  refund: (s, id) => op(s, id, "refund"),
  requestExtension: (s, id, newDeadline, reason) => op(s, id, "requestExtension", { newDeadline, reason }),
  acceptExtension: (s, id) => op(s, id, "acceptExtension"),
  rejectExtension: (s, id) => op(s, id, "rejectExtension"),
  setRegistry: (s, certId, registry) => op(s, certId, "registry", { registry }),
};
