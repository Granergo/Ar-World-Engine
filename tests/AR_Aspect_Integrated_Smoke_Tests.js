const fs = require('fs');
const path = require('path');
const vm = require('vm');
const script = fs.readFileSync(path.join(__dirname, '..', 'script', 'AR_World_Engine_Advanced_Script.js'), 'utf8');
if (!script.includes('MANDATORY SAVE CONTRACT') || !script.includes('FINAL OUTPUT REQUIREMENT')) throw new Error('state output contract missing');
const cases = [];
function runCase(name, opts = {}) {
  const { message = '', state, priorStates = [], messageCount = 50, expect = [], forbid = [], checkState, first_message = '' } = opts;
  const messages = [];
  for (const prior of priorStates) messages.push({is_bot:true,is_user:false,message:`[AR_STATE_JSON]\n${JSON.stringify(prior)}\n[/AR_STATE_JSON]`});
  if (message) messages.push({is_bot:false,is_user:true,message});
  if (state !== undefined) messages.push({is_bot:true,is_user:false,message:`[AR_STATE_JSON]\n${JSON.stringify(state)}\n[/AR_STATE_JSON]`});
  const ctx = { character: { scenario: 'BASE_SCENARIO', first_message }, chat: { last_message: message, message_count: messageCount, last_messages: messages } };
  const sandbox = {context:ctx, Math, JSON, Object, Array, String, Number, RegExp, Date, console};
  try {
    vm.runInNewContext(script, sandbox, {timeout:5000});
    const result = ctx.character.scenario;
    const errors = [];
    for (const p of expect) if (!result.includes(p)) errors.push(`missing: ${p}`);
    for (const p of forbid) if (result.includes(p)) errors.push(`unexpected: ${p}`);
    const match = result.match(/\[AR_STATE_JSON\]\s*([\s\S]*?)\s*\[\/AR_STATE_JSON\]/);
    if (!match) errors.push('missing AR_STATE_JSON block');
    let outState;
    if (match) {
      try { outState = JSON.parse(match[1]); }
      catch (e) { errors.push('invalid JSON state: '+e.message); }
    }
    if (checkState && outState) {
      try { checkState(outState, errors); } catch(e) { errors.push('state assertion crashed: '+e.message); }
    }
    cases.push({name,pass:errors.length===0,errors});
  } catch(e) { cases.push({name,pass:false,errors:['script error: '+e.stack]}); }
}
const baseWorld={current_region:'Steppe',current_settlement_type:'Distant Village',current_settlement_name:'',current_exact_location:'workshop',time_state:'morning',weather_state:'clear',day_count:1,ongoing_events:[],active_factions:[],world_flags:[]};
const base={version:'old-v1',world:baseWorld,scene:{current_speaker:'unknown',current_listener:'player',active_speakers:[],nearby_npcs:[],immediate_threats:[],current_goal:'unknown',unresolved_events:[]},npcs:[]};
runCase('Opening scenario initializes the Secret Aspect girl', {
  message:'The girl waits by the Steppe-side corridor exit.',
  first_message:'In a modern metropolis, you follow a strange girl through an impossible corridor into the Steppe; it vanishes.',
  checkState:(s,e)=>{
    if(s.world.current_region!=='Steppe') e.push('initial region must be Steppe');
    const n=s.npcs.find(n=>n.npc_id==='opening-steppe-girl');
    if(!n) e.push('opening girl missing from initial state');
    else {
      if(n.aspect_state.type!=='secret') e.push('opening girl Secret Aspect not seeded');
      if(n.aspect_state.awakening!=='awakened') e.push('opening girl must have awakened Secret Aspect');
      if(n.aspect_state.disclosure!=='hidden') e.push('opening girl Aspect should be hidden in narration');
      if(!String(n.aspect_state.player_knowledge).includes('unaware')) e.push('player knowledge not set to unaware');
      if(n.aspect_state.mark.exists!=='yes') e.push('Secret Aspect mark not recorded');
    }
  },
  expect:['OPENING GIRL:','[AR LORE: Secret Aspect |','[AR LORE: Hidden Aspect State for NPCs |']
});
runCase('Unknown new NPC is not assigned a random Aspect', {
  message:'A newly arrived spirit repairs a wooden stool in the workshop.', state:base,
  forbid:['[AR LORE: Elemental Aspect |','[AR LORE: Secret Aspect |','[AR LORE: Soul Aspect |','[AR LORE: Fate Aspect |'],
  expect:['New NPCs begin with unknown type']
});
runCase('Awakened elemental owner loads power lore during mundane work', {
  message:'Nera uses the earth current to work the soil for the kitchen garden.',
  state:{...base,npcs:[{npc_id:'npc-1',name:'Nera',current_region:'Steppe',current_location:'farm',aspect_state:{type:'elemental',ownership:'confirmed',awakening:'awakened',disclosure:'public',spectrum:'earth + water',mastery:'experienced',forest_bond_state:'weakened'}}]},
  expect:['[AR LORE: Elemental Aspect |','[AR LORE: Aspect Development and the Third Hand |','[AR LORE: Aspect in Everyday Life and Regional Norms |','[AR LORE: Aspect Use, Soul Energy, and Forest Bond |'],
  forbid:['[AR LORE: Soul Aspect |','[AR LORE: Fate Aspect |']
});
runCase('Unawakened likely type remains suspicion and cannot actively use powers', {
  message:'The unawakened spirit attempts to move a pile of soil using the Aspect.',
  state:{...base,npcs:[{npc_id:'npc-2',name:'Nera',aspect_state:{type:'elemental',ownership:'confirmed',awakening:'unawakened',disclosure:'hidden'}}]},
  expect:['[AR LORE: Aspect Awakening |','Only an awakened Aspect may be used'],
  forbid:['[AR LORE: Elemental Aspect |','[AR LORE: Secret Aspect |','[AR LORE: Soul Aspect |','[AR LORE: Fate Aspect |'],
  checkState:(s,e)=>{const n=s.npcs.find(n=>n.npc_id==='npc-2');if(n){if(n.aspect_state.type!=='unknown')e.push('pre-awakening type was treated as confirmed');if(n.aspect_state.suspected_type!=='elemental')e.push('likely type was not preserved as suspicion');if(n.aspect_state.awakening!=='unawakened')e.push('awakening stage changed');}}
});
runCase('Secret Aspect user loads existing-rift access and language', {
  message:'The girl opens the already existing rift and steps through.',
  state:{...base,npcs:[{npc_id:'girl-1',name:'Girl',aspect_state:{type:'secret',ownership:'confirmed',awakening:'awakened',disclosure:'hidden',mastery:'experienced'}}]},
  expect:['[AR LORE: Secret Aspect |','[AR LORE: Secret Aspect Corridor Access |','open access to a corridor/rift that already exists','[AR LORE: Secret Aspect Owner Language |','[AR LORE: Secret Aspect Society |'],
});
runCase('Soul Aspect loads artifacts and qualitative consequences', {
  message:'The healer draws soul energy from a patient to restore a damaged soul.',
  state:{...base,npcs:[{npc_id:'soul-1',name:'Healer',aspect_state:{type:'soul',ownership:'confirmed',awakening:'awakened',disclosure:'public',mastery:'experienced'}}]},
  expect:['[AR LORE: Soul Aspect |','[AR LORE: Soul Aspect Artifacts and Forest Rebalancing |','[AR LORE: Aspect Use, Soul Energy, and Forest Bond |','Ordinary overuse first leads to loss of consciousness'],
  forbid:['[AR LORE: Elemental Aspect |']
});
runCase('Fate awakening moves owner irreversibly off the ordinary time axis', {
  message:'The Fate Aspect awakens in the spirit.',
  state:{...base,scene:{current_speaker:'EternalCandidate',current_listener:'player',active_speakers:['EternalCandidate'],nearby_npcs:['EternalCandidate'],immediate_threats:[]},npcs:[{npc_id:'fate-1',name:'EternalCandidate',current_region:'Steppe',current_location:'square',aspect_state:{type:'fate',ownership:'confirmed',awakening:'awakened',disclosure:'hidden',fate_axis_status:'time_axis',temporal_presence:'present'}}]},
  expect:['[AR LORE: Fate Aspect |','[AR LORE: Fate Axis and Eternity Mechanics |','FATE AXIS:'],
  checkState:(s,e)=>{
    const n=s.npcs.find(n=>n.npc_id==='fate-1');
    if(!n) return e.push('fate owner state missing');
    if(n.current_location!=='Eternity Axis; cannot return to the ordinary time axis') e.push('fate owner did not move to Eternity Axis');
    if(n.aspect_state.fate_axis_status!=='eternity_axis') e.push('fate axis status not irreversible');
    if(n.aspect_state.temporal_presence!=='absent') e.push('fate owner still marked present');
    if(s.scene.active_speakers.includes('EternalCandidate')) e.push('fate owner remains active speaker');
    if(s.scene.nearby_npcs.includes('EternalCandidate')) e.push('fate owner remains nearby NPC');
    if(n.aspect_state.mark.exists!=='no') e.push('Fate Aspect must not have a scar');
  }
});
runCase('Current ordinary text gates for Fate Aspect remain in lore data', {
  message:'The Fate Aspect is spoken of in a village.', state:base, messageCount:10,
  forbid:['[AR LORE: Fate Aspect |','[AR LORE: Fate Axis and Eternity Mechanics |']
});
runCase('Remote regions anchor guild and daily-use rules', {
  message:'A worker finishes the evening shift.', state:{...base,npcs:[]},
  expect:['[AR LORE: Aspect in Everyday Life and Regional Norms |','[AR LORE: Aspect Guild Network |','[AR LORE: Aspect Distribution and Rarity |']
});
runCase('Unawakened Fate candidate gets ambiguous signs, not restricted Fate mechanics', {
  message:'The unawakened spirit feels inexplicably guided toward the same road.',
  state:{...base,npcs:[{npc_id:'future-fate',name:'Quiet Spirit',aspect_state:{type:'fate',ownership:'confirmed',awakening:'unawakened',disclosure:'hidden',latent_signs:['ambiguous guidance'],fate_axis_status:'time_axis',temporal_presence:'present'}}]},
  expect:['[AR LORE: Ambiguous Guidance Before Awakening |'],
  forbid:['[AR LORE: Fate Aspect |','[AR LORE: Fate Axis and Eternity Mechanics |'],
  checkState:(s,e)=>{const n=s.npcs.find(n=>n.npc_id==='future-fate');if(n){if(n.aspect_state.type!=='unknown')e.push('Fate type should remain unassigned until awakening');if(n.aspect_state.suspected_type!=='fate')e.push('Fate suspicion not preserved');if(n.current_location==='Eternity Axis; cannot return to the ordinary time axis')e.push('unawakened candidate wrongly moved to Eternity');}}
});
runCase('Mark is permanent for awakened elemental owner and glow remains conditional', {
  message:'The spirit cooks dinner with a little controlled flame.',
  state:{...base,npcs:[{npc_id:'flame-1',name:'Cook',aspect_state:{type:'elemental',ownership:'confirmed',awakening:'awakened',disclosure:'public',spectrum:'fire',mastery:'novice',mark:{exists:'yes',visibility:'usually visible',glowing:'yes',glow_intensity:'subtle'}}}]},
  checkState:(s,e)=>{const n=s.npcs.find(n=>n.npc_id==='flame-1'); if(n&&n.aspect_state.mark.exists!=='yes')e.push('permanent mark lost'); if(n&&n.aspect_state.mark.glowing!=='yes')e.push('mark glow observation lost');}
});
runCase('Different NPCs keep separate Aspect states', {
  message:'Two spirits work side by side.',
  state:{...base,npcs:[{npc_id:'earth-1',name:'A',aspect_state:{type:'elemental',ownership:'confirmed',awakening:'awakened',spectrum:'earth',disclosure:'public'}},{npc_id:'secret-1',name:'B',aspect_state:{type:'secret',ownership:'confirmed',awakening:'awakened',disclosure:'hidden'}}]},
  expect:['[AR LORE: Elemental Aspect |','[AR LORE: Secret Aspect |'],
  checkState:(s,e)=>{const a=s.npcs.find(n=>n.npc_id==='earth-1'),b=s.npcs.find(n=>n.npc_id==='secret-1');if(a&&a.aspect_state.type!=='elemental')e.push('NPC A aspect changed');if(b&&b.aspect_state.type!=='secret')e.push('NPC B aspect changed');}
});
runCase('Aspect-use rules specify no numeric costs and bond loss is irreversible', {
  message:'The spirit uses the Aspect again despite exhaustion.',
  state:{...base,npcs:[{npc_id:'earth-2',name:'Tara',aspect_state:{type:'elemental',ownership:'confirmed',awakening:'awakened',disclosure:'public'}}]},
  expect:['Use qualitative energy costs, never invented numbers','bond loss is irreversible','Ordinary overuse first leads to loss of consciousness']
});
runCase('Legacy state version is migrated rather than discarded', {
  message:'A spirit rests after work.', state:{...base,version:'AR_STATE_1_OLD',npcs:[]},
  checkState:(s,e)=>{if(s.version!=='AR_STATE_1_ASPECT_V13_3_1_COMPACT')e.push('state version not migrated');if(s.npcs.length!==0)e.push('legacy empty NPC list was replaced by opening defaults');}
});
runCase('Irreversible Forest-bond loss survives a later contradictory state block', {
  message:'The spirit returns home.',
  priorStates:[{...base,version:'old-v1',npcs:[{npc_id:'bond-1',name:'Mira',aspect_state:{type:'elemental',ownership:'confirmed',awakening:'awakened',forest_bond_state:'irreversibly_lost',mark:{exists:'yes'}}}]}],
  state:{...base,version:'old-v1',npcs:[{npc_id:'bond-1',name:'Mira',aspect_state:{type:'elemental',ownership:'confirmed',awakening:'awakened',forest_bond_state:'intact',mark:{exists:'yes'}}}]},
  checkState:(s,e)=>{const n=s.npcs.find(n=>n.npc_id==='bond-1');if(n&&n.aspect_state.forest_bond_state!=='irreversibly_lost')e.push('irreversible Forest bond loss was restored');}
});
runCase('A destroyed soul remains absent from ordinary scene participation', {
  message:'The group continues walking.',
  state:{...base,scene:{...base.scene,current_speaker:'Ash',current_listener:'player',active_speakers:['Ash'],nearby_npcs:['Ash'],immediate_threats:[]},npcs:[{npc_id:'ash-1',name:'Ash',soul_status:'destroyed',aspect_state:{type:'soul',ownership:'confirmed',awakening:'awakened'}}]},
  checkState:(s,e)=>{const n=s.npcs.find(n=>n.npc_id==='ash-1');if(n&&n.last_seen.indexOf('permanently destroyed')<0)e.push('destroyed-soul state not recorded');if(s.scene.active_speakers.includes('Ash'))e.push('destroyed soul remains active speaker');if(s.scene.nearby_npcs.includes('Ash'))e.push('destroyed soul remains nearby');}
});
runCase('Unknown awakening stage cannot promote a guessed type to true type', {
  message:'The spirit feels a strange pull toward a lantern flame.',
  state:{...base,npcs:[{npc_id:'latent-fire',name:'Lantern Spirit',aspect_state:{type:'fire',ownership:'confirmed',awakening:'unknown'}}]},
  checkState:(s,e)=>{const n=s.npcs.find(n=>n.npc_id==='latent-fire');if(n){if(n.aspect_state.type!=='unknown')e.push('type confirmed before awakening');if(n.aspect_state.suspected_type!=='fire')e.push('specific clue was lost from suspected_type');if(n.aspect_state.awakening!=='unknown')e.push('unknown stage was converted to a real stage');}}
});
runCase('A previously awakened Fate owner cannot be restored to ordinary Ar by a later bad ledger', {
  message:'A witness looks toward the empty square.',
  priorStates:[{...base,npcs:[{npc_id:'eternal-1',name:'Once-Here',current_region:'Steppe',current_location:'square',aspect_state:{type:'fate',ownership:'confirmed',awakening:'awakened',fate_axis_status:'eternity_axis',temporal_presence:'absent',mark:{exists:'no'}}}]}],
  state:{...base,scene:{...base.scene,current_speaker:'Once-Here',current_listener:'player',active_speakers:['Once-Here'],nearby_npcs:['Once-Here'],immediate_threats:[]},npcs:[{npc_id:'eternal-1',name:'Once-Here',current_region:'Steppe',current_location:'square',aspect_state:{type:'unknown',ownership:'unknown',awakening:'unawakened',fate_axis_status:'time_axis',temporal_presence:'present'}}]},
  checkState:(s,e)=>{const n=s.npcs.find(n=>n.npc_id==='eternal-1');if(n){if(n.aspect_state.type!=='fate'||n.aspect_state.awakening!=='awakened')e.push('Fate awakening was reset');if(n.current_region!=='Eternity Axis')e.push('Fate owner returned to ordinary region');if(s.scene.active_speakers.includes('Once-Here'))e.push('Fate owner returned to active speakers');}}
});
runCase('A rebirth-cycle soul is not an active scene participant', {
  message:'The villagers continue their work.',
  state:{...base,scene:{...base.scene,current_speaker:'Mira',current_listener:'player',active_speakers:['Mira'],nearby_npcs:['Mira'],immediate_threats:[]},npcs:[{npc_id:'mira-dead',name:'Mira',soul_status:'rebirth_cycle',aspect_state:{type:'elemental',awakening:'awakened'}}]},
  checkState:(s,e)=>{const n=s.npcs.find(n=>n.npc_id==='mira-dead');if(n&&n.last_seen.indexOf('rebirth cycle')<0)e.push('rebirth cycle not recorded');if(s.scene.active_speakers.includes('Mira'))e.push('rebirth-cycle soul remained active speaker');if(s.scene.nearby_npcs.includes('Mira'))e.push('rebirth-cycle soul remained nearby');}
});
runCase('Permanent Aspect mark and recorded growth do not shrink between turns', {
  message:'The spirit quietly continues working.',
  priorStates:[{...base,npcs:[{npc_id:'marked-1',name:'Rhu',aspect_state:{type:'elemental',ownership:'confirmed',awakening:'awakened',mark:{exists:'yes',size:'enlarged after severe use',appearance:'permanent elemental scar',colour:'established spectrum hue',growth_history:['enlarged after severe overuse']}}}]}],
  state:{...base,npcs:[{npc_id:'marked-1',name:'Rhu',aspect_state:{type:'elemental',ownership:'confirmed',awakening:'awakened',mark:{exists:'yes',size:'small',appearance:'unknown',colour:'unknown',growth_history:[]}}}]},
  checkState:(s,e)=>{const n=s.npcs.find(n=>n.npc_id==='marked-1');if(n){if(n.aspect_state.mark.exists!=='yes')e.push('permanent mark disappeared');if(n.aspect_state.mark.size!=='enlarged after severe use')e.push('mark enlargement was forgotten');if(!n.aspect_state.mark.growth_history.includes('enlarged after severe overuse'))e.push('mark growth history was lost');if(n.aspect_state.mark.colour!=='established spectrum hue')e.push('stable mark colour was lost');}}
});
const failed=cases.filter(x=>!x.pass);
console.log(JSON.stringify({total:cases.length,passed:cases.length-failed.length,failed:failed.length,cases},null,2));
process.exit(failed.length?1:0);