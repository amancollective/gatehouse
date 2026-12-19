// Gatehouse's data, kept as JSON files in the data folder:
//   config.json   your company profile and GitHub settings
//   state.json    progress on each control, evidence, policy edits and approvals,
//                 and the latest GitHub check results
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CONTROLS, FREQUENCIES, byId } from './controls.js';
import { POLICIES, PROFILE_FIELDS, renderPolicy, policyById } from './policies.js';

export class InputError extends Error {}
const DAY = 86400000;
const STATUSES = ['not-started', 'in-progress', 'done', 'not-applicable'];
const text = (v, max) => String(v ?? '').trim().slice(0, max);

function writeJson(file, data) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
  fs.renameSync(tmp, file);
}
function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return fallback; throw e; }
}

export class Store {
  constructor(dir, { now = () => Date.now() } = {}) {
    this.dir = dir;
    this.now = now;
    fs.mkdirSync(dir, { recursive: true });
    this.configFile = path.join(dir, 'config.json');
    this.stateFile = path.join(dir, 'state.json');
    this.config = { profile: {}, github: { org: '', repos: [] }, ...readJson(this.configFile, {}) };
    this.state = { controls: {}, policies: {}, checks: null, ...readJson(this.stateFile, {}) };
  }
  iso() { return new Date(this.now()).toISOString(); }
  saveConfig() { writeJson(this.configFile, this.config); }
  save() { writeJson(this.stateFile, this.state); }

