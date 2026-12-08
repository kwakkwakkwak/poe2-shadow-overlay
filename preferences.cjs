const {bounded,crop}=require('./core.cjs');
const contentDefaults={map:true,hints:true,objectives:true,rewards:true,optional:true,memo:true,build:true};
const keyDefaults={lock:'T',hide:'H',mode:'G',settings:'S'};
const defaults={mode:'compact',opacity:93,scale:100,alwaysOnTop:true,follow:false,auto:true,content:contentDefaults,keys:keyDefaults};
const presets={
 standard:{mode:'detail',opacity:93,scale:100,content:{...contentDefaults}},
 speed:{mode:'compact',opacity:84,scale:95,content:{...contentDefaults,optional:false,memo:false}},
 rewards:{mode:'detail',opacity:96,scale:105,content:{...contentDefaults,objectives:false,optional:false,memo:false}},
 minimal:{mode:'bar',opacity:78,scale:90,content:{...contentDefaults,hints:false,map:false,optional:false,memo:false}}
};
function normalizeKeys(keys){const v={};for(const k of Object.keys(keyDefaults)){if(typeof keys?.[k]!=='string'||!/^[A-Z]$/.test(keys[k]))return null;v[k]=keys[k];}return new Set(Object.values(v)).size===4?v:null;}
function normalizePrefs(p){if(!p||typeof p!=='object')p={};const v={...defaults};
 for(const k of ['alwaysOnTop','follow','auto'])if(typeof p[k]==='boolean')v[k]=p[k];
 if(['detail','compact','bar'].includes(p.mode))v.mode=p.mode;
 v.opacity=bounded(p.opacity,25,100,defaults.opacity);
 v.scale=bounded(p.scale,80,130,defaults.scale);
 v.content={...contentDefaults};for(const k of Object.keys(contentDefaults))if(typeof p.content?.[k]==='boolean')v.content[k]=p.content[k];
 v.keys=normalizeKeys(p.keys)||{...keyDefaults};return v;}
function anchored(a,b,anchor){
 const gap=18;const x=anchor.endsWith('right')?a.x+a.width-b.width-gap:anchor==='center'?a.x+(a.width-b.width)/2:a.x+gap;
 const y=anchor.startsWith('bottom')?a.y+a.height-b.height-gap:anchor==='center'?a.y+(a.height-b.height)/2:a.y+gap;
 return crop({...b,x,y},a);
}
module.exports={defaults,presets,normalizeKeys,normalizePrefs,anchored};
