const fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const CHROME='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT=9351, OUT='C:/gao333/report/clone/08-ai.png';
(async()=>{
  const proc=spawn(CHROME,['--headless=new','--disable-gpu','--hide-scrollbars','--force-device-scale-factor=2',`--remote-debugging-port=${PORT}`,'--user-data-dir=C:/gao333/shots/.chrome-ai2','--no-first-run','about:blank'],{stdio:'ignore'});
  let ws=null;
  for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok){ws=(await r.json()).webSocketDebuggerUrl;break}}catch(e){}await new Promise(r=>setTimeout(r,250))}
  const w=new WebSocket(ws);let id=0;const pend=new Map();
  await new Promise(r=>w.addEventListener('open',r));
  w.addEventListener('message',ev=>{const m=JSON.parse(ev.data);if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id);m.error?p.reject(new Error(m.error.message)):p.resolve(m.result)}});
  const send=(me,pa={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{resolve:res,reject:rej});w.send(JSON.stringify({id:i,method:me,params:pa}))});
  const {targetId}=await send('Target.createTarget',{url:'about:blank'});
  const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
  const s=(me,pa={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{resolve:res,reject:rej});w.send(JSON.stringify({id:i,method:me,params:pa,sessionId}))});
  await s('Page.enable');await s('Runtime.enable');
  await s('Emulation.setDeviceMetricsOverride',{width:430,height:932,deviceScaleFactor:2,mobile:true});
  await s('Page.navigate',{url:'http://127.0.0.1:8223/ai.html'});
  await new Promise(r=>setTimeout(r,2000));
  const m=await s('Page.getLayoutMetrics');
  await s('Emulation.setDeviceMetricsOverride',{width:430,height:Math.min(2000,Math.ceil(m.cssContentSize.height)),deviceScaleFactor:2,mobile:true});
  await new Promise(r=>setTimeout(r,400));
  const shot=await s('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync(OUT,Buffer.from(shot.data,'base64'));
  console.log('ok',OUT);w.close();proc.kill();
})().catch(e=>{console.error(e.message);process.exit(1)});
