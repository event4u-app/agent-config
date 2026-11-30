# `pre_tool_use` guard coverage — the roster
| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |

<!-- evidence-type: analysis -->
| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |

> Derived from `src/scripts/hook_manifest.yaml` on 2026-09-04
> (`road-to-defect-population-sweeps` 2.2) and held current by
> `tests/hooks/pre_tool_use_guard_coverage.test.ts`, which reds when a guard
> joins the manifest without a row here, or when a row's verdict drifts from
> what the test corpus actually imports.
| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |

## Why a roster and not a list of what is covered
| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |

The audit this replaces covered **one** guard and said nothing about the other
fourteen. In a list that names only what it covers, an uncovered guard and a
guard nobody thought about are the same absence. So every guard appears, and
the uncovered one appears **as uncovered** — the posture
`check_enforcement_coverage` takes for rules.
| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |

## What `covered` means here — and what it does not
| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |

`covered` = some file under `tests/` imports the concern's own **entry-point
module**. It is a *reachability* measure: it says a test drives this guard. It
says nothing about whether the test is good, whether it asserts both polarities,
or whether it would catch a regression. A guard can be `covered` here and badly
tested.
| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |

The measure is entry-point imports rather than "the guard's name appears
somewhere in `tests/`" because the looser form hides exactly the gap below.
| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |

## The roster — 22 guards, 21 covered, 1 uncovered
| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |

| guard | concern script | verdict | driving tests |
|---|---|---|---|
| `arena-route` | `src/scripts/hooks/arena_route_hook.ts` | covered | 1 |
| `block-config-weakening` | `src/scripts/hooks/block_config_weakening.ts` | covered | 1 |
| `block-credential-reads` | `src/scripts/hooks/block_credential_reads.ts` | covered | 1 |
| `block-kernel-rule-writes` | `src/scripts/hooks/block_kernel_rule_writes.ts` | covered | 4 |
| `block-no-verify` | `src/scripts/hooks/block_no_verify.ts` | covered | 4 |
| `block-plumbing-writes` | `src/scripts/hooks/block_plumbing_writes.ts` | covered | 1 |
| `block-speaking-inbox-dir` | `src/scripts/hooks/block_speaking_inbox_dir.ts` | covered | 1 |
| `block-unauthorized-git` | `src/scripts/hooks/block_unauthorized_git.ts` | covered | 6 |
| `chain-nudge` | `src/scripts/hooks/chain_nudge_hook.ts` | covered | 1 |
| `code-graph-context` | `src/scripts/hooks/code_graph_context_hook.ts` | covered | 1 |
| `design-slop` | `src/scripts/hooks/design_slop_hook.ts` | **UNCOVERED** | 0 — see below |
| `evidence-independence` | `src/scripts/hooks/evidence_independence.ts` | covered | 2 |
| `memory-audience-shadow` | `src/scripts/hooks/memory_audience_shadow_hook.ts` | covered | 1 |
| `memory-recall` | `src/scripts/hooks/memory_recall_hook.ts` | covered | 1 |
| `metered-spawn-ask` | `src/scripts/quota_notice_hook.ts` | covered | 1 |
| `one-question-per-ask` | `src/scripts/hooks/one_question_per_ask_hook.ts` | covered | 1 |
| `reread-guard` | `src/scripts/hooks/reread_guard_hook.ts` | covered | 1 |
| `rtk-wrap` | `src/scripts/hooks/rtk_wrap_hook.ts` | covered | 1 |
| `rule-inject` | `src/scripts/hooks/rule_inject_hook.ts` | covered | 2 |
| `ship-diff-volume` | `src/scripts/hooks/ship_diff_volume_hook.ts` | covered | 1 |
| `source-first-gate` | `src/scripts/hooks/source_first_gate_hook.ts` | covered | 1 |
| `spawn-guard-shadow` | `src/scripts/hooks/spawn_guard_shadow_hook.ts` | covered | 1 |
| `ui-route-nudge` | `src/scripts/hooks/ui_route_nudge_hook.ts` | covered | 4 |
| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |

## The one gap, stated rather than omitted
| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |

**`design-slop`.** Three tests exercise its detector library
(`src/scripts/lint_design_slop.ts`) — `design_slop_vs_provided.test.ts`,
`design_slop_cp6.test.ts`, `design_slop_fp_bench.test.ts` — and **none imports
`design_slop_hook.ts`**, the concern entry point the dispatcher actually runs.
So the slop *detection* is tested and the guard's *decision path* — envelope
parsing, the state write at `:119`, the exit code, the flags-never-blocks
contract that `concern_severity.test.ts` only asserts in prose — is not driven
by anything.
| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |

This is recorded, **not fixed here**. Closing it means writing a hook-level test
for a guard this roadmap does not otherwise touch, which is the scope creep
`minimal-safe-diff` forbids and the roadmap's own Risk Register 3 anticipates:
turning a frozen table into an enumerated one makes it look authoritative, and
the honest form of authority is naming what is missing.
| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |

## What this roster is not
| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |

It covers `pre_tool_use` only — the slot where a guard can refuse. The other
slots (`post_tool_use`, `user_prompt_submit`, `stop`, `session_start`) carry
concerns whose coverage is not measured here and must not be inferred from it.
