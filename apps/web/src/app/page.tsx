"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  RefreshCw,
  AlertTriangle,
  Clock,
  Boxes,
  ShieldAlert,
  Search,
  X,
} from "lucide-react";
import { FleetTable } from "@/components/FleetTable";
import {
  listFleets,
  listProposals,
  type ApiFleet,
  type ApiProposal,
} from "@/lib/api";
import {
  filterFleet,
  filterProposals,
  type FleetStatusFilter,
  type ProposalStatusFilter,
} from "@/lib/dashboard-filters";

const FLEET_STATUS_FILTERS: FleetStatusFilter[] = [
  "All",
  "Active",
  "Paused",
];
const PROPOSAL_STATUS_FILTERS: ProposalStatusFilter[] = [
  "All",
  "Pending",
  "Queued",
  "Executed",
  "Vetoed",
];

export default function DashboardPage() {
  const [fleets, setFleets] = useState<ApiFleet[]>([]);
  const [proposals, setProposals] = useState<ApiProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fleetSearch, setFleetSearch] = useState("");
  const [fleetStatus, setFleetStatus] = useState<FleetStatusFilter>("All");
  const [proposalStatus, setProposalStatus] =
    useState<ProposalStatusFilter>("All");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [fleetsRes, proposalsRes] = await Promise.all([
        listFleets(),
        listProposals(),
      ]);
      setFleets(fleetsRes);
      setProposals(proposalsRes);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load indexer data"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totalInstances = fleets.reduce((acc, f) => acc + f.instanceCount, 0);
  const activeProposals = proposals.filter(
    (p) => p.status === "Pending" || p.status === "Queued"
  ).length;
  const pausedCount = fleets.filter((f) => f.paused).length;
  const filteredFleets = filterFleet(fleets, fleetSearch, fleetStatus);
  const filteredProposals = filterProposals(proposals, proposalStatus);
  const visibleProposals = filteredProposals.slice(0, 6);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Fleet Governance Overview
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Monitor registered Soroban contract fleets, timelocked upgrade
            proposals, and live instance health.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
            <span>Registered Fleets</span>
            <Boxes className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-2 text-3xl font-semibold text-white">
            {fleets.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {totalInstances} total tracked instances
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
            <span>Active Proposals</span>
            <Clock className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-3xl font-semibold text-white">
            {activeProposals}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {proposals.length} total historical proposals
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
            <span>Paused Fleets</span>
            <ShieldAlert className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-2 text-3xl font-semibold text-white">
            {pausedCount}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Guardian circuit-breaker state
          </p>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-white">Fleets</h2>
          <p className="text-sm text-slate-400" aria-live="polite">
            Showing {filteredFleets.length} of {fleets.length} fleets
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <label htmlFor="fleet-search" className="sr-only">
              Search fleets by tag, label, or governor ID
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            />
            <input
              id="fleet-search"
              type="search"
              value={fleetSearch}
              onChange={(event) => setFleetSearch(event.target.value)}
              placeholder="Search fleets..."
              className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2 pl-9 pr-10 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            {fleetSearch && (
              <button
                type="button"
                onClick={() => setFleetSearch("")}
                aria-label="Clear fleet search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
          </div>
          <div
            role="group"
            aria-label="Filter fleets by status"
            className="inline-flex w-fit rounded-lg border border-slate-700 bg-slate-900 p-1"
          >
            {FLEET_STATUS_FILTERS.map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={fleetStatus === status}
                onClick={() => setFleetStatus(status)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                  fleetStatus === status
                    ? "bg-indigo-500/20 text-indigo-200"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
        <FleetTable
          fleets={filteredFleets}
          emptyMessage={
            fleets.length === 0
              ? "No fleets indexed yet. Ensure the FleetLock indexer is running and synced."
              : "No results match the current search and filters."
          }
        />
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-white">Recent Proposals</h2>
          <p className="text-sm text-slate-400" aria-live="polite">
            Showing {visibleProposals.length} of {filteredProposals.length}{" "}
            matching proposals
          </p>
        </div>
        <div
          role="group"
          aria-label="Filter proposals by status"
          className="inline-flex flex-wrap gap-1 rounded-lg border border-slate-700 bg-slate-900 p-1"
        >
          {PROPOSAL_STATUS_FILTERS.map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={proposalStatus === status}
              onClick={() => setProposalStatus(status)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                proposalStatus === status
                  ? "bg-indigo-500/20 text-indigo-200"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
        {proposals.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
            No upgrade proposals found.
          </div>
        ) : filteredProposals.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
            No results match this status.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibleProposals.map((p) => (
              <Link
                key={`${p.governor}:${p.id}`}
                href={`/proposals/${encodeURIComponent(
                  p.governor
                )}/${encodeURIComponent(p.id)}`}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-4 transition hover:border-indigo-500/60"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-white">
                      #{p.id}
                    </span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-indigo-300">
                      {p.tag}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-400">
                    WASM: {p.newWasmHash.slice(0, 12)}…
                  </p>
                </div>
                <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200">
                  {p.status}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
