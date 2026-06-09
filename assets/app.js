// 지도찾기 — 중심지역에서 차로 N분 이내 권역을 시·도/시군구/읍면동 단위로 색칠 + 포함지역 목록.
// 데이터: sgg_matrix.json + sgg.geojson (기본) / dong_matrix.json + dong.geojson (동, 지연 로드)
// 출발시간은 free-flow 행렬에 보정계수를 곱해 근사. 규제지역(2026)은 기본 제외.

const SCN = {
  wd6:  { label:'평일 새벽6시', mult:1.00 },
  we6:  { label:'주말 새벽6시', mult:1.00 },
  we14: { label:'주말 오후2시', mult:1.20 },
  wd14: { label:'평일 오후2시', mult:1.45 },
};

let map=null, sggLayer=null, dongLayer=null, centerMarker=null;
let SGG=null, DONG=null;
const state = { center:0, minutes:40, scenario:'we6', unit:'sgg', excludeReg:true, q:'' };
const $ = s => document.querySelector(s);
const mult = () => SCN[state.scenario].mult;

async function boot(){
  const [mat, geo] = await Promise.all([
    fetch('data/sgg_matrix.json?v=3').then(r=>r.json()),
    fetch('data/sgg.geojson?v=3').then(r=>r.json()),
  ]);
  SGG = { centers:mat.centers, matrix:mat.matrix, geo, idx:{}, regByCode:{} };
  mat.centers.forEach((c,i)=>{ SGG.idx[c.code]=i; SGG.regByCode[c.code]=c.reg; });
  const mapo = SGG.centers.findIndex(c=>c.name==='마포구');
  state.center = mapo>=0 ? mapo : 0;
  buildCenterSelect();
  initMap();
  bindControls();
  sggLayer = L.geoJSON(SGG.geo, { style:styleFor(false), onEachFeature:onEachSgg }).addTo(map);
  updateCenterMarker();
  render();
  fitReachable();
}

function buildCenterSelect(){
  const sel = $('#centerSel');
  const groups = {서울:[],인천:[],경기:[]};
  SGG.centers.forEach((c,i)=> groups[c.sido].push({i,c}));
  sel.innerHTML = Object.entries(groups).map(([sido,arr])=>{
    const opts = arr.sort((a,b)=>a.c.disp.localeCompare(b.c.disp,'ko'))
      .map(({i,c})=>`<option value="${i}"${i===state.center?' selected':''}>${c.disp}${c.reg?' (규제)':''}</option>`).join('');
    return `<optgroup label="${sido}">${opts}</optgroup>`;
  }).join('');
}

function initMap(){
  map = L.map('map',{ zoomControl:true, preferCanvas:true, minZoom:8, maxZoom:14 }).setView([37.55,127.0], 10);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',{
    attribution:'&copy; OpenStreetMap, &copy; CARTO', maxZoom:18, subdomains:'abcd'
  }).addTo(map);
}

// ── 판정 헬퍼 ───────────────────────────────────────────
function timeTo(destCode, isDong){
  const set = isDong ? DONG : SGG;
  const j = set.idx[destCode];
  if(j==null) return null;
  const b = set.matrix[state.center][j];
  return b==null ? null : Math.round(b*mult());
}
function regOf(p, isDong){ return isDong ? !!SGG.regByCode[p.sgg] : !!p.reg; }
// 포함 = 시간 이내 + (규제 제외 옵션 시 규제 아님)
function isIncluded(p, isDong){
  if(state.excludeReg && regOf(p,isDong)) return false;
  const e = timeTo(p.code, isDong);
  return e!=null && e<=state.minutes;
}
function sidoMins(){
  const m={};
  SGG.centers.forEach((c,i)=>{
    if(state.excludeReg && c.reg) return;
    const b=SGG.matrix[state.center][i]; if(b==null) return;
    const t=Math.round(b*mult()); if(m[c.sido]==null||t<m[c.sido]) m[c.sido]=t;
  });
  return m;
}

