AR WORLD ENGINE v1.3.2 COMPACT — STATE OUTPUT FIX

MAIN FILE
- AR_World_Engine_Advanced_Script.js: replace the full contents of the old Advanced Script with this file. Do not paste it on top of the old code.

WORLD DATA
- AR_Deep_Hierarchical_Lorebook.json is the standalone lorebook. The Advanced Script embeds its own copy, so the script does not require importing this JSON separately. Keep the JSON only if you use it in an external editor/workflow.
- The state schema and transition contract are structurally unchanged from v1.3.1; only the emitted ledger version string changed.

WHAT CHANGED
- Removed the duplicated state JSON from the injected scenario context. One current ledger is provided instead of both AR CURRENT STATE and the same JSON again in AR_STATE_JSON.
- Reduced the default lore-selection ceiling from 18,000 to 16,000 characters and reduced the maximum number of selected entries from 24 to 16. Direct-current entries are capped at 10, history matches at 3, and structural context entries at 4.
- Replaced the long permanent rules block with compact rules while retaining core world causality, NPC continuity, knowledge boundaries, language, Aspects, soul energy, Forest bond, Fate Axis, and state output requirements.
- Reinforced the state output contract after reports that the model stopped emitting the visible state ledger: the final answer must end with the literal [AR_STATE_JSON] ... [/AR_STATE_JSON] block, outside any Markdown code fence. The prompt-level requirement is stronger, but only a live JanitorAI test can confirm whether the model obeys it consistently.
- Opening state is selected from the character greeting / first bot message when available. Only the metropolis-to-Steppe corridor opening seeds the opening-steppe-girl record and its Secret Aspect facts. Other starts begin with a location-appropriate or unknown region and no unrelated pre-seeded NPC.
- Existing valid state ledgers from v1.3.1 remain accepted and normalized.

VISIBILITY AND PRIVACY
- `context.character.scenario` is appended to the prompt sent to the model. It is not ordinarily rendered as chat dialogue, but it is not a private database. The debug panel can show what was injected, and a published script may expose its source.
- This version intentionally keeps the `[AR_STATE_JSON]` ledger visible at the end of each bot reply so the script can restore state from chat history. It can reveal narrator-side facts, including secret Aspect state, as meta-information. This version does not implement hidden-state encoding. Do not mistake invisible Unicode or base64 for secure storage.
- JanitorAI script runs are treated as stateless between messages. Persistence depends on the model reproducing valid state JSON each turn.

STATE OUTPUT CONTRACT
- Every assistant response must end with one visible updated state ledger using the exact delimiters supplied in context. If the model omits it, changes are not guaranteed to persist. The script cannot directly force the model renderer to append text after generation.

VALIDATION
- Node syntax check passed.
- 20/20 Aspect/world regression tests passed.
- 8/8 opening initialization tests passed in a simulated JanitorAI context.
- In one equivalent simulated corridor-opening test, injected scenario size decreased from 34,098 to 23,837 characters (about 30%). This is a character-count comparison, not a token-count guarantee.
- Live JanitorAI model/rendering behavior has not been tested from this environment. Confirm with Test Chat and Show Debug Panel after replacing the script.