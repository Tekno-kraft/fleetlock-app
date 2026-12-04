# Developer & API Guide

## Prerequisites

- **Rust:** `1.98.1` (`wasm32v1-none` target)
- **Stellar CLI:** `stellar-cli >= 28.0.0`
- **Node.js:** `>= 20.18.0`
- **pnpm:** `>= 9.15.0`
- **PostgreSQL:** Local or hosted PostgreSQL instance

---

## Local Setup

### 1. Contracts (`Tekno-kraft/fleetlock-contract`)

Build `demo_vault_v1.wasm` and `demo_vault_v2.wasm` before running the contract workspace tests:

```bash
git clone https://github.com/Tekno-kraft/fleetlock-contract.git
cd fleetlock-contract

stellar contract build --manifest-path contracts/demo-vault/Cargo.toml
cp target/wasm32v1-none/release/demo_vault.wasm target/wasm32v1-none/release/demo_vault_v1.wasm
stellar contract build --manifest-path contracts/demo-vault/Cargo.toml --features v2
cp target/wasm32v1-none/release/demo_vault.wasm target/wasm32v1-none/release/demo_vault_v2.wasm

cargo test --workspace
```

### 2. App Monorepo (`Tekno-kraft/fleetlock-app`)

```bash
git clone https://github.com/Tekno-kraft/fleetlock-app.git
cd fleetlock-app
pnpm install
pnpm -r build
```

Start the indexer and web dashboard in separate terminals:

```bash
# Terminal 1: Indexer
cd indexer && node --env-file=../.env dist/index.js

# Terminal 2: Next.js 15 Dashboard
pnpm --filter @fleetlock/web dev
```

---

## Environment Variables

| Variable | Default / Example | Used By |
| :--- | :--- | :--- |
| `STELLAR_NETWORK` | `testnet` | CLI, Indexer |
| `STELLAR_RPC_URL` | `https://soroban-testnet.stellar.org` | CLI, Indexer |
| `STELLAR_NETWORK_PASSPHRASE` | `Test SDF Network ; September 2015` | CLI, Indexer |
| `FLEET_REGISTRY_CONTRACT_ID` | `CCWPVHN727J5HC4LHMMO4PZ64XXXNLSAJNXFKDWASP6YCUJ3UWKSXNPH` | CLI, Indexer |
| `DEFAULT_GOVERNOR_CONTRACT_ID` | `CBDZAVNMJQR4I7BWZ42Y5XUY4PTKDYULU2ALN6UMBJSRJKCZR5XA75NW` | CLI, Indexer |
| `DATABASE_URL` | `postgres://postgres:postgres@localhost:5432/fleetlock` | Indexer |
| `INDEXER_PORT` | `4000` (falls back to `PORT`) | Indexer |
| `POLL_INTERVAL_MS` | `5000` | Indexer |
| `NEXT_PUBLIC_INDEXER_URL` | `http://localhost:4000` | Web (`apps/web`) |
| `NEXT_PUBLIC_STELLAR_RPC_URL` | `https://soroban-testnet.stellar.org` | Web (`apps/web`) |
| `NEXT_PUBLIC_NETWORK_PASSPHRASE` | `Test SDF Network ; September 2015` | Web (`apps/web`) |
| `NEXT_PUBLIC_REGISTRY_CONTRACT_ID` | `CCWPVHN727J5HC4LHMMO4PZ64XXXNLSAJNXFKDWASP6YCUJ3UWKSXNPH` | Web (`apps/web`) |

---

## SDK Reference (`@fleetlock/sdk`)

```ts
import {
  SorobanRpcClient,
  FleetRegistryClient,
  FleetGovernorClient,
  FleetSimulator,
} from "@fleetlock/sdk";

const rpc = new SorobanRpcClient({
  rpcUrl: "https://soroban-testnet.stellar.org",
  networkPassphrase: "Test SDF Network ; September 2015",
});

const registry = new FleetRegistryClient(
  rpc,
  "CCWPVHN727J5HC4LHMMO4PZ64XXXNLSAJNXFKDWASP6YCUJ3UWKSXNPH"
);

const governor = new FleetGovernorClient(
  rpc,
  "CBDZAVNMJQR4I7BWZ42Y5XUY4PTKDYULU2ALN6UMBJSRJKCZR5XA75NW"
);

const fleets = await registry.listFleets();
const config = await governor.getConfig();

const simulator = new FleetSimulator(rpc, registry);
const report = await simulator.simulateFleet(
  governor.getContractId(),
  "vault",
  "version"
);
console.log(report.passedCount, report.failedCount);
```

