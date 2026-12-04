# FleetLock App

[![CI](https://github.com/Tekno-kraft/fleetlock-app/actions/workflows/ci.yml/badge.svg)](https://github.com/Tekno-kraft/fleetlock-app/actions/workflows/ci.yml)
[![Docs](https://img.shields.io/badge/Docs-GitHub%20Pages-0ea5e9.svg)](https://tekno-kraft.github.io/fleetlock-app/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Stellar Soroban](https://img.shields.io/badge/Stellar-Soroban%20Testnet-7c3aed.svg)](https://soroban-testnet.stellar.org)

**FleetLock** is a governance, timelock, and pre-upgrade simulation control plane for Stellar Soroban smart contract fleets. This repository contains the TypeScript SDK, operator CLI, PostgreSQL-backed Soroban event indexer, and Next.js 15 operator dashboard for managing multi-instance Soroban upgrades safely.

---

## Live Links

| Service | URL |
| :--- | :--- |
| **Documentation (GitHub Pages)** | https://tekno-kraft.github.io/fleetlock-app/ |
| **Operator Dashboard (Vercel)** | https://fleetlock-app-apps-omqxzzlgb-omareserome-3690.vercel.app |
| **Indexer REST API (Render)** | https://fleetlock-indexer.onrender.com/health |
| **Smart Contracts Repo** | https://github.com/Tekno-kraft/fleetlock-contract |

---

## Maintainer

| Role | GitHub | Telegram |
| :--- | :--- | :--- |
| **Lead Maintainer** | [@Cerome360](https://github.com/Cerome360) | `@cerom3` |

---

## Architecture & Service Topology

```text
  User Browser (Freighter)
     ├──► Vercel (apps/web, Next.js 15) ──► Render (indexer/, Fastify) ──► Render Postgres (fleetlock-db)
     │                                                                            ▲
     └──► Stellar Testnet Soroban RPC ◄─────── SorobanPoller (every 5s) ──────────┘
          (direct wallet-signed writes & live simulation)
```

| Package | Path | Responsibility |
| :--- | :--- | :--- |
| **TypeScript SDK** | `packages/sdk` (`@fleetlock/sdk`) | Typed `FleetRegistryClient`, `FleetGovernorClient`, `FleetSimulator`, and `SorobanRpcClient` wrappers using `@stellar/stellar-sdk@17.5.0`. |
| **Operator CLI** | `packages/cli` (`@fleetlock/cli`) | `fleetlock status` and `fleetlock simulate` commands for inspecting fleets and running pre-upgrade Soroban simulations. |
| **Event Indexer & API** | `indexer/` (`@fleetlock/indexer`) | Fastify 5 REST API + `SorobanPoller` syncing fleets, instances, proposals, and events into PostgreSQL. |
| **Web Dashboard** | `apps/web` (`@fleetlock/web`) | Next.js 15 + Tailwind CSS + Freighter wallet UI for fleet inspection, proposal voting, timelock countdowns, emergency pause, and live simulations. |

---

## Deployed Testnet Contracts

| Contract | Stellar Testnet Contract ID |
| :--- | :--- |
| **`fleet-registry`** | `CCWPVHN727J5HC4LHMMO4PZ64XXXNLSAJNXFKDWASP6YCUJ3UWKSXNPH` |
| **`fleet-governor`** | `CBDZAVNMJQR4I7BWZ42Y5XUY4PTKDYULU2ALN6UMBJSRJKCZR5XA75NW` |

---

## Quick Start

### 1. Install & Build

```bash
pnpm install
pnpm -r build
```

### 2. Configure Environment

```bash
cp .env.example .env
# Populate FLEET_REGISTRY_CONTRACT_ID, DEFAULT_GOVERNOR_CONTRACT_ID, and DATABASE_URL in .env
# Add NEXT_PUBLIC_* variables in apps/web/.env.local
```

### 3. Run the CLI against Stellar Testnet

```bash
pnpm --filter @fleetlock/cli exec node dist/index.js status \
  --registry CCWPVHN727J5HC4LHMMO4PZ64XXXNLSAJNXFKDWASP6YCUJ3UWKSXNPH \
  --governor CBDZAVNMJQR4I7BWZ42Y5XUY4PTKDYULU2ALN6UMBJSRJKCZR5XA75NW

pnpm --filter @fleetlock/cli exec node dist/index.js simulate \
  --registry CCWPVHN727J5HC4LHMMO4PZ64XXXNLSAJNXFKDWASP6YCUJ3UWKSXNPH \
  --governor CBDZAVNMJQR4I7BWZ42Y5XUY4PTKDYULU2ALN6UMBJSRJKCZR5XA75NW \
  --tag vault --method version
```

### 4. Start Indexer & Web Dashboard Locally

```bash
# Terminal 1: Start indexer (requires PostgreSQL)
cd indexer && node --env-file=../.env dist/index.js

# Terminal 2: Start Next.js dashboard
pnpm --filter @fleetlock/web dev
```

### 5. Run Checks

```bash
pnpm -r typecheck
pnpm -r test
pnpm --filter @fleetlock/web build
```

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) for the fork/PR workflow, coding standards, and commit conventions, and review [SECURITY.md](SECURITY.md) before reporting security issues.

## Contributors

<a href="https://github.com/Tekno-kraft/fleetlock-app/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Tekno-kraft/fleetlock-app" alt="Contributors" />
</a>
