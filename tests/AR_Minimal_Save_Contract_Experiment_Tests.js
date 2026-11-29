const fs = require('fs');
const path = require('path');
const vm = require('vm');

const script = fs.readFileSync(path.join(__dirname, '..', 'experiments', 'AR_World_Engine_Minimal_Save_Experiment.js'), 'utf8');
const START = '[AR_MINIMAL_STATE]';
const END = '[/AR_MINIMAL_STATE]';
const VERSION = 'AR_MINIMAL_SAVE_V1';
const MARKER = 'AR-MINI-OK-8';
const greeting = 'In a modern metropolis, you follow a strange girl through an impossible corridor into the Steppe; the corridor vanishes.';

function block(turn, overrides) {
  const state = Object.assign({ version: VERSION, turn, marker: MARKER }, overrides || {});
  return START + '\n' + JSON.stringify(state) + '\n' + END;
}

function run(name, messages) {
  const logs = [];
  const history = messages.slice();
  const context = {
    character: { scenario: 'BASE_SCENARIO', first_message: greeting },
    chat: {
      last_message: history.length ? String(history[history.length - 1].message || '') : '',
      message_count: history.length,
      last_messages: history
    }
  };
  vm.runInNewContext(script, {
    context,
    console: { log: function (value) { logs.push(String(value)); } },
    Math, JSON, Object, Array, String, Number, RegExp, Date,
    parseInt, parseFloat, isNaN, isFinite
  }, { timeout: 10000 });

  const scenario = context.character.scenario;
  const start = scenario.lastIndexOf(START);
  const end = start >= 0 ? scenario.indexOf(END, start + START.length) : -1;
  if (start < 0 || end < 0) throw new Error(name + ': minimal seed block was not injected');
  const seed = JSON.parse(scenario.slice(start + START.length, end).trim());
  const traceLine = logs.find(function (line) { return line.indexOf('[AR ENGINE TRACE v3] REPORT: ') === 0; });
  if (!traceLine) throw new Error(name + ': Engine trace v3 was not emitted');
  const trace = JSON.parse(traceLine.slice(traceLine.indexOf('REPORT: ') + 8));
  return { name, scenario, seed, trace };
}

const cases = [];
function add(name, messages, check) {
  const result = run(name, messages);
  const errors = [];
  try { check(result, errors); } catch (error) { errors.push('assertion threw: ' + error.message); }
  cases.push({ name, pass: errors.length === 0, errors });
}

add('fresh chat injects a minimal seed at turn zero and suspends the full ledger', [
  { is_bot: true, message: greeting },
  { is_bot: false, message: 'I look around the steppe.' }
], (r, e) => {
  if (r.seed.version !== VERSION) e.push('minimal save version mismatch');
  if (r.seed.turn !== 0) e.push('fresh seed turn should be 0');
  if (r.seed.marker !== MARKER) e.push('minimal marker mismatch');
  if (r.scenario.includes('[AR_STATE_JSON]')) e.push('full canonical ledger should not be injected during this experiment');
  if (!r.scenario.includes('MINIMAL SAVE CONTRACT')) e.push('minimal save contract instruction missing');
  if (r.scenario.includes('MANDATORY SAVE CONTRACT')) e.push('full save contract should be absent from generated prompt');
  if (r.trace.restoration.minimal_save_state_found !== false) e.push('fresh history should not report a restored mini-state');
  if (r.trace.restoration.minimal_save_seed_turn !== 0) e.push('trace seed turn mismatch');
  if (r.trace.composition.canonical_state_block_injected !== false) e.push('trace should show canonical ledger injection suspended');
  if (r.trace.composition.suffix_after_minimal_save_end_length !== 0) e.push('minimal seed should be the final scenario content');
});

add('latest valid assistant record is restored and becomes the next seed', [
  { is_bot: true, message: greeting },
  { is_bot: false, message: 'First user action.' },
  { is_bot: true, message: 'Narrative text.\n' + block(1) },
  { is_bot: false, message: 'Second user action.' }
], (r, e) => {
  if (r.seed.turn !== 1) e.push('expected restored seed turn 1, got ' + r.seed.turn);
  if (r.scenario.indexOf('required output turn is exactly 2') < 0) e.push('next expected turn was not stated explicitly');
  if (r.trace.restoration.minimal_save_state_found !== true) e.push('valid assistant block was not restored');
  if (r.trace.restoration.minimal_save_restored_turn !== 1) e.push('restored turn not reported');
  if (r.trace.restoration.minimal_save_valid_blocks_in_history !== 1) e.push('valid block count mismatch');
});

