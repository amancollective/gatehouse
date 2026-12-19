// Runs Gatehouse.
//   /app/   your dashboard: readiness, controls, evidence, policies and the auditor packet
// Settings:
//   PORT, HOST              where to listen (default 127.0.0.1:8080; set HOST=0.0.0.0 on a server)
//   GATEHOUSE_PASSWORD      your dashboard password (needed when not on your own computer)
//   GITHUB_TOKEN            optional: lets Gatehouse read your GitHub settings as evidence
//   GATEHOUSE_DATA_DIR      where everything is kept (default ./data)
//   GATEHOUSE_TRUST_PROXY   set to 1 behind a proxy such as Render's
//   GATEHOUSE_SECRET        signs sign-in cookies (made and kept in the data folder if not set)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Store, InputError } from './src/store.js';
import { AREAS, FREQUENCY_WORDS } from './src/controls.js';
import { PROFILE_FIELDS, POLICIES } from './src/policies.js';
import { runGithubChecks } from './src/github.js';
import { zip } from './src/zip.js';
import { sameText, loadSecret, sessions, readCookie, sessionCookie, limiter, COOKIE } from './src/auth.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.join(here, 'site');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const LOOPBACK = (ip) => ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';

export function staticFile(urlPath) {
  let rel;
  try { rel = decodeURIComponent(urlPath); } catch { return null; }
  if (rel.endsWith('/')) rel += 'index.html';
  const parts = rel.split('/').filter(Boolean);
  if (!parts.length || !['app', 'shared', 'fonts', 'logo.svg', 'favicon.svg'].includes(parts[0])) return null;
  if (parts.some((p) => p === '..' || p.startsWith('.'))) return null;
  const file = path.join(SITE, ...parts);
  return file.startsWith(SITE + path.sep) ? file : null;
}

/** A CSV cell that spreadsheets won't run as a formula. */
const cell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows) => `${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;

/** The auditor packet: every policy, the control list, the evidence index and the latest checks. */
export function packet(store) {
  const p = store.config.profile;
  const when = store.iso().slice(0, 10);
  const s = store.summary();
  const files = [{
    name: 'README.txt',
    data: `SOC 2 readiness packet for ${p.company || 'your company'}\nMade with Gatehouse on ${when}.\n\n${s.ready} of ${s.total} controls are in place with current evidence (${s.readiness}%).\n${s.policiesApproved} of ${s.policiesTotal} policies are approved.\n\nWhat's inside:\n  policies/        each security policy, as Markdown\n  controls.csv     every control, its SOC 2 criteria, status, owner and when evidence is next due\n  evidence.csv     every piece of evidence, with dates and links\n  github-checks.json  the latest automatic GitHub checks, if any\n\nLinks in evidence.csv point to files kept in your own Drive, Notion or similar. Share them with your auditor there.\n`,
  }];
  for (const pol of POLICIES) files.push({ name: `policies/${pol.id}.md`, data: store.policyMarkdown(pol.id) });
  const controls = store.controls();
  files.push({ name: 'controls.csv', data: csv([['id', 'area', 'control', 'criteria', 'status', 'owner', 'how often', 'last evidence', 'evidence next due', 'evidence items', 'what auditors ask for'], ...controls.map((c) => [c.id, c.area, c.title, c.criteria.join(' '), c.state, c.owner, FREQUENCY_WORDS[c.frequency], c.lastEvidenceAt?.slice(0, 10) ?? '', c.dueAt?.slice(0, 10) ?? '', c.evidence.length, c.evidenceNeeded])]) });
  files.push({ name: 'evidence.csv', data: csv([['control', 'date', 'kind', 'title', 'link', 'by', 'note'], ...controls.flatMap((c) => c.evidence.map((e) => [c.id, e.at.slice(0, 10), e.kind, e.title, e.url, e.by, e.note]))]) });
  if (store.state.checks) files.push({ name: 'github-checks.json', data: JSON.stringify(store.state.checks, null, 2) });
  return zip(files, new Date(store.now()));
}

