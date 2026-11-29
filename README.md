# Adentu

**Adentu** (mapudungun: *imagen, retrato, molde*) es el link de los artistas visuales: un perfil público con obras, reseñas y donaciones, y **encargos de obra que se pagan por etapas** y terminan con un **certificado de origen NFT en Hedera**.

- App: https://adentu.lulox.com.ar
- Perfil de ejemplo: https://adentu.lulox.com.ar/@malen
- Track: FLAT 2026 · Hedera · Arte e industrias creativas
- Red: **Hedera Testnet** únicamente. La plata es de prueba.

## Cómo funciona

1. El coleccionista elige un artista y le encarga una obra (título, idea, valor, plazo, regalías).
2. El valor queda guardado y se libera en **4 hitos de 25 %**: presupuesto aceptado, bocetos, JPG y finales.
3. Lo que todavía no se liberó es reembolsable; el plazo se puede extender de común acuerdo.
4. Cuando el coleccionista aprueba los finales, se **mintea el certificado de origen** como NFT (HTS) con metadata HIP-412, a nombre de la obra, el artista, el coleccionista, la huella SHA-256 del archivo final y las regalías.
5. Cada paso queda registrado como mensaje en un **topic HCS**, con su link a HashScan.

## Integración con Hedera

Todo usa [`@hiero-ledger/sdk`](https://www.npmjs.com/package/@hiero-ledger/sdk) desde un Cloudflare Worker. Una cuenta operadora del servidor firma todo, así que no hay wallets de usuario ni contratos EVM.

| Recurso | ID | HashScan |
|---|---|---|
| Cuenta operadora | `0.0.11655224` | https://hashscan.io/testnet/account/0.0.11655224 |
| Colección HTS (NON_FUNGIBLE_UNIQUE, regalía 10 %) | `0.0.11655271` | https://hashscan.io/testnet/token/0.0.11655271 |
| Topic HCS (bitácora de hitos) | `0.0.11655256` | https://hashscan.io/testnet/topic/0.0.11655256 |

- **HTS:** `TokenCreateTransaction` con `CustomRoyaltyFee` del 10 %; la cuenta operadora tiene las claves admin, supply, pause, metadata y fee schedule. `TokenMintTransaction` crea un NFT por cada obra aprobada; `TokenPause` y `TokenUpdateNfts` están disponibles para administrarla (`worker/hts.ts`).
- **HCS:** `TopicMessageSubmitTransaction` por cada acción del encargo (create, accept, sketches, jpg, finals, approve, refund, extensión) y por cada donación (`worker/escrow.ts`).
- **Metadata:** `https://adentu.lulox.com.ar/api/certificate/<id>.json` (HIP-412).
- La colección se llama `ORIGEN` on-chain porque se creó con el primer nombre del proyecto. No se creó otra para ahorrar HBAR.

Para que el SDK funcione en Workers se usa su build web (gRPC-web sobre `fetch`) con `nodejs_compat`. Además se definen `globalThis.window.crypto`, los memos se mantienen cortos y cada transacción se fija a los nodos 0.0.3–0.0.5.

### Modelo de cuentas

- **Invitado:** el navegador genera un secreto local y su dirección de app (`0x` + 40 hex = `sha256("adentu-account:" + secreto)`). El Worker la verifica en cada acción.
- **Cuenta con contraseña:** el servidor le asigna una dirección de app y la autentica con la cookie de sesión.
- Los saldos son **USD de prueba** que guarda el Worker en KV; el botón de carga da US$ 200. El estado del encargo (estados 0–7) también va en KV, y la fuente auditable es el topic HCS.

## Stack

- Frontend: Vite + React + TypeScript (`src/`), PWA, tema claro/oscuro, español e inglés.
- Backend: Cloudflare Worker (`worker/index.ts`) con KV (estado) y R2 (imágenes); sirve `dist/` como SPA.
- `worker/escrow.ts`: escrow por hitos, saldos, donaciones y metadata del certificado.
- `worker/hts.ts`: cliente Hedera (HTS + HCS).
- `worker/legacy.ts`: rutas de la primera versión (`/c/<id>`, `/api/cert/<id>.json`). Ahí está el NFT #1, cuya metadata on-chain apunta a esas URLs.
- `origen.lulox.com.ar` redirige con 301 a la misma ruta en `adentu.lulox.com.ar`.

## Instalar y correr

```bash
npm install
cp .dev.vars.example .dev.vars   # completar con una cuenta de testnet
npm run build && npx wrangler dev # http://localhost:8787
npm run typecheck
```

Variables (`.dev.vars` en local, `wrangler secret put` en producción, **nunca en el repo**):

| Variable | Qué es |
|---|---|
| `HEDERA_ACCOUNT_ID` | cuenta operadora de testnet (`0.0.x`) |
| `HEDERA_PRIVATE_KEY` | su clave privada (ECDSA o ED25519) |
| `ADMIN_TOKEN` | token para las rutas de administración |

`HEDERA_NETWORK=testnet` y `PUBLIC_URL` van en `wrangler.jsonc`.

## Deploy en Cloudflare

```bash
npx wrangler kv namespace create KV     # poner el id en wrangler.jsonc
npx wrangler r2 bucket create adentu-media
npx wrangler secret put HEDERA_ACCOUNT_ID
npx wrangler secret put HEDERA_PRIVATE_KEY
npx wrangler secret put ADMIN_TOKEN
npm run deploy                          # vite build && wrangler deploy
```

Las rutas `adentu.lulox.com.ar` y `origen.lulox.com.ar` están declaradas como custom domains en `wrangler.jsonc`. Los IDs de la colección y del topic están en `worker/escrow.ts` y `src/config.ts`. Para usar otra cuenta, creá los tuyos con `createCollection` / `createTopic` (`worker/hts.ts`) y reemplazá esos IDs.

## Testing

```bash
BASE_URL=https://adentu.lulox.com.ar node scripts/e2e.mjs
```

La prueba crea dos invitados, carga saldo, encarga una obra y recorre los 6 pasos hasta la aprobación. Después verifica el certificado, el NFT en el Mirror Node y la metadata HIP-412. Gasta un poco de HBAR de testnet (~0.4 por mint).

## Transacciones de ejemplo

- NFT #1 (primera versión): https://hashscan.io/testnet/token/0.0.11655271/1, certificado en https://adentu.lulox.com.ar/c/be14ff83
- NFT #3 (encargo #1, flujo actual): https://hashscan.io/testnet/token/0.0.11655271/3, mint https://hashscan.io/testnet/transaction/0.0.11655224-1795914064-744082531

## Licencia

MIT
