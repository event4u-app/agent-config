# Changelog Archive — pre-20.12.0

> Frozen snapshot of `event4u/agent-config` changelog entries
> released before `20.12.0`, split out of the main
> [`CHANGELOG.md`](../../CHANGELOG.md) by `scripts/release.py`
> once the active era's body crossed the drift cap enforced by
> `tests/test_changelog_eras.py`.
>
> **Read-only.** New entries land in `CHANGELOG.md`. Entries
> here are not rewritten — git tags remain the canonical source
> for what shipped. The one amendment an archive permits is a
> **correction that adds**: where a published entry says something
> the shipped tree contradicts, the correction is appended beside
> it and names the commit that decided the matter. Nothing is
> deleted, so both the original claim and its correction stay
> readable.
>
> Entry shape follows
> [`../contracts/CHANGELOG-conventions.md`](../contracts/CHANGELOG-conventions.md).

## [20.11.0](https://github.com/event4u-app/agent-config/compare/20.10.0...20.11.0) (2026-11-30)

### Release highlights

- **Behaviour changes:** _none_
- **Default changes + migration:** _none_
- **Security and correctness:** check_no_roadmap_refs adopts --self-test; non-adopter baseline 24 -> 23 (4221e1c).
- **Honest nulls:** _none_
- **Known limitations:** _none_

> **Governance mix:** governance-only 3 vs consumer-only 2 (mixed 4, maintenance 1; taxonomy 1.1.0; range b2ac38bac941..12c2e8304624).

### Features

