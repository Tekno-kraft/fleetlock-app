import { filterFleet, filterProposals } from "../src/lib/dashboard-filters.ts";

const fleets = [
  {
    governor: "GOVERNOR-ALPHA",
    tag: "vault-v1",
    label: "Primary Vault",
    paused: false,
  },
  {
    governor: "GOVERNOR-BETA",
    tag: "token-v2",
    label: "Token Fleet",
    paused: true,
  },
];

const proposals = [
  { id: "1", status: "Pending" },
  { id: "2", status: "Queued" },
  { id: "3", status: "Executed" },
  { id: "4", status: "Vetoed" },
];

describe("filterFleet", () => {
  it("matches tag, label, and governor ID case-insensitively", () => {
    expect(filterFleet(fleets, " VAULT-V1 ", "All")).toEqual([fleets[0]]);
    expect(filterFleet(fleets, "token fleet", "All")).toEqual([fleets[1]]);
    expect(filterFleet(fleets, "governor-beta", "All")).toEqual([fleets[1]]);
  });

  it("filters by active and paused status", () => {
    expect(filterFleet(fleets, "", "Active")).toEqual([fleets[0]]);
    expect(filterFleet(fleets, "", "Paused")).toEqual([fleets[1]]);
  });

  it("combines the search and status filters", () => {
    expect(filterFleet(fleets, "vault", "Paused")).toEqual([]);
  });
});

describe("filterProposals", () => {
  it("returns all proposals or only the selected status", () => {
    expect(filterProposals(proposals, "All")).toEqual(proposals);
    expect(filterProposals(proposals, "Queued")).toEqual([proposals[1]]);
  });
});
