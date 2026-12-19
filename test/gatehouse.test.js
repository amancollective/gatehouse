import { test } from 'node:test';
import assert from 'node:assert/strict';
import { start, unzip, fakeGithub, NOW } from './helpers.js';
import { CONTROLS, FREQUENCIES } from '../src/controls.js';
import { POLICIES, renderPolicy, fill } from '../src/policies.js';
import { runGithubChecks } from '../src/github.js';
import { zip, crc32 } from '../src/zip.js';
import { staticFile } from '../server.mjs';

const DAY = 86400000;

test('every control is complete and points to a real policy', () => {
  const policies = new Set(POLICIES.map((p) => p.id));
  assert.equal(new Set(CONTROLS.map((c) => c.id)).size, CONTROLS.length);
  for (const c of CONTROLS) {
    assert.match(c.id, /^[A-Z]{3}-\d+$/);
    assert.ok(c.title && c.what && c.evidenceNeeded, c.id);
    assert.ok(c.criteria.length && c.criteria.every((x) => /^(CC\d\.\d|A1\.\d|C1\.\d)$/.test(x)), `${c.id} criteria`);
    assert.ok(c.frequency in FREQUENCIES, c.id);
    assert.ok(policies.has(c.policy), `${c.id} policy ${c.policy}`);
  }
  // Every common criterion family CC1 to CC9 is covered by at least one control.
  for (let i = 1; i <= 9; i++) assert.ok(CONTROLS.some((c) => c.criteria.some((x) => x.startsWith(`CC${i}.`))), `CC${i}`);
});

