import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import type {
  FleetRecord,
  GovernorConfig,
  ProposalStatus,
  UpgradeProposal,
} from "@fleetlock/sdk";

export interface IndexedGovernor {
  contractId: string;
  registryId: string;
  signers: string[];
  threshold: number;
  minTimelockSecs: string;
  guardian: string;
  paused: boolean;
  updatedAt: string;
}

export interface IndexedFleet {
  governor: string;
  tag: string;
  currentWasmHash: string;
  factory: string | null;
  label: string;
  instanceCount: number;
  paused: boolean;
  updatedAt: string;
}

export interface IndexedProposal {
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

export class DatabaseClient {
  private readonly pool: pg.Pool;

  constructor(databaseUrl: string, pool?: pg.Pool) {
    this.pool = pool ?? new pg.Pool({ connectionString: databaseUrl });
  }

  async migrate(): Promise<void> {
    const dir = path.dirname(fileURLToPath(import.meta.url));
    const schemaPath = path.join(dir, "schema.sql");
    const sql = await readFile(schemaPath, "utf8");
    await this.pool.query(sql);
  }

  async ping(): Promise<boolean> {
    const res = await this.pool.query<{ ok: number }>("SELECT 1 AS ok");
    return res.rows[0]?.ok === 1;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  async getCursor(id: string): Promise<number | null> {
    const res = await this.pool.query<{ last_ledger: string }>(
      "SELECT last_ledger FROM sync_cursor WHERE id = $1",
      [id]
    );
    const val = res.rows[0]?.last_ledger;
    return val !== undefined ? Number(val) : null;
  }

  async setCursor(id: string, ledger: number): Promise<void> {
    await this.pool.query(
      `INSERT INTO sync_cursor (id, last_ledger, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (id) DO UPDATE
         SET last_ledger = EXCLUDED.last_ledger,
             updated_at = NOW()`,
      [id, ledger]
    );
  }

  async upsertGovernor(
    contractId: string,
    config: GovernorConfig,
    paused: boolean
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO governors (
         contract_id, registry_id, signers, threshold, min_timelock_secs, guardian, paused, updated_at
       ) VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7, NOW())
       ON CONFLICT (contract_id) DO UPDATE
         SET registry_id = EXCLUDED.registry_id,
             signers = EXCLUDED.signers,
             threshold = EXCLUDED.threshold,
             min_timelock_secs = EXCLUDED.min_timelock_secs,
             guardian = EXCLUDED.guardian,
             paused = EXCLUDED.paused,
             updated_at = NOW()`,
      [
        contractId,
        config.registry,
        JSON.stringify(config.signers),
        config.threshold,
        config.minTimelockSecs.toString(),
        config.guardian,
        paused,
      ]
    );
  }

  async setGovernorPaused(contractId: string, paused: boolean): Promise<void> {
    await this.pool.query(
      "UPDATE governors SET paused = $2, updated_at = NOW() WHERE contract_id = $1",
      [contractId, paused]
    );
  }

  async getGovernor(contractId: string): Promise<IndexedGovernor | null> {
    const res = await this.pool.query<{
      contract_id: string;
      registry_id: string;
      signers: string[];
      threshold: number;
      min_timelock_secs: string;
      guardian: string;
      paused: boolean;
      updated_at: Date;
    }>("SELECT * FROM governors WHERE contract_id = $1", [contractId]);
    const row = res.rows[0];
    if (!row) return null;
    return {
      contractId: row.contract_id,
      registryId: row.registry_id,
      signers: row.signers,
      threshold: row.threshold,
      minTimelockSecs: row.min_timelock_secs,
      guardian: row.guardian,
      paused: row.paused,
      updatedAt: row.updated_at.toISOString(),
    };
  }

  async upsertFleet(fleet: FleetRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO fleets (governor, tag, current_wasm_hash, factory, label, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (governor, tag) DO UPDATE
         SET current_wasm_hash = EXCLUDED.current_wasm_hash,
             factory = EXCLUDED.factory,
             label = EXCLUDED.label,
             updated_at = NOW()`,
      [
        fleet.governor,
        fleet.tag,
        fleet.currentWasmHash,
        fleet.factory,
        fleet.label,
      ]
    );
  }

