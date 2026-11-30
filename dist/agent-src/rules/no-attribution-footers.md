---
type: "manual"
tier: "3"
alwaysApply: false
description: "Retired (2026-11-30) — attribution footers and co-author trailers are allowed; this file awaits its removal record"
self_contained: true
workspaces: [agent-config-maintainer, engineering]
packs: [meta]
obligation_frequency: "none"
---

# No Attribution Footers — retired

Retired by owner decision on 2026-11-30. An agent may state that it did the
work: `Generated with …` lines in PR / issue bodies and `Co-Authored-By:`
commit trailers are allowed. Nothing in this file is an obligation.

The file stays only because a default rule leaves the tree in two steps —
out of the default first (`type: manual`, this change), deleted later with a
removal record under `agents/evidence/removals/`.

Titles and commit subjects stay emoji-free per
[`no-decorative-emojis-in-git-surfaces`](no-decorative-emojis-in-git-surfaces.md),
which carves out the attribution line itself.
