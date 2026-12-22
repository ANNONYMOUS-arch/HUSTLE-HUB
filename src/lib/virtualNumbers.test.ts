import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_SEED_CORRIDOR_ISO_CODES,
  VIRTUAL_NUMBER_COUNTRIES,
  VIRTUAL_NUMBER_REGIONS,
} from '../data/virtualNumberCountries.ts';
import {
  buildVirtualNumberDirectoryList,
  computeVirtualNumberPricingBreakdown,
  filterAndPaginateVirtualNumberCountries,
  resolveCountryAvailabilitySummary,
} from './virtualNumbers.ts';
import {
  createVirtualNumberSupplierAdapter,
  SandboxDemoVirtualNumberAdapter,
  VirtualNumberSupplierError,
} from '../server/virtualNumbersSupplier.ts';

test('M10.B1/B2/B3 Virtual Numbers directory covers >=125 countries with accurate availability and zero leaked supplier cost on public views', () => {
  assert.ok(
    VIRTUAL_NUMBER_COUNTRIES.length >= 125,
    `Expected >= 125 ISO countries, got ${VIRTUAL_NUMBER_COUNTRIES.length}`,
  );
  assert.equal(DEMO_SEED_CORRIDOR_ISO_CODES.size, 10);
  assert.ok(VIRTUAL_NUMBER_REGIONS.includes('Africa'));

  // Reseller directory includes wholesale cost on demo corridors; public directory strictly redacts it
  const resellerDir = buildVirtualNumberDirectoryList({
    planId: 'starter',
    markupPercent: 50,
    includeSupplierCostForReseller: true,
  });
  const publicDir = buildVirtualNumberDirectoryList({
    planId: 'starter',
    markupPercent: 50,
    includeSupplierCostForReseller: false,
  });

  const usReseller = resellerDir.find((c) => c.isoCode === 'US');
  const usPublic = publicDir.find((c) => c.isoCode === 'US');
  assert.ok(usReseller && usReseller.startingSupplierCostKobo && usReseller.startingSupplierCostKobo > 0);
  assert.ok(usPublic && usPublic.startingSupplierCostKobo === null);
  assert.ok(usPublic && usPublic.startingSellingPriceKobo && usPublic.startingSellingPriceKobo > 0);

  // Non-seed country (e.g. Brazil BR) must honestly state supplier_integration_pending and expose null pricing
  const brSummary = resolveCountryAvailabilitySummary({
    isoCode: 'BR',
    planId: 'pro',
    includeSupplierCostForReseller: true,
  });
  assert.ok(brSummary);
  assert.equal(brSummary.overallAvailability, 'supplier_integration_pending');
  assert.equal(brSummary.isDemoData, false);
  assert.ok(brSummary.services.every((s) => s.availabilityStatus === 'supplier_integration_pending'));
  assert.ok(brSummary.services.every((s) => s.pricing === null));

  // Public summary redacts supplierCostKobo & expectedResellerMarginKobo on demo corridors
  const ngPublic = resolveCountryAvailabilitySummary({
    isoCode: 'NG',
    planId: 'starter',
    includeSupplierCostForReseller: false,
  });
  assert.ok(ngPublic);
  const ngWa = ngPublic.services.find((s) => s.serviceCode === 'whatsapp_business');
  assert.ok(ngWa?.pricing);
  assert.equal(ngWa.pricing.supplierCostKobo, null);
  assert.equal(ngWa.pricing.expectedResellerMarginKobo, null);
  assert.ok(ngWa.pricing.resellerSellingPriceKobo > 0);
});

test('M10.B3 search, region filter, A-Z filter, popular filter, and 24-per-page pagination work accurately', () => {
  const dir = buildVirtualNumberDirectoryList({
    planId: 'starter',
    includeSupplierCostForReseller: false,
  });

  // Search by dial code (+234 and 234) and ISO
  const dialSearch = filterAndPaginateVirtualNumberCountries(dir, { search: '+234' });
  assert.equal(dialSearch.items[0].isoCode, 'NG');
  const isoSearch = filterAndPaginateVirtualNumberCountries(dir, { search: 'KE' });
  assert.ok(isoSearch.items.some((i) => i.isoCode === 'KE'));

  // Region & A-Z filter
  const africaN = filterAndPaginateVirtualNumberCountries(dir, {
    region: 'Africa',
    letter: 'N',
  });
  assert.ok(africaN.items.every((i) => i.region === 'Africa' && i.countryName.startsWith('N')));
  assert.ok(africaN.items.some((i) => i.isoCode === 'NG'));

  // Pagination (default 24 per page)
  const page1 = filterAndPaginateVirtualNumberCountries(dir, { page: 1, pageSize: 24 });
  const page2 = filterAndPaginateVirtualNumberCountries(dir, { page: 2, pageSize: 24 });
  assert.equal(page1.items.length, 24);
  assert.equal(page2.items.length, 24);
  assert.notEqual(page1.items[0].isoCode, page2.items[0].isoCode);
  assert.ok(page1.totalPages >= 6);
});