function colorByTime(e,T){
  if(e==null) return { fillColor:'#cfd8dc', fillOpacity:0.16 };
  if(e>T)     return { fillColor:'#e8eaed', fillOpacity:0.10 };
  const f=Math.max(0,Math.min(1,e/T));
  return { fillColor:`hsl(${120-70*f},65%,50%)`, fillOpacity:0.74 };
}

function styleFor(isDong){
  return function(feature){
    const p=feature.properties;
    const reg=regOf(p,isDong);
    // 중심 시군구 강조
    if(!isDong && SGG.idx[p.code]===state.center)
      return { fillColor:'#1565c0', fillOpacity:0.9, color:'#0d47a1', weight:2.2 };
    // 규제 제외 모드: 규제지역은 색칠 안 함(빗금 느낌의 회색 + 빨간 점선)
    if(state.excludeReg && reg)
      return { fillColor:'#cfcfcf', fillOpacity:0.35, color:'#d62728', weight:1.2, dashArray:'2,3' };
    const border = reg ? { color:'#d62728', weight:1.3, dashArray:'3,3' } : { color:'#fff', weight:0.6 };
    let e = (!isDong && state.unit==='sido') ? sidoMins()[p.sido] : timeTo(p.code,isDong);
    return { ...colorByTime(e,state.minutes), ...border };
  };
}

function onEachSgg(feature,lyr){
  const p=feature.properties;
  lyr.bindTooltip(p.disp,{sticky:true});
  lyr.on('click',()=>popupFor(lyr,p,false));
}
function onEachDong(feature,lyr){
  const p=feature.properties;
  lyr.bindTooltip(`${p.name} <span style="color:#888">${p.sgg_disp}</span>`,{sticky:true});
  lyr.on('click',()=>popupFor(lyr,p,true));
}
function popupFor(lyr,p,isDong){
  const e=timeTo(p.code,isDong), reg=regOf(p,isDong);
  const ci=isDong?SGG.idx[p.sgg]:SGG.idx[p.code];
  const title=isDong?`${p.name} · ${p.sgg_disp}`:p.disp;
  const inc = isIncluded(p,isDong);
  const status = (!isDong&&ci===state.center)?'<b>중심지역</b>'
    : reg&&state.excludeReg ? '<span style="color:#d62728">규제지역 · 제외</span>'
    : e==null?'경로 없음'
    : `출발지 <b>약 ${e}분</b> · ${inc?'<span style="color:#1a7a3a">포함</span>':'<span style="color:#999">시간초과</span>'}`;
  lyr.bindPopup(`<div class="rinfo"><b>${title}</b>${reg?' 🚫':''}<br>${status}`+
    (ci!=null&&ci!==state.center?`<br><button class="rbtn" onclick="setCenter(${ci})">${isDong?p.sgg_disp+' ':''}중심으로</button>`:'')+`</div>`).openPopup();
}

window.setCenter=function(ci){ state.center=ci; $('#centerSel').value=ci; map.closePopup(); updateCenterMarker(); render(); fitReachable(); };

function updateCenterMarker(){
  const c=SGG.centers[state.center];
  if(centerMarker) map.removeLayer(centerMarker);
  centerMarker=L.circleMarker([c.lat,c.lng],{radius:7,color:'#fff',weight:2,fillColor:'#1565c0',fillOpacity:1})
    .bindTooltip(`중심: ${c.disp}`,{direction:'top'}).addTo(map);
}

