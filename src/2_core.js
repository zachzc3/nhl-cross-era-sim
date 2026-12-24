<script>
'use strict';
const $=id=>document.getElementById(id);
const J=f=>fetch(f+'?v='+DATA_V).then(r=>{if(!r.ok)throw new Error(f+' '+r.status);return r.json()});
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let G,S,C,SR,T,M,NG;              // games (columns), seasons, champions, series, teams, meta, game count
const TM={},SX={},TG={},YRS={};   // team by id; season row by id|year; game indices per team; seasons per team
const pct=x=>(x*100).toFixed(x>.995||x<.005?1:0)+'%';
const f1=x=>(x>0?'+':'')+x.toFixed(1), f2=x=>(x>0?'+':x<0?'−':'')+Math.abs(x).toFixed(2);
const SL=y=>`${y-1}–${y%100===0?y:String(y).slice(2)}`;              // 1984 -> 1983–84
const recs=r=>`${r.w}–${r.l}${r.s<2006?'–'+r.t:''}${r.s>=2000?'–'+r.otl:''}`;
const tname=(id,y)=>{const t=TM[id];if(!t)return id;for(const [a,b,n] of t.names)if(y>=a&&(b==null||y<=b))return n;return t.nm};
const nick=n=>n.split(' ').pop();
const lgsrc=(id,y)=>{const t=TM[id];if(!t||!t.cur)return'';return y==null||nick(tname(id,y))===nick(t.nm)?`logos/${id}.png`:''};
const lg=(id,y)=>{const s=lgsrc(id,y);return s?`<img class="lg" src="${s}" alt="" loading="lazy">`:`<span class="sw" style="background:${TM[id]?.c1||'#888'}"></span>`};
const tlink=(id,y)=>`<a class="lk" href="#season/${id}/${y}">${esc(tname(id,y))}</a>`;
const D0=Date.UTC(1917,0,1);
const gdate=i=>new Date(D0+G.d[i]*864e5);
const dstr=i=>gdate(i).toISOString().slice(0,10);
const dfmt=i=>gdate(i).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const gOT=i=>{const o=G.x[i]%10;return o===0?'':o===1?'OT':o===2?'SO':(o-2)+'OT'};
const gNeu=i=>((G.x[i]/10|0)%10)===1;
const gPO=i=>G.x[i]>=100;
const gRound=i=>(G.x[i]/100|0)-1;
const gH=i=>G.t[G.h[i]], gA=i=>G.t[G.a[i]];
const pHome=i=>1/(1+Math.pow(10,-(G.eh[i]-G.ea[i]+(gNeu(i)?0:M.elo.HFA))/400));
function seriesOf(s,id,r){return SR.find(x=>x.s===s&&x.r===r&&(x.a===id||x.b===id))}
function finish(x){
  if(!x)return'';
  if(x.cup)return x.s<1927?'Won the Stanley Cup':'<span class="trophy">🏆</span> Won the Stanley Cup';
  if(x.s===M.lastSeason&&!C.some(c=>c.s===x.s&&c.cup)){
    if(x.po!=null&&!x.pout)return'Playoffs under way';
    if(!S.some(r=>r.s===x.s&&r.po!=null))return'Season under way'}
  if(x.po==null)return x.s===2005?'':'Missed playoffs';
  const sr=seriesOf(x.s,x.id,x.po);const rn=sr?sr.rn:'playoffs';
  if(!x.pout){ // won its last series but no Cup: an NHL final before 1927
    return x.s<1927?'NHL champion (lost Cup final)':'Won '+rn}
  return `Lost ${rn} to ${esc(tname(x.popp,x.s))}`;
}

Promise.all(['games.json','seasons.json','champions.json','series.json','teams.json','meta.json'].map(J)).then(([g,s,c,sr,t,m])=>{
  G=g;S=s;C=c;SR=sr;T=t;M=m;NG=G.s.length;
  for(const x of T){TM[x.id]=x;x.nm=x.names[x.names.length-1][2]}
  for(const r of S){SX[r.id+'|'+r.s]=r;(YRS[r.id]=YRS[r.id]||[]).push(r.s)}
  for(let i=0;i<NG;i++){const h=G.t[G.h[i]],a=G.t[G.a[i]];(TG[h]=TG[h]||[]).push(i);(TG[a]=TG[a]||[]).push(i)}
  init();
}).catch(e=>{$('status').textContent='Could not load the data: '+e.message;console.error(e)});

