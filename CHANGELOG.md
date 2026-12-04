# Changelog

All notable changes to `Tekno-kraft/fleetlock-app` are documented in this file.

## [0.1.0] — 2026-12-04

### Added
- **`@fleetlock/sdk` (`packages/sdk`):** Implemented `SorobanRpcClient`, `FleetRegistryClient`, `FleetGovernorClient`, and `FleetSimulator` using `@stellar/stellar-sdk@17.5.0` (Protocol 23+ XDR support) with Vitest unit tests.
- **`@fleetlock/cli` (`packages/cli`):** Implemented `fleetlock status` and `fleetlock simulate` commands with `zod` validation and `--json` output.
- **`@fleetlock/indexer` (`indexer/`):** Added Fastify 5 REST API (`/health`, `/fleets`, `/fleets/:governor/:tag`, `/fleets/:governor/:tag/simulate`, `/proposals`, `/proposals/:governor/:id`), PostgreSQL schema & migrations, and `SorobanPoller` with initial proposal backfill.
- **`@fleetlock/web` (`apps/web`):** Built Next.js 15 (`15.5.29`) operator dashboard with Freighter wallet integration, `FleetTable`, fleet detail & instance list, `ProposalCard` with live timelock countdown, `SimulationPanel`, `ProposeUpgradeModal`, and guardian emergency pause/veto controls.
- **Deployments:** Wired Stellar Testnet contracts (`fleet-registry` and `fleet-governor`), deployed indexer on Render (`https://fleetlock-indexer.onrender.com`), and deployed web dashboard on Vercel (`https://fleetlock-app-apps-omqxzzlgb-omareserome-3690.vercel.app`).
- **Documentation (`docs/`):** Added GitBook documentation (`SUMMARY.md`, `gitbook-docs.yaml`, `README.md`, `protocol-mechanics.md`, `smart-contracts.md`, `guides/operators-and-guardians.md`, `developer-guide.md`, `contributing.md`).
