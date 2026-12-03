"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { Wallet, LogOut, AlertCircle } from "lucide-react";
import { connectFreighter, getConnectedAddress } from "@/lib/wallet";

interface WalletContextValue {
  address: string | null;
  connecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
}

const WalletContext = createContext<WalletContextValue>({
  address: null,
  connecting: false,
  error: null,
  connect: async () => {},
  disconnect: () => {},
});

export function useWallet(): WalletContextValue {
  return useContext(WalletContext);
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getConnectedAddress().then((addr) => {
      if (addr) setAddress(addr);
    });
  }, []);

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const addr = await connectFreighter();
      setAddress(addr);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect wallet");
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    setAddress(null);
    setError(null);
  }, []);

  return (
    <WalletContext.Provider
      value={{ address, connecting, error, connect, disconnect }}
    >
      {children}
    </WalletContext.Provider>
  );
}

function truncateAddress(addr: string): string {
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-6)}`;
}

export function WalletConnect() {
  const { address, connecting, error, connect, disconnect } = useWallet();

  return (
    <div className="flex items-center gap-3">
      {error && (
        <span className="flex items-center gap-1 text-xs text-rose-400">
          <AlertCircle className="h-3.5 w-3.5" />
          {error}
        </span>
      )}
      {address ? (
        <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span className="font-mono text-slate-200">
            {truncateAddress(address)}
          </span>
          <button
            type="button"
            onClick={disconnect}
            title="Disconnect wallet"
            className="ml-1 text-slate-400 transition hover:text-slate-200"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void connect()}
          disabled={connecting}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
        >
          <Wallet className="h-4 w-4" />
          {connecting ? "Connecting…" : "Connect Freighter"}
        </button>
      )}
    </div>
  );
}
