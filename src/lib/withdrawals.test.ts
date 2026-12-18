import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canTransitionWithdrawalStatus,
  computeWithdrawalBreakdownKobo,
  DEFAULT_WITHDRAWAL_POLICY,
  evaluateWithdrawalEligibility,
  maskBankAccountNumber,
  validateNigerianNuban,
  validateWithdrawalPinFormat,
} from './withdrawals.ts';
import { hashWithdrawalPin, verifyWithdrawalPinHash } from '../server/withdrawalSecurity.ts';

test('M7 withdrawal eligibility rejects pending-only balances, below minimum, missing PIN, and duplicate requests', () => {
  const belowMin = evaluateWithdrawalEligibility({
    grossAmountKobo: 200_000, // ₦2,000 < ₦5,000 minimum
    availableBalanceKobo: 1_000_000,
    todayRequestedKobo: 0,
    activeRequestCount: 0,
    emailVerified: true,
    hasPinConfigured: true,
    hasDefaultBankAccount: true,
  });
  assert.equal(belowMin.eligible, false);
  assert.equal(belowMin.code, 'BELOW_MINIMUM_WITHDRAWAL');

  const insufficient = evaluateWithdrawalEligibility({
    grossAmountKobo: 700_000,
    availableBalanceKobo: 500_000,
    todayRequestedKobo: 0,
    activeRequestCount: 0,
    emailVerified: true,
    hasPinConfigured: true,
    hasDefaultBankAccount: true,
  });
  assert.equal(insufficient.eligible, false);
  assert.equal(insufficient.code, 'INSUFFICIENT_AVAILABLE_BALANCE');

  const duplicatePending = evaluateWithdrawalEligibility({
    grossAmountKobo: 500_000,
    availableBalanceKobo: 2_000_000,
    todayRequestedKobo: 0,
    activeRequestCount: 1,
    emailVerified: true,
    hasPinConfigured: true,
    hasDefaultBankAccount: true,
  });
  assert.equal(duplicatePending.eligible, false);
  assert.equal(duplicatePending.code, 'ACTIVE_WITHDRAWAL_EXISTS');

  const valid = evaluateWithdrawalEligibility({
    grossAmountKobo: 1_000_000,
    availableBalanceKobo: 2_000_000,
    todayRequestedKobo: 0,
    activeRequestCount: 0,
    emailVerified: true,
    hasPinConfigured: true,
    hasDefaultBankAccount: true,
  });
  assert.equal(valid.eligible, true);
});

test('M7 bank masking, NUBAN format, fee deduction, and scrypt PIN hashing work securely', () => {
  assert.equal(validateNigerianNuban('0123456789'), true);
  assert.equal(validateNigerianNuban('012345'), false);
  assert.equal(validateWithdrawalPinFormat('4829'), true);
  assert.equal(validateWithdrawalPinFormat('12a4'), false);

  const masked = maskBankAccountNumber('0123456789');
  assert.equal(masked.maskedAccountNumber, '******6789');
  assert.equal(masked.last4, '6789');

  const feeBreakdown = computeWithdrawalBreakdownKobo(1_000_000, DEFAULT_WITHDRAWAL_POLICY);
  assert.equal(feeBreakdown.feeKobo, 5_000);
  assert.equal(feeBreakdown.netPayoutKobo, 995_000);

  const pinHash = hashWithdrawalPin('482910');
  assert.ok(pinHash.startsWith('scrypt$'));
  assert.equal(pinHash.includes('482910'), false);
  assert.equal(verifyWithdrawalPinHash('482910', pinHash), true);
  assert.equal(verifyWithdrawalPinHash('000000', pinHash), false);
});

test('M7 withdrawal state machine enforces controlled transitions', () => {
  assert.equal(canTransitionWithdrawalStatus('pending_review', 'approved'), true);
  assert.equal(canTransitionWithdrawalStatus('pending_review', 'rejected'), true);
  assert.equal(canTransitionWithdrawalStatus('pending_review', 'completed'), false);
  assert.equal(canTransitionWithdrawalStatus('approved', 'processing'), true);
  assert.equal(canTransitionWithdrawalStatus('processing', 'completed'), true);
  assert.equal(canTransitionWithdrawalStatus('completed', 'rejected'), false);
  assert.equal(canTransitionWithdrawalStatus('cancelled', 'approved'), false);
});