---

## CLI Reference (`@fleetlock/cli`)

### `fleetlock status`

```bash
pnpm --filter @fleetlock/cli exec node dist/index.js status \
  --registry CCWPVHN727J5HC4LHMMO4PZ64XXXNLSAJNXFKDWASP6YCUJ3UWKSXNPH \
  --governor CBDZAVNMJQR4I7BWZ42Y5XUY4PTKDYULU2ALN6UMBJSRJKCZR5XA75NW \
  --tag vault \
  --json
```

Flags: `--rpc-url <url>`, `--network-passphrase <passphrase>`, `--registry <contractId>`, `--governor <contractId>`, `--tag <tag>`, `--json`.

### `fleetlock simulate`

```bash
pnpm --filter @fleetlock/cli exec node dist/index.js simulate \
  --registry CCWPVHN727J5HC4LHMMO4PZ64XXXNLSAJNXFKDWASP6YCUJ3UWKSXNPH \
  --governor CBDZAVNMJQR4I7BWZ42Y5XUY4PTKDYULU2ALN6UMBJSRJKCZR5XA75NW \
  --tag vault \
  --method version
```

Flags: `--tag <tag>` (required), `--rpc-url <url>`, `--network-passphrase <passphrase>`, `--registry <contractId>`, `--governor <contractId>`, `--method <method>`, `--json`. Exits with code `1` if any instance simulation fails.

---

## Indexer REST API Reference

Base URL (production): `https://fleetlock-indexer.onrender.com`

### `GET /health`

```json
{ "status": "ok", "db": "connected" }
```

### `GET /fleets?governor=<contractId>`

```json
{
  "fleets": [
    {
      "governor": "CBDZAVNMJQR4I7BWZ42Y5XUY4PTKDYULU2ALN6UMBJSRJKCZR5XA75NW",
      "tag": "vault",
      "currentWasmHash": "81970cbcac2b16cb089d802839440b95d84b6b6216a4cd9f8fd65831d0e65f1d",
      "factory": "CD3ROKIDCZMP2QLWKTLGUKTTRF2OOVF75OJDDLEFFWMYSI5BW2AUWNEB",
      "label": "Demo Vault Fleet",
      "instanceCount": 2,
      "paused": false,
      "updatedAt": "2026-12-04T07:53:37.256Z"
    }
  ]
}
```

### `GET /fleets/:governor/:tag`

Returns `{ fleet, instances, governorConfig }` (`404` if not found).

### `POST /fleets/:governor/:tag/simulate`

Request body: `{ "method": "version" }`

```json
{
  "governor": "CBDZAVNMJQR4I7BWZ42Y5XUY4PTKDYULU2ALN6UMBJSRJKCZR5XA75NW",
  "tag": "vault",
  "totalInstances": 2,
  "passedCount": 2,
  "failedCount": 0,
  "results": [
    {
      "instance": "CC45M2FQHSDB4CFWGAP3ERTZ5XPZV7TZHRR6MXNQCGCHXAEW6XK3F4G7",
      "method": "version",
      "success": true,
      "minResourceFee": "6427",
      "returnValue": 1
    }
  ]
}
```

### `GET /proposals?governor=<id>&tag=<tag>&status=<Pending|Queued|Executed|Vetoed>`

```json
{
  "proposals": [
    {
      "governor": "CBDZAVNMJQR4I7BWZ42Y5XUY4PTKDYULU2ALN6UMBJSRJKCZR5XA75NW",
      "id": "1",
      "tag": "vault",
      "proposer": "G...",
      "newWasmHash": "...",
      "approvals": ["G..."],
      "timelockSecs": "300",
      "eta": "1796371100",
      "status": "Queued",
      "metadataUri": "ipfs://...",
      "createdAt": "1796370800",
      "vetoReason": null,
      "updatedAt": "2026-12-04T07:53:37.256Z"
    }
  ]
}
```

### `GET /proposals/:governor/:id`

Returns `{ proposal, governorConfig }` (`404` if not found).
