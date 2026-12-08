"use client";

import Link from "next/link";
import { ArrowUpRight, Layers, PauseCircle, CheckCircle2 } from "lucide-react";
import type { ApiFleet } from "@/lib/api";

function shortId(value: string, head = 6, tail = 6): string {
  if (value.length <= head + tail + 2) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

export function FleetTable({
  fleets,
  emptyMessage = "No fleets indexed yet. Ensure the FleetLock indexer is running and synced.",
}: {
  fleets: ApiFleet[];
  emptyMessage?: string;
}) {
  if (fleets.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-10 text-center text-sm text-slate-400">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 bg-slate-900 text-xs uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-5 py-3.5">Fleet Tag</th>
              <th className="px-5 py-3.5">Label</th>
              <th className="px-5 py-3.5">Governor</th>
              <th className="px-5 py-3.5">WASM Hash</th>
              <th className="px-5 py-3.5">Instances</th>
              <th className="px-5 py-3.5">Status</th>
              <th className="px-5 py-3.5 text-right">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {fleets.map((fleet) => (
              <tr
                key={`${fleet.governor}:${fleet.tag}`}
                className="transition hover:bg-slate-800/40"
              >
                <td className="px-5 py-4 font-mono font-medium text-indigo-300">
                  {fleet.tag}
                </td>
                <td className="px-5 py-4 text-slate-200">{fleet.label}</td>
                <td className="px-5 py-4 font-mono text-xs text-slate-400">
                  {shortId(fleet.governor)}
                </td>
                <td className="px-5 py-4 font-mono text-xs text-slate-400">
                  {shortId(fleet.currentWasmHash, 8, 8)}
                </td>
                <td className="px-5 py-4">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200">
                    <Layers className="h-3.5 w-3.5 text-indigo-400" />
                    {fleet.instanceCount}
                  </span>
                </td>
                <td className="px-5 py-4">
                  {fleet.paused ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-400">
                      <PauseCircle className="h-3.5 w-3.5" />
                      Paused
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Active
                    </span>
                  )}
                </td>
                <td className="px-5 py-4 text-right">
                  <Link
                    href={`/fleets/${encodeURIComponent(
                      fleet.governor
                    )}/${encodeURIComponent(fleet.tag)}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-indigo-500 hover:text-white"
                  >
                    Details
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
