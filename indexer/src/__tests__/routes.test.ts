import type { FleetSimulator } from "@fleetlock/sdk";
import { describe, expect, it, vi } from "vitest";
import type { DatabaseClient } from "../db/client.js";
import { buildApp } from "../index.js";

const SAMPLE_GOVERNOR =
  "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
const SAMPLE_HASH =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

function createMockDb(): DatabaseClient {
  return {
    ping: vi.fn().mockResolvedValue(true),
    getCursor: vi.fn().mockResolvedValue(42100),
    listFleets: vi.fn().mockResolvedValue([
      {
        governor: SAMPLE_GOVERNOR,
        tag: "vault-v1",
        currentWasmHash: SAMPLE_HASH,
        factory: null,
        label: "Primary Vaults",
        instanceCount: 2,
        paused: false,
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]),
    getFleet: vi.fn().mockResolvedValue({
      governor: SAMPLE_GOVERNOR,
      tag: "vault-v1",
      currentWasmHash: SAMPLE_HASH,
      factory: null,
      label: "Primary Vaults",
      instanceCount: 2,
      paused: false,
      updatedAt: "2026-01-01T00:00:00.000Z",
    }),
    listFleetInstances: vi.fn().mockResolvedValue(["CINSTANCE1", "CINSTANCE2"]),
    getGovernor: vi.fn().mockResolvedValue({
      contractId: SAMPLE_GOVERNOR,
      registryId: "CREGISTRY",
      signers: ["GSIGNER1"],
      threshold: 1,
      minTimelockSecs: "3600",
      guardian: "GGUARDIAN",
      paused: false,
      updatedAt: "2026-01-01T00:00:00.000Z",
    }),
    listProposals: vi.fn().mockResolvedValue([
      {
        governor: SAMPLE_GOVERNOR,
        id: "1",
        tag: "vault-v1",
        proposer: "GSIGNER1",
        newWasmHash: SAMPLE_HASH,
        approvals: ["GSIGNER1"],
        timelockSecs: "3600",
        eta: "1700003600",
        status: "Queued",
        metadataUri: "ipfs://QmTest",
        createdAt: "1700000000",
        vetoReason: null,
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]),
    getProposal: vi.fn().mockResolvedValue({
      governor: SAMPLE_GOVERNOR,
      id: "1",
      tag: "vault-v1",
      proposer: "GSIGNER1",
      newWasmHash: SAMPLE_HASH,
      approvals: ["GSIGNER1"],
      timelockSecs: "3600",
      eta: "1700003600",
      status: "Queued",
      metadataUri: "ipfs://QmTest",
      createdAt: "1700000000",
      vetoReason: null,
      updatedAt: "2026-01-01T00:00:00.000Z",
    }),
  } as unknown as DatabaseClient;
}

describe("Indexer Fastify REST routes", () => {
  it("GET /health returns 200 ok", async () => {
    const app = await buildApp({
      db: createMockDb(),
      simulator: {} as FleetSimulator,
      pollIntervalMs: 2500,
    });
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      status: "ok",
      db: "connected",
      lastSyncedLedger: 42100,
      pollIntervalMs: 2500,
    });
    await app.close();
  });

  it("GET /health reports a null cursor before the first sync", async () => {
    const db = createMockDb();
    vi.mocked(db.getCursor).mockResolvedValueOnce(null);
    const app = await buildApp({ db, simulator: {} as FleetSimulator });
    const res = await app.inject({ method: "GET", url: "/health" });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      lastSyncedLedger: null,
      pollIntervalMs: 5000,
    });
    await app.close();
  });

  it("GET /fleets and /fleets/:governor/:tag return fleet data", async () => {
    const app = await buildApp({
      db: createMockDb(),
      simulator: {} as FleetSimulator,
    });
    const listRes = await app.inject({ method: "GET", url: "/fleets" });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().fleets).toHaveLength(1);

    const detailRes = await app.inject({
      method: "GET",
      url: `/fleets/${SAMPLE_GOVERNOR}/vault-v1`,
    });
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.json().instances).toEqual(["CINSTANCE1", "CINSTANCE2"]);
    await app.close();
  });

  it("POST /fleets/:governor/:tag/simulate runs simulator", async () => {
    const mockSim = {
      simulateFleet: vi.fn().mockResolvedValue({
        governor: SAMPLE_GOVERNOR,
        tag: "vault-v1",
        totalInstances: 1,
        passedCount: 1,
        failedCount: 0,
        results: [
          { instance: "CINSTANCE1", method: "version", success: true },
        ],
      }),
    } as unknown as FleetSimulator;

    const app = await buildApp({
      db: createMockDb(),
      simulator: mockSim,
    });
    const res = await app.inject({
      method: "POST",
      url: `/fleets/${SAMPLE_GOVERNOR}/vault-v1/simulate`,
      payload: { method: "version" },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().passedCount).toBe(1);
    await app.close();
  });

  it("GET /proposals and /proposals/:governor/:id return proposals", async () => {
    const app = await buildApp({
      db: createMockDb(),
      simulator: {} as FleetSimulator,
    });
    const listRes = await app.inject({
      method: "GET",
      url: "/proposals?status=Queued",
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().proposals).toHaveLength(1);

    const detailRes = await app.inject({
      method: "GET",
      url: `/proposals/${SAMPLE_GOVERNOR}/1`,
    });
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.json().proposal.status).toBe("Queued");
    await app.close();
  });
});
