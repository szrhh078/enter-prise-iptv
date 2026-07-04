export type DonationMethodType =
  | "binance"
  | "bybit"
  | "usdt_trc20"
  | "usdt_erc20"
  | "btc"
  | "eth"
  | "paypal";

export interface DonationMethod {
  id: string;
  type: DonationMethodType;
  label: string; // e.g. "USDT (TRC20)"
  walletAddress?: string; // for crypto methods
  paypalLink?: string; // for PayPal
  qrCodeUrl?: string; // generated or uploaded QR, served from Firebase Storage
  description?: string;
  order: number;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}
