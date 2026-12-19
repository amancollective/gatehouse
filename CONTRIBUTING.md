# Contributing to Gatehouse

Thanks for helping. Gatehouse helps small teams get ready for a SOC 2 audit. Changes that keep the policies plain and true to how small companies really work, and keep every control tied to the evidence an auditor asks for, are the easiest to accept.

## Before you start

- **Bugs:** open an issue with the "Something's broken" form. Say what you did, what you expected and what you saw.
- **Ideas:** open an issue with the "Idea" form before writing code, so we can agree on the shape first.
- **Small fixes** (typos, docs, a clear bug) can go straight to a pull request.

## Working on the code

You need [Node.js](https://nodejs.org) 22 or newer. There's nothing to install: Gatehouse uses only what comes with Node.

```bash
npm run dev     # the dashboard at http://localhost:8080
npm test        # run the tests
```

How it fits together:

| Path | What it does |
| --- | --- |
| `server.mjs` | The HTTP routes: the dashboard, controls, policies, checks and the auditor packet. |
| `src/controls.js` | The controls, which SOC 2 criteria each covers, the evidence it needs and how often. |
| `src/policies.js` | The policy templates, filled in from your company profile. |
| `src/github.js` | The GitHub checks that collect evidence: branch protection, two-factor sign-in, Dependabot and secret scanning. |
| `src/zip.js` | Builds the auditor packet as a zip file, with no dependencies. |
| `src/store.js` | Your profile, control progress, evidence and policies, kept as JSON files. |
| `src/auth.js` | The dashboard password and sign-in sessions. |
| `site/app/` | The dashboard, and the demo with a made-up company. |
| `test/` | Tests using Node's built-in test runner and a pretend GitHub. |

## Guidelines

- **Written for small teams.** Policies should describe what a ten-person company can really do, not what a bank does.
- **Every control names its evidence.** If an auditor would ask "show me", the control says what to show.
- **Plain words.** Explain each control so a founder can act on it without a compliance course.
- **No dependencies.** The server uses only Node; the dashboard uses only the browser.
- **Plain language.** Messages and docs are read by people who aren't developers. Say what to do, not what went wrong inside.
- Add or update tests with your change, and run `npm test` before opening a pull request.

## Pull requests

Keep each one to a single change, describe what someone would see before and after, and add a screenshot for anything visual.

By contributing, you agree that your contribution is licensed under the [MIT licence](LICENSE).

## Be kind

Assume good intent, keep feedback about the work, and help newcomers. Harassment of any kind isn't welcome here.
