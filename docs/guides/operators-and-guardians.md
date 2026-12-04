# Operator & Guardian Guides

This guide walks through daily workflows in the [FleetLock Dashboard](https://fleetlock-app-apps-omqxzzlgb-omareserome-3690.vercel.app) without using the command line.

---

## 1. Protocol Operators & Multisig Signers

### Connect Your Wallet

1. Open the FleetLock Dashboard in Chrome or Firefox with the **Freighter** browser extension installed.
2. Switch Freighter to **Stellar Testnet**.
3. Click **Connect Freighter** in the top-right corner and approve access. Your truncated Stellar address (`G...`) appears with a green status dot.

### Inspect Fleet Instances & Run Pre-Upgrade Simulation

1. On the **Fleet Governance Overview** page, click **Details** on a fleet row (for example, `vault`).
2. Review the **Current WASM Hash**, **Factory Contract**, **Governor Threshold & Timelock**, and **Registered Instances** list.
3. In the **Pre-Upgrade Fleet Simulation** panel, keep the method as `version` (or enter another read-only contract method) and click **Run Simulation**.
4. Confirm that every instance shows a green check (`Passed: N`, `Failed: 0`) before proposing an upgrade.

### Submit an Upgrade Proposal

1. On the Fleet Detail page, click **Propose Upgrade**.
2. Enter:
   - **Target WASM Hash:** The 64-character hex hash of the uploaded Soroban WASM build.
   - **Timelock (seconds):** Must be at least the governor's minimum timelock (for example, `300` seconds).
   - **Metadata URI:** Link to release notes or an IPFS hash (for example, `ipfs://QmReleaseV2`).
3. Click **Submit Proposal** and sign the transaction in Freighter.

### Co-Sign (`Approve`) a Pending Proposal

1. Open the proposal from the **Recent Proposals** or **Upgrade Proposals** list (`/proposals/<governor>/<id>`).
2. If you are a configured signer and have not yet approved, click **Approve Upgrade** and sign in Freighter.
3. Once approvals reach the required threshold, the status changes from `Pending` to `Queued` and the timelock countdown starts.

### Execute After the Timelock Ends

1. Wait until the countdown badge reads **Timelock elapsed — ready to execute**.
2. Click **Execute Upgrade** and sign in Freighter.
3. After confirmation, every contract instance in the fleet runs the new WASM code.

---

## 2. Emergency Guardians

The guardian account cannot propose or approve upgrades. Its role is to stop unsafe upgrades before they execute.

### Veto a Suspicious Proposal

1. Open any `Pending` or `Queued` proposal (`/proposals/<governor>/<id>`).
2. If your connected Freighter address matches the governor's `guardian` address, the **Guardian Veto** controls appear at the bottom of the proposal card.
3. Enter a clear public reason (for example, `"Failed post-propose audit check"`) and click **Guardian Veto**.
4. Sign in Freighter. The proposal status becomes `Vetoed` permanently and can never be executed.

### Trigger Emergency Pause & Unpause

1. Open the affected fleet's detail page (`/fleets/<governor>/<tag>`).
2. Click **Emergency Pause** in the top action bar and sign in Freighter.
3. While paused (`[Paused]` badge), `propose_upgrade` and `execute_upgrade` fail on-chain for all signers and executors.
4. When the incident is resolved, click **Unpause Governor** and sign in Freighter to resume normal operations.
