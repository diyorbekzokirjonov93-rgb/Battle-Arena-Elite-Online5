import {SERVER_URL} from './config.js'; import {Match} from '../gameplay/match.js'; import {Actor,stepPhysics} from '../player/actor.js';
import {tryFire,tickAbilities,toggleShield} from '../gameplay/combat.js'; import {HumanAnimator} from '../characters/human.js'; import {profile} from '../core/profile.js';
export function setupOnline(g){
 let ws,me,room,m,tries=0,sent=0;const el=document.body.appendChild(document.createElement('div')),btn=document.body.appendChild(document.createElement('button'));
 btn.textContent='MULTIPLAYER';btn.style.cssText='position:fixed;right:12px;top:12px;z-index:99;padding:12px';
 el.style.cssText='position:fixed;inset:0;z-index:100;background:#0b1020f2;color:#fff;overflow:auto;text-align:center;padding:20px;display:none';
 const send=o=>ws?.readyState===1&&ws.send(JSON.stringify(o));
 const view=h=>{el.style.display='block';el.innerHTML=h+'<p><button data-a="exit">Chiqish</button>'};
 const home=(e='')=>view(`<h2>Online</h2><p>${e}<p><button data-a="create">CREATE / PRIVATE ROOM</button> <button data-a="public">PUBLIC ROOM</button> <button data-a="quick">QUICK MATCH</button><p><input id="code" placeholder="Xona kodi" value="${new URLSearchParams(location.search).get('room')?.replace(/\W/g,'')||''}"> <button data-a="join">JOIN ROOM</button>`);
 const lobby=()=>view(`<h2>Xona: ${room.code}</h2>${room.p.map(p=>`<p>${p.team?'🔴':'🔵'} ${p.nick}${p.id===room.host?' 👑':p.ready?' ✅':' …'}`).join('')}<p>${room.p.length}/${room.size*2}<p><button data-a="team">Jamoa</button> <button data-a="ready">Ready</button> <button data-a="link">Invite Link</button>${room.host===me.id?` ${['industrial','forest','desert'].map(x=>`<button data-a="map" data-m="${x}">${x===room.map?'✔ ':''}${x}</button>`).join('')} <button data-a="start">START MATCH</button>`:''}`);
 function connect(first){ws=new WebSocket(SERVER_URL||location.origin.replace(/^http/,'ws'));ws.onopen=()=>{tries=0;send(first)};
  ws.onclose=()=>{if(me&&tries++<10)setTimeout(()=>connect({t:'resume',code:me.code,token:me.token}),2000);else if(el.style.display!=='none'||m){me=m=null;home('Aloqa uzildi')}};
  ws.onmessage=e=>on(JSON.parse(e.data))}
 function leave(){me=m=room=null;if(ws){ws.onclose=null;ws.close()}el.style.display='none'}
 el.onclick=e=>{const a=e.target.dataset.a;if(!a)return;const nick=profile.nick;
  if(a==='exit')leave();else if(a==='link')navigator.clipboard?.writeText(location.origin+location.pathname+'?room='+room.code);
  else if(['create','public','quick','join'].includes(a))connect({t:a==='public'?'create':a,public:a==='public',code:el.querySelector('#code').value,nick});
  else send({t:a,map:e.target.dataset.m})};
 btn.onclick=()=>home();
 const online=()=>m&&g.match===m,pause=g.pause.bind(g);g.pause=()=>{if(!online())pause()};
 const quit=document.body.appendChild(document.createElement('button'));quit.textContent='✕ Online';quit.style.cssText='position:fixed;right:12px;bottom:45%;z-index:99';quit.onclick=()=>{g.quit();leave()};
 class Net extends Match{
  constructor(d,cfg){const map=g.map,mine=g.match.player;super(map,{...cfg,size:1},(t,x)=>g.onEvent(t,x));this.bots=[];
   this.actors=d.p.map((p,i)=>{const a=new Actor(i,p.nick,p.team,p.id===me.id);a.slot=p.slot%3;a.net=p.id;a.home=map.spawns[p.team][p.slot%map.spawns[p.team].length];if(a.isPlayer){a.weapon=mine.weapon;a.bag=mine.bag;a.mags={};a.free=a.nades=0}a.reset(a.home,Math.atan2(a.home[0],a.home[2]));return a});
   this.player=this.actors.find(a=>a.isPlayer);this.mid=d.mid;this.shieldSent=false;for(const a of this.actors)a.protect=0;this.state='countdown';this.count=99;this.time=300}
  update(dt){const p=this.player,cols=this.map.colliders;this.clock+=dt;if(this.state!=='live')return;
   for(const a of this.actors)a.protect=0;
   if(p.alive){tickAbilities(p,dt);toggleShield(p,(t,x)=>g.onEvent(t,x));if(!!p.shield!==this.shieldSent){this.shieldSent=!!p.shield;send({t:'shield',mid:this.mid,on:this.shieldSent})}stepPhysics(p,cols,this.map.half,dt);if(p.intent.fire){const hp=this.actors.map(a=>a.hp),sh=this.actors.map(a=>a.shield);this.actors.forEach(a=>{if(a!==p)a.shield=0});tryFire(p,this.actors,cols,(t,x)=>{if(t!=='elim')g.onEvent(t,x)},this.clock);this.actors.forEach((a,i)=>{if(a!==p&&a.hp<hp[i])send({t:'hit',mid:this.mid,id:a.net,d:hp[i]-a.hp});if(a!==p){a.shield=sh[i];a.hp=hp[i];a.alive=hp[i]>0}})}}
   for(const a of this.actors)if(a!==p&&a.to){const k=Math.min(1,dt*15),[x,y,z,yaw,pitch,c]=a.to;[x,y,z].forEach((v,i)=>{a.vel[i]=(v-a.pos[i])*15;a.pos[i]+=(v-a.pos[i])*k});a.yaw=yaw;a.pitch=pitch;a.crouching=!!c}
   if(p.alive&&this.clock-sent>0.05){sent=this.clock;send({t:'s',mid:this.mid,s:[...p.pos,p.yaw,p.pitch,+p.crouching]})}}}
 function on(d){try{handle(d)}catch(e){console.error(e)}}
 function handle(d){
  if(d.t==='me')me=d;else if(d.t==='err')room&&me?(lobby(),el.insertAdjacentText('afterbegin',d.e)):home(d.e);
  else if(d.t==='lobby'){room=d;if(!d.live)lobby()}
  else if(d.t==='start'){el.style.display='none';const c={mode:'arena',map:d.map,size:1,team:d.p.find(p=>p.id===me.id).team,minutes:5,rounds:1,difficulty:'normal'};g.start(c);sent=0;m=g.match=new Net(d,c);g.anims=m.actors.map(()=>new HumanAnimator());g.paused=false;g.hud.update(m,{yaw:m.player.yaw},0);send({t:'loaded',mid:d.mid})}
  else if(!m||g.match!==m)return;
  else if(d.t==='snap'){if(d.mid!==m.mid)return;const n=Math.ceil(d.cd);if(n){if(n!==m.count&&n<=3)g.onEvent('count',{n});m.count=n}else if(m.state!=='live'){m.state='live';g.onEvent('go',{})}m.time=d.left;m.score=d.score;for(const[id,hp,s,sh]of d.p){const a=m.actors.find(a=>a.net===id);if(!a)continue;a.hp=hp;a.alive=hp>0;if(a!==m.player)a.shield=sh?1:0;if(s&&a!==m.player)a.to=s}}
  else if(d.t==='shot'){const a=m.actors.find(a=>a.net===d.from),b=m.actors.find(a=>a.net===d.to);if(a!==m.player)g.fx.beams.push({from:a.eye,to:b.eye,color:a.team,life:0.1,t:0.1})}
  else if(d.t==='spawn'){const p=m.player;p.reset(p.home,Math.atan2(p.home[0],p.home[2]));p.protect=0;m.shieldSent=false}
  else if(d.t==='fix')m.player.pos=[...d.pos];
  else if(d.t==='end'){m=null;g.quit();lobby()}}
 setInterval(()=>{btn.hidden=!!g.match;quit.hidden=!online();if(m&&g.match!==m)leave()},300);
 if(location.search.includes('room='))home();
}