function teamOptions(sel,minSeasons=1){
  const act=T.filter(t=>t.cur).sort((a,b)=>a.nm.localeCompare(b.nm)),old=T.filter(t=>!t.cur&&(YRS[t.id]||[]).length>=minSeasons).sort((a,b)=>a.nm.localeCompare(b.nm));
  sel.insertAdjacentHTML('beforeend',`<optgroup label="Today's franchises">${act.map(t=>`<option value="${t.id}">${esc(t.nm)}</option>`).join('')}</optgroup><optgroup label="Gone">${old.map(t=>`<option value="${t.id}">${esc(t.nm)} (${t.first-1}–${t.last})</option>`).join('')}</optgroup>`);
}
function yearOptions(sel,id,keep){const ys=[...YRS[id]].reverse();sel.innerHTML=ys.map(y=>`<option value="${y}">${SL(y)}</option>`).join('');if(keep&&ys.includes(+keep))sel.value=keep}
function seasonRange(a,b,from,to){const ys=[];for(let y=M.firstSeason;y<=M.lastSeason;y++)if(y!==2005)ys.push(y);for(const s of [a,b])s.innerHTML=ys.map(y=>`<option value="${y}">${SL(y)}</option>`).join('');a.value=from;b.value=to}
function seg(id,fn){const el=$(id);el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;for(const x of el.children)x.setAttribute('aria-pressed',x===b);fn(b.dataset.v)})}
const segv=id=>$(id).querySelector('[aria-pressed=true]').dataset.v;
function setSeg(id,v){for(const x of $(id).children)x.setAttribute('aria-pressed',x.dataset.v===v)}
// sortable table: cols [[key,label,fmt(row),cls]], rows; click a th[data-k] to sort
function sortTable(el,cols,rows,state,onRow){
  const draw=()=>{const k=state.k,dir=state.d;const cmp=(a,b)=>{const x=a[k],y=b[k];if(x==null)return 1;if(y==null)return -1;return(typeof x==='string'?x.localeCompare(y):x-y)*dir};
    const rs=[...rows].sort(cmp);
    el.innerHTML=`<thead><tr>${cols.map(c=>`<th class="${c[3]||''}" data-k="${c[0]}">${c[1]}${c[0]===k?(dir>0?' ▲':' ▼'):''}</th>`).join('')}</tr></thead><tbody>${rs.slice(0,state.max||5000).map((r,i)=>`<tr data-i="${rows.indexOf(r)}">${cols.map(c=>`<td class="${c[3]||''}">${c[2]?c[2](r,i):esc(r[c[0]])}</td>`).join('')}</tr>`).join('')}</tbody>`};
  el.onclick=e=>{const th=e.target.closest('th[data-k]');if(th){const k=th.dataset.k;state.d=state.k===k?-state.d:-1;state.k=k;draw();return}
    const tr=e.target.closest('tr[data-i]');if(tr&&onRow)onRow(rows[+tr.dataset.i])};
  draw();
}

