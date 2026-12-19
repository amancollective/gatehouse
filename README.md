<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/gatehouse-logo-on-dark.svg">
    <img src="assets/brand/gatehouse-logo.svg" alt="Gatehouse" width="300">
  </picture>
</p>

<p align="center"><b>Get SOC 2 ready without an enterprise budget.</b><br>Security policies written for your company, the controls auditors test with the evidence each one needs, reminders when evidence is due, GitHub checks, and an auditor packet in one click. You host it.</p>

<p align="center">
  <a href="#install-it"><b>Install it</b></a> ·
  <a href="https://amancollective.github.io/gatehouse/app/">Try the demo</a> ·
  <a href="#how-to-use-it">How to use it</a> ·
  <a href="https://amancollective.github.io/gatehouse/">Website</a>
</p>

![The Gatehouse overview: 62% ready, controls ready, evidence overdue and due soon, policies approved, what to do next, progress by area and a list of controls.](docs/example.png)

## What it does

Sooner or later a big customer asks for your SOC 2 report. Compliance platforms that get you there cost thousands a year, and most of what they sell is a well-organised checklist and a set of policies. Gatehouse gives you those, on your own server.

- **Fifteen security policies, written for you.** Fill in your company details once (who owns security, your cloud, where code lives) and Gatehouse writes access control, incident response, change management, vendor management and eleven more, in plain English. Edit anything, then approve each one. Editing an approved policy sends it back for approval.
- **45 controls, each with its evidence.** Every control says what to do in a sentence, which SOC 2 criteria it supports, how often it needs fresh evidence, and exactly what the auditor will ask to see.
- **Evidence where it already lives.** Keep files in your own Drive or Notion and link them, or write a short note. Gatehouse records when each piece was added.
- **Reminders before evidence goes stale.** A quarterly access review turns amber two weeks before it's due and red when it's late, so nothing slips during the audit period.
- **GitHub checks.** With a read-only token, Gatehouse checks two-factor sign-in for your organization, and branch protection, Dependabot and secret scanning for each repository, and records clean results as evidence.
- **An auditor packet in one click.** A zip with every policy, a spreadsheet of controls and their status, and an index of all your evidence.

[Try the demo](https://amancollective.github.io/gatehouse/app/) with a made-up company. Nothing you change there is saved.

## What it isn't

Gatehouse gets you ready for an audit; it doesn't replace one. A SOC 2 report can only come from an independent CPA firm. The policies are a well-tested starting point, not legal advice: an auditor checks that you do what your policies say, so change anything that isn't true for your company before you approve it. Control references point to the AICPA's Trust Services Criteria, and your auditor has the final say on how your controls map.

Gatehouse covers the Security criteria (the "common criteria" every SOC 2 includes), with a few controls toward Availability and Confidentiality.

## Install it

Pick one way:

### On Render

1. Fork this repository on GitHub.
2. In [Render](https://render.com), click **New**, then **Blueprint**, and pick your fork. Render reads `render.yaml` and sets everything up, with a small disk for your data. The disk needs a paid plan; on the free plan everything would be lost each time the app restarts.
3. When Render asks for `GITHUB_TOKEN`, leave it empty for now, or add one as in [GitHub checks](#github-checks).
4. Open your app's address and sign in. The password is the `GATEHOUSE_PASSWORD` value Render made for you, under **Environment**.

### With Docker

```bash
docker build -t gatehouse .
docker run -d -p 8080:8080 -v gatehouse-data:/data \
  -e GATEHOUSE_PASSWORD='choose-a-long-password' \
  gatehouse
```

### On your own computer

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/amancollective/gatehouse.git
cd gatehouse
npm start
```

Open [http://localhost:8080](http://localhost:8080). Without a password, the dashboard only opens on the computer running it. Gatehouse keeps everything in the `data` folder: back it up like any other company record.

## How to use it

1. **Company.** Fill in your company details. The policies use them straight away.
2. **Policies.** Read each policy. Change anything that isn't how you work (the auditor will test you against it), then have your CEO or security owner approve it.
3. **Controls.** Work down the list area by area. For each control, set an owner, do the work, mark it ready, and add evidence: a link to the screenshot, export or document the auditor asks for.
4. **Keep it current.** Check **What to do next** on the overview each week. Quarterly and yearly evidence comes due on its own schedule.
5. **Audit time.** Download the auditor packet and share it, with access to the linked files, with your audit firm.

Getting ready from a standing start usually takes a few months. A Type II audit then looks at how your controls worked over a period, often three to twelve months, which is where the reminders matter.

## GitHub checks

Gatehouse can read four settings as evidence:

| Check | Control | What it reads |
| --- | --- | --- |
| Two-factor sign-in required | ACC-2 | Your organization's two-factor requirement. |
| Branch protection | CHG-1 | Whether each repository's default branch needs an approved pull request. |
| Dependabot alerts | OPS-3 | Whether Dependabot alerts are on for each repository. |
| Secret scanning | OPS-4 | Whether secret scanning is on for each repository. |

To turn them on, create a GitHub token that can read these settings and set it as `GITHUB_TOKEN`:

- **Fine-grained token** (recommended): in GitHub, open **Settings**, **Developer settings**, **Fine-grained tokens**. Choose your organization as the owner and pick the repositories to check. Give it read-only **Administration** and **Metadata** access for repositories, and read-only **Administration** for the organization.
- **Classic token:** the `repo` and `read:org` scopes. It must belong to an organization owner to see the two-factor setting.

Then, in Gatehouse's **GitHub** tab, enter the organization and the repositories, and press **Run the checks**. A result marked with a question mark means the token couldn't see that setting. Only clean results are recorded as evidence; a failing check stays on the control until it's fixed. Gatehouse only reads; it never changes anything on GitHub.

## Settings

| Setting | What it does |
| --- | --- |
| `GATEHOUSE_PASSWORD` | Your dashboard password. Needed on any server. |
| `GITHUB_TOKEN` | Optional. A read-only GitHub token for the GitHub checks. |
| `GATEHOUSE_DATA_DIR` | Where everything is kept. Default `./data`. |
| `GATEHOUSE_TRUST_PROXY` | Set to `1` behind a proxy such as Render's. |
| `PORT`, `HOST` | Where to listen. Default `127.0.0.1:8080`; use `HOST=0.0.0.0` on a server. |

## Making changes

```bash
npm test     # controls, policies, reminders, the GitHub checks (against a pretend GitHub) and the auditor packet
```

The controls are in `src/controls.js` and the policies in `src/policies.js`, both plain lists that are easy to read and change. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Want help?

Gatehouse is made by **Aman Dudeja**. If you'd like it set up for your company, or SOC 2 readiness and a part-time security lead to see you through the audit, get in touch at **[amandudeja.com](https://amandudeja.com)**.

## Licence

Gatehouse is released under the [MIT licence](LICENSE). You can use it, change it and build it into your own product, including a paid one. The policy templates are under the same licence, so you can adapt and publish them as your own company's policies without credit. We chose MIT because policies only work once they're truly yours.

The fonts are under the SIL Open Font Licence (see [site/fonts](site/fonts/README.md)). The example company is made up. SOC 2 is a framework of the AICPA, and Gatehouse isn't connected with the AICPA. The Gatehouse name and logo identify this project; see [docs/brand.md](docs/brand.md) for how to use them.

## Contributing

Bug reports, ideas and fixes are welcome, especially from auditors and people who have been through SOC 2. Start with [CONTRIBUTING.md](CONTRIBUTING.md).
