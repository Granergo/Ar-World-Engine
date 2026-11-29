AR WORLD ENGINE v1.3.2 COMPACT — STATE OUTPUT FIX: UPGRADE NOTES

Technical review
The script follows the documented community pattern for JanitorAI Advanced scripts: read chat state, append dynamic context to `context.character.scenario`, and recover persistence from prior assistant output. This pattern is suitable for conditional lore injection and roleplay state continuity, but not equivalent to server-side storage. The full API is not completely documented in an official reference, so greeting-based initialization is verified locally but still requires a live Test Chat check.

Changes
- Removed repeated full state JSON from `scenario`; state is injected once.
- Compressed permanent simulation instructions.
- Reduced lore-entry and character limits to control prompt growth while preserving high-priority established Aspect records in the regression suite.
- Detects the selected opening from the configured greeting or first bot message in a fresh chat; restores the opening ID from existing state thereafter.
- Avoids seeding the corridor girl into unrelated starts.
- Preserves the existing three-level world/scene/NPC state structure and backward-compatible state normalization.

Caveats
- The state JSON is deliberately visible in the generated assistant reply. It may reveal narrator-side information, so hidden Aspects are only hidden from narrative character knowledge, not from a player who inspects the ledger.
- A script guarantees prompt insertion only where the platform applies it; it cannot guarantee that the model obeys its rules.
- Script state is restored from the chat text, so omissions or malformed JSON from the model can degrade continuity.
- Scenario-length reduction was measured with a simulated context, not a live JanitorAI request. Actual tokens depend on the model and tokenizer.

Local validation
- JavaScript syntax: passed.
- AR_Aspect_Integrated_Smoke_Tests.js: 20/20 passed.
- AR_Compact_Opening_Tests.js: 8/8 passed.
- Full live-model behavior: not verified here.


STATE OUTPUT FOLLOW-UP FIX
The compact rules now explicitly state that a reply is incomplete without a literal [AR_STATE_JSON]...[/AR_STATE_JSON] block at its end, outside Markdown fences. A final-output rule reiterates that it must be the final content. This improves instruction clarity but cannot mechanically force an LLM to comply; verify with live JanitorAI Test Chat.

VALIDATION AFTER OUTPUT FIX
- JavaScript syntax check: passed.
- Existing world/Aspect regression tests: 20/20 passed.
- Alternative opening initialization tests: 8/8 passed; exactly one state block is injected into the scenario.
- Live JanitorAI generation was not available here. The prompt now reiterates that the model reply must end with the updated ledger, but compliance must still be verified in Test Chat.