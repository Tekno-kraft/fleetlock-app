import { pino, type Logger } from "pino";
import { z } from "zod";

const EnvSchema = z.object({
  STELLAR_NETWORK: z
    .enum(["testnet", "mainnet", "futurenet", "standalone"])
    .default("testnet"),
  STELLAR_RPC_URL: z
    .string()
    .url()
    .default("https://soroban-testnet.stellar.org"),
  STELLAR_NETWORK_PASSPHRASE: z
    .string()
    .min(1)
    .default("Test SDF Network ; September 2015"),
  FLEET_REGISTRY_CONTRACT_ID: z.string().min(1),
  DEFAULT_GOVERNOR_CONTRACT_ID: z.string().optional(),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgres://postgres:postgres@localhost:5432/fleetlock"),
  INDEXER_PORT: z.coerce.number().int().positive().default(4000),
  POLL_INTERVAL_MS: z.coerce.number().int().positive().default(5000),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),
});

export type IndexerConfig = z.infer<typeof EnvSchema>;

export function loadConfig(
  env: Record<string, string | undefined> = process.env
): IndexerConfig {
  return EnvSchema.parse({
    ...env,
    INDEXER_PORT: env.INDEXER_PORT ?? env.PORT,
  });
}

export function createLogger(level: IndexerConfig["LOG_LEVEL"] = "info"): Logger {
  return pino({
    level,
    base: { service: "fleetlock-indexer" },
  });
}
