"use client";

import { useState } from "react";
import { FleetGovernorClient } from "@fleetlock/sdk";
import { X, Rocket, AlertCircle } from "lucide-react";
import { z } from "zod";
import { createBrowserRpcClient, createFreighterSigner } from "@/lib/wallet";
import { useWallet } from "./WalletConnect";

const ProposeSchema = z.object({
  newWasmHash: z
    .string()
    .trim()
    .regex(/^(0x)?[0-9a-fA-F]{64}$/, "Must be a 64-character hex WASM hash"),
  timelockSecs: z.coerce
    .number()
    .int()
    .nonnegative("Timelock must be non-negative"),
  metadataUri: z.string().trim().min(1, "Metadata URI is required"),
});

export function ProposeUpgradeModal({
  governor,
  tag,
  minTimelockSecs,
  open,
  onClose,
  onSubmitted,
}: {
  governor: string;
  tag: string;
  minTimelockSecs: string;
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const { address } = useWallet();
  const [newWasmHash, setNewWasmHash] = useState("");
  const [timelockSecs, setTimelockSecs] = useState(minTimelockSecs || "3600");
  const [metadataUri, setMetadataUri] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!address) {
      setError("Please connect your Freighter wallet first.");
      return;
    }

    const parsed = ProposeSchema.safeParse({
      newWasmHash,
      timelockSecs,
      metadataUri,
    });
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setError(firstIssue?.message ?? "Invalid form input");
      return;
    }

    setSubmitting(true);
    try {
      const rpc = createBrowserRpcClient();
      const gov = new FleetGovernorClient(rpc, governor);
      const signer = createFreighterSigner(address);
      await gov.proposeUpgrade(
        signer,
        tag,
        parsed.data.newWasmHash,
        BigInt(parsed.data.timelockSecs),
        parsed.data.metadataUri
      );
      onSubmitted();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit upgrade proposal"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-lg font-semibold text-white">
              Propose Fleet Upgrade
            </h3>
            <p className="text-xs text-slate-400">
              Tag: <span className="font-mono text-indigo-300">{tag}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
              Target WASM Hash (32-byte hex)
            </label>
            <input
              type="text"
              value={newWasmHash}
              onChange={(e) => setNewWasmHash(e.target.value)}
              placeholder="64 hex characters…"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
              Timelock (seconds, min {minTimelockSecs}s)
            </label>
            <input
              type="number"
              min={Number(minTimelockSecs) || 0}
              value={timelockSecs}
              onChange={(e) => setTimelockSecs(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
              Metadata URI (IPFS / release notes)
            </label>
            <input
              type="text"
              value={metadataUri}
              onChange={(e) => setMetadataUri(e.target.value)}
              placeholder="ipfs://Qm..."
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              <Rocket className="h-4 w-4" />
              {submitting ? "Submitting…" : "Submit Proposal"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
