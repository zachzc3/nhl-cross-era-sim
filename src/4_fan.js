<script>
'use strict';
/* ---------------- fanbase ----------------
   The NFL simulator's county model (see its comments for the tuning history), run on U.S. counties and Canadian census divisions.
   Units: FN.c[i] = {id, nm, st, lat, lon, pop, ca}; st is the two-digit state FIPS code for a county, the province code for a division.
   Left out from the NFL model: the Latino rooting weights and the New York leans (hzT, lj, lg, camp), which came from NFL-specific notes.
   Added: nD (as the NFL model has it, but on: hockey's distant following is regional), cp and cu, how much more Canadians' and Americans' distant following leans to their own country's clubs; gone .8 rather than .9, since NHL relocations mostly left their fans behind (Quebec, Minnesota, Atlanta); ht applies inside the NHL's 50-mile territory;
   fans are counted with an interest weight (Canada 1; U.S. iu0 + iu1·exp(-miles to the nearest team / iud)). */
const FNP={a1:.6,a4:.2,d0:40,beta:3,lam:.8,decay:.95,pw:.25/4,ws:.3,ht:2,htm:50,hs:5,keep:.97,nd:.998,tv:.6,nk:1.2,tp:.3,tg:.25,tm:300,gone:.8,hm:.6,hd:40,hn:.1,hy:.8,hS:.7,hr:.3,hg:1,ik:.7,mk:40,ho:1,hoy:8,s2:.3,nD:400,cp:4,cu:2,iu0:.15,iu1:.45,iud:250};
const FN={d:null,cache:{},team:'',y:0,sel:null};
const PROV={NL:'Newfoundland and Labrador',PE:'Prince Edward Island',NS:'Nova Scotia',NB:'New Brunswick',QC:'Quebec',ON:'Ontario',MB:'Manitoba',SK:'Saskatchewan',AB:'Alberta',BC:'British Columbia',YT:'Yukon',NT:'Northwest Territories',NU:'Nunavut'};
const isCA=st=>/^[A-Z]/.test(st);
function fnLoc(id,y){const r=FN.d.loc[id];if(!r)return null;let c=null;for(const x of r){if(x[0]>y)break;c=x}return c||r[0]}
function fnMiles(la1,lo1,la2,lo2){const k=Math.PI/180,dx=(lo2-lo1)*k*Math.cos((la1+la2)/2*k),dy=(la2-la1)*k;return 3959*Math.sqrt(dx*dx+dy*dy)}
function fnState(lat,lon){const k=lat+','+lon;if(FN.stOf[k]==null){let b=1e9,s='';for(const c of FN.c){const d=fnMiles(lat,lon,c.lat,c.lon);if(d<b){b=d;s=c.st}}FN.stOf[k]=s}return FN.stOf[k]}
// population in a season, between censuses by straight line
function fnPop(i,y){const c=FN.c[i],a=FN.d.ph[c.id],cy=FN.d.cy;if(!a)return c.pop;if(y<=cy[0])return a[0];
  for(let k=1;k<cy.length;k++)if(y<=cy[k]){const f=(y-cy[k-1])/(cy[k]-cy[k-1]);return a[k-1]+(a[k]-a[k-1])*f}return a[a.length-1]}
