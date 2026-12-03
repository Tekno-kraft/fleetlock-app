#!/usr/bin/env node
import { Command } from "commander";
import chalk from "chalk";
import { fetchFleetStatus, formatStatusOutput } from "./commands/status.js";
import { formatSimulationReport, runSimulation } from "./commands/simulate.js";

const DEFAULT_RPC_URL = "https://soroban-testnet.stellar.org";
const DEFAULT_PASSPHRASE = "Test SDF Network ; September 2015";

const program = new Command();

program
  .name("fleetlock")
  .description("CLI for inspecting and simulating FleetLock Soroban fleets")
  .version("0.1.0");

program
  .command("status")
  .description("Inspect registered fleets and governor status")
  .option(
    "--rpc-url <url>",
    "Soroban RPC URL",
    process.env.STELLAR_RPC_URL ?? DEFAULT_RPC_URL
  )
  .option(
    "--network-passphrase <passphrase>",
    "Stellar network passphrase",
    process.env.STELLAR_NETWORK_PASSPHRASE ?? DEFAULT_PASSPHRASE
  )
  .option(
    "--registry <contractId>",
    "FleetRegistry contract ID",
    process.env.FLEET_REGISTRY_CONTRACT_ID ?? ""
  )
  .option(
    "--governor <contractId>",
    "Filter by FleetGovernor contract ID",
    process.env.DEFAULT_GOVERNOR_CONTRACT_ID
  )
  .option("--tag <tag>", "Filter by fleet tag")
  .option("--json", "Output JSON", false)
  .action(async (options: Record<string, unknown>) => {
    try {
      const entries = await fetchFleetStatus({
        rpcUrl: String(options.rpcUrl ?? DEFAULT_RPC_URL),
        networkPassphrase: String(
          options.networkPassphrase ?? DEFAULT_PASSPHRASE
        ),
        registry: String(options.registry ?? ""),
        governor:
          typeof options.governor === "string" && options.governor.length > 0
            ? options.governor
            : undefined,
        tag:
          typeof options.tag === "string" && options.tag.length > 0
            ? options.tag
            : undefined,
        json: Boolean(options.json),
      });
      console.log(formatStatusOutput(entries, Boolean(options.json)));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(chalk.red(`Error: ${msg}`));
      process.exitCode = 1;
    }
  });

program
  .command("simulate")
  .description("Simulate a read-only call across all instances of a fleet")
  .requiredOption("--tag <tag>", "Fleet tag to simulate")
  .option(
    "--rpc-url <url>",
    "Soroban RPC URL",
    process.env.STELLAR_RPC_URL ?? DEFAULT_RPC_URL
  )
  .option(
    "--network-passphrase <passphrase>",
    "Stellar network passphrase",
    process.env.STELLAR_NETWORK_PASSPHRASE ?? DEFAULT_PASSPHRASE
  )
  .option(
    "--registry <contractId>",
    "FleetRegistry contract ID",
    process.env.FLEET_REGISTRY_CONTRACT_ID ?? ""
  )
  .option(
    "--governor <contractId>",
    "FleetGovernor contract ID",
    process.env.DEFAULT_GOVERNOR_CONTRACT_ID ?? ""
  )
  .option("--method <method>", "Contract method to simulate", "version")
  .option("--json", "Output JSON", false)
  .action(async (options: Record<string, unknown>) => {
    try {
      const report = await runSimulation({
        rpcUrl: String(options.rpcUrl ?? DEFAULT_RPC_URL),
        networkPassphrase: String(
          options.networkPassphrase ?? DEFAULT_PASSPHRASE
        ),
        registry: String(options.registry ?? ""),
        governor: String(options.governor ?? ""),
        tag: String(options.tag ?? ""),
        method: String(options.method ?? "version"),
        json: Boolean(options.json),
      });
      console.log(formatSimulationReport(report, Boolean(options.json)));
      if (report.failedCount > 0) {
        process.exitCode = 1;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(chalk.red(`Error: ${msg}`));
      process.exitCode = 1;
    }
  });

program.parseAsync(process.argv).catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(chalk.red(`Fatal: ${msg}`));
  process.exit(1);
});
