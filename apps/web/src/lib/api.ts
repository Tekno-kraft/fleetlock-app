import type { FleetSimulationReport, ProposalStatus } from "@fleetlock/sdk";
import { z } from "zod";

export interface ApiFleet {
  governor: string;
  tag: string;
  currentWasmHash: string;
  factory: string | null;
  label: string;
  instanceCount: number;
  paused: boolean;
  updatedAt: string;
}

export interface ApiGovernorConfig {
  contractId: string;
  registryId: string;
  signers: string[];
  threshold: number;
  minTimelockSecs: string;
  guardian: string;
  paused: boolean;
  updatedAt: string;
}

export interface ApiProposal {
  governor: string;
  id: string;
  tag: string;
  proposer: string;
  newWasmHash: string;
  approvals: string[];
  timelockSecs: string;
  eta: string;
  status: ProposalStatus;
  metadataUri: string;
  createdAt: string;
  vetoReason: string | null;
  updatedAt: string;
}

const IndexerUrlSchema = z.string().url();

export function getIndexerBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_INDEXER_URL;
  const parsed = IndexerUrlSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      "NEXT_PUBLIC_INDEXER_URL is missing or invalid. Set it in your environment."
    );
  }
  return parsed.data.replace(/\/+$/, "");
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const baseUrl = getIndexerBaseUrl();
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Indexer API ${res.status}: ${text || res.statusText}`);
  }
  return (await res.json()) as T;
}

export async function listFleets(governor?: string): Promise<ApiFleet[]> {
  const query = governor ? `?governor=${encodeURIComponent(governor)}` : "";
  const data = await fetchJson<{ fleets: ApiFleet[] }>(`/fleets${query}`);
  return data.fleets;
}

export async function getFleetDetail(
  governor: string,
  tag: string
): Promise<{
  fleet: ApiFleet;
  instances: string[];
  governorConfig: ApiGovernorConfig | null;
}> {
  return fetchJson(
    `/fleets/${encodeURIComponent(governor)}/${encodeURIComponent(tag)}`
  );
}

export async function simulateFleetApi(
  governor: string,
  tag: string,
  method = "version"
): Promise<FleetSimulationReport> {
  return fetchJson(
    `/fleets/${encodeURIComponent(governor)}/${encodeURIComponent(tag)}/simulate`,
    {
      method: "POST",
      body: JSON.stringify({ method }),
    }
  );
}

export async function listProposals(filters?: {
  governor?: string;
  tag?: string;
  status?: ProposalStatus;
}): Promise<ApiProposal[]> {
  const params = new URLSearchParams();
  if (filters?.governor) params.set("governor", filters.governor);
  if (filters?.tag) params.set("tag", filters.tag);
  if (filters?.status) params.set("status", filters.status);
  const qs = params.toString();
  const data = await fetchJson<{ proposals: ApiProposal[] }>(
    `/proposals${qs ? `?${qs}` : ""}`
  );
  return data.proposals;
}

export async function getProposalDetail(
  governor: string,
  id: string
): Promise<{
  proposal: ApiProposal;
  governorConfig: ApiGovernorConfig | null;
}> {
  return fetchJson(
    `/proposals/${encodeURIComponent(governor)}/${encodeURIComponent(id)}`
  );
}
