"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FleetGovernorClient } from "@fleetlock/sdk";
import {
  ArrowLeft,
  Layers,
  RefreshCw,
  AlertTriangle,
  Rocket,
  PauseCircle,
  PlayCircle,
} from "lucide-react";
import { ProposeUpgradeModal } from "@/components/ProposeUpgradeModal";
import { SimulationPanel } from "@/components/SimulationPanel";
import { useWallet } from "@/components/WalletConnect";
import {
  getFleetDetail,
  listProposals,
  type ApiFleet,
  type ApiGovernorConfig,
  type ApiProposal,
} from "@/lib/api";
import { createBrowserRpcClient, createFreighterSigner } from "@/lib/wallet";

export default function FleetDetailPage({
  params,
}: {
  params: Promise<{ governor: string; tag: string }>;
}) {
  const { governor: rawGov, tag: rawTag } = use(params);
  const governor = decodeURIComponent(rawGov);
  const tag = decodeURIComponent(rawTag);

  const { address } = useWallet();
  const [fleet, setFleet] = useState<ApiFleet | null>(null);
  const [instances, setInstances] = useState<string[]>([]);
  const [governorConfig, setGovernorConfig] =
    useState<ApiGovernorConfig | null>(null);
  const [proposals, setProposals] = useState<ApiProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [pauseBusy, setPauseBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [detail, props] = await Promise.all([
        getFleetDetail(governor, tag),
        listProposals({ governor, tag }),
      ]);
      setFleet(detail.fleet);
      setInstances(detail.instances);
      setGovernorConfig(detail.governorConfig);
      setProposals(props);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load fleet details"
      );
    } finally {
      setLoading(false);
    }
  }, [governor, tag]);

  useEffect(() => {
    void load();
  }, [load]);

  const isGuardian =
    Boolean(address) && governorConfig?.guardian === address;

  const handleTogglePause = async () => {
    if (!address || !fleet) return;
    setPauseBusy(true);
    setError(null);
    try {
      const rpc = createBrowserRpcClient();
      const gov = new FleetGovernorClient(rpc, governor);
      const signer = createFreighterSigner(address);
      await gov.setPaused(signer, !fleet.paused);
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update pause state"
      );
    } finally {
      setPauseBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to overview
          </Link>
          <h1 className="text-2xl font-bold text-white">
            Fleet: <span className="font-mono text-indigo-300">{tag}</span>
          </h1>
          <p className="font-mono text-xs text-slate-400">
            Governor: {governor}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {fleet && isGuardian && (
            <button
              type="button"
              onClick={() => void handleTogglePause()}
              disabled={pauseBusy}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium text-white transition disabled:opacity-50 ${
                fleet.paused
                  ? "bg-emerald-600 hover:bg-emerald-500"
                  : "bg-rose-600 hover:bg-rose-500"
              }`}
            >
              {fleet.paused ? (
                <>
                  <PlayCircle className="h-4 w-4" />
                  {pauseBusy ? "Unpausing…" : "Unpause Governor"}
                </>
              ) : (
                <>
                  <PauseCircle className="h-4 w-4" />
                  {pauseBusy ? "Pausing…" : "Emergency Pause"}
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
          >
            <Rocket className="h-4 w-4" />
            Propose Upgrade
          </button>

          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {fleet && (
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-6 md:grid-cols-2">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">
              Label
            </p>
            <p className="mt-1 text-base font-medium text-white">
              {fleet.label}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">
              Current WASM Hash
            </p>
            <p className="mt-1 break-all font-mono text-xs text-slate-200">
              {fleet.currentWasmHash}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">
              Factory Contract
            </p>
            <p className="mt-1 break-all font-mono text-xs text-slate-300">
              {fleet.factory ?? "None configured"}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">
              Governor Threshold & Timelock
            </p>
            <p className="mt-1 text-sm text-slate-200">
              {governorConfig
                ? `${governorConfig.threshold}/${governorConfig.signers.length} signers · min ${governorConfig.minTimelockSecs}s`
                : "Not indexed"}
            </p>
          </div>
        </div>
      )}

      <SimulationPanel governor={governor} tag={tag} />

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-indigo-400" />
          <h2 className="text-lg font-semibold text-white">
            Registered Instances ({instances.length})
          </h2>
        </div>

        {instances.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
            No contract instances registered under this fleet tag.
          </div>
        ) : (
          <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-900/60">
            {instances.map((addr, idx) => (
              <div
                key={addr}
                className="flex items-center justify-between px-5 py-3.5 text-sm"
              >
                <span className="font-mono text-xs text-slate-400">
                  #{idx}
                </span>
                <span className="font-mono text-slate-200">{addr}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">
          Upgrade Proposals ({proposals.length})
        </h2>
        {proposals.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
            No upgrade proposals for this fleet yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {proposals.map((p) => (
              <Link
                key={p.id}
                href={`/proposals/${encodeURIComponent(
                  p.governor
                )}/${encodeURIComponent(p.id)}`}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-4 hover:border-indigo-500/60"
              >
                <div>
                  <p className="font-mono text-sm font-semibold text-white">
                    Proposal #{p.id}
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-400">
                    {p.newWasmHash.slice(0, 16)}…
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

      <ProposeUpgradeModal
        governor={governor}
        tag={tag}
        minTimelockSecs={governorConfig?.minTimelockSecs ?? "3600"}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmitted={() => void load()}
      />
    </div>
  );
}
