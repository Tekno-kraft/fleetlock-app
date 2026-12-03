import { describe, expect, it, vi } from "vitest";
import type {
  FleetGovernorClient,
  FleetRegistryClient,
  FleetSimulator,
  SorobanRpcClient,
} from "@fleetlock/sdk";
import { fetchFleetStatus, formatStatusOutput } from "../commands/status.js";
import { formatSimulationReport, runSimulation } from "../commands/simulate.js";

const SAMPLE_GOVERNOR =
  "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
const SAMPLE_REGISTRY =
  "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFCT4";
const SAMPLE_INSTANCE =
  "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHK3M";
const SAMPLE_HASH =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

describe("CLI status & simulate commands", () => {
  it("fetches and formats fleet status", async () => {
    const mockRegistry = {
      listFleets: vi.fn().mockResolvedValue([
        {
          governor: SAMPLE_GOVERNOR,
          tag: "vault-v1",
          currentWasmHash: SAMPLE_HASH,
          factory: null,
          label: "Vault Fleet",
        },
      ]),
      listInstances: vi.fn().mockResolvedValue([SAMPLE_INSTANCE]),
    } as unknown as FleetRegistryClient;

    const mockGovernor = {
      getConfig: vi.fn().mockResolvedValue({
        registry: SAMPLE_REGISTRY,
        signers: [SAMPLE_GOVERNOR],
        threshold: 1,
        minTimelockSecs: 3600n,
        guardian: SAMPLE_GOVERNOR,
      }),
      isPaused: vi.fn().mockResolvedValue(false),
    } as unknown as FleetGovernorClient;

    const entries = await fetchFleetStatus(
      {
        rpcUrl: "https://soroban-testnet.stellar.org",
        networkPassphrase: "Test SDF Network ; September 2015",
        registry: SAMPLE_REGISTRY,
        json: false,
      },
      {
        rpc: {} as SorobanRpcClient,
        registry: mockRegistry,
        createGovernor: () => mockGovernor,
      }
    );

    expect(entries).toHaveLength(1);
    expect(entries[0]?.instances).toEqual([SAMPLE_INSTANCE]);
    const formatted = formatStatusOutput(entries, false);
    expect(formatted).toContain("vault-v1");
    expect(formatted).toContain("Vault Fleet");
  });

  it("runs simulation and formats report", async () => {
    const mockSimulator = {
      simulateFleet: vi.fn().mockResolvedValue({
        governor: SAMPLE_GOVERNOR,
        tag: "vault-v1",
        totalInstances: 1,
        passedCount: 1,
        failedCount: 0,
        results: [
          {
            instance: SAMPLE_INSTANCE,
            method: "version",
            success: true,
            minResourceFee: "500",
            returnValue: 1,
          },
        ],
      }),
    } as unknown as FleetSimulator;

    const report = await runSimulation(
      {
        rpcUrl: "https://soroban-testnet.stellar.org",
        networkPassphrase: "Test SDF Network ; September 2015",
        registry: SAMPLE_REGISTRY,
        governor: SAMPLE_GOVERNOR,
        tag: "vault-v1",
        method: "version",
        json: false,
      },
      { simulator: mockSimulator }
    );

    expect(report.passedCount).toBe(1);
    const out = formatSimulationReport(report, false);
    expect(out).toContain("PASS");
    expect(out).toContain(SAMPLE_INSTANCE);
  });
});