add('user-supplied marker is never accepted as an assistant save', [
  { is_bot: true, message: greeting },
  { is_bot: false, message: 'Please quote this: ' + block(7) }
], (r, e) => {
  if (r.seed.turn !== 0) e.push('user marker incorrectly restored');
  if (r.trace.restoration.minimal_save_valid_blocks_in_history !== 0) e.push('user block counted as valid');
});

add('malformed JSON is rejected', [
  { is_bot: true, message: greeting },
  { is_bot: false, message: 'Continue.' },
  { is_bot: true, message: START + '\n{bad-json}\n' + END },
  { is_bot: false, message: 'Next turn.' }
], (r, e) => {
  if (r.seed.turn !== 0) e.push('malformed JSON changed seed turn');
  if (r.trace.restoration.minimal_save_invalid_blocks_in_history !== 1) e.push('malformed block not counted as invalid');
});

add('wrong marker or extra JSON properties are rejected', [
  { is_bot: true, message: greeting },
  { is_bot: false, message: 'Continue.' },
  { is_bot: true, message: block(4, { marker: 'WRONG', extra: true }) },
  { is_bot: false, message: 'Next turn.' }
], (r, e) => {
  if (r.seed.turn !== 0) e.push('invalid schema changed seed turn');
  if (r.trace.restoration.minimal_save_invalid_blocks_in_history !== 1) e.push('invalid schema not counted');
});

add('block must be the final non-whitespace content of the assistant message', [
  { is_bot: true, message: greeting },
  { is_bot: false, message: 'Continue.' },
  { is_bot: true, message: block(2) + '\nAdditional text after the save block.' },
  { is_bot: false, message: 'Next turn.' }
], (r, e) => {
  if (r.seed.turn !== 0) e.push('non-final block changed seed turn');
  if (r.trace.restoration.minimal_save_invalid_blocks_in_history !== 1) e.push('non-final block was not rejected');
});

add('newer malformed save does not erase the last valid save', [
  { is_bot: true, message: greeting },
  { is_bot: false, message: 'First action.' },
  { is_bot: true, message: block(2) },
  { is_bot: false, message: 'Second action.' },
  { is_bot: true, message: START + '\n{"version":"AR_MINIMAL_SAVE_V1","turn":\n' },
  { is_bot: false, message: 'Third action.' }
], (r, e) => {
  if (r.seed.turn !== 2) e.push('last valid save was not retained');
  if (r.trace.restoration.minimal_save_valid_blocks_in_history !== 1) e.push('valid history block count mismatch');
  if (r.trace.restoration.minimal_save_incomplete_blocks_in_history !== 1) e.push('incomplete block count mismatch');
});


add('sequential assistant records 1, 2, 3 produce no sequence mismatch', [
  { is_bot: true, message: greeting },
  { is_bot: false, message: 'First action.' },
  { is_bot: true, message: block(1) },
  { is_bot: false, message: 'Second action.' },
  { is_bot: true, message: block(2) },
  { is_bot: false, message: 'Third action.' },
  { is_bot: true, message: block(3) },
  { is_bot: false, message: 'Fourth action.' }
], (r, e) => {
  if (r.seed.turn !== 3) e.push('latest sequential turn was not restored');
  if (r.trace.restoration.minimal_save_valid_blocks_in_history !== 3) e.push('expected three valid records');
  if (r.trace.restoration.minimal_save_sequence_mismatches !== 0) e.push('valid 1-2-3 sequence was flagged');
  if (r.trace.restoration.minimal_save_expected_next_turn !== 4) e.push('next expected turn should be 4');
});

add('repeated or skipped counters are accepted as records but flagged diagnostically', [
  { is_bot: true, message: greeting },
  { is_bot: false, message: 'First action.' },
  { is_bot: true, message: block(1) },
  { is_bot: false, message: 'Second action.' },
  { is_bot: true, message: block(1) },
  { is_bot: false, message: 'Third action.' },
  { is_bot: true, message: block(4) },
  { is_bot: false, message: 'Fourth action.' }
], (r, e) => {
  if (r.seed.turn !== 4) e.push('latest structurally valid turn was not restored');
  if (r.trace.restoration.minimal_save_sequence_mismatches !== 2) e.push('repeat/skip sequence mismatch count incorrect');
  const details = r.trace.restoration.minimal_save_sequence_mismatch_details;
  if (details.length !== 2 || details[0].expected_turn !== 2 || details[0].observed_turn !== 1 ||
      details[1].expected_turn !== 2 || details[1].observed_turn !== 4) {
    e.push('sequence mismatch details incorrect');
  }
});

console.log(JSON.stringify({
  total: cases.length,
  passed: cases.filter(function (item) { return item.pass; }).length,
  failed: cases.filter(function (item) { return !item.pass; }).length,
  cases
}, null, 2));
if (cases.some(function (item) { return !item.pass; })) process.exit(1);
