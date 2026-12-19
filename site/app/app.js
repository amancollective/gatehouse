// The Gatehouse dashboard. On the project's website (or with #demo) it runs as a
// demo with a made-up company, kept in this browser tab only.
(() => {
  const $ = (id) => document.getElementById(id);
  const ROOT = new URL('../', location.href);
  const DEMO = location.hash === '#demo' || location.hostname.endsWith('github.io');
  const DAY = 86400000;
  let state = null;
  let tab = 'overview';
  let policyId = null;
  const open = new Set(); // controls left open between refreshes

  function el(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'text') e.textContent = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid);
    return e;
  }
  let toastTimer;
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3500); }
  const date = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const STATE_WORDS = { 'not-started': 'Not started', 'in-progress': 'In progress', done: 'Ready', 'not-applicable': 'Not applicable', 'needs-evidence': 'Needs evidence', 'due-soon': 'Evidence due soon', overdue: 'Evidence overdue' };
  const POLICY_WORDS = { draft: 'Draft', approved: 'Approved', 'review-due': 'Yearly review due' };

  async function api(path, { method = 'GET', body } = {}) {
    if (DEMO) return demoApi(path, method, body);
    const res = await fetch(new URL(`api${path}`, ROOT), { method, headers: { Accept: 'application/json', ...(method !== 'GET' ? { 'Content-Type': 'application/json', 'X-Gatehouse': '1' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(data.error || `Something went wrong (${res.status}).`); e.status = res.status; e.data = data; throw e; }
    return data;
  }

  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('login-error').hidden = true;
    try { await api('/login', { method: 'POST', body: { password: $('login-password').value } }); $('login-password').value = ''; await load(); } catch (err) { $('login-error').textContent = err.message; $('login-error').hidden = false; }
  });
  $('logout').addEventListener('click', async () => { await api('/logout', { method: 'POST' }).catch(() => {}); location.reload(); });

  async function load() {
    try { state = await api('/state'); } catch (e) {
      if (e.status === 401) {
        $('dash').hidden = true; $('login').hidden = false;
        if (e.data?.passwordSet === false) $('login-lead').textContent = 'This dashboard only opens on the computer running Gatehouse until GATEHOUSE_PASSWORD is set.';
        return;
      }
      return toast(e.message);
    }
    $('login').hidden = true; $('dash').hidden = false;
    $('demo-note').hidden = !DEMO;
    $('logout').hidden = DEMO || !state.setup.passwordSet;
    $('packet').href = DEMO ? '#' : new URL('api/packet.zip', ROOT).href;
    renderOverview(); renderControls(); renderPolicies(); renderGithub(); renderCompany();
    show(tab);
  }
  function show(t) {
    tab = t;
    for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-current', b.dataset.tab === t ? 'page' : 'false');
    for (const s of ['overview', 'controls', 'policies', 'github', 'company']) $(`t-${s}`).hidden = s !== t;
  }
  for (const b of document.querySelectorAll('.tabs button')) b.addEventListener('click', () => { if (b.dataset.tab === 'policies') closePolicy(); show(b.dataset.tab); });
  $('packet').addEventListener('click', (e) => { if (DEMO) { e.preventDefault(); toast('On your own Gatehouse this downloads a zip of policies, controls and evidence for your auditor.'); } });

  // ---------- overview ----------
  function renderOverview() {
    const s = state.summary;
    const C = 2 * Math.PI * 62;
    const fg = $('ring-fg');
    fg.setAttribute('stroke-dasharray', `${(s.readiness / 100) * C} ${C}`);
    $('ring-text').textContent = `${s.readiness}%`;
    $('o-title').textContent = state.profile.company ? `${state.profile.company}: SOC 2 readiness` : 'SOC 2 readiness';
    $('o-lead').textContent = `${s.ready} of ${s.total} controls are in place with current evidence. ${s.inProgress ? `${s.inProgress} more are in progress.` : ''}`.trim();
    $('o-ready').textContent = `${s.ready}/${s.total}`;
    $('o-overdue').textContent = s.overdue;
    $('o-due').textContent = s.dueSoon;
    $('o-policies').textContent = `${s.policiesApproved}/${s.policiesTotal}`;
    const steps = [];
    if (!state.profile.company) steps.push(['Fill in your company details, so the policies name the right people and tools.', () => show('company')]);
    for (const c of state.controls.filter((x) => x.state === 'overdue')) steps.push([`${c.id}: new evidence is due for "${c.title}".`, () => openControl(c.id)]);
    for (const c of state.controls.filter((x) => x.state === 'needs-evidence')) steps.push([`${c.id}: add evidence for "${c.title}".`, () => openControl(c.id)]);
    const drafts = state.policies.filter((p) => p.status !== 'approved');
    if (drafts.length) steps.push([`Read and approve ${drafts.length} polic${drafts.length === 1 ? 'y' : 'ies'}, starting with ${drafts[0].title}.`, () => { show('policies'); openPolicy(drafts[0].id); }]);
    for (const c of state.controls.filter((x) => x.state === 'not-started').slice(0, 4)) steps.push([`${c.id}: ${c.title}.`, () => openControl(c.id)]);
    $('next').replaceChildren(...steps.slice(0, 7).map(([t, go]) => el('li', {}, el('span', { 'aria-hidden': 'true', text: '›' }), el('button', { type: 'button', onclick: go, text: t }))));
    if (!steps.length) $('next').append(el('li', { class: 'quiet', text: 'Everything is in place. Keep adding evidence as it comes due.' }));
    $('areas').replaceChildren(...state.areas.map((a) => {
      const list = state.controls.filter((c) => c.area === a && c.status !== 'not-applicable');
      const ready = list.filter((c) => c.state === 'done' || c.state === 'due-soon').length;
      const fill = el('div', { class: 'fill' });
      fill.style.width = `${list.length ? (ready / list.length) * 100 : 0}%`;
      return el('div', {}, el('div', { class: 'label' }, el('span', { text: a }), el('span', { class: 'mute', text: `${ready} of ${list.length}` })), el('div', { class: 'track' }, fill));
    }));
  }

  // ---------- controls ----------
  function openControl(id) {
    open.add(id);
    $('filter').value = 'all';
    renderControls();
    show('controls');
    document.getElementById(`c-${id}`)?.scrollIntoView?.({ block: 'start' });
  }
  $('filter').addEventListener('change', renderControls);
  function controlCard(c) {
    const d = el('details', { class: 'control', id: `c-${c.id}`, open: open.has(c.id) });
    d.addEventListener('toggle', () => (d.open ? open.add(c.id) : open.delete(c.id)));
    const status = el('select', { name: 'status', 'aria-label': 'Status' }, ...['not-started', 'in-progress', 'done', 'not-applicable'].map((s) => el('option', { value: s, text: STATE_WORDS[s], selected: c.status === s })));
    const owner = el('input', { name: 'owner', value: c.owner ?? '', placeholder: 'Who does this' });
    const notes = el('textarea', { name: 'notes', placeholder: 'How you do this, in a sentence or two' });
    notes.value = c.notes ?? '';
    const save = async () => {
      try { await api(`/controls/${c.id}`, { method: 'PUT', body: { status: status.value, owner: owner.value, notes: notes.value } }); toast('Saved.'); await load(); } catch (e) { toast(e.message); }
    };
    const evTitle = el('input', { name: 'title', placeholder: 'What it is, like "Q1 access review"' });
    const evLink = el('input', { name: 'link', placeholder: 'Link to the file, or a short note' });
    const evErr = el('p', { class: 'error', hidden: true });
    const addEv = async () => {
      evErr.hidden = true;
      const v = evLink.value.trim();
      const body = /^https?:\/\//.test(v) ? { kind: 'link', title: evTitle.value, url: v } : { kind: 'note', title: evTitle.value, note: v };
      try { await api(`/controls/${c.id}/evidence`, { method: 'POST', body }); toast('Evidence added.'); await load(); } catch (e) { evErr.textContent = e.message; evErr.hidden = false; }
    };
    const delEv = async (eid) => { if (!confirm('Remove this evidence?')) return; try { await api(`/controls/${c.id}/evidence/${eid}`, { method: 'DELETE' }); await load(); } catch (e) { toast(e.message); } };
    d.append(
      el('summary', {}, el('span', { class: 'mono', text: c.id }), el('span', {}, el('b', { text: c.title }), c.owner ? el('span', { class: 'mute', text: ` · ${c.owner}` }) : null), el('span', { class: `pill ${c.state}`, text: STATE_WORDS[c.state] })),
      el('div', { class: 'body' },
        el('p', { text: c.what }),
        el('div', { class: 'ask' }, el('b', { text: 'What the auditor asks for: ' }), c.evidenceNeeded),
        el('div', { class: 'meta' }, el('span', { text: `Criteria: ${c.criteria.join(', ')}` }), el('span', { text: state.frequencies[c.frequency] }), el('span', {}, 'Policy: ', el('button', { class: 'btn small', type: 'button', onclick: () => { show('policies'); openPolicy(c.policy); }, text: state.policies.find((p) => p.id === c.policy)?.title ?? c.policy })), c.dueAt ? el('span', { text: `Next evidence due ${date(c.dueAt)}` }) : null),
        el('div', { class: 'grid3' }, el('label', {}, 'Status', status), el('label', {}, 'Owner', owner)),
        el('label', {}, 'Notes', notes),
        el('div', { class: 'actions' }, el('button', { class: 'btn primary', type: 'button', onclick: save, text: 'Save' })),
        el('h3', { text: `Evidence (${c.evidence.length})` }),
        c.evidence.length ? el('ul', { class: 'evidence' }, ...c.evidence.map((e) => el('li', {},
          el('div', { class: 'what' }, e.url ? el('a', { href: e.url, target: '_blank', rel: 'noopener noreferrer', text: e.title }) : el('b', { text: e.title }), el('span', { class: 'mute', text: `${date(e.at)}${e.by ? ` · ${e.by}` : ''}${e.kind === 'check' ? ' · automatic check' : e.kind === 'policy' ? ' · policy approval' : ''}` }), e.note ? el('pre', { text: e.note }) : null),
          el('button', { class: 'btn small danger', type: 'button', onclick: () => delEv(e.id), text: 'Remove' })))) : el('p', { class: 'mute', text: 'No evidence yet. Keep files in your own Drive or Notion and link them here.' }),
        el('div', { class: 'ev-form' }, el('label', {}, 'Add evidence', evTitle), el('label', {}, el('span', { class: 'hint', text: 'Link or note' }), evLink), el('button', { class: 'btn', type: 'button', onclick: addEv, text: 'Add' })),
        evErr));
    return d;
  }
  function renderControls() {
    const f = $('filter').value;
    const keep = (c) => f === 'all' || (f === 'todo' && ['not-started', 'in-progress', 'needs-evidence'].includes(c.state)) || (f === 'attention' && ['overdue', 'due-soon'].includes(c.state)) || (f === 'done' && ['done', 'due-soon', 'not-applicable'].includes(c.state));
    $('control-list').replaceChildren(...state.areas.map((a) => {
      const list = state.controls.filter((c) => c.area === a && keep(c));
      return list.length ? el('div', { class: 'area' }, el('h2', { text: a }), ...list.map(controlCard)) : null;
    }).filter(Boolean));
    if (!$('control-list').children.length) $('control-list').append(el('p', { class: 'card quiet', text: 'Nothing to show with this filter.' }));
  }

  // ---------- policies ----------
  function renderPolicies() {
    $('policy-list').replaceChildren(...state.policies.map((p) => el('button', { class: 'policy-row', type: 'button', onclick: () => openPolicy(p.id) },
      el('span', {}, p.title, p.edited ? el('span', { class: 'mute', text: ' · edited' }) : null),
      el('span', { class: `pill ${p.status}`, text: p.approvedAt ? `${POLICY_WORDS[p.status]} ${date(p.approvedAt)}` : POLICY_WORDS[p.status] }))));
  }
  async function openPolicy(id) {
    let out;
    try { out = await api(`/policies/${id}`); } catch (e) { return toast(e.message); }
    policyId = id;
    $('policy-home').hidden = true;
    $('policy-view').hidden = false;
    $('pv-title').textContent = out.policy.title;
    $('pv-status').className = `pill ${out.policy.status}`;
    $('pv-status').textContent = out.policy.approvedAt ? `${POLICY_WORDS[out.policy.status]}: ${out.policy.approvedBy}, ${date(out.policy.approvedAt)}` : POLICY_WORDS[out.policy.status];
    $('pv-text').value = out.markdown.replace(/\n---\n\nApproved by [^\n]*\n$/, '\n');
    $('pv-reset').hidden = !out.edited;
    $('pv-download').href = DEMO ? '#' : new URL(`api/policies/${id}.md`, ROOT).href;
    $('approve-error').hidden = true;
    show('policies');
  }
  function closePolicy() { policyId = null; $('policy-home').hidden = false; $('policy-view').hidden = true; }
  $('policy-back').addEventListener('click', closePolicy);
  $('pv-save').addEventListener('click', async () => {
    try { await api(`/policies/${policyId}`, { method: 'PUT', body: { text: $('pv-text').value } }); toast('Saved. Approve it again when it\'s ready.'); await load(); await openPolicy(policyId); } catch (e) { toast(e.message); }
  });
  $('pv-reset').addEventListener('click', async () => {
    if (!confirm('Throw away your changes and go back to the template?')) return;
    try { await api(`/policies/${policyId}`, { method: 'PUT', body: { text: null } }); await load(); await openPolicy(policyId); } catch (e) { toast(e.message); }
  });
  $('pv-download').addEventListener('click', (e) => { if (DEMO) { e.preventDefault(); toast('The demo has no file to download.'); } });
  $('approve-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('approve-error').hidden = true;
    try { await api(`/policies/${policyId}/approve`, { method: 'POST', body: { by: $('approve-by').value } }); toast('Approved.'); await load(); await openPolicy(policyId); } catch (err) { $('approve-error').textContent = err.message; $('approve-error').hidden = false; }
  });

  // ---------- GitHub ----------
  function renderGithub() {
    const g = state.github;
    $('gh-token').hidden = g.tokenSet;
    const f = $('gh-form');
    f.elements.namedItem('org').value = g.org ?? '';
    f.elements.namedItem('repos').value = (g.repos ?? []).join('\n');
    $('gh-run').disabled = !g.tokenSet;
    const c = state.checks;
    $('gh-when').textContent = c ? `Last run ${new Date(c.at).toLocaleString()}.` : 'Not run yet.';
    $('gh-results').replaceChildren(...(c?.results ?? []).map((r) => el('li', {}, el('span', { class: r.ok === true ? 'ok' : r.ok === false ? 'bad' : 'unk', text: r.ok === true ? '✓' : r.ok === false ? '✗' : '?', 'aria-label': r.ok === true ? 'Passed' : r.ok === false ? 'Failed' : 'Unknown' }), el('div', {}, el('b', { text: r.title }), el('div', { class: 'mute', text: r.detail })))));
  }
  $('gh-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('gh-error').hidden = true;
    const f = e.target;
    try { await api('/github', { method: 'PUT', body: { org: f.elements.namedItem('org').value, repos: f.elements.namedItem('repos').value } }); toast('Saved.'); await load(); } catch (err) { $('gh-error').textContent = err.message; $('gh-error').hidden = false; }
  });
  $('gh-run').addEventListener('click', async () => {
    $('gh-error').hidden = true;
    $('gh-run').disabled = true;
    try { await api('/github/run', { method: 'POST' }); toast('Checks finished.'); await load(); } catch (err) { $('gh-error').textContent = err.message; $('gh-error').hidden = false; } finally { $('gh-run').disabled = !state.github.tokenSet; }
  });

  // ---------- company ----------
  function renderCompany() {
    $('profile-fields').replaceChildren(...state.profileFields.map(([k, label, eg]) => el('label', {}, label, el('input', { name: k, value: state.profile[k] ?? '', placeholder: eg }))));
  }
  $('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(state.profileFields.map(([k]) => [k, e.target.elements.namedItem(k).value]));
    try { await api('/profile', { method: 'PUT', body }); toast('Saved. The policies now use these details.'); await load(); } catch (err) { toast(err.message); }
  });

  // ---------- the demo ----------
  let demo = null;
  async function demoModules() {
    if (window.GatehouseDemoModules) return window.GatehouseDemoModules;
    const [controls, policies] = await Promise.all([import(new URL('lib/controls.js', ROOT).href), import(new URL('lib/policies.js', ROOT).href)]);
    return { controls, policies };
  }
  async function demoApi(path, method, body) {
    if (!demo) {
      const m = await demoModules();
      const now = Date.now();
      const ago = (d) => new Date(now - d * DAY).toISOString();
      const controls = {};
      const done = (id, owner, days, title, url) => { controls[id] = { status: 'done', owner, notes: '', evidence: [{ id: `e${id}`, kind: url ? 'link' : 'note', title, url: url ?? '', note: url ? '' : 'Recorded in the demo.', at: ago(days), by: owner }] }; };
      done('GOV-1', 'Jordan Lee', 120, 'Named in the Information Security Policy');
      done('ACC-1', 'Jordan Lee', 40, '1Password admin screenshot', 'https://drive.example.com/1password');
      done('ACC-2', 'Jordan Lee', 85, 'Two-factor settings for Google and AWS', 'https://drive.example.com/2fa');
      done('ACC-3', 'Jordan Lee', 100, 'Q3 access review', 'https://drive.example.com/q3-access');
      done('CHG-1', 'Jordan Lee', 20, 'Branch protection on api and web', 'https://drive.example.com/branch-rules');
      done('CHG-2', 'Ana Ortiz', 20, 'CI run on a recent pull request', 'https://drive.example.com/ci');
      done('OPS-3', 'Ana Ortiz', 12, 'Dependabot alerts, December', 'https://drive.example.com/dependabot');
      done('DAT-1', 'Jordan Lee', 200, 'Encryption settings for RDS and S3', 'https://drive.example.com/encryption');
      done('BCP-1', 'Ana Ortiz', 60, 'Backup settings', 'https://drive.example.com/backups');
      done('PPL-2', 'Priya Shah', 150, 'Training completions 2026', 'https://drive.example.com/training');
      controls['ACC-7'] = { status: 'done', owner: 'Priya Shah', notes: 'Kandji enforces disk encryption.', evidence: [] };
      for (const id of ['INC-1', 'RSK-1', 'OPS-1', 'PPL-4']) controls[id] = { status: 'in-progress', owner: 'Jordan Lee', notes: '', evidence: [] };
      controls['RSK-5'] = { status: 'not-applicable', owner: '', notes: 'Decided against cyber insurance for now.', evidence: [] };
      const policies = { 'information-security': { approvedBy: 'Sam Rivera', approvedAt: ago(130) }, 'access-control': { approvedBy: 'Sam Rivera', approvedAt: ago(130) }, 'change-management': { approvedBy: 'Sam Rivera', approvedAt: ago(90) }, encryption: { approvedBy: 'Sam Rivera', approvedAt: ago(90) } };
      const profile = Object.fromEntries(m.policies.PROFILE_FIELDS.map(([k, , eg]) => [k, eg]));
      demo = { m, controls, policies, profile, github: { org: 'acme-analytics', repos: ['acme-analytics/api', 'acme-analytics/web'] }, checks: { at: ago(12), results: [
        { check: 'github-2fa', ok: true, title: 'acme-analytics requires two-factor sign-in', detail: 'Every member must use two-factor authentication.' },
        { check: 'github-branch-protection', ok: true, title: 'acme-analytics/api: main needs 1 approving review', detail: 'Admins have to follow the rule too. Status checks must pass.' },
        { check: 'github-dependabot', ok: true, title: 'acme-analytics/api: Dependabot alerts are on', detail: 'Vulnerable dependencies are flagged.' },
        { check: 'github-secret-scanning', ok: false, title: 'acme-analytics/web: secret scanning is off', detail: 'Turn it on in the repository\'s settings, under Code security.' },
      ] } };
    }
    const { m } = demo;
    const C = m.controls;
    const rec = (id) => (demo.controls[id] ??= { status: 'not-started', owner: '', notes: '', evidence: [] });
    const control = (id) => {
      const c = C.byId[id]; const r = demo.controls[id] ?? { status: 'not-started', owner: '', notes: '', evidence: [] };
      const last = r.evidence[0]?.at ?? null; const every = C.FREQUENCIES[c.frequency];
      const dueAt = r.status === 'done' && last && every ? new Date(Date.parse(last) + every * DAY).toISOString() : null;
      let st = r.status;
      if (r.status === 'done' && !last) st = 'needs-evidence'; else if (dueAt && Date.parse(dueAt) < Date.now()) st = 'overdue'; else if (dueAt && Date.parse(dueAt) - Date.now() < 14 * DAY) st = 'due-soon';
      return { ...c, ...r, lastEvidenceAt: last, dueAt, state: st };
    };
    const policies = () => m.policies.POLICIES.map((p) => { const r = demo.policies[p.id] ?? {}; return { id: p.id, title: p.title, edited: Boolean(r.text), approvedBy: r.approvedBy ?? null, approvedAt: r.approvedAt ?? null, status: r.approvedAt ? 'approved' : 'draft' }; });
    let x;
    if (path === '/state') {
      const controls = C.CONTROLS.map((c) => control(c.id));
      const list = controls.filter((c) => c.status !== 'not-applicable');
      const pol = policies();
      return { profile: demo.profile, profileFields: m.policies.PROFILE_FIELDS, areas: C.AREAS, frequencies: C.FREQUENCY_WORDS, controls, policies: pol, github: { ...demo.github, tokenSet: true }, checks: demo.checks, setup: { passwordSet: true },
        summary: { total: list.length, ready: list.filter((c) => ['done', 'due-soon'].includes(c.state)).length, readiness: Math.round((list.filter((c) => ['done', 'due-soon'].includes(c.state)).length / list.length) * 100), inProgress: list.filter((c) => c.status === 'in-progress').length, overdue: list.filter((c) => c.state === 'overdue').length, dueSoon: list.filter((c) => c.state === 'due-soon').length, needsEvidence: list.filter((c) => c.state === 'needs-evidence').length, policiesApproved: pol.filter((p) => p.status === 'approved').length, policiesTotal: pol.length } };
    }
    if (path === '/profile') { Object.assign(demo.profile, body); return { profile: demo.profile }; }
    if (path === '/github') { demo.github = { org: body.org, repos: String(body.repos).split(/\s+/).filter(Boolean) }; return { github: demo.github }; }
    if (path === '/github/run') { demo.checks = { ...demo.checks, at: new Date().toISOString() }; return { checks: demo.checks }; }
    if ((x = /^\/controls\/([A-Z]{3}-\d+)(\/evidence)?(?:\/(\w+))?$/.exec(path))) {
      const r = rec(x[1]);
      if (!x[2]) { Object.assign(r, body); return { control: control(x[1]) }; }
      if (method === 'POST') {
        if (!String(body.title || '').trim()) throw new Error('Give the evidence a short name, like "Q3 access review".');
        r.evidence.unshift({ id: `e${Date.now()}`, ...body, at: new Date().toISOString(), by: 'You' });
        return { control: control(x[1]) };
      }
      r.evidence = r.evidence.filter((e) => e.id !== x[3]);
      return { control: control(x[1]) };
    }
    if ((x = /^\/policies\/([a-z-]+)(\/approve)?$/.exec(path))) {
      const r = (demo.policies[x[1]] ??= {});
      if (x[2]) { if (!String(body.by || '').trim()) throw new Error('Type the name of the person approving it.'); r.approvedBy = body.by; r.approvedAt = new Date().toISOString(); }
      else if (method === 'PUT') { r.text = body.text || null; r.approvedAt = null; r.approvedBy = null; }
      const md = m.policies.renderPolicy(x[1], demo.profile, r);
      return { markdown: md, edited: Boolean(r.text), policy: policies().find((p) => p.id === x[1]) };
    }
    throw new Error('The demo can\'t do that.');
  }

  load();
})();
