const PI_PLATFORM_API = "https://api.minepi.com/v2";

export class PiPlatformError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "PiPlatformError";
    this.status = status;
  }
}

export type PiUserProfile = {
  uid: string;
  username?: string;
};

export type PiPaymentDto = {
  identifier: string;
  user_uid: string;
  amount: number | string;
  memo: string;
  metadata: Record<string, unknown> | null;
  direction: string;
  network: string;
  status: {
    developer_approved: boolean;
    transaction_verified: boolean;
    developer_completed: boolean;
    cancelled: boolean;
    user_cancelled: boolean;
  };
  transaction: null | {
    txid: string;
    verified: boolean;
  };
};

function requiredApiKey(): string {
  const key = process.env.PI_API_KEY;
  if (!key) {
    throw new PiPlatformError(
      503,
      "Pi payments are not configured on this server.",
    );
  }
  return key;
}

async function readJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw new PiPlatformError(
      response.status,
      `Pi Platform API returned HTTP ${response.status}.`,
    );
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new PiPlatformError(
      502,
      "Pi Platform API returned an invalid response.",
    );
  }
}

export function piPaymentsEnabled(): boolean {
  return Boolean(process.env.PI_API_KEY);
}

export async function verifyPiAccessToken(
  accessToken: string,
): Promise<PiUserProfile> {
  if (!accessToken || accessToken.length > 4096) {
    throw new PiPlatformError(401, "Pi access token is invalid.");
  }

  const response = await fetch(`${PI_PLATFORM_API}/me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(12_000),
  });

  return readJson<PiUserProfile>(response);
}

export async function getPiPayment(paymentId: string): Promise<PiPaymentDto> {
  const key = requiredApiKey();
  const response = await fetch(
    `${PI_PLATFORM_API}/payments/${encodeURIComponent(paymentId)}`,
    {
      headers: {
        Authorization: `Key ${key}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(12_000),
    },
  );

  return readJson<PiPaymentDto>(response);
}

export async function approvePiPayment(
  paymentId: string,
): Promise<PiPaymentDto> {
  const key = requiredApiKey();
  const response = await fetch(
    `${PI_PLATFORM_API}/payments/${encodeURIComponent(paymentId)}/approve`,
    {
      method: "POST",
      headers: {
        Authorization: `Key ${key}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(12_000),
    },
  );

  return readJson<PiPaymentDto>(response);
}

export async function completePiPayment(
  paymentId: string,
  txid: string,
): Promise<PiPaymentDto> {
  const key = requiredApiKey();
  const response = await fetch(
    `${PI_PLATFORM_API}/payments/${encodeURIComponent(paymentId)}/complete`,
    {
      method: "POST",
      headers: {
        Authorization: `Key ${key}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ txid }),
      signal: AbortSignal.timeout(12_000),
    },
  );

  return readJson<PiPaymentDto>(response);
}
