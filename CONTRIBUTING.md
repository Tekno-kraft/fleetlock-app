# Contributing to FleetLock

Thank you for your interest in contributing to **FleetLock** (`Tekno-kraft/fleetlock-app`).

## Prerequisites

- **Node.js** `>= 20.18.0`
- **pnpm** `>= 9.15.0`
- A local or cloud PostgreSQL instance (for running `indexer/` locally)

## Local Setup

1. **Fork and clone** the repository:
   ```bash
   git clone https://github.com/<your-username>/fleetlock-app.git
   cd fleetlock-app
   ```
2. **Install dependencies:**
   ```bash
   pnpm install
   ```
3. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Fill in your contract IDs and `DATABASE_URL` in `.env` (and `NEXT_PUBLIC_*` variables in `apps/web/.env.local` for Next.js). Never commit `.env` or `.env.local`.

## Pull Request Workflow

1. Create a feature branch from `main`:
   ```bash
   git checkout -b feat/my-change
   ```
2. Make your changes following our TypeScript standards (`"strict": true`, `"noUncheckedIndexedAccess": true`, zero `any`, `zod` validation for env/HTTP inputs).
3. Run the full verification suite before opening a PR:
   ```bash
   pnpm -r typecheck
   pnpm -r test
   pnpm --filter @fleetlock/web build
   ```
4. Use **Conventional Commits** (`feat(web): ...`, `fix(indexer): ...`, `test(sdk): ...`, `docs: ...`).
5. Open a pull request against `main`. The `ci` GitHub Actions workflow must pass before merging.
