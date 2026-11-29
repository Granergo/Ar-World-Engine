const fs = require('fs');
const vm = require('vm');
const probe = fs.readFileSync(__dirname + '/../diagnostics/AR_API_Diagnostic_Probe.js', 'utf8');

const openings = [
  ['forest_shape', 'You wake in a forest. A mysterious shape moves between the trees.'],
  ['steppe_grass', 'You wake on the steppe as something shifts in the grass.'],
  ['urban_collision', 'After a collision in the city, you wake beside someone holding a blue stone.'],
  ['desert_refuge', 'You awaken in a desert refuge beside a woman who speaks Human Language.'],
  ['map_girl', 'You fall and land on a girl holding a map and wooden sword.'],
  ['urban_cat_girl', 'A cat-eared girl is standing beside you in the city.'],
  ['hillside_girl', 'On a hillside, a teenage girl who sneaked out notices you.'],
  ['steppe_corridor', 'You follow a strange girl through an impossible corridor from a metropolis into the Steppe.']
];

const results = [];
for (const [expected, greeting] of openings) {
  const logs = [];
  const state = { world: {}, scene: {}, npcs: [] };
  const messages = [
    { is_bot: true, date: '2026-11-29T10:00:00Z', message: greeting },
    { is_bot: false, date: '2026-11-29T10:01:00Z', message: 'Where am I?' },
    { is_bot: true, date: '2026-11-29T10:02:00Z', message: 'A reply [AR_STATE_JSON]' + JSON.stringify(state) + '[/AR_STATE_JSON]' }
  ];
  const context = {
    chat: { last_message: 'What happened?', last_messages: messages, message_count: 3, contextLength: 118272 },
    character: { name: 'Ar', chat_name: 'Ar', personality: '', scenario: '' }
  };
  const sandbox = { context, console: { log: (...args) => logs.push(args.join(' ')) }, JSON, Object, Array, String, Number, RegExp, Math };
  vm.runInNewContext(probe, sandbox, { timeout: 5000 });
  const line = logs.find(x => x.includes('REPORT:'));
  if (!line) throw new Error('No diagnostic report for ' + expected);
  const report = JSON.parse(line.slice(line.indexOf('REPORT:') + 7).trim());
  const actual = report.opening_detection.classified_opening;
  const stateCount = report.state_persistence.state_start_markers_found;
  if (actual !== expected) throw new Error(expected + ' detected as ' + actual);
  if (stateCount !== 1) throw new Error('State marker count mismatch for ' + expected);
  if (report.character.first_message_type !== 'undefined') throw new Error('Mock should test missing first_message property');
  results.push({ expected, actual, stateCount, pass: true });
}
console.log('AR API Diagnostic Probe smoke tests passed: ' + results.length + '/' + results.length);
console.log(JSON.stringify(results, null, 2));