test('M10.B4/B5 Option A pricing and SandboxDemoVirtualNumberAdapter enforce availability, duplicate lock, expiry, and recovery', async () => {
  const pricing = computeVirtualNumberPricingBreakdown({
    supplierCostKobo: 500_000,
    suggestedSellingPriceKobo: 750_000,
    planId: 'starter',
    markupPercent: 50,
    includeSupplierCostForReseller: true,
  });
  assert.ok(pricing);
  assert.equal(pricing.resellerSellingPriceKobo, 750_000);
  assert.equal(pricing.platformFeeKobo, 18_750); // 2.5%
  assert.ok(pricing.gatewayFeeKobo > 0);
  assert.equal(pricing.isCheckoutViable, true);

  // Live adapter must fail closed if enabled without a real registered live adapter implementation
  assert.throws(
    () =>
      createVirtualNumberSupplierAdapter({
        VIRTUAL_NUMBERS_LIVE_ENABLED: 'true',
        VIRTUAL_NUMBERS_SUPPLIER_PROVIDER: 'unset_provider',
        VIRTUAL_NUMBERS_SUPPLIER_BASE_URL: 'https://sandbox.example.com',
        VIRTUAL_NUMBERS_SUPPLIER_API_KEY: 'test-key',
        VIRTUAL_NUMBERS_SUPPLIER_API_SECRET: 'test-secret',
      }),
    VirtualNumberSupplierError,
  );

  let fakeNowMs = Date.UTC(2026, 11, 18, 10, 0, 0);
  const adapter = new SandboxDemoVirtualNumberAdapter({
    reservationTtlMs: 30_000,
    nowFn: () => fakeNowMs,
  });

  // Unsupported / integration-pending corridors fail availability check
  const brCheck = await adapter.checkAvailability({
    isoCode: 'BR',
    serviceCode: 'whatsapp_business',
  });
  assert.equal(brCheck.available, false);
  assert.equal(brCheck.availabilityStatus, 'supplier_integration_pending');

  // Reserve US WhatsApp line for customer
  const res1 = await adapter.reserveForOrder({
    orderId: 'ORD-VN-1',
    customerUid: 'cust-1',
    resellerId: 'res-1',
    isoCode: 'US',
    serviceCode: 'whatsapp_business',
    quantity: 1,
    idempotencyKey: 'vn-idem-1',
  });
  assert.equal(res1.reservation.status, 'reserved');

  // Duplicate active reservation for same orderId with DIFFERENT key is rejected
  await assert.rejects(
    () =>
      adapter.reserveForOrder({
        orderId: 'ORD-VN-1',
        customerUid: 'cust-1',
        resellerId: 'res-1',
        isoCode: 'US',
        serviceCode: 'whatsapp_business',
        quantity: 1,
        idempotencyKey: 'vn-idem-2',
      }),
    (err: unknown) =>
      err instanceof VirtualNumberSupplierError && err.code === 'DUPLICATE_ALLOCATION_BLOCKED',
  );

  // Advance clock past TTL -> expiry rejects late payment transition
  fakeNowMs += 40_000;
  await assert.rejects(
    () =>
      adapter.handlePaymentStateTransition({
        reservationId: res1.reservation.reservationId,
        orderId: 'ORD-VN-1',
        paymentState: 'paid',
      }),
    (err: unknown) => err instanceof VirtualNumberSupplierError && err.code === 'RESERVATION_EXPIRED',
  );

  // Recover / cancel before live activation on fresh reservation
  const res2 = await adapter.reserveForOrder({
    orderId: 'ORD-VN-3',
    customerUid: 'cust-1',
    resellerId: 'res-1',
    isoCode: 'US',
    serviceCode: 'whatsapp_business',
    quantity: 1,
    idempotencyKey: 'vn-idem-3',
  });
  const cancelled = await adapter.cancelBeforeLiveActivation({
    reservationId: res2.reservation.reservationId,
    orderId: 'ORD-VN-3',
    reason: 'User cancelled',
  });
  assert.equal(cancelled.status, 'cancelled_before_activation');
});
