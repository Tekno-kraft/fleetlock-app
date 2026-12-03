import {
  getAddress,
  isConnected,
  requestAccess,
  signTransaction,
} from "@stellar/freighter-api";
import { SorobanRpcClient, type WalletSigner } from "@fleetlock/sdk";

export function getStellarRpcConfig(): {
  rpcUrl: string;
  networkPassphrase: string;
} {
  const rpcUrl = process.env.NEXT_PUBLIC_STELLAR_RPC_URL;
  const networkPassphrase = process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE;
  if (!rpcUrl || !networkPassphrase) {
    throw new Error(
      "NEXT_PUBLIC_STELLAR_RPC_URL and NEXT_PUBLIC_NETWORK_PASSPHRASE must be configured"
    );
  }
  return { rpcUrl, networkPassphrase };
}

export function createBrowserRpcClient(): SorobanRpcClient {
  return new SorobanRpcClient(getStellarRpcConfig());
}

export async function connectFreighter(): Promise<string> {
  const conn = await isConnected();
  if (conn.error) {
    throw new Error(conn.error);
  }
  if (!conn.isConnected) {
    throw new Error(
      "Freighter wallet extension is not installed or not connected"
    );
  }

  const access = await requestAccess();
  if (access.error) {
    throw new Error(access.error);
  }
  if (!access.address) {
    throw new Error("Freighter did not return an address");
  }
  return access.address;
}

export async function getConnectedAddress(): Promise<string | null> {
  const conn = await isConnected();
  if (!conn.isConnected || conn.error) return null;
  const addr = await getAddress();
  if (addr.error || !addr.address) return null;
  return addr.address;
}

export function createFreighterSigner(publicKey: string): WalletSigner {
  return {
    publicKey,
    signTransaction: async (xdr: string, networkPassphrase: string) => {
      const signed = await signTransaction(xdr, {
        networkPassphrase,
        address: publicKey,
      });
      if (signed.error) {
        throw new Error(signed.error);
      }
      if (!signed.signedTxXdr) {
        throw new Error("Freighter returned an empty signed XDR");
      }
      return signed.signedTxXdr;
    },
  };
}