  // ----- profile and settings -----
  setProfile(input) {
    for (const [k] of PROFILE_FIELDS) if (input[k] !== undefined) this.config.profile[k] = text(input[k], 200);
    this.saveConfig();
    return this.config.profile;
  }
  setGithub({ org, repos }) {
    if (org !== undefined) {
      org = text(org, 100);
      if (org && !/^[A-Za-z0-9-]+$/.test(org)) throw new InputError('The organization name is the part after github.com/, like acme-inc.');
      this.config.github.org = org;
    }
    if (repos !== undefined) {
      const list = (Array.isArray(repos) ? repos : String(repos).split(/[\s,]+/)).map((r) => text(r, 200).replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/$/, '')).filter(Boolean);
      for (const r of list) if (!/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(r)) throw new InputError(`"${r}" should look like owner/repository.`);
      if (list.length > 50) throw new InputError('Gatehouse checks up to 50 repositories.');
      this.config.github.repos = [...new Set(list)];
    }
    this.saveConfig();
    return this.config.github;
  }

  // ----- controls -----
  record(id) { return (this.state.controls[id] ??= { status: 'not-started', owner: '', notes: '', evidence: [], updatedAt: null }); }
  updateControl(id, input) {
    if (!byId[id]) return null;
    const r = this.record(id);
    if (input.status !== undefined) {
      if (!STATUSES.includes(input.status)) throw new InputError('Status should be not started, in progress, done or not applicable.');
      r.status = input.status;
    }
    if (input.owner !== undefined) r.owner = text(input.owner, 100);
    if (input.notes !== undefined) r.notes = text(input.notes, 4000);
    r.updatedAt = this.iso();
    this.save();
    return this.control(id);
  }
  addEvidence(id, input, { save = true } = {}) {
    if (!byId[id]) return null;
    const kind = ['link', 'note', 'check', 'policy'].includes(input.kind) ? input.kind : 'link';
    const e = { id: crypto.randomBytes(5).toString('hex'), kind, title: text(input.title, 200), url: text(input.url, 1000), note: text(input.note, 4000), at: input.at ?? this.iso(), by: text(input.by, 100) };
    if (!e.title) throw new InputError('Give the evidence a short name, like "Q3 access review".');
    if (kind === 'link' && !/^https?:\/\/\S+$/.test(e.url)) throw new InputError('The link should start with https://. Keep the file in your own Drive or Notion and paste its link here.');
    const r = this.record(id);
    r.evidence.unshift(e);
    r.evidence = r.evidence.slice(0, 200);
    r.updatedAt = this.iso();
    if (save) this.save();
    return e;
  }
  removeEvidence(id, eid) {
    const r = this.state.controls[id];
    if (!r) return false;
    const before = r.evidence.length;
    r.evidence = r.evidence.filter((e) => e.id !== eid);
    this.save();
    return r.evidence.length < before;
  }
  /** A control with its progress and whether its evidence is current. */
  control(id) {
    const c = byId[id];
    if (!c) return null;
    const r = this.state.controls[id] ?? { status: 'not-started', owner: '', notes: '', evidence: [] };
    const last = r.evidence[0]?.at ?? null;
    const every = FREQUENCIES[c.frequency];
    const dueAt = r.status === 'done' && last && every ? new Date(Date.parse(last) + every * DAY).toISOString() : null;
    const t = this.now();
    let state = r.status;
    if (r.status === 'done' && !last) state = 'needs-evidence';
    else if (dueAt && Date.parse(dueAt) < t) state = 'overdue';
    else if (dueAt && Date.parse(dueAt) - t < 14 * DAY) state = 'due-soon';
    return { ...c, ...r, lastEvidenceAt: last, dueAt, state };
  }
  controls() { return CONTROLS.map((c) => this.control(c.id)); }
  summary() {
    const list = this.controls().filter((c) => c.status !== 'not-applicable');
    const ready = list.filter((c) => c.state === 'done' || c.state === 'due-soon').length;
    const policies = this.policies();
    return {
      total: list.length, ready, readiness: list.length ? Math.round((ready / list.length) * 100) : 0,
      inProgress: list.filter((c) => c.status === 'in-progress').length,
      overdue: list.filter((c) => c.state === 'overdue').length,
      dueSoon: list.filter((c) => c.state === 'due-soon').length,
      needsEvidence: list.filter((c) => c.state === 'needs-evidence').length,
      policiesApproved: policies.filter((p) => p.status === 'approved').length,
      policiesTotal: policies.length,
    };
  }

  // ----- policies -----
  policyRecord(id) { return this.state.policies[id] ?? {}; }
  policies() {
    const t = this.now();
    return POLICIES.map((p) => {
      const r = this.policyRecord(p.id);
      const stale = r.approvedAt && t - Date.parse(r.approvedAt) > 366 * DAY;
      return { id: p.id, title: p.title, edited: Boolean(r.text), approvedBy: r.approvedBy ?? null, approvedAt: r.approvedAt ?? null, status: !r.approvedAt ? 'draft' : stale ? 'review-due' : 'approved' };
    });
  }
  policyMarkdown(id) {
    if (!policyById[id]) return null;
    const r = this.policyRecord(id);
    let md = renderPolicy(id, this.config.profile, r);
    if (r.approvedAt) md += `\n---\n\nApproved by ${r.approvedBy} on ${r.approvedAt.slice(0, 10)}.\n`;
    return md;
  }
  editPolicy(id, textIn) {
    if (!policyById[id]) return null;
    const r = (this.state.policies[id] ??= {});
    r.text = textIn == null || textIn === '' ? null : text(textIn, 100000);
    // A changed policy needs approving again.
    r.approvedAt = null;
    r.approvedBy = null;
    this.save();
    return this.policies().find((p) => p.id === id);
  }
  approvePolicy(id, by) {
    if (!policyById[id]) return null;
    by = text(by, 100);
    if (!by) throw new InputError('Type the name of the person approving it.');
    const r = (this.state.policies[id] ??= {});
    r.approvedBy = by;
    r.approvedAt = this.iso();
    this.addEvidence('GOV-2', { kind: 'policy', title: `${policyById[id].title} approved`, by, note: `Approved by ${by}.` }, { save: false });
    this.save();
    return this.policies().find((p) => p.id === id);
  }

  // ----- GitHub checks -----
  recordChecks(results) {
    this.state.checks = { at: this.iso(), results };
    const byControl = {};
    for (const r of results) if (r.control) (byControl[r.control] ??= []).push(r);
    for (const [control, rs] of Object.entries(byControl)) {
      const passed = rs.filter((r) => r.ok === true).length;
      // Only a clean result counts as evidence; failures show on the control until they're fixed.
      if (passed !== rs.length) continue;
      this.addEvidence(control, { kind: 'check', title: `GitHub check passed (${rs.length} item${rs.length === 1 ? '' : 's'})`, note: rs.map((r) => `${r.ok === true ? 'Pass' : r.ok === false ? 'Fail' : 'Unknown'}: ${r.title}`).join('\n') }, { save: false });
    }
    this.save();
    return this.state.checks;
  }
}
