import {
  FleetGovernorClient,
  FleetRegistryClient,
  SorobanRpcClient,
} from "@fleetlock/sdk";
import type { Logger } from "pino";
import type { DatabaseClient } from "../db/client.js";
import { parseContractEvent, type ParsedSorobanEvent } from "./parser.js";

const CURSOR_ID = "soroban_events";

export interface PollerDeps {
  rpc: SorobanRpcClient;
  registry: FleetRegistryClient;
  db: DatabaseClient;
  logger: Logger;
  registryContractId: string;
  defaultGovernorId?: string;
  pollIntervalMs: number;
}

export class SorobanPoller {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private readonly knownGovernors = new Set<string>();

  constructor(private readonly deps: PollerDeps) {
    if (deps.defaultGovernorId) {
      this.knownGovernors.add(deps.defaultGovernorId);
    }
  }

  async syncInitialState(): Promise<void> {
    const { registry, db, rpc, logger } = this.deps;
    logger.info("Starting initial state sync from Soroban RPC");

    const fleets = await registry.listFleets();
    for (const fleet of fleets) {
      await db.upsertFleet(fleet);
      this.knownGovernors.add(fleet.governor);

      const instances = await registry.listInstances(fleet.governor, fleet.tag);
      for (const instance of instances) {
        await db.upsertFleetInstance(fleet.governor, fleet.tag, instance);
      }
    }

    for (const governorId of this.knownGovernors) {
      await this.syncGovernor(governorId);
    }

    logger.info(
      { fleetCount: fleets.length, governorCount: this.knownGovernors.size },
      "Initial state sync completed"
    );
  }

  private async syncGovernor(governorId: string): Promise<void> {
    const govClient = new FleetGovernorClient(this.deps.rpc, governorId);
    const [config, paused] = await Promise.all([
      govClient.getConfig(),
      govClient.isPaused(),
    ]);
    await this.deps.db.upsertGovernor(governorId, config, paused);

    for (let id = 1n; ; id++) {
      const proposal = await govClient.getProposal(id);
      if (!proposal) break;
      await this.deps.db.upsertProposal(governorId, proposal);
    }
  }

  async pollOnce(): Promise<number> {
    const { rpc, db, logger, registryContractId } = this.deps;
    const server = rpc.getServer();

    const latest = await server.getLatestLedger();
    let startLedger = await db.getCursor(CURSOR_ID);
    if (startLedger === null) {
      startLedger = Math.max(1, latest.sequence - 200);
    }

    if (startLedger > latest.sequence) {
      return 0;
    }

    const contractIds = [
      registryContractId,
      ...Array.from(this.knownGovernors),
    ];

    const response = await server.getEvents({
      startLedger,
      filters: [
        {
          type: "contract",
          contractIds,
        },
      ],
      limit: 100,
    });

    let processed = 0;
    for (const ev of response.events) {
      const parsed = parseContractEvent(ev);
      if (!parsed) continue;

      await db.insertEvent(
        parsed.ledger,
        parsed.txHash,
        parsed.contractId,
        parsed.kind,
        {
          topics: parsed.topics.map((t) =>
            typeof t === "bigint" ? t.toString() : t
          ),
          value:
            typeof parsed.value === "bigint"
              ? parsed.value.toString()
              : parsed.value,
        }
      );

      await this.applyEvent(parsed);
      processed++;
    }

    const nextLedger = Math.max(startLedger, response.latestLedger) + 1;
    await db.setCursor(CURSOR_ID, nextLedger);

    if (processed > 0) {
      logger.info({ processed, nextLedger }, "Processed Soroban events");
    }
    return processed;
  }

  private async applyEvent(ev: ParsedSorobanEvent): Promise<void> {
    const { registry, db, rpc } = this.deps;

    switch (ev.kind) {
      case "fleet_reg":
      case "fleet_sync":
      case "fleet_fac": {
        if (ev.governor && ev.tag) {
          this.knownGovernors.add(ev.governor);
          const fleet = await registry.getFleet(ev.governor, ev.tag);
          if (fleet) await db.upsertFleet(fleet);
        }
        break;
      }
      case "inst_reg": {
        if (ev.governor && ev.tag) {
          const instances = await registry.listInstances(ev.governor, ev.tag);
          for (const instance of instances) {
            await db.upsertFleetInstance(ev.governor, ev.tag, instance);
          }
        }
        break;
      }
      case "prop_new":
      case "prop_app":
      case "prop_veto":
      case "prop_exec": {
        if (ev.governor && ev.proposalId !== undefined) {
          this.knownGovernors.add(ev.governor);
          const gov = new FleetGovernorClient(rpc, ev.governor);
          const proposal = await gov.getProposal(ev.proposalId);
          if (proposal) {
            await db.upsertProposal(ev.governor, proposal, ev.reason);
          }
          if (ev.kind === "prop_exec" && ev.tag) {
            const fleet = await registry.getFleet(ev.governor, ev.tag);
            if (fleet) await db.upsertFleet(fleet);
          }
        }
        break;
      }
      case "paused": {
        if (ev.governor && ev.paused !== undefined) {
          await db.setGovernorPaused(ev.governor, ev.paused);
        }
        break;
      }
      case "tag_reg":
      case "tag_fac": {
        if (ev.governor && ev.tag) {
          const fleet = await registry.getFleet(ev.governor, ev.tag);
          if (fleet) await db.upsertFleet(fleet);
        }
        break;
      }
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    const tick = async (): Promise<void> => {
      if (!this.running) return;
      try {
        await this.pollOnce();
      } catch (err) {
        this.deps.logger.error({ err }, "Error during Soroban poll cycle");
      }
      if (this.running) {
        this.timer = setTimeout(() => {
          void tick();
        }, this.deps.pollIntervalMs);
      }
    };
    void tick();
  }

  stop(): void {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