function fnFeat(t,y){
  // homes (arenas within 100 miles count as one market), and the record-and-Cups score
  const homes=[];let tw=0,tn=0;
  for(let s=t.first;s<=y;s++){const q=SX[t.id+'|'+s];if(!q)continue;const L=fnLoc(t.id,s);
    if(L){let h=homes.find(h=>fnMiles(h.lat,h.lon,L[1],L[2])<100);if(!h)homes.push(h={lat:L[1],lon:L[2],n:0,last:s});
      if(s-h.last>1)h.n*=Math.pow(FNP.keep,s-h.last-1);h.n++;h.last=s;h.lat=L[1];h.lon=L[2]}
    // playoff wins: an NHL Cup run is 16 wins against the NFL's 3 or 4, so pw is scaled to match
    const sc=(q.cup?1:0)+FNP.pw*(q.pw||0)+FNP.ws*Math.max(0,(q.w-q.l-(q.otl||0))/Math.max(1,q.gp));
    tw+=Math.pow(FNP.decay,y-s)*sc;tn+=Math.pow(FNP.nd,Math.max(0,y-s))*sc*(FNP.tv+(1-FNP.tv)*Math.max(0,Math.min(1,(s-1952)/15)))}
  return {homes,tw,tn};
}
function fnPvRes(){
  // log page views against record-and-Cups and the home market's population (within 75 miles): the residual is popularity
  // that results and market size don't explain
  if(FN.pvr)return FN.pvr;const y=M.lastSeason-1,rows=[];
  for(const t of T){const v=FN.d.pv[t.id];if(!v||!SX[t.id+'|'+y])continue;const f=fnFeat(t,y),L=fnLoc(t.id,y);
    const mp=FN.c.reduce((a,c)=>a+(fnMiles(c.lat,c.lon,L[1],L[2])<75?c.pop:0),0);rows.push([t.id,Math.log(v),f.tw,Math.log(mp)])}
  const K=3,X=rows.map(r=>[1,r[2],r[3]]),Y=rows.map(r=>r[1]),A=X[0].map(()=>Array(K).fill(0)),b=Array(K).fill(0);
  X.forEach((x,i)=>{for(let p=0;p<K;p++){b[p]+=x[p]*Y[i];for(let q=0;q<K;q++)A[p][q]+=x[p]*x[q]}});
  for(let p=0;p<K;p++){for(let r=p+1;r<K;r++){const f=A[r][p]/A[p][p];for(let q=p;q<K;q++)A[r][q]-=f*A[p][q];b[r]-=f*b[p]}}
  const c=Array(K).fill(0);for(let p=K-1;p>=0;p--){let s=b[p];for(let q=p+1;q<K;q++)s-=A[p][q]*c[q];c[p]=s/A[p][p]}
  FN.pvr={};rows.forEach((r,i)=>FN.pvr[r[0]]=Math.max(-.6,Math.min(.6,Y[i]-X[i].reduce((a,x,k)=>a+x*c[k],0))));
  return FN.pvr;
}
function fnBirth(s,y){
  const yy=FN.d.by,r=FN.d.bp[s];if(!r)return[];const k=yy.findIndex(v=>v>y);
  if(k<=0)return r[k===0?0:yy.length-1].map(([f,w])=>[f,w/1000]);
  const t=(y-yy[k-1])/(yy[k]-yy[k-1]),m={};for(const [f,w] of r[k-1])m[f]=(1-t)*w;for(const [f,w] of r[k])m[f]=(m[f]||0)+t*w;
  return Object.entries(m).map(([f,w])=>[f,w/1000]);
}
// a team's state is its market's: the state or province with the most people within mk miles of the arena
function fnMktState(la,lo,y){const k=la.toFixed(2)+','+lo.toFixed(2)+','+Math.floor(y/10);FN.mks=FN.mks||{};if(FN.mks[k])return FN.mks[k];
  const p={};FN.c.forEach((c,i)=>{if(fnMiles(c.lat,c.lon,la,lo)<FNP.mk)p[c.st]=(p[c.st]||0)+fnPop(i,y)});
  let b=fnState(la,lo),bv=-1,tot=0;for(const st in p){tot+=p[st];if(p[st]>bv){bv=p[st];b=st}}
  let b2='';let v2=0;for(const st in p)if(st!==b&&p[st]>v2&&p[st]>=FNP.s2*tot){v2=p[st];b2=st}return FN.mks[k]=[b,b2]}
