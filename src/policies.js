// Security policy templates for a small company, written in plain English.
// Each is filled in from your company profile. They are a starting point: edit
// them to match what your company really does, because an auditor will test
// you against what your policies say. They are not legal advice.

export const PROFILE_FIELDS = [
  ['company', 'Company name', 'Acme Analytics, Inc.'],
  ['securityLead', 'Security owner', 'Jordan Lee, CTO'],
  ['ceo', 'Chief executive', 'Sam Rivera'],
  ['engLead', 'Engineering lead', 'Jordan Lee'],
  ['peopleLead', 'Person in charge of hiring', 'Priya Shah'],
  ['cloud', 'Cloud provider', 'AWS'],
  ['codeHost', 'Where code lives', 'GitHub'],
  ['identity', 'Sign-in or password manager', 'Google Workspace and 1Password'],
  ['devices', 'How laptops are managed', 'Kandji'],
  ['tickets', 'Where work is tracked', 'Linear'],
  ['chat', 'Team chat', 'Slack'],
  ['securityEmail', 'Address for security reports', 'security@example.com'],
];

const list = (items) => items.map((i) => `- ${i}`).join('\n');

const P = (id, title, purpose, scope, rules, extra = '') => ({ id, title, purpose, scope, rules, extra });

export const POLICIES = [
  P('information-security', 'Information Security Policy',
    'Sets out how {{company}} protects its systems and its customers\' data, and who is responsible for what.',
    'Everyone who works for {{company}}, including contractors, and every system that stores or processes company or customer data.',
    [
      '{{securityLead}} owns the security program and reports on it to {{ceo}} at least once a year.',
      'Each policy in this set is approved by {{ceo}} or {{securityLead}}, and reviewed at least once a year.',
      'Everyone must follow these policies. Breaking them can lead to disciplinary action, up to ending employment or a contract.',
      'Security risks are assessed every year, and the most serious are tracked until they are handled.',
      'Customer data is only used to provide the service, and only by people who need it for their job.',
      'Anyone can report a security concern to {{securityLead}} or {{securityEmail}} without fear of blame.',
    ]),
  P('acceptable-use', 'Acceptable Use Policy',
    'Explains how people may use {{company}}\'s devices, accounts and data.',
    'All company devices, accounts, networks and data, and any personal device used for work.',
    [
      'Use company accounts and data for work. Brief personal use of a laptop is fine if it doesn\'t put company data at risk.',
      'Keep passwords in {{identity}}. Never share an account or reuse a work password elsewhere.',
      'Turn on two-factor sign-in wherever it is offered.',
      'Lock your screen when you step away. Don\'t leave devices unattended in public.',
      'Don\'t install pirated software, or tools that bypass security settings.',
      'Don\'t copy customer data to personal devices, personal email or unapproved tools, including AI tools that keep what you paste.',
      'Report a lost or stolen device, or a suspicious message, to {{securityLead}} straight away.',
    ]),
  P('hr-security', 'Hiring and People Security Policy',
    'Makes sure the people who join {{company}} are suitable for the access they get, and that access ends when they leave.',
    'Employees and contractors with access to company systems or customer data.',
    [
      '{{peopleLead}} runs a background check on new hires before their start date, as far as the law where they live allows.',
      'New starters accept the code of conduct, the Information Security Policy and the Acceptable Use Policy in their first week.',
      'Job descriptions for roles with production or customer-data access say so.',
      'Confidentiality terms are part of every employment and contractor agreement.',
      'When someone leaves, their manager starts the offboarding checklist. All access is removed within one business day, and company devices are returned.',
    ]),
  P('security-awareness', 'Security Awareness Training Policy',
    'Keeps everyone at {{company}} able to spot and avoid common attacks.',
    'All employees and contractors.',
    [
      'Everyone completes security awareness training within 30 days of starting, and again every year.',
      'Training covers phishing, passwords and two-factor sign-in, handling customer data, and how to report an incident.',
      'Engineers also learn secure coding basics for the languages they use.',
      '{{securityLead}} keeps a record of who completed training and when.',
    ]),
  P('access-control', 'Access Control Policy',
    'Makes sure people have the access they need for their job, and no more.',
    'Every system that stores company or customer data: {{cloud}}, {{codeHost}}, {{identity}}, {{chat}} and the admin side of every tool.',
    [
      'Each person has their own account. Shared accounts are only allowed where a system can\'t support individual ones, and are kept in {{identity}}.',
      'Two-factor sign-in is required for email, {{codeHost}}, the {{cloud}} console and every admin tool.',
      'Access to production and admin rights is requested in {{tickets}} or {{chat}} and approved by {{engLead}} before it is granted.',
      'Access follows least privilege: only what the role needs.',
      'Every quarter, {{securityLead}} reviews who has access to production, {{codeHost}} and admin tools, and removes what isn\'t needed. The review is recorded.',
      'Access is removed within one business day when someone leaves or changes role.',
      'Only the services that must be public are reachable from the internet. Databases are not.',
    ]),
  P('asset-management', 'Asset Management Policy',
    'Keeps track of the devices and services {{company}} relies on, and keeps them secure.',
    'Company laptops, servers, cloud services and software subscriptions.',
    [
      '{{securityLead}} keeps an inventory of laptops, servers and services, each with an owner. It is reviewed every quarter.',
      'Company laptops are managed with {{devices}} and have disk encryption, a screen lock of 5 minutes or less, automatic updates and anti-malware.',
      'Lost or stolen devices are reported straight away and wiped remotely where possible.',
      'Devices are wiped before they are reused, sold or thrown away.',
    ]),
  P('change-management', 'Change Management Policy',
    'Makes sure changes to {{company}}\'s product and infrastructure are planned, reviewed and tested.',
    'Application code, infrastructure and configuration of production systems.',
    [
      'All code lives in {{codeHost}}. Changes reach production only through a pull request.',
      'Each pull request is approved by someone other than its author, and automated tests pass before it merges. Branch protection enforces this.',
      'Development and testing happen outside production. Production customer data is not copied to laptops or test environments.',
      'Infrastructure changes are made through code where possible, or recorded in {{tickets}}.',
      'In an emergency, a fix may skip review, but it is reviewed within two business days and the reason is recorded.',
    ]),
  P('logging-monitoring', 'Logging and Monitoring Policy',
    'Makes sure {{company}} can spot problems and investigate what happened.',
    'Production systems, the {{cloud}} account and admin tools.',
    [
      'Application logs, access logs and {{cloud}} audit logs are collected centrally.',
      'Logs are kept for at least one year and protected from being changed or deleted by ordinary users.',
      'Alerts for errors, downtime and suspicious activity go to the person on call.',
      'Logs don\'t contain passwords, keys or full payment card numbers.',
    ]),
  P('vulnerability-management', 'Vulnerability Management Policy',
    'Makes sure security weaknesses in {{company}}\'s systems are found and fixed in time.',
    'Application code and its dependencies, servers, container images and cloud configuration.',
    [
      'Dependency scanning (such as Dependabot) runs on every repository in {{codeHost}}.',
      'Fix critical issues within 7 days, high within 30 days, medium within 90 days. Low issues are fixed when practical.',
      'Servers and container images get security updates at least monthly.',
      'An independent penetration test or security review happens at least once a year, and its findings are tracked to a fix.',
      'Anyone can report a vulnerability to {{securityEmail}}.',
    ]),
  P('encryption', 'Encryption and Secrets Policy',
    'Protects {{company}}\'s data with encryption, and keeps keys and passwords out of the wrong hands.',
    'All company and customer data, wherever it is stored or sent.',
    [
      'Customer data is encrypted at rest in databases, storage and backups, using the encryption {{cloud}} provides or stronger.',
      'All traffic over public networks uses TLS 1.2 or newer.',
      'API keys, passwords and certificates live in a secrets manager or {{identity}}, never in code. Secret scanning is turned on in {{codeHost}}.',
      'Keys are rotated when someone with access leaves, or when a key may have been exposed.',
    ]),
  P('incident-response', 'Incident Response Policy',
    'Sets out what {{company}} does when something goes wrong with security.',
    'Any event that might affect the confidentiality, integrity or availability of company or customer data.',
    [
      'Anyone who suspects an incident tells {{securityLead}} at once, in {{chat}} or at {{securityEmail}}.',
      '{{securityLead}} leads the response: confirm what happened, contain it, fix it, and recover.',
      'Affected customers are told without undue delay, and within any time their contract or the law requires. {{ceo}} approves what is said.',
      'Each incident is recorded with what happened, its impact, how it was fixed, and what will change.',
      'The plan is practised once a year with a tabletop exercise.',
    ],
    '## Severity\n\n- **High:** customer data exposed, or the product unavailable to most customers. Everyone needed drops other work.\n- **Medium:** a security weakness found in production, or a partial outage. Fixed within days.\n- **Low:** a near miss or a suspicious event with no impact. Recorded and reviewed.'),
  P('risk-management', 'Risk Management Policy',
    'Helps {{company}} understand what could go wrong and decide what to do about it.',
    'The company\'s systems, data, vendors and people.',
    [
      '{{securityLead}} runs a risk assessment at least once a year, and when the business changes a lot.',
      'Each risk is scored for how likely and how harmful it is, and given an owner and a decision: reduce, accept, transfer (for example with insurance) or avoid.',
      'The assessment considers fraud and misuse by people inside and outside the company.',
      '{{ceo}} approves accepting any high risk.',
    ]),
  P('vendor-management', 'Vendor Management Policy',
    'Makes sure the companies {{company}} relies on protect our data properly.',
    'Vendors and services that store or process company or customer data.',
    [
      '{{securityLead}} keeps a list of vendors, what data each one holds, and how critical it is.',
      'Before using a new vendor for customer data, we check its security (a SOC 2 report or equivalent) and sign a contract that covers data protection.',
      'Each year we collect updated reports from critical vendors and note anything that affects us.',
      'When we stop using a vendor, we make sure our data is deleted or returned.',
    ]),
  P('business-continuity', 'Business Continuity and Disaster Recovery Policy',
    'Helps {{company}} keep serving customers when a system, vendor or person is unavailable.',
    'Production systems, the data they hold, and the people and vendors who run them.',
    [
      'Production data is backed up automatically at least daily, encrypted, and kept in a separate location for at least 30 days.',
      'A backup is restored as a test at least once a year, and the result is recorded.',
      'Production runs across more than one availability zone where {{cloud}} makes this practical.',
      'Knowledge needed to recover systems is written down, so no single person is the only one who can do it.',
      'Recovery targets: back online within 24 hours, losing no more than 24 hours of data. These are reviewed every year.',
    ]),
  P('data-management', 'Data Classification and Retention Policy',
    'Says how {{company}} handles different kinds of data, and how long it keeps it.',
    'All data the company creates, receives or stores.',
    [
      '**Confidential:** customer data, credentials, financial and personal information. Only people who need it may see it; it is encrypted and never shared outside approved tools.',
      '**Internal:** plans, code and documents. Shared inside the company, not outside without approval.',
      '**Public:** anything published on purpose.',
      'Customer data is deleted within 90 days of a contract ending, or sooner when a customer asks, unless the law requires keeping it.',
      'Logs are kept for one year and backups for at least 30 days, then deleted.',
    ]),
];

