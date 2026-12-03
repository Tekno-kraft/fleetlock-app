import {
  SorobanRpcClient,
  addressToScVal,
  boolToScVal,
  bytesToHex,
  hexToBytes32ScVal,
  optionAddressToScVal,
  stringToScVal,
  u64ToScVal,
} from "./rpc.js";
import type {
  GovernorConfig,
  PreparedTransaction,
  ProposalStatus,
  TransactionResult,
  UpgradeProposal,
  WalletSigner,
} from "./types.js";

interface RawGovernorConfig {
  registry: string;
  signers: string[];
  threshold: number | bigint;
  min_timelock_secs: bigint | number | string;
  guardian: string;
}

interface RawUpgradeProposal {
  id: bigint | number | string;
  tag: string;
  proposer: string;
  new_wasm_hash: Uint8Array | number[] | string;
  approvals: string[];
  timelock_secs: bigint | number | string;
  eta: bigint | number | string;
  status: unknown;
  metadata_uri: string;
  created_at: bigint | number | string;
}

const VALID_STATUSES: readonly ProposalStatus[] = [
  "Pending",
  "Queued",
  "Executed",
  "Vetoed",
];

export function parseProposalStatus(raw: unknown): ProposalStatus {
  const candidate = Array.isArray(raw) ? raw[0] : raw;
  if (
    typeof candidate === "string" &&
    (VALID_STATUSES as readonly string[]).includes(candidate)
  ) {
    return candidate as ProposalStatus;
  }
  throw new Error(`Unknown proposal status: ${JSON.stringify(raw)}`);
}

function normalizeProposal(raw: RawUpgradeProposal): UpgradeProposal {
  return {
    id: BigInt(raw.id),
    tag: raw.tag,
    proposer: raw.proposer,
    newWasmHash: bytesToHex(raw.new_wasm_hash),
    approvals: raw.approvals,
    timelockSecs: BigInt(raw.timelock_secs),
    eta: BigInt(raw.eta),
    status: parseProposalStatus(raw.status),
    metadataUri: raw.metadata_uri,
    createdAt: BigInt(raw.created_at),
  };
}

export class FleetGovernorClient {
  constructor(
    private readonly rpc: SorobanRpcClient,
    private readonly contractId: string
  ) {}

  getContractId(): string {
    return this.contractId;
  }

  async getConfig(): Promise<GovernorConfig> {
    const raw = await this.rpc.readContract<RawGovernorConfig>(
      this.contractId,
      "get_config",
      []
    );
    return {
      registry: raw.registry,
      signers: raw.signers,
      threshold: Number(raw.threshold),
      minTimelockSecs: BigInt(raw.min_timelock_secs),
      guardian: raw.guardian,
    };
  }

  async isPaused(): Promise<boolean> {
    const paused = await this.rpc.readContract<boolean>(
      this.contractId,
      "is_paused",
      []
    );
    return Boolean(paused);
  }

  async getTagHash(tag: string): Promise<string | null> {
    const raw = await this.rpc.readContract<
      Uint8Array | number[] | string | null | undefined
    >(this.contractId, "get_tag_hash", [stringToScVal(tag)]);
    return raw ? bytesToHex(raw) : null;
  }

  async getProposal(proposalId: bigint | number): Promise<UpgradeProposal | null> {
    const raw = await this.rpc.readContract<
      RawUpgradeProposal | null | undefined
    >(this.contractId, "get_proposal", [u64ToScVal(proposalId)]);
    return raw ? normalizeProposal(raw) : null;
  }

  async prepareRegisterTag(
    signer: string,
    tag: string,
    initialWasmHash: string,
    factory: string | null,
    label: string
  ): Promise<PreparedTransaction> {
    return this.rpc.prepareContractCall(
      this.contractId,
      "register_tag",
      [
        addressToScVal(signer),
        stringToScVal(tag),
        hexToBytes32ScVal(initialWasmHash),
        optionAddressToScVal(factory),
        stringToScVal(label),
      ],
      signer
    );
  }

  async registerTag(
    signer: WalletSigner,
    tag: string,
    initialWasmHash: string,
    factory: string | null,
    label: string
  ): Promise<TransactionResult<void>> {
    return this.rpc.executeContractCall<void>(
      this.contractId,
      "register_tag",
      [
        addressToScVal(signer.publicKey),
        stringToScVal(tag),
        hexToBytes32ScVal(initialWasmHash),
        optionAddressToScVal(factory),
        stringToScVal(label),
      ],
      signer
    );
  }

