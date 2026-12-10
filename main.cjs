const {app,BrowserWindow,ipcMain,screen,globalShortcut,dialog,Tray,Menu,nativeImage,shell}=require('electron');
const fs=require('node:fs'),path=require('node:path'); const {spawn}=require('node:child_process'); const {StringDecoder}=require('node:string_decoder');
const {zones,feed,bounded,crop}=require('./core.cjs');
const {defaults,presets,normalizeKeys,normalizePrefs,anchored}=require('./preferences.cjs');
const demo=process.argv.includes('--demo');
if(demo&&process.env.POE2_TEST_DATA)app.setPath('userData',process.env.POE2_TEST_DATA);
const hasLock=app.requestSingleInstanceLock(); if(!hasLock)app.quit();
const {chooseMilestone,parseLevel}=require('./build-guide.cjs');
const {readNative,toCard}=require('./native-build.cjs');
const {mobaURL,readBundle,rangeLabel,bundleCard}=require('./build-bundle.cjs');
let variants=[],bundleNotice='';
const {plannerPath,createScanner}=require('./planner-discovery.cjs');
const discover=createScanner();let plannerDir=null,plannerScan={state:'missing',choices:[]},scanTime=0;
let nativeData=null,nativeStamp=null,nativeNotice='';
let win,buildWin,settingsWin,tray,focusChild,timer,foreground=null,manualHidden=false,drag,saveTimer,log;
let observedLevel=null;
let hotkeyNotice='', monitorId=null, hotkeySet=[], logZone=null;
let cfg={...normalizePrefs(defaults),zone:zones[0].id,locked:false,split:false,buildBounds:null,bundlePath:null,bundleVariant:null,buildSource:'auto',buildPath:null,buildName:'',manualLevel:null,done:[],memo:{},variant:{},log:null,bounds:null};
const settings=()=>path.join(app.getPath('userData'),demo?'demo.json':'settings.json');
function save(){ clearTimeout(saveTimer);saveTimer=setTimeout(flush,180);}
function flush(){try{fs.mkdirSync(path.dirname(settings()),{recursive:true});fs.writeFileSync(settings()+'.tmp',JSON.stringify(cfg));fs.renameSync(settings()+'.tmp',settings());}catch{}}
const known=id=>zones.some(z=>z.id===id);
const str=(s,n)=>typeof s==='string'?s.slice(0,n):'';
let info='로그 파일 연결 안 됨', hotkeys=true;
function viewState(panel){const level=observedLevel??cfg.manualLevel;const z=zones.find(z=>z.id===cfg.zone);const found=plannerScan.state==='one'?plannerScan.choices[0]:null;const build=cfg.buildSource==='bundle'?bundleCard(variants,level,cfg.bundleVariant):cfg.buildSource==='starter'?chooseMilestone(level,z?.act||1):cfg.buildSource==='file'?toCard(nativeData,level):cfg.buildSource==='auto'?toCard(found?.data,level):null;return {...cfg,panel,buildPath:null,bundlePath:null,bundleNotice,bundleChoices:variants.map(v=>({name:rangeLabel(v.range)+' · '+v.entry.title})),bundleFilename:cfg.bundlePath?path.basename(cfg.bundlePath):'',buildFilename:cfg.buildSource==='auto'?(found?.filename||''):cfg.buildPath?path.basename(cfg.buildPath):'',plannerDir,plannerState:plannerScan.state,plannerChoices:plannerScan.choices.map(c=>({filename:c.filename,title:c.data.title})),nativeNotice,level,levelSource:observedLevel!==null?'로그':cfg.manualLevel?'수동':'장 기준',build,info,hotkeys,hotkeyNotice,demo,manualHidden,displays:screen.getAllDisplays().map(d=>({id:String(d.id),label:d.label||'디스플레이',w:d.size.width,h:d.size.height})),display:win?String(screen.getDisplayMatching(win.getBounds()).id):null,width:win?.getBounds().width??292,unknownArea:Boolean(cfg.auto&&log&&info.includes('미인식'))};}
function send(){
 syncBuildPanel();
 for(const [w,panel] of [[win,'route'],[buildWin,'build'],[settingsWin,'settings']])
  if(w&&!w.isDestroyed())w.webContents.send('state',viewState(panel));
}
const hasBuild=()=>Boolean(cfg.content.build&&viewState().build);
function startBuildBounds(){
 const route=win.getBounds(),a=screen.getDisplayMatching(route).workArea,w=306,h=128;
 const right=a.x+a.width-w-34,left=a.x+34;
 if(right>=route.x+route.width+12)return crop({x:right,y:route.y,width:w,height:h},a);
 if(left+w+12<=route.x)return crop({x:left,y:route.y,width:w,height:h},a);
 const down=route.y+route.height+12;
 const y=down+h<=a.y+a.height?down:route.y-h-12;
 return crop({x:right,y,width:w,height:h},a);
}
function syncBuildPanel(){
 if(!win||win.isDestroyed())return;
 const wanted=cfg.split&&hasBuild()&&cfg.mode!=='bar';
 if(wanted&&(!buildWin||buildWin.isDestroyed())){
  const b=cfg.buildBounds;
  buildWin=new BrowserWindow({...(b?crop(b,screen.getDisplayMatching(b).workArea):startBuildBounds()),show:false,frame:false,transparent:true,resizable:false,alwaysOnTop:cfg.alwaysOnTop,skipTaskbar:!demo,webPreferences});
  const child=buildWin;secure(child);child.setIgnoreMouseEvents(cfg.locked,{forward:true});
  child.on('closed',()=>{if(buildWin===child)buildWin=null;});
  child.loadFile('index.html').then(()=>show()).catch(()=>{if(!child.isDestroyed())child.destroy();});
 }
 show();
}
function secure(w){w.webContents.setWindowOpenHandler(()=>({action:'deny'}));w.webContents.on('will-navigate',e=>e.preventDefault());}
const webPreferences={preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true};
function openSettings(){
 if(settingsWin&&!settingsWin.isDestroyed()){settingsWin.show();settingsWin.focus();return;}
 settingsWin=new BrowserWindow({width:940,height:765,minWidth:630,minHeight:520,show:false,title:'PoE2 Shadow Overlay · 설정',backgroundColor:'#191815',autoHideMenuBar:true,webPreferences});
 secure(settingsWin);settingsWin.on('closed',()=>{settingsWin=null;});settingsWin.once('ready-to-show',()=>settingsWin?.show());settingsWin.loadFile('settings.html');
}
function toggleVisibility(){manualHidden=win.isVisible();show();send();}
function installKeys(next){
 const defs={lock:()=>{cfg.locked=!cfg.locked;applyLock();save();},hide:toggleVisibility,mode:()=>{cfg.mode=cfg.mode==='detail'?'compact':'detail';send();save();},settings:openSettings};
 const configure=(keys)=>{for(const k of hotkeySet)globalShortcut.unregister(k);hotkeySet=[];for(const [name,fn] of Object.entries(defs)){const binding='CommandOrControl+Alt+'+keys[name];if(globalShortcut.register(binding,fn))hotkeySet.push(binding);}const base=hotkeySet.length===4;
 for(const [binding,fn] of [['Alt+G',toggleVisibility],['F9',openSettings]])if(globalShortcut.register(binding,fn))hotkeySet.push(binding);
 return base;};
 const good=configure(next);if(!good&&next!==cfg.keys){hotkeys=configure(cfg.keys);hotkeyNotice='다른 프로그램과 단축키가 겹쳐 기존 값으로 되돌렸어요.';return false;}
 hotkeys=good;hotkeyNotice=good?'':'일부 단축키가 등록되지 않았어요. 트레이 또는 다른 키를 사용하세요.';return good;
}
function syncCurrent(){if(cfg.auto&&logZone)cfg.zone=logZone;}
function visuals(){for(const w of [win,buildWin])if(w&&!w.isDestroyed())w.setAlwaysOnTop(cfg.alwaysOnTop,'floating');show();}
function rememberBounds(){cfg.bounds=win.getBounds();save();}
function moveHere(target,anchor){const next=anchored(target.workArea,win.getBounds(),anchor);win.setBounds(next);rememberBounds();}
function applyLock(){for(const w of [win,buildWin])if(w&&!w.isDestroyed())w.setIgnoreMouseEvents(cfg.locked,{forward:true});send();trayMenu();}
function show(){
 const visible=!manualHidden&&(!cfg.follow||foreground!==false);
 for(const [w,active] of [[win,true],[buildWin,cfg.split&&cfg.mode!=='bar'&&hasBuild()]]){
  if(!w||w.isDestroyed())continue;
  if(visible&&active&&!w.webContents.isLoading()&&!w.isVisible())w.showInactive();
  else if((!visible||!active)&&w.isVisible())w.hide();
 }
}
function trayMenu(){if(!tray)return;tray.setContextMenu(Menu.buildFromTemplate([
 {label:'오버레이 설정 열기',click:openSettings},
 {label:'표시 / 숨기기',click:toggleVisibility},
 {label:'클릭 투과 잠금',type:'checkbox',checked:cfg.locked,click:()=>{cfg.locked=!cfg.locked;applyLock();save();}},
 {label:'화면 위치 초기화',click:()=>{win.setBounds(startBounds());manualHidden=false;win.showInactive();rememberBounds();send();}},
 {label:'종료',click:()=>app.quit()}
]));}
function startBounds(){const a=screen.getPrimaryDisplay().workArea;return crop({x:a.x+34,y:a.y+120,width:292,height:200},a);}
function attachLog(file){
 if(!/^(kakao)?client\.txt$/i.test(path.basename(file||'')))return false;
 try{if(!fs.statSync(file).isFile())return false;}catch{return false;}
 cfg.log=file;logZone=null;observedLevel=null;log={file,offset:null,rest:'',decoder:new StringDecoder('utf8'),key:null}; info='로그 연결 · '+path.basename(file);send();save();return true;
}
function scanPlanner(force=false){
 if(!force&&cfg.buildSource!=='auto'&&!settingsWin)return;
 const t=Date.now();if(!force&&t-scanTime<1600)return;scanTime=t;
 const next=discover(plannerDir), old=plannerScan;
 plannerScan=next;
 if(next.state!==old.state||next.choices.length!==old.choices.length||next.choices.some((x,i)=>x!==old.choices[i]))send();
}
function refreshBuild(){
 if(cfg.buildSource!=='file'||!cfg.buildPath)return;
 let stamp,problem='';
 try{const f=fs.statSync(cfg.buildPath);stamp=[f.ino,f.mtimeMs,f.size].join(':');}
 catch{stamp='missing';problem='선택한 파일을 찾을 수 없어 길찾기만 표시합니다.';}
 if(stamp===nativeStamp)return;
 nativeStamp=stamp;nativeData=null;
 if(!problem){try{nativeData=readNative(cfg.buildPath);}catch{problem='파일을 읽을 수 없어 길찾기만 표시합니다.';}}
 nativeNotice=problem||'선택한 .build의 레벨별 안내를 표시합니다.';send();
}
function switchBuild(mode){cfg.buildSource=mode;cfg.bundlePath=null;cfg.bundleVariant=null;variants=[];bundleNotice='';cfg.buildPath=null;nativeData=null;nativeStamp=null;nativeNotice='';}
function autoFind(){
 const drives=[process.env.SystemDrive||'C:', 'D:', 'E:'], candidates=[];
 for(const d of new Set(drives)) for(const f of ['Daum Games/Path of Exile2','KakaoGames/Path of Exile2','Program Files (x86)/Steam/steamapps/common/Path of Exile 2','SteamLibrary/steamapps/common/Path of Exile 2','Program Files/Grinding Gear Games/Path of Exile 2','Program Files/Epic Games/PathOfExile2'])
 for(const n of ['KakaoClient.txt','Client.txt']){
  const file=path.join(d+'/',f,'logs',n);try{const st=fs.statSync(file);if(st.isFile())candidates.push({file,mtime:st.mtimeMs});}catch{}
 }
 candidates.sort((a,b)=>b.mtime-a.mtime);
 for(const c of candidates)if(attachLog(c.file))break;
}
function poll(){
 if(!log)return;
 try{const st=fs.statSync(log.file);const key=st.ino+':'+st.birthtimeMs;const lead=log.offset===null||log.key!==key||st.size<log.offset;
 if(lead){log.offset=Math.max(0,st.size-256*1024);log.rest='';log.decoder=new StringDecoder('utf8');log.key=key;}
 const n=Math.min(256*1024,st.size-log.offset);
 if(n<1)return;
 const b=Buffer.alloc(n),f=fs.openSync(log.file,'r');let got;try{got=fs.readSync(f,b,0,n,log.offset);}finally{fs.closeSync(f);}
 log.offset+=got;const chunk=log.decoder.write(b.subarray(0,got));const lines=(log.rest+chunk).split(/\r?\n/);lines.pop();const arr=feed(log,chunk);const id=arr.at(-1);
 const name=cfg.buildName?.trim().toLowerCase();let lvChange=false;
 if(name)for(const line of lines){const l=parseLevel(line);if(l?.name.toLowerCase()===name&&observedLevel!==l.level){observedLevel=l.level;lvChange=true;}}
 if(lvChange&&!id)send();
 if(id){logZone=known(id)?id:null;info=known(id)?'로그 연결 · 구역 인식':'로그 연결 · 1~4장 가이드 밖 / 미인식';if(known(id)&&cfg.auto){cfg.zone=id;save();}send();}
 }catch{if(info!=='로그 읽기 대기'){info='로그 읽기 대기';send();}}
}
function observeForeground(){
 if(process.platform!=='win32'||demo)return;
 // Read only the current window owner; no game process opens or input synthesis.
 const ps=`Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public static class Active { [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint id); }'; $last=''; while($true){ $w=0; [Active]::GetWindowThreadProcessId([Active]::GetForegroundWindow(),[ref]$w)|Out-Null; $p=Get-Process -Id $w -ErrorAction SilentlyContinue; $n=if($p.ProcessName -like 'PathOfExile*' -or $w -eq ${process.pid}) {'game'} else {'other'}; if($last -ne $n){[Console]::WriteLine($n);$last=$n}; Start-Sleep -Milliseconds 250 }`;
 focusChild=spawn('powershell.exe',['-NoLogo','-NoProfile','-NonInteractive','-Command',ps],{windowsHide:true,stdio:['ignore','pipe','ignore']});
 let rest='';focusChild.stdout.on('data',buf=>{const rows=(rest+buf.toString()).split(/\r?\n/);rest=rows.pop();for(const line of rows){if(line==='game'||line==='other')foreground=line==='game';}show();});
 focusChild.on('error',()=>{});focusChild.on('exit',()=>{foreground=null;show();});
}
app.whenReady().then(async()=>{
 if(!hasLock)return;
 try{cfg={...cfg,...JSON.parse(fs.readFileSync(settings(),'utf8'))};}catch{}
 cfg={...cfg,...normalizePrefs(cfg)};
 if(typeof cfg.split!=='boolean')cfg.split=false;
 if(cfg.buildBounds&&!['x','y','width','height'].every(k=>Number.isFinite(cfg.buildBounds[k])))cfg.buildBounds=null;
 if(!known(cfg.zone))cfg.zone=zones[0].id;
 if(!['auto','none','starter','file','bundle'].includes(cfg.buildSource)||cfg.buildSource==='file'&&typeof cfg.buildPath!=='string')switchBuild('none');
 if(cfg.buildSource==='bundle'){
  try{variants=readBundle(cfg.bundlePath);}
  catch{bundleNotice='묶음 파일을 찾거나 읽을 수 없어요. 다시 선택해 주세요.';}
 }
 if(demo)cfg.zone='g2_8';
 try{plannerDir=demo&&process.env.POE2_TEST_DOCUMENTS?plannerPath(process.env.POE2_TEST_DOCUMENTS):process.platform==='win32'?plannerPath(app.getPath('documents')):null;}catch{}
 win=new BrowserWindow({...(cfg.bounds?crop(cfg.bounds,screen.getDisplayMatching(cfg.bounds).workArea):startBounds()),show:false,frame:false,transparent:true,resizable:false,alwaysOnTop:cfg.alwaysOnTop,skipTaskbar:!demo,webPreferences});
 secure(win);win.on('close',()=>{cfg.bounds=win.getBounds();flush();});
 try{tray=new Tray(nativeImage.createFromDataURL('data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'icon.b64'),'utf8').trim()));tray.setToolTip('PoE2 쉐도우 액트 가이드');tray.on('click',openSettings);trayMenu();}catch{}
 installKeys(cfg.keys);
 if(!hotkeys&&!tray)cfg.locked=false;
 const panelFor=e=>e.sender===win.webContents?'route':e.sender===buildWin?.webContents?'build':e.sender===settingsWin?.webContents?'settings':null;
 ipcMain.handle('get',e=>{const panel=panelFor(e);return panel?{zones,cfg:viewState(panel)}:null;});
 ipcMain.on('do',async (e,msg)=>{
 const panel=panelFor(e),fromSettings=panel==='settings',isBuild=panel==='build',target=isBuild?buildWin:win;
 if(!panel||!msg||typeof msg.k!=='string')return;
 if(isBuild&&!['fit','drag-start','drag-move','drag-end','layout','mode','locked','close','settings','opacity'].includes(msg.k))return;
 const prefActions=new Set(['pref','preset','keys','monitor','place','width','reset-appearance','show-hud','hide-hud','reset-placement','character','manual-level','build-source','pick-build','reference-layout','compact-size','planner-choice','rescan-builds','source-link','pick-bundle','bundle-variant']);
 if(prefActions.has(msg.k)&&!fromSettings)return;
 const hudOnly=new Set(['fit','drag-start','drag-move','drag-end','zone','variant','done','memo','close','settings']);
 if(hudOnly.has(msg.k)&&fromSettings)return;
 const z=zones.find(z=>z.id===cfg.zone);const v=msg.v;
 switch(msg.k){
 case 'settings':openSettings();return;
 case 'layout':cfg.split=!cfg.split;break;
 case 'show-hud':manualHidden=false;win.showInactive();break;
 case 'hide-hud':manualHidden=true;show();break;
 case 'pref':{if(!v||typeof v.k!=='string')return;
   if(['follow','auto','alwaysOnTop'].includes(v.k)&&typeof v.value==='boolean'){cfg[v.k]=v.value;if(v.k==='auto')syncCurrent();}
   else if(Object.hasOwn(defaults.content,v.k)&&typeof v.value==='boolean')cfg.content[v.k]=v.value;
   else return;
   visuals();break;}
 case 'build-source':if(!['auto','none','starter'].includes(v))return;switchBuild(v);if(v==='auto')scanPlanner(true);break;
 case 'rescan-builds':scanPlanner(true);return;
 case 'source-link':{
   const url=mobaURL(v);if(!url){bundleNotice='Mobalytics의 공개 PoE2 빌드 링크를 넣어 주세요.';send();return;}
   if(!demo)try{await shell.openExternal(url);}catch{bundleNotice='브라우저를 열 수 없어요.';send();return;}
   bundleNotice='원본 페이지에서 Download Build File → 모든 구간 ZIP을 받은 뒤, 아래에서 선택하세요.';send();return;}
 case 'pick-bundle':{
   let filepath=demo?process.env.POE2_TEST_BUNDLE:null;
   if(!filepath){
    const r=await dialog.showOpenDialog(settingsWin,{title:'Mobalytics 빌드 묶음 ZIP 선택',defaultPath:app.getPath('downloads'),properties:['openFile'],filters:[{name:'빌드 묶음',extensions:['zip']}]});
    if(!r.canceled)filepath=r.filePaths[0];
   }
   if(!filepath)return;
   try{
    if(path.extname(filepath).toLowerCase()!=='.zip')throw Error();
    const next=readBundle(filepath);switchBuild('bundle');cfg.bundlePath=filepath;variants=next;
    bundleNotice='가져옴 · '+variants.length+'개 구간. 캐릭터 레벨을 기준으로 바뀝니다.';
   }catch{bundleNotice='유효한 빌드 묶음을 읽지 못했어요. 기존 빌드는 그대로입니다.';}break;}
 case 'bundle-variant':if(cfg.buildSource!=='bundle'||v!==null&&(!Number.isInteger(v)||!variants[v]))return;cfg.bundleVariant=v;break;
 case 'planner-choice':{
   const target=plannerScan.choices.find(c=>c.filename===v);if(!target)return;
   switchBuild('file');cfg.buildPath=target.filepath;refreshBuild();break;}

 case 'pick-build':{
   let b;
   if(demo&&process.env.POE2_TEST_BUILD){b=process.env.POE2_TEST_BUILD;}
   else {const r=await dialog.showOpenDialog(settingsWin,{title:'PoE2 빌드 플래너 파일 열기',defaultPath:plannerDir||undefined,properties:['openFile'],filters:[{name:'PoE2 빌드 플래너',extensions:['build']}]});if(!r.canceled)b=r.filePaths[0];}
   if(!b)return;
   try{readNative(b);cfg.buildPath=b;cfg.buildSource='file';nativeStamp=null;refreshBuild();}catch{nativeNotice='이 파일을 읽을 수 없어요. 기존 선택을 유지합니다.';}break;}
 case 'character':cfg.buildName=str(v,55).trim();observedLevel=null;break;
 case 'manual-level':cfg.manualLevel=Number.isInteger(v)&&v>=1&&v<=100?v:null;observedLevel=null;break;
 case 'preset':if(typeof v!=='string'||!Object.hasOwn(presets,v))return;Object.assign(cfg,presets[v],{content:{...presets[v].content}});break;
 case 'keys':{const keys=normalizeKeys(v);if(!keys){hotkeyNotice='영문 A–Z 한 글자씩, 겹치지 않게 입력하세요.';send();return;}
   if(installKeys(keys))cfg.keys=keys;break;}
 case 'monitor':{const d=screen.getAllDisplays().find(d=>String(d.id)===v);if(!d)return;monitorId=v;moveHere(d,'top-left');break;}
 case 'place':{if(!['top-left','top-right','bottom-left','bottom-right','center'].includes(v))return;
   const d=screen.getAllDisplays().find(d=>String(d.id)===monitorId)||screen.getDisplayMatching(win.getBounds());moveHere(d,v);break;}
 case 'reference-layout':{
  const b=win.getBounds(), area=screen.getDisplayMatching(b).workArea;
  cfg.mode='detail';cfg.split=true;cfg.content={...cfg.content,map:true,objectives:true,build:true};
  b.width=Math.min(650,area.width);win.setBounds(crop(b,area));rememberBounds();break;}
 case 'compact-size':{const b=win.getBounds();b.width=292;b.height=Math.min(b.height,205);cfg.mode='compact';win.setBounds(crop(b,screen.getDisplayMatching(win.getBounds()).workArea));rememberBounds();break;}
 case 'width':{const b=win.getBounds();b.width=bounded(v,270,790,b.width);win.setBounds(crop(b,screen.getDisplayMatching(win.getBounds()).workArea));rememberBounds();break;}
 case 'reset-appearance':Object.assign(cfg,{mode:defaults.mode,scale:defaults.scale,opacity:defaults.opacity,content:{...defaults.content}});break;
 case 'reset-placement':monitorId=null;win.setBounds(startBounds());cfg.buildBounds=null;if(buildWin)buildWin.setBounds(startBuildBounds());rememberBounds();break;
 case 'finish-zone':{
  const steps=z.steps.filter(step=>cfg.content.optional||step.type!=='optional');
  cfg.done=[...new Set([...cfg.done,...steps.map(step=>step.id)])];
  const next=zones[zones.indexOf(z)+1];if(next)cfg.zone=next.id;
  break;}
 case 'zone':if(known(v)){cfg.zone=v;cfg.auto=false;}break;
 case 'mode':if(['detail','compact','bar'].includes(v))cfg.mode=v;break;
 case 'opacity':cfg.opacity=bounded(v,25,100,cfg.opacity);break;
 case 'scale':cfg.scale=bounded(v,80,130,cfg.scale);break;
 case 'auto':cfg.auto=!cfg.auto;syncCurrent();break;
 case 'follow':cfg.follow=!cfg.follow;show();break;
 case 'locked':if(tray||hotkeys){cfg.locked=!cfg.locked;applyLock();}break;
 case 'variant':if(['A','B','R','BR'].includes(v))cfg.variant[z.id]=v;break;
 case 'done':if(z.steps.some(s=>s.id===v))cfg.done=cfg.done.includes(v)?cfg.done.filter(t=>t!==v):[...cfg.done,v];break;
 case 'memo':if(v&&known(v.id))cfg.memo[v.id]=str(v.text,1200);save();return;
 case 'log': {const r=await dialog.showOpenDialog(fromSettings?settingsWin:win,{title:'PoE2 로그 파일 선택',properties:['openFile'],filters:[{name:'게임 로그',extensions:['txt']}]});if(!r.canceled&&!attachLog(r.filePaths[0]))info='Client.txt 또는 KakaoClient.txt를 골라 주세요';break;}
 case 'fit': {const b=target.getBounds(), area=screen.getDisplayMatching(b).workArea;const cap=cfg.mode==='compact'?218:cfg.mode==='bar'?102:Math.max(220,Math.min(720,Math.round(area.height*.77)));b.height=bounded(v,76,Math.min(cap,area.height),b.height); const next=crop(b,area); if(b.height!==target.getBounds().height||b.y!==next.y)target.setBounds(next);return;}
 case 'drag-start':drag={target,p:screen.getCursorScreenPoint(),b:target.getBounds(),resize:v==='size'};return;
 case 'drag-move':if(drag?.target===target){const p=screen.getCursorScreenPoint(),b={...drag.b};if(drag.resize)b.width=bounded(b.width+p.x-drag.p.x,270,790,b.width);else{b.x+=p.x-drag.p.x;b.y+=p.y-drag.p.y;}target.setBounds(crop(b,screen.getDisplayNearestPoint(p).workArea));}return;
 case 'drag-end':if(drag?.target!==target)return;drag=null;if(isBuild){cfg.buildBounds=target.getBounds();save();}else{monitorId=null;rememberBounds();}send();return;
 case 'close':if(isBuild){cfg.split=false;break;}if(tray){manualHidden=true;show();}else app.quit();return;
 default:return;}
 send();save();
 });
 await win.loadFile('index.html');applyLock();if(!demo){if(cfg.log)attachLog(cfg.log);if(!log&&process.platform==='win32')autoFind();observeForeground();}
 const fixture=demo&&process.argv.find(a=>a.startsWith('--demo-log='));if(fixture)attachLog(fixture.slice('--demo-log='.length));
 scanPlanner(true);refreshBuild();timer=setInterval(()=>{poll();scanPlanner();refreshBuild();},450);
 for(const ev of ['display-removed','display-metrics-changed','display-added'])screen.on(ev,()=>{if(!win||win.isDestroyed())return;const b=win.getBounds();win.setBounds(crop(b,screen.getDisplayMatching(b).workArea));if(buildWin&&!buildWin.isDestroyed()){const bb=buildWin.getBounds();buildWin.setBounds(crop(bb,screen.getDisplayMatching(bb).workArea));}rememberBounds();send();});
 if(process.argv.includes('--settings')||!cfg.log&&!demo)openSettings();
 show();
}).catch(e=>{console.error('Overlay startup failed:',e);app.exit(1);});
app.on('second-instance',(_e,args)=>{if(args.includes('--settings'))openSettings();else{manualHidden=false;win?.showInactive();send();}});
app.on('window-all-closed',()=>app.quit());app.on('before-quit',()=>{clearInterval(timer);clearTimeout(saveTimer);focusChild?.kill();globalShortcut.unregisterAll();if(win&&!win.isDestroyed())cfg.bounds=win.getBounds();flush();});
