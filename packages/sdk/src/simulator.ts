import { scValToNative, xdr } from "@stellar/stellar-sdk";
import { FleetRegistryClient } from "./registry.js";
import { SorobanRpcClient } from "./rpc.js";
import type {
  DemoVaultState,
  FleetSimulationReport,
  InstanceSimulationResult,
} from "./types.js";

export class FleetSimulator {
  constructor(
    private readonly rpc: SorobanRpcClient,
    private readonly registry: FleetRegistryClient
  ) {}

  async simulateInstance(
    instance: string,
    method = "version",
    args: xdr.ScVal[] = [],
    sourcePublicKey?: string
  ): Promise<InstanceSimulationResult> {
    try {
      const sim = await this.rpc.simulateRead(
        instance,
        method,
        args,
        sourcePublicKey
      );
      const returnValue = sim.result
        ? scValToNative(sim.result.retval)
        : undefined;

      return {
        instance,
        method,
        success: true,
        minResourceFee: sim.minResourceFee,
        returnValue,
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unknown simulation error";
      return {
        instance,
        method,
        success: false,
        error: message,
      };
    }
  }

  async simulateFleet(
    governor: string,
    tag: string,
    method = "version",
    args: xdr.ScVal[] = [],
    sourcePublicKey?: string
  ): Promise<FleetSimulationReport> {
    const instances = await this.registry.listInstances(governor, tag);
    const results = await Promise.all(
      instances.map((instance) =>
        this.simulateInstance(instance, method, args, sourcePublicKey)
      )
    );
    const passedCount = results.filter((r) => r.success).length;
    return {
      governor,
      tag,
      totalInstances: results.length,
      passedCount,
      failedCount: results.length - passedCount,
      results,
    };
  }

  async readDemoVaultState(instance: string): Promise<DemoVaultState> {
    const tuple = await this.rpc.readContract<[string, bigint | number, number]>(
      instance,
      "get_state",
      []
    );
    return {
      owner: tuple[0],
      counter: BigInt(tuple[1]),
      version: Number(tuple[2]),
    };
  }
}