export function createServer({ env = process.env, dataDir, log = console.log, now = () => Date.now(), fetch: doFetch = fetch } = {}) {
  const dir = dataDir ?? env.GATEHOUSE_DATA_DIR ?? path.join(here, 'data');
  const store = new Store(dir, { now });
  const password = env.GATEHOUSE_PASSWORD || '';
  const trustProxy = env.GATEHOUSE_TRUST_PROXY === '1';
  const token = env.GITHUB_TOKEN || '';
  const auth = sessions(loadSecret(env, dir), { now });
  const version = crypto.createHash('sha256').update(password).digest('hex').slice(0, 12);
  const loginLimit = limiter({ max: 10, windowMs: 15 * 60e3, now });
  let checking = false;

  const send = (res, status, data, extra = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra });
    res.end(JSON.stringify(data));
  };
  const remoteOf = (req) => {
    const fwd = req.headers['x-forwarded-for'];
    return trustProxy ? String(fwd || '').split(',').pop().trim() || req.socket.remoteAddress : req.socket.remoteAddress;
  };
  const isAdmin = (req) => {
    const s = auth.read(readCookie(req.headers.cookie, COOKIE));
    if (s?.who === 'admin' && password && s.version === version) return true;
    return !password && LOOPBACK(remoteOf(req)) && !(req.headers['x-forwarded-for'] && !trustProxy);
  };
  async function readJson(req, max = 200000) {
    const chunks = [];
    let size = 0;
    for await (const c of req) { size += c.length; if (size > max) throw new InputError('That request is too big.'); chunks.push(c); }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { throw new InputError("The request isn't valid JSON."); }
  }
  const download = (res, type, name, body) => { res.writeHead(200, { 'Content-Type': type, 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(body); };

  async function api(req, res, url) {
    const method = req.method;
    const route = url.pathname.replace(/\/+$/, '');
    let m;
    if (route === '/api/login' && method === 'POST') {
      if (req.headers['x-gatehouse'] !== '1') return send(res, 403, { error: 'Sign in from the dashboard.' });
      if (!loginLimit.take(remoteOf(req))) return send(res, 429, { error: 'Too many tries. Wait 15 minutes and try again.' });
      const b = await readJson(req, 10000);
      if (!password || !sameText(String(b.password ?? ''), password)) return send(res, 401, { error: password ? 'That password isn\'t right.' : 'Set GATEHOUSE_PASSWORD to sign in from another computer.' });
      return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(auth.make('admin', version), { secure: trustProxy || req.socket.encrypted }) });
    }
    if (route === '/api/logout' && method === 'POST') return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', {}) });
    if (!isAdmin(req)) return send(res, 401, { error: 'Please sign in.', passwordSet: Boolean(password) });
    if (method !== 'GET' && req.headers['x-gatehouse'] !== '1') return send(res, 403, { error: 'Changes must come from the dashboard.' });

    if (route === '/api/state' && method === 'GET') {
      return send(res, 200, {
        profile: store.config.profile, profileFields: PROFILE_FIELDS, areas: AREAS, frequencies: FREQUENCY_WORDS,
        controls: store.controls(), policies: store.policies(), summary: store.summary(),
        github: { ...store.config.github, tokenSet: Boolean(token) }, checks: store.state.checks,
        setup: { passwordSet: Boolean(password) },
      });
    }
    if (route === '/api/profile' && method === 'PUT') return send(res, 200, { profile: store.setProfile(await readJson(req)) });
    if (route === '/api/github' && method === 'PUT') return send(res, 200, { github: store.setGithub(await readJson(req)) });
    if (route === '/api/github/run' && method === 'POST') {
      if (checking) return send(res, 409, { error: 'The GitHub checks are already running.' });
      if (!token) return send(res, 400, { error: 'Set GITHUB_TOKEN first, then restart Gatehouse.' });
      if (!store.config.github.org && !store.config.github.repos.length) return send(res, 400, { error: 'Add your GitHub organization or some repositories first.' });
      checking = true;
      try {
        const results = await runGithubChecks({ token, org: store.config.github.org, repos: store.config.github.repos, fetch: doFetch });
        return send(res, 200, { checks: store.recordChecks(results) });
      } catch (e) {
        return send(res, 502, { error: `Couldn't reach GitHub: ${e.message}` });
      } finally { checking = false; }
    }
    if ((m = /^\/api\/controls\/([A-Z]{3}-\d{1,2})(?:\/evidence(?:\/([a-f0-9]{10}))?)?$/.exec(route))) {
      const [, id, eid] = m;
      const isEvidence = route.includes('/evidence');
      if (!store.control(id)) return send(res, 404, { error: 'That control isn\'t in Gatehouse.' });
      if (!isEvidence && method === 'PUT') return send(res, 200, { control: store.updateControl(id, await readJson(req)) });
      if (isEvidence && !eid && method === 'POST') { const b = await readJson(req); const kind = b.kind === 'note' ? 'note' : 'link'; store.addEvidence(id, { ...b, kind }); return send(res, 201, { control: store.control(id) }); }
      if (isEvidence && eid && method === 'DELETE') { store.removeEvidence(id, eid); return send(res, 200, { control: store.control(id) }); }
    }
    if ((m = /^\/api\/policies\/([a-z-]{3,40})(\/approve|\.md)?$/.exec(route))) {
      const [, id, sub] = m;
      const md = store.policyMarkdown(id);
      if (md == null) return send(res, 404, { error: 'That policy isn\'t in Gatehouse.' });
      if (!sub && method === 'GET') return send(res, 200, { markdown: md, edited: Boolean(store.policyRecord(id).text), policy: store.policies().find((p) => p.id === id) });
      if (!sub && method === 'PUT') { const b = await readJson(req); return send(res, 200, { policy: store.editPolicy(id, b.text ?? null), markdown: store.policyMarkdown(id) }); }
      if (sub === '/approve' && method === 'POST') { const b = await readJson(req); return send(res, 200, { policy: store.approvePolicy(id, b.by) }); }
      if (sub === '.md' && method === 'GET') return download(res, 'text/markdown; charset=utf-8', `${id}.md`, md);
    }
    if (route === '/api/packet.zip' && method === 'GET') {
      const name = `${(store.config.profile.company || 'company').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'company'}-soc2-packet-${store.iso().slice(0, 10)}.zip`;
      return download(res, 'application/zip', name, packet(store));
    }
    return send(res, 404, { error: 'Not found.' });
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname === '/health') return send(res, 200, { ok: true });
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end(); }
      if (url.pathname === '/' || url.pathname === '/app') { res.writeHead(302, { Location: '/app/' }); return res.end(); }
      const file = staticFile(url.pathname);
      if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Not found.'); }
      const headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
      if (file.endsWith('.html')) headers['Content-Security-Policy'] = CSP;
      res.writeHead(200, headers);
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).pipe(res);
    } catch (e) {
      const status = e instanceof InputError ? 400 : 500;
      if (status === 500) log(e);
      if (res.headersSent) return res.end();
      send(res, status, { error: status === 500 ? 'Something went wrong.' : e.message });
    }
  });
  Object.assign(server, { store, password });
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8080;
  let server;
  try { server = createServer(); } catch (e) { console.error(e.message); process.exit(1); }
  server.listen(port, process.env.HOST || '127.0.0.1', () => {
    console.log(`Gatehouse is running at http://localhost:${port}/app/`);
    if (!server.password) console.log('  No GATEHOUSE_PASSWORD set, so the dashboard only works from this computer.');
  });
  process.on('SIGTERM', () => process.exit(0));
  process.on('SIGINT', () => process.exit(0));
}
