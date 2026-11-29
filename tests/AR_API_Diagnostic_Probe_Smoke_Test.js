const fs = require('fs');
const path = require('path');
const vm = require('vm');

const probe = fs.readFileSync(path.join(__dirname, '..', 'diagnostics', 'AR_API_Diagnostic_Probe.js'), 'utf8');
if (new RegExp(String.fromCharCode(119) + 'hile\\s*\\(\\s*true\\s*\\)').test(probe)) throw new Error('JanitorAI rejects forbidden loop syntax');

function run(name, context) {
  const logs = [];
  const before = JSON.stringify(context);
  vm.runInNewContext(probe, {
    context,
    console: { log: (line) => logs.push(String(line)) },
    Date, JSON, Object, Array, String, Number, RegExp, Math
  }, { timeout: 5000 });

  const reportLine = logs.find((line) => line.includes('REPORT:'));
  if (!reportLine) throw new Error(name + ': report missing');
  const report = JSON.parse(reportLine.slice(reportLine.indexOf('REPORT:') + 7).trim());
  if (JSON.stringify(context) !== before) throw new Error(name + ': probe mutated context');
  if (report.probe !== 'AR_API_Diagnostic_Probe_v1.2') throw new Error(name + ': wrong probe version');
  if (!logs.some((line) => line.endsWith('END'))) throw new Error(name + ': end marker missing');
  return report;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const oldState = {
  version: 'AR_STATE_1_ASPECT_V13_2_COMPACT',
  world: { current_region: 'Steppe' },
  scene: { current_speaker: 'Lila' },
  npcs: [{ id: 'lila_01', status: 'unawakened' }]
};
const newState = {
  version: 'AR_STATE_1_ASPECT_V13_3_2_COMPACT',
  world: { current_region: 'Steppe' },
  scene: { current_speaker: 'Lila' },
  npcs: [{
    npc_id: 'opening-steppe-girl',
    name: 'Lila',
    aspect_state: { type: 'secret', ownership: 'confirmed', awakening: 'awakened', disclosure: 'hidden' }
  }]
};
const legacyBlock = '[AR_STATE_JSON]' + JSON.stringify(oldState) + '[/AR_STATE_JSON]';
const canonicalBlock = '[AR_STATE_JSON]' + JSON.stringify(newState) + '[/AR_STATE_JSON]';

const context = {
  character: {
    name: 'Ar',
    first_message: 'In a modern metropolis, you follow a strange girl through an impossible corridor into the Steppe; the corridor vanishes.',
    personality: 'base personality',
    scenario: '[AR WORLD ENGINE]\n[AR LORE: Steppe]\nMANDATORY SAVE CONTRACT: emit a complete state block.\nFINAL OUTPUT REQUIREMENT: end with the ledger.\n' + canonicalBlock + '\n[AR RECURSIVELY ACTIVATED LORE]\nSteppe lore\n[/AR RECURSIVELY ACTIVATED LORE]',
    example_dialogs: ''
  },
  chat: {
    last_message: 'What is that sound?',
    message_count: 5,
    contextLength: 118272,
    last_bot_message_date: '2026-11-29T10:02:00.000Z',
    last_messages: [
      { is_bot: true, date: '2026-11-29T10:00:00.000Z', message: 'In a modern metropolis, you follow a strange girl through an impossible corridor into the Steppe; the corridor vanishes.' },
      { is_bot: false, date: '2026-11-29T10:01:00.000Z', message: 'Where am I?' },
      { is_bot: true, date: '2026-11-29T10:02:00.000Z', message: legacyBlock },
      { is_bot: false, date: '2026-11-29T10:03:00.000Z', message: 'User quote: [AR_STATE_JSON]{"version":"USER_SUPPLIED_BLOCK"}[/AR_STATE_JSON] I follow Lila.\u200B' },
      { is_bot: true, date: '2026-11-29T10:04:00.000Z', message: canonicalBlock }
    ]
  }
};

const report = run('legacy-and-canonical-ledgers', context);
assert(report.chat.last_messages_length === 5, 'history length mismatch');
assert(report.history_state_scan.complete_state_blocks_in_exposed_history === 3, 'all-role state block count mismatch');
assert(report.history_state_scan.complete_state_blocks_in_assistant_history === 2, 'assistant state block count mismatch');
assert(report.history_state_scan.assistant_messages_containing_state === 2, 'user-supplied state marker counted as assistant state');
assert(report.history_state_scan.state_versions_and_counts.AR_STATE_1_ASPECT_V13_2_COMPACT === 1, 'legacy version not detected');
assert(report.history_state_scan.state_versions_and_counts.AR_STATE_1_ASPECT_V13_3_2_COMPACT === 1, 'canonical version not detected');
assert(report.history_state_scan.assistant_state_versions_and_counts.USER_SUPPLIED_BLOCK === undefined, 'user-supplied version leaked into assistant counts');
assert(report.history_state_scan.requested_version_found === true, 'current version marker not detected');
assert(report.opening_detection.first_assistant_found === true, 'first assistant not detected');
assert(report.opening_detection.first_assistant_equals_character_greeting === true, 'greeting/history comparison failed');
assert(report.opening_detection.classified_opening === 'steppe_corridor', 'corridor opening not classified');
assert(report.history_state_scan.messages_with_zero_width_count === 1, 'zero-width message not detected');
assert(report.history_state_scan.assistant_zero_width_characters_total === 0, 'user zero-width character incorrectly counted as assistant');
assert(report.injected_context_snapshot.ar_lore_marker_count === 1, 'lore marker count mismatch');

assert(report.scenario_contract_inspection.contract_markers.mandatory_save_contract_present === true, 'mandatory save contract not detected in scenario');
assert(report.scenario_contract_inspection.contract_markers.final_output_requirement_present === true, 'final output requirement not detected in scenario');
assert(report.scenario_contract_inspection.ordering.both_contracts_before_state_start === true, 'contract/state ordering incorrect');
assert(report.scenario_contract_inspection.injected_state_block.complete === true, 'injected scenario state block incomplete');
assert(report.scenario_contract_inspection.injected_state_block.json_parse_success === true, 'injected scenario state JSON invalid');
assert(report.scenario_contract_inspection.injected_state_block.canonical_restore_shape_valid === true, 'injected scenario state shape rejected');
assert(report.scenario_contract_inspection.injected_state_block.version === 'AR_STATE_1_ASPECT_V13_3_2_COMPACT', 'injected scenario state version mismatch');
assert(report.scenario_contract_inspection.injected_state_block.npc_ids.includes('opening-steppe-girl'), 'opening NPC missing from injected scenario state');
assert(report.scenario_contract_inspection.injected_state_block.opening_npc_aspect_state.awakening === 'awakened', 'opening NPC Aspect state not inspected');
assert(report.scenario_contract_inspection.recursive_lore_after_state === true, 'recursive lore after injected state not detected');
assert(report.scenario_contract_inspection.scenario_tail_excerpt.length <= 2000, 'scenario tail excerpt exceeds 2000 characters');
assert(report.scenario_contract_inspection.scenario_tail_excerpt.includes('[/AR RECURSIVELY ACTIVATED LORE]'), 'scenario tail excerpt does not include the scenario suffix');

assert(report.property_inventory.chat_properties.some((item) => item.key === 'last_messages' && item.type === 'array'), 'chat property inventory incomplete');
assert(report.measurement_limits.engine_runtime_measured === false, 'probe incorrectly claims engine timing');


const absentContractContext = {
  character: { scenario: 'Base scenario only.' },
  chat: { last_messages: [] }
};
const absentContractReport = run('scenario-without-engine-injection', absentContractContext);
assert(absentContractReport.scenario_contract_inspection.contract_markers.mandatory_save_contract_present === false, 'missing mandatory contract reported as present');
assert(absentContractReport.scenario_contract_inspection.contract_markers.final_output_requirement_present === false, 'missing final requirement reported as present');
assert(absentContractReport.scenario_contract_inspection.injected_state_block.complete === false, 'missing injected state reported as complete');

const badInjectedScenarioContext = {
  character: { scenario: 'MANDATORY SAVE CONTRACT\nFINAL OUTPUT REQUIREMENT\n[AR_STATE_JSON]{bad-json}[/AR_STATE_JSON]' },
  chat: { last_messages: [] }
};
const badInjectedScenarioReport = run('malformed-injected-scenario-ledger', badInjectedScenarioContext);
assert(badInjectedScenarioReport.scenario_contract_inspection.injected_state_block.complete === true, 'malformed scenario block markers not detected');
assert(badInjectedScenarioReport.scenario_contract_inspection.injected_state_block.json_parse_success === false, 'malformed scenario JSON incorrectly parsed');
assert(badInjectedScenarioReport.scenario_contract_inspection.ordering.both_contracts_before_state_start === true, 'malformed fixture contract order not detected');

const rootAspectContext = {
  character: { scenario: '' },
  chat: { last_messages: [{ is_bot: true, message: '[AR_STATE_JSON]{"version":"AR_STATE_1_ASPECT_V13_3_2_COMPACT","npc_id":"opening-steppe-girl","aspect_state":{"type":"secret"}}[/AR_STATE_JSON]' }] }
};
const rootReport = run('root-aspect-ledger', rootAspectContext);
assert(rootReport.history_state_scan.latest_assistant_state.blocks[0].schema_family === 'root_aspect_state', 'root aspect schema not distinguished');

const malformedContext = {
  character: { scenario: '' },
  chat: { last_messages: [{ is_bot: true, message: '[AR_STATE_JSON]{not-json}[/AR_STATE_JSON]' }] }
};
const malformedReport = run('malformed-ledger', malformedContext);
assert(malformedReport.history_state_scan.complete_state_blocks_in_exposed_history === 1, 'malformed block marker should still be counted');
assert(malformedReport.history_state_scan.latest_assistant_state.blocks[0].parses === false, 'malformed JSON incorrectly parsed');

const emptyContext = { character: {}, chat: {} };
const emptyReport = run('empty-context', emptyContext);
assert(emptyReport.chat.last_messages_length === 0, 'empty history should remain empty');

const openingFixtures = [
  ['forest_shape', 'You awaken in a forest, where a mysterious shape moves between the trees.'],
  ['steppe_grass', 'You wake on the Steppe as something shifts in the grass.'],
  ['urban_collision', 'After a collision in the city, you wake beside someone holding a blue stone.'],
  ['desert_refuge', 'You awaken at a desert refuge beside a woman who speaks Human Language.'],
  ['map_girl', 'You fall and land on a girl carrying a map and wooden sword.'],
  ['urban_cat_girl', 'You awaken in a city beside a cat-eared girl holding a blue stone.'],
  ['hillside_girl', 'You collide with a teenage girl on a hillside; she had sneaked out.'],
  ['steppe_corridor', 'In a modern metropolis, you follow a strange girl through an impossible corridor into the Steppe; the corridor vanishes.']
];

for (const [expected, greeting] of openingFixtures) {
  const fixtureContext = {
    character: { first_message: greeting, scenario: '' },
    chat: { last_messages: [{ is_bot: true, message: greeting }] }
  };
  const fixtureReport = run('opening-' + expected, fixtureContext);
  assert(fixtureReport.opening_detection.classified_opening === expected, expected + ' classified incorrectly');
}

console.log('AR API Diagnostic Probe v1.2 smoke tests passed.');