  async upsertFleetInstance(
    governor: string,
    tag: string,
    instanceAddress: string
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO fleet_instances (governor, tag, instance_address)
       VALUES ($1, $2, $3)
       ON CONFLICT (governor, tag, instance_address) DO NOTHING`,
      [governor, tag, instanceAddress]
    );
  }

  async upsertProposal(
    governor: string,
    proposal: UpgradeProposal,
    vetoReason?: string | null
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO proposals (
         governor, proposal_id, tag, proposer, new_wasm_hash, approvals,
         timelock_secs, eta, status, metadata_uri, created_at, veto_reason, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11, $12, NOW())
       ON CONFLICT (governor, proposal_id) DO UPDATE
         SET tag = EXCLUDED.tag,
             proposer = EXCLUDED.proposer,
             new_wasm_hash = EXCLUDED.new_wasm_hash,
             approvals = EXCLUDED.approvals,
             timelock_secs = EXCLUDED.timelock_secs,
             eta = EXCLUDED.eta,
             status = EXCLUDED.status,
             metadata_uri = EXCLUDED.metadata_uri,
             created_at = EXCLUDED.created_at,
             veto_reason = COALESCE(EXCLUDED.veto_reason, proposals.veto_reason),
             updated_at = NOW()`,
      [
        governor,
        proposal.id.toString(),
        proposal.tag,
        proposal.proposer,
        proposal.newWasmHash,
        JSON.stringify(proposal.approvals),
        proposal.timelockSecs.toString(),
        proposal.eta.toString(),
        proposal.status,
        proposal.metadataUri,
        proposal.createdAt.toString(),
        vetoReason ?? null,
      ]
    );
  }

  async insertEvent(
    ledger: number,
    txHash: string,
    contractId: string,
    topic: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO events (ledger, tx_hash, contract_id, topic, payload)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [ledger, txHash, contractId, topic, JSON.stringify(payload)]
    );
  }

  async listFleets(governor?: string): Promise<IndexedFleet[]> {
    const params: unknown[] = [];
    const where = governor ? "WHERE f.governor = $1" : "";
    if (governor) params.push(governor);

    const res = await this.pool.query<{
      governor: string;
      tag: string;
      current_wasm_hash: string;
      factory: string | null;
      label: string;
      instance_count: string;
      paused: boolean | null;
      updated_at: Date;
    }>(
      `SELECT f.governor, f.tag, f.current_wasm_hash, f.factory, f.label, f.updated_at,
              COALESCE(g.paused, FALSE) AS paused,
              COUNT(fi.instance_address)::text AS instance_count
       FROM fleets f
       LEFT JOIN governors g ON g.contract_id = f.governor
       LEFT JOIN fleet_instances fi ON fi.governor = f.governor AND fi.tag = f.tag
       ${where}
       GROUP BY f.governor, f.tag, f.current_wasm_hash, f.factory, f.label, f.updated_at, g.paused
       ORDER BY f.updated_at DESC`,
      params
    );

    return res.rows.map((r) => ({
      governor: r.governor,
      tag: r.tag,
      currentWasmHash: r.current_wasm_hash,
      factory: r.factory,
      label: r.label,
      instanceCount: Number(r.instance_count),
      paused: Boolean(r.paused),
      updatedAt: r.updated_at.toISOString(),
    }));
  }

  async getFleet(governor: string, tag: string): Promise<IndexedFleet | null> {
    const fleets = await this.listFleets(governor);
    return fleets.find((f) => f.tag === tag) ?? null;
  }

  async listFleetInstances(governor: string, tag: string): Promise<string[]> {
    const res = await this.pool.query<{ instance_address: string }>(
      `SELECT instance_address FROM fleet_instances
       WHERE governor = $1 AND tag = $2
       ORDER BY registered_at ASC`,
      [governor, tag]
    );
    return res.rows.map((r) => r.instance_address);
  }

  async listProposals(filters?: {
    governor?: string;
    tag?: string;
    status?: string;
  }): Promise<IndexedProposal[]> {
    const clauses: string[] = [];
    const params: unknown[] = [];

    if (filters?.governor) {
      params.push(filters.governor);
      clauses.push(`governor = $${params.length}`);
    }
    if (filters?.tag) {
      params.push(filters.tag);
      clauses.push(`tag = $${params.length}`);
    }
    if (filters?.status) {
      params.push(filters.status);
      clauses.push(`status = $${params.length}`);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const res = await this.pool.query<{
      governor: string;
      proposal_id: string;
      tag: string;
      proposer: string;
      new_wasm_hash: string;
      approvals: string[];
      timelock_secs: string;
      eta: string;
      status: ProposalStatus;
      metadata_uri: string;
      created_at: string;
      veto_reason: string | null;
      updated_at: Date;
    }>(
      `SELECT * FROM proposals ${where} ORDER BY proposal_id DESC`,
      params
    );

    return res.rows.map((r) => ({
      governor: r.governor,
      id: r.proposal_id,
      tag: r.tag,
      proposer: r.proposer,
      newWasmHash: r.new_wasm_hash,
      approvals: r.approvals,
      timelockSecs: r.timelock_secs,
      eta: r.eta,
      status: r.status,
      metadataUri: r.metadata_uri,
      createdAt: r.created_at,
      vetoReason: r.veto_reason,
      updatedAt: r.updated_at.toISOString(),
    }));
  }

  async getProposal(
    governor: string,
    proposalId: string
  ): Promise<IndexedProposal | null> {
    const res = await this.pool.query<{
      governor: string;
      proposal_id: string;
      tag: string;
      proposer: string;
      new_wasm_hash: string;
      approvals: string[];
      timelock_secs: string;
      eta: string;
      status: ProposalStatus;
      metadata_uri: string;
      created_at: string;
      veto_reason: string | null;
      updated_at: Date;
    }>(
      "SELECT * FROM proposals WHERE governor = $1 AND proposal_id = $2",
      [governor, proposalId]
    );
    const r = res.rows[0];
    if (!r) return null;
    return {
      governor: r.governor,
      id: r.proposal_id,
      tag: r.tag,
      proposer: r.proposer,
      newWasmHash: r.new_wasm_hash,
      approvals: r.approvals,
      timelockSecs: r.timelock_secs,
      eta: r.eta,
      status: r.status,
      metadataUri: r.metadata_uri,
      createdAt: r.created_at,
      vetoReason: r.veto_reason,
      updatedAt: r.updated_at.toISOString(),
    };
  }
}
