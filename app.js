import { S } from './store.js';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>{const d=new Date();d.setHours(0,0,0,0);return d};
const parse=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
const addDays=(n,from)=>{const d=from?parse(from):today();d.setDate(d.getDate()+n);return ymd(d)};
const left=s=>Math.round((parse(s)-today())/864e5);
const won=n=>(+n||0).toLocaleString('ko-KR')+'원';
const uid36=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);

const KINDS={'김치·반찬':['#b5523b',14,'김치 깍두기 동치미 반찬 나물 장아찌 젓갈 무침 조림 볶음 멸치볶음'],'채소':['#3f9a4a',7,'대파 양파 마늘 시금치 상추 배추 무 당근 오이 호박 버섯 깻잎 감자 고추 콩나물 양배추 브로콜리 파프리카 부추 숙주'],'과일':['#e2683c',7,'사과 바나나 딸기 토마토 귤 포도 배 키위 레몬 블루베리 수박 참외 복숭아 오렌지'],'육류':['#c2413a',3,'소고기 돼지 닭 삼겹 목살 다짐육 베이컨 햄 소시지 차돌 갈비 불고기'],'수산':['#2f7fb5',2,'고등어 연어 새우 오징어 조개 굴 생선 참치 어묵 게맛살 미역 구운김 김밥김 조미김'],'유제품':['#8a7bd1',10,'우유 치즈 요거트 요구르트 버터 생크림'],'달걀':['#d9a21b',21,'계란 달걀 메추리알'],'두부·콩':['#a3894f',5,'두부 순두부 유부 콩'],'빵·떡':['#b9773a',4,'빵 식빵 떡 베이글 케이크'],'음료':['#2aa0a0',14,'주스 콜라 사이다 커피 두유 음료 생수'],'과자':['#e0913a',180,'과자 스낵 칩 칩스 크래커 비스킷 팝콘 프레첼 웨하스 깡 강정 전병 캔디 사탕 초콜릿 젤리 쿠키 견과 아몬드'],'소스':['#7a5c3e',90,'케첩 마요 간장 고추장 된장 소스 드레싱 잼'],'간편식':['#d0508a',30,'만두 피자 밀키트 도시락 김밥 라면 냉동'],'기타':['#6b7a70',7,'']};
const KN=Object.keys(KINDS);
const BEAUTY='샴푸 린스 치약 칫솔 로션 크림 선크림 선블록 스킨 토너 세럼 화장 마스크팩 클렌징 비누 바디 연고 렌즈 밴드 영양제 비타민';
const guessGroup=n=>BEAUTY.split(' ').some(w=>(n||'').includes(w))&&!/(생크림|아이스크림)/.test(n||'')?'뷰티·위생':'식품';
const guess=n=>{n=(n||'').replace(/\s/g,'');let best='기타',bp=-1,bl=0;for(const k of KN){for(const w of (KINDS[k][2]||'').split(' ')){if(!w)continue;const p=n.lastIndexOf(w);if(p<0)continue;const e=p+w.length;if(e>bp||(e===bp&&w.length>bl)){best=k;bp=e;bl=w.length}}}return best};
const GCOL={'식품':'#3f9a4a','뷰티·위생':'#c05fa0'};
const badge=i=>{const g=i.group||'식품';const [c,t]=g==='식품'?[(KINDS[i.kind]||KINDS['기타'])[0],(i.kind||'기타')[0]]:[GCOL[g]||'#6b7a70',g[0]];return `<span class="badge" style="background:${c}" aria-hidden="true">${esc(t)}</span>`};
const defDays=i=>i.group==='식품'?(KINDS[i.kind]||KINDS['기타'])[1]:365;

let items=[],shop=[];
let meta={catalog:{},lead:2,time:'09:00',expired:true,sort:'exp',groups:['식품','뷰티·위생'],skips:[],spaces:[{id:'home',name:'우리집',places:['냉장실','냉동실','실온']}],cur:'home'};
let demo=false,sample=null;
let grp='전체',per='month',view='home',tidy=false,picked=new Set(),rcPicked=new Set(),calM=null,calSel=ymd(today());

const demoItems=()=>{const n=Date.now(),d=(id,name,kind,place,e,b,qty,price,state,extra)=>({id,name,kind:kind==='뷰티'?'기타':kind,group:kind==='뷰티'?'뷰티·위생':'식품',place,space:'home',exp:addDays(e),buy:addDays(b),qty,price,state,added:n-Math.abs(b)*864e5,code:'',memo:'',...extra});return [
 d('d1','두부','두부·콩','냉장실',0,-4,1,1800,'in'),d('d2','우유 900ml','유제품','냉장실',1,-6,1,2900,'in'),d('d3','시금치','채소','냉장실',2,-3,1,2500,'in'),
 d('d4','계란 10구','달걀','냉장실',6,-8,10,4500,'in'),d('d5','그릭요거트','유제품','냉장실',12,-2,2,3600,'in'),d('d6','돼지 목살','육류','냉동실',25,-5,1,11000,'in'),
 d('d7','냉동 만두','간편식','냉동실',70,-10,1,7900,'in'),d('d8','식빵','빵·떡','실온',-1,-5,1,3200,'in'),d('d9','과일 사탕','과자','실온',360,-3,1,2000,'in'),
 d('d10','선크림','뷰티','실온',240,-30,1,18000,'in'),d('d11','치약','뷰티','실온',500,-20,2,4900,'in'),
 d('d12','방울토마토','과일','냉장실',-3,-9,1,5900,'ate',{doneAt:n-2e8}),d('d13','애호박','채소','냉장실',-4,-12,1,1500,'waste',{doneAt:n-3e8}),
 d('d14','바나나','과일','실온',-2,-7,1,3900,'ate',{doneAt:n-1e8}),d('d15','생크림','유제품','냉장실',-6,-14,1,4200,'waste',{doneAt:n-4e8})]};

/* storage */
const PL={'냉장':'냉장실','냉동':'냉동실','실온':'실온'};
const PREF='haveit-prefs';
function norm(i){const place=i.place||PL[i.loc||i.cat]||i.loc||'냉장실';const group=i.group||guessGroup(i.name);let sp=i.space||meta.spaces[0].id;if(!meta.spaces.some(s=>s.id===sp))sp=meta.spaces[0].id;return {qty:1,price:0,memo:'',code:'',...i,place,group,kind:i.kind||guess(i.name),space:sp}}
function fromStore(){const d=S.docs,m=d.meta.settings;
 if(m){for(const k of ['lead','time','expired','groups','spaces'])if(m[k]!=null)meta[k]=m[k]}
 if(!Array.isArray(meta.spaces)||!meta.spaces.length)meta.spaces=[{id:'home',name:'우리집',places:['냉장실','냉동실','실온']}];
 if(!Array.isArray(meta.groups))meta.groups=['식품','뷰티·위생'];
 try{const p=JSON.parse(localStorage.getItem(PREF)||'{}');if(p.cur)meta.cur=p.cur;if(p.sort)meta.sort=p.sort}catch(e){}
 if(!meta.spaces.some(s=>s.id===meta.cur))meta.cur=meta.spaces[0].id;
 meta.catalog={};for(const [c,x] of Object.entries(d.code)){const {id,...r}=x;meta.catalog[c]=r}
 meta.skips=Object.values(d.skip).sort((a,b)=>a.at-b.at);
 const real=Object.values(d.item).map(norm);
 if(real.length){items=real;demo=false}else if(!demo)items=[];
 shop=Object.values(d.shop).sort((a,b)=>(a.added||0)-(b.added||0));
}
const saveItem=it=>{if(!demo)S.put('item',it)},saveShop=s=>S.put('shop',s);
const saveMeta=()=>{try{localStorage.setItem(PREF,JSON.stringify({cur:meta.cur,sort:meta.sort}))}catch(e){}S.put('meta',{id:'settings',lead:meta.lead,time:meta.time,expired:meta.expired,groups:meta.groups,spaces:meta.spaces})};
const del=(p,id)=>S.del(p===''?'item':p,id);
function leaveDemo(){if(demo){items=[];demo=false}}

/* derived */
const space=()=>meta.spaces.find(s=>s.id===meta.cur)||meta.spaces[0];
const inSpace=()=>items.filter(i=>i.space===space().id);
const live=()=>inSpace().filter(i=>i.state==='in');
const cls=n=>n<0?'x':n<=meta.lead?'r':n<=7?'y':'';
const dd=n=>n<0?'D+'+(-n):n===0?'D-day':'D-'+n;
const due=()=>live().filter(i=>{const n=left(i.exp);return n<=meta.lead&&(n>=0||meta.expired)});
const core=s=>String(s||'').toLowerCase().replace(/[\d.,]+\s*(ml|l|g|kg|구|개|입|팩|병|봉|매)?/gi,'').replace(/[\s()·\-_/]/g,'');
function findStock(name,except,all){const c=core(name);if((demo&&!all)||c.length<2)return [];return items.filter(i=>{if(i.state!=='in'||i.id===except)return false;const d=core(i.name);return d.length>=2&&(d.includes(c)||c.includes(d))}).sort((a,b)=>a.exp.localeCompare(b.exp))}
const spName=i=>(meta.spaces.find(s=>s.id===i.space)||{name:''}).name;
const stockText=i=>`${i.name}${i.qty>1?' ×'+i.qty:''} · ${i.space!==space().id?spName(i)+' ':''}${i.place} · ${dd(left(i.exp))}`;
const lastPrice=n=>{const c=core(n);const m=items.filter(i=>i.price>0&&core(i.name)===c).sort((a,b)=>(b.added||0)-(a.added||0))[0];return m?m.price:0};
const monthStart=()=>new Date(today().getFullYear(),today().getMonth(),1).getTime();
function savings(from){const done=inSpace().filter(i=>i.state!=='in'&&(i.doneAt||0)>=from),sk=(meta.skips||[]).filter(x=>x.at>=from);return {done,ate:done.filter(i=>i.state==='ate'),wst:done.filter(i=>i.state==='waste'),sk,used:done.filter(i=>i.state==='ate').reduce((s,i)=>s+(+i.price||0),0),lost:done.filter(i=>i.state==='waste').reduce((s,i)=>s+(+i.price||0),0),skM:sk.reduce((s,x)=>s+(+x.price||0),0)}}
function rem(n){if(n<0)return [-n,'일 지남'];if(n===0)return ['오늘',''];if(n<14)return [n,'일'];if(n<60)return [Math.round(n/7),'주'];if(n<365)return [Math.round(n/30),'달'];return [Math.round(n/365),'년']}
function remHtml(i){if(i.state!=='in')return `<span class="rem n"><b>${i.state==='ate'?'다 씀':'버림'}</b></span>`;const n=left(i.exp),[a,u]=rem(n);return `<span class="rem ${cls(n)}"><b>${a}</b><small>${u}</small></span>`}