function fnModel(y){
  if(FN.cache[y])return FN.cache[y];
  // sticky fans need last season first: build up from the earliest uncached season without deep recursion
  if(FNP.ik>0&&y>M.firstSeason&&!FN.cache[y-1]){let s=y-1;while(s>M.firstSeason&&!FN.cache[s-1])s--;for(;s<y;s++)fnModel(s)}
  const tm=[],pvr=fnPvRes();
  for(const t of T){if(!SX[t.id+'|'+y])continue;const c=fnLoc(t.id,y);if(!c)continue;
    const f=fnFeat(t,y),cur=f.homes.find(h=>h.last===y)||f.homes[f.homes.length-1];
    const pv=(pvr[t.id]||0)*Math.max(0,Math.min(1,(y-1960)/40));
    const A=Math.exp(FNP.a1*Math.log(1+cur.n)+FNP.a4*pv);
    const old=f.homes.filter(h=>h!==cur).map(h=>({lat:h.lat,lon:h.lon,n:h.n,st:fnState(h.lat,h.lon),w:Math.pow(FNP.gone,y-h.last)*Math.min(1,h.n/15)*Math.pow(Math.min(1,(1+h.n)/(1+cur.n)),FNP.a1)})).filter(h=>h.w>.02);
    const ms=fnMktState(c[1],c[2],y);
    tm.push({id:t.id,lat:c[1],lon:c[2],st:ms[0],st2:ms[1],ca:isCA(fnState(c[1],c[2])),yrs:cur.n,tw:f.tw,tn:f.tn,pv,A,old})}
  const nat=tm.map(t=>Math.pow(1+t.tn,FNP.nk)*Math.exp(FNP.a4*t.pv)),n=tm.length,C=FN.c;
  const sh=new Float32Array(C.length*n),fans=new Float64Array(n),won=new Int32Array(n),top=new Int16Array(C.length);
  const P0=C.map((c,i)=>fnPop(i,y));
  // hockey interest per person, for counting fans (shares don't depend on it)
  const P=C.map((c,i)=>{if(c.ca)return P0[i];let d=1e9;for(const t of tm)d=Math.min(d,fnMiles(c.lat,c.lon,t.lat,t.lon));return P0[i]*(FNP.iu0+FNP.iu1*Math.exp(-d/FNP.iud))});
  const g=d=>Math.pow(d+FNP.d0,-FNP.beta);
  // cp: in Canada the national following leans to Canadian clubs
  // nD: the national following thins with distance (half strength at nD miles), each team keeping its total: hockey's following
  // far from a team is regional (the Plains follow the Avalanche, Wild, Blues and Stars, not the Canadiens)
  const NK=new Float32Array(C.length*n);{const Z=new Float64Array(n);
    C.forEach((c,i)=>{for(let j=0;j<n;j++){const d=fnMiles(c.lat,c.lon,tm[j].lat,tm[j].lon),k=FNP.nD?1/(1+(d/FNP.nD)**2):1;NK[i*n+j]=k;Z[j]+=k*P0[i]}});
    const tot0=P0.reduce((a,b)=>a+b,0);C.forEach((c,i)=>{for(let j=0;j<n;j++)NK[i*n+j]*=tot0/Z[j]*(c.ca?(tm[j].ca?FNP.cp:1):(tm[j].ca?1:FNP.cu))})}
  const As=tm.map(t=>t.A).sort((a,b)=>a-b),R0=(As[As.length>>1]||1)*g(FNP.hd);
  const med=a=>{const b=[...a].sort((x,y)=>x-y);return b[b.length>>1]||0},mYr=med(tm.map(t=>t.yrs));
  const Q=tm.map(t=>Math.pow((1+t.yrs)/(1+mYr),FNP.hy));
  const NT={};const ntv=st=>{if(NT[st]==null){let h;
    if(FNP.hg&&FN.d.hg&&FN.d.hg[st]){const yy=FN.d.by,r=FN.d.hg[st],k=yy.findIndex(v=>v>y);h=(k<=0?r[k===0?0:yy.length-1]:r[k-1]+(r[k]-r[k-1])*(y-yy[k-1])/(yy[k]-yy[k-1]))/1000;h=Math.pow(Math.max(.15,h)/.6,FNP.hn)}
    else{const o=fnBirth(st,y).reduce((a,x)=>a+x[1],0);h=Math.pow(Math.max(.2,1-o)/.75,FNP.hn)}NT[st]=h}return NT[st]};
  const U=new Float64Array(C.length*n),UC=new Float64Array(C.length*n),UQ=new Float64Array(C.length*n),SU=new Float64Array(C.length),SC=new Float64Array(C.length);
  C.forEach((c,i)=>{let su=0;for(let j=0;j<n;j++){const t=tm[j],d=fnMiles(c.lat,c.lon,t.lat,t.lon);
      let v=g(d)*(d<FNP.htm?FNP.ht:1)*(c.st===t.st||c.st===t.st2?FNP.hs:1);UC[i*n+j]=t.A*v;UQ[i*n+j]=t.A*v*Q[j];
      for(const h of t.old){const dh=fnMiles(c.lat,c.lon,h.lat,h.lon),o=h.w*g(dh)*(c.st===h.st?FNP.hs:1);v+=o;if(FNP.ho){const x=FNP.ho*t.A*o*Math.pow((1+h.n)/(1+mYr),FNP.hoy);UC[i*n+j]+=x;UQ[i*n+j]+=x}}
      U[i*n+j]=t.A*v;su+=U[i*n+j];SC[i]+=UC[i*n+j]}SU[i]=su});
  const pass=(hm,nw,hS=hm?FNP.hS:0)=>{fans.fill(0);won.fill(0);
    C.forEach((c,i)=>{let b=0,bv=-1,su=SU[i],qz=0,nsI=0;for(let j=0;j<n;j++){nsI+=nw[j]*NK[i*n+j];if(tm[j].st===c.st||tm[j].st2===c.st)qz+=UC[i*n+j]}
      let la=FNP.lam,ps=0;if(hm&&SC[i]>0){const sc=SC[i];let q=0,qs=0,qq=0;for(let j=0;j<n;j++){q+=UQ[i*n+j];if(tm[j].st===c.st||tm[j].st2===c.st){qs+=UC[i*n+j];qq+=UQ[i*n+j]}}
        let a=ntv(c.st)*hm*Math.min(1,q/sc)*sc/(sc+R0),bS=ntv(c.st)*hS*(qs?Math.min(1,qq/qs):0)*qs/sc;if(a+bS>.97){const f=.97/(a+bS);a*=f;bS*=f}
        la=FNP.lam*(1-a-bS);ps=FNP.lam*bS}
      for(let j=0;j<n;j++){const w=ps&&(tm[j].st===c.st||tm[j].st2===c.st)?UC[i*n+j]/qz:0,v=(1-la-ps)*U[i*n+j]/su+la*nw[j]*NK[i*n+j]/nsI+ps*w;
        sh[i*n+j]=v;fans[j]+=v*P[i];if(v>bv){bv=v;b=j}}
      top[i]=b;won[b]++})};
  pass(0,nat);
  if(FNP.hm){const F0=Float64Array.from(fans),nw=[...nat];pass(FNP.hm,nat);if(FNP.hr<1)for(let j=0;j<n;j++)F0[j]=Math.pow(F0[j],FNP.hr)*Math.pow(Math.max(1,fans[j]),1-FNP.hr);
    for(let it=0;it<6;it++){pass(FNP.hm,nw);for(let j=0;j<n;j++)nw[j]=Math.max(1e-6,nw[j]*Math.pow(F0[j]/Math.max(1,fans[j]),1.5))}
    pass(FNP.hm,nw)}
  // transplants (U.S. birthplace data only): residents born in another state keep part of that state's fanbase
  if(FNP.tp>0){
    const s0={};C.forEach((c,i)=>{const o=s0[c.st]||(s0[c.st]={pop:0,f:new Float64Array(n)});o.pop+=P0[i];for(let j=0;j<n;j++)o.f[j]+=sh[i*n+j]*P0[i]});
    for(const o of Object.values(s0))if(o.pop)for(let j=0;j<n;j++)o.f[j]/=o.pop;
    const sc0={};C.forEach((c,i)=>{const o=sc0[c.st]||(sc0[c.st]={p:0,la:0,lo:0});o.p+=P0[i];o.la+=c.lat*P0[i];o.lo+=c.lon*P0[i]});for(const o of Object.values(sc0)){o.la/=o.p;o.lo/=o.p}
    const near=(a,b)=>{if(!sc0[a]||!sc0[b]||!sc0[a].p||!sc0[b].p)return 1;const d=fnMiles(sc0[a].la,sc0[a].lo,sc0[b].la,sc0[b].lo);return Math.min(1,(d/FNP.tm)**2)};
    const mix={};for(const k in s0){let o=0;const v=new Float64Array(n),bl=[...fnBirth(k,y),...fnBirth(k,y-25).map(([b,w])=>[b,w*FNP.tg])];
      const sc=Math.min(1,.85/Math.max(1e-9,bl.reduce((a,x)=>a+x[1],0)));for(const [b,w0] of bl){const w=w0*sc*near(k,b);const src=s0[b];if(!src||!src.pop)continue;o+=w;for(let j=0;j<n;j++)v[j]+=w*src.f[j]}mix[k]={o,v}}
    fans.fill(0);won.fill(0);
    C.forEach((c,i)=>{const m=mix[c.st];let b=0,bv=-1;for(let j=0;j<n;j++){const v=(1-FNP.tp*m.o)*sh[i*n+j]+FNP.tp*m.v[j];sh[i*n+j]=v;fans[j]+=v*P[i];if(v>bv){bv=v;b=j}}top[i]=b;won[b]++});
  }
  // fans are sticky: each season keeps ik of last season's split
  if(FNP.ik>0&&y>M.firstSeason&&FN.cache[y-1]){const pm=FN.cache[y-1],pj=new Map(pm.tm.map((t,k)=>[t.id,k])),map=tm.map(t=>pj.has(t.id)?pj.get(t.id):-1),pn=pm.n;
    fans.fill(0);won.fill(0);
    for(let i=0;i<C.length;i++){let s=0;for(let j=0;j<n;j++){const k=map[j],v=(1-FNP.ik)*sh[i*n+j]+(k>=0?FNP.ik*pm.sh[i*pn+k]:0);sh[i*n+j]=v;s+=v}
      let b=0,bv=-1;for(let j=0;j<n;j++){const v=sh[i*n+j]/s;sh[i*n+j]=v;fans[j]+=v*P[i];if(v>bv){bv=v;b=j}}top[i]=b;won[b]++}}
  const st={};C.forEach((c,i)=>{const o=st[c.st]||(st[c.st]={pop:0,f:new Float64Array(n)});o.pop+=P0[i];for(let j=0;j<n;j++)o.f[j]+=sh[i*n+j]*P0[i]});
  const stw=new Int32Array(n);for(const o of Object.values(st)){let b=0;for(let j=1;j<n;j++)if(o.f[j]>o.f[b])b=j;o.top=b;stw[b]++}
  const tot=P.reduce((a,b)=>a+b,0);
  return FN.cache[y]={y,tm,n,sh,fans,won,top,st,stw,tot,P,P0};
}
SETUPS.push(function setupFan(){
  teamOptions($('fnTeam'));$('fnTeam').value='TOR';FN.pick='TOR';FN.vb=[0,0,975,640];$('fnCp').textContent=FNP.cp;
  const url=()=>'fanbase/'+FN.y+(FN.team?'/'+FN.team:'');
  $('fnTeam').onchange=()=>{FN.pick=$('fnTeam').value;go('fanbase/'+FN.y+'/'+FN.pick)};
  seg('fnShow',v=>go('fanbase/'+FN.y+(v==='team'?'/'+FN.pick:'')));
  $('fnFade').onchange=()=>fnPaint();
  const yr=$('fnYr');yr.min=M.firstSeason;yr.max=M.lastSeason;
  yr.oninput=()=>{fnStop();FN.y=+yr.value;fnPaint()};
  yr.onchange=()=>go(url());
  $('fnPlay').onclick=()=>{if(FN.timer){fnStop();go(url());return}
    if(FN.y>=M.lastSeason)FN.y=M.firstSeason-1;$('fnPlay').textContent='❚❚ Pause';
    FN.timer=setInterval(()=>{if(FN.y>=M.lastSeason){fnStop();go(url());return}FN.y++;fnPaint()},170)};
  const pickT=e=>{const tr=e.target.closest('[data-t]');if(tr)go('fanbase/'+FN.y+'/'+tr.dataset.t)};
  $('fnTbl').onclick=pickT;$('fnStates').onclick=pickT;$('fnCounty').onclick=pickT;
  $('fnChart').onclick=e=>{const el=e.target.closest('[data-y]');if(el)go('fanbase/'+el.dataset.y+(FN.team?'/'+FN.team:''))};
  const svg=$('fnMap'),W=975,H=640,setVB=()=>{svg.style.touchAction=FN.vb[2]<W?'none':'';svg.setAttribute('viewBox',FN.vb.map(v=>v.toFixed(1)).join(' '));fnPins()};
  const zoom=(k,cx,cy)=>{let [x,y,w,h]=FN.vb;const nw=Math.min(W,Math.max(W/12,w/k)),nh=nw*H/W;
    cx=cx??x+w/2;cy=cy??y+h/2;x=cx-(cx-x)*nw/w;y=cy-(cy-y)*nh/h;
    FN.vb=[Math.max(0,Math.min(W-nw,x)),Math.max(0,Math.min(H-nh,y)),nw,nh];setVB()};
  const pt=e=>{const r=svg.getBoundingClientRect();return [FN.vb[0]+(e.clientX-r.left)/r.width*FN.vb[2],FN.vb[1]+(e.clientY-r.top)/r.height*FN.vb[3]]};
  $('fnZin').onclick=()=>zoom(1.6);$('fnZout').onclick=()=>zoom(1/1.6);$('fnZ0').onclick=()=>{FN.vb=[0,0,W,H];setVB()};
  svg.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();const [cx,cy]=pt(e);zoom(e.deltaY<0?1.25:1/1.25,cx,cy)},{passive:false});
  let drag=null;
  svg.addEventListener('pointerdown',e=>{if(FN.vb[2]>=W)return;drag={x:e.clientX,y:e.clientY,vb:[...FN.vb],moved:false}});
  window.addEventListener('pointermove',e=>{if(!drag)return;const r=svg.getBoundingClientRect(),dx=(e.clientX-drag.x)/r.width*drag.vb[2],dy=(e.clientY-drag.y)/r.height*drag.vb[3];
    if(Math.abs(e.clientX-drag.x)+Math.abs(e.clientY-drag.y)>4)drag.moved=true;
    FN.vb=[Math.max(0,Math.min(W-drag.vb[2],drag.vb[0]-dx)),Math.max(0,Math.min(H-drag.vb[3],drag.vb[1]-dy)),drag.vb[2],drag.vb[3]];setVB()});
  window.addEventListener('pointerup',()=>{if(drag&&drag.moved)FN.noClick=true;drag=null});
});
function fnPins(){
  if(!FN.pinT)return;const k=FN.vb[2]/975,y=FN.y;
  $('fnPins').innerHTML=FN.pinT.map(t=>{const xy=FN.proj([t.lon,t.lat]);if(!xy)return'';const on=t.id===FN.pinTeam,src=lgsrc(t.id,y),r=(on?17:13)*k;
    return src?`<circle cx="${xy[0].toFixed(1)}" cy="${xy[1].toFixed(1)}" r="${(r*.62).toFixed(2)}" fill="#fff" fill-opacity=".85" stroke="${on?'#111':'none'}" stroke-width="1.2" vector-effect="non-scaling-stroke"/><image href="${src}" x="${(xy[0]-r/2).toFixed(1)}" y="${(xy[1]-r/2).toFixed(1)}" width="${r.toFixed(1)}" height="${r.toFixed(1)}"><title>${esc(tname(t.id,y))}</title></image>`
      :`<circle cx="${xy[0].toFixed(1)}" cy="${xy[1].toFixed(1)}" r="${((on?5:3.2)*k).toFixed(2)}" fill="${on?TM[t.id].c1:'#fff'}" stroke="${on?'#fff':'#111'}" stroke-width="1.2" vector-effect="non-scaling-stroke"><title>${esc(tname(t.id,y))}</title></circle>`}).join('');
}
function fnStop(){if(FN.timer){clearInterval(FN.timer);FN.timer=null}$('fnPlay').textContent='▶ Play'}
ROUTES.fanbase=async function(p){
  if(!FN.d){$('fnMapNote').textContent='Loading the map…';
    try{const [d,us,ca]=await Promise.all([J('fanbase.json'),J('counties.json'),J('canada.json'),libs()]);
      const proj=d3.geoConicConformal().parallels([42,58]).rotate([96,0]).fitExtent([[0,0],[975,640]],{type:'MultiPoint',coordinates:[[-125,26],[-67,26],[-134,57],[-55,53]]});
      const pth=d3.geoPath(proj),feats=topojson.feature(us,us.objects.counties).features;
      FN.d=d;FN.c=[];FN.stOf={};FN.proj=proj;const paths=[];
      for(const f of feats){const pop=d.pop[f.id];if(pop==null)continue;const pd=f.id.startsWith('15')?'':pth(f);const [lon,lat]=d3.geoCentroid(f);
        if(pd)paths.push(`<path d="${pd}" data-i="${FN.c.length}"/>`);FN.c.push({id:f.id,nm:f.properties.name,st:f.id.slice(0,2),lat,lon,pop,ca:false})}
      for(const f of ca.features){const pop=d.pop[f.id],cd=d.cd[f.id];if(pop==null||!cd)continue;const pd=pth(f);
        if(pd)paths.push(`<path d="${pd}" data-i="${FN.c.length}"/>`);FN.c.push({id:f.id,nm:f.properties.n,st:f.properties.pr,lat:cd[2],lon:cd[3],pop:+pop,ca:true})}
      for(const c of FN.c)c.pop=+c.pop;
      FN.stn={...PROV};for(const f of topojson.feature(us,us.objects.states).features)FN.stn[f.id]=f.properties.name;
      const mesh=pth(topojson.mesh(us,us.objects.states,(a,b)=>a!==b))+(pth({type:'MultiLineString',coordinates:fnProvLines(ca)})||'');
      $('fnMap').innerHTML=`<g id="fnC" stroke-width=".3">${paths.join('')}</g><path d="${mesh}" fill="none" stroke="var(--card)" stroke-width="1.1" vector-effect="non-scaling-stroke" pointer-events="none"/><g id="fnPins" pointer-events="none"></g>`;
      FN.els=[...$('fnC').children];FN.elI=FN.els.map(el=>+el.dataset.i);
      const svg=$('fnMap'),tip=$('fnTip');
      svg.onmousemove=e=>{const el=e.target.closest('[data-i]');if(!el){tip.hidden=true;return}const i=+el.dataset.i;tip.innerHTML=fnCountyTip(i);tip.hidden=false;
        const r=svg.getBoundingClientRect();tip.style.left=Math.min(e.clientX-r.left+14,r.width-260)+'px';tip.style.top=(e.clientY-r.top+14)+'px'};
      svg.onmouseleave=()=>tip.hidden=true;
      svg.onclick=e=>{if(FN.noClick){FN.noClick=false;return}const el=e.target.closest('[data-i]');if(el){FN.sel=+el.dataset.i;drawFanCounty();$('fnCounty').scrollIntoView({behavior:'smooth',block:'nearest'})}};
    }catch(e){$('fnMapNote').textContent='Could not load the map: '+e.message;console.error(e);return}}
  const y=Math.min(Math.max(+p[0]||M.lastSeason,M.firstSeason),M.lastSeason);
  fnStop();FN.y=y;FN.team=p[1]&&TM[p[1]]&&FN.d.loc[p[1]]?p[1]:'';if(FN.team){FN.pick=FN.team;$('fnTeam').value=FN.team}
  setSeg('fnShow',FN.team?'team':'lead');
  if(!FN.cache[y]){$('fnMapNote').textContent='Running the model…';await new Promise(r=>setTimeout(r,30))}
  drawFan();
};
// province borders: edges shared by divisions of different provinces (rounded coordinates)
function fnProvLines(ca){
  const seen=new Map(),key=(a,b)=>a[0].toFixed(3)+','+a[1].toFixed(3)+'|'+b[0].toFixed(3)+','+b[1].toFixed(3);
  for(const f of ca.features){const pr=f.properties.pr,g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;
    for(const poly of polys)for(const ring of poly)for(let k=1;k<ring.length;k++){const a=ring[k-1],b=ring[k],k1=key(a,b),k2=key(b,a);
      const o=seen.get(k2);if(o&&o.pr!==pr)o.border=true;else if(!o)seen.set(k1,{pr,a,b})}}
  const out=[];for(const o of seen.values())if(o.border)out.push([o.a,o.b]);return out;
}
const fnPct=v=>(v*100).toFixed(v<.1?1:0)+'%';
const fnM=v=>v>=1e6?(v/1e6).toFixed(1)+'M':Math.round(v/1e3)+'K';
function fnSplit(i,k){const m=fnModel(FN.y),o=[];for(let j=0;j<m.n;j++)o.push([m.tm[j].id,m.sh[i*m.n+j]]);return o.sort((a,b)=>b[1]-a[1]).slice(0,k)}
function fnCountyTip(i){const c=FN.c[i];return `<b>${esc(c.nm)}, ${esc(FN.stn[c.st]||'')}</b><br>${fnSplit(i,3).map(([id,v])=>`${lg(id,FN.y)}${esc(tname(id,FN.y))} ${fnPct(v)}`).join('<br>')}`}
function drawFanCounty(){
  const box=$('fnCounty');if(FN.sel==null){box.hidden=true;return}const c=FN.c[FN.sel];box.hidden=false;const m=fnModel(FN.y);
  box.innerHTML=`<h2>${esc(c.nm)}, ${esc(FN.stn[c.st]||'')}, ${SL(FN.y)}</h2><p class="note" style="margin:0 0 8px">Population ${Math.round(m.P0[FN.sel]).toLocaleString()}. The modelled split of its fans; tap a team for its map.</p><div class="scroll"><table class="click"><thead><tr><th>#</th><th class="l">Team</th><th>Share</th><th>Miles away</th></tr></thead><tbody>${fnSplit(FN.sel,10).map(([id,v],i)=>{const L=fnLoc(id,FN.y);return `<tr data-t="${id}"><td>${i+1}</td><td class="l">${lg(id,FN.y)}${esc(tname(id,FN.y))}</td><td>${fnPct(v)}</td><td>${Math.round(fnMiles(c.lat,c.lon,L[1],L[2])).toLocaleString()}</td></tr>`}).join('')}</tbody></table></div>`;
}
function fnPaint(){
  const m=fnModel(FN.y),y=FN.y,n=m.n,ix={};m.tm.forEach((t,j)=>ix[t.id]=j);
  const team=FN.team&&ix[FN.team]!=null?FN.team:'',j0=team?ix[team]:-1,fade=$('fnFade').checked;
  $('fnYr').value=y;$('fnYrL').textContent=SL(y);
  if(FN.team&&!team){
    FN.els.forEach(el=>{el.setAttribute('fill','#888');el.setAttribute('fill-opacity','.08');el.setAttribute('stroke','none')});$('fnPins').innerHTML='';
    $('fnMapH').textContent=`${TM[FN.team].nm}: no season in ${SL(y)}`;$('fnMapNote').textContent=`The franchise played ${SL(TM[FN.team].first)} to ${TM[FN.team].cur?'today':SL(TM[FN.team].last)}. Move the slider, or switch to who leads each area.`;$('fnFacts').innerHTML='';return {m,ord:[...m.tm.keys()].sort((a,b)=>m.fans[b]-m.fans[a])}}
  if(j0<0){FN.els.forEach((el,k)=>{const i=FN.elI[k];let a=0,b=0;for(let j=0;j<n;j++){const v=m.sh[i*n+j];if(v>a){b=a;a=v}else if(v>b)b=v}
      const col=TM[m.tm[m.top[i]].id]?.c1||'#888',op=fade?.16+.84*Math.min(1,Math.pow((a-b)/.45,.8)):1;
      el.setAttribute('fill',col);el.setAttribute('fill-opacity',op.toFixed(3));el.setAttribute('stroke',col);el.setAttribute('stroke-opacity',op.toFixed(3))})}
  else{const col=TM[team].c1;let mx=0;for(let i=0;i<FN.c.length;i++)mx=Math.max(mx,m.sh[i*n+j0]);
    FN.els.forEach((el,k)=>{const i=FN.elI[k],v=m.sh[i*n+j0];let op=.05+.95*Math.sqrt(v/mx);
      if(fade&&m.top[i]!==j0)op*=.55;
      el.setAttribute('fill',col);el.setAttribute('fill-opacity',op.toFixed(3));el.setAttribute('stroke','none')})}
  FN.pinT=m.tm;FN.pinTeam=team;fnPins();
  $('fnMapH').textContent=j0<0?`Who leads each area, ${SL(y)}`:`${tname(team,y)} fans, ${SL(y)}`;
  $('fnMapNote').textContent=(j0<0?`${n} teams. Each U.S. county and Canadian census division in the colour of the team with the most modelled fans there`+(fade?'; paler areas are close races.':'.'):`Darker is a larger share of the area’s fans (strongest ${fnPct(Math.max(...FN.c.map((c,i)=>m.sh[i*n+j0])))})`+(fade?'; areas it doesn’t lead are paler.':'.'))+' Logos mark the arenas (a dot where the team then played under another name). Hover an area for its top three; tap one for its split. Zoom with + and −, or Ctrl/⌘ + scroll; drag to move around. Hawaii is modelled but not drawn.';
  const ord=[...m.tm.keys()].sort((a,b)=>m.fans[b]-m.fans[a]);
  if(j0<0){const b=ord[0],w=[...m.tm.keys()].sort((a,c)=>m.won[c]-m.won[a])[0];
    $('fnFacts').innerHTML=[[n,'Teams'],[esc(nick(tname(m.tm[b].id,y))),'Biggest fanbase'],[fnPct(m.fans[b]/m.tot),'Its share of all fans'],[esc(nick(tname(m.tm[w].id,y))),'Most areas'],[m.won[w].toLocaleString(),'Areas it leads'],[FN.c.length.toLocaleString(),'Areas modelled']].map(([b,s])=>`<div><b>${b}</b><span>${s}</span></div>`).join('')}
  else{const t=m.tm[j0],home=FN.c.reduce((b,c,i)=>{const d=fnMiles(c.lat,c.lon,t.lat,t.lon);return d<b[0]?[d,i]:b},[1e9,0])[1];
    $('fnFacts').innerHTML=[[`${ord.indexOf(j0)+1} of ${n}`,'Fanbase rank'],[fnM(m.fans[j0]),'Modelled fans'],[fnPct(m.fans[j0]/m.tot),'Share of all fans'],[m.won[j0].toLocaleString(),'Areas it leads'],[m.stw[j0],'States and provinces it leads'],[fnPct(m.sh[home*n+j0]),'Share at home ('+esc(FN.c[home].nm)+')']].map(([b,s])=>`<div><b>${b}</b><span>${s}</span></div>`).join('')}
  return {m,ord};
}
function drawFan(){
  const {m,ord}=fnPaint(),y=FN.y;
  $('fnTblH').textContent=`Biggest fanbases, ${SL(y)}`;
  $('fnTbl').innerHTML=`<thead><tr><th>#</th><th class="l">Team</th><th>Fans</th><th>Share</th><th>Areas</th><th>States/provs</th><th>Years home</th><th>Cups</th></tr></thead><tbody>${ord.map((j,i)=>{const t=m.tm[j];return `<tr data-t="${t.id}" class="${t.id===FN.team?'sel':''}"><td>${i+1}</td><td class="l">${lg(t.id,y)}${esc(tname(t.id,y))}</td><td>${fnM(m.fans[j])}</td><td>${fnPct(m.fans[j]/m.tot)}</td><td>${m.won[j]}</td><td>${m.stw[j]||''}</td><td>${Math.round(t.yrs)}</td><td>${S.filter(r=>r.id===t.id&&r.s<=y&&r.cup).length||''}</td></tr>`}).join('')}</tbody>`;
  const sts=Object.entries(m.st).map(([k,o])=>{const r=[...o.f.keys()].sort((a,b)=>o.f[b]-o.f[a]);return{k,nm:FN.stn[k]||k,o,r}}).sort((a,b)=>isCA(a.k)-isCA(b.k)||a.nm.localeCompare(b.nm));
  $('fnStates').innerHTML=`<thead><tr><th class="l">State or province</th><th class="l">Favourite</th><th>Share</th><th class="l">Runner-up</th><th>Share</th></tr></thead><tbody>${sts.map(({nm,o,r})=>{const a=m.tm[r[0]].id,b=m.tm[r[1]]?.id;return `<tr data-t="${a}" class="${a===FN.team||b===FN.team?'sel':''}"><td class="l">${esc(nm)}</td><td class="l">${lg(a,y)}${esc(nick(tname(a,y)))}</td><td>${fnPct(o.f[r[0]]/o.pop)}</td><td class="l">${b?lg(b,y)+esc(nick(tname(b,y))):''}</td><td>${b?fnPct(o.f[r[1]]/o.pop):''}</td></tr>`}).join('')}</tbody>`;
  drawFanCounty();drawFanChart();
}
function drawFanChart(){
  const y0=M.firstSeason,y1=M.lastSeason,ser={};
  const cur=fnModel(FN.y),ids=FN.team?[FN.team]:[...cur.tm.keys()].sort((a,b)=>cur.fans[b]-cur.fans[a]).slice(0,5).map(j=>cur.tm[j].id);
  for(let y=y0;y<=y1;y++){const m=fnModel(y);for(const id of ids){const j=m.tm.findIndex(t=>t.id===id);if(j>=0)(ser[id]=ser[id]||[]).push([y,m.fans[j]/m.tot])}}
  const mx=Math.max(.05,...Object.values(ser).flat().map(p=>p[1]))*1.1;
  const X=y=>60+(y-y0)/(y1-y0)*820,Y=v=>290-v/mx*270;
  let g='';for(let v=0;v<=mx;v+=mx>.3?.1:.05)g+=`<line x1="60" x2="880" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="54" y="${Y(v)+4}" text-anchor="end" font-size="12" fill="var(--mute)">${Math.round(v*100)}%</text>`;
  for(let y=1920;y<=y1;y+=10)g+=`<text x="${X(y)}" y="310" text-anchor="middle" font-size="12" fill="var(--mute)">${y}</text>`;
  g+=`<line x1="${X(FN.y)}" x2="${X(FN.y)}" y1="20" y2="290" stroke="var(--mute)" stroke-dasharray="3 3"/>`;
  for(const id of ids){const p=ser[id]||[];if(!p.length)continue;const col=TM[id].c1;
    let d='',prev=null;for(const [y,v] of p){d+=(prev!=null&&y===prev+1?'L':'M')+X(y).toFixed(1)+' '+Y(v).toFixed(1);prev=y}
    g+=`<path d="${d}" fill="none" stroke="${col}" stroke-width="2.5"/>`;const l=p[p.length-1];g+=`<text x="${X(l[0])+4}" y="${Y(l[1])+4}" font-size="12" fill="${col}" stroke="var(--card)" stroke-width="3" paint-order="stroke">${esc(nick(TM[id].nm))}</text>`}
  for(let y=y0;y<=y1;y++)g+=`<rect data-y="${y}" x="${X(y)-4}" y="20" width="8" height="270" fill="transparent"/>`;
  const svg=$('fnChart');svg.innerHTML=g;
  $('fnChartH').textContent=FN.team?`${TM[FN.team].nm}: share of all fans, 1917–18 to now`:'Share of all fans, 1917–18 to now';
  $('fnChartNote').textContent=(FN.team?'The team’s':`The five biggest fanbases of ${SL(FN.y)}:`)+' modelled share of all U.S. and Canadian fans each season. Tap a season to map it.';
  const tip=$('fnChartTip');
  svg.onmousemove=e=>{const el=e.target.closest('[data-y]');if(!el){tip.hidden=true;return}const y=+el.dataset.y;
    tip.innerHTML=`<b>${SL(y)}</b><br>`+ids.map(id=>{const p=(ser[id]||[]).find(q=>q[0]===y);return p?`${esc(nick(tname(id,y)))} ${fnPct(p[1])}`:''}).filter(Boolean).join('<br>');tip.hidden=false;
    const r=svg.getBoundingClientRect();tip.style.left=Math.min(e.clientX-r.left+14,r.width-200)+'px';tip.style.top=(e.clientY-r.top+14)+'px'};
  svg.onmouseleave=()=>tip.hidden=true;
}
</script>
</body>
</html>