/* ---------------- routing ---------------- */
const VIEWS={sim:'vSim',elo:'vElo',team:'vTeam',season:'vSeason',coach:'vCoach',draft:'vDraft',arenas:'vArena',rivalries:'vRiv',schedules:'vSch',fanbase:'vFan',ratings:'vRat',playoffs:'vPO',upsets:'vUp'};
const H1={sim:'Any team, any season, one sheet of ice',elo:'Elo by team, every game since 1917',team:'Team history',season:'One season, game by game',coach:'Head coaches',draft:'The draft',arenas:'Arenas and home ice',rivalries:'Rivalries',schedules:'Strength of schedule',fanbase:'Where the fans are',ratings:'TV ratings',playoffs:'Playoffs and the Stanley Cup',upsets:'Upsets'};
const LEDE={sim:'Pick two NHL team-seasons from 1917–18 to today and play the game 10,000 times. Ratings are built from every game score since the league’s first night.',
elo:'Up to three franchises, game by game, from their first season to the latest one.',
team:'Every season a franchise has played, under every name and in every city it has had.',
season:'Every game of one team-season, with the pregame Elo odds, and where it finished among the league.',
coach:'Every head coach since 1917: record, playoff record, Stanley Cups and the strength of the teams he coached.',
draft:'Every pick since the first amateur draft in 1963, mapped by the club each player came from, by nationality and league, and who made the Hall of Fame.',
arenas:'Every home rink since 1917 on one map, and how much home ice has been worth: by arena, by team and season by season.',
rivalries:'Every series between two franchises since 1917, and the rivalries fans feel most, from the KnowRivalry surveys: records, streaks, playoff series and every meeting.',
schedules:'How hard every team’s schedule was, from its opponents’ Elo going into each game: by season, by team, the hardest and easiest since 1917, and the toughest roads to the Cup.',
fanbase:'A model of every team’s fans in every U.S. county and Canadian census division, for any season since 1917: built from where each team plays and has played, how long it has been there, its home state or province, and its record and Cups over the decades.',
ratings:'How many people watch the Stanley Cup Final: U.S. audiences game by game, the most-watched games since 1966, the Winter Classic, and what is known of Canada’s.',
playoffs:'Every Stanley Cup champion, every playoff series since 1918, and how each franchise has done in the spring.',
upsets:'The games and series Elo was surest about, and got wrong.'};
const ROUTES={};
function route(){
  const parts=location.hash.slice(1).split('/').map(decodeURIComponent);let v=parts[0]||'sim';if(!VIEWS[v])v='sim';
  for(const [k,id] of Object.entries(VIEWS))$(id).hidden=k!==v;
  for(const a of document.querySelectorAll('.tabs a'))a.getAttribute('href')==='#'+v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');
  $('h1').textContent=H1[v];$('lede').textContent=LEDE[v];document.title=(v==='sim'?'':H1[v]+' · ')+'Cross-Era NHL Simulator';
  Promise.resolve(ROUTES[v](parts.slice(1))).catch(e=>{console.error(e)});
}
function go(h){if(location.hash==='#'+h)route();else location.hash=h}
const SETUPS=[];
function init(){
  $('mK').textContent=`K = ${M.elo.K}`;$('mLL').textContent=`log loss ${M.logloss}`;$('mGd').textContent=M.gdPerElo.toFixed(4)+' goals';
  $('thru').textContent=`Data runs through games of ${new Date(M.lastDate+'T12:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})}.`;
  for(const f of SETUPS)f();
  addEventListener('hashchange',route);route();
  addEventListener('resize',()=>{clearTimeout(window._rz);window._rz=setTimeout(()=>{if(!$('vElo').hidden)drawElo();if(!$('vSim').hidden&&lastSim)drawHist(lastSim)},150)});
}
// a simple SVG line/bar chart frame: returns scales and axis markup
function frame(svg,{x0,x1,y0,y1,pad=[14,14,28,44],yfmt=v=>v,xfmt=v=>v,xticks,yticks}){
  const W=svg.clientWidth||svg.parentNode.clientWidth||600,H=svg.clientHeight||svg.parentNode.clientHeight||300;
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const [pt,pr,pb,pl]=pad,X=v=>pl+(v-x0)/(x1-x0||1)*(W-pl-pr),Y=v=>H-pb-(v-y0)/(y1-y0||1)*(H-pt-pb);
  const xt=xticks||ticks(x0,x1,8),yt=yticks||ticks(y0,y1,6);
  const ax=`<g class="axis grid">${yt.map(v=>`<line x1="${pl}" x2="${W-pr}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pl-6}" y="${Y(v)+4}" text-anchor="end">${yfmt(v)}</text>`).join('')}</g><g class="axis">${xt.map(v=>`<text x="${X(v)}" y="${H-pb+18}" text-anchor="middle">${xfmt(v)}</text>`).join('')}</g>`;
  return {W,H,X,Y,ax,pl,pr,pt,pb};
}
function ticks(a,b,n){const span=b-a||1,step0=span/n,mag=Math.pow(10,Math.floor(Math.log10(step0))),f=step0/mag,step=(f<1.5?1:f<3?2:f<7?5:10)*mag;const out=[];for(let v=Math.ceil(a/step)*step;v<=b+1e-9;v+=step)out.push(+v.toFixed(10));return out}

