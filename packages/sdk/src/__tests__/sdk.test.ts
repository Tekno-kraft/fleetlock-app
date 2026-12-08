import { Account, nativeToScVal, rpc, scValToNative, SorobanDataBuilder, xdr } from "@stellar/stellar-sdk";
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
const SAMPLE_SOURCE =
  "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
const SAMPLE_CONTRACT =
  "CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC";
const SAMPLE_TX_HASH =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const SAMPLE_SIGNED_XDR =
  "AAAAAgAAAACHuI46Vz/GRIcks9VlUxCiPGhIlGkDCGoweeElc+8gkwAAAAAAAAAAAAAAAgAAAAEAAAAAAAAAAAAAAABrFoBEAAAAAAAAAAAAAAAAAAAAAXPvIJMAAABA3nuQuwghHbrtbbK6JnaSGH6ygIR+tqGpMgWBCsZLDGhfORC9ysfUfNtuLRiUveSgf5nIMhaVARnwvknK69TlBA==";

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

describe("SorobanRpcClient.prepareContractCall", () => {
  const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";

  const makeRpcClient = () =>
    new SorobanRpcClient({
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
    });

  it("returns PreparedTransaction on successful simulation", async () => {
    const rpcClient = new SorobanRpcClient({
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
    });

    const server = rpcClient.getServer();

    vi.spyOn(server, "getAccount").mockResolvedValue(
      new Account(
        "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
        "12345"
      ) as unknown as Awaited<ReturnType<typeof server.getAccount>>
    );

    vi.spyOn(server, "simulateTransaction").mockResolvedValue({
      _parsed: true,
      transactionData: new SorobanDataBuilder(),
      minResourceFee: "1234",
      latestLedger: 100,
      result: {
        retval: xdr.ScVal.scvVoid(),
        auth: [],
      },
      events: [],
    } as unknown as rpc.Api.SimulateTransactionSuccessResponse);

    const prepared = await rpcClient.prepareContractCall(
      "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHK3M",
      "transfer",
      [nativeToScVal(100, { type: "i128" })],
      "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
      30
    );

    expect(prepared).toHaveProperty("xdr");
    expect(prepared).toHaveProperty("networkPassphrase", "Test SDF Network ; September 2015");
    expect(prepared).toHaveProperty("minResourceFee");
    expect(prepared).toHaveProperty("latestLedger");
    expect(typeof prepared.xdr).toBe("string");
    expect(prepared.xdr.length).toBeGreaterThan(0);
  });

  it("throws on failed simulation", async () => {
    const rpcClient = new SorobanRpcClient({
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
    });

    const server = rpcClient.getServer();

    vi.spyOn(server, "getAccount").mockResolvedValue(
      new Account(
        "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
        "12345"
      ) as unknown as Awaited<ReturnType<typeof server.getAccount>>
    );

    vi.spyOn(server, "simulateTransaction").mockResolvedValue({
      error: "Contract not found",
    } as unknown as rpc.Api.SimulateTransactionErrorResponse);

    await expect(
      rpcClient.prepareContractCall(
        "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHK3M",
        "transfer",
        [nativeToScVal(100, { type: "i128" })],
        "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
        30
      )
    ).rejects.toThrow(/Transaction simulation failed/);
  });

  it("throws when getAccount fails", async () => {
    const rpcClient = new SorobanRpcClient({
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
    });

    const server = rpcClient.getServer();

    vi.spyOn(server, "getAccount").mockRejectedValue(new Error("Account not found"));

    await expect(
      rpcClient.prepareContractCall(
        "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHK3M",
        "transfer",
        [nativeToScVal(100, { type: "i128" })],
        "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
        30
      )
    ).rejects.toThrow();
  });

  it("uses custom timeoutSeconds", async () => {
    const rpcClient = new SorobanRpcClient({
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
    });

    const server = rpcClient.getServer();

    vi.spyOn(server, "getAccount").mockResolvedValue(
      new Account(
        "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
        "12345"
      ) as unknown as Awaited<ReturnType<typeof server.getAccount>>
    );

    const simSpy = vi.spyOn(server, "simulateTransaction").mockResolvedValue({
      minResourceFee: "1234",
      latestLedger: 100,
      _parsed: true,
      transactionData: new SorobanDataBuilder(),
      result: { retval: xdr.ScVal.scvVoid(), auth: [] },
      events: [],
    } as unknown as rpc.Api.SimulateTransactionSuccessResponse);

    await rpcClient.prepareContractCall(
      "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHK3M",
      "transfer",
      [],
      "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
      120 // custom timeout
    );

    expect(simSpy).toHaveBeenCalled();
  });
});

