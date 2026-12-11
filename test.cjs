const {test}=require('node:test'),a=require('node:assert/strict'),{zones,parseArea,feed,crop,bounded}=require('./core.cjs'),{maps,names}=require('./maps.js');
const line='2026/12/08 12:00:00 9 aa [DEBUG Client 86] Generating level 20 area "G2_8" with seed 472';
test('engine ignores unrelated lines and does not interpret a seed as layout',()=>{a.equal(parseArea(line),'g2_8');a.equal(parseArea('trade message with G2_8'),null);});
test('split lines and CRLF are safe',()=>{const st={rest:''};a.deepEqual(feed(st,line.slice(0,84)),[]);a.deepEqual(feed(st,line.slice(84)+'\r\n'+line+'\n'),['g2_8','g2_8']);});
test('partial line cap; malformed area rejected',()=>{const st={rest:''};a.deepEqual(feed(st,'a'.repeat(9000)),[]);a.equal(st.rest.length,4096);a.equal(parseArea('Generating level 1 area "<script>" with seed 9'),null);});
test('4 acts, 66 known areas, 154 unique steps, matching localized area labels',()=>{a.equal(zones.length,66);a.equal(new Set(zones.flatMap(z=>z.steps.map(s=>s.id))).size,154);for(let i=0;i<4;i++)a.equal(names[i].length,zones.filter(z=>z.act===i+1).length);});
test('every original schematic refers to a known area and valid plotting bounds',()=>{a.equal(Object.keys(maps).length,21);for(const [id,m] of Object.entries(maps)){a.ok(zones.find(z=>z.id===id));for(const [x,y,label] of m.points)a.ok(x>=0&&x<=290&&y>=0&&y<=138&&label);}});
test('geometry clamps within monitor including a monitor with a negative origin',()=>{a.deepEqual(crop({x:-2600,y:999,width:350,height:500},{x:-1920,y:0,width:1920,height:1080}),{x:-1920,y:580,width:350,height:500});a.equal(bounded(999,25,100,90),100);a.equal(bounded(NaN,25,100,90),90);});
const {defaults,presets,normalizeKeys,normalizePrefs,anchored}=require('./preferences.cjs');
test('settings migrate from v0.1 without clearing appearance, and normalize invalid values',()=>{const p=normalizePrefs({mode:'compact',opacity:58,scale:1000,content:{map:false,rewards:'bad'},keys:{lock:'!'}});a.equal(p.opacity,58);a.equal(p.mode,'compact');a.equal(p.scale,130);a.equal(p.content.map,false);a.equal(p.content.rewards,true);a.deepEqual(p.keys,defaults.keys);});
test('shortcut collisions and invalid key formatting rejected',()=>{a.equal(normalizeKeys({...defaults.keys,hide:'T'}),null);a.equal(normalizeKeys({...defaults.keys,lock:'TT'}),null);a.equal(normalizeKeys({...defaults.keys,lock:'J'}).lock,'J');});
test('placement anchors handle a secondary display negative origin',()=>{const area={x:-1600,y:-80,width:1600,height:900};const b={x:2,y:2,width:400,height:400};a.deepEqual(anchored(area,b,'bottom-right'),{x:-418,y:402,width:400,height:400});});
test('presets keep reward mode independent of general tasks',()=>{a.equal(presets.rewards.content.rewards,true);a.equal(presets.rewards.content.objectives,false);a.equal(presets.minimal.mode,'bar');});
const {chooseMilestone,parseLevel}=require('./build-guide.cjs');
test('level recommendations follow level, fall back to the current act',()=>{a.match(chooseMilestone(10,4).title,/첫 보스/);a.match(chooseMilestone(29,1).title,/덫 보조 젬/);a.match(chooseMilestone(null,4).title,/후반/);for(let i=1;i<=100;i++)a.ok(chooseMilestone(i,1));});
test('level event parser rejects chat, unsupported lines and impossible levels',()=>{a.deepEqual(parseLevel('[INFO Client 12] : TestShadow (Shadow) is now level 29'),{name:'TestShadow',level:29});a.equal(parseLevel('[INFO Client 12] #Someone: TestShadow (Shadow) is now level 29'),null);a.equal(parseLevel('[INFO Client 12] : TestShadow (Shadow) is now level 101'),null);});
const {validateProfile}=require('./generate-starter.cjs'),profile=require('./starter-profile.json');
test('creator build release gates reject unsupported claims and disconnected milestone ranges',()=>{a.equal(validateProfile(profile).status,'creator-draft');a.throws(()=>validateProfile({...profile,status:'released'}),/Native import/);const malformed=structuredClone(profile);malformed.milestones[2].from++;a.throws(()=>validateProfile(malformed));});
test('native preview payload equals current shared profile',()=>{const fs=require('fs');a.deepEqual(JSON.parse(fs.readFileSync('Nyanghyun-Shadow-Trap-1.0-preview.build','utf8')),profile.build);});
const {parseNative,toCard}=require('./native-build.cjs');
test('native HUD treats absent files as no card, and only displays current-level rows',()=>{
 const d=parseNative(JSON.stringify({name:'Test Shadow',skills:[{id:'Metadata/Items/Gems/SkillGemShroud',additional_text:'위치 조정',level_interval:[10,21]}],inventory_slots:[{inventory_id:'Boots',level_interval:[1,100],additional_text:'이동속도'}]}));
 a.equal(toCard(null,14),null);a.deepEqual(toCard(d,null).items,['장비 · 신발 · 이동속도']);a.equal(toCard(d,17).items.length,2);a.equal(toCard(d,25).items.length,1);a.match(toCard(d,2).next,/Lv. 10/);
});
test('native parser rejects a fake export and bad level intervals, accepts the shipped preview',()=>{
 a.throws(()=>parseNative('{"name":"arbitrary document"}'));a.throws(()=>parseNative('{'));
 const d=parseNative('{"name":"Build","skills":[{"id":"Example","level_interval":[20,12]}]}');a.equal(d.goals.length,0);
 const fs=require('node:fs');a.ok(parseNative(fs.readFileSync('Nyanghyun-Shadow-Trap-1.0-preview.build','utf8')).goals.length>=6);
});
test('documented build rows: passives-only exports, gem strings, support gems and zero-based level range',()=>{
 const d=parseNative(JSON.stringify({name:'Test documented format',passives:['melee17'],skills:['Metadata/Items/Gems/SkillGemEarthquake',{id:'Metadata/Items/Gems/SkillGemBoneshatter',level_interval:[0,100],additional_text:'<b>{Before}',support_skills:['Metadata/Items/Gems/SupportGemFastForward']}],inventory_slots:[{inventory_id:'Ring',unique_name:"Kalandra's Touch",level_interval:[1,100]}]}));
 const c=toCard(d,20);a.match(c.items.join(' '),/Earthquake/);a.match(c.items.join(' '),/Before \/ 보조: Fast Forward/);a.match(c.items.join(' '),/Kalandra/);a.equal(parseNative('{"name":"Tree","passives":["melee17"]}').goals.length,0);
});
const {createScanner,plannerPath}=require('./planner-discovery.cjs');
test('read-only discovery resolves redirected Documents and ignores malformed and symlink files',()=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),d=fs.mkdtempSync(path.join(os.tmpdir(),'redirected documents '));const scan=createScanner();
 try{
 const folder=plannerPath(d);a.equal(scan(folder).state,'missing');fs.mkdirSync(folder,{recursive:true});a.equal(scan(folder).state,'empty');
 fs.writeFileSync(path.join(d,'external.build'),'{"name":"Forbidden neighbor","skills":[]}');fs.symlinkSync(path.join(d,'external.build'),path.join(folder,'alias.build'));
 fs.writeFileSync(path.join(folder,'malformed.build'),'{bad');
 fs.writeFileSync(path.join(folder,'One.BUILD'),'{"name":"One","skills":[]}');a.equal(scan(folder).state,'one');a.equal(scan(folder).choices[0].filename,'One.BUILD');
 fs.writeFileSync(path.join(folder,'Two.build'),'{"name":"Two","passives":[]}');a.equal(scan(folder).state,'many');
 fs.unlinkSync(path.join(folder,'One.BUILD'));a.equal(scan(folder).choices[0].data.title,'Two');
 } finally{fs.rmSync(d,{recursive:true,force:true});}
});