/* render */
function render(){
 $('#spaceName').textContent=space().name;
 if(view==='home')renderHome();
 if(view==='calendar')renderCal();
 if(view==='spaces')renderSpaces();
 if(view==='more')renderMy();
 if(view==='shop')renderShop();
 if(view==='recipes')renderPick();
 if(view==='report')renderReport();
 if(view==='family')renderFamily();
 if(view==='history')renderHistory();
 $('#selbar').hidden=!(tidy&&view==='home');$('#tabbar').hidden=tidy&&view==='home';
 $('#selN').textContent=picked.size+'개 선택';
 {const ids=shownItems().map(i=>i.id);$('#selAll').textContent=ids.length&&ids.every(id=>picked.has(id))?'전체 해제':'전체 선택'}
}
function row(i){const sel=tidy&&i.state==='in';return `<li><button class="it${sel?' sel':''}" data-open="${esc(i.id)}"${sel?` aria-pressed="${picked.has(i.id)}"`:''}>${sel?'<span class="ck"></span>':''}${badge(i)}<span><span class="nm">${esc(i.name)}${i.qty>1?' <span class="meta">×'+esc(i.qty)+'</span>':''}</span><span class="meta">${esc(i.place)} · ${esc(i.exp.replace(/-/g,'.'))}</span></span>${remHtml(i)}</button></li>`}
function card(title,color,list){return list.length?`<div class="grp"><h3><i style="background:${color}"></i>${esc(title)} <span>${list.length}개</span></h3><ul class="list">${list.map(row).join('')}</ul></div>`:''}
function renderHome(){
 const L=live(),D=due();
 $('#due').innerHTML=`빨리 써야 할 것 <b>${D.length}</b>개`;
 {const v=savings(monthStart());$('#saveLine').innerHTML=`<span>이번 달 아낀 돈 <b>${won(v.used+v.skM)}</b></span><span>버린 돈 ${won(v.lost)}</span>`}
 const cnt=g=>g==='전체'?L.length:L.filter(i=>i.group===g).length;
 $('#grpChips').innerHTML=['전체',...meta.groups].map(g=>`<button class="pillbtn" data-g="${esc(g)}" aria-pressed="${g===grp}">${esc(g)} <small>${cnt(g)}</small></button>`).join('')+'<button class="pillbtn" id="editG">+ 분류</button>';
 $$('#sortSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===meta.sort));
 const q=$('#q').value.trim();
 const r=L.filter(i=>(grp==='전체'||i.group===grp)&&(!q||i.name.includes(q)||i.kind.includes(q)||i.place.includes(q))).sort((a,b)=>a.exp.localeCompare(b.exp));
 $('#demoNote').hidden=!demo;
 let h='';
 if(meta.sort==='place'){const ps=[...space().places,...new Set(r.map(i=>i.place).filter(p=>!space().places.includes(p)))];h=ps.map(p=>placeCard(p,r.filter(i=>i.place===p),!q&&grp==='전체')).join('')}
 else{const L2=f=>r.filter(i=>f(left(i.exp)));h=card('날짜가 지났어요','var(--red)',L2(d=>d<0))+card(meta.lead+'일 안에 써야 해요','var(--red)',L2(d=>d>=0&&d<=meta.lead))+card('일주일 안에 써야 해요','#e9a800',L2(d=>d>meta.lead&&d<=7))+card('여유 있어요','var(--grn)',L2(d=>d>7))}
 $('#groups').innerHTML=h||`<div class="empty">${q?'검색 결과가 없어요.':'아직 아무것도 없어요. 아래 가운데 + 버튼을 눌러 물건을 추가하세요.'}</div>`;
}
function renderCal(){
 if(!calM){const t=today();calM=new Date(t.getFullYear(),t.getMonth(),1)}
 const y=calM.getFullYear(),m=calM.getMonth(),first=new Date(y,m,1).getDay(),days=new Date(y,m+1,0).getDate();
 $('#calTitle').textContent=`${y}년 ${m+1}월`;
 const L=live(),by={};L.forEach(i=>(by[i.exp]=by[i.exp]||[]).push(i));
 const mon=L.filter(i=>{const d=parse(i.exp);return d.getFullYear()===y&&d.getMonth()===m});
 $('#calSum').textContent=mon.length?`이 달에 기한이 끝나는 물건 ${mon.length}개`:'이 달에 기한이 끝나는 물건이 없어요';
 let h=['일','월','화','수','목','금','토'].map(d=>`<span class="dw">${d}</span>`).join('');
 for(let k=0;k<first;k++)h+='<button class="out" tabindex="-1" aria-hidden="true"></button>';
 const tk=ymd(today());
 for(let d=1;d<=days;d++){const k=y+'-'+pad(m+1)+'-'+pad(d),l=by[k]||[];h+=`<button data-day="${k}" class="${k===tk?'today':''}" aria-pressed="${k===calSel}" aria-label="${m+1}월 ${d}일 ${l.length}개">${d}<span class="dots">${l.slice(0,3).map(i=>`<i class="${cls(left(i.exp))}"></i>`).join('')}</span></button>`}
 $('#cal').innerHTML=h;
 const sel=by[calSel]||[],sd=parse(calSel);
 $('#calDay').innerHTML=`<h3><i style="background:var(--ink)"></i>${sd.getMonth()+1}월 ${sd.getDate()}일 <span>${sel.length}개</span></h3>`+(sel.length?`<ul class="list">${sel.map(row).join('')}</ul>`:'<p class="empty" style="padding:16px">이 날 기한이 끝나는 물건이 없어요.</p>');
}
function renderSpaces(){
 $('#spaceList').innerHTML=meta.spaces.map(s=>{const L=items.filter(i=>i.space===s.id&&i.state==='in');return `<div class="card sec spc"><div class="hd"><h2>${esc(s.name)}${s.id===meta.cur?' <span class="meta">· 지금 보는 곳</span>':''}</h2><span class="meta">${L.length}개</span></div><div class="places">${s.places.map(p=>{const im=photoOf(s.id,p);return `<button data-pl="${esc(p)}" data-sid="${esc(s.id)}">${im?`<img src="${im}" alt="">`:''}${esc(p)} ${L.filter(i=>i.place===p).length}</button>`}).join('')}</div><p class="note" style="margin:0 0 10px">보관 위치를 누르면 사진을 찍어 둘 수 있어요.</p><div class="btns">${s.id===meta.cur?'':`<button class="btn pri" data-sp="go" data-id="${esc(s.id)}">여기 보기</button>`}<button class="btn" data-sp="edit" data-id="${esc(s.id)}">편집</button></div></div>`}).join('');
}
function renderMy(){$('#sLead').value=String(meta.lead);renderPush();$('#sCat').textContent=Object.keys(meta.catalog).length;$('#mySp').textContent=meta.spaces.length+'곳';const v=savings(monthStart());$('#myRep').textContent='이번 달 '+won(v.used+v.skM);$('#myFam').textContent=S.family?S.family.members.length+'명':'';$('#installBtn').hidden=!!standalone()}
function renderShop(){
 $('#shopList').innerHTML=shop.length?shop.map(s=>{const st=s.done?[]:findStock(s.name,null,true);return `<li class="shop sh${s.done?' done':''}"><input type="checkbox" data-chk="${esc(s.id)}" ${s.done?'checked':''} aria-label="${esc(s.name)} 샀음"><span><span class="nm">${esc(s.name)}</span>${st.length?`<span class="meta warn">집에 있어요: ${esc(stockText(st[0]))}</span>`:''}</span>${st.length?`<button class="btn sm" data-skip="${esc(s.id)}">안 살래요</button>`:'<span></span>'}<button class="rmx" data-rm="${esc(s.id)}" aria-label="삭제">×</button></li>`}).join(''):'<li class="empty">살 것이 없어요. 위에 적어보세요.</li>';
 $('#shopCount').textContent=shop.length?`${shop.filter(s=>s.done).length}/${shop.length}`:'';
 $('#toFridge').hidden=!shop.some(s=>s.done);
 const have=new Set(live().map(i=>i.name).concat(shop.map(s=>s.name)));
 const ag=[...new Set(inSpace().filter(i=>i.state!=='in').sort((a,b)=>(b.doneAt||0)-(a.doneAt||0)).map(i=>i.name))].filter(n=>!have.has(n)).slice(0,8);
 $('#again').innerHTML=ag.length?`<h3>다 쓴 것, 또 살까요?</h3><div class="chips">${ag.map(n=>`<button data-again="${esc(n)}">+ ${esc(n)}</button>`).join('')}</div>`:'';
}
function renderPick(){
 const L=live().filter(i=>i.group==='식품').sort((a,b)=>a.exp.localeCompare(b.exp));
 if(!rcPicked.size)L.filter(i=>left(i.exp)<=Math.max(meta.lead,3)&&left(i.exp)>=0).forEach(i=>rcPicked.add(i.name));
 $('#rcPick').innerHTML=L.length?L.slice(0,16).map(i=>`<button data-pick="${esc(i.name)}" aria-pressed="${rcPicked.has(i.name)}">${esc(i.name)} · ${dd(left(i.exp))}</button>`).join(''):'<span class="note">먹을 것을 먼저 추가해주세요.</span>';
 if(!sample)$('#rcStatus').textContent='인터넷에 연결되면 요리 추천을 쓸 수 있어요.';
}
function renderReport(){
 const from=per==='month'?new Date(today().getFullYear(),today().getMonth(),1).getTime():0;
 const v=savings(from),done=v.done,ate=v.ate,wst=v.wst;
 const rate=done.length?Math.round(wst.length/done.length*100):0;
 $('#repMain').innerHTML=done.length||v.sk.length?`<h2>${won(v.used+v.skM)} 아꼈어요</h2><p class="meta" style="margin:4px 0 0">버리지 않고 다 쓴 돈과, 집에 있어서 안 산 돈을 더했어요.</p>${done.length?`<div class="ratio"><i style="width:${100-rate}%;background:var(--grn)"></i><i style="width:${rate}%;background:var(--red)"></i></div><p class="meta" style="margin:0 0 14px">다 씀 ${ate.length}개 · 버림 ${wst.length}개 (버린 비율 ${rate}%)</p>`:'<div style="height:14px"></div>'}<div class="kpis"><div class="kpi"><b style="color:var(--grn)">${won(v.used)}</b><span>다 써서 아낀 돈</span></div><div class="kpi"><b>${won(v.skM)}</b><span>안 사서 아낀 돈 · ${v.sk.length}번</span></div><div class="kpi"><b style="color:var(--red)">${won(v.lost)}</b><span>버린 돈</span></div></div>`
  :'<div class="empty">아직 기록이 없어요. 물건을 다 쓰거나 버리면 여기에 쌓여요.</div>';
 const by={};wst.forEach(i=>{const k=i.group==='식품'?i.kind:i.group;by[k]=(by[k]||0)+1});const mx=Math.max(1,...Object.values(by));
 $('#repCat').innerHTML=Object.keys(by).length?Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="hb"><span>${esc(k)}</span><span class="t"><i style="width:${v/mx*100}%"></i></span><span class="v">${v}개</span></div>`).join(''):'<p class="note">버린 물건이 없어요.</p>';
 $('#repLog').innerHTML=done.length?done.sort((a,b)=>(b.doneAt||0)-(a.doneAt||0)).map(row).join(''):'<li class="empty">기록이 없어요.</li>';
}

/* routing */
const VIEWS=['home','shop','calendar','more','spaces','recipes','report','family','history'];
function route(){view=(location.hash||'#home').slice(1);if(view==='my')view='more';if(!VIEWS.includes(view))view='home';if(view!=='home'&&tidy){tidy=false;picked.clear();$('#tidyBtn').setAttribute('aria-pressed','false');$('#tidyBtn').textContent='선택'}
 $$('.view').forEach(v=>v.hidden=v.id!=='v-'+view);const tab=['spaces','recipes','report','family'].includes(view)?'more':view==='history'?'home':view;
 $$('.tabbar a').forEach(a=>{if(a.dataset.v===tab)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});render();window.scrollTo(0,0)}
addEventListener('hashchange',route);

/* sheet + toast */
let lastFocus=null;
function openSheet(html){$('#sheet').onclick=null;$('#sheet').onchange=null;lastFocus=document.activeElement;$('#sheet').innerHTML='<div class="grab"></div>'+html;$('#scrim').hidden=false;const f=$('#sheet').querySelector('input:not([type=file]),select,button');if(f)f.focus()}
function closeSheet(){$('#scrim').hidden=true;$('#sheet').innerHTML='';if(lastFocus&&document.contains(lastFocus))lastFocus.focus()}
$('#scrim').addEventListener('click',e=>{if(e.target.id==='scrim')closeSheet()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#scrim').hidden)closeSheet()});
let undoFn=null,tt=null;
function toast(t,u){$('#toastT').textContent=t;undoFn=u;$('#toastU').hidden=!u;$('#toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('#toast').hidden=true,4500)}
$('#toastU').addEventListener('click',()=>{if(undoFn)undoFn();$('#toast').hidden=true});

/* item detail */
function openItem(id){
 const i=items.find(x=>x.id===id);if(!i)return;const n=left(i.exp);
 openSheet(`<div style="display:flex;gap:12px;align-items:center">${badge(i)}<div style="flex:1"><h2>${esc(i.name)}</h2><span class="meta">${esc(i.group==='식품'?i.kind:i.group)} · ${esc(spName(i))} ${esc(i.place)}</span></div>${remHtml(i)}</div>
 <dl class="dl"><dt>소비기한</dt><dd>${esc(i.exp.replace(/-/g,'.'))} (${dd(n)})</dd><dt>산 날짜</dt><dd>${esc((i.buy||'-').replace(/-/g,'.'))}</dd><dt>개수</dt><dd>${esc(i.qty)}</dd><dt>산 가격</dt><dd>${i.price?won(i.price):'-'}</dd>${i.code?`<dt>바코드</dt><dd>${esc(i.code)}</dd>`:''}${i.memo?`<dt>메모</dt><dd>${esc(i.memo)}</dd>`:''}</dl>
 ${i.state==='in'?`<div class="btns"><button class="btn pri" data-act="ate">다 썼어요</button><button class="btn red" data-act="waste">버렸어요</button></div><div class="btns" style="margin-top:8px">${i.qty>1?'<button class="btn" data-act="use1">1개 썼어요</button>':''}<button class="btn" data-act="toshop">장보기에 넣기</button></div>
 <label for="mvPlace">보관 위치 바꾸기</label>${placeSel('mvPlace',i.space,i.place)}
 <label for="mvNotify">알림 받을 사람</label>${notifySel('mvNotify',itemNotify(i))}`:`<button class="btn wide" data-act="restore">되돌리기</button>`}
 <div class="btns" style="margin-top:12px"><button class="btn" data-act="edit">수정</button><button class="btn red" data-act="del">삭제</button></div>`);
 const before={...i},undo=()=>{Object.assign(i,before);if(!items.includes(i))items.push(i);render();saveItem(i)};
 $('#mvNotify')?.addEventListener('change',async e=>{const v=e.target.value,sv=spNotify(meta.spaces.find(x=>x.id===i.space)||space());if(v===sv)delete i.notify;else{i.notify=v;if(v==='me'&&!i.owner)i.owner=S.uid}toast(v==='me'?i.name+': 넣은 사람만 알림을 받아요':i.name+': 함께 쓰는 사람 모두 알림을 받아요');await saveItem(i)});
 $('#mvPlace')?.addEventListener('change',async e=>{const [sid,pl]=splitPl(e.target.value);i.space=sid;i.place=pl;if(i.place.includes('냉동')&&left(i.exp)<30&&i.group==='식품')i.exp=addDays(30);closeSheet();render();toast(i.name+' → '+(sid!==space().id?spName(i)+' ':'')+i.place,undo);await saveItem(i)});
 $('#sheet').onclick=async e=>{const a=e.target.closest('[data-act]')?.dataset.act;if(!a)return;
  if(a==='edit'){openAdd(i);return}
  if(a==='del'){items=items.filter(x=>x!==i);closeSheet();render();toast(i.name+' 삭제됨',()=>{items.push(i);render();saveItem(i)});await del('',i.id);return}
  if(a==='toshop'){addShop(i.name);closeSheet();toast(i.name+'을(를) 장보기에 넣었어요');return}
  if(a==='ate'||a==='waste'){i.state=a;i.doneAt=Date.now()}
  if(a==='restore'){i.state='in';delete i.doneAt}
  if(a==='use1')i.qty=Math.max(1,i.qty-1);
  closeSheet();render();toast(a==='ate'?i.name+' 다 씀':a==='waste'?i.name+' 버림':a==='use1'?i.name+' 남은 수량 '+i.qty:i.name+' 되돌림',undo);await saveItem(i)};
}

/* add / edit */
let fstat=()=>{},expTouched=false;
const USUAL=[['장아찌',90],['젓갈',90],['매실청',180],['레몬청',60],['김치',30],['깍두기',30],['동치미',30],['나물',3],['반찬',4],['미역국',3],['된장국',3],['국물',3],['찌개',3],['카레',3],['식혜',5],['떡',3],['잼',30],['육수',3],['밥',1]];
const usualDays=n=>{n=n||'';const m=USUAL.find(([w])=>n.includes(w));return m?m[1]:0};
const setExp=(v,hint)=>{$('#aExp').value=v;expTouched=true;if(hint!=null)$('#expHint').textContent=hint};
function openAdd(ed){
 const sp=space(),i=ed||{name:'',code:'',group:grp!=='전체'?grp:'식품',kind:'기타',place:sp.places[0],exp:addDays(7),buy:ymd(new Date()),qty:1,price:'',memo:''};
 const freq=[...new Map(inSpace().slice().sort((a,b)=>(b.added||0)-(a.added||0)).map(x=>[x.name,x])).values()].slice(0,8);
 const places=[...new Set([...sp.places,i.place])];
 openSheet(`<h2>${ed?'수정하기':'물건 추가'}</h2>
 ${ed?'':`<div class="caps" style="margin-top:12px">
  <label class="cap big" for="fShelf"><svg viewBox="0 0 34 34" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="3" width="26" height="28" rx="3"/><path d="M4 13h26M4 22h26"/><rect x="8" y="6" width="5" height="6" fill="currentColor" stroke="none"/><rect x="16" y="8" width="8" height="4" fill="currentColor" stroke="none"/><circle cx="11" cy="18" r="3"/><rect x="18" y="15" width="6" height="6"/><rect x="8" y="25" width="10" height="4" fill="currentColor" stroke="none"/></svg><span>여러 개 한 번에 찍기<small>택배에서 꺼낸 물건이나 냉장고 칸을 찍으면 이름과 날짜를 찾아드려요. 4장까지</small></span><input type="file" id="fShelf" accept="image/*" multiple></label>
  <button type="button" class="cap" id="bBar"><svg viewBox="0 0 34 34" aria-hidden="true"><g fill="currentColor"><rect x="3" y="6" width="2" height="22"/><rect x="7" y="6" width="1" height="22"/><rect x="10" y="6" width="3" height="22"/><rect x="15" y="6" width="1" height="22"/><rect x="18" y="6" width="2" height="22"/><rect x="22" y="6" width="1" height="22"/><rect x="25" y="6" width="3" height="22"/><rect x="30" y="6" width="1" height="22"/></g></svg>바코드 찍기</button>
  <label class="cap" for="fDate"><svg viewBox="0 0 34 34" aria-hidden="true"><rect x="4" y="7" width="26" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 13h26M11 4v6M23 4v6" stroke="currentColor" stroke-width="2"/><rect x="9" y="17" width="6" height="5" fill="#d8381f"/></svg>날짜 찍기<input type="file" id="fDate" accept="image/*" capture="environment"></label>
  <label class="cap" for="fRec"><svg viewBox="0 0 34 34" aria-hidden="true"><path d="M8 3h18v28l-3-2-3 2-3-2-3 2-3-2-3 2z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 10h10M12 15h10M12 20h6" stroke="currentColor" stroke-width="2"/></svg>주문내역·영수증<input type="file" id="fRec" accept="image/*" multiple></label></div>
  <input type="file" id="fBar" accept="image/*" capture="environment" hidden>
  <p class="tip">택배를 뜯었다면: 물건을 <b>날짜가 보이게</b> 모아 놓고 <b>여러 개 한 번에 찍기</b>를 누르세요. 온라인으로 샀다면 주문내역을 캡처해서 <b>주문내역·영수증</b>에 올려도 돼요.</p>
  <div class="status" id="aStatus" role="status"></div>
  ${freq.length?`<label>자주 사는 것</label><div class="chips" id="freq">${freq.map(x=>`<button type="button" data-f="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>`:''}`}
 <form id="aForm" autocomplete="off">
  ${ed?'':`<h3 style="margin-top:22px">직접 적기</h3><p class="note">바코드가 없어도 돼요. 이름과 날짜만 적으면 저장돼요.</p>`}
  <label for="aName">이름</label><input id="aName" required value="${esc(i.name)}" placeholder="예: 엄마표 김치, 두부">
  <label for="aExp">언제까지 먹을(쓸) 건가요?</label><input id="aExp" type="date" required value="${esc(i.exp)}">
  <div class="chips" id="quick">${[[1,'내일'],[3,'+3일'],[7,'+1주'],[14,'+2주'],[30,'+1달'],[90,'+3달'],[180,'+6달'],[365,'+1년']].map(([d,t])=>`<button type="button" data-d="${d}">${t}</button>`).join('')}</div>
  <p class="note" id="expHint">포장에 날짜가 없으면 직접 정하세요.</p>
  <details class="more" ${ed?'open':''}><summary>더 적기 (안 적어도 돼요)</summary>
  <div class="two"><div><label for="aGroup">분류</label><select id="aGroup">${[...new Set([...meta.groups,i.group])].map(k=>`<option ${k===i.group?'selected':''}>${esc(k)}</option>`).join('')}</select></div><div id="kindBox"><label for="aKind">종류</label><select id="aKind">${KN.map(k=>`<option ${k===i.kind?'selected':''}>${k}</option>`).join('')}</select></div></div>
  <label for="aPlace">보관 위치</label>${placeSel('aPlace',ed?ed.space:sp.id,i.place)}
  <div class="two"><div><label for="aQty">개수</label><input id="aQty" type="number" min="1" inputmode="numeric" value="${esc(i.qty)}"></div><div><label for="aPrice">산 가격(원)</label><input id="aPrice" type="number" min="0" step="10" inputmode="numeric" value="${esc(i.price)}" placeholder="몰라도 돼요"></div></div>
  <div class="two"><div><label for="aBuy">산 날짜</label><input id="aBuy" type="date" value="${esc(i.buy||'')}"></div><div><label for="aCode">바코드</label><input id="aCode" inputmode="numeric" value="${esc(i.code)}" placeholder="찍으면 자동으로 채워져요"></div></div>
  <label for="aMemo">메모</label><input id="aMemo" value="${esc(i.memo)}" placeholder="예: 뜯었음, 반 남음">
  <label for="aNotify">알림 받을 사람</label>${notifySel('aNotify',i.notify||spNotify(ed?meta.spaces.find(x=>x.id===ed.space)||sp:sp))}
  </details>
  <button class="btn pri wide" style="margin-top:16px">${ed?'저장하기':'추가하기'}</button>
  ${ed?'':'<button class="btn wide" data-more="1" style="margin-top:8px">추가하고 하나 더</button>'}
 </form>`);
 expTouched=!!ed;
 fstat=(t,k)=>{const e=$('#aStatus');if(e){e.textContent=t;e.className='status '+(k||'')}};
 $('#aExp').addEventListener('input',()=>{expTouched=true});
 const syncKind=()=>{$('#kindBox').style.visibility=$('#aGroup').value==='식품'?'visible':'hidden'};syncKind();
 $('#aGroup').addEventListener('change',syncKind);
 $('#aName').addEventListener('change',()=>{const n=$('#aName').value;if(!expTouched){const d=usualDays(n);if(d){$('#aExp').value=addDays(d);$('#expHint').textContent=`냉장 보관하면 보통 ${d}일쯤으로 정해요. 상태를 보고 바꿔도 돼요.`}}if(!ed){const g=guessGroup(n);if(meta.groups.includes(g))$('#aGroup').value=g;syncKind()}if($('#aKind').value==='기타')$('#aKind').value=guess(n);const st=findStock(n,ed&&ed.id);if(st.length)fstat('집에 이미 있어요: '+st.slice(0,2).map(stockText).join(', '),'warn');else if($('#aStatus')?.classList.contains('warn'))fstat('')});
 $('#quick').onclick=e=>{const d=e.target.dataset.d;if(d)setExp(addDays(+d))};
 $('#aCode').addEventListener('change',()=>fillCode($('#aCode').value.trim()));
 $('#freq')?.addEventListener('click',e=>{const x=items.find(y=>y.id===e.target.dataset.f);if(!x)return;$('#aName').value=x.name;if(meta.groups.includes(x.group))$('#aGroup').value=x.group;$('#aKind').value=x.kind;setPl(sp.id,x.place);$('#aPrice').value=x.price||'';syncKind();const span=x.buy?Math.max(1,Math.round((parse(x.exp)-parse(x.buy))/864e5)):defDays(x);setExp(addDays(span));fstat('지난번처럼 '+span+'일 뒤로 채웠어요. 포장에 적힌 날짜와 같은지 봐주세요.','ok')});
 $('#fShelf')?.addEventListener('change',readShelf);$('#fBar')?.addEventListener('change',readBar);$('#bBar')?.addEventListener('click',scanLive);$('#fDate')?.addEventListener('change',readDate);$('#fRec')?.addEventListener('change',readReceipt);
 $('#aForm').addEventListener('submit',async e=>{e.preventDefault();
  const o={...(ed||{}),id:ed?ed.id:uid36(),name:$('#aName').value.trim(),group:$('#aGroup').value,kind:$('#aKind').value,place:splitPl($('#aPlace').value)[1],space:splitPl($('#aPlace').value)[0],exp:$('#aExp').value,qty:Math.max(1,+$('#aQty').value||1),price:+$('#aPrice').value||0,buy:$('#aBuy').value,code:$('#aCode').value.trim(),memo:$('#aMemo').value.trim(),state:ed?ed.state:'in',added:ed?ed.added:Date.now(),owner:ed?ed.owner:S.uid};
  {const nv=$('#aNotify').value;if(nv===spNotify(meta.spaces.find(x=>x.id===o.space)))delete o.notify;else{o.notify=nv;if(nv==='me'&&!o.owner)o.owner=S.uid}}
  if(!o.name||!o.exp)return;
  leaveDemo();const k=items.findIndex(x=>x.id===o.id);if(k>=0)items[k]=o;else items.push(o);
  if(o.code){const c={name:o.name,group:o.group,kind:o.kind,place:o.place,days:o.buy?Math.max(0,Math.round((parse(o.exp)-parse(o.buy))/864e5)):0};meta.catalog[o.code]=c;S.put('code',{id:o.code,...c})}
  const again=!ed&&e.submitter&&e.submitter.dataset.more;
  closeSheet();if(!ed&&view!=='home')location.hash='#home';render();
  if(again){openAdd();fstat('추가했어요: '+o.name+'. 다음 물건을 찍거나 적어주세요.','ok')}else toast((ed?'저장했어요: ':'추가했어요: ')+o.name+' ('+dd(left(o.exp))+')');
  await saveItem(o)});
}
function fillCode(c){const x=meta.catalog[c];if(!x)return false;if(x.days&&!expTouched){$('#aExp').value=addDays(x.days);$('#expHint').textContent=`지난번엔 ${x.days}일 뒤였어요. 포장에 적힌 날짜와 같은지 봐주세요.`}$('#aName').value=x.name;if(x.group&&meta.groups.includes(x.group))$('#aGroup').value=x.group;$('#aKind').value=x.kind||guess(x.name);if(x.place)setPl(space().id,x.place);$('#kindBox').style.visibility=$('#aGroup').value==='식품'?'visible':'hidden';return true}
async function readBar(e){const f=e.target.files[0];e.target.value='';if(!f)return;fstat('바코드를 읽는 중…');let code=null;
 try{if('BarcodeDetector' in window){const r=await new BarcodeDetector().detect(await createImageBitmap(f));if(r[0])code=r[0].rawValue}}catch(err){}
 if(!code&&window.ZXing){const u=URL.createObjectURL(f);try{code=(await new ZXing.BrowserMultiFormatReader().decodeFromImageUrl(u)).getText()}catch(err){}URL.revokeObjectURL(u)}
 if(!code){fstat('바코드를 찾지 못했어요. 가까이서 다시 찍거나 번호를 직접 입력하세요.','err');return}
 gotCode(code)}
function gotCode(code){if(!$('#aCode'))return;$('#aCode').value=code;if(!fillCode(code)){fstat('처음 보는 바코드예요. 이름을 한 번만 적어주시면 다음부터는 알아서 채워드려요.','ok');$('#aName').focus()}else fstat('전에 추가한 물건이에요: '+$('#aName').value+'. 날짜를 찍거나 골라주세요.','ok')}
async function ask(prompt,f){const r=await sample(prompt,{images:[f],modelTier:'quick'});const m=r.text.match(/[\[{][\s\S]*[\]}]/);return m?JSON.parse(m[0]):null}
const noAI='지금은 사진을 읽을 수 없어요(인터넷 연결 확인). 직접 적어주세요.';
async function readDate(e){const f=e.target.files[0];e.target.value='';if(!f)return;if(!sample){fstat(noAI,'err');return}fstat('기한 날짜를 읽는 중…');
 try{const j=await ask('상품 포장 사진입니다. 소비기한(유통기한, 사용기한, EXP, BB 포함) 날짜와 보이면 상품명을 찾으세요. 오늘은 '+ymd(new Date())+'. 기한 대신 제조일(MFG, 제조일자)과 "제조일로부터 N개월/N년" 같은 문구가 있으면 그걸로 기한을 계산하세요. 연도가 없으면 오늘 이후 가장 가까운 날짜로. JSON만: {"date":"YYYY-MM-DD"|null,"name":string|null}',f);
  if(j&&/^\d{4}-\d{2}-\d{2}$/.test(j.date||'')){setExp(j.date,'포장에서 읽은 날짜예요.');if(j.name&&!$('#aName').value){$('#aName').value=String(j.name).slice(0,40);$('#aName').dispatchEvent(new Event('change'))}fstat(j.date.replace(/-/g,'.')+'까지예요 ('+dd(left(j.date))+'). 맞으면 추가하기를 눌러주세요.','ok')}
  else fstat('날짜를 찾지 못했어요. 날짜 부분이 잘 보이게 다시 찍어주세요.','err')}catch(err){fstat(err&&err.code==='rate_limited'?'잠시 후 다시 시도해주세요.':'사진을 읽지 못했어요.','err')}}
async function readReceipt(e){const fs=[...e.target.files].slice(0,4);e.target.value='';if(!fs.length)return;if(!sample){fstat(noAI,'err');return}fstat('주문내역에서 물건을 찾고 있어요…');
 const sp=space(),myDate=expTouched&&$('#aExp')&&/^\d{4}-\d{2}-\d{2}$/.test($('#aExp').value)?$('#aExp').value:null,myName=$('#aName')?$('#aName').value.trim():'';
 try{const r0=await sample('영수증 사진이나 온라인 쇼핑 주문내역 캡처 화면입니다(여러 장이면 모두 합쳐서). 취소·반품된 상품은 빼세요. 기한 관리가 필요한 식품과 뷰티·위생용품만 골라 목록으로 만드세요(봉투 제외). 각 항목: name(짧은 한국어 상품명), qty(숫자), price(원, 숫자), group(식품/뷰티·위생), kind(식품이면 '+KN.join('/')+' 중 하나. 재료가 아니라 제품 형태로 고르세요: 버섯스낵은 과자, 딸기우유는 유제품), place('+sp.places.join('/')+' 중 알맞은 것), days(구매일부터 일반적인 보관 가능 일수 추정). JSON 배열만 답하세요.',{images:fs,modelTier:'default'});const m0=r0.text.match(/\[[\s\S]*\]/),j=m0?JSON.parse(m0[0]):[];
  if(!Array.isArray(j)||!j.length){fstat('물건을 찾지 못했어요. 상품 이름이 다 보이게 다시 찍거나 캡처해주세요.','err');return}
  const rows=j.slice(0,40).map(x=>{const name=String(x.name||'').slice(0,40);return {name,qty:Math.max(1,+x.qty||1),price:+x.price||0,group:meta.groups.includes(x.group)?x.group:guessGroup(name),kind:KN.includes(x.kind)?x.kind:guess(name),place:sp.places.includes(x.place)?x.place:sp.places[0],space:sp.id,exp:addDays(Math.min(1095,Math.max(1,+x.days||7)))}}).filter(x=>x.name);
  let note='날짜는 보통 보관 기간으로 예상했어요. 포장에 적힌 날짜와 다르면 고쳐주세요.';
  if(myDate){const k=rows.length===1?0:rows.findIndex(x=>myName&&(x.name.includes(myName)||myName.includes(x.name)));
   if(k>=0){rows[k].exp=myDate;rows[k].dated=true;note=rows.length===1?'날짜는 먼저 넣은 '+myDate.replace(/-/g,'.')+'로 넣었어요.':rows[k].name+'에는 먼저 넣은 날짜('+myDate.replace(/-/g,'.')+')를 넣었어요. 나머지는 예상 날짜예요.'}
   else note='먼저 넣은 날짜는 '+myDate.replace(/-/g,'.')+'예요. 어느 물건인지 몰라서 넣지 않았어요. 해당 물건의 날짜를 이걸로 바꿔주세요.'}
  openReview(rows,{title:`주문내역에서 ${rows.length}개를 찾았어요`,note,keepDup:true});
 }catch(err){fstat(err&&err.code==='rate_limited'?'잠시 후 다시 시도해주세요.':'주문내역을 읽지 못했어요. 다시 올려주세요.','err')}}

async function readShelf(e){const fs=[...e.target.files].slice(0,4);e.target.value='';if(!fs.length)return;if(!sample){fstat(noAI,'err');return}
 fstat(`사진 ${fs.length}장에서 물건을 찾고 있어요. 10초쯤 걸려요`);const sp=space();
 try{const r=await sample('물건 사진입니다. 탁자에 모아 놓은 택배 상품이거나 보관함(냉장고 칸, 냉동실, 서랍, 찬장, 욕실 선반 등)일 수 있어요. 포장의 상품명과 소비기한·유통기한 날짜를 최대한 읽으세요. 기한 관리가 필요한 물건을 모두 찾아 목록으로 만드세요. 같은 물건이 여러 개면 qty로 합치세요. 오늘은 '+ymd(new Date())+'. 각 항목: name(짧은 한국어 이름, 상표가 읽히면 포함), qty(숫자), group(식품/뷰티·위생), kind(식품이면 '+KN.join('/')+' 중 하나. 재료가 아니라 제품 형태로 고르세요: 버섯스낵은 과자, 딸기우유는 유제품), place(이 사진이 어느 장소인지 '+sp.places.join('/')+' 중 하나), date(포장에서 기한 날짜가 읽히면 YYYY-MM-DD. 제조일과 "제조일로부터 N개월/N년" 문구가 있으면 계산한 날짜. 아니면 null), days(date가 없으면 지금부터 남은 보관 가능 일수를 상태와 종류로 추정). JSON 배열만 답하세요.',{images:fs,modelTier:'default'});
  const m=r.text.match(/\[[\s\S]*\]/),j=m?JSON.parse(m[0]):[];
  if(!Array.isArray(j)||!j.length){fstat('물건을 찾지 못했어요. 밝은 곳에서 칸 전체가 보이게 다시 찍어주세요.','err');return}
  const rows=j.slice(0,60).map(x=>{const name=String(x.name||'').slice(0,40),dated=/^\d{4}-\d{2}-\d{2}$/.test(x.date||'');return {name,qty:Math.max(1,+x.qty||1),price:lastPrice(name),group:meta.groups.includes(x.group)?x.group:guessGroup(name),kind:KN.includes(x.kind)?x.kind:guess(name),place:sp.places.includes(x.place)?x.place:sp.places[0],space:sp.id,exp:dated?x.date:addDays(Math.min(1095,Math.max(0,Math.round(+x.days)||7))),dated}}).filter(x=>x.name);
  openReview(rows,{title:`${rows.length}개를 찾았어요`,note:'추가할 것만 체크하세요. 이미 있는 물건은 체크를 빼 두었어요.',placePick:true});
 }catch(err){fstat(err&&err.code==='rate_limited'?'잠시 후 다시 시도해주세요.':'사진을 읽지 못했어요. 다시 찍어주세요.','err')}}
function openReview(rows,opt){const sp=space();
 rows.forEach(x=>{x.dup=findStock(x.name)[0]||null;x.on=opt.keepDup||!x.dup});
 const meta1=x=>`${x.dated?'날짜 확인됨':'날짜는 예상이에요'} · ${esc(x.place)}${x.qty>1?' · '+x.qty+'개':''}${x.dup?` · <span class="warn">집에 있어요: ${esc(stockText(x.dup))}</span>`:''}`;
 openSheet(`<h2>${esc(opt.title)}</h2><p class="note">${esc(opt.note)}</p>
 ${opt.placePick?`<label for="rvPlace">어디를 찍었나요?</label><select id="rvPlace"><option value="">알아서 정해주세요</option>${sp.places.map(p=>`<option>${esc(p)}</option>`).join('')}</select>`:''}
 <div class="btns" style="margin-top:12px"><button class="btn sm" id="rvAll">모두 선택</button><button class="btn sm" id="rvNone">모두 해제</button></div>
 ${rows.map((x,k)=>`<div class="rv"><input type="checkbox" ${x.on?'checked':''} data-k="${k}" aria-label="${esc(x.name)} 저장"><input value="${esc(x.name)}" data-n="${k}" aria-label="이름"><input type="date" value="${x.exp}" data-e="${k}" aria-label="기한"><span class="meta rvm" data-m="${k}">${meta1(x)}</span></div>`).join('')}
 <button class="btn pri wide" id="rAdd" style="margin-top:16px"></button>`);
 const cnt=()=>{const n=$$('#sheet [data-k]').filter(c=>c.checked).length;$('#rAdd').textContent=n?`${n}개 추가하기`:'추가할 것을 체크해주세요';$('#rAdd').disabled=!n};cnt();
 $('#sheet').onchange=e=>{if(e.target.dataset.k!=null)cnt();if(e.target.id==='rvPlace'){rows.forEach((x,k)=>{x.place=e.target.value||x.place0||x.place;$(`[data-m="${k}"]`).innerHTML=meta1(x)})}};
 rows.forEach(x=>x.place0=x.place);
 $('#rvAll').onclick=()=>{$$('#sheet [data-k]').forEach(c=>c.checked=true);cnt()};$('#rvNone').onclick=()=>{$$('#sheet [data-k]').forEach(c=>c.checked=false);cnt()};
 $('#rAdd').onclick=async()=>{leaveDemo();const add=[],pl=$('#rvPlace')?.value;rows.forEach((x,k)=>{if(!$(`[data-k="${k}"]`).checked)return;const o={name:$(`[data-n="${k}"]`).value.trim()||x.name,qty:x.qty,price:x.price||0,group:x.group,kind:x.kind,place:pl||x.place0,space:sp.id,exp:$(`[data-e="${k}"]`).value||x.exp,id:uid36(),buy:ymd(new Date()),code:'',memo:'',state:'in',added:Date.now(),owner:S.uid};items.push(o);add.push(o)});closeSheet();if(view!=='home')location.hash='#home';render();toast(add.length+'개를 추가했어요');for(const o of add)await saveItem(o)};
}

/* spaces */
function openSpacePicker(){openSheet(`<h2>어느 장소를 볼까요?</h2>${meta.spaces.map(s=>`<button class="opt${s.id===meta.cur?' on':''}" data-pick-sp="${esc(s.id)}"><span class="grow">${esc(s.name)}</span><span class="meta">${items.filter(i=>i.space===s.id&&i.state==='in').length}개${s.id===meta.cur?' · 지금 보는 곳':''}</span></button>`).join('')}<a class="opt" href="#spaces" id="goSpaces" style="border:0"><span class="grow">보관 장소 관리</span><span class="meta">›</span></a>`);
 $('#sheet').onclick=e=>{const b=e.target.closest('[data-pick-sp]');if(b){switchSpace(b.dataset.pickSp);closeSheet()}else if(e.target.closest('#goSpaces'))closeSheet()}}
function switchSpace(id){meta.cur=id;grp='전체';picked.clear();saveMeta();render();toast(space().name+'을(를) 보고 있어요')}
function openSpaceEdit(s){const isNew=!s;s=s||{id:uid36(),name:'',places:['냉장실','냉동실','실온']};
 const used=p=>items.some(i=>i.space===s.id&&i.place===p&&i.state==='in');
 openSheet(`<h2>${isNew?'장소 추가':'장소 편집'}</h2><label for="spName">장소 이름</label><input id="spName" value="${esc(s.name)}" placeholder="예: 회사, 부모님 댁" required>
 <label for="spNotify">이 장소 물건의 알림</label>${notifySel('spNotify',spNotify(s))}<p class="note">가족과 함께 써도, '넣은 사람만'으로 하면 다른 가족에게는 알림이 가지 않아요. 물건마다 따로 바꿀 수도 있어요.</p>
 <label>보관 위치</label><div id="spPlaces"></div><div class="bar1" style="margin-top:8px"><input id="spNew" placeholder="예: 욕실, 김치냉장고" aria-label="새 보관 위치"><button class="btn" id="spAdd" style="flex:none">추가</button></div>
 <button class="btn pri wide" id="spSave" style="margin-top:16px">저장</button>${!isNew&&meta.spaces.length>1?'<button class="btn red wide" id="spDel" style="margin-top:8px">이 장소 삭제</button>':''}<div class="status" id="spStatus" role="status"></div>`);
 let places=s.places.slice();
 const draw=()=>{$('#spPlaces').innerHTML=places.map((p,k)=>`<div class="shop" style="grid-template-columns:minmax(0,1fr) 44px"><span>${esc(p)}${used(p)?' <span class="meta">· 물건이 있어 못 지워요</span>':''}</span>${used(p)?'<span></span>':`<button class="rmx" data-pk="${k}" aria-label="${esc(p)} 삭제">×</button>`}</div>`).join('')};draw();
 $('#spPlaces').onclick=e=>{const k=e.target.dataset.pk;if(k!=null){places.splice(+k,1);draw()}};
 const addP=()=>{const v=$('#spNew').value.trim();if(v&&!places.includes(v)){places.push(v);draw()}$('#spNew').value=''};
 $('#spAdd').onclick=addP;$('#spNew').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addP()}});
 $('#spSave').onclick=()=>{const n=$('#spName').value.trim();if(!n||!places.length){$('#spStatus').textContent='이름과 보관 위치를 하나 이상 넣어주세요.';$('#spStatus').className='status err';return}s.name=n;s.places=places;s.notify=$('#spNotify').value;if(isNew)meta.spaces.push(s);saveMeta();closeSheet();render();toast(n+' 저장됨')};
 $('#spDel')?.addEventListener('click',()=>{if(items.some(i=>i.space===s.id&&i.state==='in')){$('#spStatus').textContent='물건이 남아 있는 장소는 지울 수 없어요. 물건을 먼저 정리해주세요.';$('#spStatus').className='status err';return}meta.spaces=meta.spaces.filter(x=>x!==s);if(meta.cur===s.id)meta.cur=meta.spaces[0].id;saveMeta();closeSheet();render();toast(s.name+' 삭제됨')});
}
$('#spaceBtn').addEventListener('click',openSpacePicker);
$('#addSpace').addEventListener('click',()=>openSpaceEdit());
$('#spaceList').addEventListener('click',e=>{const pl=e.target.closest('[data-pl]');if(pl){openPlace(pl.dataset.sid,pl.dataset.pl);return}const b=e.target.closest('[data-sp]');if(!b)return;const s=meta.spaces.find(x=>x.id===b.dataset.id);if(b.dataset.sp==='go'){switchSpace(s.id);location.hash='#home'}else openSpaceEdit(s)});

