import {
  FleetGovernorClient,
  type FleetRegistryClient,
  type SorobanRpcClient,
  type UpgradeProposal,
} from "@fleetlock/sdk";
import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../config.js";
import type { DatabaseClient } from "../db/client.js";
import { SorobanPoller } from "../sync/poller.js";

const SAMPLE_GOVERNOR =
  "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
const SAMPLE_REGISTRY =
  "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFCT4";
const SAMPLE_HASH =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

function makeProposal(id: bigint): UpgradeProposal {
  return {
    id,
    tag: "vault-v1",
    proposer: "GSIGNER1",
    newWasmHash: SAMPLE_HASH,
    approvals: ["GSIGNER1"],
    timelockSecs: 3600n,
    eta: 1700003600n,
    status: "Queued",
    metadataUri: `ipfs://QmProposal${id.toString()}`,
    createdAt: 1700000000n,
  };
}

describe("SorobanPoller initial state backfill", () => {
  it("backfills existing proposals 1..N and stops on null", async () => {
    const mockRegistry = {
      listFleets: vi.fn().mockResolvedValue([
        {
          governor: SAMPLE_GOVERNOR,
          tag: "vault-v1",
          currentWasmHash: SAMPLE_HASH,
          factory: null,
          label: "Primary Vaults",
        },
      ]),
      listInstances: vi.fn().mockResolvedValue(["CINSTANCE1"]),
    } as unknown as FleetRegistryClient;

    const upsertGovernor = vi.fn().mockResolvedValue(undefined);
    const upsertProposal = vi.fn().mockResolvedValue(undefined);
    const upsertFleet = vi.fn().mockResolvedValue(undefined);
    const upsertFleetInstance = vi.fn().mockResolvedValue(undefined);

    const mockDb = {
      upsertFleet,
      upsertFleetInstance,
      upsertGovernor,
      upsertProposal,
    } as unknown as DatabaseClient;

    const getConfigSpy = vi
      .spyOn(FleetGovernorClient.prototype, "getConfig")
      .mockResolvedValue({
        registry: SAMPLE_REGISTRY,
        signers: ["GSIGNER1"],
        threshold: 1,
        minTimelockSecs: 3600n,
        guardian: "GGUARDIAN",
      });
    const isPausedSpy = vi
      .spyOn(FleetGovernorClient.prototype, "isPaused")
      .mockResolvedValue(false);
    const getProposalSpy = vi
      .spyOn(FleetGovernorClient.prototype, "getProposal")
      .mockImplementation(async (id) => {
        if (id === 1n) return makeProposal(1n);
        if (id === 2n) return makeProposal(2n);
        return null;
      });

    const poller = new SorobanPoller({
      rpc: {} as SorobanRpcClient,
      registry: mockRegistry,
      db: mockDb,
      logger: createLogger("fatal"),
      registryContractId: SAMPLE_REGISTRY,
      pollIntervalMs: 5000,
    });

    await poller.syncInitialState();

    expect(upsertGovernor).toHaveBeenCalledTimes(1);
    expect(getProposalSpy).toHaveBeenNthCalledWith(1, 1n);
    expect(getProposalSpy).toHaveBeenNthCalledWith(2, 2n);
    expect(getProposalSpy).toHaveBeenNthCalledWith(3, 3n);
    expect(getProposalSpy).toHaveBeenCalledTimes(3);
    expect(upsertProposal).toHaveBeenCalledTimes(2);
    expect(upsertProposal).toHaveBeenNthCalledWith(
      1,
      SAMPLE_GOVERNOR,
      expect.objectContaining({ id: 1n })
    );
    expect(upsertProposal).toHaveBeenNthCalledWith(
      2,
      SAMPLE_GOVERNOR,
      expect.objectContaining({ id: 2n })
    );

    getConfigSpy.mockRestore();
    isPausedSpy.mockRestore();
    getProposalSpy.mockRestore();
  });
});
