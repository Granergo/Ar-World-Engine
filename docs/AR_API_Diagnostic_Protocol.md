# Stage 0. JanitorAI Advanced Scripts diagnostics

## Goal

Establish an empirical contract for the actual JanitorAI Test Chat: the shape of context, availability of the selected greeting, contents of context.chat.last_messages, state-ledger visibility, reroll / Continue / branch behavior, and basic context measurements.

Keep two questions separate:
1. What does the Advanced Script receive and append to context?
2. What does the model return in the assistant message available to a later script run?

A model response is not proof that a script executed. A local VM fixture is not proof of live JanitorAI behavior.

## Files

- diagnostics/AR_API_Diagnostic_Probe.js: temporary read-only probe v1.2.
- tests/AR_API_Diagnostic_Probe_Smoke_Test.js: local test for the probe.
- script/AR_World_Engine_Advanced_Script.js: main engine 1.3.3.2; do not modify it during baseline API inspection.

The probe does not change personality, scenario, example_dialogs, chat history, or world state. It does not access the network, browser, filesystem, or external services. Full user-message bodies are not emitted. Short assistant-message previews are included to help identify the opening greeting. Treat diagnostic output as private and review it before sharing.

## Install in JanitorAI

1. Do not replace the main AR World Engine with the diagnostic probe.
2. Create a separate temporary Advanced Script named, for example, AR API Diagnostic Probe v1.2.
3. Paste the complete contents of diagnostics/AR_API_Diagnostic_Probe.js.
4. Assign the probe to the same test character as AR World Engine.
5. If the interface allows script ordering, place the probe after the engine. Do not assume ordering; verify scenario values and Debug Panel output.
6. Use a new Test Chat for a clean baseline. Preserve the old conversation for separate migration tests.
7. Open Show Debug Panel and find lines prefixed with [AR API DIAG v1.2].
8. Save the REPORT line without editing. Remove private values before sharing diagnostic output.

If simultaneous scripts cause errors, repeat only the baseline API test with AR World Engine disabled. This separates the base context shape from changes made by the main engine.


## Probe v1.2: scenario contract and injected ledger

Probe v1.2 adds a read-only inspection of the tail of character.scenario and the state block injected there by the main engine. The report includes:

- The final 2,000 characters of scenario, with its starting offset and exact excerpt length.
- Presence and character offsets of MANDATORY SAVE CONTRACT and FINAL OUTPUT REQUIREMENT.
- Relative ordering of both instructions and the last [AR_STATE_JSON] block.
- Whether the scenario state block has both delimiters, parses as JSON, and has the root shape accepted by the current restore code (world object, scene object, npcs array).
- The injected state version, root keys, NPC IDs, and the four Aspect fields for opening-steppe-girl when present.
- Whether recursively activated lore appears after the injected state block.

The raw scenario excerpt may contain private world facts or NPC state. Treat the Debug Panel report as private. Review and redact the excerpt before sharing it outside the project.

Interpretation:
- Both instruction markers present before the injected state block proves that the probe observed them in character.scenario at its own execution time. It does not prove that the model received the same final prompt or that the engine ran before the probe in every invocation.
- Missing markers may mean the engine did not run, the probe ran before it, or the runtime supplies a different scenario snapshot. Compare separate Test Chat runs with the engine enabled and disabled.
- A valid JSON block in scenario proves injection into that field only. It does not prove that the model reproduces the block in its response.
- A state block is restorable by the current engine only when it has world, scene, and an npcs array. A parseable object with a different shape is not sufficient.
- The scenario tail excerpt is capped at 2,000 characters to keep diagnostic output bounded. Marker offsets and state validation inspect the full scenario string, not only the excerpt.

For the first v1.2 live test, keep the main engine and probe enabled in a fresh Test Chat, then inspect contract presence, instruction ordering, state validity, and the tail excerpt. In a separate fresh Test Chat, disable the main engine and run the probe alone. Compare the reports to establish what the probe sees without engine injection. Do not infer script execution order from one report alone.

## Baseline context and greeting test

In a new Test Chat using opening #8 (the corridor opening):

1. Send a short neutral message and save the Debug Panel report.
2. Wait for the model reply, then send a second short message.
3. Save the second report. Check whether the prior assistant response appears in last_messages.
4. Repeat in separate new chats using openings #1 and #4.
5. Compare message_count with last_messages_length. A mismatch suggests the array may be a window, but measure the actual depth over additional turns.
6. Compare character.first_message / first_mes with the first assistant message if both are present.

## State JSON and old history

1. Obtain an assistant reply containing [AR_STATE_JSON] ... [/AR_STATE_JSON].
2. On the next turn, inspect history_state_scan and state_versions_and_counts.
3. Compare the visible chat UI with the messages exposed in last_messages.
4. Repeat after the older reply is outside the visible UI region or collapsed by the interface.