/* groups edit */
function openGroups(){
 const open=()=>{openSheet(`<h2>분류 편집</h2><p class="note">홈 위쪽에 보이는 분류예요. 물건이 남아 있는 분류는 지울 수 없어요.</p>${meta.groups.map((g,k)=>{const used=items.some(i=>i.group===g&&i.state==='in');return `<div class="shop" style="grid-template-columns:minmax(0,1fr) 44px"><span>${esc(g)}</span>${used||g==='식품'?'<span></span>':`<button class="rmx" data-gk="${k}" aria-label="${esc(g)} 삭제">×</button>`}</div>`}).join('')}<div class="bar1" style="margin-top:10px"><input id="gNew" placeholder="예: 약, 반려동물" aria-label="새 분류"><button class="btn" id="gAdd" style="flex:none">추가</button></div>`);
  $('#gAdd').onclick=()=>{const v=$('#gNew').value.trim();if(v&&!meta.groups.includes(v)){meta.groups.push(v);saveMeta();render();open()}};
  $('#sheet').onclick=e=>{const k=e.target.dataset.gk;if(k!=null){const g=meta.groups[+k];if(grp===g)grp='전체';meta.groups.splice(+k,1);saveMeta();render();open()}}};
 open()}

/* tidy (bulk) */
$('#tidyBtn').addEventListener('click',()=>{tidy=!tidy;picked.clear();$('#tidyBtn').setAttribute('aria-pressed',tidy);$('#tidyBtn').textContent=tidy?'취소':'선택';render()});
$('#selbar').addEventListener('click',async e=>{const a=e.target.dataset.bulk;if(!a)return;
 if(a==='done'){$('#tidyBtn').click();return}
 if(a==='all'){const ids=shownItems().map(i=>i.id);const on=ids.length&&ids.every(id=>picked.has(id));ids.forEach(id=>on?picked.delete(id):picked.add(id));render();return}
 const sel=items.filter(i=>picked.has(i.id));if(!sel.length){toast('물건을 먼저 눌러서 골라주세요');return}
 if(a==='notify'){openSheet(`<h2>고른 ${sel.length}개의 알림</h2><p class="note">기한이 다가오면 누가 알림을 받을까요?</p><button class="opt" data-nt="family"><span class="grow">함께 쓰는 사람 모두</span></button><button class="opt" data-nt="me" style="border:0"><span class="grow">넣은 사람만</span></button>`);
  $('#sheet').onclick=async ev=>{const b=ev.target.closest('[data-nt]');if(!b)return;const v=b.dataset.nt;closeSheet();for(const i of sel){const sv=spNotify(meta.spaces.find(x=>x.id===i.space));if(v===sv)delete i.notify;else{i.notify=v;if(v==='me'&&!i.owner)i.owner=S.uid}saveItem(i)}picked.clear();render();toast(`${sel.length}개: ${v==='me'?'넣은 사람만':'함께 쓰는 사람 모두'} 알림을 받아요`)};return}
 if(a==='move'){openSheet(`<h2>고른 ${sel.length}개를 어디로 옮길까요?</h2>${meta.spaces.map(s=>s.places.map(p=>`<button class="opt" data-mv="${esc(s.id+'|'+p)}"><span class="grow">${meta.spaces.length>1?esc(s.name)+' · ':''}${esc(p)}</span></button>`).join('')).join('')}`);
  $('#sheet').onclick=async ev=>{const b=ev.target.closest('[data-mv]');if(!b)return;const [sid,pl]=splitPl(b.dataset.mv);closeSheet();for(const i of sel){i.space=sid;i.place=pl;saveItem(i)}picked.clear();render();toast(`${sel.length}개를 ${pl}(으)로 옮겼어요`)};return}
 const before=sel.map(i=>({...i}));
 if(a==='del')items=items.filter(i=>!picked.has(i.id));else sel.forEach(i=>{i.state=a;i.doneAt=Date.now()});
 picked.clear();render();
 toast(sel.length+'개 '+(a==='ate'?'다 씀':a==='waste'?'버림':'삭제')+' 처리',async()=>{before.forEach(b=>{const k=items.findIndex(x=>x.id===b.id);if(k>=0)items[k]=b;else items.push(b)});render();for(const b of before)await saveItem(b)});
 for(const i of sel){if(a==='del')await del('',i.id);else await saveItem(i)}});

