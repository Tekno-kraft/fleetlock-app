export type NetworkName = "testnet" | "mainnet" | "futurenet" | "standalone";

export interface SorobanConfig {
  rpcUrl: string;
  networkPassphrase: string;
}

export interface FleetId {
  governor: string;
  tag: string;
}

export interface FleetRecord {
  governor: string;
  tag: string;
  currentWasmHash: string;
  factory: string | null;
  label: string;
}

export interface GovernorConfig {
  registry: string;
  signers: string[];
  threshold: number;
  minTimelockSecs: bigint;
  guardian: string;
}

export type ProposalStatus = "Pending" | "Queued" | "Executed" | "Vetoed";

export interface UpgradeProposal {
  id: bigint;
  tag: string;
  proposer: string;
  newWasmHash: string;
  approvals: string[];
  timelockSecs: bigint;
  eta: bigint;
  status: ProposalStatus;
  metadataUri: string;
  createdAt: bigint;
}

export interface PreparedTransaction {
  xdr: string;
  networkPassphrase: string;
  minResourceFee: string;
  latestLedger: number;
}

export interface TransactionResult<T = unknown> {
  hash: string;
  status: "SUCCESS" | "FAILED";
  ledger: number;
  returnValue?: T;
}

export interface WalletSigner {
  publicKey: string;
  signTransaction: (xdr: string, networkPassphrase: string) => Promise<string>;
}

export interface InstanceSimulationResult {
  instance: string;
  method: string;
  success: boolean;
  cpuInstructions?: number;
  memoryBytes?: number;
  minResourceFee?: string;
  returnValue?: unknown;
  error?: string;
}

export interface FleetSimulationReport {
  governor: string;
  tag: string;
  totalInstances: number;
  passedCount: number;
  failedCount: number;
  results: InstanceSimulationResult[];
}

export interface DemoVaultState {
  owner: string;
  counter: bigint;
  version: number;
}
