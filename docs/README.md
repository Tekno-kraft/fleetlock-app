# FleetLock Documentation

**FleetLock** is an on-chain multisig timelock, emergency veto, fleet indexer, and pre-upgrade simulation suite for Stellar `CAP-85` smart contract fleets.

---

## Why FleetLock Exists

Stellar Protocol 28 (activated September 16, 2026) introduced `CAP-85` externally managed contract executables (`ContractExecutable::ExternalRef`). Instead of upgrading 50 contract instances one by one in 50 separate transactions, a single `env.executable_refs().set(&tag, &wasm_hash)` call updates every linked instance at once.

That single-transaction speed also increases blast radius: one compromised key or one broken WASM build breaks every contract in the fleet simultaneously.

| Approach | Upgrade Transactions for 50 Instances | Compromise Blast Radius | Pre-Upgrade Check |
| :--- | :--- | :--- | :--- |
| **Traditional (No CAP-85)** | 50 transactions | 1 instance per tx | Manual |
| **Raw CAP-85 (Single Key)** | 1 transaction | All 50 instances at once | None |
| **CAP-85 + FleetLock** | **1 transaction** | Gated by M-of-N multisig, timelock, and guardian veto | **Automated Soroban RPC simulation across all 50 instances** |

---

## System Architecture

```mermaid
flowchart LR
  Browser["Operator Browser (Freighter)"] -->|"Reads & Simulations"| Web["Vercel Dashboard (Next.js 15)"]
  Web -->|"REST API"| Indexer["Render Indexer (Fastify + PostgreSQL)"]
  Browser -->|"Direct Signed Writes"| RPC["Stellar Testnet Soroban RPC"]
  Indexer -->|"Event Poller (5s)"| RPC
  RPC -->|"Invoke"| Governor["fleet-governor"]
  Governor -->|"Update ExternalRef"| Fleet["N Fleet Instances (CAP-85)"]
  Governor -->|"Sync Hash"| Registry["fleet-registry"]
```

---

## End-to-End Flow

1. **Initialize Governance:** Deploy `fleet-governor` with M-of-N signers, `min_timelock_secs`, and a `guardian` address.
2. **Register Fleet Tag:** A signer calls `register_tag`, linking `(governor, tag)` to an initial 32-byte WASM hash and recording the fleet in `fleet-registry`.
3. **Deploy Instances:** A factory deploys contract instances with `ContractExecutable::ExternalRef` and records each instance address in `fleet-registry`.
4. **Pre-Upgrade Simulation:** Before proposing an upgrade, run `fleetlock simulate` (or click **Run Simulation** in the dashboard) to dry-run contract calls against every live instance via Soroban RPC.
5. **Propose & Co-Sign:** A signer calls `propose_upgrade`; co-signers call `approve_upgrade` until `approvals >= threshold`, moving the proposal from `Pending` to `Queued` with `eta = now + timelock_secs`.
6. **Timelock & Guardian Review:** During `[now, eta]`, the guardian can call `veto_upgrade` to cancel the proposal permanently or `set_paused(true)` to halt upgrades.
7. **Atomic Execution:** Once `ledger.timestamp() >= eta`, any address calls `execute_upgrade`, updating every instance in the fleet in one transaction.

---

## Roles at a Glance

| Role | Can Propose / Approve? | Can Veto / Pause? | Can Execute After Timelock? |
| :--- | :--- | :--- | :--- |
| **Multisig Signer** | Yes | No | Yes |
| **Emergency Guardian** | No | Yes | Yes |
| **Any Public Executor** | No | No | Yes |

---

## Live Testnet Deployment

| Contract | Network | Contract ID |
| :--- | :--- | :--- |
| `fleet-registry` | Stellar Testnet | `CCWPVHN727J5HC4LHMMO4PZ64XXXNLSAJNXFKDWASP6YCUJ3UWKSXNPH` |
| `fleet-governor` | Stellar Testnet | `CBDZAVNMJQR4I7BWZ42Y5XUY4PTKDYULU2ALN6UMBJSRJKCZR5XA75NW` |
| `demo-fleet-factory` | Stellar Testnet | `CD3ROKIDCZMP2QLWKTLGUKTTRF2OOVF75OJDDLEFFWMYSI5BW2AUWNEB` |

## Live Services

| Component | URL |
| :--- | :--- |
| **Operator Dashboard (Vercel)** | https://fleetlock-app-apps-omqxzzlgb-omareserome-3690.vercel.app |
| **Indexer REST API (Render)** | https://fleetlock-indexer.onrender.com/health |
| **Smart Contracts Repo** | https://github.com/Tekno-kraft/fleetlock-contract |

---

## Reading Path

- **Grant Reviewers & Operators:** Start with [Protocol Mechanics](protocol-mechanics.md) and [Operator & Guardian Guides](guides/operators-and-guardians.md).
- **Soroban Engineers & Integrators:** Read [Smart Contract Reference](smart-contracts.md) and [Developer & API Guide](developer-guide.md).
- **Contributors:** Follow [Contributing](contributing.md).