/* shop */
function addShop(name,quiet){name=String(name).trim();if(!name||shop.some(s=>s.name===name&&!s.done))return;const s={id:uid36(),name,done:false,added:Date.now()};shop.push(s);render();saveShop(s);const st=findStock(name,null,true);if(st.length&&!quiet)toast('집에 이미 있어요: '+stockText(st[0]))}
$('#shopForm').addEventListener('submit',e=>{e.preventDefault();addShop($('#shopIn').value);$('#shopIn').value='';$('#haveRes').textContent=''});
$('#shopIn').addEventListener('input',()=>{const v=$('#shopIn').value.trim(),r=$('#haveRes');if(core(v).length<2){r.textContent='';return}const st=findStock(v,null,true);if(st.length){r.className='status warn';r.textContent='집에 있어요: '+st.slice(0,3).map(stockText).join(', ')}else{r.className='status ok';r.textContent='집에 없어요. 넣기를 누르면 살 것에 들어가요.'}});
$('#v-shop').addEventListener('click',async e=>{const t=e.target;
 if(t.dataset.again){addShop(t.dataset.again);return}
 if(t.dataset.skip){const s=shop.find(x=>x.id===t.dataset.skip);if(!s)return;const st=findStock(s.name,null,true)[0],price=(st&&st.price)||lastPrice(s.name),rec={id:uid36(),name:s.name,price,at:Date.now()};meta.skips=(meta.skips||[]).concat(rec);shop=shop.filter(x=>x!==s);render();S.put('skip',rec);toast(s.name+' 안 사기로 했어요'+(price?' · '+won(price)+' 아낌':''),()=>{meta.skips=meta.skips.filter(x=>x!==rec);shop.push(s);render();S.del('skip',rec.id);saveShop(s)});await del('shop',s.id);return}
 if(t.dataset.rm){const s=shop.find(x=>x.id===t.dataset.rm);shop=shop.filter(x=>x!==s);render();toast(s.name+' 삭제됨',()=>{shop.push(s);render();saveShop(s)});await del('shop',s.id)}});