describe("SorobanRpcClient.submitSignedTransaction", () => {
  const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";

  const makeRpcClient = () =>
    new SorobanRpcClient({
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
    });

  it("returns SUCCESS when transaction succeeds", async () => {
    const rpcClient = new SorobanRpcClient({
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
    });

    const server = rpcClient.getServer();

    vi.spyOn(server, "sendTransaction").mockResolvedValue({
      status: "PENDING",
      hash: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      errorResultXdr: null,
    } as unknown as rpc.Api.SendTransactionResponse);

    // First call: NOT_FOUND, second call: SUCCESS
    vi.spyOn(server, "getTransaction")
      .mockResolvedValueOnce({
        status: rpc.Api.GetTransactionStatus.NOT_FOUND,
      } as unknown as rpc.Api.GetTransactionResponse)
      .mockResolvedValueOnce({
        status: rpc.Api.GetTransactionStatus.SUCCESS,
        ledger: 12345,
        resultXdr: "AAAAAA==",
      } as unknown as rpc.Api.GetTransactionResponse);

    const result = await rpcClient.submitSignedTransaction(
      "AAAAAgAAAACHuI46Vz/GRIcks9VlUxCiPGhIlGkDCGoweeElc+8gkwAAAAAAAAAAAAAAAgAAAAEAAAAAAAAAAAAAAABrFoBEAAAAAAAAAAAAAAAAAAAAAXPvIJMAAABA3nuQuwghHbrtbbK6JnaSGH6ygIR+tqGpMgWBCsZLDGhfORC9ysfUfNtuLRiUveSgf5nIMhaVARnwvknK69TlBA==",
      10,
      5
    );

    expect(result.status).toBe("SUCCESS");
    expect(result.hash).toBe("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef");
    expect(result.ledger).toBe(12345);
    expect(result.returnValue).toBeUndefined();
  });

  it("returns FAILED when transaction fails", async () => {
    const rpcClient = new SorobanRpcClient({
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
    });

    const server = rpcClient.getServer();

    vi.spyOn(server, "sendTransaction").mockResolvedValue({
      status: "PENDING",
      hash: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      errorResultXdr: null,
    } as unknown as rpc.Api.SendTransactionResponse);

    // First call: NOT_FOUND, second call: FAILED
    vi.spyOn(server, "getTransaction")
      .mockResolvedValueOnce({
        status: rpc.Api.GetTransactionStatus.NOT_FOUND,
      } as unknown as rpc.Api.GetTransactionResponse)
      .mockResolvedValueOnce({
        status: rpc.Api.GetTransactionStatus.FAILED,
        ledger: 12345,
        resultXdr: "AAAAAA==",
      } as unknown as rpc.Api.GetTransactionResponse);

    const result = await rpcClient.submitSignedTransaction(
      "AAAAAgAAAACHuI46Vz/GRIcks9VlUxCiPGhIlGkDCGoweeElc+8gkwAAAAAAAAAAAAAAAgAAAAEAAAAAAAAAAAAAAABrFoBEAAAAAAAAAAAAAAAAAAAAAXPvIJMAAABA3nuQuwghHbrtbbK6JnaSGH6ygIR+tqGpMgWBCsZLDGhfORC9ysfUfNtuLRiUveSgf5nIMhaVARnwvknK69TlBA==",
      10,
      5
    );

    expect(result.status).toBe("FAILED");
    expect(result.hash).toBe("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef");
    expect(result.ledger).toBe(12345);
  });

  it("throws on sendTransaction ERROR", async () => {
    const rpcClient = new SorobanRpcClient({
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
    });

    const server = rpcClient.getServer();

    vi.spyOn(server, "sendTransaction").mockResolvedValue({
      status: "ERROR",
      hash: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      errorResultXdr: "AAAAAA==",
    } as unknown as rpc.Api.SendTransactionResponse);

    await expect(
      rpcClient.submitSignedTransaction(
        "AAAAAgAAAACHuI46Vz/GRIcks9VlUxCiPGhIlGkDCGoweeElc+8gkwAAAAAAAAAAAAAAAgAAAAEAAAAAAAAAAAAAAABrFoBEAAAAAAAAAAAAAAAAAAAAAXPvIJMAAABA3nuQuwghHbrtbbK6JnaSGH6ygIR+tqGpMgWBCsZLDGhfORC9ysfUfNtuLRiUveSgf5nIMhaVARnwvknK69TlBA==",
        10,
        5
      )
    ).rejects.toThrow(/Transaction submission failed/);
  });

  it("throws on timeout after maxAttempts", async () => {
    const rpcClient = new SorobanRpcClient({
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
    });

    const server = rpcClient.getServer();

    vi.spyOn(server, "sendTransaction").mockResolvedValue({
      status: "PENDING",
      hash: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      errorResultXdr: null,
    } as unknown as rpc.Api.SendTransactionResponse);

    // Always return NOT_FOUND
    vi.spyOn(server, "getTransaction").mockResolvedValue({
      status: rpc.Api.GetTransactionStatus.NOT_FOUND,
    } as unknown as rpc.Api.GetTransactionResponse);

    await expect(
      rpcClient.submitSignedTransaction(
        "AAAAAgAAAACHuI46Vz/GRIcks9VlUxCiPGhIlGkDCGoweeElc+8gkwAAAAAAAAAAAAAAAgAAAAEAAAAAAAAAAAAAAABrFoBEAAAAAAAAAAAAAAAAAAAAAXPvIJMAAABA3nuQuwghHbrtbbK6JnaSGH6ygIR+tqGpMgWBCsZLDGhfORC9ysfUfNtuLRiUveSgf5nIMhaVARnwvknK69TlBA==",
        10,
        3
      )
    ).rejects.toThrow(/Timed out waiting for transaction/);
  });

  it("respects custom pollIntervalMs and maxAttempts", async () => {
    const rpcClient = new SorobanRpcClient({
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
    });

    const server = rpcClient.getServer();

    vi.spyOn(server, "sendTransaction").mockResolvedValue({
      status: "PENDING",
      hash: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      errorResultXdr: null,
    } as unknown as rpc.Api.SendTransactionResponse);

    const getTxSpy = vi.spyOn(server, "getTransaction")
      .mockResolvedValueOnce({
        status: rpc.Api.GetTransactionStatus.NOT_FOUND,
      } as unknown as rpc.Api.GetTransactionResponse)
      .mockResolvedValueOnce({
        status: rpc.Api.GetTransactionStatus.SUCCESS,
        ledger: 12345,
        resultXdr: "AAAAAA==",
      } as unknown as rpc.Api.GetTransactionResponse);

    await rpcClient.submitSignedTransaction(
      "AAAAAgAAAACHuI46Vz/GRIcks9VlUxCiPGhIlGkDCGoweeElc+8gkwAAAAAAAAAAAAAAAgAAAAEAAAAAAAAAAAAAAABrFoBEAAAAAAAAAAAAAAAAAAAAAXPvIJMAAABA3nuQuwghHbrtbbK6JnaSGH6ygIR+tqGpMgWBCsZLDGhfORC9ysfUfNtuLRiUveSgf5nIMhaVARnwvknK69TlBA==",
      50,
      10
    );

    expect(getTxSpy).toHaveBeenCalledTimes(2);
  });

  it("returns returnValue when transaction succeeds with return value", async () => {
    const rpcClient = new SorobanRpcClient({
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
    });

    const server = rpcClient.getServer();

    vi.spyOn(server, "sendTransaction").mockResolvedValue({
      status: "PENDING",
      hash: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      errorResultXdr: null,
    } as unknown as rpc.Api.SendTransactionResponse);

    vi.spyOn(server, "getTransaction")
      .mockResolvedValueOnce({
        status: rpc.Api.GetTransactionStatus.NOT_FOUND,
      } as unknown as rpc.Api.GetTransactionResponse)
      .mockResolvedValueOnce({
        status: rpc.Api.GetTransactionStatus.SUCCESS,
        ledger: 12345,
        returnValue: xdr.ScVal.scvU64(42n),
        resultXdr: "AAAAAA==",
      } as unknown as rpc.Api.GetTransactionResponse);

    const result = await rpcClient.submitSignedTransaction<number>(
      "AAAAAgAAAACHuI46Vz/GRIcks9VlUxCiPGhIlGkDCGoweeElc+8gkwAAAAAAAAAAAAAAAgAAAAEAAAAAAAAAAAAAAABrFoBEAAAAAAAAAAAAAAAAAAAAAXPvIJMAAABA3nuQuwghHbrtbbK6JnaSGH6ygIR+tqGpMgWBCsZLDGhfORC9ysfUfNtuLRiUveSgf5nIMhaVARnwvknK69TlBA==",
      10,
      5
    );

    expect(result.status).toBe("SUCCESS");
    expect(result.returnValue).toBe(42n);
  });
});
