import type { FastifyInstance } from "fastify";
import type { DatabaseClient } from "../db/client.js";

export function registerHealthRoutes(
  app: FastifyInstance,
  db: DatabaseClient,
  pollIntervalMs: number
): void {
  app.get("/health", async (_req, reply) => {
    try {
      const ok = await db.ping();
      if (!ok) {
        return reply.code(503).send({ status: "degraded", db: "disconnected" });
      }
      const lastSyncedLedger = await db.getCursor("soroban_events");
      return reply.send({
        status: "ok",
        db: "connected",
        lastSyncedLedger,
        pollIntervalMs,
      });
    } catch {
      return reply.code(503).send({ status: "degraded", db: "disconnected" });
    }
  });
}