$('#v-shop').addEventListener('change',e=>{const id=e.target.dataset.chk;if(!id)return;const s=shop.find(x=>x.id===id);s.done=e.target.checked;render();saveShop(s)});
$('#toFridge').addEventListener('click',async()=>{leaveDemo();const sp=space(),bought=shop.filter(s=>s.done),add=[];
 for(const s of bought){const prev=items.filter(i=>i.name===s.name).pop(),g=prev?prev.group:guessGroup(s.name),k=prev?prev.kind:guess(s.name);const o={id:uid36(),owner:S.uid,name:s.name,group:g,kind:k,space:sp.id,place:prev&&sp.places.includes(prev.place)?prev.place:sp.places[0],buy:ymd(new Date()),qty:1,price:prev?prev.price:0,code:'',memo:'',state:'in',added:Date.now()};o.exp=addDays(defDays(o));items.push(o);add.push(o)}
 shop=shop.filter(s=>!s.done);location.hash='#home';render();toast(add.length+'개를 집에 넣었어요');for(const o of add)await saveItem(o);for(const s of bought)await del('shop',s.id)});

/* recipes */
$('#rcPick').addEventListener('click',e=>{const n=e.target.dataset.pick;if(!n)return;rcPicked.has(n)?rcPicked.delete(n):rcPicked.add(n);e.target.setAttribute('aria-pressed',rcPicked.has(n))});
$('#rcGo').addEventListener('click',async()=>{const st=$('#rcStatus');
 if(!sample){st.textContent='인터넷에 연결되면 쓸 수 있어요.';return}
 const pick=[...rcPicked];if(!pick.length){st.textContent='쓸 재료를 하나 이상 골라주세요.';return}
 const rest=live().filter(i=>i.group==='식품').map(i=>i.name).filter(n=>!rcPicked.has(n));
 st.className='status';st.textContent='요리를 고르고 있어요…';$('#rcGo').disabled=true;
 try{const r=await sample(`집밥 레시피 3개를 추천하세요. 꼭 쓸 재료(임박): ${pick.join(', ')}. 집에 있는 다른 재료: ${rest.join(', ')||'없음'}. 기본 양념은 있다고 가정. ${$('#rcServ').value}인분, ${$('#rcTime').value}분 이내. JSON 배열만: [{"title":string,"time":number,"uses":[임박 재료 중 쓰는 것],"need":[없어서 사야 할 재료],"steps":[3~6개의 짧은 단계]}]`,{modelTier:'quick'});
  const m=r.text.match(/\[[\s\S]*\]/),list=m?JSON.parse(m[0]):[];
  if(!list.length)throw 0;
  $('#rcOut').innerHTML=list.map((x,k)=>`<div class="card rc"><div class="hd"><h3>${esc(x.title)}</h3><span class="meta">${esc(x.time)}분</span></div><p class="meta" style="margin:4px 0 0">임박 재료 <b>${(x.uses||[]).map(esc).join(', ')||'-'}</b>${(x.need||[]).length?' · 더 필요: '+x.need.map(esc).join(', '):''}</p><ol>${(x.steps||[]).map(s=>`<li>${esc(s)}</li>`).join('')}</ol>${(x.need||[]).length?`<button class="btn" data-need="${k}" style="margin-top:8px">없는 재료 장보기에 넣기</button>`:''}</div>`).join('');
  $('#rcOut').onclick=e=>{const k=e.target.dataset.need;if(k==null)return;const have=list[k].need.filter(n=>findStock(n).length);list[k].need.forEach(n=>addShop(n,true));toast(have.length?'장보기에 추가했어요. 이미 있는 것: '+have.join(', '):'장보기에 추가했어요')};
  st.textContent='';
 }catch(err){st.className='status err';st.textContent=err&&err.code==='rate_limited'?'잠시 후 다시 시도해주세요.':'추천을 받지 못했어요. 다시 눌러주세요.'}
 $('#rcGo').disabled=false});