  async prepareUpdateFleetFactory(
    signer: string,
    tag: string,
    factory: string | null
  ): Promise<PreparedTransaction> {
    return this.rpc.prepareContractCall(
      this.contractId,
      "update_fleet_factory",
      [
        addressToScVal(signer),
        stringToScVal(tag),
        optionAddressToScVal(factory),
      ],
      signer
    );
  }

  async updateFleetFactory(
    signer: WalletSigner,
    tag: string,
    factory: string | null
  ): Promise<TransactionResult<void>> {
    return this.rpc.executeContractCall<void>(
      this.contractId,
      "update_fleet_factory",
      [
        addressToScVal(signer.publicKey),
        stringToScVal(tag),
        optionAddressToScVal(factory),
      ],
      signer
    );
  }

  async prepareProposeUpgrade(
    proposer: string,
    tag: string,
    newWasmHash: string,
    timelockSecs: bigint | number,
    metadataUri: string
  ): Promise<PreparedTransaction> {
    return this.rpc.prepareContractCall(
      this.contractId,
      "propose_upgrade",
      [
        addressToScVal(proposer),
        stringToScVal(tag),
        hexToBytes32ScVal(newWasmHash),
        u64ToScVal(timelockSecs),
        stringToScVal(metadataUri),
      ],
      proposer
    );
  }

  async proposeUpgrade(
    signer: WalletSigner,
    tag: string,
    newWasmHash: string,
    timelockSecs: bigint | number,
    metadataUri: string
  ): Promise<TransactionResult<bigint>> {
    return this.rpc.executeContractCall<bigint>(
      this.contractId,
      "propose_upgrade",
      [
        addressToScVal(signer.publicKey),
        stringToScVal(tag),
        hexToBytes32ScVal(newWasmHash),
        u64ToScVal(timelockSecs),
        stringToScVal(metadataUri),
      ],
      signer
    );
  }

  async prepareApproveUpgrade(
    signer: string,
    proposalId: bigint | number
  ): Promise<PreparedTransaction> {
    return this.rpc.prepareContractCall(
      this.contractId,
      "approve_upgrade",
      [addressToScVal(signer), u64ToScVal(proposalId)],
      signer
    );
  }

  async approveUpgrade(
    signer: WalletSigner,
    proposalId: bigint | number
  ): Promise<TransactionResult<void>> {
    return this.rpc.executeContractCall<void>(
      this.contractId,
      "approve_upgrade",
      [addressToScVal(signer.publicKey), u64ToScVal(proposalId)],
      signer
    );
  }

  async prepareVetoUpgrade(
    guardian: string,
    proposalId: bigint | number,
    reason: string
  ): Promise<PreparedTransaction> {
    return this.rpc.prepareContractCall(
      this.contractId,
      "veto_upgrade",
      [addressToScVal(guardian), u64ToScVal(proposalId), stringToScVal(reason)],
      guardian
    );
  }

  async vetoUpgrade(
    signer: WalletSigner,
    proposalId: bigint | number,
    reason: string
  ): Promise<TransactionResult<void>> {
    return this.rpc.executeContractCall<void>(
      this.contractId,
      "veto_upgrade",
      [
        addressToScVal(signer.publicKey),
        u64ToScVal(proposalId),
        stringToScVal(reason),
      ],
      signer
    );
  }

  async prepareSetPaused(
    guardian: string,
    paused: boolean
  ): Promise<PreparedTransaction> {
    return this.rpc.prepareContractCall(
      this.contractId,
      "set_paused",
      [addressToScVal(guardian), boolToScVal(paused)],
      guardian
    );
  }

  async setPaused(
    signer: WalletSigner,
    paused: boolean
  ): Promise<TransactionResult<void>> {
    return this.rpc.executeContractCall<void>(
      this.contractId,
      "set_paused",
      [addressToScVal(signer.publicKey), boolToScVal(paused)],
      signer
    );
  }

  async prepareExecuteUpgrade(
    executor: string,
    proposalId: bigint | number
  ): Promise<PreparedTransaction> {
    return this.rpc.prepareContractCall(
      this.contractId,
      "execute_upgrade",
      [addressToScVal(executor), u64ToScVal(proposalId)],
      executor
    );
  }

  async executeUpgrade(
    signer: WalletSigner,
    proposalId: bigint | number
  ): Promise<TransactionResult<void>> {
    return this.rpc.executeContractCall<void>(
      this.contractId,
      "execute_upgrade",
      [addressToScVal(signer.publicKey), u64ToScVal(proposalId)],
      signer
    );
  }
}
