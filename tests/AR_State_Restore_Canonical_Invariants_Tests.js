const fs = require('fs');
const path = require('path');
const vm = require('vm');
const script = fs.readFileSync(path.join(__dirname, '..', 'script', 'AR_World_Engine_Advanced_Script.js'), 'utf8');
const opening = 'In a modern metropolis, you follow a strange girl through an impossible corridor into the Steppe; the corridor vanishes.';
const baseWorld = {
  current_region:'Steppe',current_settlement_type:'none',current_settlement_name:'',
  current_exact_location:'Open steppe near sparse trees',time_state:'evening',
  weather_state:'windy, clear sky',day_count:1,ongoing_events:[],active_factions:[],
  world_flags:['opening_scenario_active','opening_id:corridor_arrival']
};
function makeState(npcs,flags) {
  return {version:'AR_STATE_1_ASPECT_V13_3_1_COMPACT',
    world:{...baseWorld,world_flags:flags||baseWorld.world_flags},
    scene:{current_speaker:'Lila',current_listener:'player',active_speakers:['lila_01'],
      nearby_npcs:['lila_01'],immediate_threats:[],current_goal:'guide player to settlement',unresolved_events:[]},
    npcs:npcs};
}
function run(name,state,options={}) {
  const messages=[{is_bot:true,is_user:false,message:opening}];
  if(state!==undefined) {
    messages.push({is_bot:false,is_user:true,message:'Where are we?'});
    if(options.prior) {
      const prior=makeState([{npc_id:'lila_01',name:'Lila',aspect_state:{
        type:'secret',ownership:'confirmed',awakening:'awakened',
        mark:{exists:'yes',size:'large after established growth',appearance:'permanent Secret Aspect mark',
          colour:'established Secret spectrum',growth_history:['mark enlarged after use']}
      }}],['opening_scenario_active','opening_id:corridor_arrival']);
      messages.push({is_bot:true,is_user:false,message:'[AR_STATE_JSON]\n'+JSON.stringify(prior)+'\n[/AR_STATE_JSON]'});
    }
    messages.push({is_bot:true,is_user:false,message:'[AR_STATE_JSON]\n'+JSON.stringify(state)+'\n[/AR_STATE_JSON]'});
    messages.push({is_bot:false,is_user:true,message:'Show me the way.'});
  } else {
    messages.push({is_bot:false,is_user:true,message:'Where are we?'});
  }
  const context={character:{scenario:'BASE_SCENARIO',first_message:options.first_message||''},
    chat:{last_message:'Show me the way.',message_count:messages.length,last_messages:messages}};
  vm.runInNewContext(script,{context,console:{log(){}},Math,JSON,Object,Array,String,Number,RegExp,Date,parseInt,parseFloat,isNaN,isFinite},{timeout:10000});
  const scenario=context.character.scenario;
  const match=scenario.match(/\[AR_STATE_JSON\]\s*([\s\S]*?)\s*\[\/AR_STATE_JSON\]/);
  if(!match) throw new Error(name+': injected state block not found');
  const parsed=JSON.parse(match[1]),errors=[];
  try { if(options.check) options.check(parsed,scenario,errors); }
  catch(e) { errors.push('assertion threw: '+e.message); }
  return {name,pass:errors.length===0,errors};
}
const cases=[];
cases.push(run('legacy corridor_arrival ID migrates to steppe_corridor',makeState([]),{
  check:(s,p,e)=>{
    if(!s.world.world_flags.includes('opening_id:steppe_corridor')) e.push('canonical opening flag missing');
    if(s.world.world_flags.includes('opening_id:corridor_arrival')) e.push('legacy opening flag remains');
    if(!s.npcs.some(n=>n.npc_id==='opening-steppe-girl')) e.push('seeded opening girl missing');
    if(!p.includes('OPENING GIRL:')) e.push('opening autonomy rules not enabled');
  }
}));
cases.push(run('invalid stored opening ID falls back to first assistant greeting',
  makeState([],['opening_scenario_active','opening_id:wrong_branch']),{
  check:(s,p,e)=>{
    if(s.world.current_region!=='Steppe') e.push('Steppe region was not recovered');
    if(!s.npcs.some(n=>n.npc_id==='opening-steppe-girl')) e.push('opening girl missing after fallback');
    if(!s.world.world_flags.includes('opening_id:steppe_corridor')) e.push('canonical fallback ID not persisted');
  }
}));
cases.push(run('Lila alias merges into canonical opening girl and restores immutable facts',
  makeState([{
    npc_id:'lila_01',name:'Lila',species:'spirit_humanoid',
    appearance:'girl with animal ears and a narrow tail',location:'open steppe near sparse trees',
    language_state:'spirit_only',player_language_understanding:'no',npc_language_understanding:'unknown',
    trust:5,familiarity:5,suspicion:0,fear:0,affection:0,
    known_information:['Lila offered to guide the human'],knowledge:['local steppe geography'],relationships:['initial caution toward the human'],
    status:'unknown',aspect_state:{type:'unknown',ownership:'unknown',awakening:'unknown',
      disclosure:'unknown',player_knowledge:'unknown',known_abilities:[],mark:{exists:'unknown'}}
  }]),{
  check:(s,p,e)=>{
    const n=s.npcs.find(x=>x.npc_id==='opening-steppe-girl');
    if(!n) return e.push('canonical NPC ID missing');
    if(s.npcs.filter(x=>x.name==='Lila').length!==1) e.push('duplicate Lila records');
    if(n.name!=='Lila') e.push('display name not retained');
    if(n.aspect_state.type!=='secret'||n.aspect_state.awakening!=='awakened'||n.aspect_state.ownership!=='confirmed') e.push('Secret Aspect canon lost');
    if(n.aspect_state.disclosure!=='hidden') e.push('hidden disclosure lost');
    if(n.aspect_state.mark.exists!=='yes') e.push('permanent mark lost');
    if(n.language_state!=='bilingual') e.push('bilingual state overwritten');
    if(!n.npc_language_understanding.includes('Human Language')) e.push('Human Language ability lost');
    if(!n.player_language_understanding.includes('understands')) e.push('player language understanding overwritten');
    if(!n.known_information.includes('local steppe geography')) e.push('legacy knowledge alias not migrated');
    if(!n.relationships.includes('initial caution toward the human')) e.push('relationship notes not retained');
    if(!n.known_information.includes('Lila offered to guide the human')) e.push('new knowledge not retained');
    if(!n.base_appearance.includes('animal ears')) e.push('legacy appearance alias not migrated');
    if(n.species!=='spirit_humanoid') e.push('species field was not retained');
    if(n.fear!==0) e.push('explicit fear value should remain zero');
    if(n.current_location==='unknown') e.push('legacy location alias not migrated');
    if(s.scene.active_speakers.includes('lila_01')) e.push('legacy scene ID remains');
    if(!s.scene.active_speakers.includes('opening-steppe-girl')) e.push('scene speaker ID not canonicalized');
    if(s.scene.current_speaker!=='opening-steppe-girl') e.push('current speaker ID not canonicalized');
    if(!s.scene.nearby_npcs.includes('opening-steppe-girl')) e.push('nearby NPC ID not canonicalized');
  }
}));
cases.push(run('empty generated NPC list cannot delete canonical opening character',makeState([]),{
  check:(s,p,e)=>{
    const n=s.npcs.find(x=>x.npc_id==='opening-steppe-girl');
    if(!n) e.push('canonical opening girl deleted');
    else if(n.aspect_state.type!=='secret'||n.aspect_state.awakening!=='awakened') e.push('canonical Aspect facts not preserved');
  }
}));
cases.push(run('partial Lila record cannot downgrade Aspect or language state',makeState([{
  id:'lila_01',name:'Lila',aspect_state:{type:'secret',awakening:'unawakened',ownership:'none'},
  language_state:'spirit_only',player_language_understanding:'no',npc_language_understanding:'unknown'
}]),{
  check:(s,p,e)=>{
    const n=s.npcs.find(x=>x.npc_id==='opening-steppe-girl');
    if(!n) return e.push('canonical NPC missing');
    if(n.aspect_state.type!=='secret'||n.aspect_state.awakening!=='awakened'||n.aspect_state.ownership!=='confirmed') e.push('partial record downgraded Aspect');
    if(n.language_state!=='bilingual') e.push('partial record downgraded bilingual state');
    if(n.fear!==65||n.suspicion!==15) e.push('missing generated metrics erased seeded starting values');
    if(n.aspect_state.mark.exists!=='yes') e.push('permanent mark missing');
  }
}));
cases.push(run('exact live JanitorAI legacy Lila ledger preserves canonical facts and migrates the output contract', {
  version:'AR_STATE_1_ASPECT_V13_2_COMPACT',
  world:{...baseWorld,current_exact_location:'Moving across open steppe',
    world_flags:['opening_scenario_active','opening_id:corridor_arrival']},
  scene:{current_speaker:'Lila',current_listener:'player',active_speakers:['Lila'],
    nearby_npcs:['Lila'],immediate_threats:[],current_goal:'travel to settlement',unresolved_events:[]},
  npcs:[{id:'lila_01',name:'Lila',species:'spirit_humanoid',
    appearance:'girl with animal ears and a narrow tail',
    knowledge:['local steppe geography','nature of corridors'],
    relationships:[],possessions:[],injuries:[],location:'steppe',status:'unawakened'}]
}, {
  check:(s,p,e)=>{
    const n=s.npcs.find(x=>x.npc_id==='opening-steppe-girl');
    if(!n) return e.push('legacy Lila record did not map to the canonical NPC');
    if(s.version!=='AR_STATE_1_ASPECT_V13_3_1_COMPACT') e.push('current state version not emitted');
    if(n.name!=='Lila') e.push('display name was not retained');
    if(n.species!=='spirit_humanoid') e.push('species was not retained');
    if(n.aspect_condition.indexOf('awakened Secret Aspect')<0) e.push('legacy top-level status overwrote canonical Aspect condition');
    if(n.aspect_state.type!=='secret'||n.aspect_state.awakening!=='awakened'||n.aspect_state.ownership!=='confirmed') e.push('canonical Secret Aspect facts were downgraded');
    if(n.aspect_state.disclosure!=='hidden'||n.aspect_state.mark.exists!=='yes') e.push('hidden disclosure or permanent mark was lost');
    if(n.language_state!=='bilingual'||!n.npc_language_understanding.includes('Human Language')) e.push('Human Language fluency was lost');
    if(!n.base_appearance.includes('animal ears')) e.push('legacy appearance was not migrated');
    if(n.current_location==='unknown') e.push('legacy location was not migrated');
    if(!n.known_information.includes('nature of corridors')) e.push('legacy knowledge was not migrated');
    if(s.scene.current_speaker!=='opening-steppe-girl') e.push('current speaker was not canonicalized');
    if(!s.scene.active_speakers.includes('opening-steppe-girl')) e.push('active speakers were not canonicalized');
    if(!s.scene.nearby_npcs.includes('opening-steppe-girl')) e.push('nearby NPCs were not canonicalized');
    if(!p.includes('npc_id exactly \\"opening-steppe-girl\\"')) e.push('canonical NPC ID output rule missing');
    if(!p.includes('current version in the injected state block')) e.push('current state version output rule missing');
  }
}));
cases.push(run('legacy alias mapping is scoped to the corridor opening',{
  version:'old',world:{...baseWorld,current_region:'City',world_flags:['opening_id:urban_cat_girl']},
  scene:{current_speaker:'Lila',current_listener:'player',active_speakers:[],nearby_npcs:[],
    immediate_threats:[],current_goal:'unknown',unresolved_events:[]},
  npcs:[{npc_id:'lila_01',name:'Lila',affection:12}]
},{
  check:(s,p,e)=>{
    const n=s.npcs.find(x=>x.npc_id==='lila_01');
    if(!n) e.push('unrelated NPC ID rewritten');
    if(n&&n.affection!==12) e.push('unrelated NPC state changed');
    if(s.npcs.some(x=>x.npc_id==='opening-steppe-girl')) e.push('corridor NPC leaked into another opening');
  }
}));
cases.push(run('missing affection defaults to neutral rather than maximum dislike',{
  version:'old',world:{...baseWorld,world_flags:['opening_id:urban_cat_girl']},
  scene:{current_speaker:'unknown',current_listener:'player',active_speakers:[],nearby_npcs:[],
    immediate_threats:[],current_goal:'unknown',unresolved_events:[]},
  npcs:[{npc_id:'neutral-1',name:'Neutral NPC'}]
},{
  check:(s,p,e)=>{
    const n=s.npcs.find(x=>x.npc_id==='neutral-1');
    if(!n) return e.push('test NPC missing');
    if(n.affection!==0) e.push('affection default is '+n.affection+', expected 0');
    if(n.trust!==0||n.familiarity!==0) e.push('other metrics not neutral');
  }
}));
cases.push(run('sticky Aspect history follows canonical NPC identity through old ID',{
  version:'old',world:{...baseWorld,world_flags:['opening_id:corridor_arrival']},
  scene:{current_speaker:'Lila',current_listener:'player',active_speakers:['lila_01'],nearby_npcs:['lila_01'],
    immediate_threats:[],current_goal:'unknown',unresolved_events:[]},
  npcs:[{npc_id:'lila_01',name:'Lila',aspect_state:{
    type:'unknown',awakening:'unknown',ownership:'unknown',mark:{exists:'unknown'}
  }}]
},{
  prior:true,
  check:(s,p,e)=>{
    const n=s.npcs.find(x=>x.npc_id==='opening-steppe-girl');
    if(!n) return e.push('canonical girl missing');
    if(n.aspect_state.type!=='secret'||n.aspect_state.awakening!=='awakened') e.push('sticky history lost seeded Aspect');
    if(n.aspect_state.mark.exists!=='yes') e.push('permanent mark missing');
    if(!n.aspect_state.mark.growth_history.includes('mark enlarged after use')) e.push('old mark growth history lost');
  }
}));
console.log(JSON.stringify({total:cases.length,passed:cases.filter(x=>x.pass).length,
  failed:cases.filter(x=>!x.pass).length,cases},null,2));
if(cases.some(x=>!x.pass)) process.exit(1);
