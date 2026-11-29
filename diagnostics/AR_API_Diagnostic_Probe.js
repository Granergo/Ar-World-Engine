"use worker";
/*
 * AR World Engine — JanitorAI Advanced Script API Diagnostic Probe
 * Version: 1.2
 *
 * Read-only: does not modify character fields, chat history, or world state.
 * Does not use network, filesystem, storage, or external services.
 *
 * Assign as a separate Advanced Script. If JanitorAI allows ordering, place
 * it after AR World Engine to inspect scenario changes made by the engine.
 * Confirm actual execution order from the Debug Panel; do not assume it.
 *
 * This probe measures only its own runtime. Engine timing must be instrumented
 * inside the exact engine file being tested.
 */
(function main() {
  var startedAt = (typeof Date !== "undefined" && Date.now) ? Date.now() : 0;
  var PREFIX = "[AR API DIAG v1.2] ";
  var STATE_START = "[AR_STATE_JSON]";
  var STATE_END = "[/AR_STATE_JSON]";
  var EXPECTED_VERSION = "AR_STATE_1_ASPECT_V13_3_2_COMPACT";
  var PREVIEW_LIMIT = 160;

  function keysOf(value) {
    try {
      return value && (typeof value === "object" || typeof value === "function")
        ? Object.keys(value) : [];
    } catch (e) {
      return ["<keys error: " + String(e) + ">"];
    }
  }

  function typeOf(value) {
    if (value === undefined) return "undefined";
    if (value === null) return "null";
    if (Array.isArray(value)) return "array";
    return typeof value;
  }

  function propertyInventory(value) {
    return keysOf(value).map(function (key) {
      var item;
      try { item = value[key]; }
      catch (e) { item = undefined; }
      return {
        key: key,
        type: typeOf(item),
        length: (typeof item === "string" || Array.isArray(item)) ? item.length : undefined,
        nested_keys: item && typeof item === "object" && !Array.isArray(item) ? keysOf(item) : undefined
      };
    });
  }

  function safePath(root, path) {
    var value = root;
    for (var i = 0; i < path.length; i++) {
      if (value === null || value === undefined) return undefined;
      try { value = value[path[i]]; }
      catch (e) { return "<read error: " + String(e) + ">"; }
    }
    return value;
  }

  function preview(value, limit) {
    if (value === undefined) return "<undefined>";
    if (value === null) return "<null>";
    var result;
    try { result = typeof value === "string" ? value : JSON.stringify(value); }
    catch (e) { result = String(value); }
    result = String(result).replace(/\s+/g, " ");
    return result.length > limit ? result.slice(0, limit) + "…" : result;
  }

  function messageText(message) {
    if (typeof message === "string") return message;
    return message && typeof message.message === "string" ? message.message : "";
  }

  function roleOf(message) {
    if (!message || typeof message !== "object") return "unknown";
    if (message.is_bot === true || message.is_bot === 1) return "assistant";
    if (message.is_user === true || message.is_user === 1) return "user";
    if (message.role === "assistant" || message.role === "user" || message.role === "system") return message.role;
    if (message.is_bot === false) return "user";
    return "unknown";
  }

  function count(text, token) {
    var total = 0;
    var offset = 0;
    while (text && token && (offset = text.indexOf(token, offset)) !== -1) {
      total++;
      offset += token.length;
    }
    return total;
  }

  function zeroWidthCount(text) {
    var matches = String(text || "").match(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g);
    return matches ? matches.length : 0;
  }

  function npcAspectSummary(npc) {
    var aspect = npc && npc.aspect_state && typeof npc.aspect_state === "object" ? npc.aspect_state : {};
    return {
      npc_id: npc && (npc.npc_id || npc.id) ? (npc.npc_id || npc.id) : "<id-missing>",
      type: aspect.type === undefined ? null : aspect.type,
      ownership: aspect.ownership === undefined ? null : aspect.ownership,
      awakening: aspect.awakening === undefined ? null : aspect.awakening,
      disclosure: aspect.disclosure === undefined ? null : aspect.disclosure
    };
  }

  function inspectState(text) {
    var starts = count(text, STATE_START);
    var ends = count(text, STATE_END);
    var blocks = [];
    var cursor = 0;

    while (cursor < text.length) {
      var start = text.indexOf(STATE_START, cursor);
      if (start < 0) break;
      var end = text.indexOf(STATE_END, start + STATE_START.length);
      if (end < 0) {
        blocks.push({ complete: false, parses: false, parse_error: "closing marker missing" });
        break;
      }

      var raw = text.slice(start + STATE_START.length, end).trim();
      var item = {
        complete: true,
        parses: false,
        version: null,
        schema_family: "unknown",
        npc_ids: [],
        npc_aspects: [],
        root_npc_id: null,
        root_aspect_state: null,
        parse_error: null
      };

      try {
        var parsed = JSON.parse(raw);
        item.parses = true;
        item.version = parsed && parsed.version !== undefined ? parsed.version : null;

        if (parsed && parsed.world && parsed.scene && Array.isArray(parsed.npcs)) {
          item.schema_family = "world_scene_npcs";
          item.npc_ids = parsed.npcs.map(function (npc) {
            return npc && (npc.npc_id || npc.id) ? (npc.npc_id || npc.id) : "<id-missing>";
          });
          item.npc_aspects = parsed.npcs.slice(0, 12).map(npcAspectSummary);
        } else if (parsed && parsed.aspect_state && typeof parsed.aspect_state === "object") {
          item.schema_family = "root_aspect_state";
          item.root_npc_id = parsed.npc_id === undefined ? null : parsed.npc_id;
          item.root_aspect_state = parsed.aspect_state;
        } else {
          item.schema_family = "json_other_shape";
        }
      } catch (e) {
        item.parse_error = String(e && e.message ? e.message : e);
      }

      blocks.push(item);
      cursor = end + STATE_END.length;
    }

    return {
      start_markers: starts,
      end_markers: ends,
      complete_blocks: blocks.filter(function (x) { return x.complete; }).length,
      incomplete_blocks: blocks.filter(function (x) { return !x.complete; }).length,
      all_complete_blocks_parse: blocks.length > 0 && blocks.every(function (x) { return x.complete && x.parses; }),
      blocks: blocks
    };
  }


  function inspectInjectedScenario(scenario) {
    scenario = typeof scenario === "string" ? scenario : "";
    var mandatoryToken = "MANDATORY SAVE CONTRACT";
    var finalToken = "FINAL OUTPUT REQUIREMENT";
    var mandatoryIndex = scenario.indexOf(mandatoryToken);
    var finalIndex = scenario.indexOf(finalToken);
    var stateStartIndex = scenario.lastIndexOf(STATE_START);
    var stateEndIndex = stateStartIndex >= 0
      ? scenario.indexOf(STATE_END, stateStartIndex + STATE_START.length) : -1;
    var complete = stateStartIndex >= 0 && stateEndIndex >= 0;
    var rawJson = complete
      ? scenario.slice(stateStartIndex + STATE_START.length, stateEndIndex).trim() : "";
    var parsed = null;
    var parseError = null;
    var parseSucceeded = false;
    if (complete) {
      try {
        parsed = JSON.parse(rawJson);
        parseSucceeded = true;
      } catch (e) {
        parseError = String(e && e.message ? e.message : e);
      }
    }

    var isObject = !!parsed && typeof parsed === "object" && !Array.isArray(parsed);
    var npcs = isObject && Array.isArray(parsed.npcs) ? parsed.npcs : [];
    var openingNpc = null;
    for (var i = 0; i < npcs.length; i++) {
      if (npcs[i] && npcs[i].npc_id === "opening-steppe-girl") {
        openingNpc = npcs[i];
        break;
      }
    }
    var aspect = openingNpc && openingNpc.aspect_state && typeof openingNpc.aspect_state === "object"
      ? openingNpc.aspect_state : null;
    var suffixStart = complete ? stateEndIndex + STATE_END.length : -1;
    var suffix = suffixStart >= 0 ? scenario.slice(suffixStart) : "";
    var tailLimit = 2000;
    var tailStart = Math.max(0, scenario.length - tailLimit);
    var tail = scenario.slice(tailStart);

    return {
      scenario_length: scenario.length,
      tail_excerpt_limit: tailLimit,
      tail_excerpt_start_index: tailStart,
      tail_excerpt_length: tail.length,
      scenario_tail_excerpt: tail,
      contract_markers: {
        mandatory_save_contract_present: mandatoryIndex >= 0,
        mandatory_save_contract_index: mandatoryIndex >= 0 ? mandatoryIndex : null,
        final_output_requirement_present: finalIndex >= 0,
        final_output_requirement_index: finalIndex >= 0 ? finalIndex : null
      },
      ordering: {
        mandatory_before_final: mandatoryIndex >= 0 && finalIndex >= 0 && mandatoryIndex < finalIndex,
        final_before_state_start: finalIndex >= 0 && stateStartIndex >= 0 && finalIndex < stateStartIndex,
        mandatory_before_state_start: mandatoryIndex >= 0 && stateStartIndex >= 0 && mandatoryIndex < stateStartIndex,
        both_contracts_before_state_start: mandatoryIndex >= 0 && finalIndex >= 0 &&
          stateStartIndex >= 0 && mandatoryIndex < stateStartIndex && finalIndex < stateStartIndex
      },
      injected_state_block: {
        start_marker_found: stateStartIndex >= 0,
        end_marker_found: stateEndIndex >= 0,
        complete: complete,
        start_index: stateStartIndex >= 0 ? stateStartIndex : null,
        end_index: stateEndIndex >= 0 ? stateEndIndex : null,
        json_length: rawJson.length,
        json_parse_success: parseSucceeded,
        parse_error: parseError,
        version: isObject && parsed.version !== undefined ? parsed.version : null,
        root_keys: isObject ? keysOf(parsed) : [],
        has_world_object: isObject && !!parsed.world && typeof parsed.world === "object",
        has_scene_object: isObject && !!parsed.scene && typeof parsed.scene === "object",
        has_npcs_array: isObject && Array.isArray(parsed.npcs),
        canonical_restore_shape_valid: isObject && !!parsed.world && !!parsed.scene && Array.isArray(parsed.npcs),
        npc_ids: npcs.slice(0, 12).map(function (npc) {
          return npc && (npc.npc_id || npc.id) ? (npc.npc_id || npc.id) : "<id-missing>";
        }),
        opening_npc_aspect_state: aspect ? {
          type: aspect.type === undefined ? null : aspect.type,
          ownership: aspect.ownership === undefined ? null : aspect.ownership,
          awakening: aspect.awakening === undefined ? null : aspect.awakening,
          disclosure: aspect.disclosure === undefined ? null : aspect.disclosure
        } : null
      },
      suffix_after_state_end_length: suffix.length,
      recursive_lore_after_state: suffix.indexOf("[AR RECURSIVELY ACTIVATED LORE]") >= 0,
      note: "Scenario inspection is a snapshot. It cannot prove which script ran first unless compared in separate Test Chat runs."
    };
  }

  function inspectMessage(message, index) {
    var text = messageText(message);
    var role = roleOf(message);
    return {
      index: index,
      role: role,
      object_keys: keysOf(message),
      message_type: typeOf(message),
      message_length: text.length,
      date_type: message && message.date !== undefined ? typeOf(message.date) : "undefined",
      date_value: message && message.date !== undefined ? preview(message.date, 48) : null,
      is_bot_type: message && message.is_bot !== undefined ? typeOf(message.is_bot) : "undefined",
      is_user_type: message && message.is_user !== undefined ? typeOf(message.is_user) : "undefined",
      state: inspectState(text),
      zero_width_characters: zeroWidthCount(text),
      preview: role === "assistant" ? preview(text, PREVIEW_LIMIT) : "<body omitted>"
    };
  }

  function emit(label, value) {
    try {
      console.log(PREFIX + label + ": " + (typeof value === "string" ? value : JSON.stringify(value)));
    } catch (e) {
      console.log(PREFIX + label + ": <serialization error: " + String(e) + ">");
    }
  }

  function classifyOpening(text) {
    var value = String(text || "").toLowerCase();
    if (/trash container|trash containers|impossible corridor|corridor vanishes|follows her through.*corridor/.test(value)) return "steppe_corridor";
    if (/cat.?eared|cat ears/.test(value)) return "urban_cat_girl";
    if (/wooden sword|lands on a girl|landed on a girl|girl with a map/.test(value)) return "map_girl";
    if (/sneaked out|sneak.*out|teenage girl|hillside/.test(value)) return "hillside_girl";
    if (/desert|desert refuge|woman who can speak human/.test(value)) return "desert_refuge";
    if (/blue stone|translation stone/.test(value) && /collision|falls|fell|urban|city/.test(value)) return "urban_collision";
    if (/steppe/.test(value) && /grass|shifts|moving/.test(value)) return "steppe_grass";
    if (/forest/.test(value) && /shape|silhouette|figure/.test(value)) return "forest_shape";
    return "unknown";
  }

  try {
    if (typeof context === "undefined" || !context) {
      console.log(PREFIX + "ERROR: global context is unavailable");
      return;
    }

    var chat = context.chat || {};
    var character = context.character || {};
    var rawMessages = chat.last_messages;
    var messages = Array.isArray(rawMessages) ? rawMessages : [];
    var assistantMessages = messages.filter(function (m) { return roleOf(m) === "assistant"; });
    var firstAssistant = assistantMessages.length ? assistantMessages[0] : null;
    var lastAssistant = assistantMessages.length ? assistantMessages[assistantMessages.length - 1] : null;
    var lastArrayMessage = messages.length ? messages[messages.length - 1] : null;
    var lastArrayText = messageText(lastArrayMessage);
    var lastMessage = typeof chat.last_message === "string" ? chat.last_message : "";
    var roleCounts = { assistant: 0, user: 0, system: 0, unknown: 0 };
    var versionCounts = {};
    var assistantVersionCounts = {};
    var stateMessageIndexes = [];
    var assistantStateMessageIndexes = [];
    var zeroWidthMessageIndexes = [];
    var stateBlocksTotal = 0;
    var assistantStateBlocksTotal = 0;
    var zeroWidthTotal = 0;

    for (var i = 0; i < messages.length; i++) {
      var message = messages[i];
      var role = roleOf(message);
      roleCounts[role] = (roleCounts[role] || 0) + 1;
      var text = messageText(message);
      var state = inspectState(text);
      var zw = zeroWidthCount(text);
      zeroWidthTotal += zw;

      if (state.start_markers || state.complete_blocks) {
        stateMessageIndexes.push(i);
        if (role === "assistant") assistantStateMessageIndexes.push(i);
      }
      if (zw) zeroWidthMessageIndexes.push(i);

      for (var j = 0; j < state.blocks.length; j++) {
        var version = state.blocks[j].version || "<missing-version>";
        if (state.blocks[j].complete) stateBlocksTotal++;
        versionCounts[version] = (versionCounts[version] || 0) + 1;
        if (role === "assistant") {
          if (state.blocks[j].complete) assistantStateBlocksTotal++;
          assistantVersionCounts[version] = (assistantVersionCounts[version] || 0) + 1;
        }
      }
    }

    var scenario = typeof character.scenario === "string" ? character.scenario : "";
    var personality = typeof character.personality === "string" ? character.personality : "";
    var exampleDialogs = typeof character.example_dialogs === "string" ? character.example_dialogs : "";
    var greeting = typeof character.first_message === "string" ? character.first_message :
      (typeof character.first_mes === "string" ? character.first_mes : "");
    var firstAssistantText = messageText(firstAssistant);
    var lastBotState = lastAssistant ? inspectState(messageText(lastAssistant)) : null;
    var scenarioState = inspectState(scenario);
    var scenarioContractInspection = inspectInjectedScenario(scenario);

    var importantPaths = [
      ["chat", "last_message"], ["chat", "last_messages"], ["chat", "message_count"],
      ["chat", "contextLength"], ["chat", "last_bot_message_date"], ["chat", "user_name"],
      ["chat", "conversation_id"], ["chat", "conversation"], ["chat", "message_created_at"],
      ["character", "name"], ["character", "chat_name"], ["character", "first_message"],
      ["character", "first_mes"], ["character", "alternate_greetings"],
      ["character", "description"], ["character", "personality"],
      ["character", "scenario"], ["character", "example_dialogs"]
    ];

    var pathReport = importantPaths.map(function (path) {
      var value = safePath(context, path);
      return {
        path: path.join("."),
        type: typeOf(value),
        length: (typeof value === "string" || Array.isArray(value)) ? value.length : undefined,
        keys: value && typeof value === "object" && !Array.isArray(value) ? keysOf(value) : undefined,
        preview: typeof value === "string" ? preview(value, 100) : undefined
      };
    });

    var firstThree = messages.slice(0, 3).map(inspectMessage);
    var tail = messages.slice(-10).map(function (m, index) {
      return inspectMessage(m, messages.length - Math.min(messages.length, 10) + index);
    });

    var report = {
      probe: "AR_API_Diagnostic_Probe_v1.2",
      timestamp_utc: (typeof Date !== "undefined" && Date.prototype.toISOString) ? new Date().toISOString() : null,
      context: { type: typeOf(context), keys: keysOf(context) },
      chat: {
        type: typeOf(context.chat),
        keys: keysOf(chat),
        message_count_type: typeOf(chat.message_count),
        message_count: chat.message_count === undefined ? null : chat.message_count,
        last_messages_type: typeOf(rawMessages),
        last_messages_length: messages.length,
        last_messages_first_role: messages.length ? roleOf(messages[0]) : null,
        last_messages_last_role: lastArrayMessage ? roleOf(lastArrayMessage) : null,
        last_message_type: typeOf(chat.last_message),
        last_message_length: lastMessage.length,
        last_message_equals_last_messages_tail: !!lastMessage && !!lastArrayText && lastMessage === lastArrayText,
        contextLength_type: typeOf(chat.contextLength),
        contextLength_value: chat.contextLength === undefined ? null : chat.contextLength,
        last_bot_message_date_type: typeOf(chat.last_bot_message_date),
        last_bot_message_date: chat.last_bot_message_date === undefined ? null : preview(chat.last_bot_message_date, 48)
      },
      character: {
        type: typeOf(context.character),
        keys: keysOf(character),
        name_type: typeOf(character.name),
        chat_name_type: typeOf(character.chat_name),
        first_message_type: typeOf(character.first_message),
        first_mes_type: typeOf(character.first_mes),
        alternate_greetings_type: typeOf(character.alternate_greetings),
        personality_type: typeOf(character.personality),
        personality_length: personality.length,
        scenario_type: typeOf(character.scenario),
        scenario_length: scenario.length,
        example_dialogs_type: typeOf(character.example_dialogs),
        example_dialogs_length: exampleDialogs.length
      },
      opening_detection: {
        first_assistant_found: !!firstAssistant,
        first_assistant_length: firstAssistantText.length,
        character_greeting_length: greeting.length,
        first_assistant_equals_character_greeting: !!greeting && firstAssistantText === greeting,
        classified_opening: classifyOpening(firstAssistantText),
        first_assistant_preview: preview(firstAssistantText, 220),
        character_greeting_preview: preview(greeting, 220)
      },
      history_state_scan: {
        assistant_messages_in_exposed_history: assistantMessages.length,
        complete_state_blocks_in_exposed_history: stateBlocksTotal,
        state_start_markers_in_exposed_history: messages.reduce(function (sum, m) { return sum + (roleOf(m) === "assistant" ? count(messageText(m), STATE_START) : 0); }, 0),
        assistant_messages_containing_state: assistantStateMessageIndexes.length,
        assistant_state_message_indexes: assistantStateMessageIndexes,
        complete_state_blocks_in_assistant_history: assistantStateBlocksTotal,
        assistant_state_versions_and_counts: assistantVersionCounts,
        assistant_zero_width_characters_total: assistantMessages.reduce(function (sum, m) { return sum + zeroWidthCount(messageText(m)); }, 0),
        exposed_message_role_counts: roleCounts,
        messages_with_state_marker_count: stateMessageIndexes.length,
        first_message_index_with_state: stateMessageIndexes.length ? stateMessageIndexes[0] : null,
        last_message_index_with_state: stateMessageIndexes.length ? stateMessageIndexes[stateMessageIndexes.length - 1] : null,
        state_versions_and_counts: versionCounts,
        messages_with_zero_width_count: zeroWidthMessageIndexes.length,
        first_message_index_with_zero_width: zeroWidthMessageIndexes.length ? zeroWidthMessageIndexes[0] : null,
        last_message_index_with_zero_width: zeroWidthMessageIndexes.length ? zeroWidthMessageIndexes[zeroWidthMessageIndexes.length - 1] : null,
        latest_assistant_state: lastBotState,
        requested_version_found: assistantMessages.some(function (m) { return messageText(m).indexOf(EXPECTED_VERSION) !== -1; }),
        history_scope_warning: "Only messages exposed in context.chat.last_messages are inspected. Omitted server-side history is not observable here."
      },
      scenario_contract_inspection: scenarioContractInspection,
      injected_context_snapshot: {
        note: "Snapshot reflects character fields when this probe ran. Ordering relative to other scripts must be verified in Test Chat.",
        scenario_state_blocks: scenarioState.complete_blocks,
        scenario_state_versions: scenarioState.blocks.map(function (b) { return b.version; }),
        ar_lore_marker_count: count(scenario, "[AR LORE:"),
        recursive_lore_marker_count: count(scenario, "[AR RECURSIVELY ACTIVATED LORE]"),
        current_state_marker_count: count(scenario, "AR CURRENT STATE"),
        engine_version_marker_count: count(scenario, "AR WORLD ENGINE"),
        expected_version_marker_present: scenario.indexOf(EXPECTED_VERSION) !== -1,
        scenario_preview_start: preview(scenario, 260)
      },
      property_inventory: {
        context_properties: propertyInventory(context),
        chat_properties: propertyInventory(chat),
        character_properties: propertyInventory(character)
      },
      property_path_report: pathReport,
      exposed_history_first_3: firstThree,
      history_tail_last_10: tail,
      measurement_limits: {
        own_probe_runtime_ms: startedAt ? Date.now() - startedAt : null,
        engine_runtime_measured: false,
        lore_entry_count_measured: false,
        note: "This probe cannot measure another script's execution time or its private 236-entry array. Instrument the exact engine build for those measurements."
      }
    };

    emit("REPORT", report);
    console.log(PREFIX + "END");
  } catch (e) {
    console.log(PREFIX + "FATAL: " + String(e && e.stack ? e.stack : e));
  }
})();