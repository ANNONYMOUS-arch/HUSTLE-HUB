export type WithdrawalStatus =
  | 'requested'
  | 'pending_review'
  | 'approved'
  | 'processing'
  | 'completed'
  | 'rejected'
  | 'failed'
  | 'cancelled';

export interface WithdrawalPolicy {
  minimumAmountKobo: number;
  maximumSingleAmountKobo: number;
  dailyLimitKobo: number;
  maxActivePendingRequests: number;
  flatFeeKobo: number;
  feeDisclosure: string;
  requireVerifiedEmail: boolean;
  requireWithdrawalPin: boolean;
  environment: 'sandbox';
}

export const DEFAULT_WITHDRAWAL_POLICY: WithdrawalPolicy = {
  minimumAmountKobo: 500_000, // ₦5,000
  maximumSingleAmountKobo: 50_000_000, // ₦500,000
  dailyLimitKobo: 100_000_000, // ₦1,000,000
  maxActivePendingRequests: 1,
  flatFeeKobo: 5_000, // ₦50 sandbox fee
  feeDisclosure: 'Flat ₦50 sandbox payout fee deducted from gross withdrawal amount.',
  requireVerifiedEmail: true,
  requireWithdrawalPin: true,
  environment: 'sandbox',
};

export interface BankDirectoryEntry {
  bankCode: string;
  bankName: string;
}

export const SANDBOX_NIGERIAN_BANKS: BankDirectoryEntry[] = [
  { bankCode: '058', bankName: 'Guaranty Trust Bank (GTBank)' },
  { bankCode: '044', bankName: 'Access Bank' },
  { bankCode: '057', bankName: 'Zenith Bank' },
  { bankCode: '011', bankName: 'First Bank of Nigeria' },
  { bankCode: '033', bankName: 'United Bank for Africa (UBA)' },
  { bankCode: '035', bankName: 'Wema Bank' },
  { bankCode: '232', bankName: 'Sterling Bank' },
  { bankCode: '070', bankName: 'Fidelity Bank' },
  { bankCode: '50211', bankName: 'Kuda Bank' },
  { bankCode: '999992', bankName: 'OPay Digital Services' },
  { bankCode: '999991', bankName: 'PalmPay' },
  { bankCode: '50515', bankName: 'Moniepoint Microfinance Bank' },
];

export interface BankAccountUpdateHistoryEntry {
  action: 'added' | 'set_default' | 'updated';
  actorUid: string;
  summary: string;
  occurredAt: string;
}

export interface BankAccountRecord {
  accountId: string;
  resellerId: string;
  bankCode: string;
  bankName: string;
  accountHolderName: string;
  maskedAccountNumber: string;
  last4: string;
  accountFingerprint: string;
  verificationStatus: 'sandbox_unverified' | 'paystack_test_resolved';
  verificationNote: string;
  isDefault: boolean;
  environment: 'sandbox';
  updateHistory: BankAccountUpdateHistoryEntry[];
  createdAt?: string;
  updatedAt?: string;
}

export interface WithdrawalRecord {
  withdrawalId: string;
  resellerId: string;
  bankAccountId: string;
  bankName: string;
  bankCode: string;
  accountHolderName: string;
  maskedAccountNumber: string;
  grossAmountKobo: number;
  feeKobo: number;
  netPayoutKobo: number;
  currency: 'NGN';
  status: WithdrawalStatus;
  idempotencyKey: string;
  reservationTransactionId: string;
  releaseTransactionId: string;
  completionTransactionId: string;
  requestedAt: string;
  reviewedByAdminUid: string;
  rejectionReason: string;
  adminNote: string;
  livePayoutExecuted: false;
  environment: 'sandbox';
  createdAt?: string;
  updatedAt?: string;
}

export const ALLOWED_WITHDRAWAL_TRANSITIONS: Record<WithdrawalStatus, WithdrawalStatus[]> = {
  requested: ['pending_review', 'approved', 'rejected', 'cancelled'],
  pending_review: ['approved', 'rejected', 'cancelled'],
  approved: ['processing', 'rejected', 'failed'],
  processing: ['completed', 'failed'],
  completed: [],
  rejected: [],
  failed: [],
  cancelled: [],
};

export function canTransitionWithdrawalStatus(
  fromStatus: WithdrawalStatus,
  toStatus: WithdrawalStatus,
): boolean {
  return ALLOWED_WITHDRAWAL_TRANSITIONS[fromStatus]?.includes(toStatus) ?? false;
}

export function isActiveWithdrawalStatus(status: WithdrawalStatus): boolean {
  return (
    status === 'requested' ||
    status === 'pending_review' ||
    status === 'approved' ||
    status === 'processing'
  );
}

