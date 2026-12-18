import crypto from 'node:crypto';
import type { PaymentChannel } from '../lib/payments.ts';

export interface SandboxTransferInstructions {
  provider: 'paystack';
  mode: 'sandbox';
  bankName: string;
  accountNumber: string;
  accountName: string;
  reference: string;
  expiresAt: string;
  amountKobo: number;
  notice: string;
}

export interface SandboxCardSession {
  provider: 'paystack';
  mode: 'sandbox';
  authorizationUrl: string;
  accessCode: string;
  reference: string;
  expiresAt: string;
  amountKobo: number;
  notice: string;
}

const DEFAULT_DEV_SANDBOX_HMAC_KEY = 'hustlehub-dev-sandbox-only-hmac-key-not-for-live-billing';

function getServerVerificationHmacKey(): string {
  return (
    process.env.PAYSTACK_WEBHOOK_SECRET?.trim() ||
    process.env.PAYSTACK_SECRET_KEY?.trim() ||
    DEFAULT_DEV_SANDBOX_HMAC_KEY
  );
}

export function isSandboxPaymentMode(): boolean {
  const raw = process.env.PAYMENT_SANDBOX_MODE?.trim().toLowerCase();
  if (raw === 'false') {
    // Safety guard: never leave sandbox unless a real Paystack secret key is explicitly set
    return !process.env.PAYSTACK_SECRET_KEY?.trim();
  }
  return true;
}

export function buildSandboxPaymentInstructions(params: {
  reference: string;
  channel: PaymentChannel;
  amountKobo: number;
  expiresAt: string;
}): SandboxTransferInstructions | SandboxCardSession {
  if (params.channel === 'bank_transfer') {
    const suffix = params.reference.replace(/[^0-9]/g, '').slice(-6).padStart(6, '4');
    return {
      provider: 'paystack',
      mode: 'sandbox',
      bankName: 'Wema Bank (Paystack Sandbox)',
      accountNumber: `9990${suffix}`,
      accountName: `HUSTLE HUB SANDBOX / ${params.reference.slice(-8)}`,
      reference: params.reference,
      expiresAt: params.expiresAt,
      amountKobo: params.amountKobo,
      notice:
        'Sandbox test bank transfer details only. Do NOT send real funds to this account number.',
    };
  }

  return {
    provider: 'paystack',
    mode: 'sandbox',
    authorizationUrl: `/checkout?reference=${encodeURIComponent(params.reference)}&channel=card&mode=sandbox`,
    accessCode: `sandbox_${params.reference.toLowerCase()}`,
    reference: params.reference,
    expiresAt: params.expiresAt,
    amountKobo: params.amountKobo,
    notice:
      'Sandbox card simulation session only. Do NOT enter real bank card numbers.',
  };
}

export function computeServerVerificationProof(params: {
  reference: string;
  uid: string;
  amountKobo: number;
  status: string;
}): string {
  const payload = `${params.reference}:${params.uid}:${params.amountKobo}:${params.status}:sandbox`;
  return crypto
    .createHmac('sha256', getServerVerificationHmacKey())
    .update(payload)
    .digest('hex');
}

export function verifyPaystackWebhookSignature(
  rawBody: Buffer | string | undefined,
  signatureHeader: string | undefined,
  secretOverride?: string,
): boolean {
  if (!rawBody || !signatureHeader) {
    return false;
  }
  const secret = secretOverride?.trim() || getServerVerificationHmacKey();
  const expected = crypto
    .createHmac('sha512', secret)
    .update(rawBody)
    .digest('hex');

  const sigBuf = Buffer.from(signatureHeader.trim().toLowerCase(), 'utf8');
  const expBuf = Buffer.from(expected.toLowerCase(), 'utf8');

  if (sigBuf.length !== expBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(sigBuf, expBuf);
}
