// The controls a small company needs in place for a SOC 2 Security audit, each
// tied to the Trust Services Criteria it supports, the policy behind it, the
// evidence an auditor asks for, and how often that evidence goes stale.
//
// Criteria references (CC1.1 and so on) are to the AICPA's 2017 Trust Services
// Criteria (revised points of focus, 2022). They point you to the right place;
// your auditor decides how your controls map.

export const FREQUENCIES = { once: null, monthly: 31, quarterly: 92, yearly: 366 };
export const FREQUENCY_WORDS = { once: 'Once, then when it changes', monthly: 'Every month', quarterly: 'Every three months', yearly: 'Every year' };

const c = (id, area, title, criteria, what, evidenceNeeded, frequency, policy, check = null) => ({ id, area, title, criteria, what, evidenceNeeded, frequency, policy, check });

export const CONTROLS = [
  // Governance
  c('GOV-1', 'Governance', 'Someone owns security', ['CC1.3', 'CC2.1'], 'Name one person responsible for the security program, and write it down.', 'The policy or org chart that names the security owner.', 'once', 'information-security'),
  c('GOV-2', 'Governance', 'Policies are approved and reviewed every year', ['CC1.1', 'CC5.3'], 'Leadership approves each policy, and reviews it once a year.', 'Each policy with its approver and approval date (Gatehouse records this when you approve).', 'yearly', 'information-security'),
  c('GOV-3', 'Governance', 'Leadership reviews security regularly', ['CC1.2', 'CC2.2'], 'Security is on the leadership or board agenda at least once a year: open risks, incidents and audit progress.', 'Meeting notes or slides from the review, with the date.', 'yearly', 'information-security'),
  c('GOV-4', 'Governance', 'Everyone agrees to a code of conduct', ['CC1.1'], 'Staff and contractors sign or accept the code of conduct when they join.', 'Signed acknowledgements, or your HR system\'s record of who accepted it.', 'once', 'acceptable-use'),
  c('GOV-5', 'Governance', 'An org chart shows who reports to whom', ['CC1.3'], 'Keep a current org chart, including contractors who touch production.', 'An export or screenshot of the org chart.', 'quarterly', 'information-security'),
  c('GOV-6', 'Governance', 'Customers can see your commitments and contact you', ['CC2.3'], 'Publish your terms, privacy policy and a way to report security issues.', 'Links to your terms, privacy policy and security contact page.', 'yearly', 'information-security'),

  // People
  c('PPL-1', 'People', 'Background checks before people start', ['CC1.4'], 'Check new hires as far as the law allows where they live, before they get access.', 'The check result or completion record for each new hire in the period (not the report itself).', 'quarterly', 'hr-security'),
  c('PPL-2', 'People', 'Security training when people join and every year', ['CC1.4', 'CC2.2'], 'Everyone completes security awareness training at onboarding and once a year.', 'Training completion records, with names and dates.', 'yearly', 'security-awareness'),
  c('PPL-3', 'People', 'Everyone accepts the policies', ['CC1.1', 'CC2.2'], 'New starters read and accept the information security and acceptable use policies.', 'Acceptance records from your HR system or a signed form.', 'quarterly', 'acceptable-use'),
  c('PPL-4', 'People', 'Access is removed when people leave', ['CC6.2', 'CC6.3'], 'Remove every account within one business day of someone leaving, using an offboarding checklist.', 'Completed offboarding checklists for leavers in the period, with dates.', 'quarterly', 'access-control'),
  c('PPL-5', 'People', 'Job descriptions include security duties', ['CC1.3', 'CC1.4'], 'Roles that touch production or customer data say so in their description.', 'Job descriptions for engineering and support roles.', 'once', 'hr-security'),

  // Access
  c('ACC-1', 'Access', 'Single sign-on or a company password manager', ['CC6.1'], 'Staff sign in to work tools through single sign-on, or keep passwords in the company password manager.', 'A screenshot of your SSO apps or password manager admin page.', 'once', 'access-control'),
  c('ACC-2', 'Access', 'Two-factor sign-in everywhere it\'s offered', ['CC6.1'], 'Require two-factor sign-in for email, the code host, the cloud console and every admin tool.', 'Screenshots of the enforcement setting in each tool. Gatehouse checks GitHub for you.', 'quarterly', 'access-control', 'github-2fa'),
  c('ACC-3', 'Access', 'Access reviews every quarter', ['CC6.2', 'CC6.3'], 'Each quarter, someone reviews who has access to production, the code host and admin tools, and removes what isn\'t needed.', 'The review: the list of people and access checked, what changed, who reviewed it and when.', 'quarterly', 'access-control'),
  c('ACC-4', 'Access', 'Least privilege for production', ['CC6.3'], 'Only the people who need production access have it, and admin rights are limited to a few.', 'A list of production and admin accounts with the reason for each.', 'quarterly', 'access-control'),
  c('ACC-5', 'Access', 'Access is requested and approved', ['CC6.2'], 'New access to production or sensitive tools is requested and approved before it\'s granted, in a ticket or chat thread.', 'A few examples of access requests with their approvals.', 'quarterly', 'access-control'),
  c('ACC-6', 'Access', 'No shared accounts', ['CC6.1'], 'Each person has their own account. Shared logins are only for systems that can\'t do better, kept in the password manager.', 'A short note listing any shared accounts and why.', 'yearly', 'access-control'),
  c('ACC-7', 'Access', 'Laptops are locked down', ['CC6.8'], 'Company laptops have disk encryption, a screen lock, automatic updates and anti-malware, ideally checked by device management (MDM).', 'An MDM report, or screenshots from each laptop showing the settings.', 'quarterly', 'asset-management'),

  // Change management
  c('CHG-1', 'Change management', 'Code changes are reviewed before they ship', ['CC8.1'], 'Every change to production code goes through a pull request approved by someone other than its author.', 'Branch protection settings, and a few merged pull requests with approvals. Gatehouse checks GitHub for you.', 'quarterly', 'change-management', 'github-branch-protection'),
  c('CHG-2', 'Change management', 'Automated tests run on every change', ['CC8.1'], 'Tests run automatically before a change can merge.', 'Your CI configuration and a passing run on a recent pull request.', 'quarterly', 'change-management'),
  c('CHG-3', 'Change management', 'Production and development are separate', ['CC8.1'], 'Developers build and test somewhere other than production, and production data isn\'t copied to laptops.', 'A diagram or short note describing your environments.', 'once', 'change-management'),
  c('CHG-4', 'Change management', 'Infrastructure changes are tracked', ['CC8.1'], 'Changes to cloud infrastructure are made through code (like Terraform) or recorded in a ticket.', 'Infrastructure code history or change tickets for the period.', 'quarterly', 'change-management'),
  c('CHG-5', 'Change management', 'Emergency changes are reviewed afterwards', ['CC8.1'], 'If a fix has to skip review, it\'s reviewed within two business days.', 'Examples of emergency changes and their later review, or a note that there were none.', 'quarterly', 'change-management'),

  // Operations and monitoring
  c('OPS-1', 'Operations', 'Logs are collected and kept', ['CC7.2'], 'Application, access and cloud audit logs are collected centrally and kept for at least a year.', 'Screenshots of log settings (like CloudTrail or your logging tool) showing what is kept and for how long.', 'yearly', 'logging-monitoring'),
  c('OPS-2', 'Operations', 'Alerts reach a person', ['CC7.2', 'CC7.3'], 'Errors, downtime and suspicious activity raise alerts that go to someone on call.', 'Your alerting rules and an example alert.', 'quarterly', 'logging-monitoring'),
  c('OPS-3', 'Operations', 'Vulnerabilities in dependencies are tracked', ['CC7.1'], 'Automated scanning (like Dependabot) flags vulnerable libraries, and serious ones are fixed within 30 days.', 'Scanner settings and a list of recent alerts with fix dates. Gatehouse checks GitHub for you.', 'monthly', 'vulnerability-management', 'github-dependabot'),
  c('OPS-4', 'Operations', 'Secrets aren\'t committed to code', ['CC6.1', 'CC7.1'], 'Secret scanning is on, and keys live in a secrets manager, not in the code.', 'Secret scanning settings. Gatehouse checks GitHub for you.', 'quarterly', 'encryption', 'github-secret-scanning'),
  c('OPS-5', 'Operations', 'An outside security test every year', ['CC4.1', 'CC7.1'], 'Have an independent penetration test or security review at least once a year, and fix what it finds.', 'The test report summary and how each finding was fixed.', 'yearly', 'vulnerability-management'),
  c('OPS-6', 'Operations', 'Systems are patched', ['CC7.1'], 'Servers and managed services get security updates on a regular schedule.', 'Patch settings or update history for your servers and container images.', 'quarterly', 'vulnerability-management'),
  c('OPS-7', 'Operations', 'Firewalls limit what\'s reachable', ['CC6.6'], 'Only the services that must be public are reachable from the internet. Databases are not.', 'Security group or firewall rules for production.', 'quarterly', 'access-control'),

  // Incident response
  c('INC-1', 'Incident response', 'An incident response plan', ['CC7.3', 'CC7.4'], 'A written plan says how to spot, contain, fix and learn from a security incident, and who to tell.', 'The approved incident response policy.', 'yearly', 'incident-response'),
  c('INC-2', 'Incident response', 'Incidents are recorded', ['CC7.4', 'CC7.5'], 'Every security incident is logged with what happened, the impact, the fix and what changed afterwards.', 'The incident log for the period, or a note that there were none.', 'quarterly', 'incident-response'),
  c('INC-3', 'Incident response', 'The plan is practised', ['CC7.5'], 'Run a tabletop exercise once a year: walk through a made-up incident and note what to improve.', 'Notes from the exercise, with the date and who took part.', 'yearly', 'incident-response'),

  // Risk and vendors
  c('RSK-1', 'Risk and vendors', 'A yearly risk assessment', ['CC3.1', 'CC3.2', 'CC3.3', 'CC3.4'], 'List what could go wrong, how likely and how bad each is, and what you\'re doing about it.', 'The risk register, with the date it was reviewed.', 'yearly', 'risk-management'),
  c('RSK-2', 'Risk and vendors', 'A list of vendors that touch customer data', ['CC9.2'], 'Keep a list of vendors, what data each has, and how critical it is.', 'The vendor list.', 'yearly', 'vendor-management'),
  c('RSK-3', 'Risk and vendors', 'Critical vendors are reviewed', ['CC9.2'], 'Each year, collect the SOC 2 report (or equivalent) of critical vendors and note anything that affects you.', 'Vendor SOC 2 reports or security reviews, with notes.', 'yearly', 'vendor-management'),
  c('RSK-4', 'Risk and vendors', 'Fraud risk is considered', ['CC3.3'], 'The risk assessment includes how someone inside or outside could misuse money, data or access.', 'The fraud section of the risk register.', 'yearly', 'risk-management'),
  c('RSK-5', 'Risk and vendors', 'Insurance covers cyber incidents', ['CC9.1'], 'Consider cyber insurance as part of handling risk.', 'The policy summary, or a note of the decision not to buy it.', 'yearly', 'risk-management'),

  // Business continuity
  c('BCP-1', 'Business continuity', 'Backups run and are kept', ['CC7.5', 'A1.2'], 'Production data is backed up automatically, encrypted, and kept somewhere separate.', 'Backup settings showing frequency, retention and encryption.', 'quarterly', 'business-continuity'),
  c('BCP-2', 'Business continuity', 'Restores are tested', ['CC7.5', 'A1.3'], 'Restore a backup at least once a year to prove it works.', 'Notes from the test restore: date, what was restored, how long it took.', 'yearly', 'business-continuity'),
  c('BCP-3', 'Business continuity', 'A continuity and recovery plan', ['CC7.5', 'CC9.1'], 'A plan says how you keep serving customers if a key system, vendor or person is unavailable.', 'The approved business continuity policy.', 'yearly', 'business-continuity'),

  // Data protection
  c('DAT-1', 'Data protection', 'Data is encrypted at rest and in transit', ['CC6.1', 'CC6.7'], 'Databases, storage and backups are encrypted, and all traffic uses TLS.', 'Encryption settings for each data store, and your TLS configuration.', 'yearly', 'encryption'),
  c('DAT-2', 'Data protection', 'Data is classified', ['CC6.1', 'C1.1'], 'Know which data is confidential (customer data, credentials) and treat it accordingly.', 'The data classification policy and a list of where confidential data lives.', 'yearly', 'data-management'),
  c('DAT-3', 'Data protection', 'Data is deleted when it should be', ['CC6.5', 'C1.2'], 'Customer data is deleted when contracts end or on request, and old data is removed on schedule.', 'Deletion requests handled in the period, and the retention schedule.', 'yearly', 'data-management'),
  c('DAT-4', 'Data protection', 'An asset list', ['CC6.1'], 'Keep a list of laptops, servers and services, with an owner for each.', 'The asset inventory.', 'quarterly', 'asset-management'),
];

export const AREAS = [...new Set(CONTROLS.map((x) => x.area))];
export const byId = Object.fromEntries(CONTROLS.map((x) => [x.id, x]));
