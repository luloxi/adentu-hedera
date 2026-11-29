# Adentu

**Encargos de obra con hitos y certificado de origen NFT en Hedera.**
*Adentu* es una palabra en mapudungun que significa imagen, retrato, molde.
Track Hedera · Arte e industrias creativas · FLAT 2026 (Sin Coordenadas).

App viva: **https://adentu.lulox.com.ar** (Hedera **testnet**)

El subdominio anterior, https://origen.lulox.com.ar, responde con un redirect 301 a la misma ruta en `adentu.lulox.com.ar`. Así siguen resolviendo las URLs de metadata de los NFT ya minteados (por ejemplo `/api/cert/be14ff83.json`).

## El problema

Cuando alguien encarga una obra (un mural, una ilustración, una escultura) el acuerdo vive en chats y transferencias sueltas. Al terminar, no queda una prueba verificable de **quién la hizo, qué se entregó, cuánto se pagó y qué royalties se pactaron**. Si la obra se revende, el artista no tiene cómo demostrar su autoría ni cobrar su parte.

## La solución

Adentu registra el encargo y cada hito en Hedera y, al completar el último hito, emite un **certificado de origen como NFT** en Hedera Token Service:

1. **Encargo**: obra, artista, monto, moneda, royalties % e hitos. Se calcula el **SHA-256** del archivo de la obra (en el navegador, el archivo nunca se sube) o, si no hay archivo, de la descripción.
2. **Hitos**: cada hito completado se publica como mensaje en un **topic de HCS** (bitácora pública e inmutable con timestamp de consenso).
3. **Certificado**: al completar el último hito, el server mintea un NFT por **HTS** en la colección existente. La metadata del NFT apunta a un JSON **HIP-412** con obra, artista, monto, royalties, hash y la lista de hitos con su número de secuencia en HCS. La vista muestra los links a **HashScan**.

La colección se creó con un **royalty fee schedule on-chain** (10 % al tesoro en cada reventa) y el server tiene las claves de administración: supply (mint), admin, pause, metadata y fee schedule. No hace falta wallet: la cuenta operadora la maneja el server.

La colección HTS en testnet sigue llamándose `ORIGEN` (token `0.0.11655271`). Renombrarla on-chain gasta HBAR y no cambia el id ni los NFT ya emitidos, así que se deja como está.

**Modelo de negocio:** una comisión por certificado emitido a talleres, galerías y plataformas de encargos, más un plan para coleccionistas que verifican la procedencia antes de comprar. Los royalties on-chain hacen que el artista y la plataforma cobren en cada reventa.

## Pruebas en testnet (HashScan)

| Qué | Link |
|---|---|
| Colección NFT (TokenCreate, NON_FUNGIBLE_UNIQUE + royalty fee) `0.0.11655271` | https://hashscan.io/testnet/token/0.0.11655271 |
| Tx TokenCreate | https://hashscan.io/testnet/transaction/1795911767.670525947 |
| Certificado NFT #1 («Mural Río abajo») | https://hashscan.io/testnet/token/0.0.11655271/1 |
| Tx TokenMint | https://hashscan.io/testnet/transaction/1795911793.891395895 |
| Topic HCS (bitácora de hitos) `0.0.11655256` | https://hashscan.io/testnet/topic/0.0.11655256 |
| Cuenta operadora `0.0.11655224` | https://hashscan.io/testnet/account/0.0.11655224 |
| Encargo de demo en la app | https://adentu.lulox.com.ar/c/be14ff83 |

## Stack

- **Hedera SDK `@hiero-ledger/sdk`** (Hiero JS SDK), red **testnet**.
- **HTS**: `TokenCreateTransaction` (NFT, `CustomRoyaltyFee`, claves admin/supply/pause/metadata/fee schedule), `TokenMintTransaction`; `TokenPause`/`TokenUnpause` y `TokenUpdateNfts` disponibles en el server para administración.
- **HCS**: `TopicCreateTransaction` + `TopicMessageSubmitTransaction` por encargo, hito y certificado.
- **Hedera Mirror Nodes** REST para los tests (verifica token, royalty y metadata del NFT).
- **Cloudflare Workers** (TypeScript) + **Workers KV** para el estado. UI en HTML y JS sin framework, servida por el mismo Worker.

