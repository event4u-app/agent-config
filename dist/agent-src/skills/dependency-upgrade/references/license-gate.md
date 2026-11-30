# License gate — changed terms on an add or a bump

Loaded from [`dependency-upgrade`](../SKILL.md) § 1c. Carries the version-bump
clause of [`senior-engineering-discipline`](../../../rules/senior-engineering-discipline.md).
Applies to bot PRs (Renovate, Dependabot) exactly as to a hand-made bump.

Observed once and verified: a charting library kept `MIT` in its manifest from
5.0.0 on while its `LICENSE` file became a dual license that is paid above a
revenue threshold. An agent bumped it, every metadata check reported MIT, and the
product ran under paid terms for months until a human downgraded it.

## Read the file of the exact target version

Fetch the target version without installing it, then read and diff the file. Do
the same for every package the bump **newly** adds to the lockfile.

| Ecosystem | Fetch the target version's files | Metadata (transitive coverage, not proof) |
|---|---|---|
| npm / pnpm / yarn | `npm pack <pkg>@<new> && tar -xzf <pkg>-<new>.tgz` → `package/LICENSE*` | `npm view <pkg>@<new> license` · `npx license-checker-rseidelsohn --summary` |
| Composer | `composer show <vendor/pkg> <new> -a` for metadata; for the file, run the update in a worktree and read `vendor/<vendor/pkg>/LICENSE*` | `composer licenses` |
| pip / poetry / uv | `pip download <pkg>==<new> --no-deps -d <dir>` → `*.dist-info/LICENSE*` (wheel) or the sdist root | `pip-licenses` |
| Go | `go mod download -json <mod>@<new>` → `<Dir>/LICENSE*` | `go-licenses report ./...` |
| Cargo | the registry cache `~/.cargo/registry/src/*/<crate>-<new>/LICENSE*` after `cargo fetch` | `cargo deny check licenses` |

```bash
# npm example — compare current vs target terms
npm pack apexcharts@4.7.0 apexcharts@5.0.0
for v in 4.7.0 5.0.0; do mkdir -p $v && tar -xzf apexcharts-$v.tgz -C $v; done
diff 4.7.0/package/LICENSE 5.0.0/package/LICENSE   # MIT → dual license; package.json says MIT in both
```

Identical text, or only the year / copyright holder changed → state it in one
line and continue.

## What counts as a change

The SPDX id changes · the `LICENSE` / `COPYING` text changes beyond year or
holder, even with an unchanged manifest field · a new `COMMERCIAL` / `EULA` /
pricing or "license options" file appears · wording such as *dual license*,
*commercial*, *revenue*, *paid*, *non-production*, *BSL*, *SSPL*, *Elastic
License*, *Commons Clause*, *PolyForm* · a package the bump newly pulls in
carries such terms · the license cannot be determined (unknown is changed,
never permissive).

**Not a change:** same version (lockfile regen, integrity hash only); identical
text. Copied code rather than an installed package → `code-provenance`.

## Allow list

The project's declared policy first (dependency-review `allow-licenses`,
license-checker / `cargo deny` / `go-licenses` config, a policy doc). None →
MIT, BSD-2/3-Clause, Apache-2.0, ISC, 0BSD, Zlib, Unlicense, PSF-2.0 pass;
everything else, copyleft included, needs the ask.

## On a hit — stop and ask

Stop before the manifest or lockfile change is written or committed and put ONE
numbered-options block to the user:

1. **Pin the last allowed version** — name it, and fence the bot: Renovate
   `packageRules` with `allowedVersions: "<5.0.0"`, Dependabot `ignore` with
   `versions: [">=5.0.0"]`. A fence keeps patch and security releases on the
   allowed line flowing; disabling updates for the package does not.
2. **Switch to an alternative** with allowed terms — named, its license read
   from its own `LICENSE` file, with the migration cost.
3. **Accept the new terms** — only with the warning spelled out: what they
   require (threshold, fee, attribution, source disclosure), that the decision
   and any purchase belong to the owner, and that every later bump re-runs this
   gate. The agent never buys, signs or accepts a license.
4. **Leave the current version** — no bump.

One recommendation line under the block; the bump waits for the answer. Found on
a version **already in production** → surface it at once, not as an end note.

## Backstop, honestly

CI license checks (GitHub dependency review, `license-checker`, `composer
licenses`, `pip-licenses`, `cargo deny`) are worth recommending for transitive
coverage, but they read manifest metadata — the case above passes all of them.
This is a compliance flag, not a legal opinion.
