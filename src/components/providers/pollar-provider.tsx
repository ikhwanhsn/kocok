"use client";

import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { PollarProvider as PollarSdkProvider } from "@pollar/react";
import { solanaWalletStandardAdapters } from "@pollar/solana-wallet-standard-adapter";

const PollarMountedContext = createContext(false);

const emptySubscribe = () => () => {};

/** True only after PollarSdkProvider is mounted on the client. */
export function usePollarMounted(): boolean {
  return useContext(PollarMountedContext);
}

/**
 * Wraps routes that need Pollar. Renders children immediately; mounts the SDK
 * only on the client so `@pollar/core` never calls `Date.now()` during
 * prerender (cacheComponents).
 * Docs: https://docs.pollar.xyz/docs/getting-started/quickstart
 */
export function PollarProvider({ children }: { children: ReactNode }) {
  const apiKey = process.env.NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY;
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const clientConfig = useMemo(() => {
    if (!apiKey || !mounted) return null;
    return {
      apiKey,
      walletAdapters: solanaWalletStandardAdapters(),
    };
  }, [apiKey, mounted]);

  if (!clientConfig) {
    return (
      <PollarMountedContext.Provider value={false}>
        {children}
      </PollarMountedContext.Provider>
    );
  }

  return (
    <PollarMountedContext.Provider value={true}>
      <PollarSdkProvider client={clientConfig}>{children}</PollarSdkProvider>
    </PollarMountedContext.Provider>
  );
}

export function isPollarConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY);
}
