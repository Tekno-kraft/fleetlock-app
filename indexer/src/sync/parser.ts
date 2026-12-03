import { rpc, scValToNative } from "@stellar/stellar-sdk";

export type FleetEventKind =
  | "fleet_reg"
  | "fleet_sync"
  | "fleet_fac"
  | "inst_reg"
  | "tag_reg"
  | "tag_fac"
  | "prop_new"
  | "prop_app"
  | "prop_veto"
  | "paused"
  | "prop_exec";

export interface ParsedSorobanEvent {
  kind: FleetEventKind;
  ledger: number;
  txHash: string;
  contractId: string;
  topics: unknown[];
  value: unknown;
  governor?: string;
  tag?: string;
  proposalId?: bigint;
  reason?: string;
  paused?: boolean;
}

const KNOWN_TOPICS = new Set<string>([
  "fleet_reg",
  "fleet_sync",
  "fleet_fac",
  "inst_reg",
  "tag_reg",
  "tag_fac",
  "prop_new",
  "prop_app",
  "prop_veto",
  "paused",
  "prop_exec",
]);

function toStringOrUndefined(val: unknown): string | undefined {
  return typeof val === "string" ? val : undefined;
}

function toBigIntOrUndefined(val: unknown): bigint | undefined {
  if (typeof val === "bigint") return val;
  if (typeof val === "number" && Number.isInteger(val)) return BigInt(val);
  if (typeof val === "string" && /^\d+$/.test(val)) return BigInt(val);
  return undefined;
}

export function parseContractEvent(
  ev: rpc.Api.EventResponse
): ParsedSorobanEvent | null {
  const topics = ev.topic.map((t) => scValToNative(t) as unknown);
  const topicName = toStringOrUndefined(topics[0]);
  if (!topicName || !KNOWN_TOPICS.has(topicName)) {
    return null;
  }

  const kind = topicName as FleetEventKind;
  const value = scValToNative(ev.value) as unknown;
  const contractId = ev.contractId ? ev.contractId.contractId() : "";

  const base: ParsedSorobanEvent = {
    kind,
    ledger: ev.ledger,
    txHash: ev.txHash,
    contractId,
    topics,
    value,
  };

  switch (kind) {
    case "fleet_reg":
    case "fleet_sync":
    case "fleet_fac":
    case "inst_reg": {
      base.governor = toStringOrUndefined(topics[1]);
      base.tag = toStringOrUndefined(topics[2]);
      break;
    }
    case "tag_reg":
    case "tag_fac": {
      base.governor = contractId;
      base.tag = toStringOrUndefined(topics[1]);
      break;
    }
    case "prop_new":
    case "prop_exec": {
      base.governor = contractId;
      base.proposalId = toBigIntOrUndefined(topics[1]);
      base.tag = toStringOrUndefined(topics[2]);
      break;
    }
    case "prop_app": {
      base.governor = contractId;
      base.proposalId = toBigIntOrUndefined(topics[1]);
      break;
    }
    case "prop_veto": {
      base.governor = contractId;
      base.proposalId = toBigIntOrUndefined(topics[1]);
      base.reason = toStringOrUndefined(value);
      break;
    }
    case "paused": {
      base.governor = contractId;
      base.paused = typeof value === "boolean" ? value : undefined;
      break;
    }
  }

  return base;
}
