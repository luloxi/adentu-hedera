import {
  AccountId, Client, CustomRoyaltyFee, Hbar, PrivateKey, TokenCreateTransaction, TokenMintTransaction,
  TokenSupplyType, TokenType, TopicCreateTransaction, TopicMessageSubmitTransaction, TokenPauseTransaction,
  TokenUnpauseTransaction, TokenUpdateNftsTransaction, TokenId, Transaction,
} from "@hiero-ledger/sdk";

export interface HEnv { HEDERA_ACCOUNT_ID?: string; HEDERA_PRIVATE_KEY?: string; HEDERA_NETWORK?: string }

// Workers have no raw gRPC; inside workerd the SDK resolves its browser build, which talks gRPC-web over fetch().
// To keep CPU per request low we pin each transaction to a few nodes (fewer signatures).
const NODES = ["0.0.3", "0.0.4", "0.0.5"].map((n) => AccountId.fromString(n));

export function configured(env: HEnv) { return !!(env.HEDERA_ACCOUNT_ID && env.HEDERA_PRIVATE_KEY); }

export function client(env: HEnv) {
  // The SDK browser build calls window.crypto.subtle (SHA-384 of tx bytes); workerd has crypto but no window.
  (globalThis as any).window ??= { crypto: globalThis.crypto };
  if (!configured(env)) throw new Error("Cuenta operadora de Hedera no configurada");
  const key = PrivateKey.fromStringECDSA(env.HEDERA_PRIVATE_KEY!);
  const c = Client.forTestnet().setOperator(AccountId.fromString(env.HEDERA_ACCOUNT_ID!), key);
  c.setDefaultMaxTransactionFee(new Hbar(50));
  return { c, key, operator: AccountId.fromString(env.HEDERA_ACCOUNT_ID!) };
}

async function run<T extends Transaction>(tx: T, c: Client) {
  tx.setNodeAccountIds(NODES);
  const resp = await tx.execute(c);
  const receipt = await resp.getReceipt(c);
  return { txId: resp.transactionId.toString(), receipt };
}

export async function createTopic(env: HEnv) {
  const { c, key } = client(env);
  const { txId, receipt } = await run(new TopicCreateTransaction().setTopicMemo("Adentu · bitácora de hitos").setAdminKey(key.publicKey).setSubmitKey(key.publicKey), c);
  return { topicId: receipt.topicId!.toString(), txId };
}

export async function submitMessage(env: HEnv, topicId: string, msg: unknown) {
  const { c } = client(env);
  const { txId, receipt } = await run(new TopicMessageSubmitTransaction().setTopicId(topicId).setMessage(JSON.stringify(msg)), c);
  return { txId, seq: Number(receipt.topicSequenceNumber) };
}

export const COLLECTION_ROYALTY_PCT = 10;

/** One NFT collection for all certificates: royalty fee schedule (10 % to the treasury) + supply/admin/pause/metadata/fee-schedule keys held by the server. */
export async function createCollection(env: HEnv) {
  const { c, key, operator } = client(env);
  const tx = new TokenCreateTransaction()
    .setTokenName("Adentu · Certificados de obra")
    .setTokenSymbol("ORIGEN")
    .setTokenType(TokenType.NonFungibleUnique)
    .setSupplyType(TokenSupplyType.Infinite)
    .setDecimals(0)
    .setInitialSupply(0)
    .setTreasuryAccountId(operator)
    .setAdminKey(key.publicKey)
    .setSupplyKey(key.publicKey)
    .setPauseKey(key.publicKey)
    .setMetadataKey(key.publicKey)
    .setFeeScheduleKey(key.publicKey)
    // protobufjs + nodejs_compat Buffer.utf8Write breaks on strings >= 40 chars inside workerd: keep strings short.
    .setTokenMemo("Adentu: certificados de obra")
    .setCustomFees([new CustomRoyaltyFee().setNumerator(COLLECTION_ROYALTY_PCT).setDenominator(100).setFeeCollectorAccountId(operator)]);
  const { txId, receipt } = await run(tx, c);
  return { tokenId: receipt.tokenId!.toString(), txId };
}

export async function mintCertificate(env: HEnv, tokenId: string, metadataUri: string) {
  const { c } = client(env);
  const { txId, receipt } = await run(new TokenMintTransaction().setTokenId(TokenId.fromString(tokenId)).setMetadata([new TextEncoder().encode(metadataUri)]), c);
  return { serial: Number(receipt.serials[0]), txId };
}

export async function setPaused(env: HEnv, tokenId: string, paused: boolean) {
  const { c } = client(env);
  const tx = paused ? new TokenPauseTransaction().setTokenId(tokenId) : new TokenUnpauseTransaction().setTokenId(tokenId);
  return (await run(tx, c)).txId;
}

export async function updateNftMetadata(env: HEnv, tokenId: string, serial: number, metadataUri: string) {
  const { c } = client(env);
  return (await run(new TokenUpdateNftsTransaction().setTokenId(tokenId).setSerialNumbers([serial as any]).setMetadata(new TextEncoder().encode(metadataUri)), c)).txId;
}
