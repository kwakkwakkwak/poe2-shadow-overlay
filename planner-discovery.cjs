const fs=require('node:fs'),path=require('node:path');
const {readNative}=require('./native-build.cjs');
const MAX_FILES=256;
function plannerPath(documents){return typeof documents==='string'&&documents?path.join(documents,'My Games','Path of Exile 2','BuildPlanner'):null;}
function createScanner(){
 let cache=new Map();
 return function scan(folder){
  if(!folder)return {state:'missing',choices:[]};
  let files;
  try{files=fs.readdirSync(folder,{withFileTypes:true});}catch(e){cache.clear();return {state:e.code==='ENOENT'?'missing':'unavailable',choices:[]};}
  const entries=files.filter(f=>f.isFile()&&path.extname(f.name).toLowerCase()==='.build').sort((a,b)=>a.name.localeCompare(b.name));
  if(entries.length>MAX_FILES){cache.clear();return {state:'too-many',choices:[]};}
  const next=new Map(), choices=[];
  for(const f of entries){
   const filepath=path.join(folder,f.name);let st;
   try{st=fs.lstatSync(filepath);if(!st.isFile())continue;}catch{continue;}
   const stamp=[st.ino,st.mtimeMs,st.ctimeMs,st.size].join(':');
   let item=cache.get(filepath);
   if(item?.stamp!==stamp){
     let data=null;try{data=readNative(filepath);}catch{}
     item={stamp,filepath,filename:f.name,data};
   }
   next.set(filepath,item);
   if(item.data)choices.push(item);
  }
  cache=next;
  return {state:choices.length===0?'empty':choices.length===1?'one':'many',choices};
 };
}
module.exports={plannerPath,createScanner};
