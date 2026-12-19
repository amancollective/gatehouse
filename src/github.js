// Collects evidence from GitHub: two-factor sign-in for the organization, and for
// each repository, branch protection, Dependabot alerts and secret scanning.
// Needs a token that can read the organization and repository settings (see the README).
const API = 'https://api.github.com';

async function get(fetchFn, token, path) {
  const res = await fetchFn(`${API}${path}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'Gatehouse' } });
  let body = null;
  try { body = res.status === 204 ? null : await res.json(); } catch { /* none */ }
  return { status: res.status, body };
}

/**
 * Runs every GitHub check. Answers a list of results:
 * { check, control, ok (true, false or null when it couldn't tell), title, detail }.
 */
export async function runGithubChecks({ token, org, repos, fetch: fetchFn = fetch }) {
  if (!token) return [{ check: 'github', ok: null, title: 'No GitHub token', detail: 'Set GITHUB_TOKEN to let Gatehouse read your GitHub settings.' }];
  const out = [];
  if (org) {
    const r = await get(fetchFn, token, `/orgs/${encodeURIComponent(org)}`);
    const on = r.body?.two_factor_requirement_enabled;
    out.push(r.status !== 200 ? { check: 'github-2fa', control: 'ACC-2', ok: null, title: `Couldn't read the ${org} organization`, detail: `GitHub answered ${r.status}. The token needs read access to the organization.` }
      : on === true ? { check: 'github-2fa', control: 'ACC-2', ok: true, title: `${org} requires two-factor sign-in`, detail: 'Every member must use two-factor authentication.' }
        : on === false ? { check: 'github-2fa', control: 'ACC-2', ok: false, title: `${org} doesn't require two-factor sign-in`, detail: 'Turn it on in the organization\'s settings, under Authentication security.' }
          : { check: 'github-2fa', control: 'ACC-2', ok: null, title: `Couldn't see the ${org} two-factor setting`, detail: 'Only organization owners can see it. Use a token from an owner, with the read:org scope.' });
  }
  for (const full of repos) {
    const meta = await get(fetchFn, token, `/repos/${full}`);
    if (meta.status !== 200) { out.push({ check: 'github-branch-protection', control: 'CHG-1', ok: null, title: `Couldn't read ${full}`, detail: `GitHub answered ${meta.status}. Check the name and that the token can read it.` }); continue; }
    const branch = meta.body.default_branch;
    const prot = await get(fetchFn, token, `/repos/${full}/branches/${encodeURIComponent(branch)}/protection`);
    const reviews = prot.body?.required_pull_request_reviews?.required_approving_review_count ?? 0;
    if (prot.status === 200 && reviews >= 1) out.push({ check: 'github-branch-protection', control: 'CHG-1', ok: true, title: `${full}: ${branch} needs ${reviews} approving review${reviews === 1 ? '' : 's'}`, detail: `${prot.body.enforce_admins?.enabled ? 'Admins have to follow the rule too.' : 'Admins can still skip it; auditors may ask why.'}${prot.body.required_status_checks ? ' Status checks must pass.' : ''}` });
    else if (prot.status === 200) out.push({ check: 'github-branch-protection', control: 'CHG-1', ok: false, title: `${full}: ${branch} is protected but doesn't need a review`, detail: 'Turn on "Require a pull request before merging" with at least one approval.' });
    else if (prot.status === 404) out.push({ check: 'github-branch-protection', control: 'CHG-1', ok: false, title: `${full}: ${branch} isn't protected`, detail: 'Anyone with write access can push straight to it. Add a branch protection rule or ruleset that requires a reviewed pull request.' });
    else out.push({ check: 'github-branch-protection', control: 'CHG-1', ok: null, title: `${full}: couldn't read branch protection`, detail: `GitHub answered ${prot.status}. The token needs admin read access to the repository.` });
    const dep = await get(fetchFn, token, `/repos/${full}/vulnerability-alerts`);
    out.push(dep.status === 204 ? { check: 'github-dependabot', control: 'OPS-3', ok: true, title: `${full}: Dependabot alerts are on`, detail: 'Vulnerable dependencies are flagged.' }
      : dep.status === 404 ? { check: 'github-dependabot', control: 'OPS-3', ok: false, title: `${full}: Dependabot alerts are off`, detail: 'Turn them on in the repository\'s settings, under Code security.' }
        : { check: 'github-dependabot', control: 'OPS-3', ok: null, title: `${full}: couldn't read Dependabot settings`, detail: `GitHub answered ${dep.status}.` });
    const ss = meta.body.security_and_analysis?.secret_scanning?.status;
    out.push(ss === 'enabled' ? { check: 'github-secret-scanning', control: 'OPS-4', ok: true, title: `${full}: secret scanning is on`, detail: 'Committed keys are flagged.' }
      : ss === 'disabled' ? { check: 'github-secret-scanning', control: 'OPS-4', ok: false, title: `${full}: secret scanning is off`, detail: 'Turn it on in the repository\'s settings, under Code security. It\'s free for public repositories and part of GitHub Secret Protection for private ones.' }
        : { check: 'github-secret-scanning', control: 'OPS-4', ok: null, title: `${full}: couldn't see secret scanning`, detail: 'The setting isn\'t visible to this token, or isn\'t available on your plan.' });
  }
  return out;
}