/* settings */
$('#perSeg').addEventListener('click',e=>{const p=e.target.dataset.p;if(!p)return;per=p;$$('#perSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===p));render()});
const setM=(k,v)=>{meta[k]=v;render();saveMeta()};
$('#sLead').addEventListener('change',e=>setM('lead',+e.target.value));
$('#clrCat').addEventListener('click',()=>{const c=meta.catalog;meta.catalog={};for(const k in c)S.del('code',k);render();toast('저장된 바코드를 지웠어요',()=>{for(const k in c){meta.catalog[k]=c[k];S.put('code',{id:k,...c[k]})}render()})});
$('#copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(JSON.stringify({items,shop,settings:meta},null,1));$('#myStatus').textContent='클립보드에 복사했어요.'}catch(e){$('#myStatus').textContent='복사할 수 없는 화면이에요.'}});
$('#wipe').addEventListener('click',()=>{openSheet(`<h2>기록을 모두 지울까요?</h2><p class="note">모든 장소의 물건, 장보기, 아낀 돈 기록이 사라져요. 가족과 함께 쓰고 있다면 가족 화면에서도 사라져요. 되돌릴 수 없어요.</p><div class="btns" style="margin-top:16px"><button class="btn" data-w="no">취소</button><button class="btn red" data-w="yes">지우기</button></div>`);
 $('#sheet').onclick=async e=>{const w=e.target.dataset.w;if(!w)return;closeSheet();if(w!=='yes')return;const wasDemo=demo,old=items.slice(),os=shop.slice();const sk=meta.skips.slice();items=[];shop=[];meta.skips=[];demo=false;render();toast('모두 지웠어요');if(!wasDemo)for(const i of old)del('',i.id);for(const s of os)del('shop',s.id);for(const x of sk)S.del('skip',x.id)}});

/* home + calendar events */
$('#addBtn').addEventListener('click',()=>openAdd());
$('#searchBtn').addEventListener('click',()=>{const q=$('#q'),on=q.hidden;q.hidden=!on;$('#searchBtn').setAttribute('aria-pressed',on);if(on)q.focus();else{q.value='';render()}});
$('#q').addEventListener('input',render);
$('#sortSeg').addEventListener('click',e=>{const s=e.target.dataset.s;if(s)setM('sort',s)});
$('#grpChips').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='editG'){openGroups();return}grp=b.dataset.g;render()});
$('#groups').addEventListener('click',e=>{const ph=e.target.closest('[data-place]');if(ph){openPlace(space().id,ph.dataset.place);return}const o=e.target.closest('[data-open]');if(!o)return;if(tidy){const id=o.dataset.open;picked.has(id)?picked.delete(id):picked.add(id);render();return}openItem(o.dataset.open)});
$('#calPrev').addEventListener('click',()=>{calM.setMonth(calM.getMonth()-1);render()});
$('#calNext').addEventListener('click',()=>{calM.setMonth(calM.getMonth()+1);render()});
$('#v-calendar').addEventListener('click',e=>{const d=e.target.closest('[data-day]');if(d){calSel=d.dataset.day;render();return}const o=e.target.closest('[data-open]');if(o)openItem(o.dataset.open)});
$('#v-report').addEventListener('click',e=>{const o=e.target.closest('[data-open]');if(o)openItem(o.dataset.open)});

/* live barcode scanner */
let scanStop=null;
async function scanLive(){
 if(!navigator.mediaDevices?.getUserMedia){$('#fBar').click();return}
 const ov=$('#scanner'),v=$('#scanVid');ov.hidden=false;$('#scanMsg').textContent='바코드를 네모 안에 맞춰주세요';
 let stream=null,timer=null,zx=null,done=false;
 const stop=()=>{done=true;clearInterval(timer);try{zx&&zx.reset()}catch(e){}if(stream)stream.getTracks().forEach(t=>t.stop());v.srcObject=null;ov.hidden=true;scanStop=null};
 scanStop=stop;
 const hit=code=>{if(done)return;stop();if(navigator.vibrate)navigator.vibrate(60);gotCode(code)};
 try{
  if('BarcodeDetector' in window){
   const bd=new BarcodeDetector();
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280}},audio:false});
   if(done){stream.getTracks().forEach(t=>t.stop());return}
   v.srcObject=stream;await v.play();
   timer=setInterval(async()=>{if(done||v.readyState<2)return;try{const r=await bd.detect(v);if(r[0])hit(r[0].rawValue)}catch(e){}},250);
  }else if(window.ZXing){
   zx=new ZXing.BrowserMultiFormatReader();
   await zx.decodeFromConstraints({video:{facingMode:'environment'},audio:false},v,(r)=>{if(r)hit(r.getText())});
  }else{stop();$('#fBar').click()}
 }catch(e){stop();fstat('카메라를 열 수 없어요. 사진으로 찍어주세요.','err');$('#fBar').click()}
}
$('#scanClose').addEventListener('click',()=>scanStop&&scanStop());
$('#scanPhoto').addEventListener('click',()=>{scanStop&&scanStop();$('#fBar').click()});
$('#scanType').addEventListener('click',()=>{scanStop&&scanStop();const d=$('#sheet details.more');if(d)d.open=true;$('#aCode')?.focus()});

