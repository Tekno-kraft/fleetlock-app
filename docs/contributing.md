# Contributing

## Open Issues

- **App & Indexer (`Tekno-kraft/fleetlock-app`):** [github.com/Tekno-kraft/fleetlock-app/issues](https://github.com/Tekno-kraft/fleetlock-app/issues)
- **Soroban Contracts (`Tekno-kraft/fleetlock-contract`):** [github.com/Tekno-kraft/fleetlock-contract/issues](https://github.com/Tekno-kraft/fleetlock-contract/issues)

## Branching & Commit Convention

1. Fork the target repository and create a branch from `main`:
   - `feat/<scope>-<short-description>` for new features
   - `fix/<scope>-<short-description>` for bug fixes
   - `docs/<short-description>` for documentation updates
2. Write commits in **Conventional Commits** format:
   - `feat(web): add search filter bar to FleetTable`
   - `fix(indexer): backfill existing proposals during initial state sync`
   - `test(sdk): add unit tests for submitSignedTransaction`
3. Keep pull requests focused on one issue.

## Required CI Checks

### `Tekno-kraft/fleetlock-app` (`ci` workflow)

Every pull request against `main` must pass the `ci` job:

```bash
pnpm -r typecheck
pnpm -r lint
pnpm -r test
pnpm --filter @fleetlock/sdk build
pnpm --filter @fleetlock/cli build
pnpm --filter @fleetlock/indexer build
pnpm --filter @fleetlock/web build
```

### `Tekno-kraft/fleetlock-contract` (`build-and-test` workflow)

Every pull request against `main` must pass the `build-and-test` job (build `demo_vault_v1.wasm` and `demo_vault_v2.wasm`, then `cargo test --workspace`).
