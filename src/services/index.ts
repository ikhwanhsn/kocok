/**
 * Service implementations.
 * Set NEXT_PUBLIC_DEMO_MODE=true to force mocks (local UI demos only).
 */
const demo = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

export type {
  ArisanService,
  CreateArisanInput,
  ChainActionResult,
} from "./arisan/arisan.interface";
export type { PaymentService } from "./payments/payment.interface";
export type { AuthService } from "./auth/auth.interface";
export type {
  BlockchainService,
  ChainTxResult,
} from "./blockchain/blockchain.interface";

import { arisanMockService } from "./arisan/arisan.mock";
import { arisanApiService } from "./arisan/arisan.api";
import { paymentMockService } from "./payments/payment.mock";
import { paymentApiService } from "./payments/payment.api";
import { authMockService } from "./auth/auth.mock";
import { authApiService } from "./auth/auth.api";
import { blockchainMockService } from "./blockchain/blockchain.mock";
import {
  blockchainApiService,
  getActiveWalletSigner,
  setActiveWalletSigner,
} from "./blockchain/blockchain.api";

export const arisanService = demo ? arisanMockService : arisanApiService;
export const paymentService = demo ? paymentMockService : paymentApiService;
export const authService = demo ? authMockService : authApiService;
export const blockchainService = demo
  ? blockchainMockService
  : blockchainApiService;

export { getActiveWalletSigner, setActiveWalletSigner };
