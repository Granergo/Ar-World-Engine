const fs = require('fs');
const vm = require('vm');
const script = fs.readFileSync(__dirname + '/../script/AR_World_Engine_Advanced_Script.js', 'utf8');
const cases = [
  ['forest_shape', 'You awaken in the forest, where a mysterious shape moves between the trees.', 'Forest', false],
  ['steppe_grass', 'You wake on the Steppe as something shifts in the grass.', 'Steppe', false],
  ['urban_collision', 'After a collision in the city, you wake beside someone holding a blue stone.', 'City', false],
  ['desert_refuge', 'You awaken at a desert refuge beside a woman who speaks Human Language.', 'Desert', false],
  ['map_girl', 'You fall and land on a girl carrying a map and wooden sword; she wears a blue speech stone.', 'unknown', false],
  ['urban_cat_girl', 'You awaken in a city beside a cat-eared girl holding a blue stone.', 'City', false],
  ['hillside_girl', 'You collide with a teenage girl on a hillside; she had sneaked out.', 'Hillside', false],
  ['steppe_corridor', 'In a modern metropolis, you follow a strange girl through an impossible corridor into the Steppe; the corridor vanishes.', 'Steppe', true]
];
const results=[];
for (const [id, first_message, expectedRegion, shouldHaveGirl] of cases) {
  const context = { character: { name: 'Ar', personality: 'base personality', scenario: 'base scenario', first_message }, chat: { last_message: 'I look around.', message_count: 1, last_messages: [{is_bot:true,is_user:false,message:first_message},{is_bot:false,is_user:true,message:'I look around.'}] } };
  vm.runInNewContext(script, { context, console: { log() {} }, Math, JSON, Object, Array, String, Number, RegExp, Date, parseInt, parseFloat, isNaN, isFinite }, { timeout: 10000 });
  const text = context.character.scenario;
  const blocks=[...text.matchAll(/\[AR_STATE_JSON\]\s*([\s\S]*?)\s*\[\/AR_STATE_JSON\]/g)];
  let state=null;
  for (let i=blocks.length-1;i>=0;i--) { try { state=JSON.parse(blocks[i][1]); break; } catch {} }
  const loreMatch=text.match(/\[AR RECURSIVELY ACTIVATED LORE\]([\s\S]*?)\[\/AR RECURSIVELY ACTIVATED LORE\]/);
  const loreChars=loreMatch?loreMatch[1].length:0;
  const hasGirl=!!(state&&state.npcs.some(n=>n.npc_id==='opening-steppe-girl'));
  const ok=!!state&&state.world.current_region===expectedRegion&&hasGirl===shouldHaveGirl&&loreChars<=16000&&blocks.length===1;
  results.push({opening:id,pass:ok,region:state&&state.world.current_region,expectedRegion,hasOpeningGirl:hasGirl,expectedGirl:shouldHaveGirl,loreChars,stateBlocks:blocks.length,scenarioChars:text.length});
}
console.log(JSON.stringify({total:results.length,passed:results.filter(x=>x.pass).length,failed:results.filter(x=>!x.pass).length,results},null,2));
if(results.some(x=>!x.pass)) process.exit(1);