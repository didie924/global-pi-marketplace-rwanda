import assert from "node:assert/strict";
import test from "node:test";
import {
  formatPiAmount,
  isPiPaymentComplete,
  validatePiPaymentForCompletion,
  validatePiPaymentForOrder,
} from "./piPaymentRules.ts";

const expectation = {
  id: 42,
  buyerPiUid: "pi-user-verified-by-server",
  amountPi: "1.25",
  paymentMemo: "GLOBAL PI MARKETPLACE order #42",
  paymentId: "payment-42",
};

function payment(overrides = {}) {
  return {
    identifier: "payment-42",
    user_uid: "pi-user-verified-by-server",
    amount: 1.25,
    memo: "GLOBAL PI MARKETPLACE order #42",
    metadata: { order_id: "42" },
    direction: "user_to_app",
    network: "Pi Testnet",
    status: {
      developer_approved: true,
      transaction_verified: true,
      developer_completed: true,
      cancelled: false,
      user_cancelled: false,
    },
    transaction: { txid: "tx-42", verified: true },
    ...overrides,
  };
}

test("formats the server-owned Pi amount to eight decimal places", () => {
  assert.equal(formatPiAmount(1.25), "1.25");
  assert.equal(formatPiAmount(0.00000001), "0.00000001");
  assert.throws(() => formatPiAmount(0));
});

test("accepts a matching user-to-app Sandbox payment", () => {
  assert.doesNotThrow(() =>
    validatePiPaymentForOrder(payment(), expectation),
  );
});

test("rejects payment mismatches and non-Sandbox payments", () => {
  for (const changed of [
    { user_uid: "another-user" },
    { amount: 1.24 },
    { memo: "different order" },
    { metadata: { order_id: "99" } },
    { direction: "app_to_user" },
    { network: "Pi Network" },
    {
      status: {
        developer_approved: true,
        transaction_verified: true,
        developer_completed: true,
        cancelled: true,
        user_cancelled: false,
      },
    },
  ]) {
    assert.throws(() =>
      validatePiPaymentForOrder(payment(changed), expectation),
    );
  }
});

test("completion requires Pi to approve and verify the exact transaction", () => {
  assert.doesNotThrow(() =>
    validatePiPaymentForCompletion(payment(), expectation, "tx-42"),
  );
  assert.throws(() =>
    validatePiPaymentForCompletion(payment(), expectation, "different-tx"),
  );
  assert.throws(() =>
    validatePiPaymentForCompletion(
      payment({
        status: {
          developer_approved: false,
          transaction_verified: true,
          developer_completed: false,
          cancelled: false,
          user_cancelled: false,
        },
      }),
      expectation,
      "tx-42",
    ),
  );
});

test("a verified completed payment is safe to replay after a lost callback", () => {
  assert.equal(isPiPaymentComplete(payment(), expectation, "tx-42"), true);
  assert.equal(isPiPaymentComplete(payment(), expectation, "other-tx"), false);
});
