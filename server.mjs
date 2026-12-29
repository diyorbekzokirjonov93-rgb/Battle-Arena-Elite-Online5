import http from 'node:http'; import {readFile} from 'node:fs/promises'; import {randomBytes,randomInt} from 'node:crypto'; import {WebSocketServer} from 'ws';
const rooms=new Map(), ORIGIN=process.env.ALLOWED_ORIGIN, MAPS=['industrial','forest','desert'];
const srv=http.createServer(async(q,r)=>{if(q.url==='/health')return r.end('ok');try{r.setHeader('content-type','text/html; charset=utf-8');r.end(await readFile(new URL('dist/index.html',import.meta.url)))}catch{r.statusCode=404;r.end()}});
const wss=new WebSocketServer({server:srv,maxPayload:2048,verifyClient:i=>!ORIGIN||i.origin===ORIGIN||i.origin==='https://'+i.req.headers.host});
const send=(p,m)=>p.ws.readyState===1&&p.ws.send(JSON.stringify(m)), all=(r,m)=>r.p.forEach(p=>send(p,m));
const lobby=r=>all(r,{t:'lobby',code:r.code,map:r.map,size:r.size,host:r.host,live:r.live,p:r.p.map(({id,nick,team,ready})=>({id,nick,team,ready}))});
function drop(r,p){r.p=r.p.filter(x=>x!==p);if(!r.p.length)return rooms.delete(r.code);if(r.host===p.id)r.host=r.p[0].id;lobby(r)}
wss.on('connection',ws=>{let r,p,n=0,bad=0;const reset=setInterval(()=>n=0,1000);
 ws.on('error',()=>{});
 ws.on('message',raw=>{try{if(++n>60)return ws.close();let m;try{m=JSON.parse(raw)}catch{return ws.close()}if(!m)return;const err=e=>send({ws},{t:'err',e});
  if(!p){
   if(m.t==='resume'){r=rooms.get(m.code);p=r?.p.find(x=>x.token===m.token);if(!p)return err('Sessiya tugagan');clearTimeout(p.gone);p.ws=ws;send(p,{t:'me',id:p.id,token:p.token,code:r.code});return lobby(r)}
   if(m.t==='create'){if(rooms.size>=200)return err('Server band');let c;do c=Array.from({length:6},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('');while(rooms.has(c));r={code:c,p:[],map:MAPS[0],size:4,public:!!m.public,live:false,seq:0};rooms.set(c,r)}
   else if(m.t==='join'){r=rooms.get(String(m.code).toUpperCase());if(!r&&++bad>5)return ws.close()}
   else if(m.t==='quick')r=[...rooms.values()].find(x=>x.public&&!x.live&&x.p.length<8)||null;
   else return;
   if(!r)return m.t==='quick'?err('Ochiq xona yo‘q, PUBLIC ROOM yarating'):err('Xona topilmadi');
   if(r.live||r.p.length>=r.size*2)return err('Xona to‘la yoki o‘yin boshlangan');
   const c=t=>r.p.filter(x=>x.team===t).length;
   p={ws,id:++r.seq,token:randomBytes(16).toString('hex'),nick:String(m.nick||'O‘yinchi').replace(/[<>&"]/g,'').slice(0,16),team:c(0)<=c(1)?0:1,ready:false,last:0};r.p.push(p);r.host??=p.id;send(p,{t:'me',id:p.id,token:p.token,code:r.code});return lobby(r)}
  const host=r.host===p.id;
  if(m.t==='team'&&!r.live&&r.p.filter(x=>x.team===1-p.team).length<r.size){p.team=1-p.team;lobby(r)}
  else if(m.t==='ready'){p.ready=!p.ready;lobby(r)}
  else if(m.t==='map'&&host&&!r.live&&MAPS.includes(m.map)){r.map=m.map;lobby(r)}
  else if(m.t==='start'&&host&&!r.live){if(!r.p.every(x=>x.ready||x===p)||!r.p.some(x=>x.team===0)||!r.p.some(x=>x.team===1))return err('Ikkala jamoada o‘yinchi bo‘lsin va hamma tayyor bo‘lsin');r.live=true;r.mid=randomBytes(6).toString('hex');r.begin=0;r.wait=Date.now()+10000;r.score=[0,0];r.p.forEach(x=>Object.assign(x,{hp:100,pos:null,s:null,last:0,loaded:false,shield:false}));const n=[0,0];all(r,{t:'start',mid:r.mid,map:r.map,p:r.p.map(({id,nick,team})=>({id,nick,team,slot:n[team]++}))})}
  else if(m.t==='loaded'&&m.mid===r.mid)p.loaded=true;
  else if(m.t==='s'&&r.live&&m.mid===r.mid&&r.begin&&Date.now()>=r.begin&&Array.isArray(m.s)&&m.s.length===6&&m.s.every(Number.isFinite)){const now=Date.now(),[x,y,z]=m.s;if(p.pos&&Math.hypot(x-p.pos[0],z-p.pos[2])>12*(now-p.at)/1000+1.5)return send(p,{t:'fix',pos:p.pos});p.pos=[x,y,z];p.at=now;p.s=m.s}
  else if(m.t==='shield'&&r.live&&m.mid===r.mid&&p.hp>0)p.shield=m.on===true;
  else if(m.t==='hit'&&r.live&&m.mid===r.mid&&r.begin&&Date.now()>=r.begin){const v=r.p.find(x=>x.id===m.id),now=Date.now();if(!v||v.team===p.team||p.hp<=0||v.hp<=0||!p.pos||!v.pos||now-p.last<90||Math.hypot(p.pos[0]-v.pos[0],p.pos[2]-v.pos[2])>80)return;p.last=now;v.hp-=Math.round(Math.min(40,Math.max(0,+m.d||0))*(v.shield?0.2:1));all(r,{t:'shot',from:p.id,to:v.id});if(v.hp<=0){r.score[p.team]++;v.pos=null;const mid=r.mid,R=r;setTimeout(()=>{if(R.mid!==mid)return;v.hp=100;v.shield=false;v.pos=null;send(v,{t:'spawn'})},3000)}}
 }catch(e){console.error(e)}});
 ws.on('close',()=>{clearInterval(reset);if(p&&p.ws===ws){const R=r,P=p;P.gone=setTimeout(()=>drop(R,P),30000)}})});
setInterval(()=>rooms.forEach(r=>{if(!r.live)return;const now=Date.now();if(!r.begin){if(!r.p.every(p=>p.loaded)&&now<r.wait)return;r.begin=now+3500}const left=Math.max(0,Math.min(300,300-(now-r.begin)/1000));all(r,{t:'snap',mid:r.mid,cd:Math.max(0,(r.begin-now)/1000),left,score:r.score,p:r.p.map(p=>[p.id,p.hp,p.s,p.shield])});if(!left||Math.max(...r.score)>=30){r.live=false;r.p.forEach(p=>p.ready=false);all(r,{t:'end',score:r.score});lobby(r)}}),50);
srv.listen(process.env.PORT||3000);