### SDK en Cloudflare Workers

Workers no tiene gRPC nativo. Con `nodejs_compat`, wrangler resuelve el build web del SDK, que habla **gRPC-web sobre `fetch()`** con los proxies de los nodos de testnet. Hubo que resolver dos detalles, documentados en `src/hedera.ts`:
- El build web usa `window.crypto.subtle`; en workerd se define `window = { crypto }`.
- protobufjs con el `Buffer` de `nodejs_compat` falla con strings de 40 caracteres o más, así que el nombre y el memo del token se mantienen cortos. Los datos largos van en la metadata HIP-412.

Cada transacción se fija a pocos nodos (`0.0.3`–`0.0.5`) para firmar menos veces y bajar el CPU por request.

## Instalación y desarrollo local

Requisitos: Node 20 o superior y una cuenta de Cloudflare. Para la cuenta de testnet, usá el faucet de https://portal.hedera.com, que acepta una dirección EVM.

```bash
git clone https://github.com/luloxi/adentu-hedera && cd adentu-hedera
npm install
cp .dev.vars.example .dev.vars   # completar con tu cuenta de testnet (gitignored)
npm run dev                      # http://localhost:8787
```

### Variables de entorno

| Variable | Tipo | Descripción |
|---|---|---|
| `HEDERA_ACCOUNT_ID` | secret | Cuenta operadora de testnet (`0.0.x`) |
| `HEDERA_PRIVATE_KEY` | secret | Clave privada ECDSA (hex) de esa cuenta |
| `ADMIN_TOKEN` | secret (opcional) | Habilita `POST /api/commissions/:id/pause` y `/unpause` |
| `HEDERA_NETWORK` | var | `testnet` |
| `PUBLIC_URL` | var | URL pública, se usa en la metadata de los NFT nuevos (`https://adentu.lulox.com.ar`) |

Las claves **nunca** van al repo: en local se cargan en `.dev.vars` (en `.gitignore`) y en producción, como secrets de wrangler.

## Despliegue (Cloudflare)

```bash
npx wrangler kv namespace create adentu         # poner el id en wrangler.jsonc
npx wrangler secret put HEDERA_ACCOUNT_ID
npx wrangler secret put HEDERA_PRIVATE_KEY
npx wrangler secret put ADMIN_TOKEN             # opcional
npm run deploy                                  # custom domains en wrangler.jsonc (routes)
```

Custom domains: `adentu.lulox.com.ar` (app) y `origen.lulox.com.ar` (redirect 301 a la misma ruta en Adentu). No hay que registrar un dominio nuevo: ambos son subdominios de la zona `lulox.com.ar`.

La primera vez que hace falta, el server crea solo el topic HCS y la colección HTS y guarda sus ids en KV.

## Testing

Test end-to-end contra un deploy (local o prod). Crea un encargo, completa los hitos, espera el mint y verifica en el **Mirror Node**: token NFT, royalty fee schedule, metadata del NFT apuntando al JSON HIP-412, y hash y royalties en la metadata.

```bash
npm run dev & npm test           # contra localhost:8787
npm run test:prod                # contra https://adentu.lulox.com.ar (gasta HBAR de testnet)
```

Chequeo de build sin desplegar: `npm run build`.

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/config` | Red, cuenta operadora, ids de colección y topic |
| GET/POST | `/api/commissions` | Lista y crea encargos |
| GET | `/api/commissions/:id` | Detalle |
| POST | `/api/commissions/:id/milestones/:i/complete` | Completa un hito (HCS) y, si es el último, mintea el certificado (HTS) |
| POST | `/api/commissions/:id/mint` | Reintenta un mint fallido |
| GET | `/api/cert/:id.json` · `.svg` | Metadata HIP-412 e imagen del certificado |

## Licencia

MIT
