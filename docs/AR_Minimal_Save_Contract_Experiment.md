# Stage 0: Minimal Save Contract Experiment v1

## Purpose

This diagnostic build isolates one question: can the model reliably reproduce and increment a tiny, fixed JSON record at the end of an assistant reply, and can the next Advanced Script invocation restore that record from `context.chat.last_messages`?

The experiment does **not** test persistence of the Ar world model. It deliberately suspends injection of the canonical `[AR_STATE_JSON]` ledger and replaces it with a small three-field test record.

## Safety and scope

- Experimental branch only: `stage-0/minimal-save-contract-experiment-v1`.
- Base: `stage-0/engine-history-parity-v2`, where Engine and Probe history windows matched in the live test.
- Build: `1.3.3.2-STAGE0-MINIMAL-SAVE-EXPERIMENT-V1`.
- Do not merge this build into `main` or use it for a normal roleplay.
- Use a fresh Test Chat and stop after three assistant replies. World-state continuity is intentionally not under test; the canonical world ledger is not injected or requested.

## Test record

The only accepted record is:

```json
{
  "version": "AR_MINIMAL_SAVE_V1",
  "turn": 1,
  "marker": "AR-MINI-OK-8"
}
```

The first prompt seed has `turn: 0`. On each assistant reply the model is instructed to emit the same object with `turn` incremented by exactly one. No extra keys are allowed.

Delimiters:

- `[AR_MINIMAL_STATE]`
- `[/AR_MINIMAL_STATE]`

The parser accepts a record only when:
1. It appears in an assistant message, not a user message.
2. There is exactly one opening and one closing delimiter in that message.
3. The closing delimiter is the final non-whitespace content.
4. The JSON is valid and has exactly `version`, `turn`, and `marker`.
5. The version and marker match the constants, and `turn` is an integer from 0 through 999999.

The newest structurally valid assistant record is restored. A malformed or incomplete newer record does not erase an older valid record. The scanner also checks valid records chronologically (first expected turn 1, then previous value + 1). A structurally valid repeated or skipped counter is still restored, but increments `minimal_save_sequence_mismatches`. This separates JSON validity from model compliance.

## Installation and live test

1. Create a **new, separate Advanced Script** for this experiment, or replace the script only in a dedicated test character. Do not overwrite the production script.
2. Paste `experiments/AR_World_Engine_Minimal_Save_Experiment.js` from this branch.
3. Disable any other AR World Engine copy on that test character. Keep the existing API Probe disabled unless you specifically need its history report; Engine Trace v3 is sufficient for this experiment.
4. Start a fresh Test Chat with opening #8.
5. Send a short first message. In the Engine trace, expect:
   - `minimal_save_state_found: false`
   - `minimal_save_seed_turn: 0`
   - `canonical_state_persistence_suspended: true`
   - `canonical_state_block_injected: false`
   - `suffix_after_minimal_save_end_length: 0`
6. Inspect the actual assistant reply. It should end with one complete `[AR_MINIMAL_STATE]` block whose JSON contains `turn: 1`.
7. Send a second short user message. Before the next assistant reply, the Engine trace should report:
   - `minimal_save_state_found: true`
   - `minimal_save_restored_turn: 1`
   - `minimal_save_seed_turn: 1`
   - `minimal_save_expected_next_turn: 2`
   - `minimal_save_sequence_mismatches: 0`
8. Inspect the second assistant reply. It should end with the same schema and `turn: 2`.
9. Send a third short user message. The trace should restore turn 2 and inject seed turn 2; the third reply should contain turn 3. A clean run must have zero sequence mismatches. Repeated or skipped counters remain visible in the trace even though structurally valid records are restored.

## Interpreting outcomes

| Observation | Interpretation |
|---|---|
| No minimal block in the assistant reply | The model did not follow even the minimal output contract. |
| Block exists but JSON/schema is invalid | Output-format compliance is still unreliable. |
| Valid block exists but next Engine run does not restore it | Investigate the runtime history representation or the parser. |
| Engine restores the previous turn, but the model repeats/skips the counter | The model can reproduce the structure but does not reliably update state. |
| Three consecutive replies produce 1, 2, 3 and each next Engine run restores the prior value | The minimal persistence mechanism passes this experiment. |

Do not use this result alone to conclude that the full AR state can be persisted. It only demonstrates the model/runtime round trip for a tiny ledger. If it passes, the next step is to add fields incrementally and measure where reliability degrades.

## Automated tests

Run:

```bash
node --check experiments/AR_World_Engine_Minimal_Save_Experiment.js
node tests/AR_Minimal_Save_Contract_Experiment_Tests.js
```

The smoke tests cover first-turn seeding, assistant-only restoration, schema validation, malformed and incomplete blocks, strict final placement, and fallback to the latest earlier valid record.
