import { hederaProvider } from "./hedera";
import type { EscrowProvider } from "./provider";

const p: EscrowProvider = hederaProvider;

export const escrow = {
  /** Newest commission ids, newest first. */
  recentIds: async (limit: number) => {
    const top = await p.count();
    return Array.from({ length: Math.max(0, Math.min(top, limit)) }, (_, i) => top - i);
  },
  certContract: async (_certId: number) => p.certContract,
  get: (id: number) => p.get(id),
  certificate: (id: number) => p.certificate(id),
  create: (...a: Parameters<EscrowProvider["create"]>) => p.create(...a),
  accept: (...a: Parameters<EscrowProvider["accept"]>) => p.accept(...a),
  submitSketches: (...a: Parameters<EscrowProvider["submitSketches"]>) => p.submitSketches(...a),
  approveSketches: (...a: Parameters<EscrowProvider["approveSketches"]>) => p.approveSketches(...a),
  deliverJpg: (...a: Parameters<EscrowProvider["deliverJpg"]>) => p.deliverJpg(...a),
  deliverFinals: (...a: Parameters<EscrowProvider["deliverFinals"]>) => p.deliverFinals(...a),
  approve: (...a: Parameters<EscrowProvider["approve"]>) => p.approve(...a),
  refund: (...a: Parameters<EscrowProvider["refund"]>) => p.refund(...a),
  requestExtension: (...a: Parameters<EscrowProvider["requestExtension"]>) => p.requestExtension(...a),
  acceptExtension: (...a: Parameters<EscrowProvider["acceptExtension"]>) => p.acceptExtension(...a),
  rejectExtension: (...a: Parameters<EscrowProvider["rejectExtension"]>) => p.rejectExtension(...a),
  setRegistry: (...a: Parameters<EscrowProvider["setRegistry"]>) => p.setRegistry(...a),
};
export type { EscrowProvider, TxResult, CreateParams } from "./provider";
export { EscrowError } from "./errors";
