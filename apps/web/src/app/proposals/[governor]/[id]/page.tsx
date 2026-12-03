"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import { ProposalCard } from "@/components/ProposalCard";
import { SimulationPanel } from "@/components/SimulationPanel";
import {
  getProposalDetail,
  type ApiGovernorConfig,
  type ApiProposal,
} from "@/lib/api";

export default function ProposalDetailPage({
  params,
}: {
  params: Promise<{ governor: string; id: string }>;
}) {
  const { governor: rawGov, id: rawId } = use(params);
  const governor = decodeURIComponent(rawGov);
  const id = decodeURIComponent(rawId);

  const [proposal, setProposal] = useState<ApiProposal | null>(null);
  const [governorConfig, setGovernorConfig] =
    useState<ApiGovernorConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const detail = await getProposalDetail(governor, id);
      setProposal(detail.proposal);
      setGovernorConfig(detail.governorConfig);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load proposal");
    } finally {
      setLoading(false);
    }
  }, [governor, id]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to overview
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-white">
          Upgrade Proposal #{id}
        </h1>
        <p className="font-mono text-xs text-slate-400">Governor: {governor}</p>
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {loading && !proposal && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
          Loading proposal details…
        </div>
      )}

      {proposal && (
        <>
          <ProposalCard
            proposal={proposal}
            governorConfig={governorConfig}
            onUpdated={() => void load()}
          />
          <SimulationPanel governor={proposal.governor} tag={proposal.tag} />
        </>
      )}
    </div>
  );
}
