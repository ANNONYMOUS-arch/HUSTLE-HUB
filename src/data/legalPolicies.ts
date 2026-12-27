export const OFFICIAL_CONTACT_EMAIL = 'abdullahimoyo66@gmail.com';
export const OFFICIAL_CONTACT_MAILTO = `mailto:${OFFICIAL_CONTACT_EMAIL}`;

export const SUPPORT_RESPONSE_TARGET =
  '24–48 business hours (excluding weekends and public holidays)';

export const REFUND_PROCESSING_TARGET =
  '5–10 business days after approval (subject to payment-provider and bank processing)';

export const CURRENT_TERMS_VERSION = '2026-12-22-draft-v1';
export const CURRENT_PRIVACY_VERSION = '2026-12-22-draft-v1';
export const CURRENT_REFUND_POLICY_VERSION = '2026-12-22-draft-v1';
export const CURRENT_AUP_VERSION = '2026-12-22-draft-v1';

export const POLICY_LAST_UPDATED_LABEL = '22 December 2026 (Draft — pending legal review)';

export const LEGAL_DRAFT_NOTICE =
  'Draft policy requiring qualified Nigerian legal review before final public legal publication. HUSTLE HUB currently operates in sandbox mode as an unregistered business; full legal operator identity details remain pending confirmation prior to live launch.';

export const LEGAL_OPERATOR_IDENTITY_NOTE =
  'HUSTLE HUB is currently an unregistered Nigeria-first digital commerce SaaS project. Do not treat this draft as a notice of corporate registration; the legal operator entity name, registration status, and physical service address must be inserted after formal registration and qualified Nigerian legal review before live commercial launch.';

export interface PolicyContactCategory {
  title: string;
  description: string;
  subjectPrefix: string;
}

export const CONTACT_REQUEST_CATEGORIES: ReadonlyArray<PolicyContactCategory> = [
  {
    title: 'Customer Support',
    description:
      'Questions about account access, email verification, store setup, subscription status, or sandbox previews.',
    subjectPrefix: 'HUSTLE HUB Support',
  },
  {
    title: 'General Enquiries',
    description:
      'Questions about how HUSTLE HUB works, Starter vs Pro plans, supported digital categories, or partnership enquiries.',
    subjectPrefix: 'HUSTLE HUB Enquiry',
  },
  {
    title: 'Privacy Requests',
    description:
      'Questions about how personal data is processed under the proposed Nigeria Data Protection Act 2023 (NDPA) framework or privacy complaints.',
    subjectPrefix: 'HUSTLE HUB Privacy Request',
  },
  {
    title: 'Data Access & Correction Requests',
    description:
      'Requests to access a copy of personal data held for your account or to correct inaccurate profile details.',
    subjectPrefix: 'HUSTLE HUB Data Access / Correction',
  },
  {
    title: 'Account Deletion Requests',
    description:
      'Requests to close an account and delete eligible personal data not required to be retained for legal, financial, or security reasons.',
    subjectPrefix: 'HUSTLE HUB Account Deletion Request',
  },
  {
    title: 'Supplier & Reseller Appeals',
    description:
      'Appeals regarding rejected product listings, suspended products, account restrictions, or supplier review decisions.',
    subjectPrefix: 'HUSTLE HUB Appeal',
  },
];

export const DATA_DELETION_WORKFLOW_STEPS: ReadonlyArray<{
  step: number;
  title: string;
  detail: string;
}> = [
  {
    step: 1,
    title: 'Verify Ownership',
    detail:
      'Send your request from the email address linked to your HUSTLE HUB account to abdullahimoyo66@gmail.com so ownership can be verified before any action is taken.',
  },
  {
    step: 2,
    title: 'Review the Request',
    detail:
      'The request is reviewed to confirm scope (access, correction, deletion, or complaint) and whether any active orders, disputes, or open reviews affect the account.',
  },
  {
    step: 3,
    title: 'Identify Eligible Data',
    detail:
      'Eligible profile and storefront data associated with your account is identified across Firebase Authentication and Cloud Firestore records.',
  },
  {
    step: 4,
    title: 'Retain Required Records',
    detail:
      'Records that must be kept for financial accounting, payment verification, fraud prevention, audit trails, or legal obligations are retained—including historical order records and ledger/audit entries.',
  },
  {
    step: 5,
    title: 'Complete the Action',
    detail:
      'Eligible personal data is updated, exported, anonymised, or deleted manually. Because deletion is currently email-based rather than self-service, actions are not instant.',
  },
  {
    step: 6,
    title: 'Notify the Requester',
    detail:
      'You receive an email confirmation summarising the action completed and noting any records retained under legal, financial, or security obligations.',
  },
];

