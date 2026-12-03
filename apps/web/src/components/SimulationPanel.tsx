"use client";

import { useState } from "react";
import type { FleetSimulationReport } from "@fleetlock/sdk";
import { Activity, CheckCircle2, XCircle, Play } from "lucide-react";
import { simulateFleetApi } from "@/lib/api";

export function SimulationPanel({
  governor,
  tag,
}: {
  governor: string;
  tag: string;
}) {
  const [method, setMethod] = useState("version");
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<FleetSimulationReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSimulate = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await simulateFleetApi(
        governor,
        tag,
        method.trim() || "version"
      );
      setReport(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-indigo-400" />
          <h3 className="text-lg font-semibold text-white">
            Pre-Upgrade Fleet Simulation
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            placeholder="Method (e.g. version)"
            className="w-40 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void handleSimulate()}
            disabled={running}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {running ? "Simulating…" : "Run Simulation"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {report && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
            <span>Total: {report.totalInstances}</span>
            <span className="text-emerald-400">
              Passed: {report.passedCount}
            </span>
            <span className="text-rose-400">Failed: {report.failedCount}</span>
          </div>

          <div className="divide-y divide-slate-800 rounded-lg border border-slate-800 bg-slate-950">
            {report.results.map((r) => (
              <div
                key={r.instance}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2">
                  {r.success ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <XCircle className="h-4 w-4 text-rose-400" />
                  )}
                  <span className="font-mono text-slate-200">{r.instance}</span>
                </div>
                <div className="font-mono text-slate-400">
                  {r.success
                    ? `fee=${r.minResourceFee ?? "n/a"} · result=${String(
                        r.returnValue ?? "void"
                      )}`
                    : r.error ?? "Simulation failed"}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