/* family (함께 쓰기) */
function renderFamily(){
 const f=S.family,box=$('#famBox');
 if(!S.cloud||!f){box.innerHTML=`<div class="card sec"><p class="note" style="margin:0">${!S.configured?'아직 서버가 연결되지 않은 시험판이에요. 지금은 이 휴대폰에만 저장돼요.':navigator.onLine?'서버에 연결하는 중이에요. 잠시 후 다시 열어주세요.':'인터넷에 연결되면 가족과 함께 쓸 수 있어요.'}</p></div>`;return}
 const me=f.members.find(m=>m.me)||{name:''},many=f.members.length>1;
 box.innerHTML=`<div class="card sec"><h3>${esc(f.name)}</h3><p class="note">이 코드로 들어온 사람은 물건, 장보기, 아낀 돈을 함께 봐요.</p>
  <p class="code" id="famCode">${esc(f.code.slice(0,4))} ${esc(f.code.slice(4))}</p>
  <div class="btns"><button class="btn pri" id="famShare">초대 링크 보내기</button><button class="btn" id="famCopy">코드 복사</button></div>
  <p class="note">새 휴대폰으로 바꿀 때도 이 코드를 넣으면 기록을 그대로 볼 수 있어요. 코드를 꼭 적어두세요.</p></div>
 <div class="card sec"><div class="hd"><h3>함께 쓰는 사람</h3><span class="meta">${f.members.length}명</span></div>
  <ul class="list">${f.members.map(m=>`<li class="opt" style="cursor:default"><span class="grow">${esc(m.name||'이름 없음')}</span>${m.me?'<span class="meta">나</span>':''}</li>`).join('')}</ul>
  <label for="famMe" style="display:block;font-size:14px;font-weight:600;margin:14px 0 4px">내 이름</label><div class="bar1"><input id="famMe" value="${esc(me.name)}" placeholder="예: 엄마, 민수" maxlength="20"><button class="btn" id="famMeSave" style="flex:none">저장</button></div>
  <label for="famName" style="display:block;font-size:14px;font-weight:600;margin:14px 0 4px">가족 이름</label><div class="bar1"><input id="famName" value="${esc(f.name)}" maxlength="20"><button class="btn" id="famNameSave" style="flex:none">저장</button></div></div>
 <div class="card sec"><h3>받은 코드로 들어가기</h3><p class="note">${many?'지금 가족에서 나와 다른 가족으로 옮겨가요.':'지금까지 적은 물건은 새 가족에 함께 옮겨져요.'}</p>
  <form class="bar1" id="famJoin" style="margin-top:10px"><input id="famIn" placeholder="코드 8자리" autocapitalize="characters" autocomplete="off" aria-label="받은 코드"><button class="btn pri" style="flex:none">들어가기</button></form></div>
 <div class="card sec"><div class="btns">${many?'<button class="btn" id="famLeave">가족에서 나가기</button>':''}<button class="btn" id="famNew">코드 바꾸기</button></div>
  <p class="note">코드를 바꾸면 예전 코드로는 새로 들어올 수 없어요. 이미 함께 쓰는 사람은 그대로예요.</p></div>
 <div class="status" id="famStatus" role="status"></div>`;
}
const famMsg=(t,k)=>{const e=$('#famStatus');if(e){e.textContent=t;e.className='status '+(k||'')}};
const joinErr=e=>/bad_code/.test(e&&e.message||'')?'코드가 맞지 않아요. 다시 확인해주세요.':/too_many/.test(e&&e.message||'')?'오늘은 더 시도할 수 없어요. 내일 다시 해주세요.':'들어가지 못했어요. 인터넷 연결을 확인해주세요.';
async function joinCode(code){code=String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(code.length!==8){famMsg('코드 8자리를 넣어주세요.','err');return}
 try{const f=await S.join(code);demo=false;fromStore();location.hash='#home';render();toast(f.name+'에 들어왔어요. 이제 함께 봐요')}catch(e){famMsg(joinErr(e),'err');toast(joinErr(e))}}
function checkJoin(){const q=new URLSearchParams(location.search),c=q.get('join');if(!c)return;history.replaceState(null,'',location.pathname+location.hash);
 if(S.family&&S.family.code===c.toUpperCase())return;
 openSheet(`<h2>초대받은 가족에 들어갈까요?</h2><p class="note">들어가면 물건, 장보기, 아낀 돈을 서로 함께 봐요. 지금까지 적은 물건도 함께 옮겨져요.</p><div class="btns" style="margin-top:16px"><button class="btn" data-j="no">나중에</button><button class="btn pri" data-j="yes">들어가기</button></div>`);
 $('#sheet').onclick=e=>{const j=e.target.dataset.j;if(!j)return;closeSheet();if(j==='yes')joinCode(c)}}
$('#famBox').addEventListener('click',async e=>{const id=e.target.id,f=S.family;if(!f)return;
 const link=location.origin+location.pathname+'?join='+f.code;
 if(id==='famShare'){const text=`해브잇에서 우리 집 물건을 같이 봐요. 링크를 누르거나 코드 ${f.code}를 넣어주세요.`;
  if(navigator.share){try{await navigator.share({title:'해브잇 초대',text,url:link})}catch(err){}}else{try{await navigator.clipboard.writeText(text+'\n'+link);famMsg('초대 링크를 복사했어요. 카톡이나 문자에 붙여넣어 보내주세요.','ok')}catch(err){famMsg('코드: '+f.code)}}}
 if(id==='famCopy'){try{await navigator.clipboard.writeText(f.code);famMsg('코드를 복사했어요.','ok')}catch(err){famMsg('코드: '+f.code)}}
 if(id==='famMeSave'){try{await S.rename($('#famMe').value.trim());toast('이름을 저장했어요')}catch(err){famMsg('저장하지 못했어요.','err')}}
 if(id==='famNameSave'){const n=$('#famName').value.trim();if(!n)return;try{await S.renameFamily(n);toast('가족 이름을 저장했어요')}catch(err){famMsg('저장하지 못했어요.','err')}}
 if(id==='famNew'){try{await S.newCode();toast('새 코드를 만들었어요')}catch(err){famMsg('바꾸지 못했어요.','err')}}
 if(id==='famLeave'){openSheet(`<h2>가족에서 나갈까요?</h2><p class="note">나가면 가족 물건 목록이 이 휴대폰에서 사라지고, 빈 목록으로 새로 시작해요. 가족의 기록은 그대로 남아요.</p><div class="btns" style="margin-top:16px"><button class="btn" data-l="no">취소</button><button class="btn red" data-l="yes">나가기</button></div>`);
  $('#sheet').onclick=async ev=>{const l=ev.target.dataset.l;if(!l)return;closeSheet();if(l!=='yes')return;try{await S.leave();fromStore();render();toast('가족에서 나왔어요')}catch(err){toast('나가지 못했어요. 인터넷 연결을 확인해주세요.')}}}});
$('#famBox').addEventListener('submit',e=>{if(e.target.id!=='famJoin')return;e.preventDefault();joinCode($('#famIn').value)});

/* install */
let installEv=null;
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEv=e;render()});
$('#installBtn').addEventListener('click',async()=>{
 if(installEv){installEv.prompt();await installEv.userChoice.catch(()=>{});installEv=null;render();return}
 const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
 openSheet(`<h2>홈 화면에 앱 추가하기</h2>${ios?`<ol class="steps"><li>Safari로 이 페이지를 열어주세요.</li><li>아래쪽 <b>공유 버튼</b>(네모에 위 화살표)을 눌러주세요.</li><li><b>홈 화면에 추가</b>를 눌러주세요.</li></ol>`:`<ol class="steps"><li>Chrome 오른쪽 위 <b>⋮</b> 버튼을 눌러주세요.</li><li><b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 눌러주세요.</li></ol>`}<p class="note">추가하면 앱처럼 바로 열 수 있어요.</p><button class="btn pri wide" style="margin-top:16px" data-x="1">알겠어요</button>`);
 $('#sheet').onclick=e=>{if(e.target.dataset.x)closeSheet()}});
