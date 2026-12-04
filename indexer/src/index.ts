import { pathToFileURL } from "node:url";
import cors from "@fastify/cors";
import {
  FleetRegistryClient,
  FleetSimulator,
  SorobanRpcClient,
} from "@fleetlock/sdk";
import Fastify, { type FastifyInstance } from "fastify";
import type { Logger } from "pino";
import { createLogger, loadConfig } from "./config.js";
import { DatabaseClient } from "./db/client.js";
import { registerFleetRoutes } from "./routes/fleets.js";
import { registerHealthRoutes } from "./routes/health.js";
import { registerProposalRoutes } from "./routes/proposals.js";
import { SorobanPoller } from "./sync/poller.js";

export interface AppDeps {
  db: DatabaseClient;
  simulator: FleetSimulator;
  logger?: Logger;
  pollIntervalMs?: number;
}

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const app = Fastify({
    logger: false,
  });

  await app.register(cors, {
    origin: true,
  });

  registerHealthRoutes(app, deps.db, deps.pollIntervalMs ?? 5000);
  registerFleetRoutes(app, deps.db, deps.simulator);
  registerProposalRoutes(app, deps.db);

  return app;
}

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config.LOG_LEVEL);

  const db = new DatabaseClient(config.DATABASE_URL);
  await db.migrate();

  const rpc = new SorobanRpcClient({
    rpcUrl: config.STELLAR_RPC_URL,
    networkPassphrase: config.STELLAR_NETWORK_PASSPHRASE,
  });
  const registry = new FleetRegistryClient(
    rpc,
    config.FLEET_REGISTRY_CONTRACT_ID
  );
  const simulator = new FleetSimulator(rpc, registry);

  const poller = new SorobanPoller({
    rpc,
    registry,
    db,
    logger,
    registryContractId: config.FLEET_REGISTRY_CONTRACT_ID,
    defaultGovernorId: config.DEFAULT_GOVERNOR_CONTRACT_ID,
    pollIntervalMs: config.POLL_INTERVAL_MS,
  });

  const app = await buildApp({
    db,
    simulator,
    logger,
    pollIntervalMs: config.POLL_INTERVAL_MS,
  });

  try {
    await poller.syncInitialState();
  } catch (err) {
    logger.warn({ err }, "Initial Soroban sync failed; poller will retry");
  }
  poller.start();

  const shutdown = async (): Promise<void> => {
    logger.info("Shutting down indexer");
    poller.stop();
    await app.close();
    await db.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());

  await app.listen({ port: config.INDEXER_PORT, host: "0.0.0.0" });
  logger.info({ port: config.INDEXER_PORT }, "FleetLock indexer listening");
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  main().catch((err: unknown) => {
    console.error("Fatal indexer startup error:", err);
    process.exit(1);
  });
}
