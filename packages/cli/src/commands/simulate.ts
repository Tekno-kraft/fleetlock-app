import {
  FleetRegistryClient,
  FleetSimulator,
  SorobanRpcClient,
  type FleetSimulationReport,
} from "@fleetlock/sdk";
import chalk from "chalk";
import { z } from "zod";

export const SimulateOptionsSchema = z.object({
  rpcUrl: z.string().url(),
  networkPassphrase: z.string().min(1),
  registry: z.string().min(1, "Registry contract ID is required"),
  governor: z.string().min(1, "Governor contract ID is required"),
  tag: z.string().min(1, "Fleet tag is required"),
  method: z.string().default("version"),
  json: z.boolean().default(false),
});

export type SimulateOptions = z.infer<typeof SimulateOptionsSchema>;

export async function runSimulation(
  rawOptions: SimulateOptions,
  clients?: {
    simulator: FleetSimulator;
  }
): Promise<FleetSimulationReport> {
  const opts = SimulateOptionsSchema.parse(rawOptions);
  const simulator =
    clients?.simulator ??
    (() => {
      const rpc = new SorobanRpcClient({
        rpcUrl: opts.rpcUrl,
        networkPassphrase: opts.networkPassphrase,
      });
      const registry = new FleetRegistryClient(rpc, opts.registry);
      return new FleetSimulator(rpc, registry);
    })();

  return simulator.simulateFleet(opts.governor, opts.tag, opts.method);
}

export function formatSimulationReport(
  report: FleetSimulationReport,
  asJson: boolean
): string {
  if (asJson) {
    return JSON.stringify(
      report,
      (_key, value: unknown) =>
        typeof value === "bigint" ? value.toString() : value,
      2
    );
  }

  const lines: string[] = [
    chalk.bold(
      `Simulation Report for ${report.tag} (${report.governor})`
    ),
    `Total: ${report.totalInstances} | Passed: ${chalk.green(
      String(report.passedCount)
    )} | Failed: ${chalk.red(String(report.failedCount))}`,
    "",
  ];

  for (const res of report.results) {
    if (res.success) {
      lines.push(
        `  ${chalk.green("PASS")} ${res.instance} (${res.method}) fee=${
          res.minResourceFee ?? "n/a"
        } result=${String(res.returnValue ?? "void")}`
      );
    } else {
      lines.push(
        `  ${chalk.red("FAIL")} ${res.instance} (${res.method}) error=${
          res.error ?? "unknown"
        }`
      );
    }
  }

  return lines.join("\n");
}