/* ---------------- head to head ---------------- */
let lastSim=null,bestSel=null;
const PRESETS=[['MTL',1977,'EDM',1984,'’77 Canadiens vs ’84 Oilers'],['DET',1952,'DET',2002,'Production Line vs the 2002 Wings'],['NYI',1982,'EDM',1988,'Islanders dynasty vs the Oilers'],['BOS',1972,'PIT',1992,'Orr’s Bruins vs Lemieux’s Penguins'],['MTL',1956,'TBL',2021,'Rocket Richard vs back-to-back Lightning'],['TOR',1967,'FLA',2025,'The last Leafs Cup vs the Panthers'],['DET',1996,'COL',1996,'Wings vs Avs, ’96'],['VEG',2018,'SEA',2023,'Year-one Knights vs year-two Kraken']];
SETUPS.push(function setupSim(){
  for(const s of [$('tA'),$('tB')])teamOptions(s);
  $('tA').onchange=()=>{yearOptions($('yA'),$('tA').value,$('yA').value);simGo()};$('tB').onchange=()=>{yearOptions($('yB'),$('tB').value,$('yB').value);simGo()};
  $('yA').onchange=$('yB').onchange=simGo;
  seg('site',simGo);seg('model',()=>runSim());seg('era',()=>runSim());$('again').onclick=()=>runSim(true);
  $('presets').innerHTML=PRESETS.map((p,i)=>`<button data-i="${i}">${p[4]}</button>`).join('');
  $('presets').onclick=e=>{const b=e.target.closest('button');if(!b)return;const p=PRESETS[b.dataset.i];go(`sim/${p[0]}-${p[1]}/${p[2]}-${p[3]}/${segv('site')}`)};
  $('bestEra').onchange=drawBest;
  $('best').onclick=e=>{const tr=e.target.closest('tr[data-k]');if(!tr)return;bestSel=tr.dataset.k;for(const r of $('best').querySelectorAll('tr'))r.classList.toggle('sel',r===tr);const [id,y]=bestSel.split('|');$('selNote').textContent=`${SL(+y)} ${tname(id,+y)} picked`};
  $('toA').onclick=()=>loadSlot('A');$('toB').onclick=()=>loadSlot('B');
  drawBest();
});
function loadSlot(side){if(!bestSel)return;const [id,y]=bestSel.split('|');const o=parseSimHash();o[side]=[id,+y];go(`sim/${o.A.join('-')}/${o.B.join('-')}/${segv('site')}`);scrollTo({top:0,behavior:'smooth'})}
function parseSimHash(){
  const p=location.hash.slice(1).split('/');const pr=s=>{if(!s)return null;const i=s.lastIndexOf('-');const id=s.slice(0,i),y=+s.slice(i+1);return SX[id+'|'+y]?[id,y]:null};
  return{A:pr(p[1])||['MTL',1977],B:pr(p[2])||['EDM',1984],site:['n','a','b'].includes(p[3])?p[3]:'n'};
}
ROUTES.sim=function(){
  const o=parseSimHash();
  $('tA').value=o.A[0];yearOptions($('yA'),o.A[0]);$('yA').value=o.A[1];
  $('tB').value=o.B[0];yearOptions($('yB'),o.B[0]);$('yB').value=o.B[1];
  setSeg('site',o.site);runSim();
};
function simGo(){go(`sim/${$('tA').value}-${$('yA').value}/${$('tB').value}-${$('yB').value}/${segv('site')}`)}
function poisson(l,rnd){let L=Math.exp(-l),k=0,p=1;do{k++;p*=rnd()}while(p>L);return k-1}
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const NOW_MU=3.05; // goals per team per game, recent seasons
function lambdas(a,b,site,model,era){
  const base=era==='now'?NOW_MU:(a.mu+b.mu)/2;
  const hf=site==='a'?1:site==='b'?-1:0;
  // Elo: expected goal difference from the Elo gap (home ice as 49 Elo)
  const de=(a.e1-b.e1+hf*M.elo.HFA)*M.gdPerElo*base/3.0;
  const eA=Math.max(.25,base+de/2),eB=Math.max(.25,base-de/2);
  // goals: attack against the opponent's defence (as multiples of league average), home ice ~ 5% each way
  const hm=Math.exp(.05*hf);
  const pA=base*a.att*b.dfn*hm,pB=base*b.att*a.dfn/hm;
  if(model==='elo')return[eA,eB];if(model==='pts')return[pA,pB];
  return[Math.sqrt(eA*pA),Math.sqrt(eB*pB)];
}
function runSim(reroll){
  const A=SX[$('tA').value+'|'+$('yA').value],B=SX[$('tB').value+'|'+$('yB').value];if(!A||!B)return;
  const site=segv('site'),model=segv('model'),era=segv('era');
  const [la,lb]=lambdas(A,B,site,model,era);
  const rnd=mulberry(reroll?(Math.random()*1e9)|0:(A.s*7+B.s*13+A.id.charCodeAt(0)*31+B.id.charCodeAt(1)*17));
  const N=10000,marg=new Map();let wa=0,ot=0,so=0,blow=0,ga=0,gb=0;
  for(let n=0;n<N;n++){let x=poisson(la,rnd),y=poisson(lb,rnd);ga+=x;gb+=y;let m=x-y,kind='';
    if(m===0){ot++;if(rnd()<.6){kind='OT';m=rnd()<la/(la+lb)?1:-1}else{so++;kind='SO';m=rnd()<.5+.15*(la-lb)/(la+lb)?1:-1}}
    if(m>0)wa++;if(Math.abs(m)>=3)blow++;const k=m+(kind?'|'+kind:'');marg.set(k,(marg.get(k)||0)+1)}
  lastSim={A,B,la,lb,marg,N};
  $('status').hidden=true;$('board').hidden=false;$('detail').hidden=false;
  const ca=TM[A.id].c1,cb=TM[B.id].c1===ca?TM[B.id].c2:TM[B.id].c1;
  document.documentElement.style.setProperty('--a',ca);document.documentElement.style.setProperty('--b',cb);
  for(const [s,x] of [['A',A],['B',B]]){$('yr'+s).textContent=SL(x.s);$('nm'+s).textContent=x.nm;$('rec'+s).textContent=`${recs(x)} · ${x.pts} pts · Elo ${x.e1}`;
    $('co'+s).textContent=(x.co||[]).map(c=>c[1]).join(', ');const src=lgsrc(x.id,x.s);$('lg'+s).hidden=!src;if(src)$('lg'+s).src=src}
  $('scA').textContent=(ga/N).toFixed(1);$('scB').textContent=(gb/N).toFixed(1);
  const p=wa/N;$('barA').style.width=p*100+'%';$('barA').style.background=ca;$('barB').style.width=(1-p)*100+'%';$('barB').style.background=cb;
  $('pA').textContent=pct(p);$('pB').textContent=pct(1-p);
  $('fLine').textContent=`${la.toFixed(2)}–${lb.toFixed(2)}`;$('fOT').textContent=pct(ot/N);$('fSO').textContent=pct(so/N);$('fBlow').textContent=pct(blow/N);
  drawHist(lastSim);drawTape(A,B);
}
function drawHist(s){
  const svg=$('hsvg'),keys=[];for(let m=-7;m<=7;m++){if(m===0)continue;keys.push([m,'']);if(Math.abs(m)===1){keys.push([m,'OT']);keys.push([m,'SO'])}}
  const order=[];for(let m=-7;m<=-2;m++)order.push([m,'']);order.push([-1,''],[-1,'OT'],[-1,'SO'],[1,'SO'],[1,'OT'],[1,'']);for(let m=2;m<=7;m++)order.push([m,'']);
  const val=([m,k])=>{let v=0;for(const [key,c] of s.marg){const [mm,kk]=String(key).split('|');const mi=+mm;if((kk||'')!==k)continue;if(k){if(mi===m)v+=c}else if(m===7?mi>=7:m===-7?mi<=-7:mi===m)v+=c}return v/s.N};
  const vs=order.map(val),mx=Math.max(...vs);
  const f=frame(svg,{x0:0,x1:order.length,y0:0,y1:mx*1.1,yfmt:v=>Math.round(v*100)+'%',xticks:[]});
  const bw=(f.X(1)-f.X(0))*.82,ca=TM[s.A.id].c1,cb=getComputedStyle(document.documentElement).getPropertyValue('--b');
  svg.innerHTML=f.ax+order.map((o,i)=>{const x=f.X(i)+(f.X(1)-f.X(0))*.09,y=f.Y(vs[i]);const lab=o[1]?o[1]:(o[0]===7?'7+':o[0]===-7?'7+':Math.abs(o[0]));
    return `<rect x="${x}" y="${y}" width="${bw}" height="${f.Y(0)-y}" fill="${o[0]>0?ca:cb}" opacity="${o[1]?.65:1}" data-i="${i}"/><text x="${x+bw/2}" y="${f.H-f.pb+16}" text-anchor="middle" class="axis" style="font-size:11px;fill:var(--mute)">${lab}</text>`}).join('');
  $('histNote').textContent=`Left: ${s.B.nm} (${SL(s.B.s)}) wins, by goals; right: ${s.A.nm} (${SL(s.A.s)}). OT and SO: won in overtime or a shootout.`;
  svg.onmousemove=e=>{const r=e.target.closest('rect');const tip=$('histTip');if(!r){tip.hidden=true;return}const o=order[+r.dataset.i];
    tip.hidden=false;tip.innerHTML=`${o[0]>0?esc(s.A.nm):esc(s.B.nm)} by ${o[1]?'1 in '+(o[1]==='OT'?'overtime':'a shootout'):Math.abs(o[0])+(Math.abs(o[0])===7?'+':'')}: ${pct(vs[+r.dataset.i])}`;
    const b=svg.getBoundingClientRect();tip.style.left=Math.min(e.clientX-b.left+12,b.width-200)+'px';tip.style.top=(e.clientY-b.top-30)+'px'};
  svg.onmouseleave=()=>$('histTip').hidden=true;
}
function drawTape(A,B){
  const off=x=>(x.att-1)*x.mu,def=x=>(1-x.dfn)*x.mu;
  const rows=[['Record (W–L–T–OTL)',recs(A),recs(B)],['Points',`${A.pts} in ${A.gp}`,`${B.pts} in ${B.gp}`],['Goals for / game',(A.gf/A.gp).toFixed(2),(B.gf/B.gp).toFixed(2)],['Goals against / game',(A.ga/A.gp).toFixed(2),(B.ga/B.gp).toFixed(2)],
    ['League goals / team-game',A.mu.toFixed(2),B.mu.toFixed(2)],['Attack',f2(off(A)),f2(off(B))],['Defence',f2(def(A)),f2(def(B))],['Elo (final)',A.e1,B.e1],['Elo peak',A.emax,B.emax],['Elo rank that season',A.rk,B.rk],
    ['Coach',(A.co||[]).map(c=>c[1]).join(', '),(B.co||[]).map(c=>c[1]).join(', ')],['Captain',A.cap||'',B.cap||''],['Points leader',A.ptl||'',B.ptl||''],['Playoffs',finish(A),finish(B)]];
  $('tape').innerHTML=`<thead><tr><th></th><th>${esc(SL(A.s)+' '+nick(A.nm))}</th><th>${esc(SL(B.s)+' '+nick(B.nm))}</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r[0]}</td><td style="white-space:normal">${typeof r[1]==='string'&&r[0]!=='Playoffs'?esc(r[1]):r[1]}</td><td style="white-space:normal">${typeof r[2]==='string'&&r[0]!=='Playoffs'?esc(r[2]):r[2]}</td></tr>`).join('')}</tbody>`;
}
function drawBest(){
  const [a,b]=$('bestEra').value.split('-').map(Number);
  const rows=S.filter(x=>x.s>=a&&x.s<=b).sort((x,y)=>y.e1-x.e1).slice(0,50);
  $('best').innerHTML=`<thead><tr><th>#</th><th class="l">Team-season</th><th>Record</th><th>Pts</th><th>GF–GA</th><th>Elo</th><th class="l">Playoffs</th></tr></thead><tbody>${rows.map((x,i)=>`<tr data-k="${x.id}|${x.s}"><td>${i+1}</td><td class="l">${lg(x.id,x.s)}${SL(x.s)} ${esc(x.nm)}</td><td>${recs(x)}</td><td>${x.pts}</td><td>${x.gf}–${x.ga}</td><td>${x.e1}</td><td class="l">${finish(x)}</td></tr>`).join('')}</tbody>`;
}

