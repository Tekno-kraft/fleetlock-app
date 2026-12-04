# Protocol Mechanics

## Proposal State Machine

```mermaid
stateDiagram-v2
    [*] --> Pending: "propose_upgrade (threshold > 1)"
    [*] --> Queued: "propose_upgrade (threshold == 1)"
    Pending --> Queued: "approve_upgrade (approvals >= threshold)"
    Queued --> Executed: "execute_upgrade (!paused && now >= eta)"
    Pending --> Vetoed: "veto_upgrade (guardian)"
    Queued --> Vetoed: "veto_upgrade (guardian)"
```

### Transition Rules

- **Pending → Queued:** Triggered when `approvals.len() >= threshold`. Sets `eta = ledger.timestamp() + timelock_secs`. When `threshold == 1`, `propose_upgrade` enters `Queued` immediately with `eta = now + timelock_secs`.
- **Queued → Executed:** Triggered by `execute_upgrade` when `!is_paused()` and `ledger.timestamp() >= eta`. Updates `env.executable_refs().set(&tag, &new_wasm_hash)` on `fleet-governor` and calls `sync_wasm_hash` on `fleet-registry`.
- **Pending or Queued → Vetoed:** Triggered when the `guardian` calls `veto_upgrade(guardian, proposal_id, reason)`. Terminal state.

---

## Upgrade Sequence

```mermaid
sequenceDiagram
    participant SignerA as Signer A
    participant SignerB as Signer B
    participant Gov as fleet-governor
    participant Guard as Guardian
    participant Reg as fleet-registry

    SignerA->>Gov: propose_upgrade(tag, v2_hash, 300, uri)
    Gov-->>SignerA: proposal_id = 1 (Pending, 1/2)
    SignerB->>Gov: approve_upgrade(1)
    Gov-->>SignerB: Queued (2/2, eta = now + 300s)
    Note over Guard,Gov: 300s review window (guardian may veto or pause)
    SignerA->>Gov: execute_upgrade(1)
    Gov->>Gov: executable_refs().set(tag, v2_hash)
    Gov->>Reg: sync_wasm_hash(governor, tag, v2_hash)
```

---

## Safety Guarantees & Failure Modes

| Scenario | Protocol Response |
| :--- | :--- |
| **1 of M signers compromised** | Cannot queue an upgrade alone when `threshold > 1`. |
| **Quorum compromised** | Must still wait `timelock_secs`; guardian can call `veto_upgrade` or `set_paused(true)`. |
| **Execution attempted before `eta`** | Reverts with `GovernorError::TimelockNotElapsed (10)`. |
| **Upgrade proposed while paused** | Reverts with `GovernorError::ContractPaused (11)`. |
| **Same WASM hash proposed** | Reverts with `GovernorError::SameWasmHash (6)`. |

---

## Storage & TTL Parameters

Soroban archives contract entries when their time-to-live (TTL) expires. `fleet-governor` and `fleet-registry` extend TTLs on every read/write using these exact constants (at ~5 seconds per ledger):

| Storage Tier | Keys | Lifetime Threshold | Bump Amount |
| :--- | :--- | :--- | :--- |
| **Instance** | `Config`, `Paused`, `NextProposalId`, `FleetCount` | `100_800` ledgers (~7 days) | `518_400` ledgers (~30 days) |
| **Persistent** | `Fleet`, `FleetKey`, `Instance`, `TagHash`, `Proposal` | `518_400` ledgers (~30 days) | `3_110_400` ledgers (~180 days) |

---

## Worked Example: 50-Instance `demo-vault` Fleet

Consider a 50-instance `demo-vault` fleet under tag `vault` with **2-of-3** signers (`SignerA`, `SignerB`, `SignerC`) and `min_timelock_secs = 300` (5 minutes):

1. **`t = 10,000` (Propose):** `SignerA` calls `propose_upgrade(SignerA, "vault", v2_hash, 300, "ipfs://QmV2")`.
   - Proposal `#1` is created with `status = Pending`, `approvals = [SignerA]` (`1/2`), and `eta = 0`.
2. **`t = 10,060` (Approve):** `SignerB` calls `approve_upgrade(SignerB, 1)`.
   - `approvals` reaches `[SignerA, SignerB]` (`2/2 == threshold`).
   - Proposal `#1` transitions to `status = Queued` and sets `eta = 10,060 + 300 = 10,360`.
3. **`t = 10,359` (Early Execution Attempt):** An executor calls `execute_upgrade(executor, 1)`.
   - Fails with `GovernorError::TimelockNotElapsed` (error code `10`) because `10,359 < 10,360`.
4. **`t = 10,360` (Execute):** An executor calls `execute_upgrade(executor, 1)`.
   - `fleet-governor` calls `env.executable_refs().set(&"vault", &v2_hash)` and syncs `fleet-registry`.
   - All **50 instances** switch from `version() = 1` to `version() = 2` in **1 transaction** instead of **50 separate contract upgrade transactions**.
   - Each instance keeps its own isolated `Counter` and `Owner` persistent storage intact.
