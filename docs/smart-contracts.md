# Smart Contract Reference

All four Soroban contracts live in [`Tekno-kraft/fleetlock-contract`](https://github.com/Tekno-kraft/fleetlock-contract).

---

## 1. `fleet-registry`

Stores fleet metadata, WASM hashes, optional factory addresses, and deployed instance lists keyed by `(governor, tag)`.

### Functions

| Signature | Auth (`require_auth`) | Who Can Call | Trigger & Behavior | Emitted Events |
| :--- | :--- | :--- | :--- | :--- |
| `register_fleet(governor: Address, tag: String, current_wasm_hash: BytesN<32>, factory: Option<Address>, label: String) -> ()` | `governor` | Governor contract (`register_tag`) | Creates a new `FleetRecord` and increments `FleetCount`. Fails with `AlreadyRegistered (1)` if `(governor, tag)` exists. | `("fleet_reg", governor, tag)` |
| `sync_wasm_hash(governor: Address, tag: String, new_wasm_hash: BytesN<32>) -> ()` | `governor` | Governor contract (`execute_upgrade`) | Updates `current_wasm_hash` on `(governor, tag)`. Fails with `FleetNotFound (2)` if missing. | `("fleet_sync", governor, tag)` |
| `update_factory(governor: Address, tag: String, factory: Option<Address>) -> ()` | `governor` | Governor contract (`update_fleet_factory`) | Updates the authorized factory address for `(governor, tag)`. | `("fleet_fac", governor, tag)` |
| `register_instance(caller: Address, governor: Address, tag: String, instance: Address) -> ()` | `caller` | Authorized `factory` or `governor` | Appends `instance` to the fleet list. Fails with `Unauthorized (3)` or `InstanceAlreadyRegistered (4)`. | `("inst_reg", governor, tag)` |
| `get_fleet(governor: Address, tag: String) -> Option<FleetRecord>` | None | Anyone (read-only) | Returns the `FleetRecord` for `(governor, tag)`. | — |
| `get_fleet_count() -> u32` | None | Anyone (read-only) | Returns total number of registered fleets. | — |
| `get_fleet_at(index: u32) -> Option<FleetId>` | None | Anyone (read-only) | Returns `{ governor, tag }` at `index`. | — |
| `get_instance(governor: Address, tag: String, index: u32) -> Option<Address>` | None | Anyone (read-only) | Returns the instance `Address` at `index`. | — |

### `RegistryError` Codes

| Code | Variant | Meaning |
| :--- | :--- | :--- |
| `1` | `AlreadyRegistered` | Fleet `(governor, tag)` is already registered. |
| `2` | `FleetNotFound` | Fleet `(governor, tag)` does not exist. |
| `3` | `Unauthorized` | Caller is neither the fleet's `factory` nor `governor`. |
| `4` | `InstanceAlreadyRegistered` | Instance address is already recorded under `(governor, tag)`. |

---

## 2. `fleet-governor`

Manages multisig signers, upgrade proposals, timelocks, guardian veto/pause, and CAP-85 `executable_refs()` updates.

### Functions

| Signature | Auth (`require_auth`) | Who Can Call | Trigger & Behavior | Emitted Events |
| :--- | :--- | :--- | :--- | :--- |
| `register_tag(signer: Address, tag: String, initial_wasm_hash: BytesN<32>, factory: Option<Address>, label: String) -> ()` | `signer` | Any configured signer | Sets `env.executable_refs().set(&tag, &initial_wasm_hash)` and calls `fleet-registry.register_fleet`. | `("tag_reg", tag)` |
| `update_fleet_factory(signer: Address, tag: String, factory: Option<Address>) -> ()` | `signer` | Any configured signer | Calls `fleet-registry.update_factory` for `(this, tag)`. | `("tag_fac", tag)` |
| `propose_upgrade(proposer: Address, tag: String, new_wasm_hash: BytesN<32>, timelock_secs: u64, metadata_uri: String) -> u64` | `proposer` | Any configured signer | Creates proposal (`Pending`, or `Queued` if `threshold == 1`). Fails if paused (`11`), timelock `< min_timelock_secs` (`5`), or hash unchanged (`6`). | `("prop_new", proposal_id, tag)` |
| `approve_upgrade(signer: Address, proposal_id: u64) -> ()` | `signer` | Any configured signer | Adds approval to `Pending` proposal; moves to `Queued` when `approvals >= threshold`. | `("prop_app", proposal_id, signer)` |
| `veto_upgrade(guardian: Address, proposal_id: u64, reason: String) -> ()` | `guardian` | Configured `guardian` | Moves `Pending` or `Queued` proposal to `Vetoed` with `reason`. | `("prop_veto", proposal_id, guardian)` |
| `set_paused(guardian: Address, paused: bool) -> ()` | `guardian` | Configured `guardian` | Blocks or unblocks `propose_upgrade` and `execute_upgrade`. | `("paused", guardian)` |
| `execute_upgrade(executor: Address, proposal_id: u64) -> ()` | `executor` | Anyone | When `!paused` and `now >= eta`, updates `executable_refs()` and `fleet-registry.sync_wasm_hash`. | `("prop_exec", proposal_id, tag)` |
| `get_config() -> GovernorConfig` | None | Anyone (read-only) | Returns `{ registry, signers, threshold, min_timelock_secs, guardian }`. | — |
| `is_paused() -> bool` | None | Anyone (read-only) | Returns current pause state. | — |
| `get_tag_hash(tag: String) -> Option<BytesN<32>>` | None | Anyone (read-only) | Returns current WASM hash for `tag`. | — |
| `get_proposal(proposal_id: u64) -> Option<UpgradeProposal>` | None | Anyone (read-only) | Returns `UpgradeProposal` by ID. | — |

### `GovernorError` Codes

| Code | Variant | Meaning |
| :--- | :--- | :--- |
| `1` | `InvalidConfig` | Empty signers, `threshold == 0`, or `threshold > signers.len()`. |
| `2` | `NotSigner` | Caller is not in `config.signers`. |
| `3` | `UnknownTag` | `tag` has not been registered via `register_tag`. |
| `4` | `TagAlreadyExists` | `tag` is already registered on this governor. |
| `5` | `TimelockTooShort` | `timelock_secs < config.min_timelock_secs`. |
| `6` | `SameWasmHash` | `new_wasm_hash` matches the current hash for `tag`. |
| `7` | `ProposalNotFound` | No proposal exists for `proposal_id`. |
| `8` | `InvalidStatus` | Proposal is not in the required status for this transition. |
| `9` | `AlreadyApproved` | Signer already approved this proposal. |
| `10` | `TimelockNotElapsed` | Current ledger timestamp is earlier than `proposal.eta`. |
| `11` | `ContractPaused` | Governor is paused by the guardian. |
| `12` | `NotGuardian` | Caller is not `config.guardian`. |

---

## 3. `demo-fleet-factory`

Deploys `demo-vault` instances using `ContractExecutable::ExternalRef` bound to `(governor, tag)` and registers them in `fleet-registry`.

| Signature | Auth (`require_auth`) | Who Can Call | Behavior |
| :--- | :--- | :--- | :--- |
| `__constructor(governor: Address, registry: Address, tag: String)` | None (deploy-time) | Deployer | Stores `governor`, `registry`, and `tag` in instance storage. |
| `deploy_instance(caller: Address, salt: BytesN<32>, instance_owner: Address) -> Address` | `caller` | Anyone | Deploys a `demo-vault` instance pointing at `(governor, tag)` and calls `fleet-registry.register_instance`. |

---

## 4. `demo-vault`

Minimal stateful contract used to verify CAP-85 upgrades across a fleet while preserving per-instance state.

| Signature | Auth (`require_auth`) | Who Can Call | Behavior |
| :--- | :--- | :--- | :--- |
| `__constructor(owner: Address)` | None (deploy-time) | Factory | Initializes `Owner` and sets `Counter = 0`. |
| `version() -> u32` | None | Anyone (read-only) | Returns `1` in v1 WASM, `2` in v2 WASM. |
| `ping(caller: Address) -> u64` | `caller` | Anyone | Increments and returns `Counter`. |
| `get_state() -> (Address, u64, u32)` | None | Anyone (read-only) | Returns `(owner, counter, version)`. |
