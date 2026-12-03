# Decisions

## DEC-RULE-EXCLUDE-001 — Rules can be excluded by name, globally and per profile
- status: active
- kind: owner
- decided: 2026-12-03
- owner words: "ich hätte gerne für agent-config eine blacklist. diese soll regeln ausschliessen. cool wäre natürlich wenn diese sogar pro profil läuft — Bugs und probleme sollten wir gleich fixen. / ziehe die aktuellste version und installiere diese gleich danach setze blacklist und fixes um."
- rule: agent-config ships a name-level rule blacklist: projection.rule_exclude (class C, user-global via MERGEABLE_KEYS) plus profile.rule_exclude in the profile file; both lists apply. Kernel rules (type: always) are always installed; unknown or kernel ids are reported on install, never ignored silently. Install bugs found on the way are fixed in the same change.
- not: No revival of the ADR-293 derivable projection keys (projection.mode, rule_workspaces, rule_packs); no agent write path to rule_exclude; no way to exclude a kernel rule.
- why: Session start used ~230k of a 400k budget; agent-config rules the developer never needs were part of it. Which rules a person does not want is not derivable, so it is a different mechanism than the keys ADR-293 removed.
- revisit-if: A mechanism derives per-developer rule relevance (e.g. measured activation), or kernel status changes.
- tickets: -
- keywords: rule_exclude blacklist projection profile kernel install rules token budget
- enforced-by: -
- supersedes: -   superseded-by: -