* **skills:** design-canvas-roundtrip — one procedure for Claude Design canvases ([4e6d4e1](https://github.com/event4u-app/agent-config/commit/4e6d4e106cad9889b8566e6632beb884fbb4bfd1))
* **scripts:** design_canvas status, provenance and lease for canvas round-trips ([3d5a275](https://github.com/event4u-app/agent-config/commit/3d5a27505f79d1f1b7f10d71bb29769206048334))

### Bug Fixes

* **gates:** check_no_roadmap_refs adopts --self-test; non-adopter baseline 24 -> 23 ([4221e1c](https://github.com/event4u-app/agent-config/commit/4221e1c7fb5ffbf01236593af382e5d3950039d4))
* **skills:** admit design-canvas-roundtrip with its trigger evals and paid-back payload ([5d17d52](https://github.com/event4u-app/agent-config/commit/5d17d52646d77cffda9efdf635d36f1bc6006240))
* **skills:** keep the canvas pointer example stack-neutral ([ac74ed8](https://github.com/event4u-app/agent-config/commit/ac74ed8e49d7597044815f7c9190865063f68758))

### Documentation

* **design:** point canvas work from /design-system:sync to the round-trip skill ([f0e2c53](https://github.com/event4u-app/agent-config/commit/f0e2c531b74bfb5a8c8cf124886d416be027041c))

### Chores

* **measurements:** re-take the pinned measurements for 304 skills ([bf6077d](https://github.com/event4u-app/agent-config/commit/bf6077dbb4afa5006f21f657428aa1e4069cd048))
* **roadmaps:** declare the design_canvas CLI as the production entry; refresh doc path inventory ([3b6acd8](https://github.com/event4u-app/agent-config/commit/3b6acd8be9ea94d71255e160ba31fe3118019340))
* **roadmaps:** step receipts for road-to-a-design-canvas-that-round-trips ([02641dd](https://github.com/event4u-app/agent-config/commit/02641dd37089cf2be7aaa95dcbb416dfa00b53bf))
* **roadmaps:** road-to-a-design-canvas-that-round-trips, completed and archived ([b15bf70](https://github.com/event4u-app/agent-config/commit/b15bf7037179f42be28e14347db174d2b8ad1c15))

Tests: 41224 (+16 since 20.10.0)

## [20.10.0](https://github.com/event4u-app/agent-config/compare/20.9.0...20.10.0) (2026-11-26)

### Release highlights

- **Behaviour changes:** a major's own BREAKING_CHANGES row reaches its changelog head (9e1f48a).
- **Default changes + migration:** deliberation.mode, off by default (f1b0df4); regenerate the doc-path inventory for the release head's MIGRATION pointer (6777cb4).
- **Security and correctness:** sessions.auto_title in the server settings schema (4d91dae); switching sessions.auto_title off hides refined titles (9de36ec); freeze on the first prompt after a /rename, not the next milestone (4aaf9d7); bound session:title after the round-1 council review (dc59c68); council cluster, step receipts, plain hook comment (c6ea2b1); precompile every plain src/scripts route, no npx tsx (104828f); +9 more.
- **Honest nulls:** _none_
- **Known limitations:** an escaped pipe does not split a by-major row's What-broke cell (src/scripts/_lib/release_highlights.ts declares a residual) (837740d); a major's by-major row replaces the Pending rows it carries in the head (src/scripts/_lib/release_highlights.ts declares a residual) (dd1aaa7); a major's own BREAKING_CHANGES row reaches its changelog head (src/scripts/_lib/release_highlights.ts declares a residual) (9e1f48a).

> **Governance mix:** governance-only 16 vs consumer-only 8 (mixed 15, maintenance 15; taxonomy 1.1.0; range 2f837e1ceb31..4056206ddac9).

### Features

* **hooks:** session-title asks the agent to sharpen the session title ([695105f](https://github.com/event4u-app/agent-config/commit/695105fb56405b13ddbae58015bf3f375994b693))
* **sessions:** session:title publishes a refined title beside the transcript ([ce0d8f6](https://github.com/event4u-app/agent-config/commit/ce0d8f66a1917d4237b4ad62d5b132b9d6f630d4))
* **settings:** sessions.auto_title, a global switch for sharpening titles (ADR-305) ([dcdc9bd](https://github.com/event4u-app/agent-config/commit/dcdc9bd0e7f5fd43047b464040f8f85ff47624df))
* **arena:** bracket name — a run's name and the decision it reached ([a35e803](https://github.com/event4u-app/agent-config/commit/a35e803ad41a8d4ff2ad515519d4aa7829a6c4f7))
* **commands:** /deliberation and the ai-council deliberation-mode reference ([6416730](https://github.com/event4u-app/agent-config/commit/64167302ef0d49c7bb159bab2604adff78116992))
* **hooks:** deliberation-mode concern carries the session's mode on every prompt ([007c3c7](https://github.com/event4u-app/agent-config/commit/007c3c7a5e7a09deb840f8ba38b99ad06995e9b2))
* **cli:** deliberation:get and deliberation:set, globally or for one session ([bfee728](https://github.com/event4u-app/agent-config/commit/bfee728a40aa6020d3b392c01ad57a6f242d1a4e))
* **settings:** deliberation.mode, off by default ([f1b0df4](https://github.com/event4u-app/agent-config/commit/f1b0df4414e118e4b8bd053f8f1f81307a6923cd))

### Bug Fixes

* **settings:** sessions.auto_title in the server settings schema ([4d91dae](https://github.com/event4u-app/agent-config/commit/4d91daeae1a96d7ec6f61e3268f43821dbf5422b))
* **sessions:** switching sessions.auto_title off hides refined titles ([9de36ec](https://github.com/event4u-app/agent-config/commit/9de36ec5cffb397e546dd9cb1f3619b28d2447c9))
* **sessions:** freeze on the first prompt after a /rename, not the next milestone ([4aaf9d7](https://github.com/event4u-app/agent-config/commit/4aaf9d7b0921f7f31b31c8d192f554b3c79b365d))
* **sessions:** bound session:title after the round-1 council review ([dc59c68](https://github.com/event4u-app/agent-config/commit/dc59c68e7459e8cefe89aea24edf3b3f24551d26))
* **deliberation:** council cluster, step receipts, plain hook comment ([c6ea2b1](https://github.com/event4u-app/agent-config/commit/c6ea2b11cb9cc1a27feeb11c539e890350148094))
* **dispatch:** precompile every plain src/scripts route, no npx tsx ([104828f](https://github.com/event4u-app/agent-config/commit/104828fb57fd33e8a1b8e3f63e9e1b74fdb1d00b))
* **scripts:** resolve the package root by marker, not hop count ([1be1e36](https://github.com/event4u-app/agent-config/commit/1be1e361c100206abda83d61e9df4e99d35c3448))
* **projection-gates:** host-tree parity refuses to pass without a form record ([e02fc5b](https://github.com/event4u-app/agent-config/commit/e02fc5b7d9c8ced3da9dfca5c3f025f6f24c1e58))
* **release:** an escaped pipe does not split a by-major row's What-broke cell ([837740d](https://github.com/event4u-app/agent-config/commit/837740de8be5e0c2b4a208b9c16a065b7fc40088))
* **release:** a major's by-major row replaces the Pending rows it carries in the head ([dd1aaa7](https://github.com/event4u-app/agent-config/commit/dd1aaa7abbf159108c3fce887911d6f7de53fd80))
* **projection-gates:** refuse an unknown flag in check_rule_projection_integrity ([3a6c5eb](https://github.com/event4u-app/agent-config/commit/3a6c5ebd829a018a159aa879de7d3f16caaa2c42))
* **evidence-temperature:** class merge clearances hot; the gate reads them by constructed path ([271ec01](https://github.com/event4u-app/agent-config/commit/271ec0131649f27f11f323ce5ba9c533b041c48a))
* **projection-gates:** stop reading the removed lean_projection key (ADR-293) ([db770ad](https://github.com/event4u-app/agent-config/commit/db770ad85de1dff03bb8fdf91e3ac78f2d84a56a))
* **update-invite:** keep child_process out of the concern's runtime import graph ([353aacd](https://github.com/event4u-app/agent-config/commit/353aacd123b2b8dd6b767f9a86e830bdf98afd2b))
* **release:** a major's own BREAKING_CHANGES row reaches its changelog head ([9e1f48a](https://github.com/event4u-app/agent-config/commit/9e1f48a1dfc5a3e3d88c661a80e8bc79b6885b6e))

### Documentation

* **evidence:** bypass record for the #3049 merge over the ratification split ([0945b03](https://github.com/event4u-app/agent-config/commit/0945b030ebca8c512137f504f07749696a802e4e))
* **evidence:** record the owner decision on the session-title split ([9ef69ad](https://github.com/event4u-app/agent-config/commit/9ef69adfc793509425f8a0ea802521c16a22dca9))
* **settings:** regenerate the settings reference for sessions.auto_title ([4db72d8](https://github.com/event4u-app/agent-config/commit/4db72d89da69ca9cbfbc594addc8ea3b86330fc6))
* **adr:** ADR-305 discloses its evidence ([d217718](https://github.com/event4u-app/agent-config/commit/d217718c95fada2632bbe8a131ab55c5f5dcad71))
* **evidence:** session-title ratification record, round 3 (split) ([71002a6](https://github.com/event4u-app/agent-config/commit/71002a6e6159af1b245a0b35a944a4326f7421c3))
* **evidence:** session-title ratification prompt, round 3 ([18bf2a6](https://github.com/event4u-app/agent-config/commit/18bf2a611d5562286fb5a056469ab0a84444b593))
* **evidence:** session-title ratification prompt, round 2 ([a5a5398](https://github.com/event4u-app/agent-config/commit/a5a5398dfc5332dc009c2d2b9eb877fe239c5833))
* **evidence:** narrow the round-1 prompt to the council bundle ceiling ([a0b52c9](https://github.com/event4u-app/agent-config/commit/a0b52c96491fcdf2732338f36099a116b5ad3b26))
* **evidence:** session-title ratification prompt, round 1 ([223303e](https://github.com/event4u-app/agent-config/commit/223303e3bf713d88e0b9d5f36c13f7f16980778d))
* **evidence:** deliberation-mode ratification prompts ([c2330db](https://github.com/event4u-app/agent-config/commit/c2330db987955774231e8dbbf3a327b17fc96b21))
* **turn-end-gate:** point the readTurnRunState comment at _lib/turn_run_state.ts ([4e09ed5](https://github.com/event4u-app/agent-config/commit/4e09ed558f122614e75889407f99de941fe55b57))
* **breaking:** say the cut also reads a major's own by-major row ([b950604](https://github.com/event4u-app/agent-config/commit/b950604048a9c695d790c4158e9ffbc3271d713f))
* **maintainers:** regenerate the doc-path inventory for the release head's MIGRATION pointer ([6777cb4](https://github.com/event4u-app/agent-config/commit/6777cb4fb0d83a152022f9e9580d2945114f7d10))
* **breaking:** name the three renamed commands and the removed --apply in 17.0.0 ([f10581e](https://github.com/event4u-app/agent-config/commit/f10581e1ceb76f23bdf4904c0cf99c9bcf27c93d))
* **roadmap:** mirror the depends relation ([1907ae8](https://github.com/event4u-app/agent-config/commit/1907ae8860ea11e27d9f50dbce13dd97ef76c392))
* **roadmap:** fix relation keyword and give 1.1 a failing verify ([b0415c0](https://github.com/event4u-app/agent-config/commit/b0415c033b58164a7be96e472d328402c7efddc3))
* **roadmap:** owner overrides that do not block releases ([bbf57ff](https://github.com/event4u-app/agent-config/commit/bbf57ffbc377d6e3fa182558bc3ed4ea3db2328c))

### Tests

* **update-invite:** read the import graph from the TypeScript AST ([260748b](https://github.com/event4u-app/agent-config/commit/260748b00392526e903c3eb3f7f41b0071e126fc))
* **release:** replace the vacuous head-cap assertions with a line-break check ([35aef38](https://github.com/event4u-app/agent-config/commit/35aef383208246e5e90148a057e12f5d71e471d4))

### CI

* stop claiming the 22.6.0 engines floor is measured ([5d9080f](https://github.com/event4u-app/agent-config/commit/5d9080ff7350ba298dc9c4d8ecbc1f4a91ebabae))
* refresh Node-version comments that still describe the Node 20 floor ([9c7fa82](https://github.com/event4u-app/agent-config/commit/9c7fa8276c24d7aa41a9b226ddc23e1ccd186902))

### Chores

* **hooks:** admit session-title in the concern ledger ([3644d9b](https://github.com/event4u-app/agent-config/commit/3644d9b413cce7309c1cf949f129b4f8756cbe14))
* **evaluator:** refresh the nightly measurement record ([9277432](https://github.com/event4u-app/agent-config/commit/92774320ad8a1f044c10f746239f96a4ad588448))
* regenerate artefact index and catalog ([ba52278](https://github.com/event4u-app/agent-config/commit/ba52278883a0f101f410cd3f68454e7a85eda557))
* **evidence:** host cost census ([594a7a1](https://github.com/event4u-app/agent-config/commit/594a7a1df3e280b1f74f489cf92b5d62b7565e6c))
* regenerate derived docs ([875c68d](https://github.com/event4u-app/agent-config/commit/875c68d47293099f273f497326f7484a1d4c4d17))
* **budget:** lower the source-size baseline to 16607 ([b69298e](https://github.com/event4u-app/agent-config/commit/b69298ef71012a28a027e98a43a2b63ae37d9db2))
* **budget:** re-anchor the built pack surface for the delegate bundle ([2b3c2e6](https://github.com/event4u-app/agent-config/commit/2b3c2e6075def88f8fc3e0198540440a382b42fc))
* **deps:** bump the site group in /site with 3 updates ([fe1e19c](https://github.com/event4u-app/agent-config/commit/fe1e19cf8348c077994d0f1c14ba74b71b31b90a))
* **deps-dev:** bump @cloudflare/workers-types ([9009d9a](https://github.com/event4u-app/agent-config/commit/9009d9a08d91f0d973aa8d7a57b7006199b83961))

Tests: 41208 (+90 since 20.9.0)

## [20.9.0](https://github.com/event4u-app/agent-config/compare/20.8.0...20.9.0) (2026-11-25)

### Release highlights

- **Behaviour changes:** _none_
- **Default changes + migration:** _none_
- **Security and correctness:** seed the decision ledger with the two arena harvest rows (fcdd064).
- **Honest nulls:** _none_
- **Known limitations:** _none_

> **Governance mix:** governance-only 3 vs consumer-only 1 (mixed 3, maintenance 1; taxonomy 1.1.0; range 8bcc444530ce..367f9b92270a).

### Features

* **hooks:** arena-route — an arena is the bracket engine, not a hand-rolled Workflow (#3037) ([2404338](https://github.com/event4u-app/agent-config/commit/2404338fffd35f392f656b4976a900bc6d5e8f6c))
* **bracket:** deal distinct approach angles and render blind match briefs ([28f25bc](https://github.com/event4u-app/agent-config/commit/28f25bc9f4d04d75be57df1829befdc5d9a90147))

### Bug Fixes

* **provenance:** seed the decision ledger with the two arena harvest rows ([fcdd064](https://github.com/event4u-app/agent-config/commit/fcdd0644ea27e812009b401f3375c4600a835647))
* **host-docs:** re-establish the drifted copilot and codex hooks rows ([c224721](https://github.com/event4u-app/agent-config/commit/c22472160ff8552f39c05c23e69eaefe19fb6d9f))

### Documentation

* **bypass:** record the owner override of #3037 and the follow-up roadmap order ([2691629](https://github.com/event4u-app/agent-config/commit/2691629c0f686dd75b7053a63c3628967b5f1dee))
* **judge-bracket:** standalone task file, dealt angles, driver briefs ([4e281ca](https://github.com/event4u-app/agent-config/commit/4e281ca576eaf46de55b18d53cd0b25c099b22ef))
* **evidence:** ratify the copilot and codex row re-establishment (#3028) ([da0d088](https://github.com/event4u-app/agent-config/commit/da0d0882062c38eb8cefe8c89946bf87daf7931a))

### Chores

* **evaluator:** refresh the nightly measurement record ([f6827cb](https://github.com/event4u-app/agent-config/commit/f6827cb88667e8999671c632c1d62020f6c15b6c))

Tests: 41118 (+41 since 20.8.0)

## [20.8.0](https://github.com/event4u-app/agent-config/compare/20.7.0...20.8.0) (2026-11-25)

### Release highlights

- **Behaviour changes:** _none_
- **Default changes + migration:** _none_
- **Security and correctness:** make the two macOS timing flakes deterministic (e13d1b7); an unset target tier is not a tier mismatch (b8a698a); carry the prose-hold parser to its own roadmap (9f57ccf); a negation never releases a phrase carrying its own 'only' (7e0f32b); release a cited blocker only directly after the hold phrase (2761767); a resolution never releases a hold with several objects (42eff09); +11 more.
- **Honest nulls:** R2 completion review — honest-null on the final scope (e831727).
- **Known limitations:** _none_

> **Governance mix:** governance-only 8 vs consumer-only 3 (mixed 23, maintenance 2; taxonomy 1.1.0; range b10d45539ac3..fc5e3a4c2fd8).

### Features

* **council:** live table with declared seats and a human inbox ([1ce5fd8](https://github.com/event4u-app/agent-config/commit/1ce5fd8131e687fdd2bafc4176f495979cba74ed))

### Bug Fixes

* **tests:** make the two macOS timing flakes deterministic ([e13d1b7](https://github.com/event4u-app/agent-config/commit/e13d1b70b6dec269221a29aace9d3762acf0dbae))
* **lint_handoffs:** an unset target tier is not a tier mismatch ([b8a698a](https://github.com/event4u-app/agent-config/commit/b8a698a57c304e96ae1f2b35b4e7636bd906ac42))
* **roadmaps:** blocker Routed line in the decider roadmap matches rule 20 ([fb51642](https://github.com/event4u-app/agent-config/commit/fb51642a30cf4d55dd10284bedcd900ff607cd4f))
* **roadmaps:** receipts, carry annotations, and the depth budget ([8712556](https://github.com/event4u-app/agent-config/commit/8712556d5c264af4ca59805c3e560a7cd8a19a93))
* **drain-queue:** a negation never releases a phrase carrying its own 'only' ([7e0f32b](https://github.com/event4u-app/agent-config/commit/7e0f32b2f304b85411f8bf03f298ac930ce8d0be))
* **drain-queue:** release a cited blocker only directly after the hold phrase ([2761767](https://github.com/event4u-app/agent-config/commit/276176770b8c7c648b9bd3b8995df439d561a1c4))
* **drain-queue:** a resolution never releases a hold with several objects ([42eff09](https://github.com/event4u-app/agent-config/commit/42eff09d95c5a01f6cba120aed09239fd398a88f))
* **drain-queue:** parked and on-hold release again; a citation is the whole object ([ffa7dd2](https://github.com/event4u-app/agent-config/commit/ffa7dd256252c422c5106aca9ff7f90246894006))
* **drain-queue:** a resolution may carry only a date after its verb ([c9aa912](https://github.com/event4u-app/agent-config/commit/c9aa912e711c0d7e2ada86d863c8628b8dac902e))
* **drain-queue:** a resolved blocker releases only the hold that cites it ([13e9c80](https://github.com/event4u-app/agent-config/commit/13e9c80f4a34da8f29dad029a7d5f0dd7a6ae60e))
* **drain-queue:** tie a resolution to its own hold and sentence end ([7a66b95](https://github.com/event4u-app/agent-config/commit/7a66b95e91b084da7e12252eaec76a8009f28556))
* **drain-queue:** release a prose hold only on its own resolution ([5730206](https://github.com/event4u-app/agent-config/commit/573020696229f6e7ff10451b12ef8097e8cf16d3))
* **drain-queue:** judge each prose hold in its own clause ([78ba5e4](https://github.com/event4u-app/agent-config/commit/78ba5e4da07a2abb8f3b008e9fcce57f33554a54))
* **drain-queue:** the emergency halt refuses every entry, re-dispatch included ([2179808](https://github.com/event4u-app/agent-config/commit/2179808f5d014620e364f57c3a0d9859d7745293))
* **council:** read one inline-findings predicate for prompt and harvest ([9d01a13](https://github.com/event4u-app/agent-config/commit/9d01a133b8611cd6a612c3e05b7144b27c4eefae))
* **council:** close a ratification round on one stance contract ([19c06ba](https://github.com/event4u-app/agent-config/commit/19c06ba0d20cf21788ad72b6ccbffe43fe2a6c4c))
* **council:** ratification prompts bypass the necessity gate ([84a12cd](https://github.com/event4u-app/agent-config/commit/84a12cd808be4bded0d7bc0692d22d6b748a8537))
* **release:** resume an in-flight release without the flag ([4778319](https://github.com/event4u-app/agent-config/commit/477831953032aca484aca72d09d9476409bc637a))

### Reverts

* **drain-queue:** carry the prose-hold parser to its own roadmap ([9f57ccf](https://github.com/event4u-app/agent-config/commit/9f57ccf65bbccd94f6e1a3272fb325681d2fae15))

### Documentation

* **ci:** record why Linux is no longer selected ([f7d6bca](https://github.com/event4u-app/agent-config/commit/f7d6bca41fd67957edb13974c30169ad37a56401))
* **contracts:** council live table and the seats key ([e72619d](https://github.com/event4u-app/agent-config/commit/e72619d3fab60d74f23ae8be6d89b30000cd9de4))
* **roadmaps:** record standing-criteria ranking as PD19 ([0f2db03](https://github.com/event4u-app/agent-config/commit/0f2db03f5fc526481610767450a404fb5362d8b0))
* **roadmaps:** three later/ roadmaps from inbox round inbox-2026-11-xa ([1a7edd7](https://github.com/event4u-app/agent-config/commit/1a7edd78253233833daeaf09583f01c5e03040b8))
* **process-full-all:** one precise halt sentence where dispatch_hold is explained ([f7adf6a](https://github.com/event4u-app/agent-config/commit/f7adf6aac64077be6df49732d558825ec194a5aa))
* **roadmaps:** carry Phase 2 with its criterion intact and a tracked council record ([b8b7b4c](https://github.com/event4u-app/agent-config/commit/b8b7b4cd602eb12cd243a129b74b3c39deaf8f7d))

### Refactoring

* keep the fixes out of files over the source-size ratchet ([205ced1](https://github.com/event4u-app/agent-config/commit/205ced133562ce47b2db68e02eef69027e647eb9))

### Tests

* **release:** skip the single-writer history half on a grafted history ([5d17697](https://github.com/event4u-app/agent-config/commit/5d176971ddf59c7b523a217cacc8914667894d65))

### CI

* **tests:** run the whole suite on Linux for every pull request ([67b7bc0](https://github.com/event4u-app/agent-config/commit/67b7bc042f095ba69aa0debd5680627d1b8be8a1))

### Chores

* **gates:** lower the source-size baseline to the measured total ([61e0c14](https://github.com/event4u-app/agent-config/commit/61e0c149b0262f549fa9f2b592222b0d25020390))
* **gates:** reaffirm the lint_handoffs baseline by owner decision ([db3d2c5](https://github.com/event4u-app/agent-config/commit/db3d2c54c223c316e06439415254f3634fd0702a))
* **reviews:** R2 completion review — final round, findings dispositioned ([26222ae](https://github.com/event4u-app/agent-config/commit/26222aede62c6bd9f7ffdb3d4dbba197ba80b54c))
* **reviews:** R2 completion review — honest-null on the final scope ([e831727](https://github.com/event4u-app/agent-config/commit/e8317279cba1418e6a4fab4541b9ae12cd4eea24))
* **roadmaps:** carry the two open prose-hold findings into a follow-up ([316d3bd](https://github.com/event4u-app/agent-config/commit/316d3bd432e8a70a9ff2b2c28f73596596ce7a3e))
* **roadmaps:** archive road-to-a-halt-that-holds-every-lane ([55b27d0](https://github.com/event4u-app/agent-config/commit/55b27d08ccee9469dcecb909cdc1809d196cd915))

Tests: 41077 (-42 since 20.7.0)
