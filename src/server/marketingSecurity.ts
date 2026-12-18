import { createHmac, randomBytes } from 'node:crypto';

export function generateSecureTrackingToken(): string {
  return `trk_${randomBytes(9).toString('base64url')}`;
}

export function generateReferralCode(prefix = 'HHREF'): string {
  const cleanPrefix = prefix.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 6) || 'HHREF';
  const suffix = randomBytes(4).toString('hex').toUpperCase();
  return `${cleanPrefix}-${suffix}`;
}

export function computeTrackingVisitDedupeId(
  linkId: string,
  visitorToken: string,
  utcDatePrefix = new Date().toISOString().slice(0, 10),
): string {
  const secret = process.env.TRACKING_VISIT_SALT || 'hustle-hub-sandbox-visit-salt';
  const digest = createHmac('sha256', secret)
    .update(`${linkId}:${visitorToken.trim()}:${utcDatePrefix}`)
    .digest('hex')
    .slice(0, 24);
  return `tv_${digest}`;
}
