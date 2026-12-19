import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../server.mjs';
import { crc32 } from '../src/zip.js';

export const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gatehouse-'));
export const NOW = Date.parse('2026-12-18T10:00:00Z');

export async function start(env = {}, { dataDir = tmpDir(), clock = { t: NOW }, fetch: doFetch } = {}) {
  const server = createServer({ env, dataDir, log: () => {}, now: () => clock.t, fetch: doFetch });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie = '';
  const call = async (p, { method = 'GET', body, headers = {} } = {}) => {
    const r = await fetch(base + p, { method, headers: { ...(method !== 'GET' ? { 'X-Gatehouse': '1' } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
    const sc = r.headers.get('set-cookie');
    if (sc) cookie = sc.split(';')[0];
    return r;
  };
  const json = async (p, o) => (await call(p, o)).json();
  return { server, base, call, json, clock, dataDir, signOut: () => { cookie = ''; }, close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }) };
}

/** Reads a stored (uncompressed) zip and checks every file's CRC. */
export function unzip(buf) {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = buf.readUInt16LE(end + 10);
  let p = buf.readUInt32LE(end + 16);
  const out = {};
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad central directory');
    const crc = buf.readUInt32LE(p + 16);
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString('utf8');
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error('bad local header');
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + size);
    if (crc32(data) !== crc) throw new Error(`bad crc for ${name}`);
    out[name] = data.toString('utf8');
    p += 46 + nameLen;
  }
  return out;
}

/** A pretend GitHub API. */
export function fakeGithub({ twoFactor = true, repos = {} } = {}) {
  const calls = [];
  const reply = (status, body) => ({ status, json: async () => body });
  const f = async (url, init) => {
    calls.push({ url, auth: init.headers.Authorization });
    const p = new URL(url).pathname;
    let m;
    if ((m = /^\/orgs\/([^/]+)$/.exec(p))) return reply(200, { login: m[1], two_factor_requirement_enabled: twoFactor });
    if ((m = /^\/repos\/([^/]+\/[^/]+)$/.exec(p))) { const r = repos[m[1]]; return r ? reply(200, { default_branch: 'main', security_and_analysis: { secret_scanning: { status: r.secretScanning ? 'enabled' : 'disabled' } } }) : reply(404, { message: 'Not Found' }); }
    if ((m = /^\/repos\/([^/]+\/[^/]+)\/branches\/main\/protection$/.exec(p))) { const r = repos[m[1]]; return r?.reviews != null ? reply(200, { required_pull_request_reviews: { required_approving_review_count: r.reviews }, enforce_admins: { enabled: true }, required_status_checks: { contexts: ['test'] } }) : reply(404, { message: 'Branch not protected' }); }
    if ((m = /^\/repos\/([^/]+\/[^/]+)\/vulnerability-alerts$/.exec(p))) return repos[m[1]]?.dependabot ? reply(204) : reply(404, {});
    return reply(404, {});
  };
  f.calls = calls;
  return f;
}
