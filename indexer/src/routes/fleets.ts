import type { FleetSimulator } from "@fleetlock/sdk";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { DatabaseClient } from "../db/client.js";

const ListFleetsQuerySchema = z.object({
  governor: z.string().min(1).optional(),
});

const FleetParamsSchema = z.object({
  governor: z.string().min(1),
  tag: z.string().min(1),
});

const SimulateBodySchema = z
  .object({
    method: z.string().min(1).default("version"),
  })
  .optional();

export function registerFleetRoutes(
  app: FastifyInstance,
  db: DatabaseClient,
  simulator: FleetSimulator
): void {
  app.get("/fleets", async (req, reply) => {
    const parsed = ListFleetsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: "Invalid query parameters", details: parsed.error.flatten() });
    }
    const fleets = await db.listFleets(parsed.data.governor);
    return reply.send({ fleets });
  });

  app.get("/fleets/:governor/:tag", async (req, reply) => {
    const parsed = FleetParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: "Invalid route parameters", details: parsed.error.flatten() });
    }
    const { governor, tag } = parsed.data;
    const fleet = await db.getFleet(governor, tag);
    if (!fleet) {
      return reply.code(404).send({ error: "Fleet not found" });
    }
    const [instances, governorConfig] = await Promise.all([
      db.listFleetInstances(governor, tag),
      db.getGovernor(governor),
    ]);
    return reply.send({ fleet, instances, governorConfig });
  });

  app.post("/fleets/:governor/:tag/simulate", async (req, reply) => {
    const paramsParsed = FleetParamsSchema.safeParse(req.params);
    if (!paramsParsed.success) {
      return reply
        .code(400)
        .send({ error: "Invalid route parameters", details: paramsParsed.error.flatten() });
    }
    const bodyParsed = SimulateBodySchema.safeParse(req.body);
    if (!bodyParsed.success) {
      return reply
        .code(400)
        .send({ error: "Invalid request body", details: bodyParsed.error.flatten() });
    }

    const { governor, tag } = paramsParsed.data;
    const method = bodyParsed.data?.method ?? "version";
    const report = await simulator.simulateFleet(governor, tag, method);
    return reply.send(report);
  });
}
