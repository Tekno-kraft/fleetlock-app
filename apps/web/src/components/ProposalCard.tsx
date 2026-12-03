"use client";

import { useEffect, useState } from "react";
import { FleetGovernorClient } from "@fleetlock/sdk";
import {
  CheckCircle2,
  Clock,
  Play,
  ShieldX,
  ThumbsUp,
  AlertCircle,
} from "lucide-react";
import type { ApiGovernorConfig, ApiProposal } from "@/lib/api";
import { createBrowserRpcClient, createFreighterSigner } from "@/lib/wallet";
import { useWallet } from "./WalletConnect";

function formatRemaining(etaSeconds: number, nowSeconds: number): string {
  const diff = etaSeconds - nowSeconds;
  if (diff <= 0) return "Timelock elapsed — ready to execute";
  const hrs = Math.floor(diff / 3600);
  const mins = Math.floor((diff % 3600) / 60);
  const secs = diff % 60;
  return `${hrs}h ${mins}m ${secs}s remaining`;
}

const STATUS_STYLES: Record<ApiProposal["status"], string> = {
  Pending: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  Queued: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  Executed: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Vetoed: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

export function ProposalCard({
  proposal,
  governorConfig,
  onUpdated,
}: {
  proposal: ApiProposal;
  governorConfig: ApiGovernorConfig | null;
  onUpdated: () => void;
}) {
  const { address } = useWallet();
  const [nowSecs, setNowSecs] = useState(() => Math.floor(Date.now() / 1000));
  const [vetoReason, setVetoReason] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [txMessage, setTxMessage] = useState<string | null>(null);
  const [txError, setTxError] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => {
      setNowSecs(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const etaNum = Number(proposal.eta);
  const canExecute =
    proposal.status === "Queued" && etaNum > 0 && nowSecs >= etaNum;
  const isGuardian =
    Boolean(address) && governorConfig?.guardian === address;
  const isSigner =
    Boolean(address) &&
    (governorConfig ? governorConfig.signers.includes(address as string) : true);
  const alreadyApproved =
    Boolean(address) && proposal.approvals.includes(address as string);

  const runAction = async (
    label: string,
    fn: (gov: FleetGovernorClient) => Promise<void>
  ) => {
    if (!address) {
      setTxError("Connect Freighter wallet first.");
      return;
    }
    setBusyAction(label);
    setTxError(null);
    setTxMessage(null);
    try {
      const rpc = createBrowserRpcClient();
      const gov = new FleetGovernorClient(rpc, proposal.governor);
      await fn(gov);
      setTxMessage(`${label} transaction confirmed on Soroban.`);
      onUpdated();
    } catch (err) {
      setTxError(err instanceof Error ? err.message : `${label} failed`);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6 rounded-xl border border-slate-800 bg-slate-900/60 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="font-mono text-xl font-bold text-white">
              Proposal #{proposal.id}
            </h2>
            <span
              className={`rounded-full border px-3 py-0.5 text-xs font-medium ${
                STATUS_STYLES[proposal.status]
              }`}
            >
              {proposal.status}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Target fleet:{" "}
            <span className="font-mono text-indigo-300">{proposal.tag}</span>
          </p>
        </div>

        {proposal.status === "Queued" && (
          <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-slate-200">
            <Clock className="h-4 w-4 text-indigo-400" />
            <span>{formatRemaining(etaNum, nowSecs)}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-400">
            New WASM Hash
          </p>
          <p className="mt-1 break-all font-mono text-xs text-slate-200">
            {proposal.newWasmHash}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-400">
            Proposer
          </p>
          <p className="mt-1 break-all font-mono text-xs text-slate-300">
            {proposal.proposer}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-400">
            Metadata URI
          </p>
          <p className="mt-1 break-all font-mono text-xs text-slate-300">
            {proposal.metadataUri || "—"}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-400">
            Approvals ({proposal.approvals.length}
            {governorConfig ? ` / ${governorConfig.threshold}` : ""})
          </p>
          <ul className="mt-1 space-y-1 font-mono text-xs text-slate-300">
            {proposal.approvals.map((a) => (
              <li key={a} className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span className="truncate">{a}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {proposal.vetoReason && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          <strong>Veto reason:</strong> {proposal.vetoReason}
        </div>
      )}

      {txMessage && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
          {txMessage}
        </div>
      )}
      {txError && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{txError}</span>
        </div>
      )}

      {(proposal.status === "Pending" || proposal.status === "Queued") && (
        <div className="space-y-4 border-t border-slate-800 pt-4">
          <div className="flex flex-wrap items-center gap-3">
            {proposal.status === "Pending" && (
              <button
                type="button"
                disabled={
                  !address || !isSigner || alreadyApproved || busyAction !== null
                }
                onClick={() =>
                  void runAction("Approve", async (gov) => {
                    const signer = createFreighterSigner(address as string);
                    await gov.approveUpgrade(signer, BigInt(proposal.id));
                  })
                }
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-40"
              >
                <ThumbsUp className="h-4 w-4" />
                {busyAction === "Approve"
                  ? "Approving…"
                  : alreadyApproved
                  ? "Already Approved"
                  : "Approve Upgrade"}
              </button>
            )}

            {proposal.status === "Queued" && (
              <button
                type="button"
                disabled={!address || !canExecute || busyAction !== null}
                onClick={() =>
                  void runAction("Execute", async (gov) => {
                    const signer = createFreighterSigner(address as string);
                    await gov.executeUpgrade(signer, BigInt(proposal.id));
                  })
                }
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-40"
              >
                <Play className="h-4 w-4" />
                {busyAction === "Execute" ? "Executing…" : "Execute Upgrade"}
              </button>
            )}
          </div>

          {isGuardian && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={vetoReason}
                onChange={(e) => setVetoReason(e.target.value)}
                placeholder="Guardian veto reason…"
                className="min-w-[240px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={!vetoReason.trim() || busyAction !== null}
                onClick={() =>
                  void runAction("Veto", async (gov) => {
                    const signer = createFreighterSigner(address as string);
                    await gov.vetoUpgrade(
                      signer,
                      BigInt(proposal.id),
                      vetoReason.trim()
                    );
                  })
                }
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-rose-500 disabled:opacity-40"
              >
                <ShieldX className="h-4 w-4" />
                {busyAction === "Veto" ? "Vetoing…" : "Guardian Veto"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
