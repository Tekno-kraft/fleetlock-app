import {
  FleetGovernorClient,
  FleetRegistryClient,
  SorobanRpcClient,
  type FleetRecord,
  type GovernorConfig,
} from "@fleetlock/sdk";
import chalk from "chalk";
import { z } from "zod";

export const StatusOptionsSchema = z.object({
  rpcUrl: z.string().url(),
  networkPassphrase: z.string().min(1),
  registry: z.string().min(1, "Registry contract ID is required"),
  governor: z.string().optional(),
  tag: z.string().optional(),
  json: z.boolean().default(false),
});

export type StatusOptions = z.infer<typeof StatusOptionsSchema>;

export interface FleetStatusEntry {
  fleet: FleetRecord;
  instances: string[];
  governorConfig?: GovernorConfig;
  paused?: boolean;
}

export async function fetchFleetStatus(
  rawOptions: StatusOptions,
  clients?: {
    rpc: SorobanRpcClient;
    registry: FleetRegistryClient;
    createGovernor: (governorId: string) => FleetGovernorClient;
  }
): Promise<FleetStatusEntry[]> {
  const opts = StatusOptionsSchema.parse(rawOptions);
  const rpc =
    clients?.rpc ??
    new SorobanRpcClient({
      rpcUrl: opts.rpcUrl,
      networkPassphrase: opts.networkPassphrase,
    });
  const registry =
    clients?.registry ?? new FleetRegistryClient(rpc, opts.registry);
  const createGovernor =
    clients?.createGovernor ??
    ((govId: string) => new FleetGovernorClient(rpc, govId));

  let fleets: FleetRecord[];
  if (opts.governor && opts.tag) {
    const single = await registry.getFleet(opts.governor, opts.tag);
    fleets = single ? [single] : [];
  } else {
    const all = await registry.listFleets();
    fleets = opts.governor
      ? all.filter((f) => f.governor === opts.governor)
      : all;
  }

  const governorCache = new Map<
    string,
    { config: GovernorConfig; paused: boolean }
  >();

  const entries: FleetStatusEntry[] = [];
  for (const fleet of fleets) {
    const instances = await registry.listInstances(fleet.governor, fleet.tag);
    let govInfo = governorCache.get(fleet.governor);
    if (!govInfo) {
      const govClient = createGovernor(fleet.governor);
      const [config, paused] = await Promise.all([
        govClient.getConfig(),
        govClient.isPaused(),
      ]);
      govInfo = { config, paused };
      governorCache.set(fleet.governor, govInfo);
    }
    entries.push({
      fleet,
      instances,
      governorConfig: govInfo.config,
      paused: govInfo.paused,
    });
  }

  return entries;
}

export function formatStatusOutput(
  entries: FleetStatusEntry[],
  asJson: boolean
): string {
  if (asJson) {
    return JSON.stringify(
      entries,
      (_key, value: unknown) =>
        typeof value === "bigint" ? value.toString() : value,
      2
    );
  }

  if (entries.length === 0) {
    return chalk.yellow("No fleets found.");
  }

  const lines: string[] = [];
  for (const entry of entries) {
    const statusBadge = entry.paused
      ? chalk.red("[PAUSED]")
      : chalk.green("[ACTIVE]");
    lines.push(
      `${chalk.bold.cyan(entry.fleet.tag)} ${statusBadge} — ${entry.fleet.label}`
    );
    lines.push(`  Governor:   ${entry.fleet.governor}`);
    lines.push(`  WASM Hash:  ${entry.fleet.currentWasmHash}`);
    lines.push(`  Factory:    ${entry.fleet.factory ?? "none"}`);
    lines.push(`  Instances:  ${entry.instances.length}`);
    if (entry.governorConfig) {
      lines.push(
        `  Threshold:  ${entry.governorConfig.threshold}/${entry.governorConfig.signers.length} (min timelock ${entry.governorConfig.minTimelockSecs}s)`
      );
    }
    lines.push("");
  }
  return lines.join("\n");
}