test('published prelaunch source switches from dagger + traps to Concussive Trap without inventing native IDs',()=>{
 const start=chooseMilestone(5,1), transition=chooseMilestone(6,1);
 a.match(start.items.join(' '),/맹독 타격/);
 a.match(transition.items.join(' '),/동결의 덫.*뇌진탕 덫/);
 a.deepEqual(profile.build.skills.map(x=>x.id),['Metadata/Items/Gems/SkillGemShroud']);
 a.equal(profile.build.ascendancy,undefined);a.equal(profile.build.passives,undefined);
 a.match(toCard(parseNative(JSON.stringify(profile.build)),6).items.join(' '),/뇌진탕 덫/);
 const steps=zones.flatMap(z=>z.steps);
 a.match(steps.find(s=>s.id==='shadow-a1-12').description,/치료한 뒤 렌리/);
 a.match(steps.find(s=>s.id==='ko-shadow-a4-39').description,/4장에서 종료/);
});

test('Mobalytics URL accepts only public PoE2 guide paths with trusted HTTPS host',()=>{
 const {mobaURL}=require('./build-bundle.cjs');
 a.equal(mobaURL('https://mobalytics.gg/ko/poe-2/builds/traps?x=1#equipment'),'https://mobalytics.gg/ko/poe-2/builds/traps');
 for(const url of ['http://mobalytics.gg/poe-2/builds/a','https://mobalytics.gg.evil.example/poe-2/builds/a','https://a@mobalytics.gg/poe-2/builds/a','file:///tmp/page','https://mobalytics.gg/redirect'])a.equal(mobaURL(url),null);
});
test('bundle chooses exactly one current range and honors explicit override',()=>{
 const {variantRange,selectVariant,parseBundle}=require('./build-bundle.cjs');
 const rows=['lvl 1-5','lvl  6-14','lv. 15-30','level 31–51','lvl 52+'].map(name=>({name,range:variantRange(name)}));
 for(const [lv,n] of [[1,0],[5,0],[6,1],[14,1],[15,2],[30,2],[31,3],[51,3],[52,4],[100,4]])a.equal(selectVariant(rows,lv),rows[n]);
 a.equal(selectVariant(rows,32,0),rows[0]);a.equal(selectVariant([rows[0],rows[0]],1),null);
 a.throws(()=>parseBundle(Buffer.alloc(40)));
});