If the marker remains in last_messages but is not visible in the UI, the UI and script-visible history are different representations. If it is absent, this proves only that the marker is absent from the array exposed on that run. It does not prove that no server-side record exists.

## Canonical state shape in engine 1.3.3.2

The complete ledger emitted by the current engine is a three-level object:

```json
{
  "version": "AR_STATE_1_ASPECT_V13_3_2_COMPACT",
  "world": {},
  "scene": {},
  "npcs": [
    {
      "npc_id": "opening-steppe-girl",
      "aspect_state": {
        "type": "secret",
        "ownership": "confirmed",
        "awakening": "awakened",
        "disclosure": "hidden"
      }
    }
  ]
}
```

The actual ledger includes the complete world, scene, and NPC fields; the example above is schematic only. In the current source, stateSummary() serializes version, world, scene, and npcs at the root. The opening corridor girl is an item in the npcs array.

Important: an Aspect-only object whose root contains npc_id and aspect_state is not the complete current 1.3.3.2 ledger. The current extractState() accepts a state only when world, scene, and an npcs array are present. The probe reports root_aspect_state as a distinct observed schema family, but detection by the probe does not mean that the main engine can restore it.

Therefore, do not use the shortened root-level Aspect object as the acceptance criterion for the current complete state output unless the state contract and restoration code are deliberately changed in a separate task. For this version, verify the four Aspect fields inside the NPC object with npc_id exactly opening-steppe-girl.

## Reroll

1. Obtain a response with a known state block and save a diagnostic report.
2. Reroll that response.
3. After selecting the regenerated reply, send another message so the probe can inspect history after the operation.
4. Compare message counts, the last ten messages, state blocks, versions, dates, and message indexes.
5. Repeat with a response that omits a state block if that can be reliably produced.

Record whether last_messages exposes the selected swipe, all swipes, the original response, or another structure. Do not assume the swipe representation in advance.

## Continue

1. Obtain an ordinary reply and save a report.
2. Use Continue.
3. Send another message and compare history length, last_message, the last last_messages item, dates, and state blocks.
4. Determine whether the continuation is a separate message, appended text, or a replacement of the last message.

## Chat branching

1. Create a branch from a point after a known state has already been produced.
2. Send a short message in the branch.
3. Compare exposed conversation identifiers (if any), message count, history beginning/end, and state blocks.
4. Determine whether the branch inherits state at the branching point or later state.

The probe cannot infer which UI action initiated a run unless JanitorAI exposes a confirmed field for that purpose. Record the operation manually in the experiment log.

## Engine performance and 236 lore entries

Probe v1.2 measures its own runtime only. It cannot reliably measure another Advanced Script's execution or inspect that script's private LORE array.

For a valid measurement, add temporary instrumentation to the exact engine file installed in JanitorAI:

- execution start;
- after state restoration and normalization;
- after primary lore activation;
- after recursive lore activation;
- after final scenario composition;
- execution end.

At these points also record LORE.length, candidate count, selected entries, inserted lore characters, and final scenario length. Repeat identical inputs and compare minimum, median, and maximum. This must be a separate diagnostic build and removed after testing.

## Interpreting properties

- contextLength is recorded as an observed field. Do not assume it is the model limit or remaining token budget.
- last_messages contains only what JanitorAI exposed to the current script run.
- first_message / first_mes availability must be confirmed on the live platform.
- scenario contents depend on actual script ordering.
- Message roles may use is_bot, is_user, role, or another representation. Preserve observed object keys and value types.
- Zero-width characters alone do not prove a hidden state channel.
- own_probe_runtime_ms measures only this probe.

## Experiment log

| # | Operation | Chat | message_count | last_messages_length | State blocks | State versions | Notes |
|---|---|---|---:|---:|---:|---|---|
| 1 | New chat, first request | A | | | | | |
| 2 | Next turn | A | | | | | |
| 3 | Reroll | A | | | | | |
| 4 | Continue | A | | | | | |
| 5 | Branch | B | | | | | |
| 6 | Old state outside visible UI | A | | | | | |

## Stage 0 completion criteria

- Real context, chat, and character reports are saved for at least the first and second turn.
- message_count and last_messages_length are compared on conversations with increasing history length.
- Reroll, Continue, and branch outcomes are recorded separately.
- Presence and integrity of older state blocks are checked.
- Main engine performance is measured using instrumentation inside the exact installed build.
- Final documentation separates confirmed observations, hypotheses, and limitations.

Disable the temporary probe after testing. Do not leave it active in a normal roleplay chat.