/* ---------------- Elo by team ---------------- */
const EL={ids:['MTL','TOR','BOS'],from:1918,to:2100};
SETUPS.push(function setupElo(){
  teamOptions($('eAdd'),2);seasonRange($('eFrom'),$('eTo'),M.firstSeason,M.lastSeason);
  $('eAdd').onchange=()=>{const v=$('eAdd').value;$('eAdd').value='';if(!v||EL.ids.includes(v))return;const ids=[...EL.ids,v].slice(-3);go(`elo/${ids.join(',')}/${$('eFrom').value}-${$('eTo').value}`)};
  $('eFrom').onchange=$('eTo').onchange=()=>go(`elo/${EL.ids.join(',')}/${$('eFrom').value}-${$('eTo').value}`);
  $('eChips').onclick=e=>{const b=e.target.closest('button[data-id]');if(!b)return;const ids=EL.ids.filter(x=>x!==b.dataset.id);go(`elo/${ids.join(',')}/${EL.from}-${EL.to}`)};
});
ROUTES.elo=function(p){
  if(p[0]!=null){EL.ids=p[0].split(',').filter(x=>TM[x]).slice(0,3)}
  if(p[1]){const [a,b]=p[1].split('-').map(Number);if(a)EL.from=a;if(b)EL.to=b}
  EL.to=Math.min(EL.to,M.lastSeason);$('eFrom').value=EL.from;$('eTo').value=EL.to;
  const cols=['var(--c1)','var(--c2)','var(--c3)'];
  $('eChips').innerHTML=EL.ids.map((id,k)=>`<span class="chip"><i style="background:${cols[k]}"></i>${lg(id)}${esc(TM[id].nm)}<button data-id="${id}" aria-label="Remove">×</button></span>`).join('');
  drawElo();
};
function drawElo(){
  const svg=$('eSvg'),cols=['var(--c1)','var(--c2)','var(--c3)'];
  const lines=EL.ids.map(id=>{const pts=[];for(const i of TG[id]||[]){const s=G.s[i];if(s<EL.from||s>EL.to)continue;const h=gH(i)===id;const post=(h?G.eh[i]+G.dh[i]:G.ea[i]-G.dh[i]);pts.push([G.d[i],post,i,s])}return {id,pts}});
  const all=lines.flatMap(l=>l.pts);if(!all.length){svg.innerHTML='';return}
  const x0=Math.min(...all.map(p=>p[0])),x1=Math.max(...all.map(p=>p[0]));let y0=Math.min(...all.map(p=>p[1])),y1=Math.max(...all.map(p=>p[1]));y0=Math.floor((y0-20)/50)*50;y1=Math.ceil((y1+20)/50)*50;
  const yr=d=>new Date(D0+d*864e5).getUTCFullYear();
  const xt=ticks(yr(x0),yr(x1),8).map(y=>(Date.UTC(y,0,1)-D0)/864e5);
  const f=frame(svg,{x0,x1,y0,y1,xticks:xt,xfmt:d=>yr(d)});
  let out=f.ax+`<line x1="${f.pl}" x2="${f.W-f.pr}" y1="${f.Y(1505)}" y2="${f.Y(1505)}" stroke="var(--mute)" stroke-dasharray="4 4"/>`;
  const rows=[];
  lines.forEach((l,k)=>{if(!l.pts.length)return;let d='',prevS=null;for(const p of l.pts){const gap=prevS!=null&&p[3]-prevS>1;d+=(d&&!gap?'L':'M')+f.X(p[0]).toFixed(1)+','+f.Y(p[1]).toFixed(1);prevS=p[3]}
    out+=`<path d="${d}" fill="none" stroke="${cols[k]}" stroke-width="1.6"/>`;
    const best=l.pts.reduce((a,b)=>b[1]>a[1]?b:a),worst=l.pts.reduce((a,b)=>b[1]<a[1]?b:a);
    out+=`<text x="${f.X(best[0])}" y="${f.Y(best[1])-6}" text-anchor="middle" fill="${cols[k]}" font-size="14">★</text><text x="${f.X(worst[0])}" y="${f.Y(worst[1])+14}" text-anchor="middle" fill="${cols[k]}" font-size="12">▼</text>`;
    const cups=S.filter(x=>x.id===l.id&&x.cup&&x.s>=EL.from&&x.s<=EL.to);
    for(const c of cups){const last=[...l.pts].reverse().find(p=>p[3]===c.s);if(last)out+=`<text x="${f.X(last[0])}" y="${f.Y(last[1])-8}" text-anchor="middle" fill="${cols[k]}" font-size="11">◆</text>`}
    rows.push([l.id,best,worst,cups.length,l.pts]);
  });
  svg.innerHTML=out;
  const tip=$('eTip');
  svg.onmousemove=e=>{const b=svg.getBoundingClientRect(),mx=(e.clientX-b.left)/b.width*f.W;let bd=1e9,bp=null,bl=null;
    for(const l of lines)for(const p of l.pts){const d=Math.abs(f.X(p[0])-mx);if(d<bd){bd=d;bp=p;bl=l}}
    if(!bp||bd>20){tip.hidden=true;return}const i=bp[2],h=gH(i)===bl.id,o=h?gA(i):gH(i),gf=h?G.hs[i]:G.as[i],ga=h?G.as[i]:G.hs[i];
    tip.hidden=false;tip.innerHTML=`<b>${esc(tname(bl.id,G.s[i]))}</b><br>${dfmt(i)}${gPO(i)?' · playoffs':''}<br>${gf>ga?'W':gf<ga?'L':'T'} ${gf}–${ga}${gOT(i)?' '+gOT(i):''} ${h?'vs':'at'} ${esc(tname(o,G.s[i]))}<br>Elo ${Math.round(bp[1])}`;
    tip.style.left=Math.min(e.clientX-b.left+14,b.width-220)+'px';tip.style.top=Math.max(0,e.clientY-b.top-70)+'px'};
  svg.onmouseleave=()=>tip.hidden=true;
  $('eTbl').innerHTML=`<thead><tr><th class="l">Franchise</th><th>Best Elo</th><th class="l">When</th><th>Worst Elo</th><th class="l">When</th><th>Cups</th></tr></thead><tbody>${rows.map(([id,b,w,c])=>`<tr><td class="l">${lg(id)}${esc(TM[id].nm)}</td><td>${Math.round(b[1])}</td><td class="l">${dfmt(b[2])} (${tlink(id,b[3])})</td><td>${Math.round(w[1])}</td><td class="l">${dfmt(w[2])} (${tlink(id,w[3])})</td><td>${c}</td></tr>`).join('')}</tbody>`;
}

