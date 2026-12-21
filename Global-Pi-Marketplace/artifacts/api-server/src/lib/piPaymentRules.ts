import type { PiPaymentDto } from "./piPlatform";

export const PI_SANDBOX_NETWORK = "Pi Testnet";
const PI_AMOUNT_SCALE = 100_000_000n;

export type PiOrderExpectation = {
  id: number;
  buyerPiUid: string;
  amountPi: number | string;
  paymentMemo: string;
  paymentId: string;
  network?: string;
};

export class PiPaymentValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PiPaymentValidationError";
  }
}

export function formatPiAmount(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new PiPaymentValidationError("Listing price is not payable.");
  }

  const formatted = amount.toFixed(8).replace(/(?:\.0+|(\.\d*?)0+)$/, "$1");
  if (formatted === "0" || formatted.length > 32) {
    throw new PiPaymentValidationError("Listing price is not payable.");
  }
  return formatted;
}

function amountInUnits(value: number | string): bigint | null {
  const normalized =
    typeof value === "number"
      ? Number.isFinite(value) && value >= 0
        ? value.toFixed(8)
        : ""
      : value.trim();

  if (!/^\d+(?:\.\d{1,8})?$/.test(normalized)) return null;
  const [whole = "0", fraction = ""] = normalized.split(".");
  try {
    return BigInt(whole) * PI_AMOUNT_SCALE + BigInt(fraction.padEnd(8, "0"));
  } catch {
    return null;
  }
}

export function validatePiPaymentForOrder(
  payment: PiPaymentDto,
  expected: PiOrderExpectation,
): void {
  const expectedAmount = amountInUnits(expected.amountPi);
  const actualAmount = amountInUnits(payment.amount);
  const metadataOrderId = payment.metadata?.order_id;

  if (payment.identifier !== expected.paymentId) {
    throw new PiPaymentValidationError("Payment identifier does not match.");
  }
  if (payment.user_uid !== expected.buyerPiUid) {
    throw new PiPaymentValidationError("Payment buyer does not match.");
  }
  if (expectedAmount === null || actualAmount !== expectedAmount) {
    throw new PiPaymentValidationError("Payment amount does not match.");
  }
  if (payment.memo !== expected.paymentMemo) {
    throw new PiPaymentValidationError("Payment memo does not match.");
  }
  if (String(metadataOrderId ?? "") !== String(expected.id)) {
    throw new PiPaymentValidationError("Payment order reference does not match.");
  }
  if (payment.direction !== "user_to_app") {
    throw new PiPaymentValidationError("Payment is not user-to-app.");
  }
  if (payment.network !== (expected.network ?? PI_SANDBOX_NETWORK)) {
    throw new PiPaymentValidationError("Payment is not on the Pi Sandbox network.");
  }
  if (payment.status.cancelled || payment.status.user_cancelled) {
    throw new PiPaymentValidationError("Payment was cancelled.");
  }
}

export function validatePiPaymentForCompletion(
  payment: PiPaymentDto,
  expected: PiOrderExpectation,
  txid: string,
): void {
  validatePiPaymentForOrder(payment, expected);
  if (!payment.status.developer_approved) {
    throw new PiPaymentValidationError("Payment has not been approved.");
  }
  if (
    !payment.transaction ||
    payment.transaction.txid !== txid ||
    !payment.transaction.verified ||
    !payment.status.transaction_verified
  ) {
    throw new PiPaymentValidationError(
      "Pi has not verified the transaction for this order.",
    );
  }
}

export function isPiPaymentComplete(
  payment: PiPaymentDto,
  expected: PiOrderExpectation,
  txid: string,
): boolean {
  try {
    validatePiPaymentForCompletion(payment, expected, txid);
    return payment.status.developer_completed;
  } catch {
    return false;
  }
}
