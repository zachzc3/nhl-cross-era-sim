<script>
'use strict';
const LIB={};
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('could not load '+src));document.head.appendChild(s)})}
function libs(){return LIB.p||(LIB.p=Promise.all([window.d3?0:loadScript('https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js')]).then(()=>window.topojson?0:loadScript('https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js')))}
const lazy={};const once=(k,f)=>lazy[k]||(lazy[k]=f());

/* North America base map (U.S. states from the county topology, Canadian census divisions), shared by the arena map */
const NA={};
function naProj(W,H){return d3.geoConicConformal().parallels([42,58]).rotate([96,0]).fitExtent([[10,10],[W-10,H-10]],{type:'MultiPoint',coordinates:[[-125,24.5],[-66,24.5],[-123,52],[-60,50],[-95,56]]})}
function naBase(W,H){return once('na'+W+'x'+H,()=>Promise.all([libs(),J('counties.json'),J('canada.json')]).then(([_,us,ca])=>{
  NA.us=us;NA.ca=ca;const proj=naProj(W,H),pth=d3.geoPath(proj);
  const st=topojson.feature(us,us.objects.states).features.filter(f=>f.id!=='15'&&f.id!=='02');
  const prov={};for(const f of ca.features){(prov[f.properties.pr]=prov[f.properties.pr]||[]).push(f)}
  const svg=st.map(f=>`<path d="${pth(f)}" fill="var(--bg)" stroke="var(--line)" stroke-width=".7"/>`).join('')+ca.features.map(f=>`<path d="${pth(f)||''}" fill="var(--bg)" stroke="var(--line)" stroke-width=".35"/>`).join('');
  return {proj,svg}}))}

/* ---------------- coaches ---------------- */
let CO=null;
SETUPS.push(function setupCoach(){$('coSel').onchange=()=>go('coach/'+encodeURIComponent($('coSel').value))});
ROUTES.coach=async function(p){
  CO=CO||await J('coaches.json').then(cs=>{for(const c of cs){let w=0,l=0,t=0,pw=0,pl=0,cups=0,el=0,n=0,part=0;const tm={};
      for(const s of c.seasons){if(s.rec){w+=s.rec[0];l+=s.rec[1];t+=s.rec[2]}if(s.part)part++;if(s.po){pw+=s.po[0];pl+=s.po[1]}cups+=s.cup;el+=s.elo;n++;tm[s.t]=(tm[s.t]||0)+1}
      Object.assign(c,{w,l,t,pw,pl,cups,elo:Math.round(el/n),n,part,pct:(w+l+t)?(w+t/2)/(w+l+t):null,first:c.seasons[0].s,last:c.seasons[c.seasons.length-1].s,teams:Object.keys(tm).sort((a,b)=>tm[b]-tm[a])})}
    $('coSel').innerHTML=`<option value="">All coaches</option>`+[...cs].sort((a,b)=>a.name.split(' ').pop().localeCompare(b.name.split(' ').pop())).map(c=>`<option value="${esc(c.id)}">${esc(c.name)} (${c.first-1}–${c.last})</option>`).join('');
    sortTable($('coAll'),[['name','Coach',c=>`${esc(c.name)}${c.part?' *':''}`,'l'],['teams','Teams',c=>c.teams.map(t=>lg(t)).join(''),'l'],['first','From',c=>SL(c.first)],['n','Seasons'],['w','W'],['l','L'],['t','T/OTL'],['pct','Pct',c=>c.pct==null?'':c.pct.toFixed(3)],['pw','Playoff W'],['pl','Playoff L'],['cups','Cups'],['elo','Avg Elo']],cs,{k:'n',d:-1},c=>go('coach/'+encodeURIComponent(c.id)));
    return cs});
  const c=CO.find(x=>x.id===p[0]);$('coSel').value=c?c.id:'';$('coSeasonsCard').hidden=!c;
  if(!c){$('coHead').innerHTML='';return}
  $('coHead').innerHTML=`<div class="board" style="margin-top:16px"><div class="thead" style="border-color:${TM[c.teams[0]].c1}"><div>${esc(c.name)}<small>${SL(c.first)} to ${SL(c.last)} · ${c.teams.map(t=>esc(TM[t].nm)).join(', ')} · <a class="lk" href="https://en.wikipedia.org/wiki/${encodeURIComponent(c.id.replace(/ /g,'_'))}">Wikipedia</a></small></div></div></div>
  <div class="kpis">${[[`${c.w}–${c.l}–${c.t}`,'Regular season (W–L–T/OTL)'+(c.part?' *':'')],[c.pct==null?'–':c.pct.toFixed(3),'Points %'],[`${c.pw}–${c.pl}`,'Playoff games'],[c.cups,'Stanley Cups'],[c.n,'Seasons'],[c.elo,'Teams’ average final Elo']].map(k=>`<div class="kpi"><b>${k[0]}</b><span>${k[1]}</span></div>`).join('')}</div>`;
  $('coSeasons').innerHTML=`<thead><tr><th class="l">Season</th><th class="l">Team</th><th>Record</th><th>Playoffs</th><th>Elo</th><th class="l">Finish</th></tr></thead><tbody>${c.seasons.map(s=>`<tr data-k="${s.t}/${s.s}"><td class="l">${SL(s.s)}</td><td class="l">${lg(s.t,s.s)}${esc(s.nm)}</td><td>${s.rec?s.rec.join('–'):'part'}${s.part?' *':''}</td><td>${s.po?s.po.join('–'):''}</td><td>${s.elo}</td><td class="l">${s.fin?finish(SX[s.t+'|'+s.s]):'(left mid-season)'}</td></tr>`).join('')}</tbody>`;
  $('coSeasons').onclick=e=>{const tr=e.target.closest('tr[data-k]');if(tr)go('season/'+tr.dataset.k)};
};