if('serviceWorker' in navigator&&location.protocol!=='file:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));

/* places across spaces + place photos */
const splitPl=v=>{const k=String(v).indexOf('|');return [v.slice(0,k),v.slice(k+1)]};
function placeSel(id,sid,place){return `<select id="${id}">${meta.spaces.map(s=>{const ps=[...new Set([...s.places,...(s.id===sid&&place?[place]:[])])];const o=ps.map(p=>`<option value="${esc(s.id+'|'+p)}" ${s.id===sid&&p===place?'selected':''}>${esc(p)}</option>`).join('');return meta.spaces.length>1?`<optgroup label="${esc(s.name)}">${o}</optgroup>`:o}).join('')}</select>`}
function setPl(sid,p){const sel=$('#aPlace'),v=sid+'|'+p;if(sel&&[...sel.options].some(o=>o.value===v))sel.value=v}
const phKey=(sid,p)=>sid+':'+p;
const photoOf=(sid,p)=>{const d=S.docs.photo[phKey(sid,p)];return d&&d.img};
function shownItems(){const q=$('#q').value.trim();return live().filter(i=>(grp==='전체'||i.group===grp)&&(!q||i.name.includes(q)||i.kind.includes(q)||i.place.includes(q)))}
function placeCard(p,list,showEmpty){if(!list.length&&!showEmpty)return '';const im=photoOf(space().id,p);
 return `<div class="grp"><h3><i style="background:var(--ink)"></i>${esc(p)} <span>${list.length}개</span><button class="phbtn" data-place="${esc(p)}" aria-label="${esc(p)} 사진">${im?`<img src="${im}" alt="">`:'사진 찍기'}</button></h3>${list.length?`<ul class="list">${list.map(row).join('')}</ul>`:'<p class="empty" style="padding:12px">비어 있어요</p>'}</div>`}
async function shrinkPhoto(f){const bmp=await createImageBitmap(f);const k=Math.min(1,900/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);return c.toDataURL('image/jpeg',0.7)}
function openPlace(sid,p){const sp=meta.spaces.find(s=>s.id===sid);if(!sp)return;const im=photoOf(sid,p);
 const L=items.filter(i=>i.space===sid&&i.place===p&&i.state==='in').sort((a,b)=>a.exp.localeCompare(b.exp));
 openSheet(`<h2>${meta.spaces.length>1?esc(sp.name)+' · ':''}${esc(p)}</h2>${im?`<img class="phbig" src="${im}" alt="${esc(p)} 사진">`:'<p class="note">아직 사진이 없어요. 찍어 두면 문을 열지 않아도 안에 뭐가 있는지 볼 수 있어요.</p>'}
 <div class="btns" style="margin-top:10px"><label class="btn pri">${im?'사진 다시 찍기':'사진 찍기'}<input type="file" id="phIn" accept="image/*" hidden></label>${im?'<button class="btn red" id="phDel">사진 지우기</button>':''}</div>
 <h3 style="margin-top:18px">여기 있는 물건 ${L.length}개</h3><ul class="list">${L.map(row).join('')||'<li class="empty">없어요</li>'}</ul>`);
 $('#phIn').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{const img=await shrinkPhoto(f);S.put('photo',{id:phKey(sid,p),img,at:Date.now()});openPlace(sid,p);render();toast(p+' 사진을 저장했어요')}catch(err){toast('사진을 저장하지 못했어요')}});
 $('#phDel')?.addEventListener('click',()=>{S.del('photo',phKey(sid,p));openPlace(sid,p);render();toast(p+' 사진을 지웠어요')});
 $('#sheet').onclick=e=>{const o=e.target.closest('[data-open]');if(o)openItem(o.dataset.open)}}

/* history (기록) */
let hTab='expired';
const md=t=>{const d=new Date(t);return (d.getMonth()+1)+'.'+d.getDate()};
function histRow(i){const n=left(i.exp),done=i.state!=='in';
 const late=done&&i.doneAt&&ymd(new Date(i.doneAt))>i.exp;
 const tag=!done?`<span class="rem x"><b>${-n}</b><small>일 지남</small></span>`:i.state==='ate'?`<span class="rem ${late?'y':''}" style="font-size:13px;font-weight:700">${late?'기한 지나서 씀':'기한 안에 씀'}</span>`:`<span class="rem x" style="font-size:13px;font-weight:700">버림</span>`;
 return `<li><button class="it" data-open="${esc(i.id)}">${badge(i)}<span><span class="nm">${esc(i.name)}${i.qty>1?' <span class="meta">×'+esc(i.qty)+'</span>':''}</span><span class="meta">${esc(i.place)} · 기한 ${esc(i.exp.replace(/-/g,'.'))}${done&&i.doneAt?` · ${i.state==='ate'?'다 쓴 날':'버린 날'} ${md(i.doneAt)}`:''}</span></span>${tag}</button></li>`}
function renderHistory(){
 $$('#hSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.h===hTab));
 let L,note;
 if(hTab==='expired'){L=live().filter(i=>left(i.exp)<0).sort((a,b)=>a.exp.localeCompare(b.exp));note='아직 집에 있는데 날짜가 지난 물건이에요. 눌러서 다 썼어요나 버렸어요로 정리하세요.'}
 else{L=inSpace().filter(i=>i.state===hTab).sort((a,b)=>(b.doneAt||0)-(a.doneAt||0));note=hTab==='ate'?'다 쓰거나 다 먹은 물건이에요. 누르면 되돌리거나 장보기에 넣을 수 있어요.':'버린 물건이에요. 어떤 걸 자주 버리는지 보고 다음엔 조금만 사요.'}
 $('#hNote').textContent=note;
 if(!L.length){$('#hList').innerHTML=`<div class="empty">${hTab==='expired'?'날짜 지난 물건이 없어요.':hTab==='ate'?'아직 다 쓴 물건이 없어요.':'버린 물건이 없어요.'}</div>`;return}
 if(hTab==='expired'){$('#hList').innerHTML=`<div class="grp"><ul class="list">${L.map(histRow).join('')}</ul></div>`;return}
 const by=new Map();L.forEach(i=>{const d=new Date(i.doneAt||i.added||Date.now()),k=d.getFullYear()+'년 '+(d.getMonth()+1)+'월';by.set(k,[...(by.get(k)||[]),i])});
 $('#hList').innerHTML=[...by].map(([k,l])=>`<p class="hmon">${k} · ${l.length}개</p><div class="grp" style="margin-top:6px"><ul class="list">${l.map(histRow).join('')}</ul></div>`).join('');
}
$('#hSeg').addEventListener('click',e=>{const h=e.target.dataset.h;if(!h)return;hTab=h;render()});
$('#hList').addEventListener('click',e=>{const o=e.target.closest('[data-open]');if(o)openItem(o.dataset.open)});
$('#hBack').addEventListener('click',e=>{if(history.length>1){e.preventDefault();history.back()}});

/* notify target (누구에게 알릴까요) */
const spNotify=sp=>(sp&&sp.notify)||'family';
const itemNotify=i=>i.notify||spNotify(meta.spaces.find(x=>x.id===i.space));
const notifySel=(id,v)=>`<select id="${id}"><option value="family" ${v!=='me'?'selected':''}>함께 쓰는 사람 모두</option><option value="me" ${v==='me'?'selected':''}>넣은 사람만</option></select>`;

/* phone push (휴대폰 알림) */
const PUSHP='haveit-push',LEADS=[[7,'1주일 전'],[3,'3일 전'],[1,'하루 전'],[0,'당일'],[-1,'지난 다음 날']];
let pushP={time:'09:00',leads:[7,3,1]};try{pushP={...pushP,...JSON.parse(localStorage.getItem(PUSHP)||'{}')}}catch(e){}
let pushSub=null,pushBusy=false;
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
const pushOK=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const pmsg=(t,k)=>{const e=$('#pushMsg');if(e){e.textContent=t;e.className='status '+(k||'')}};
const b64u=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');s+='='.repeat((4-s.length%4)%4);return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
async function refreshSub(){try{if(pushOK()){const r=await navigator.serviceWorker.getRegistration();pushSub=r?await r.pushManager.getSubscription():null}}catch(e){pushSub=null}}
function renderPush(){
 $('#pTime').value=pushP.time;
 $('#pLeads').innerHTML=LEADS.map(([d,t])=>`<button type="button" data-ld="${d}" aria-pressed="${pushP.leads.includes(d)}">${t}</button>`).join('')+'<button type="button" data-ld="all" style="border-style:dashed">전체 선택</button><button type="button" data-ld="none" style="border-style:dashed">전체 해제</button>';
 const st=$('#pushState'),b=$('#pushBtn');b.hidden=false;
 if(!pushOK()){if(isIOS&&!standalone()){st.textContent='홈 화면에 추가한 해브잇 아이콘으로 열면 켤 수 있어요';b.textContent='추가하는 방법';b.dataset.do='install'}else{st.textContent='이 브라우저에서는 알림을 받을 수 없어요';b.hidden=true}return}
 if(!S.cloud){st.textContent='인터넷에 연결되면 켤 수 있어요';b.hidden=true;return}
 if(Notification.permission==='denied'){st.textContent='알림이 막혀 있어요. 휴대폰 설정 → 알림 → 해브잇에서 허용해 주세요';b.hidden=true;return}
 if(pushSub){st.innerHTML=`<b style="color:var(--grn)">켜져 있어요</b> · 매일 ${esc(pushP.time)}`;b.textContent='알림 끄기';b.className='btn';b.dataset.do='off'}
 else{st.textContent='꺼져 있어요';b.textContent='알림 켜기';b.className='btn pri';b.dataset.do='on'}
}
async function savePushPrefs(){try{localStorage.setItem(PUSHP,JSON.stringify(pushP))}catch(e){}
 if(!pushSub)return;const j=pushSub.toJSON();
 try{await S.savePush({p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth,p_tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Seoul',p_time:pushP.time,p_leads:pushP.leads});pmsg('저장했어요.','ok')}catch(e){pmsg('저장하지 못했어요. 인터넷 연결을 확인해주세요.','err')}}
async function pushOn(){
 const perm=await Notification.requestPermission();
 if(perm!=='granted'){pmsg('알림을 허용해야 받을 수 있어요.','err');renderPush();return}
 const pub=await S.vapid().catch(()=>null);
 if(!pub){pmsg('알림 준비 중이에요. 15분쯤 뒤에 다시 눌러주세요.','err');return}
 const reg=await navigator.serviceWorker.ready;
 pushSub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(pub)});
 await savePushPrefs();pmsg(`알림을 켰어요. 매일 ${pushP.time}에 확인해서 알려드릴게요.`,'ok');
}
async function pushOff(){const s=pushSub;pushSub=null;if(s){await S.removePush(s.endpoint).catch(()=>{});await s.unsubscribe().catch(()=>{})}pmsg('알림을 껐어요.','ok')}
$('#pushBtn').addEventListener('click',async()=>{const d=$('#pushBtn').dataset.do;if(d==='install'){$('#installBtn').click();return}
 if(pushBusy)return;pushBusy=true;pmsg(d==='on'?'켜는 중이에요…':'끄는 중이에요…');
 try{if(d==='on')await pushOn();else await pushOff()}catch(e){console.warn(e);pmsg('잘 되지 않았어요. 잠시 후 다시 눌러주세요.','err')}
 pushBusy=false;renderPush()});
$('#pTime').addEventListener('change',e=>{if(!e.target.value)return;pushP.time=e.target.value;renderPush();savePushPrefs()});
$('#pLeads').addEventListener('click',e=>{const d=e.target.dataset.ld;if(d==null)return;let L;if(d==='all')L=LEADS.map(x=>x[0]);else if(d==='none')L=[];else{const n=+d;L=pushP.leads.includes(n)?pushP.leads.filter(x=>x!==n):[...pushP.leads,n]}pushP.leads=L.sort((a,b)=>b-a);renderPush();savePushPrefs();if(!L.length)pmsg('아무 때도 알리지 않아요. 받고 싶은 때를 골라주세요.')});

/* boot */
S.load();fromStore();if(!items.length){items=demoItems();demo=true}
route();
S.onChange=()=>{fromStore();render()};
S.onFamily=()=>{if(view==='family'||view==='more')render()};
(async()=>{
 const ok=await S.init();
 if(ok){refreshSub().then(()=>{if(view==='more')render()});sample=(p,o={})=>S.ai(p,{images:o.images||[],tier:o.modelTier==='quick'?'quick':'default'});fromStore();render();checkJoin()}
})();
