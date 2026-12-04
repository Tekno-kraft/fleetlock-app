# FleetLock Documentation

FleetLock is an on-chain multisig timelock, emergency veto, fleet indexer, and pre-upgrade simulation suite for Stellar CAP-85 contract fleets.

## The Problem

Stellar Protocol 28 (activated September 16, 2026) introduced CAP-85 externally managed contract executables (`ContractExecutable::ExternalRef`). A single `env.executable_refs().set(&tag, &wasm_hash)` call upgrades every contract instance linked to that tag in one transaction instead of N separate transactions.

Without governance controls, one compromised key or one untested WASM build breaks all N instances in the fleet at once. FleetLock gates that single upgrade call behind an M-of-N multisig, a mandatory timelock window, a guardian emergency veto/pause, and pre-upgrade Soroban RPC simulations across all live instances.

## How FleetLock Works

1. Deploy `fleet-governor` with M-of-N signers, `min_timelock_secs`, and a guardian address.
2. Call `register_tag` to bind `(governor, tag)` to an initial 32-byte WASM hash and register the fleet in `fleet-registry`.
3. Deploy fleet instances through a factory using `ContractExecutable::ExternalRef` and record each instance address in `fleet-registry`.
4. Before proposing an upgrade, run `fleetlock simulate` (or the dashboard Simulation Panel) against every live instance via Soroban RPC.
5. A signer calls `propose_upgrade`; co-signers call `approve_upgrade` until `threshold` is met (`Pending` → `Queued` with `eta = now + timelock_secs`).
6. During the timelock window, the guardian can call `veto_upgrade` or `set_paused(true)`.
7. Once `ledger.timestamp() >= eta`, any address calls `execute_upgrade`, updating every instance in the fleet atomically in one transaction.

## Live Testnet Deployment

| Contract | Network | Contract ID |
| :--- | :--- | :--- |
| `fleet-registry` | Stellar Testnet | `CCWPVHN727J5HC4LHMMO4PZ64XXXNLSAJNXFKDWASP6YCUJ3UWKSXNPH` |
| `fleet-governor` | Stellar Testnet | `CBDZAVNMJQR4I7BWZ42Y5XUY4PTKDYULU2ALN6UMBJSRJKCZR5XA75NW` |
| `demo-fleet-factory` | Stellar Testnet | `CD3ROKIDCZMP2QLWKTLGUKTTRF2OOVF75OJDDLEFFWMYSI5BW2AUWNEB` |

## Live Services

| Component | URL |
| :--- | :--- |
| Operator Dashboard (Vercel) | https://fleetlock-app-apps-omqxzzlgb-omareserome-3690.vercel.app |
| Indexer REST API (Render) | https://fleetlock-indexer.onrender.com/health |
| Smart Contracts Repo | https://github.com/Tekno-kraft/fleetlock-contract |