export const LOCAL_STORAGE_DISCLOSURES: ReadonlyArray<{
  key: string;
  purpose: string;
}> = [
  {
    key: 'hh_visitor_token',
    purpose:
      'Stores a browser-side visitor token used for referral attribution and storefront analytics preview without setting custom server cookies.',
  },
  {
    key: 'RECENT_COUNTRIES_KEY',
    purpose:
      'Stores recently selected countries in the virtual numbers selector for user convenience on the same browser.',
  },
];

export const PROHIBITED_CONTENT_ITEMS: ReadonlyArray<{
  title: string;
  detail: string;
}> = [
  {
    title: 'Stolen or compromised products',
    detail:
      'No stolen, compromised, leaked, or illegally obtained accounts, numbers, gift cards, licenses, credentials, or digital assets.',
  },
  {
    title: 'Cracked, hacked, or unauthorised goods',
    detail:
      'No cracked software, bypassed licences, pirated media, hacked credentials, or unauthorised reselling of restricted third-party services.',
  },
  {
    title: 'Malware, phishing, and harmful tools',
    detail:
      'No malware, spyware, ransomware, credential-harvesting tools, phishing pages, or deceptive scripts.',
  },
  {
    title: 'Fraudulent payments & chargeback abuse',
    detail:
      'No stolen cards, fake transfer proofs, money laundering, collusion, promo-code abuse, or manipulated payment verification attempts.',
  },
  {
    title: 'Fake social media engagement & bots',
    detail:
      'No fake followers, fake likes, fake views, automated bots, or guaranteed organic growth claims. Eligible social media offerings must be legitimate and compliant.',
  },
  {
    title: 'Spam, botnets, and abusive proxies',
    detail:
      'No spam campaigns, bulk unsolicited messaging, botnet traffic, DDoS tools, or abusive/deceptive proxy usage.',
  },
  {
    title: 'Gambling, betting, sportsbook, and casino listings',
    detail:
      'No betting, sportsbook, casino, lottery, or gambling-related digital products, accounts, credits, or promotional services.',
  },
  {
    title: 'Intellectual property violations',
    detail:
      'No counterfeit branding, copyright infringement, trademark misuse, or unauthorised impersonation of HUSTLE HUB or third-party brands.',
  },
  {
    title: 'Bypassing platform restrictions',
    detail:
      'No circumvention of Starter vs Pro plan entitlements, supplier review gates, rate limits, security rules, or account suspensions.',
  },
];

export const ENFORCEMENT_STEPS: ReadonlyArray<{
  step: number;
  title: string;
  detail: string;
  currentStatus: string;
}> = [
  {
    step: 1,
    title: 'Reject listings',
    detail:
      'Decline supplier or catalogue submissions that violate acceptable-use rules or lack required compliance attestation.',
    currentStatus: 'Supported in supplier review workflow (sandbox).',
  },
  {
    step: 2,
    title: 'Suspend affected products',
    detail:
      'Remove or deactivate specific non-compliant products from storefront eligibility without unnecessarily disrupting unrelated items.',
    currentStatus: 'Supported via product review status controls (sandbox).',
  },
  {
    step: 3,
    title: 'Temporarily suspend accounts',
    detail:
      'Restrict accounts under investigation for suspected fraud, repeated policy breaches, or security risks pending review.',
    currentStatus: 'Policy direction — automated account-level suspension controls are not yet fully built.',
  },
  {
    step: 4,
    title: 'Terminate for repeated or severe violations',
    detail:
      'Permanently close accounts involved in severe fraud, illegal goods, malware, or repeated breaches after prior notice where safe to give.',
    currentStatus: 'Policy direction — handled manually pending live enforcement tooling.',
  },
  {
    step: 5,
    title: 'Hold disputed earnings on suspected fraud or abuse',
    detail:
      'Pause disputed balances or withdrawal payouts where transactions are linked to suspected fraud, abuse, or unresolved disputes.',
    currentStatus: 'Policy direction — automated disputed-earnings holds are not yet active in sandbox mode.',
  },
];