async function ensureDong(){
  if(DONG) return;
  $('#regionList').innerHTML='<div class="rl-empty">동 데이터 불러오는 중…</div>';
  const [mat,geo]=await Promise.all([
    fetch('data/dong_matrix.json?v=3').then(r=>r.json()),
    fetch('data/dong.geojson?v=3').then(r=>r.json()),
  ]);
  DONG={ matrix:mat.matrix, geo, idx:{} };
  mat.dongs.forEach((d,i)=>DONG.idx[d.code]=i);
  dongLayer=L.geoJSON(geo,{ style:styleFor(true), onEachFeature:onEachDong });
}
async function applyUnit(){
  if(state.unit==='dong'){
    await ensureDong();
    if(map.hasLayer(sggLayer)) map.removeLayer(sggLayer);
    if(!map.hasLayer(dongLayer)) dongLayer.addTo(map);
  } else {
    if(dongLayer&&map.hasLayer(dongLayer)) map.removeLayer(dongLayer);
    if(!map.hasLayer(sggLayer)) sggLayer.addTo(map);
  }
  if(centerMarker) centerMarker.bringToFront();
}
function activeLayer(){ return state.unit==='dong'?dongLayer:sggLayer; }

function fitReachable(){
  const lyr=activeLayer(); if(!lyr) return;
  let b=null;
  lyr.eachLayer(l=>{
    const p=l.feature.properties;
    const isCenter=(state.unit!=='dong'&&SGG.idx[p.code]===state.center);
    if(isCenter||isIncluded(p,state.unit==='dong')){
      try{ const lb=l.getBounds(); b=b?b.extend(lb):L.latLngBounds(lb.getSouthWest(),lb.getNorthEast()); }catch(_){}
    }
  });
  if(b&&b.isValid()) map.fitBounds(b,{padding:[24,24],maxZoom:13});
}

// ── 포함지역 목록 / 검색 ─────────────────────────────────
function highlightRegion(code){
  const lyr=activeLayer(); if(!lyr) return;
  lyr.eachLayer(l=>{ if(l.feature.properties.code===code){
    try{ map.fitBounds(l.getBounds(),{maxZoom:13,padding:[50,50]}); }catch(_){}
    l.fire('click');
  }});
}
window.hl = highlightRegion;