/* ---------------- draft ---------------- */
const DR={};
SETUPS.push(function setupDraft(){
  teamOptions($('drTeam'));const ys=[];for(let y=1963;y<=M.lastSeason;y++)ys.push(y);
  for(const s of [$('drFrom'),$('drTo')])s.innerHTML=ys.map(y=>`<option>${y}</option>`).join('');$('drFrom').value=1963;$('drTo').value=M.lastSeason-1;
  for(const id of ['drTeam','drFrom','drTo','drRound','drPos','drNat'])$(id).onchange=()=>{DR.club=null;drawDraft()};
  seg('drHof',()=>drawDraft());
});
ROUTES.draft=async function(p){
  if(!DR.d){$('drKpi').innerHTML='<p class="note">Loading the draft…</p>';
    const [d,w]=await Promise.all([J('draft.json'),libs().then(()=>fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json').then(r=>r.json()))]);DR.d=d;DR.w=w;
    const nats={};for(const r of d.p)if(r[5])nats[r[5]]=(nats[r[5]]||0)+1;
    $('drNat').insertAdjacentHTML('beforeend',Object.entries(nats).sort((a,b)=>b[1]-a[1]).map(([n,c])=>`<option>${esc(n)}</option>`).join(''));
    DR.proj=d3.geoAzimuthalEqualArea().rotate([45,-55]).fitExtent([[10,10],[965,510]],{type:'MultiPoint',coordinates:[[-125,32],[-60,40],[30,60],[-100,60],[20,45]]});
    const pth=d3.geoPath(DR.proj);DR.base=topojson.feature(w,w.objects.countries).features.map(f=>`<path d="${pth(f)||''}" fill="var(--bg)" stroke="var(--line)" stroke-width=".7"/>`).join('');
    DR.xy=d.c.map(c=>c[1]==null?null:DR.proj([c[2],c[1]]));
    $('drMap').onclick=e=>{const c=e.target.closest('circle[data-c]');DR.club=c?+c.dataset.c:null;drawDraft()};
    $('drMap').onmousemove=e=>{const c=e.target.closest('circle[data-c]'),tip=$('drTip');if(!c){tip.hidden=true;return}const k=+c.dataset.c;tip.hidden=false;tip.innerHTML=`<b>${esc(DR.d.c[k][0])}</b><br>${c.dataset.n} picks${+c.dataset.h?`, ${c.dataset.h} Hall of Famers`:''}`;const b=$('drMap').getBoundingClientRect();tip.style.left=Math.min(e.clientX-b.left+12,b.width-200)+'px';tip.style.top=(e.clientY-b.top-40)+'px'};
    $('drMap').onmouseleave=()=>$('drTip').hidden=true}
  if(p[0]&&TM[p[0]])$('drTeam').value=p[0];
  drawDraft();
};
function drawDraft(){
  const d=DR.d;if(!d)return;const team=$('drTeam').value,a=+$('drFrom').value,b=+$('drTo').value,rd=$('drRound').value,pos=$('drPos').value,nat=$('drNat').value,hof=segv('drHof')==='hof';
  const [r0,r1]=rd?(rd.includes('-')?rd.split('-').map(Number):[+rd,+rd]):[0,99];
  const rows=d.p.filter(r=>r[0]>=a&&r[0]<=b&&(!team||r[6]===team)&&r[1]>=r0&&r[1]<=r1&&(!pos||r[4]===pos)&&(!nat||r[5]===nat)&&(!hof||r[9]));
  const byClub=new Map();for(const r of rows){const o=byClub.get(r[7])||{n:0,h:0};o.n++;o.h+=r[9];byClub.set(r[7],o)}
  const placed=rows.filter(r=>DR.xy[r[7]]).length;
  $('drKpi').innerHTML=[[rows.length,'Picks'],[rows.filter(r=>r[9]).length,'Hall of Famers'],[new Set(rows.map(r=>r[7])).size,'Clubs'],[new Set(rows.map(r=>r[5])).size,'Nationalities']].map(k=>`<div class="kpi"><b>${k[0]}</b><span>${k[1]}</span></div>`).join('');
  $('drUnplaced').textContent=`${rows.length-placed} of these picks came from clubs with no location on Wikipedia and are not on the map.`;
  const mx=Math.max(1,...[...byClub.values()].map(o=>o.n));
  $('drMap').innerHTML=DR.base+[...byClub.entries()].filter(([k])=>DR.xy[k]).sort((x,y)=>y[1].n-x[1].n).map(([k,o])=>{const [x,y]=DR.xy[k];const r=1.5+9*Math.sqrt(o.n/mx);return `<circle data-c="${k}" data-n="${o.n}" data-h="${o.h}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${team?TM[team].c1:'var(--acc)'}" fill-opacity=".55" stroke="${o.h?'#c9a227':DR.club===k?'var(--ink)':'none'}" stroke-width="${o.h?2:1.5}"/>`}).join('');
  const tally=(i,el)=>{const m={};for(const r of rows){const k=r[i]||'(not given)';const o=m[k]||(m[k]={n:0,h:0,f:0});o.n++;o.h+=r[9];if(r[1]===1)o.f++}
    el.innerHTML=`<thead><tr><th class="l">${i===5?'Nationality':'League'}</th><th>Picks</th><th>1st round</th><th>Hall of Fame</th></tr></thead><tbody>${Object.entries(m).sort((x,y)=>y[1].n-x[1].n).slice(0,60).map(([k,o])=>`<tr><td class="l">${esc(k)}</td><td>${o.n}</td><td>${o.f}</td><td>${o.h}</td></tr>`).join('')}</tbody>`};
  tally(5,$('drNats'));tally(8,$('drLeagues'));
  const list=(DR.club!=null?rows.filter(r=>r[7]===DR.club):rows).slice().sort((x,y)=>x[0]-y[0]||x[2]-y[2]);
  $('drListH').textContent=DR.club!=null?`Picks from ${d.c[DR.club][0]}`:`Picks${list.length>600?' (first 600 shown; narrow the filters)':''}`;
  $('drList').innerHTML=`<thead><tr><th class="l">Draft</th><th>Round</th><th>Pick</th><th class="l">Player</th><th>Pos</th><th class="l">Nationality</th><th class="l">Team</th><th class="l">From</th></tr></thead><tbody>${list.slice(0,600).map(r=>`<tr><td class="l">${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td class="l">${esc(r[3])}${r[9]?' <span class="trophy" title="Hockey Hall of Fame">★</span>':''}</td><td>${r[4]}</td><td class="l">${esc(r[5])}</td><td class="l">${lg(r[6])}${esc(tname(r[6],r[0]+1))}</td><td class="l">${esc(d.c[r[7]][0])}${r[8]?' ('+esc(r[8])+')':''}</td></tr>`).join('')}</tbody>`;
}

/* ---------------- arenas ---------------- */
const AR={};
SETUPS.push(function setupArena(){teamOptions($('arTeam'));seasonRange($('arFrom'),$('arTo'),M.firstSeason,M.lastSeason);
  for(const id of ['arTeam','arFrom','arTo'])$(id).onchange=()=>{AR.sel=null;drawArenas()}});
ROUTES.arenas=async function(p){
  if(!AR.d){const [d,base]=await Promise.all([J('arenas.json'),naBase(975,560)]);AR.d=d;AR.base=base;
    for(const a of d.a){a.main=Object.entries(a.ten).sort((x,y)=>y[1][2]-x[1][2])[0][0]}
    $('arMap').onclick=e=>{const c=e.target.closest('[data-a]');if(c)go('arenas/'+encodeURIComponent(AR.d.a[+c.dataset.a].id))};
    $('arMap').onmousemove=e=>{const c=e.target.closest('[data-a]'),tip=$('arTip');if(!c){tip.hidden=true;return}const a=AR.d.a[+c.dataset.a];tip.hidden=false;tip.innerHTML=`<b>${esc(a.names[a.names.length-1])}</b><br>${Object.entries(a.ten).map(([t,v])=>`${esc(tname(t,v[1]))} ${SL(v[0])}–${SL(v[1])}`).join('<br>')}`;const b=$('arMap').getBoundingClientRect();tip.style.left=Math.min(e.clientX-b.left+12,b.width-230)+'px';tip.style.top=(e.clientY-b.top-50)+'px'};
    $('arMap').onmouseleave=()=>$('arTip').hidden=true;
    drawHfa()}
  AR.sel=p[0]?AR.d.a.findIndex(a=>a.id===p[0]):null;if(AR.sel<0)AR.sel=null;
  if(p[0]&&TM[p[0]]){$('arTeam').value=p[0];AR.sel=null}
  drawArenas();
};
function drawArenas(){
  const d=AR.d,team=$('arTeam').value,a0=+$('arFrom').value,a1=+$('arTo').value,proj=AR.base.proj;
  const ok=a=>(!team||a.ten[team])&&a.last>=a0&&a.first<=a1;
  const list=d.a.map((a,i)=>[a,i]).filter(([a])=>ok(a));
  const mx=Math.max(...d.a.map(a=>a.g));
  $('arMap').innerHTML=AR.base.svg+list.sort((x,y)=>y[0].g-x[0].g).map(([a,i])=>{const xy=proj([a.lon,a.lat]);if(!xy)return'';const r=3+10*Math.sqrt(a.g/mx),gone=a.last<M.lastSeason;
    return `<circle data-a="${i}" cx="${xy[0].toFixed(1)}" cy="${xy[1].toFixed(1)}" r="${r.toFixed(1)}" fill="${TM[a.main].c1}" fill-opacity="${gone?.3:.8}" stroke="${AR.sel===i?'var(--ink)':'#fff'}" stroke-width="${AR.sel===i?2.5:.8}"/>`}).join('');
  const rows=list.map(([a])=>({id:a.id,name:a.names[a.names.length-1],a,tenants:Object.keys(a.ten).length,first:a.first,last:a.last,cap:a.cap,g:a.g,pct:a.g?(a.w+a.t/2)/a.g:null,edge:a.edge,opened:a.opened}));
  sortTable($('arTbl'),[['name','Arena',r=>`${esc(r.name)}${r.a.names.length>1?`<br><small class="note">${esc(r.a.names.slice(0,-1).join(', '))}</small>`:''}`,'l'],['tenants','Teams',r=>Object.keys(r.a.ten).map(t=>lg(t,r.a.ten[t][1])).join(''),'l'],['first','First NHL season',r=>SL(r.first)],['last','Last',r=>r.last>=M.lastSeason?'today':SL(r.last)],['opened','Opened'],['cap','Capacity',r=>r.cap?r.cap.toLocaleString():''],['g','Home games'],['pct','Home pts %',r=>r.pct==null?'':r.pct.toFixed(3)],['edge','Home edge',r=>r.edge==null?'':f2(r.edge)]],rows,{k:'g',d:-1},r=>go('arenas/'+encodeURIComponent(r.id)));
  const a=AR.sel!=null?d.a[AR.sel]:null;
  $('arOne').innerHTML=a?`<div class="card" style="margin-top:18px"><h2>${esc(a.names[a.names.length-1])}</h2><p>${esc(a.loc)}${a.opened?` · opened ${a.opened}`:''}${a.closed?` · closed ${a.closed}`:''}${a.cap?` · hockey capacity ${a.cap.toLocaleString()}`:''}${a.names.length>1?` · also ${esc(a.names.slice(0,-1).join(', '))}`:''}</p>
    <table><thead><tr><th class="l">Team</th><th>Seasons</th><th class="l">Years</th></tr></thead><tbody>${Object.entries(a.ten).map(([t,v])=>`<tr><td class="l">${lg(t,v[1])}${esc(tname(t,v[1]))}</td><td>${v[2]}</td><td class="l">${SL(v[0])} to ${SL(v[1])}</td></tr>`).join('')}</tbody></table>
    <p class="note">${a.g} home games: ${a.w}–${a.l}–${a.t} · home edge ${a.edge==null?'–':f2(a.edge)} goals a game. <a href="https://en.wikipedia.org/wiki/${encodeURIComponent(a.id.replace(/ /g,'_'))}">Wikipedia</a></p></div>`:'';
}
function drawHfa(){
  const by={};for(let i=0;i<NG;i++){if(gPO(i)||gNeu(i))continue;const s=G.s[i];const o=by[s]||(by[s]={n:0,v:0});o.n++;o.v+=G.hs[i]-G.as[i]-(G.eh[i]-G.ea[i])*M.gdPerElo}
  const pts=Object.entries(by).map(([s,o])=>[+s,o.v/o.n]);const svg=$('arHfa');
  const f=frame(svg,{x0:M.firstSeason,x1:M.lastSeason,y0:-.2,y1:Math.max(1.2,...pts.map(p=>p[1])),yfmt:v=>v.toFixed(1)});
  svg.innerHTML=f.ax+`<line x1="${f.pl}" x2="${f.W-f.pr}" y1="${f.Y(0)}" y2="${f.Y(0)}" stroke="var(--mute)"/>`+`<path d="${pts.map((p,i)=>(i?'L':'M')+f.X(p[0]).toFixed(1)+','+f.Y(p[1]).toFixed(1)).join('')}" fill="none" stroke="var(--acc)" stroke-width="2"/>`+pts.map(p=>`<circle cx="${f.X(p[0])}" cy="${f.Y(p[1])}" r="2.2" fill="var(--acc)"><title>${SL(p[0])}: ${f2(p[1])}</title></circle>`).join('');
}

/* ---------------- rivalries ---------------- */
const RV={};
SETUPS.push(function setupRiv(){teamOptions($('rvA'));$('rvA').insertAdjacentHTML('afterbegin','<option value="">All teams</option>');teamOptions($('rvB'));
  $('rvA').onchange=()=>go('rivalries/'+($('rvA').value||''));$('rvB').onchange=()=>go(`rivalries/${$('rvA').value}-${$('rvB').value}`);seg('rvSort',()=>drawRivList())});
function h2h(a,b){
  const out={g:0,w:0,l:0,t:0,gf:0,ga:0,pw:0,pl:0,games:[],ser:[]};
  for(const i of TG[a]||[]){const h=gH(i),o=h===a?gA(i):h;if(o!==b)continue;const gf=h===a?G.hs[i]:G.as[i],ga=h===a?G.as[i]:G.hs[i];out.g++;out.gf+=gf;out.ga+=ga;
    if(gf>ga){out.w++;if(gPO(i))out.pw++}else if(gf<ga){out.l++;if(gPO(i))out.pl++}else out.t++;out.games.push(i)}
  out.ser=SR.filter(x=>x.r>0&&((x.a===a&&x.b===b)||(x.a===b&&x.b===a)));return out;
}
ROUTES.rivalries=async function(p){
  RV.k=RV.k||await J('rivalries.json');
  const [a,b]=(p[0]||'').split('-');$('rvA').value=TM[a]?a:'';
  const opp=new Set();if(TM[a])for(const i of TG[a])opp.add(gH(i)===a?gA(i):gH(i));
  $('rvB').innerHTML='<option value="">Their rivals…</option>'+[...opp].sort((x,y)=>TM[x].nm.localeCompare(TM[y].nm)).map(t=>`<option value="${t}">${esc(TM[t].nm)}</option>`).join('');$('rvB').value=TM[b]?b:'';
  RV.a=TM[a]?a:'';drawRivList();
  if(!TM[a]||!TM[b]){$('rvOne').innerHTML='';return}
  const r=h2h(a,b),kr=RV.k.find(x=>(x[0]===a&&x[1]===b)||(x[0]===b&&x[1]===a));
  const ptsA=kr?(kr[0]===a?kr[2]:kr[3]):null,ptsB=kr?(kr[0]===a?kr[3]:kr[2]):null;
  // series lead game by game, streaks
  let lead=0,pts=[],cur=0,curT='',best={[a]:0,[b]:0};for(const i of r.games){const h=gH(i),gf=h===a?G.hs[i]:G.as[i],ga=h===a?G.as[i]:G.hs[i];const w=gf>ga?a:gf<ga?b:'';lead+=w===a?1:w===b?-1:0;pts.push([G.d[i],lead,i]);
    if(w&&w===curT)cur++;else{cur=w?1:0;curT=w}if(w&&cur>best[w])best[w]=cur}
  const sw=r.ser.filter(x=>x.win===a).length;
  const dec={};for(const i of r.games){const dd=Math.floor(G.s[i]/10)*10;const o=dec[dd]||(dec[dd]={w:0,l:0,t:0});const h=gH(i),gf=h===a?G.hs[i]:G.as[i],ga=h===a?G.as[i]:G.hs[i];if(gf>ga)o.w++;else if(gf<ga)o.l++;else o.t++}
  $('rvOne').innerHTML=`<div class="board" style="margin-top:16px"><div class="teams"><div class="tm a" style="--a:${TM[a].c1}"><div class="tid">${lgsrc(a)?`<img class="blogo" src="${lgsrc(a)}" alt="">`:''}<div><div class="nm">${esc(TM[a].nm)}</div><div class="rec">${ptsA!=null?`Fans give the ${esc(nick(TM[b].nm))} ${ptsA} rivalry points`:''}</div></div></div><div class="sc">${r.w}</div></div>
  <div class="tm b" style="--b:${TM[b].c1===TM[a].c1?TM[b].c2:TM[b].c1}"><div class="tid">${lgsrc(b)?`<img class="blogo" src="${lgsrc(b)}" alt="">`:''}<div><div class="nm">${esc(TM[b].nm)}</div><div class="rec">${ptsB!=null?`Fans give the ${esc(nick(TM[a].nm))} ${ptsB} rivalry points`:''}</div></div></div><div class="sc">${r.l}</div></div></div>
  <div class="facts"><div><b>${r.t}</b><span>Ties</span></div><div><b>${r.gf}–${r.ga}</b><span>Goals</span></div><div><b>${sw}–${r.ser.length-sw}</b><span>Playoff series (${r.pw}–${r.pl} in games)</span></div><div><b>${best[a]} / ${best[b]}</b><span>Longest winning streaks</span></div></div></div>
  <div class="grid2"><div class="card"><h2>The series lead, game by game</h2><div class="fig" style="height:260px"><svg id="rvSvg"></svg></div><p class="note">Above the line: ${esc(TM[a].nm)} ahead.</p></div>
  <div class="card"><h2>By decade</h2><table><thead><tr><th class="l">Decade</th><th>${esc(nick(TM[a].nm))}</th><th>${esc(nick(TM[b].nm))}</th><th>Ties</th></tr></thead><tbody>${Object.entries(dec).map(([d,o])=>`<tr><td class="l">${d}s</td><td>${o.w}</td><td>${o.l}</td><td>${o.t}</td></tr>`).join('')}</tbody></table>
  <h3>Playoff series</h3><table><tbody>${r.ser.map(x=>`<tr><td class="l">${SL(x.s)} ${esc(x.rn)}</td><td class="l">${esc(tname(x.win,x.s))} won ${Math.max(x.wa,x.wb)}–${Math.min(x.wa,x.wb)}${x.t?` (${x.t} tied)`:''}</td></tr>`).join('')||'<tr><td class="l">None</td></tr>'}</tbody></table></div></div>
  <div class="card" style="margin-top:18px"><h2>Every meeting</h2><div class="scroll tall"><table><thead><tr><th class="l">Date</th><th class="l">Where</th><th>Score</th><th>${esc(nick(TM[a].nm))} win %</th></tr></thead><tbody>${[...r.games].reverse().map(i=>{const h=gH(i),gf=h===a?G.hs[i]:G.as[i],ga=h===a?G.as[i]:G.hs[i],p=h===a?pHome(i):1-pHome(i);return `<tr class="${gPO(i)?'po':''}"><td class="l">${dfmt(i)}${gPO(i)?' <span class="pill">playoffs</span>':''}</td><td class="l">${gNeu(i)?'neutral':h===a?'home':'away'}</td><td class="${gf>ga?'w':gf<ga?'lo':''}">${gf}–${ga}${gOT(i)?' '+gOT(i):''}</td><td>${pct(p)}</td></tr>`}).join('')}</tbody></table></div></div>`;
  const svg=$('rvSvg');if(pts.length){const ys=pts.map(q=>q[1]);const f=frame(svg,{x0:pts[0][0],x1:pts[pts.length-1][0],y0:Math.min(0,...ys),y1:Math.max(0,...ys),xticks:ticks(G.s[pts[0][2]],G.s[pts[pts.length-1][2]],6).map(y=>(Date.UTC(y,0,1)-D0)/864e5),xfmt:d=>new Date(D0+d*864e5).getUTCFullYear()});
    svg.innerHTML=f.ax+`<line x1="${f.pl}" x2="${f.W-f.pr}" y1="${f.Y(0)}" y2="${f.Y(0)}" stroke="var(--mute)"/><path d="${pts.map((q,i)=>(i?'L':'M')+f.X(q[0]).toFixed(1)+','+f.Y(q[1]).toFixed(1)).join('')}" fill="none" stroke="var(--acc)" stroke-width="2"/>`}
};
function drawRivList(){
  const sort=segv('rvSort'),a=RV.a;let rows;
  if(sort==='pts'){rows=RV.k.filter(x=>!a||x[0]===a||x[1]===a).map(x=>{const r=h2h(x[0],x[1]);return{a:x[0],b:x[1],pa:x[2],pb:x[3],tot:x[2]+x[3],...r}})}
  else{const pairs=new Map();for(let i=0;i<NG;i++){const h=gH(i),v=gA(i);if(a&&h!==a&&v!==a)continue;const k=h<v?h+'-'+v:v+'-'+h;pairs.set(k,(pairs.get(k)||0)+1)}
    rows=[...pairs.entries()].filter(([k,n])=>n>=20).map(([k])=>{const [x,y]=k.split('-');const kr=RV.k.find(z=>(z[0]===x&&z[1]===y)||(z[0]===y&&z[1]===x));const r=h2h(x,y);return{a:x,b:y,pa:kr?(kr[0]===x?kr[2]:kr[3]):null,pb:kr?(kr[0]===x?kr[3]:kr[2]):null,tot:kr?kr[2]+kr[3]:null,...r}});
    rows.sort(sort==='g'?(p,q)=>q.g-p.g:(p,q)=>Math.abs(p.w-p.l)/p.g-Math.abs(q.w-q.l)/q.g||q.g-p.g);rows=rows.slice(0,100)}
  $('rvListH').textContent=sort==='pts'?'The rivalries fans feel most':sort==='g'?'Most-played series':'The closest series (20+ games)';
  $('rvList').innerHTML=`<thead><tr><th class="l">Rivalry</th><th>Rivalry points</th><th>Games</th><th>Record</th><th>Playoff series</th></tr></thead><tbody>${rows.map(r=>{const sw=r.ser.filter(x=>x.win===r.a).length;return `<tr data-k="${r.a}-${r.b}"><td class="l">${lg(r.a)}${esc(TM[r.a].nm)} – ${lg(r.b)}${esc(TM[r.b].nm)}</td><td>${r.tot!=null?`${r.pa} + ${r.pb}`:''}</td><td>${r.g}</td><td>${r.w}–${r.t}–${r.l}</td><td>${sw}–${r.ser.length-sw}</td></tr>`}).join('')}</tbody>`;
  $('rvList').onclick=e=>{const tr=e.target.closest('tr[data-k]');if(tr)go('rivalries/'+tr.dataset.k)};
}

/* ---------------- schedules ---------------- */
SETUPS.push(function setupSch(){const ys=[...new Set(S.map(x=>x.s))].reverse();$('scYear').innerHTML=ys.map(y=>`<option value="${y}">${SL(y)}</option>`).join('');teamOptions($('scTeam'));
  $('scYear').onchange=$('scTeam').onchange=()=>go(`schedules/${$('scYear').value}${$('scTeam').value?'/'+$('scTeam').value:''}`);
  for(const id of ['scTbl','scHard','scEasy','scRoad'])$(id).addEventListener('click',e=>{const tr=e.target.closest('tr[data-k]');if(tr)go('schedules/'+tr.dataset.k)});
  drawSosAll()});
const SOS={};
function sosOf(id,y){const k=id+'|'+y;if(SOS[k])return SOS[k];let n=0,e=0,opp=0;const games=[];
  for(const i of TG[id]||[]){if(G.s[i]!==y||gPO(i))continue;const h=gH(i)===id,o=h?G.ea[i]:G.eh[i],hfa=gNeu(i)?0:h?M.elo.HFA:-M.elo.HFA;const p=1/(1+Math.pow(10,-(1505-o+hfa)/400));n++;e+=p;opp+=o;games.push([i,p])}
  return SOS[k]={n,e:n?e/n:null,opp:n?opp/n:null,games}}
function drawSosAll(){
  const rows=S.filter(x=>x.gp>=20&&x.s!==2005).map(x=>{const s=sosOf(x.id,x.s);return{x,e:s.e,opp:s.opp}});
  const r=[...rows].sort((p,q)=>p.e-q.e);const row=o=>`<tr data-k="${o.x.s}/${o.x.id}"><td class="l">${lg(o.x.id,o.x.s)}${SL(o.x.s)} ${esc(o.x.nm)}</td><td>${(o.e*100).toFixed(1)}%</td><td>${Math.round(o.opp)}</td><td>${recs(o.x)}</td></tr>`;
  const head='<thead><tr><th class="l">Team-season</th><th>Avg team expects</th><th>Opp. Elo</th><th>Record</th></tr></thead>';
  $('scHard').innerHTML='<caption style="text-align:left;font-weight:600">Hardest</caption>'+head+'<tbody>'+r.slice(0,15).map(row).join('')+'</tbody>';
  $('scEasy').innerHTML='<caption style="text-align:left;font-weight:600">Easiest</caption>'+head+'<tbody>'+r.slice(-15).reverse().map(row).join('')+'</tbody>';
  const road=C.filter(c=>c.cup&&c.s>=1918).map(c=>{const ser=SR.filter(x=>x.s===c.s&&x.r>0&&(x.a===c.cup||x.b===c.cup));const opps=ser.map(x=>x.a===c.cup?x.b:x.a);
    const el=opps.map((o,k)=>{const gi=(TG[o]||[]).find(i=>G.s[i]===c.s&&gPO(i)&&gRound(i)===ser[k].r);return gi==null?SX[o+'|'+c.s].e1:(gH(gi)===o?G.eh[gi]:G.ea[gi])});
    return{c,opps,avg:el.length?el.reduce((a,b)=>a+b,0)/el.length:0}}).filter(o=>o.opps.length).sort((p,q)=>q.avg-p.avg);
  $('scRoad').innerHTML=`<thead><tr><th class="l">Champion</th><th>Opponents' avg Elo</th><th class="l">Beat</th></tr></thead><tbody>${road.map(o=>`<tr data-k="${o.c.s}/${o.c.cup}"><td class="l">${lg(o.c.cup,o.c.s)}${SL(o.c.s)} ${esc(tname(o.c.cup,o.c.s))}</td><td>${Math.round(o.avg)}</td><td class="l">${o.opps.map(t=>esc(nick(tname(t,o.c.s)))).join(', ')}</td></tr>`).join('')}</tbody>`;
}
ROUTES.schedules=function(p){
  const y=S.some(x=>x.s===+p[0])?+p[0]:M.lastSeason-1;$('scYear').value=y;const id=TM[p[1]]&&SX[p[1]+'|'+y]?p[1]:'';$('scTeam').value=id;
  if(id){const s=sosOf(id,y);$('scH').textContent=`${SL(y)} ${tname(id,y)}: game by game`;
    $('scTbl').innerHTML=`<thead><tr><th class="l">Date</th><th class="l">Opponent</th><th>Opp. Elo</th><th>Avg team's chance</th><th>Their chance</th><th>Result</th></tr></thead><tbody>${s.games.map(([i,pa])=>{const h=gH(i)===id,o=h?gA(i):gH(i),gf=h?G.hs[i]:G.as[i],ga=h?G.as[i]:G.hs[i];return `<tr><td class="l">${dfmt(i)}</td><td class="l">${h?'':'at '}${lg(o,y)}${esc(tname(o,y))}</td><td>${Math.round(h?G.ea[i]:G.eh[i])}</td><td>${pct(pa)}</td><td>${pct(h?pHome(i):1-pHome(i))}</td><td class="${gf>ga?'w':gf<ga?'lo':''}">${gf}–${ga}${gOT(i)?' '+gOT(i):''}</td></tr>`}).join('')}</tbody>`}
  else{$('scH').textContent=`${SL(y)}: strength of schedule`;
    const rows=S.filter(x=>x.s===y).map(x=>({x,...sosOf(x.id,y)})).sort((a,b)=>a.e-b.e);
    $('scTbl').innerHTML=`<thead><tr><th>#</th><th class="l">Team</th><th>Avg team expects</th><th>Opp. Elo</th><th>Record</th><th>Pts %</th></tr></thead><tbody>${rows.map((r,i)=>`<tr data-k="${y}/${r.x.id}"><td>${i+1}</td><td class="l">${lg(r.x.id,y)}${esc(r.x.nm)}</td><td>${(r.e*100).toFixed(1)}%</td><td>${Math.round(r.opp)}</td><td>${recs(r.x)}</td><td>${(r.x.pts/(2*r.x.gp)*100).toFixed(1)}%</td></tr>`).join('')}</tbody>`}
  const rows=S.filter(x=>x.s===y).map(x=>({x,...sosOf(x.id,y)}));const svg=$('scSvg');
  const es=rows.map(r=>r.e),ps=rows.map(r=>r.x.pts/(2*r.x.gp));
  const f=frame(svg,{x0:Math.min(...es)-.01,x1:Math.max(...es)+.01,y0:Math.min(...ps)-.03,y1:Math.max(...ps)+.03,yfmt:v=>Math.round(v*100)+'%',xfmt:v=>(v*100).toFixed(0)+'%'});
  svg.innerHTML=f.ax+rows.map((r,k)=>`<circle cx="${f.X(es[k])}" cy="${f.Y(ps[k])}" r="${r.x.id===id?8:5.5}" fill="${TM[r.x.id].c1}" stroke="${r.x.id===id?'var(--ink)':'#fff'}" stroke-width="1.2"><title>${esc(r.x.nm)}: schedule ${(es[k]*100).toFixed(1)}%, points ${(ps[k]*100).toFixed(1)}%</title></circle>`).join('');
};

/* ---------------- playoffs ---------------- */
SETUPS.push(function setupPO(){$('poYear').insertAdjacentHTML('beforeend',[...C].reverse().filter(c=>SR.some(x=>x.s===c.s)).map(c=>`<option value="${c.s}">${SL(c.s)}</option>`).join(''));$('poYear').onchange=()=>go('playoffs/'+$('poYear').value);
  const rows=C.filter(c=>c.s<M.lastSeason||c.cup).map(c=>({...c,nm:c.cup?tname(c.cup,c.s):'',ruN:c.ru?tname(c.ru,c.s):''}));
  sortTable($('poChamps'),[['s','Season',r=>SL(r.s),'l'],['nm','Champion',r=>r.cup?`${lg(r.cup,r.s)}${esc(r.nm)}`:`<i>No NHL winner</i>`,'l'],['ruN','Runner-up',r=>r.ru?esc(r.ruN):'','l'],['fs','Final'],['elo','Champion Elo',r=>r.elo??''],['note','',r=>esc(r.note),'l']],rows,{k:'s',d:-1},r=>go('playoffs/'+r.s));
  const fr=T.map(t=>{const rs=S.filter(x=>x.id===t.id),ser=SR.filter(x=>x.r>0&&(x.a===t.id||x.b===t.id));return{id:t.id,nm:t.nm,cups:rs.filter(x=>x.cup).length,fin:SR.filter(x=>x.r===x.nr&&x.s>=1927&&(x.a===t.id||x.b===t.id)).length,app:rs.filter(x=>x.po!=null).length,seasons:rs.length,sw:ser.filter(x=>x.win===t.id).length,sl:ser.filter(x=>x.win!==t.id).length,pw:rs.reduce((a,x)=>a+(x.pw||0),0),pl:rs.reduce((a,x)=>a+(x.pl||0),0),last:(rs.filter(x=>x.cup).pop()||{}).s}});
  sortTable($('poFr'),[['nm','Franchise',r=>`${lg(r.id)}${esc(r.nm)}`,'l'],['cups','Cups'],['fin','Finals'],['app','Playoff years'],['seasons','Seasons'],['sw','Series won'],['sl','Series lost'],['pw','Games W'],['pl','Games L'],['last','Last Cup',r=>r.last?SL(r.last):'']],fr,{k:'cups',d:-1},r=>go('team/'+r.id));
});
ROUTES.playoffs=function(p){
  const y=+p[0];$('poYear').value=SR.some(x=>x.s===y)?y:'';
  if(!SR.some(x=>x.s===y)){$('poOne').innerHTML='';return}
  const c=C.find(z=>z.s===y),ser=SR.filter(x=>x.s===y).sort((a,b)=>b.r-a.r||a.d0.localeCompare(b.d0));
  $('poOne').innerHTML=`<div class="card" style="margin-top:16px"><h2>${SL(y)} playoffs${c&&c.cup?`: ${lg(c.cup,y)}${esc(tname(c.cup,y))}`:''}</h2>${c&&c.note?`<p class="note">${esc(c.note)}</p>`:''}
  <table class="click"><thead><tr><th class="l">Round</th><th class="l">Winner</th><th class="l">Loser</th><th>Games</th><th>Goals</th><th>Winner's series chance</th></tr></thead><tbody>${ser.map(x=>{const w=x.win,l=x.a===w?x.b:x.a,ww=x.a===w?x.wa:x.wb,lw=x.a===w?x.wb:x.wa,gw=x.a===w?x.ga:x.gb,gl=x.a===w?x.gb:x.ga;const pr=seriesChance(x,w);
    return `<tr data-k="${w}/${y}"><td class="l">${esc(x.rn)}</td><td class="l">${lg(w,y)}${esc(tname(w,y))}</td><td class="l">${lg(l,y)}${esc(tname(l,y))}</td><td>${ww}–${lw}${x.t?`–${x.t}`:''}</td><td>${gw}–${gl}</td><td>${pr==null?'':pct(pr)}</td></tr>`}).join('')}</tbody></table>
  <p class="note">Series chance: from the two teams' Elo going into the series' first game, a best-of-${y>=1987?7:'n'} with home ice as scheduled (a rough guide for the short and total-goals series of the early years).</p></div>`;
  $('poOne').querySelector('table').onclick=e=>{const tr=e.target.closest('tr[data-k]');if(tr)go('season/'+tr.dataset.k)};
};
// chance that team w wins series x, from Elo before its first game: best of (games played, rounded up to 3/5/7), alternating home ice 2-2-1-1-1
function seriesChance(x,w){
  const gi=(TG[x.a]||[]).filter(i=>G.s[i]===x.s&&gPO(i)&&gRound(i)===x.r&&(gH(i)===x.b||gA(i)===x.b));if(!gi.length)return null;
  const i0=gi[0],ea=gH(i0)===w?G.eh[i0]:G.ea[i0],eb=gH(i0)===w?G.ea[i0]:G.eh[i0],wHome=gH(i0)===w;
  const n=Math.max(x.wa,x.wb),bestOf=n>=4?7:n===3?5:n===2?3:1;const need=Math.ceil(bestOf/2);
  const hp=[1,1,0,0,1,0,1];const p=k=>{const home=hp[k]?wHome:!wHome;return 1/(1+Math.pow(10,-(ea-eb+(home?M.elo.HFA:-M.elo.HFA))/400))};
  const memo={};const f=(a,b,k)=>{if(a===need)return 1;if(b===need)return 0;const key=a+','+b;if(memo[key]!=null)return memo[key];const q=p(k);return memo[key]=q*f(a+1,b,k+1)+(1-q)*f(a,b+1,k+1)};
  return f(0,0,0);
}

/* ---------------- upsets ---------------- */
SETUPS.push(function setupUp(){teamOptions($('upTeam'));seasonRange($('upFrom'),$('upTo'),M.firstSeason,M.lastSeason);
  for(const id of ['upTeam','upFrom','upTo'])$(id).onchange=drawUp;seg('upKind',drawUp);
  $('upTbl').onclick=e=>{const tr=e.target.closest('tr[data-k]');if(tr)go(tr.dataset.k)};
  const by={};for(let i=0;i<NG;i++){if(G.hs[i]===G.as[i])continue;const p=pHome(i),hw=G.hs[i]>G.as[i];const o=by[G.s[i]]||(by[G.s[i]]={n:0,u:0});o.n++;if((hw&&p<.5)||(!hw&&p>.5))o.u++}
  UPS.season=Object.entries(by).map(([s,o])=>[+s,o.u/o.n]);});
const UPS={};
ROUTES.upsets=function(){drawUp();const svg=$('upSvg'),pts=UPS.season;const f=frame(svg,{x0:M.firstSeason,x1:M.lastSeason,y0:.2,y1:.5,yfmt:v=>Math.round(v*100)+'%'});
  svg.innerHTML=f.ax+`<path d="${pts.map((p,i)=>(i?'L':'M')+f.X(p[0]).toFixed(1)+','+f.Y(p[1]).toFixed(1)).join('')}" fill="none" stroke="var(--acc)" stroke-width="2"/>`+pts.map(p=>`<circle cx="${f.X(p[0])}" cy="${f.Y(p[1])}" r="2.2" fill="var(--acc)"><title>${SL(p[0])}: ${pct(p[1])}</title></circle>`).join('')};
function drawUp(){
  const team=$('upTeam').value,a=+$('upFrom').value,b=+$('upTo').value,kind=segv('upKind');
  if(kind==='series'){const rows=SR.filter(x=>x.r>0&&x.s>=a&&x.s<=b&&(!team||x.a===team||x.b===team)).map(x=>({x,p:seriesChance(x,x.win)})).filter(r=>r.p!=null).sort((p,q)=>p.p-q.p).slice(0,100);
    $('upH').textContent='The 100 biggest playoff series upsets';
    $('upTbl').innerHTML=`<thead><tr><th>#</th><th class="l">Season</th><th class="l">Round</th><th class="l">Winner</th><th class="l">Loser</th><th>Games</th><th>Winner's chance</th></tr></thead><tbody>${rows.map((r,k)=>{const x=r.x,w=x.win,l=x.a===w?x.b:x.a;return `<tr data-k="playoffs/${x.s}"><td>${k+1}</td><td class="l">${SL(x.s)}</td><td class="l">${esc(x.rn)}</td><td class="l">${lg(w,x.s)}${esc(tname(w,x.s))}</td><td class="l">${lg(l,x.s)}${esc(tname(l,x.s))}</td><td>${Math.max(x.wa,x.wb)}–${Math.min(x.wa,x.wb)}</td><td>${pct(r.p)}</td></tr>`}).join('')}</tbody>`;return}
  const rows=[];for(let i=0;i<NG;i++){const s=G.s[i];if(s<a||s>b||G.hs[i]===G.as[i])continue;if(kind==='po'&&!gPO(i))continue;const h=gH(i),v=gA(i);if(team&&h!==team&&v!==team)continue;
    const hw=G.hs[i]>G.as[i],p=hw?pHome(i):1-pHome(i);if(p<.3)rows.push([p,i])}
  rows.sort((x,y)=>x[0]-y[0]);$('upH').textContent=`The 100 biggest ${kind==='po'?'playoff ':''}upsets`;
  $('upTbl').innerHTML=`<thead><tr><th>#</th><th class="l">Date</th><th class="l">Winner</th><th class="l">Loser</th><th>Score</th><th>Winner's chance</th></tr></thead><tbody>${rows.slice(0,100).map(([p,i],k)=>{const hw=G.hs[i]>G.as[i],w=hw?gH(i):gA(i),l=hw?gA(i):gH(i),s=G.s[i];
    return `<tr data-k="season/${w}/${s}" class="${gPO(i)?'po':''}"><td>${k+1}</td><td class="l">${dfmt(i)}${gPO(i)?' <span class="pill">playoffs</span>':''}</td><td class="l">${lg(w,s)}${esc(tname(w,s))}${gNeu(i)?'':hw?' (home)':' (away)'}</td><td class="l">${lg(l,s)}${esc(tname(l,s))}</td><td>${Math.max(G.hs[i],G.as[i])}–${Math.min(G.hs[i],G.as[i])}${gOT(i)?' '+gOT(i):''}</td><td>${pct(p)}</td></tr>`}).join('')}</tbody>`;
}

/* ---------------- TV ratings ---------------- */
let RT=null;
ROUTES.ratings=async function(){
  RT=RT||await J('ratings.json');const F=RT.finals;
  const withV=F.filter(f=>f.avg&&f.avg[1]),best=withV.reduce((a,b)=>b.avg[1]>a.avg[1]?b:a,withV[0]),last=F[F.length-1],top=RT.top[0];
  $('raKpi').innerHTML=[[`${last.avg[1]?last.avg[1].toFixed(2)+'M':'–'}`,`${last.y} Final, average U.S. viewers`],[`${best.avg[1].toFixed(2)}M`,`Most watched Final since 2006 (${best.y})`],[top?`${top.v}M`:'',top?`Most watched game: ${top.d}`:''],[RT.wc.length?`${Math.max(...RT.wc.map(w=>w.viewers||0)).toFixed(2)}M`:'',`Best Winter Classic`]].map(k=>`<div class="kpi"><b>${k[0]}</b><span>${esc(k[1])}</span></div>`).join('');
  const svg=$('raSvg'),y0=1995,y1=Math.max(...F.map(f=>f.y));const mv=Math.max(...withV.map(f=>f.avg[1])),mr=Math.max(...F.map(f=>f.avg[0]||0));
  const fr=frame(svg,{x0:y0-.5,x1:y1+.5,y0:0,y1:mv*1.15,yfmt:v=>v+'M',xticks:ticks(y0,y1,10).filter(v=>v===Math.round(v)),pad:[14,40,28,44]});
  const bw=(fr.X(1)-fr.X(0))*.7,RY=v=>fr.Y(v/(mr*1.15)*mv*1.15);
  svg.innerHTML=fr.ax+F.filter(f=>f.avg&&f.avg[1]).map(f=>`<rect x="${fr.X(f.y)-bw/2}" y="${fr.Y(f.avg[1])}" width="${bw}" height="${fr.Y(0)-fr.Y(f.avg[1])}" fill="${f.teams[0]&&f.teams[0][0]?TM[f.teams.find(t=>t[1]===4)?.[0]||f.teams[0][0]].c1:'var(--acc)'}" opacity=".8"><title>${f.y}: ${f.avg[1]}M viewers, ${f.avg[0]} rating · ${f.teams.map(t=>esc(t[0]?TM[t[0]].nm:'')).join(' vs ')} · ${esc(f.net)}</title></rect>`).join('')
    +`<path d="${F.filter(f=>f.avg&&f.avg[0]).map((f,i)=>(i?'L':'M')+fr.X(f.y)+','+RY(f.avg[0])).join('')}" fill="none" stroke="var(--ink)" stroke-width="1.5"/>`+F.filter(f=>f.avg&&f.avg[0]).map(f=>`<circle cx="${fr.X(f.y)}" cy="${RY(f.avg[0])}" r="3" fill="var(--ink)"><title>${f.y}: rating ${f.avg[0]}</title></circle>`).join('')
    +ticks(0,mr*1.1,4).map(v=>`<text class="axis" x="${fr.W-fr.pr+6}" y="${RY(v)+4}" style="font-size:12px;fill:var(--mute)">${v}</text>`).join('');
  const gm=F.filter(f=>f.g.length);const mxg=[0,1,2,3,4,5,6].map(k=>Math.max(...gm.map(f=>f.g[k]&&f.g[k][1]||0)));
  $('raGames').innerHTML=`<thead><tr><th class="l">Final</th><th class="l">Network</th><th>Avg</th>${[1,2,3,4,5,6,7].map(k=>`<th>G${k}</th>`).join('')}</tr></thead><tbody>${[...gm].reverse().map(f=>`<tr><td class="l">${f.y} ${f.teams.map(t=>t[0]?lg(t[0],f.y)+esc(nick(tname(t[0],f.y)))+(t[1]!=null?' '+t[1]:''):'').join(' – ')}</td><td class="l" style="white-space:normal">${esc(f.net)}</td><td><b>${f.avg[1]??''}</b>${f.avg[0]?` (${f.avg[0]})`:''}</td>${[0,1,2,3,4,5,6].map(k=>{const g=f.g[k];return `<td>${g?`${g[1]===mxg[k]?'<b>':''}${g[1]??''}${g[1]===mxg[k]?'</b>':''}${g[0]?` (${g[0]})`:''}`:''}</td>`}).join('')}</tr>`).join('')}</tbody>`;
  $('raTop').innerHTML=`<thead><tr><th class="l">Game</th><th>Viewers</th><th>Rating</th><th class="l">Network</th></tr></thead><tbody>${RT.top.map(t=>`<tr><td class="l">${esc(t.d)}: ${esc(t.m)}, game ${esc(t.g)}</td><td>${t.v}M</td><td>${t.r}</td><td class="l">${esc(t.net)}</td></tr>`).join('')}</tbody>`;
  $('raWC').innerHTML=`<thead><tr><th class="l">Year</th><th>Viewers</th><th>Rating</th><th class="l">Network</th></tr></thead><tbody>${[...RT.wc].reverse().map(w=>`<tr><td class="l">${w.y}</td><td>${w.viewers??''}M</td><td>${w.rating??''}</td><td class="l">${esc(w.net)}</td></tr>`).join('')}</tbody>`;
  $('raCa').innerHTML=RT.ca.length?`<ul>${[...RT.ca].reverse().map(c=>`<li><b>${c.y}:</b> ${esc(c.text)}</li>`).join('')}</ul>`:'';
  // which teams' Finals drew more than their neighbours
  const v=withV.map(f=>{const nb=withV.filter(g=>g!==f&&Math.abs(g.y-f.y)<=3);const base=nb.reduce((a,g)=>a+g.avg[1],0)/nb.length;return{f,rel:f.avg[1]/base-1}});
  const by={};for(const r of v)for(const t of r.f.teams)if(t[0]){const o=by[t[0]]||(by[t[0]]={n:0,s:0,ys:[]});o.n++;o.s+=r.rel;o.ys.push(r.f.y)}
  $('raTeams').innerHTML=`<thead><tr><th class="l">Team</th><th>Finals</th><th>Against neighbouring years</th><th class="l">Years</th></tr></thead><tbody>${Object.entries(by).sort((a,b)=>b[1].s/b[1].n-a[1].s/a[1].n).map(([t,o])=>`<tr><td class="l">${lg(t)}${esc(TM[t].nm)}</td><td>${o.n}</td><td>${(o.s/o.n>0?'+':'')+(o.s/o.n*100).toFixed(0)}%</td><td class="l">${o.ys.join(', ')}</td></tr>`).join('')}</tbody>`;
};
</script>
