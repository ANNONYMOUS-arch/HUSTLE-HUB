import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const PIN_SCRYPT_PREFIX = 'scrypt';

export function hashWithdrawalPin(pin: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(pin.trim(), salt, 64).toString('hex');
  return `${PIN_SCRYPT_PREFIX}$${salt}$${derived}`;
}

export function verifyWithdrawalPinHash(pin: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== PIN_SCRYPT_PREFIX) {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = scryptSync(pin.trim(), salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function computeBankAccountFingerprint(
  resellerId: string,
  bankCode: string,
  accountNumber: string,
): string {
  const key = process.env.BANK_FINGERPRINT_SALT || 'hustle-hub-sandbox-bank-salt';
  return createHmac('sha256', key)
    .update(`${resellerId}:${bankCode.trim()}:${accountNumber.trim()}`)
    .digest('hex')
    .slice(0, 24);
}
