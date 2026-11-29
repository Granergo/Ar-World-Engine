"use worker";
/*
 * Ar World Engine — диагностический зонд JanitorAI Advanced Scripts
 * Временный скрипт для проверки фактической структуры context.
 * Не изменяет personality, scenario или example_dialogs.
 * Не сохраняет данные и не отправляет информацию во внешние сервисы.
 *
 * Запуск: назначить временно рядом с AR Engine или отдельно на тестовый чат.
 * Результаты искать в Show Debug Panel / console output.
 */
(function main() {
  var TAG = "[AR API DIAG v1.0] ";
  function safeKeys(value) {
    try { return value && typeof value === "object" ? Object.keys(value) : []; }
    catch (e) { return ["<keys error: " + String(e) + ">"]; }
  }
  function asText(message) {
    if (typeof message === "string") return message;
    if (message && typeof message.message === "string") return message.message;
    return "";
  }
  function count(text, token) {
    if (!text || !token) return 0;
    var n = 0, at = 0;
    while ((at = text.indexOf(token, at)) !== -1) { n++; at += token.length; }
    return n;
  }
  function zeroWidthCount(text) {
    var m = String(text || "").match(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g);
    return m ? m.length : 0;
  }
  function classifyOpening(text) {
    var t = String(text || "").toLowerCase();
    if (/trash container|trash containers|impossible corridor|corridor vanishes|follows her through.*corridor/.test(t)) return "steppe_corridor";
    if (/cat.?eared|cat ears/.test(t)) return "urban_cat_girl";
    if (/wooden sword|lands on a girl|landed on a girl|girl with a map/.test(t)) return "map_girl";
    if (/sneaked out|sneak.*out|teenage girl|hillside/.test(t)) return "hillside_girl";
    if (/desert|desert refuge|woman who can speak human/.test(t)) return "desert_refuge";
    if (/blue stone|translation stone/.test(t) && /collision|falls|fell|urban|city/.test(t)) return "urban_collision";
    if (/steppe/.test(t) && /grass|shifts|moving/.test(t)) return "steppe_grass";
    if (/forest/.test(t) && /shape|silhouette|figure/.test(t)) return "forest_shape";
    return "unknown";
  }
  function stateStatus(text) {
    var startTag = "[AR_STATE_JSON]";
    var endTag = "[/AR_STATE_JSON]";
    var starts = count(text, startTag);
    var ends = count(text, endTag);
    var start = text.lastIndexOf(startTag);
    var end = start >= 0 ? text.indexOf(endTag, start + startTag.length) : -1;
    var valid = false;
    var jsonError = "";
    if (start >= 0 && end >= 0) {
      try {
        var parsed = JSON.parse(text.slice(start + startTag.length, end).trim());
        valid = !!(parsed && typeof parsed === "object" && parsed.world && parsed.scene && Array.isArray(parsed.npcs));
        if (!valid) jsonError = "JSON parses but misses expected world/scene/npcs fields";
      } catch (e) { jsonError = String(e && e.message ? e.message : e); }
    }
    return { start_count: starts, end_count: ends, paired: starts > 0 && ends > 0, valid_schema: valid, parse_error: jsonError };
  }
  function emit(label, value) {
    try {
      console.log(TAG + label + ": " + (typeof value === "string" ? value : JSON.stringify(value)));
    } catch (e) {
      console.log(TAG + label + ": <log serialization error: " + String(e) + ">");
    }
  }

  try {
    if (typeof context === "undefined" || !context) {
      console.log(TAG + "ERROR: global context is unavailable");
      return;
    }
    var chat = context.chat || {};
    var character = context.character || {};
    var messages = Array.isArray(chat.last_messages) ? chat.last_messages : [];
    var botMessages = messages.filter(function (m) {
      return !!(m && (m.is_bot === true || m.is_bot === 1));
    });
    var firstBot = botMessages.length ? botMessages[0] : null;
    var firstBotText = asText(firstBot);
    var tail = messages.slice(-6).map(function (m, index) {
      var txt = asText(m);
      var isBot = !!(m && (m.is_bot === true || m.is_bot === 1));
      return {
        tail_index: index,
        role: isBot ? "assistant" : (m && (m.is_user === true || m.is_bot === false) ? "user" : "unknown"),
        date_type: m && m.date !== undefined ? typeof m.date : "undefined",
        text_length: txt.length,
        state: stateStatus(txt),
        zero_width_characters: zeroWidthCount(txt),
        preview: isBot ? txt.slice(0, 110).replace(/\s+/g, " ") : "<user message omitted>"
      };
    });
    var allBotState = botMessages.map(function (m) { return stateStatus(asText(m)); });
    var stateBlockTotal = allBotState.reduce(function (sum, x) { return sum + x.start_count; }, 0);
    var lastArrayText = messages.length ? asText(messages[messages.length - 1]) : "";
    var lastMessage = typeof chat.last_message === "string" ? chat.last_message : "";

    var report = {
      probe: "AR_API_Diagnostic_Probe_v1.0",
      context: { type: typeof context, keys: safeKeys(context) },
      chat: {
        type: typeof context.chat,
        keys: safeKeys(chat),
        last_message_type: typeof chat.last_message,
        last_messages_type: typeof chat.last_messages,
        last_messages_length: messages.length,
        message_count_type: typeof chat.message_count,
        message_count: chat.message_count === undefined ? null : chat.message_count,
        contextLength_type: typeof chat.contextLength,
        contextLength_value: chat.contextLength === undefined ? null : chat.contextLength,
        contextLength_note: "Значение записано как возвращает API; единица измерения и смысл требуют подтверждения.",
        last_bot_message_date: chat.last_bot_message_date === undefined ? null : chat.last_bot_message_date,
        last_message_matches_last_messages_tail: !!(lastMessage && lastArrayText && lastMessage === lastArrayText)
      },
      character: {
        type: typeof context.character,
        keys: safeKeys(character),
        name_type: typeof character.name,
        chat_name_type: typeof character.chat_name,
        first_message_type: typeof character.first_message,
        first_mes_type: typeof character.first_mes,
        alternate_greetings_type: typeof character.alternate_greetings,
        personality_type: typeof character.personality,
        personality_length: typeof character.personality === "string" ? character.personality.length : null,
        scenario_type: typeof character.scenario,
        scenario_length: typeof character.scenario === "string" ? character.scenario.length : null,
        example_dialogs_type: typeof character.example_dialogs
      },
      opening_detection: {
        first_assistant_message_found: !!firstBot,
        first_assistant_message_length: firstBotText.length,
        classified_opening: classifyOpening(firstBotText),
        first_assistant_message_preview: firstBotText.slice(0, 260).replace(/\s+/g, " ")
      },
      state_persistence: {
        assistant_messages_scanned: botMessages.length,
        state_start_markers_found: stateBlockTotal,
        latest_assistant_state: allBotState.length ? allBotState[allBotState.length - 1] : null,
        assistant_messages_with_zero_width_data: botMessages.filter(function (m) { return zeroWidthCount(asText(m)) > 0; }).length
      },
      message_tail: tail
    };
    emit("REPORT", report);
    console.log(TAG + "END");
  } catch (e) {
    console.log(TAG + "FATAL: " + String(e && e.stack ? e.stack : e));
  }
})();