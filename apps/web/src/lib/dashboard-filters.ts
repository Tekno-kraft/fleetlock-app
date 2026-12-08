import type { ApiFleet, ApiProposal } from "@/lib/api";

export type FleetStatusFilter = "All" | "Active" | "Paused";
export type ProposalStatusFilter = "All" | ApiProposal["status"];

export function filterFleet(
  items: readonly ApiFleet[],
  query: string,
  status: FleetStatusFilter
): ApiFleet[] {
  const normalizedQuery = query.trim().toLowerCase();

  return items.filter((fleet) => {
    const matchesStatus =
      status === "All" ||
      (status === "Paused" ? fleet.paused : !fleet.paused);
    const matchesQuery =
      normalizedQuery.length === 0 ||
      [fleet.tag, fleet.label, fleet.governor].some((value) =>
        value.toLowerCase().includes(normalizedQuery)
      );

    return matchesStatus && matchesQuery;
  });
}

export function filterProposals(
  items: readonly ApiProposal[],
  status: ProposalStatusFilter
): ApiProposal[] {
  return status === "All"
    ? [...items]
    : items.filter((proposal) => proposal.status === status);
}