/* ---------------- team history ---------------- */
SETUPS.push(function setupTeam(){teamOptions($('tmSel'));$('tmSel').onchange=()=>go('team/'+$('tmSel').value);
  $('tmTbl').onclick=e=>{const tr=e.target.closest('tr[data-s]');if(tr)go(`season/${$('tmSel').value}/${tr.dataset.s}`)}});
ROUTES.team=function(p){
  const id=TM[p[0]]?p[0]:'MTL';$('tmSel').value=id;const t=TM[id],rows=S.filter(x=>x.id===id);
  const sum=k=>rows.reduce((a,x)=>a+(x[k]||0),0);
  const cups=rows.filter(x=>x.cup),finals=SR.filter(x=>(x.a===id||x.b===id)&&x.r===x.nr&&x.s>=1927);
  const sers=SR.filter(x=>(x.a===id||x.b===id)&&x.r>0),sw=sers.filter(x=>x.win===id).length;
  const best=rows.reduce((a,b)=>b.e1>a.e1?b:a);
  $('tmHead').innerHTML=`<div class="board"><div class="thead" style="border-color:${t.c1}">${lgsrc(id)?`<img class="blogo" src="${lgsrc(id)}" alt="">`:''}<div>${esc(t.nm)}<small>${t.names.map(n=>`${esc(n[2])} (${SL(n[0])}–${n[1]?SL(n[1]):'today'})`).join(' · ')}</small></div></div></div>`;
  // the four WHA clubs admitted in 1979: their WHA years are not NHL games and are not counted here
  const WHA={EDM:'Before 1979–80 the club played seven WHA seasons (1972–79), as the Alberta Oilers and then the Edmonton Oilers.',
    UTA:'Before 1979–80 the club played seven WHA seasons (1972–79) as the Winnipeg Jets, winning the Avco Cup three times (1976, 1978, 1979).',
    CAR:'Before 1979–80 the club played seven WHA seasons (1972–79) as the New England Whalers, winning the first Avco Cup (1973).',
    COL:'Before 1979–80 the club played seven WHA seasons (1972–79) as the Quebec Nordiques, winning the 1977 Avco Cup.'};
  if(WHA[id])$('tmHead').insertAdjacentHTML('beforeend',`<p class="note">${WHA[id]} Those seasons are not NHL games and are not counted on this site.</p>`);
  $('tmKpi').innerHTML=[[`${sum('w')}–${sum('l')}–${sum('t')}–${sum('otl')}`,'Regular season (W–L–T–OTL)'],[`${sum('pw')}–${sum('pl')}`,'Playoff games'],[`${sw}–${sers.length-sw}`,'Playoff series'],[cups.length,'Stanley Cups'],[finals.length,'Finals since 1927'],[rows.length,'Seasons'],[`${best.e1}`,`Best final Elo (${SL(best.s)})`]].map(k=>`<div class="kpi"><b>${k[0]}</b><span>${k[1]}</span></div>`).join('');
  const off=x=>(x.att-1)*x.mu,def=x=>(1-x.dfn)*x.mu;
  $('tmTbl').innerHTML=`<thead><tr><th class="l">Season</th><th class="l">Team</th><th>Record</th><th>Pts</th><th>GF</th><th>GA</th><th>Attack</th><th>Defence</th><th>Elo</th><th>Rank</th><th class="l">Coach</th><th class="l">Arena</th><th class="l">Playoffs</th></tr></thead><tbody>${[...rows].reverse().map(x=>`<tr data-s="${x.s}" class="${x.cup?'sel':''}"><td class="l">${SL(x.s)}</td><td class="l">${esc(x.nm)}</td><td>${recs(x)}</td><td>${x.pts}</td><td>${x.gf}</td><td>${x.ga}</td><td>${f2(off(x))}</td><td>${f2(def(x))}</td><td>${x.e1}</td><td>${x.rk}</td><td class="l">${esc((x.co||[]).map(c=>c[1]).join(', '))}</td><td class="l">${esc(x.arn||'')}</td><td class="l">${finish(x)}</td></tr>`).join('')}</tbody>`;
};

