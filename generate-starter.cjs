const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const requiredSlots=new Set(['Weapon1','Weapon2','Helm','BodyArmour','Gloves','Boots','Ring','Ring2','Amulet','Belt']);
const at=(arr,k)=>arr.every(x=>x&&Object.hasOwn(x,k));
const text=x=>typeof x==='string'&&x.trim().length>0;
function validateProfile(p){
 assert.equal(p.schema,1);assert.equal(p.gameVersion,'1.0');assert.ok(['prelaunch','creator-draft','released'].includes(p.status));assert.ok(/^[\w.-]+$/.test(p.version));
 assert.equal(p.primaryCreator,'냥현이');assert.equal(p.creatorUrl,'https://www.youtube.com/channel/UC0MzYyOxKaTdR7dVZiAhdxA');
 assert.ok(Array.isArray(p.evidence));
 p.evidence.forEach(e=>{assert.ok(text(e.verifies));const u=new URL(e.url);assert.equal(u.protocol,'https:');assert.ok(['creator','ggg'].includes(e.kind));});
 if(p.status!=='prelaunch')assert.ok(p.evidence.some(e=>e.kind==='creator'),'A released creator claim needs a creator source');
 if(p.status==='released'){
  assert.ok(p.evidence.some(e=>e.kind==='ggg'),'Game data version needs official evidence');
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(p.inGameValidation?.date)&&text(p.inGameValidation?.result),'Native import must actually be checked before release');
  assert.ok(p.build.ascendancy||p.build.passive_nodes||p.build.passive_skill_tree||p.build.passive_skills,'Verified tree payload required; update this guard after checking the official schema');
 }
 assert.ok(p.milestones.length>=4);let next=1;
 for(const m of p.milestones){assert.equal(m.from,next); assert.ok(Number.isInteger(m.to)&&m.to>=m.from&&m.to<=100);assert.ok(text(m.title)&&text(m.next));assert.ok(Array.isArray(m.items)&&m.items.length>0&&m.items.every(text));next=m.to+1;}
 assert.equal(next,101);
 const b=p.build;
 assert.ok(text(b.name)&&text(b.author)&&text(b.description));
 assert.ok(Array.isArray(b.skills)&&at(b.skills,'id')&&b.skills.every(x=>typeof x.id==='string'&&x.id.startsWith('Metadata/Items/Gems/')));
 assert.ok(Array.isArray(b.inventory_slots)&&b.inventory_slots.every(x=>requiredSlots.has(x.inventory_id)&&Array.isArray(x.level_interval)&&x.level_interval.length===2&&x.level_interval.every(n=>Number.isInteger(n)&&n>=1&&n<=100)&&x.level_interval[0]<=x.level_interval[1]&&text(x.additional_text)));
 return p;
}
const profilePath=path.join(__dirname,'starter-profile.json'), target=path.join(__dirname,'Nyanghyun-Shadow-Trap-1.0-preview.build');
const format=x=>JSON.stringify(x,null,2)+'\n';
if(require.main===module){
 try{
  const p=validateProfile(JSON.parse(fs.readFileSync(profilePath,'utf8')));
  if(process.argv.includes('--check'))assert.equal(fs.readFileSync(target,'utf8').replace(/\r\n/g,'\n'),format(p.build),'Run npm run starter:generate');
  else {fs.writeFileSync(target+'.tmp',format(p.build));fs.renameSync(target+'.tmp',target);}
  console.log('Starter '+p.version+' / '+p.status+': the native file and HUD milestones share one profile. This is a local validation, not a live PoE2 import test.');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={validateProfile};
