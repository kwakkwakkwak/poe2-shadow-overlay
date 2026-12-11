const fs=require('node:fs'),path=require('node:path');
const LIMIT=512*1024;
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const plain=(v,n)=>clean(v,4096).replace(/<(?:(?:r|b|i|u|s|m|l|red|orange|yellow|green|blue|indigo|violet|black|white|grey|bronze|silver|gold|unique)|rgb\(\d{1,3},\s*\d{1,3},\s*\d{1,3}\))>\{|\}/gi,'').slice(0,n);
const asRow=v=>typeof v==='string'?{id:v}:v;
const ko={PlayerDefaultDaggerDagger:'단검 기본 공격',FreezingTrap:'동결의 덫',ConcussiveTrap:'뇌진탕 덫',EtherealKnives:'에테르 칼날',FrostBomb:'서리 폭탄',Shroud:'연막',ElectrocutionTrap:'전기 처형 덫',ShrapnelTrap:'파편 덫',IceBite:'얼음 쐐기 I',PrimalArmament:'원소 병기 I',BrutalityTwo:'포악함 II'};
const gemName=s=>{const key=s.split('/').pop().replace(/^(SkillGem|SupportGem)/,'');return ko[key]||key.replace(/([a-z])([A-Z])/g,'$1 $2');};
const label={Weapon1:'주 무기',Weapon2:'보조 무기',Helm:'투구',Helm1:'투구',BodyArmour:'갑옷',BodyArmour1:'갑옷',Gloves:'장갑',Gloves1:'장갑',Boots:'신발',Boots1:'신발',Ring:'반지',Ring1:'반지',Ring2:'반지',Amulet:'목걸이',Amulet1:'목걸이',Belt:'허리띠',Belt1:'허리띠',Flask1:'플라스크',Charm1:'호신부'};
function range(v){
 if(v===undefined)return [1,100];
 if(!Array.isArray(v)||v.length!==2||!v.every(n=>Number.isInteger(n)&&n>=0&&n<=100)||v[0]>v[1])return null;
 return [Math.max(1,v[0]),Math.max(1,v[1])];
}
function parseNative(text){
 const d=JSON.parse(text.replace(/^\uFEFF/,''));const title=clean(d?.name,100);
 if(!title||!d||Array.isArray(d)||!['skills','inventory_slots','passives','ascendancy','passive_skill_tree','passive_skills','passive_nodes','passive_tree'].some(k=>Object.hasOwn(d,k)))throw Error('PoE2 .build 형식을 확인해 주세요.');
 const goals=[];
 for(const [array,kind] of [[d.skills,'젬'],[d.inventory_slots,'장비']]){
  if(!Array.isArray(array))continue;
  for(const v of array.slice(0,150)){
   const row=asRow(v);
   if(!row||typeof row!=='object')continue;
   const limits=range(row.level_interval);if(!limits)continue;
   const raw=kind==='젬'?clean(row.id,160):clean(row.inventory_id,38);if(!raw)continue;
   const unique=clean(row.unique_name,80);
   const note=plain(row.additional_text,175);
   const name=kind==='젬'?clean(row.name,55)||gemName(raw):label[raw]||raw;
   if(kind==='장비'&&!note&&!unique)continue;
   const supports=kind==='젬'&&Array.isArray(row.support_skills)?row.support_skills.slice(0,8).map(asRow).filter(x=>x&&range(x.level_interval)&&typeof x.id==='string').map(x=>{const r=range(x.level_interval);return {from:r[0],to:r[1],name:gemName(x.id.slice(0,160))};}):[];
   goals.push({from:limits[0],to:limits[1],line:name+([unique,note].filter(Boolean).length?' · '+[unique,note].filter(Boolean).join(' · '):''),kind,supports});
  }
 }
 return {title,description:clean(d.description,300),author:clean(d.author,80),link:clean(d.link,512),goals};
}
function readNative(filepath){
 if(typeof filepath!=='string'||path.extname(filepath).toLowerCase()!=='.build')throw Error('.build 파일을 선택해 주세요.');
 const s=fs.statSync(filepath);if(!s.isFile()||s.size>LIMIT)throw Error('512KB 이하의 .build 파일을 선택해 주세요.');
 const fd=fs.openSync(filepath,'r');try{const b=Buffer.alloc(s.size+1),n=fs.readSync(fd,b);if(n!==s.size)throw Error('파일이 변경되는 중이에요. 다시 선택해 주세요.');return parseNative(b.subarray(0,n).toString('utf8'));}
 finally{fs.closeSync(fd);}
}
function toCard(dataset,level,limit=5){
 if(!dataset)return null;
 const shown=dataset.goals.filter(g=>level?level>=g.from&&level<=g.to:g.from===1&&g.to===100);
 const next=level?dataset.goals.filter(g=>g.from>level).sort((a,b)=>a.from-b.from)[0]:null;
 // Show the current tasks without assuming a gem was cut or gear equipped.
 return {title:dataset.title,items:shown.slice(0,limit).map(g=>{const supports=g.supports.filter(s=>level?level>=s.from&&level<=s.to:s.from===1&&s.to===100).map(s=>s.name);return g.kind+' · '+g.line+(supports.length?' / 보조: '+supports.join(', '):'');}),next:next?'다음 Lv. '+next.from+' · '+next.line:'',description:dataset.description,imported:true};
}
module.exports={parseNative,readNative,toCard};
