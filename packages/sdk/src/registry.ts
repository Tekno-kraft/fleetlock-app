import {
  SorobanRpcClient,
  addressToScVal,
  bytesToHex,
  hexToBytes32ScVal,
  optionAddressToScVal,
  stringToScVal,
  u32ToScVal,
} from "./rpc.js";
import type {
  FleetId,
  FleetRecord,
  PreparedTransaction,
  TransactionResult,
  WalletSigner,
} from "./types.js";

interface RawFleetRecord {
  governor: string;
  tag: string;
  current_wasm_hash: Uint8Array | number[] | string;
  factory?: string | null;
  label: string;
}

interface RawFleetId {
  governor: string;
  tag: string;
}

function normalizeFleetRecord(raw: RawFleetRecord): FleetRecord {
  return {
    governor: raw.governor,
    tag: raw.tag,
    currentWasmHash: bytesToHex(raw.current_wasm_hash),
    factory: raw.factory ?? null,
    label: raw.label,
  };
}

export class FleetRegistryClient {
  constructor(
    private readonly rpc: SorobanRpcClient,
    private readonly contractId: string
  ) {}

  getContractId(): string {
    return this.contractId;
  }

  async getFleet(governor: string, tag: string): Promise<FleetRecord | null> {
    const raw = await this.rpc.readContract<RawFleetRecord | null | undefined>(
      this.contractId,
      "get_fleet",
      [addressToScVal(governor), stringToScVal(tag)]
    );
    return raw ? normalizeFleetRecord(raw) : null;
  }

  async getFleetCount(): Promise<number> {
    const count = await this.rpc.readContract<number | bigint>(
      this.contractId,
      "get_fleet_count",
      []
    );
    return Number(count ?? 0);
  }

  async getFleetAt(index: number): Promise<FleetId | null> {
    const raw = await this.rpc.readContract<RawFleetId | null | undefined>(
      this.contractId,
      "get_fleet_at",
      [u32ToScVal(index)]
    );
    return raw ? { governor: raw.governor, tag: raw.tag } : null;
  }

  async getInstance(
    governor: string,
    tag: string,
    index: number
  ): Promise<string | null> {
    const raw = await this.rpc.readContract<string | null | undefined>(
      this.contractId,
      "get_instance",
      [addressToScVal(governor), stringToScVal(tag), u32ToScVal(index)]
    );
    return raw ?? null;
  }

  async listFleets(): Promise<FleetRecord[]> {
    const count = await this.getFleetCount();
    const fleets: FleetRecord[] = [];
    for (let i = 0; i < count; i++) {
      const id = await this.getFleetAt(i);
      if (!id) continue;
      const fleet = await this.getFleet(id.governor, id.tag);
      if (fleet) fleets.push(fleet);
    }
    return fleets;
  }

  async listInstances(governor: string, tag: string): Promise<string[]> {
    const instances: string[] = [];
    for (let index = 0; ; index++) {
      const instance = await this.getInstance(governor, tag, index);
      if (!instance) break;
      instances.push(instance);
    }
    return instances;
  }

  async prepareRegisterFleet(
    sourcePublicKey: string,
    governor: string,
    tag: string,
    currentWasmHash: string,
    factory: string | null,
    label: string
  ): Promise<PreparedTransaction> {
    return this.rpc.prepareContractCall(
      this.contractId,
      "register_fleet",
      [
        addressToScVal(governor),
        stringToScVal(tag),
        hexToBytes32ScVal(currentWasmHash),
        optionAddressToScVal(factory),
        stringToScVal(label),
      ],
      sourcePublicKey
    );
  }

  async registerFleet(
    signer: WalletSigner,
    governor: string,
    tag: string,
    currentWasmHash: string,
    factory: string | null,
    label: string
  ): Promise<TransactionResult<void>> {
    return this.rpc.executeContractCall<void>(
      this.contractId,
      "register_fleet",
      [
        addressToScVal(governor),
        stringToScVal(tag),
        hexToBytes32ScVal(currentWasmHash),
        optionAddressToScVal(factory),
        stringToScVal(label),
      ],
      signer
    );
  }

  async prepareSyncWasmHash(
    sourcePublicKey: string,
    governor: string,
    tag: string,
    newWasmHash: string
  ): Promise<PreparedTransaction> {
    return this.rpc.prepareContractCall(
      this.contractId,
      "sync_wasm_hash",
      [
        addressToScVal(governor),
        stringToScVal(tag),
        hexToBytes32ScVal(newWasmHash),
      ],
      sourcePublicKey
    );
  }

  async syncWasmHash(
    signer: WalletSigner,
    governor: string,
    tag: string,
    newWasmHash: string
  ): Promise<TransactionResult<void>> {
    return this.rpc.executeContractCall<void>(
      this.contractId,
      "sync_wasm_hash",
      [
        addressToScVal(governor),
        stringToScVal(tag),
        hexToBytes32ScVal(newWasmHash),
      ],
      signer
    );
  }

  async prepareUpdateFactory(
    sourcePublicKey: string,
    governor: string,
    tag: string,
    factory: string | null
  ): Promise<PreparedTransaction> {
    return this.rpc.prepareContractCall(
      this.contractId,
      "update_factory",
      [
        addressToScVal(governor),
        stringToScVal(tag),
        optionAddressToScVal(factory),
      ],
      sourcePublicKey
    );
  }

  async updateFactory(
    signer: WalletSigner,
    governor: string,
    tag: string,
    factory: string | null
  ): Promise<TransactionResult<void>> {
    return this.rpc.executeContractCall<void>(
      this.contractId,
      "update_factory",
      [
        addressToScVal(governor),
        stringToScVal(tag),
        optionAddressToScVal(factory),
      ],
      signer
    );
  }

  async prepareRegisterInstance(
    caller: string,
    governor: string,
    tag: string,
    instance: string
  ): Promise<PreparedTransaction> {
    return this.rpc.prepareContractCall(
      this.contractId,
      "register_instance",
      [
        addressToScVal(caller),
        addressToScVal(governor),
        stringToScVal(tag),
        addressToScVal(instance),
      ],
      caller
    );
  }

  async registerInstance(
    signer: WalletSigner,
    governor: string,
    tag: string,
    instance: string
  ): Promise<TransactionResult<void>> {
    return this.rpc.executeContractCall<void>(
      this.contractId,
      "register_instance",
      [
        addressToScVal(signer.publicKey),
        addressToScVal(governor),
        stringToScVal(tag),
        addressToScVal(instance),
      ],
      signer
    );
  }
}