export function maskBankAccountNumber(accountNumber: string): {
  maskedAccountNumber: string;
  last4: string;
} {
  const digits = accountNumber.replace(/\D/g, '');
  const last4 = digits.slice(-4).padStart(4, '*');
  return {
    maskedAccountNumber: `${'*'.repeat(Math.max(4, digits.length - 4))}${last4}`,
    last4,
  };
}

export function validateNigerianNuban(accountNumber: string): boolean {
  return /^\d{10}$/.test(accountNumber.trim());
}

export function validateWithdrawalPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin.trim());
}

export function computeWithdrawalBreakdownKobo(
  grossAmountKobo: number,
  policy: WithdrawalPolicy = DEFAULT_WITHDRAWAL_POLICY,
): { grossAmountKobo: number; feeKobo: number; netPayoutKobo: number } {
  const gross = Math.trunc(grossAmountKobo);
  const fee = Math.trunc(policy.flatFeeKobo);
  const net = gross - fee;
  return {
    grossAmountKobo: gross,
    feeKobo: fee,
    netPayoutKobo: net,
  };
}

export function evaluateWithdrawalEligibility(params: {
  grossAmountKobo: number;
  availableBalanceKobo: number;
  todayRequestedKobo: number;
  activeRequestCount: number;
  emailVerified: boolean;
  hasPinConfigured: boolean;
  hasDefaultBankAccount: boolean;
  policy?: WithdrawalPolicy;
}): { eligible: boolean; code?: string; reason?: string } {
  const policy = params.policy ?? DEFAULT_WITHDRAWAL_POLICY;
  const amount = Math.trunc(params.grossAmountKobo);

  if (policy.requireVerifiedEmail && !params.emailVerified) {
    return {
      eligible: false,
      code: 'EMAIL_NOT_VERIFIED',
      reason: 'Verify your email address before requesting a sandbox withdrawal.',
    };
  }
  if (!params.hasDefaultBankAccount) {
    return {
      eligible: false,
      code: 'BANK_ACCOUNT_REQUIRED',
      reason: 'Add a sandbox payout bank account before requesting a withdrawal.',
    };
  }
  if (policy.requireWithdrawalPin && !params.hasPinConfigured) {
    return {
      eligible: false,
      code: 'WITHDRAWAL_PIN_REQUIRED',
      reason: 'Configure your withdrawal security PIN before requesting a withdrawal.',
    };
  }
  if (!Number.isInteger(amount) || amount <= 0) {
    return {
      eligible: false,
      code: 'INVALID_WITHDRAWAL_AMOUNT',
      reason: 'Withdrawal amount must be a positive integer in kobo.',
    };
  }
  if (amount < policy.minimumAmountKobo) {
    return {
      eligible: false,
      code: 'BELOW_MINIMUM_WITHDRAWAL',
      reason: `Minimum sandbox withdrawal is ₦${(policy.minimumAmountKobo / 100).toLocaleString('en-NG')}.`,
    };
  }
  if (amount > policy.maximumSingleAmountKobo) {
    return {
      eligible: false,
      code: 'ABOVE_SINGLE_LIMIT',
      reason: `Maximum single withdrawal is ₦${(policy.maximumSingleAmountKobo / 100).toLocaleString('en-NG')}.`,
    };
  }
  if (amount <= policy.flatFeeKobo) {
    return {
      eligible: false,
      code: 'AMOUNT_BELOW_FEE',
      reason: 'Withdrawal amount must exceed the flat sandbox payout fee.',
    };
  }
  if (params.activeRequestCount >= policy.maxActivePendingRequests) {
    return {
      eligible: false,
      code: 'ACTIVE_WITHDRAWAL_EXISTS',
      reason: 'You already have an active withdrawal request awaiting review or completion.',
    };
  }
  if (amount > Math.trunc(params.availableBalanceKobo)) {
    return {
      eligible: false,
      code: 'INSUFFICIENT_AVAILABLE_BALANCE',
      reason:
        'Requested amount exceeds your settled available ledger balance. Pending earnings cannot be withdrawn until orders complete.',
    };
  }
  if (Math.trunc(params.todayRequestedKobo) + amount > policy.dailyLimitKobo) {
    return {
      eligible: false,
      code: 'DAILY_LIMIT_EXCEEDED',
      reason: `Daily sandbox withdrawal limit of ₦${(policy.dailyLimitKobo / 100).toLocaleString('en-NG')} exceeded.`,
    };
  }

  return { eligible: true };
}

export function generateWithdrawalId(uid: string, nowMs = Date.now()): string {
  const shortUid = uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 5).toUpperCase() || 'RSLR';
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0');
  return `HH-WD-${nowMs.toString(36).toUpperCase()}-${shortUid}-${rand}`;
}
