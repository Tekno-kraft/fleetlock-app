import { nativeToScVal, rpc, scValToNative } from "@stellar/stellar-sdk";
import { describe, expect, it, vi } from "vitest";
import { FleetGovernorClient, parseProposalStatus } from "../governor.js";
import { FleetRegistryClient } from "../registry.js";
import {
  bytesToHex,
  hexToBytes,
  hexToBytes32ScVal,
  SorobanRpcClient,
  u32ToScVal,
  u64ToScVal,
} from "../rpc.js";
import { FleetSimulator } from "../simulator.js";

const SAMPLE_HASH =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const SAMPLE_GOVERNOR =
  "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
const SAMPLE_REGISTRY =
  "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFCT4";
const SAMPLE_INSTANCE =
  "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHK3M";

describe("RPC & XDR helpers", () => {
  it("converts 32-byte hex strings to Uint8Array and back", () => {
    const bytes = hexToBytes(`0x${SAMPLE_HASH}`);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBe(32);
    expect(bytesToHex(bytes)).toBe(SAMPLE_HASH);
  });

  it("rejects invalid hex lengths", () => {
    expect(() => hexToBytes("abcd")).toThrow(/Invalid 32-byte hex string/);
    expect(() => hexToBytes32ScVal("zzzz")).toThrow(
      /Invalid 32-byte hex string/
    );
  });

  it("validates u32 and u64 bounds", () => {
    expect(() => u32ToScVal(-1)).toThrow(/Invalid u32/);
    expect(() => u64ToScVal(-5n)).toThrow(/Invalid u64/);
    expect(u32ToScVal(42)).toBeDefined();
    expect(u64ToScVal(100n)).toBeDefined();
  });

  it("parses Soroban enum proposal statuses", () => {
    expect(parseProposalStatus("Pending")).toBe("Pending");
    expect(parseProposalStatus(["Queued"])).toBe("Queued");
    expect(parseProposalStatus(["Executed"])).toBe("Executed");
    expect(parseProposalStatus("Vetoed")).toBe("Vetoed");
    expect(() => parseProposalStatus("Unknown")).toThrow(
      /Unknown proposal status/
    );
  });
});

describe("FleetRegistryClient & FleetSimulator", () => {
  it("lists fleets and simulates fleet instances", async () => {
    const rpcClient = new SorobanRpcClient({
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
    });

    const readSpy = vi
      .spyOn(rpcClient, "readContract")
      .mockImplementation(async (contractId, method, args) => {
        if (contractId === SAMPLE_REGISTRY && method === "get_fleet_count") {
          return 1;
        }
        if (contractId === SAMPLE_REGISTRY && method === "get_fleet_at") {
          return { governor: SAMPLE_GOVERNOR, tag: "vault-v1" };
        }
        if (contractId === SAMPLE_REGISTRY && method === "get_fleet") {
          return {
            governor: SAMPLE_GOVERNOR,
            tag: "vault-v1",
            current_wasm_hash: hexToBytes(SAMPLE_HASH),
            factory: null,
            label: "Primary Vaults",
          };
        }
        if (contractId === SAMPLE_REGISTRY && method === "get_instance") {
          const idx = args?.[2] ? scValToNative(args[2]) : null;
          return idx === 0 ? SAMPLE_INSTANCE : null;
        }
        return null;
      });

    const simSpy = vi
      .spyOn(rpcClient, "simulateRead")
      .mockResolvedValue({
        minResourceFee: "1234",
        latestLedger: 100,
        result: {
          retval: nativeToScVal(2, { type: "u32" }),
          auth: [],
        },
      } as unknown as rpc.Api.SimulateTransactionSuccessResponse);

    const registry = new FleetRegistryClient(rpcClient, SAMPLE_REGISTRY);
    const fleets = await registry.listFleets();
    expect(fleets).toHaveLength(1);
    expect(fleets[0]?.currentWasmHash).toBe(SAMPLE_HASH);
    expect(fleets[0]?.label).toBe("Primary Vaults");

    const simulator = new FleetSimulator(rpcClient, registry);
    const report = await simulator.simulateFleet(SAMPLE_GOVERNOR, "vault-v1");
    expect(report.totalInstances).toBe(1);
    expect(report.passedCount).toBe(1);
    expect(report.failedCount).toBe(0);
    expect(report.results[0]?.returnValue).toBe(2);

    readSpy.mockRestore();
    simSpy.mockRestore();
  });

  it("normalizes governor config and proposals", async () => {
    const rpcClient = new SorobanRpcClient({
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
    });

    vi.spyOn(rpcClient, "readContract").mockResolvedValue({
      id: 7n,
      tag: "vault-v1",
      proposer: SAMPLE_GOVERNOR,
      new_wasm_hash: hexToBytes(SAMPLE_HASH),
      approvals: [SAMPLE_GOVERNOR],
      timelock_secs: 3600n,
      eta: 1700003600n,
      status: ["Queued"],
      metadata_uri: "ipfs://QmTest",
      created_at: 1700000000n,
    });

    const governor = new FleetGovernorClient(rpcClient, SAMPLE_GOVERNOR);
    const proposal = await governor.getProposal(7);
    expect(proposal).not.toBeNull();
    expect(proposal?.id).toBe(7n);
    expect(proposal?.status).toBe("Queued");
    expect(proposal?.newWasmHash).toBe(SAMPLE_HASH);
  });
});
