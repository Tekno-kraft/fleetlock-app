import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import type {
  PreparedTransaction,
  SorobanConfig,
  TransactionResult,
  WalletSigner,
} from "./types.js";

/**
 * Valid zero-ed25519 StrKey public key used as the dummy source account
 * for read-only Soroban `simulateTransaction` calls.
 */
export const READ_ONLY_SOURCE_ACCOUNT =
  "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

export function hexToBytes(hex: string): Uint8Array {
  const normalized = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (!/^[0-9a-fA-F]{64}$/.test(normalized)) {
    throw new Error(
      `Invalid 32-byte hex string: expected 64 hex characters, got "${hex}"`
    );
  }
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    const byteHex = normalized.slice(i * 2, i * 2 + 2);
    bytes[i] = Number.parseInt(byteHex, 16);
  }
  return bytes;
}

export function bytesToHex(value: Uint8Array | number[] | string): string {
  if (typeof value === "string") {
    return value.startsWith("0x") ? value.slice(2).toLowerCase() : value.toLowerCase();
  }
  const arr = value instanceof Uint8Array ? value : Uint8Array.from(value);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function addressToScVal(address: string): xdr.ScVal {
  return new Address(address).toScVal();
}

export function optionAddressToScVal(
  address: string | null | undefined
): xdr.ScVal {
  if (!address) {
    return xdr.ScVal.scvVoid();
  }
  return new Address(address).toScVal();
}

export function hexToBytes32ScVal(hex: string): xdr.ScVal {
  return nativeToScVal(hexToBytes(hex), { type: "bytes" });
}

export function stringToScVal(value: string): xdr.ScVal {
  return nativeToScVal(value, { type: "string" });
}

export function u32ToScVal(value: number): xdr.ScVal {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) {
    throw new Error(`Invalid u32 value: ${value}`);
  }
  return nativeToScVal(value, { type: "u32" });
}

export function u64ToScVal(value: bigint | number): xdr.ScVal {
  const big = typeof value === "bigint" ? value : BigInt(value);
  if (big < 0n) {
    throw new Error(`Invalid u64 value: ${value.toString()}`);
  }
  return nativeToScVal(big, { type: "u64" });
}

export function boolToScVal(value: boolean): xdr.ScVal {
  return nativeToScVal(value, { type: "bool" });
}

export class SorobanRpcClient {
  private readonly server: rpc.Server;
  private readonly networkPassphrase: string;

  constructor(config: SorobanConfig) {
    this.server = new rpc.Server(config.rpcUrl, {
      allowHttp: config.rpcUrl.startsWith("http://"),
    });
    this.networkPassphrase = config.networkPassphrase;
  }

  getServer(): rpc.Server {
    return this.server;
  }

  getNetworkPassphrase(): string {
    return this.networkPassphrase;
  }

  async simulateRead(
    contractId: string,
    method: string,
    args: xdr.ScVal[],
    sourcePublicKey: string = READ_ONLY_SOURCE_ACCOUNT
  ): Promise<rpc.Api.SimulateTransactionSuccessResponse> {
    const account = new Account(sourcePublicKey, "0");
    const contract = new Contract(contractId);
    const tx = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(30)
      .build();

    const sim = await this.server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(sim)) {
      const errMsg = rpc.Api.isSimulationError(sim)
        ? sim.error
        : "Soroban simulation failed";
      throw new Error(
        `Simulation failed for ${contractId}.${method}: ${errMsg}`
      );
    }
    return sim;
  }

  async readContract<T>(
    contractId: string,
    method: string,
    args: xdr.ScVal[] = [],
    sourcePublicKey: string = READ_ONLY_SOURCE_ACCOUNT
  ): Promise<T> {
    const sim = await this.simulateRead(
      contractId,
      method,
      args,
      sourcePublicKey
    );
    if (!sim.result) {
      return undefined as T;
    }
    return scValToNative(sim.result.retval) as T;
  }

  async prepareContractCall(
    contractId: string,
    method: string,
    args: xdr.ScVal[],
    sourcePublicKey: string,
    timeoutSeconds = 60
  ): Promise<PreparedTransaction> {
    const account = await this.server.getAccount(sourcePublicKey);
    const contract = new Contract(contractId);
    const tx = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(timeoutSeconds)
      .build();

    const sim = await this.server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(sim)) {
      const errMsg = rpc.Api.isSimulationError(sim)
        ? sim.error
        : "Soroban simulation failed";
      throw new Error(
        `Transaction simulation failed for ${contractId}.${method}: ${errMsg}`
      );
    }

    const assembled = rpc.assembleTransaction(tx, sim).build();
    return {
      xdr: assembled.toXDR(),
      networkPassphrase: this.networkPassphrase,
      minResourceFee: sim.minResourceFee,
      latestLedger: sim.latestLedger,
    };
  }

  async submitSignedTransaction<T = unknown>(
    signedXdr: string,
    pollIntervalMs = 1500,
    maxAttempts = 20
  ): Promise<TransactionResult<T>> {
    const tx = TransactionBuilder.fromXDR(signedXdr, this.networkPassphrase);
    const sendResponse = await this.server.sendTransaction(tx);

    if (sendResponse.status === "ERROR") {
      throw new Error(
        `Transaction submission failed (${sendResponse.hash}): ${JSON.stringify(
          sendResponse.errorResult?.toXDR("base64") ?? "unknown error"
        )}`
      );
    }

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const txResponse = await this.server.getTransaction(sendResponse.hash);
      if (txResponse.status === rpc.Api.GetTransactionStatus.NOT_FOUND) {
        await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
        continue;
      }

      if (txResponse.status === rpc.Api.GetTransactionStatus.SUCCESS) {
        const returnValue = txResponse.returnValue
          ? (scValToNative(txResponse.returnValue) as T)
          : undefined;
        return {
          hash: sendResponse.hash,
          status: "SUCCESS",
          ledger: txResponse.ledger,
          returnValue,
        };
      }

      return {
        hash: sendResponse.hash,
        status: "FAILED",
        ledger: txResponse.ledger,
      };
    }

    throw new Error(
      `Timed out waiting for transaction ${sendResponse.hash} after ${maxAttempts} attempts`
    );
  }

  async executeContractCall<T = unknown>(
    contractId: string,
    method: string,
    args: xdr.ScVal[],
    signer: WalletSigner
  ): Promise<TransactionResult<T>> {
    const prepared = await this.prepareContractCall(
      contractId,
      method,
      args,
      signer.publicKey
    );
    const signedXdr = await signer.signTransaction(
      prepared.xdr,
      prepared.networkPassphrase
    );
    return this.submitSignedTransaction<T>(signedXdr);
  }
}