test('policies fill in from the profile, and show what is missing', () => {
  const profile = { company: 'Acme Analytics, Inc.', securityLead: 'Jordan Lee', ceo: 'Sam Rivera', cloud: 'AWS', codeHost: 'GitHub', identity: '1Password', securityEmail: 'security@acme.test' };
  for (const p of POLICIES) {
    const md = renderPolicy(p.id, profile);
    assert.match(md, new RegExp(`^# ${p.title}`));
    assert.ok(!/\{\{/.test(md), `${p.id} has no placeholders left`);
    assert.match(md, /## Purpose[\s\S]*## Scope[\s\S]*## Policy[\s\S]*## Exceptions/);
  }
  assert.match(renderPolicy('access-control', profile), /Two-factor sign-in is required for email, GitHub, the AWS console/);
  assert.match(renderPolicy('change-management', {}), /\[Where code lives\]/, 'blanks are easy to spot');
  assert.equal(fill('{{company}} and {{nope}}', { company: 'A' }), 'A and [nope]');
  assert.equal(renderPolicy('access-control', profile, { text: '# Our own words' }), '# Our own words');
});

test('the zip is readable', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
  const files = unzip(zip([{ name: 'a.txt', data: 'hello' }, { name: 'dir/é.md', data: '# hi\n' }]));
  assert.deepEqual(files, { 'a.txt': 'hello', 'dir/é.md': '# hi\n' });
});

test('GitHub checks read two-factor, branch protection, Dependabot and secret scanning', async () => {
  const gh = fakeGithub({ twoFactor: false, repos: { 'acme/api': { reviews: 1, dependabot: true, secretScanning: true }, 'acme/web': { reviews: null, dependabot: false, secretScanning: false } } });
  const r = await runGithubChecks({ token: 'ghp_test', org: 'acme', repos: ['acme/api', 'acme/web', 'acme/gone'], fetch: gh });
  const find = (check, text) => r.find((x) => x.check === check && x.title.includes(text));
  assert.equal(find('github-2fa', 'acme').ok, false);
  assert.equal(find('github-branch-protection', 'acme/api').ok, true);
  assert.match(find('github-branch-protection', 'acme/api').title, /needs 1 approving review$/);
  assert.equal(find('github-branch-protection', 'acme/web').ok, false);
  assert.equal(find('github-dependabot', 'acme/api').ok, true);
  assert.equal(find('github-dependabot', 'acme/web').ok, false);
  assert.equal(find('github-secret-scanning', 'acme/web').ok, false);
  assert.equal(find('github-branch-protection', 'acme/gone').ok, null);
  assert.ok(gh.calls.every((c) => c.auth === 'Bearer ghp_test'));
  assert.equal((await runGithubChecks({ token: '', org: 'acme', repos: [] }))[0].ok, null);
});

test('controls: status, evidence, due dates and readiness', async () => {
  const s = await start();
  try {
    let st = await s.json('/api/state');
    assert.equal(st.controls.length, CONTROLS.length);
    assert.equal(st.summary.readiness, 0);
    assert.equal(st.policies.length, POLICIES.length);

    // Done with no evidence isn't ready.
    let c = (await s.json('/api/controls/ACC-3', { method: 'PUT', body: { status: 'done', owner: 'Jordan' } })).control;
    assert.equal(c.state, 'needs-evidence');
    assert.equal((await s.call('/api/controls/ACC-3/evidence', { method: 'POST', body: { title: 'Q4 review', url: 'javascript:alert(1)' } })).status, 400);
    assert.equal((await s.call('/api/controls/ACC-3/evidence', { method: 'POST', body: { url: 'https://drive.example.com/x' } })).status, 400);
    c = (await s.json('/api/controls/ACC-3/evidence', { method: 'POST', body: { title: 'Q4 access review', url: 'https://drive.example.com/q4', by: 'Jordan' } })).control;
    assert.equal(c.state, 'done');
    assert.equal(c.dueAt.slice(0, 10), new Date(NOW + 92 * DAY).toISOString().slice(0, 10));
    st = await s.json('/api/state');
    assert.equal(st.summary.ready, 1);

    // Ten weeks later it's due soon; a month after that, overdue.
    s.clock.t = NOW + 80 * DAY;
    assert.equal((await s.json('/api/state')).controls.find((x) => x.id === 'ACC-3').state, 'due-soon');
    s.clock.t = NOW + 100 * DAY;
    st = await s.json('/api/state');
    assert.equal(st.controls.find((x) => x.id === 'ACC-3').state, 'overdue');
    assert.equal(st.summary.overdue, 1);
    assert.equal(st.summary.ready, 0);

    // A one-off control never goes stale; not applicable drops out of the total.
    await s.json('/api/controls/GOV-1', { method: 'PUT', body: { status: 'done' } });
    await s.json('/api/controls/GOV-1/evidence', { method: 'POST', body: { kind: 'note', title: 'Named in the policy', note: 'Jordan owns security.' } });
    s.clock.t = NOW + 900 * DAY;
    assert.equal((await s.json('/api/state')).controls.find((x) => x.id === 'GOV-1').state, 'done');
    const total = (await s.json('/api/state')).summary.total;
    await s.json('/api/controls/RSK-5', { method: 'PUT', body: { status: 'not-applicable', notes: 'Decided against insurance for now.' } });
    assert.equal((await s.json('/api/state')).summary.total, total - 1);

    const ev = (await s.json('/api/state')).controls.find((x) => x.id === 'GOV-1').evidence[0];
    c = (await s.json(`/api/controls/GOV-1/evidence/${ev.id}`, { method: 'DELETE' })).control;
    assert.equal(c.state, 'needs-evidence');
    assert.equal((await s.call('/api/controls/ACC-3', { method: 'PUT', body: { status: 'finished' } })).status, 400);
    assert.equal((await s.call('/api/controls/ZZZ-1', { method: 'PUT', body: { status: 'done' } })).status, 404);
  } finally { await s.close(); }
});

test('policies: edit, approve, review a year later, download', async () => {
  const s = await start();
  try {
    await s.json('/api/profile', { method: 'PUT', body: { company: 'Acme Analytics, Inc.', securityLead: 'Jordan Lee', ceo: 'Sam Rivera' } });
    let p = await s.json('/api/policies/incident-response');
    assert.match(p.markdown, /Jordan Lee leads the response/);
    assert.equal(p.policy.status, 'draft');
    assert.equal((await s.call('/api/policies/incident-response/approve', { method: 'POST', body: { by: '' } })).status, 400);
    p = await s.json('/api/policies/incident-response/approve', { method: 'POST', body: { by: 'Sam Rivera' } });
    assert.equal(p.policy.status, 'approved');
    const md = await (await s.call('/api/policies/incident-response.md')).text();
    assert.match(md, /Approved by Sam Rivera on 2026-12-18\./);
    assert.match(md, /\*\*Applies from:\*\* 2026-12-18/);
    // The approval counts as evidence for the "policies approved" control.
    const st = await s.json('/api/state');
    assert.equal(st.controls.find((c) => c.id === 'GOV-2').evidence[0].kind, 'policy');
    assert.equal(st.summary.policiesApproved, 1);

    // Editing needs approving again.
    p = await s.json('/api/policies/incident-response', { method: 'PUT', body: { text: '# Incident Response Policy\n\nOur own version.' } });
    assert.equal(p.policy.status, 'draft');
    assert.equal(p.policy.edited, true);
    assert.match(p.markdown, /Our own version/);
    p = await s.json('/api/policies/incident-response', { method: 'PUT', body: { text: null } });
    assert.equal(p.policy.edited, false, 'back to the template');

    await s.json('/api/policies/access-control/approve', { method: 'POST', body: { by: 'Sam Rivera' } });
    s.clock.t = NOW + 400 * DAY;
    assert.equal((await s.json('/api/state')).policies.find((x) => x.id === 'access-control').status, 'review-due');
    assert.equal((await s.call('/api/policies/nope')).status, 404);
  } finally { await s.close(); }
});

test('GitHub checks from the dashboard add evidence only when they pass', async () => {
  const gh = fakeGithub({ twoFactor: true, repos: { 'acme/api': { reviews: 2, dependabot: true, secretScanning: false } } });
  const s = await start({ GITHUB_TOKEN: 'ghp_test' }, { fetch: gh });
  try {
    assert.equal((await s.call('/api/github/run', { method: 'POST' })).status, 400, 'nothing to check yet');
    assert.equal((await s.call('/api/github', { method: 'PUT', body: { repos: 'not a repo!' } })).status, 400);
    const g = await s.json('/api/github', { method: 'PUT', body: { org: 'acme', repos: 'https://github.com/acme/api.git' } });
    assert.deepEqual(g.github.repos, ['acme/api']);
    const r = await s.json('/api/github/run', { method: 'POST' });
    assert.equal(r.checks.results.length, 4);
    const st = await s.json('/api/state');
    const ev = (id) => st.controls.find((c) => c.id === id).evidence;
    assert.equal(ev('ACC-2')[0].kind, 'check');
    assert.equal(ev('CHG-1')[0].kind, 'check');
    assert.equal(ev('OPS-3')[0].kind, 'check');
    assert.equal(ev('OPS-4').length, 0, 'a failing check adds no evidence');
    assert.equal(st.github.tokenSet, true);
    assert.ok(!JSON.stringify(st).includes('ghp_test'), 'the token never leaves the server');
  } finally { await s.close(); }
  const noToken = await start({});
  try { assert.equal((await noToken.call('/api/github/run', { method: 'POST' })).status, 400); } finally { await noToken.close(); }
});

test('the auditor packet', async () => {
  const s = await start();
  try {
    await s.json('/api/profile', { method: 'PUT', body: { company: 'Acme Analytics, Inc.' } });
    await s.json('/api/controls/ACC-3', { method: 'PUT', body: { status: 'done', owner: '=HYPERLINK("x")' } });
    await s.json('/api/controls/ACC-3/evidence', { method: 'POST', body: { title: 'Q4, "final"', url: 'https://drive.example.com/q4' } });
    await s.json('/api/policies/access-control/approve', { method: 'POST', body: { by: 'Sam Rivera' } });
    const res = await s.call('/api/packet.zip');
    assert.equal(res.headers.get('content-type'), 'application/zip');
    assert.match(res.headers.get('content-disposition'), /acme-analytics-inc-soc2-packet-2026-12-18\.zip/);
    const files = unzip(Buffer.from(await res.arrayBuffer()));
    assert.ok(files['README.txt'].includes('Acme Analytics, Inc.'));
    assert.equal(Object.keys(files).filter((f) => f.startsWith('policies/')).length, POLICIES.length);
    assert.match(files['policies/access-control.md'], /Approved by Sam Rivera/);
    const controls = files['controls.csv'].split('\r\n');
    assert.equal(controls.length, CONTROLS.length + 2);
    assert.ok(controls.find((l) => l.startsWith('ACC-3,')).includes('"\'=HYPERLINK(""x"")"'), 'formula-safe CSV');
    assert.match(files['evidence.csv'], /ACC-3,2026-12-18,link,"Q4, ""final""",https:\/\/drive\.example\.com\/q4/);
  } finally { await s.close(); }
});

test('password and static files', async () => {
  const s = await start({ GATEHOUSE_PASSWORD: 'castle keep' });
  try {
    assert.equal((await s.call('/api/state')).status, 401);
    assert.equal((await s.call('/api/packet.zip')).status, 401);
    assert.equal((await s.call('/api/login', { method: 'POST', body: { password: 'castle keep' } })).status, 200);
    assert.equal((await s.call('/api/state')).status, 200);
    assert.equal((await s.call('/api/profile', { method: 'PUT', body: { company: 'x' }, headers: { 'X-Gatehouse': '' } })).status, 403);
    assert.equal(staticFile('/app/../server.mjs'), null);
    assert.equal(staticFile('/data/state.json'), null);
  } finally { await s.close(); }
});