export const policyById = Object.fromEntries(POLICIES.map((p) => [p.id, p]));

/** Fills {{field}} placeholders from the profile. Empty fields stay visible as [field] so they're easy to spot. */
export function fill(textIn, profile) {
  return textIn.replace(/\{\{(\w+)\}\}/g, (_, k) => (profile[k] && String(profile[k]).trim()) || `[${PROFILE_FIELDS.find(([f]) => f === k)?.[1] ?? k}]`);
}

/** A policy as Markdown, from the template or from your own edited text. */
export function renderPolicy(id, profile, record = {}) {
  const p = policyById[id];
  if (!p) return null;
  if (record.text) return record.text;
  const md = [
    `# ${p.title}`,
    '',
    `**Company:** {{company}}  `,
    `**Owner:** {{securityLead}}  `,
    `**Applies from:** ${record.approvedAt ? record.approvedAt.slice(0, 10) : 'the date it is approved'}  `,
    `**Reviewed:** at least once a year`,
    '',
    '## Purpose',
    '',
    p.purpose,
    '',
    '## Scope',
    '',
    p.scope,
    '',
    '## Policy',
    '',
    list(p.rules),
    '',
    ...(p.extra ? [p.extra, ''] : []),
    '## Exceptions',
    '',
    'Any exception to this policy is approved in writing by {{securityLead}}, recorded with its reason, and reviewed when the policy is.',
    '',
  ].join('\n');
  return fill(md, profile);
}
