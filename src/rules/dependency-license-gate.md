---
type: "auto"
tier: "2a"
alwaysApply: false
description: "Adding, upgrading or reviewing a dependency bump (incl. Renovate/Dependabot) — read the target version's LICENSE file; terms changed → STOP, warn, offer alternatives, ask"
triggers:
  - keyword: "upgrade"
  - keyword: "bump"
  - keyword: "npm install"
  - keyword: "composer require"
  - keyword: "composer update"
  - keyword: "renovate"
  - keyword: "dependabot"
  - keyword: "lockfile"
  - keyword: "new dependency"
  - keyword: "license"
  - keyword: "lizenz"
routes_to:
  - "skill:dependency-upgrade"
  - "skill:supply-chain-intake"
  - "skill:license-compliance-audit"
workspaces: [engineering]
packs: [engineering-base]
roles: [developer, reviewer, tester, po, incident, planner]
enforced_by:
  - "instruction-only: reading the target version's LICENSE file and asking before the bump lands is a pre-write step only the model observes; a CI license check reads manifest metadata and misses a file-only relicense"
obligation_frequency: "per-edit"
evidence:
  source_type: own-analysis
---

# Dependency License Gate

A version bump can change the **terms** a product ships under, not just its
code. Projects relicense mid-stream — permissive to dual-license, to a
revenue-threshold commercial licence, to source-available (BSL, SSPL, Elastic,
Commons Clause, PolyForm) — and the bump that carries the new terms looks like
any other minor or major update. A green CI run says nothing about it.

The failure this rule exists to stop, observed once and verified: a charting
library kept `MIT` in its package manifest's license field from 5.0.0 on while its
`LICENSE` file became a dual licence that is paid above a revenue threshold.
An agent bumped it, every metadata-based license check reported MIT, and the
product ran under paid terms for months until a human noticed and had to
downgrade to the last MIT release.

## The Iron Law

```
A DEPENDENCY ADD OR VERSION CHANGE IS A LICENSE CHANGE UNTIL PROVEN OTHERWISE.
READ THE LICENSE FILE OF THE EXACT TARGET VERSION. THE MANIFEST FIELD IS WHAT
THE AUTHOR TYPED, NEVER THE TERMS — AND IT CAN LAG THE FILE BY RELEASES.
TERMS CHANGED TO ANYTHING OUTSIDE THE PROJECT'S ALLOW LIST → STOP BEFORE THE BUMP LANDS.
SHOW OLD → NEW TERMS, NAME THE ALTERNATIVE, WARN ON THE COST, ASK EXPLICITLY.
NEVER SILENTLY UPGRADE INTO A LICENSE. NEVER ACCEPT PAID TERMS FOR THE USER.
A BOT PR (RENOVATE · DEPENDABOT) GETS THE SAME CHECK — ITS GREEN CI IS NOT A LICENSE REVIEW.
```

## What counts as a license change

- The SPDX id in the manifest changes.
- The `LICENSE` / `LICENSE.md` / `COPYING` text changes beyond the year or the
  copyright holder — including when the manifest field did **not** change.
- A new `COMMERCIAL`, `EULA`, `LICENSE-COMMERCIAL`, `NOTICE` with use terms, or
  a "license options" / pricing section appears in the package.
- Wording such as *dual license*, *commercial license*, *revenue*, *paid*,
  *enterprise*, *non-production*, *source-available*, *BSL*, *SSPL*, *Elastic
  License*, *Commons Clause*, *PolyForm*.
- A transitive package **newly** pulled in by the bump carries such terms.
- The license cannot be determined — unknown is treated as changed, never as
  permissive.

## The allow list

Use the project's declared policy first: a `dependency-review` config
(`allow-licenses`), a license-checker / `cargo deny` / `go-licenses` config, a
policy doc. None declared → the permissive set (MIT, BSD-2-Clause,
BSD-3-Clause, Apache-2.0, ISC, 0BSD, Zlib, Unlicense, PSF-2.0) passes; anything
else needs the ask. Copyleft (GPL, AGPL, LGPL, MPL) is not forbidden by this
rule — it is a decision the user makes, so it gets the same ask.

## What to do on a hit

Stop before the manifest or lockfile change is written or committed, and put one
numbered-options block to the user (per [`user-interaction`](user-interaction.md)):

1. **Pin the last allowed version** — name it (`4.7.0`, the last release under
   the old terms) and fence the bot: Renovate `packageRules` with
   `allowedVersions: "<5.0.0"`, Dependabot `ignore` with
   `versions: [">=5.0.0"]`. A version fence keeps patch and security releases
   on the allowed line flowing; disabling updates for the package does not.
2. **Switch to an alternative** with allowed terms — name one concretely, with
   its license read from its own `LICENSE` file, and the migration cost.
3. **Accept the new terms** — only with the warning spelled out: what the terms
   require (threshold, fee, attribution, source disclosure), that the decision
   and any purchase belong to the owner, and that every later bump re-runs this
   gate. The agent never buys, signs or accepts a licence.
4. **Leave the current version in place** — no bump.

One recommendation line under the block. The bump does not land until the user
answers.

**Already shipped** — the gate finds the new terms on a version that is already
in production: surface it at once, not as a note at the end. Exposure is
accruing; the same options apply, with *pin back* as the usual recommendation.

## When NOT to fire

- The version does not change (lockfile regenerated, integrity hash only).
- The `LICENSE` text of the target version is identical to the current one, or
  differs only in year / copyright holder — say so in one line and proceed.
- Code copied from a source rather than installed as a package — that is
  [`code-provenance`](code-provenance.md).

## Honest enforcement — `instruction-only`

Nothing observes whether the `LICENSE` file was read. CI license checks
(GitHub dependency review `allow-licenses`, `license-checker`, `composer
licenses`, `pip-licenses`, `cargo deny`) are worth recommending as the backstop
for **transitive** coverage, but they read manifest metadata — the case above
passes every one of them. This is a compliance flag for the user, not a legal
opinion.

## See also

- [`dependency-upgrade`](../skills/dependency-upgrade/SKILL.md) § 1c — per-ecosystem commands to read and diff the `LICENSE` file.
- [`supply-chain-intake`](../skills/supply-chain-intake/SKILL.md) — the intake gate for a **new** dependency; its license step reads the file too.
- [`license-compliance-audit`](../skills/license-compliance-audit/SKILL.md) — on-demand repo-wide license scan.
- [`non-destructive-by-default`](non-destructive-by-default.md) — a purchase is a Hard-Floor action; accepting paid terms is the owner's.
- [`code-provenance`](code-provenance.md) — license checks for borrowed code, not installed packages.