/* ---------------- season ---------------- */
SETUPS.push(function setupSeason(){teamOptions($('snTeam'));
  $('snTeam').onchange=()=>{yearOptions($('snYear'),$('snTeam').value,$('snYear').value);go(`season/${$('snTeam').value}/${$('snYear').value}`)};
  $('snYear').onchange=()=>go(`season/${$('snTeam').value}/${$('snYear').value}`);
  $('snLeague').onclick=e=>{const tr=e.target.closest('tr[data-id]');if(tr)go(`season/${tr.dataset.id}/${$('snYear').value}`)}});
ROUTES.season=function(p){
  const id=TM[p[0]]?p[0]:'MTL';$('snTeam').value=id;yearOptions($('snYear'),id);const y=YRS[id].includes(+p[1])?+p[1]:YRS[id][YRS[id].length-1];$('snYear').value=y;
  const x=SX[id+'|'+y],t=TM[id];
  $('snHead').innerHTML=`<div class="board" style="margin-top:16px"><div class="thead" style="border-color:${t.c1}">${lgsrc(id,y)?`<img class="blogo" src="${lgsrc(id,y)}" alt="">`:''}<div>${SL(y)} ${esc(x.nm)}<small>${recs(x)} · ${x.pts} points · ${x.gf}–${x.ga} goals · Elo ${x.e0} → ${x.e1} (rank ${x.rk}) · ${finish(x)}${x.co?' · Coach: '+(x.co||[]).map(c=>`<a class="lk" href="#coach/${encodeURIComponent(c[0])}">${esc(c[1])}</a>`).join(', '):''}${x.cap?' · Captain: '+esc(x.cap):''}${x.arn?' · '+esc(x.arn):''}</small></div></div></div>`;
  const gi=(TG[id]||[]).filter(i=>G.s[i]===y);
  $('snGames').innerHTML=`<thead><tr><th class="l">Date</th><th class="l">Opponent</th><th>Score</th><th>Win %</th><th>Elo ±</th></tr></thead><tbody>${gi.map(i=>{const h=gH(i)===id,o=h?gA(i):gH(i),gf=h?G.hs[i]:G.as[i],ga=h?G.as[i]:G.hs[i],ph=pHome(i),pw=h?ph:1-ph,dl=h?G.dh[i]:-G.dh[i];
    const r=gf>ga?'W':gf<ga?'L':'T';const sr=gPO(i)?SR.find(z=>z.s===y&&z.r===gRound(i)&&(z.a===id||z.b===id)):null;
    return `<tr class="${gPO(i)?'po':''}"><td class="l">${dfmt(i)}${gPO(i)?` <span class="pill">${esc(sr?sr.rn:'Playoffs')}</span>`:''}</td><td class="l">${gNeu(i)?'vs ':h?'':'at '}${lg(o,y)}<a class="lk" href="#season/${o}/${y}">${esc(tname(o,y))}</a></td><td class="${r==='W'?'w':r==='L'?'lo':''}">${r} ${gf}–${ga}${gOT(i)?' '+gOT(i):''}</td><td>${pct(pw)}</td><td>${f1(dl)}</td></tr>`}).join('')}</tbody>`;
  const lgr=S.filter(z=>z.s===y).sort((a,b)=>b.e1-a.e1);
  $('snLeague').innerHTML=`<thead><tr><th>#</th><th class="l">Team</th><th>Record</th><th>Pts</th><th>Elo</th><th class="l">Playoffs</th></tr></thead><tbody>${lgr.map((z,i)=>`<tr data-id="${z.id}" class="${z.id===id?'sel':''}"><td>${i+1}</td><td class="l">${lg(z.id,y)}${esc(z.nm)}</td><td>${recs(z)}</td><td>${z.pts}</td><td>${z.e1}</td><td class="l">${finish(z)}</td></tr>`).join('')}</tbody>`;
};
</script>
