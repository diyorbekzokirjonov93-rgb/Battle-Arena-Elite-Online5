// Optik nishongoh, sumka, aptechka va jamoa belgilari.
import {Mesh,mat} from '../core/geometry.js'; import {M} from '../core/math.js'; import {WEAPONS} from '../core/profile.js'; import {stats} from './combat.js';
const COL=[0xff3355,0xffd23f,0x44dd88,0xb060ff,0xff8830,0x3aa0ff,0xff66cc,0xeeeeee];
const NAME={ar:'Avtomat',sniper:'Snayper',pistol:'To‘pponcha',shotgun:'Ov miltig‘i',ammo:'O‘q-dori',med:'Aptechka',armor:'Jilet',nade:'Granata'};
export function setupExtras(g){
 const add=(css,html='')=>{const e=document.body.appendChild(document.createElement('div'));e.style.cssText='position:fixed;color:#eaf6ff;font:14px sans-serif;'+css;e.innerHTML=html;return e};
 const scope=add('inset:0;z-index:20;pointer-events:none;display:none;background:radial-gradient(circle,#0000 33vmin,#4cf 33.4vmin,#02050c 34vmin)','<i style="position:absolute;left:50%;top:20%;bottom:20%;width:1px;background:#4cf"></i><i style="position:absolute;top:50%;left:30%;right:30%;height:1px;background:#4cf"></i>');
 const bar=add('left:50%;transform:translateX(-50%);top:64px;z-index:40;display:flex;gap:8px'),info=add('right:10px;top:70px;z-index:21;text-align:right;pointer-events:none;white-space:pre'),win=add('left:50%;top:50%;transform:translate(-50%,-50%);z-index:110;background:#0b1020f5;border:1px solid #4cf;border-radius:10px;padding:16px;text-align:center;display:none');
 const button=(t,f)=>{const b=bar.appendChild(document.createElement('button'));b.textContent=t;b.style.cssText='padding:10px 14px';b.onpointerdown=e=>{e.preventDefault();f()};return b};
 let scoped=false,open=null,heal=0,last=null;
 const near=()=>g.match?.bags?.find(b=>b.items.length&&Math.hypot(b.pos[0]-g.match.player.pos[0],b.pos[2]-g.match.player.pos[2])<2.2);
 const toggle=()=>{if(g.match&&!g.paused)scoped=!scoped};
 const medkit=()=>{const p=g.match?.player;if(p&&!g.match.mid&&!g.paused&&!heal&&p.meds>0&&p.hp<100&&p.alive)heal=2};
 const render=()=>{win.innerHTML='<h3>Dushman sumkasi</h3>'+open.items.map((t,i)=>`<p><button data-i="${i}">${NAME[t]} — olish</button>`).join('')+'<p><button data-i="x">Yopish (E)</button>'};
 const close=()=>{if(!open)return;open=null;win.style.display='none';if(g.match){g.paused=false;g.enableControls(true)}};
 const show=()=>{const b=near();if(!b||g.paused)return;open=b;g.paused=true;g.enableControls(false);win.style.display='block';render()};
 win.onclick=e=>{const i=e.target.dataset.i;if(i===undefined)return;if(i==='x')return close();const [t]=open.items.splice(+i,1),p=g.match.player,w=WEAPONS.find(w=>w.id===(t==='ar'?'std':t));
  if(w){if(!p.bag.includes(w))p.bag.push(w)}else if(t==='med')p.meds++;else if(t==='ammo')p.ammo=stats(p).mag;else if(t==='armor')p.armor=50;else p.nades+=2;render()};
 const bScope=button('OPTIKA (V)',toggle),bOpen=button('E — SUMKANI OCHISH',show),bMed=button('',medkit);
 addEventListener('keydown',e=>{if(e.repeat||!g.match)return;if(e.code==='KeyV')toggle();if(e.code==='KeyH')medkit();if(e.code==='KeyE'){if(open)close();else if(near()){g.desktop.keys.delete('KeyE');show()}}});
 const look=g.look.bind(g);g.look=(x,y,s)=>look(x,y,s*(scoped?0.35:1));
 const tick=g.tick.bind(g);g.tick=dt=>{const m=g.match;
  if(m!==last){last=m;scoped=false;heal=0;open=null;win.style.display='none';if(m){m.player.meds=1;if(m.squads){m.bags=[];m.squads.forEach((s,i)=>s.id=i)}}}
  tick(dt);if(!m||g.match!==m)return;const p=m.player;
  if(!p.alive){scoped=false;heal=0}
  if(heal&&!g.paused&&(heal-=dt)<=0){heal=0;p.meds--;p.hp=Math.min(100,p.hp+50)}
  if(m.bags)for(const a of m.actors)if(!a.isPlayer&&!a.alive&&!a.bagged){a.bagged=true;m.bags.push({pos:[...a.pos],items:['med','ammo',['ar','sniper','pistol','shotgun'][a.id%4],a.id%3?'nade':'armor']})}};
 const flag=COL.map(c=>{const x=new Mesh();x.box(0,0,0,0.22,0.22,0.22,mat(c,{e:2}),0.05);return g.renderer.upload(x)});
 const draw=g.renderer.render.bind(g.renderer);g.renderer.render=s=>{const m=g.match;
  if(m){if(scoped){s.camera.fov*=0.28;s.view=[]}
   for(const b of m.bags||[])if(b.items.length)s.items.push({geo:g.lootGeo.armor,model:M.translate(b.pos[0],0.15,b.pos[2])});
   if(m.squads)for(const a of m.actors)if(a.alive&&a.squad)s.items.push({geo:flag[a.squad.id%8],model:M.translate(a.pos[0],a.pos[1]+2.15,a.pos[2]),noShadow:true})}
  draw(s)};
 setInterval(()=>{const m=g.match,on=!!m&&!g.paused;bar.style.display=on?'flex':'none';scope.style.display=on&&scoped?'block':'none';if(!m){info.textContent='';close();return}
  bOpen.hidden=!near();bMed.hidden=!!m.mid;bMed.textContent=heal?`Davolanmoqda… ${heal.toFixed(1)}`:`APTECHKA ×${m.player.meds} (H)`;
  if(m.squads){const n=m.squads.map(s=>[s.id+1,m.actors.filter(a=>a.squad===s&&a.alive).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);info.textContent=`Tirik NPC: ${m.alive}\nJamoalar: ${n.length}\n`+n.slice(0,5).map(x=>`#${x[0]}: ${x[1]}`).join('\n')}else info.textContent=''},150);
}
