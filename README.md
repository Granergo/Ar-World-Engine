# Ar World Engine

A JanitorAI Advanced Script and hierarchical lorebook for the autonomous fantasy-world simulation **Ar**.

> **Current import:** v1.3.2 Compact, State Output Fix.
>
> This repository is intentionally public, by the owner's choice. It contains the world lore and narrator-side facts, including hidden character and Aspect information. Anyone who can view the repository can read those facts.

## Repository layout

- `script/` — JanitorAI Advanced Script.
- `lorebook/` — standalone hierarchical lorebook (236 entries). The script embeds an identical copy; the separate JSON is useful for external editing and backup.
- `state/` — state schema and transition contract for world, scene, NPC and Aspect state.
- `tests/` — local regression tests and alternative-opening initialization tests.
- `docs/` — installation notes and integration report.

## Install in JanitorAI

1. Back up the currently installed Advanced Script and lorebook.
2. Replace the entire Advanced Script with `script/AR_World_Engine_Advanced_Script.js`. Do not paste it on top of the old code.
3. The script embeds its own lorebook. Import `lorebook/AR_Deep_Hierarchical_Lorebook.json` separately only when you also need a standalone copy in an external workflow.
4. Test each alternative opening in a fresh Test Chat. Verify its initial region, whether the corridor girl is seeded, the relevant lore activation, and the final `[AR_STATE_JSON]` block after each assistant reply.

## State and privacy model

The Advanced Script restores the latest valid `[AR_STATE_JSON]` block from prior assistant messages, normalizes the state, injects one current ledger into the model context, and instructs the model to emit an updated ledger at the end of its reply. This is prompt-level persistence, not a server-side database. Continuity depends on the model producing valid state JSON on each turn.

The ledger is intentionally visible in generated assistant replies so the script can recover it from chat history. It can reveal narrator-side information, including hidden Aspect facts. There is no secure private-state channel in this version. The JanitorAI `scenario` field is prompt context, not private storage.

## Local tests

Requires Node.js. Run from the repository root:

```bash
node --check script/AR_World_Engine_Advanced_Script.js
node tests/AR_Aspect_Integrated_Smoke_Tests.js
node tests/AR_Compact_Opening_Tests.js
```

These tests validate the script in a simulated context. They do not prove live JanitorAI model or renderer compliance. Verify state output in a live Test Chat.

## Current version

- Advanced Script: v1.3.2 Compact, State Output Fix.
- Lorebook: 236 entries; standalone JSON matches the embedded script copy.
- Regression tests: 20 cases.
- Alternative opening tests: 8 scenarios.

See `docs/README_AR_Aspect_Integrated_v1.3.2_Compact.md` and `docs/AR_Aspect_Integration_Report_v1.3.2_Compact.md` for installation details and technical notes.
