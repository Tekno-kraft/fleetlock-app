import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { DatabaseClient } from "../db/client.js";

const ListProposalsQuerySchema = z.object({
  governor: z.string().min(1).optional(),
  tag: z.string().min(1).optional(),
  status: z.enum(["Pending", "Queued", "Executed", "Vetoed"]).optional(),
});

const ProposalParamsSchema = z.object({
  governor: z.string().min(1),
  id: z.string().regex(/^\d+$/, "Proposal ID must be a non-negative integer"),
});

export function registerProposalRoutes(
  app: FastifyInstance,
  db: DatabaseClient
): void {
  app.get("/proposals", async (req, reply) => {
    const parsed = ListProposalsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: "Invalid query parameters", details: parsed.error.flatten() });
    }
    const proposals = await db.listProposals(parsed.data);
    return reply.send({ proposals });
  });

  app.get("/proposals/:governor/:id", async (req, reply) => {
    const parsed = ProposalParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: "Invalid route parameters", details: parsed.error.flatten() });
    }
    const { governor, id } = parsed.data;
    const proposal = await db.getProposal(governor, id);
    if (!proposal) {
      return reply.code(404).send({ error: "Proposal not found" });
    }
    const governorConfig = await db.getGovernor(governor);
    return reply.send({ proposal, governorConfig });
  });
}
