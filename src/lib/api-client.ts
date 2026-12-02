import { LINK_EXTERNAL_WALLET_MESSAGE } from "@/lib/link-external-wallet";
import { translateServerText } from "@/i18n/server-messages";

export type ApiEnvelope<T> = {
  data: T | null;
  error: { code: string; message: string; details?: unknown } | null;
  meta?: Record<string, unknown>;
};

export class ApiClientError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(message: string, code: string, status: number, details?: unknown) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

type ApiFetchOptions = {
  /** Internal: already retried after linking an external wallet. */
  _linkedWalletRetry?: boolean;
};

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
  options?: ApiFetchOptions
): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    credentials: "include",
  });

  const json = (await res.json()) as ApiEnvelope<T>;
  if (!res.ok || json.error) {
    const message = json.error?.message ?? "Permintaan gagal";
    if (
      res.status === 400 &&
      message === LINK_EXTERNAL_WALLET_MESSAGE &&
      !options?._linkedWalletRetry
    ) {
      const { requireProgramSigner } = await import(
        "@/lib/solana/require-program-signer"
      );
      await requireProgramSigner();
      return apiFetch<T>(path, init, { _linkedWalletRetry: true });
    }

    throw new ApiClientError(
      translateServerText(message),
      json.error?.code ?? "INTERNAL",
      res.status,
      json.error?.details
    );
  }
  return json.data as T;
}