function renderList(){
  const box=$('#regionList'); if(!box) return;
  const isDong = state.unit==='dong';
  if(isDong && !DONG){ box.innerHTML='<div class="rl-empty">동 데이터 준비 중…</div>'; return; }
  const feats = (isDong?DONG.geo:SGG.geo).features;
  const q = state.q.trim();

  if(q){ // 검색 — 모든 지역 중 일치 항목의 포함여부 표시
    const ql=q.toLowerCase();
    const hit=feats.filter(f=>{const p=f.properties; const n=(isDong?`${p.name} ${p.sgg_disp}`:p.disp); return n.toLowerCase().includes(ql);})
      .map(f=>f.properties);
    hit.sort((a,b)=>{const ea=timeTo(a.code,isDong)??9999, eb=timeTo(b.code,isDong)??9999; return ea-eb;});
    box.innerHTML = `<div class="rl-head">검색 결과 ${hit.length}건</div>` + (hit.length?hit.slice(0,80).map(p=>{
      const e=timeTo(p.code,isDong), reg=regOf(p,isDong), inc=isIncluded(p,isDong);
      const name=isDong?`${p.name} <span class="rl-sub">${p.sgg_disp}</span>`:p.disp;
      let badge = reg&&state.excludeReg?'<span class="bd reg">규제·제외</span>'
        : inc?`<span class="bd ok">${e}분·포함</span>`
        : e==null?'<span class="bd no">경로없음</span>':`<span class="bd no">${e}분·초과</span>`;
      return `<button class="ritem" onclick="hl('${p.code}')">${name} ${badge}</button>`;
    }).join(''):'<div class="rl-empty">일치 지역 없음</div>');
    return;
  }

  // 기본 — 포함 지역만 트리(시군구→동) / 시군구·시도 그룹
  if(isDong){
    const grp={};
    feats.forEach(f=>{const p=f.properties; if(!isIncluded(p,true))return;
      const e=timeTo(p.code,true); (grp[p.sgg_disp]=grp[p.sgg_disp]||{min:9999,items:[]});
      grp[p.sgg_disp].items.push({name:p.name,code:p.code,e}); if(e<grp[p.sgg_disp].min)grp[p.sgg_disp].min=e;});
    const keys=Object.keys(grp).sort((a,b)=>grp[a].min-grp[b].min);
    const total=keys.reduce((s,k)=>s+grp[k].items.length,0);
    box.innerHTML = `<div class="rl-head">포함 동 ${total}곳 · ${keys.length}개 시군구</div>` + keys.map(k=>{
      const g=grp[k]; g.items.sort((a,b)=>a.e-b.e);
      return `<details class="rl-grp"><summary>${k} <span class="rl-cnt">${g.items.length} · 최단 ${g.min}분</span></summary>`+
        g.items.map(it=>`<button class="ritem sub" onclick="hl('${it.code}')">${it.name} <span class="bd ok">${it.e}분</span></button>`).join('')+`</details>`;
    }).join('') || '<div class="rl-empty">포함 지역 없음</div>';
  } else {
    const bySido={서울:[],인천:[],경기:[]};
    feats.forEach(f=>{const p=f.properties; if(SGG.idx[p.code]===state.center)return;
      if(!isIncluded(p,false))return; bySido[p.sido].push({disp:p.disp,code:p.code,e:timeTo(p.code,false)});});
    const total=Object.values(bySido).reduce((s,a)=>s+a.length,0);
    box.innerHTML = `<div class="rl-head">포함 시군구 ${total}곳</div>` + Object.entries(bySido).filter(([,a])=>a.length).map(([sido,a])=>{
      a.sort((x,y)=>x.e-y.e);
      return `<details class="rl-grp" open><summary>${sido} <span class="rl-cnt">${a.length}곳</span></summary>`+
        a.map(it=>`<button class="ritem sub" onclick="hl('${it.code}')">${it.disp} <span class="bd ok">${it.e}분</span></button>`).join('')+`</details>`;
    }).join('') || '<div class="rl-empty">포함 지역 없음</div>';
  }
}

function bindControls(){
  $('#centerSel').onchange=e=>{ state.center=+e.target.value; updateCenterMarker(); render(); fitReachable(); };
  $('#minRange').oninput=e=>{ state.minutes=+e.target.value; $('#minVal').textContent=state.minutes; render(); };
  $('#minRange').onchange=()=>fitReachable();
  $('#scnSeg').querySelectorAll('button').forEach(b=>{ b.onclick=()=>{ state.scenario=b.dataset.scn;
    $('#scnSeg').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b)); render(); }; });
  $('#unitSel').onchange=async e=>{ state.unit=e.target.value; await applyUnit(); render(); fitReachable(); };
  $('#regChk').onchange=e=>{ state.excludeReg=e.target.checked; render(); fitReachable(); };
  $('#regionSearch').oninput=e=>{ state.q=e.target.value; renderList(); };
}

function render(){
  const lyr=activeLayer();
  if(lyr) lyr.setStyle(styleFor(state.unit==='dong'));
  if(centerMarker) centerMarker.bringToFront();
  const c=SGG.centers[state.center];
  let within=0;
  const isDong=state.unit==='dong';
  const feats=(isDong?(DONG&&DONG.geo):SGG.geo);
  if(feats) feats.features.forEach(f=>{ const p=f.properties;
    if(!isDong&&SGG.idx[p.code]===state.center)return; if(isIncluded(p,isDong)) within++; });
  $('#readout').innerHTML=`중심 <b>${c.disp}</b> · ${SCN[state.scenario].label}<br>`+
    `차로 <b>${state.minutes}분</b> 이내 ${isDong?'동':'시군구'} <b>${within}곳</b>`+
    (state.excludeReg?' <span class="muted">(규제 제외)</span>':'');
  renderList();
}

document.addEventListener('DOMContentLoaded', boot);
