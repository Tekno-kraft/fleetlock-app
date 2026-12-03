import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { WalletConnect, WalletProvider } from "@/components/WalletConnect";
import "./globals.css";

export const metadata: Metadata = {
  title: "FleetLock — Soroban Fleet Governance",
  description:
    "Operator dashboard for Stellar Soroban smart contract fleet upgrades, timelocks, and pre-upgrade simulations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
        <WalletProvider>
          <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
            <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
              <Link
                href="/"
                className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-white"
              >
                <ShieldCheck className="h-6 w-6 text-indigo-400" />
                <span>FleetLock</span>
              </Link>
              <WalletConnect />
            </div>
          </header>
          <main className="mx-auto max-w-7xl px-6 py-8">{children}</main>
        </WalletProvider>
      </body>
    </html>
  );
}
