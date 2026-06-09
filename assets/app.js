// 지도찾기 — 중심지역에서 차로 N분 이내 권역을 시·도/시군구/읍면동 단위로 색칠.
// 데이터: sgg_matrix.json + sgg.geojson (기본) / dong_matrix.json + dong.geojson (동 단위, 지연 로드)
// 출발시간은 free-flow 행렬에 보정계수를 곱해 근사.

const SCN = {
  wd6:  { label:'평일 새벽6시', mult:1.00 },
  we6:  { label:'주말 새벽6시', mult:1.00 },
  we14: { label:'주말 오후2시', mult:1.20 },
  wd14: { label:'평일 오후2시', mult:1.45 },
};

let map=null, sggLayer=null, dongLayer=null, centerMarker=null;
let SGG=null, DONG=null;
const state = { center:0, minutes:40, scenario:'we6', unit:'sgg', showReg:true };
const $ = s => document.querySelector(s);
const mult = () => SCN[state.scenario].mult;

async function boot(){
  const [mat, geo] = await Promise.all([
    fetch('data/sgg_matrix.json?v=2').then(r=>r.json()),
    fetch('data/sgg.geojson?v=2').then(r=>r.json()),
  ]);
  SGG = { centers:mat.centers, matrix:mat.matrix, geo, idx:{} };
  mat.centers.forEach((c,i)=> SGG.idx[c.code]=i);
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

// 중심에서 destCode 까지 보정 주행시간(분)
function timeTo(destCode, isDong){
  const set = isDong ? DONG : SGG;
  const j = set.idx[destCode];
  if(j==null) return null;
  const b = set.matrix[state.center][j];
  return b==null ? null : Math.round(b*mult());
}

// 시·도 단위: 같은 시도 내 최소 시간
function sidoMins(){
  const m = {};
  SGG.centers.forEach((c,i)=>{
    const b = SGG.matrix[state.center][i];
    if(b==null) return;
    const t = Math.round(b*mult());
    if(m[c.sido]==null || t<m[c.sido]) m[c.sido]=t;
  });
  return m;
}

function colorByTime(e, T){
  if(e==null) return { fillColor:'#cfd8dc', fillOpacity:0.18 };
  if(e>T)     return { fillColor:'#e8eaed', fillOpacity:0.10 };
  const f = Math.max(0,Math.min(1, e/T));
  return { fillColor:`hsl(${120-70*f},65%,50%)`, fillOpacity:0.74 };
}

function styleFor(isDong){
  return function(feature){
    const p = feature.properties;
    const border = (state.showReg && p.reg)
      ? { color:'#d62728', weight:1.5, dashArray:'3,3' }
      : { color:'#ffffff', weight:0.6, dashArray:null };
    // 중심 시군구 강조 (시군구/시도 레이어에서만)
    if(!isDong && SGG.idx[p.code]===state.center)
      return { fillColor:'#1565c0', fillOpacity:0.9, color:'#0d47a1', weight:2.2, dashArray:null };
    let e;
    if(!isDong && state.unit==='sido') e = sidoMins()[p.sido];
    else e = timeTo(p.code, isDong);
    return { ...colorByTime(e, state.minutes), ...border };
  };
}

function onEachSgg(feature, lyr){
  const p=feature.properties;
  lyr.bindTooltip(p.disp,{sticky:true});
  lyr.on('click', ()=>{
    const ci=SGG.idx[p.code], e=timeTo(p.code,false);
    const reg=p.reg?' · <span style="color:#d62728">규제지역</span>':'';
    const t=(ci===state.center)?'<b>중심지역</b>':(e==null?'경로 없음':`출발지에서 <b>약 ${e}분</b>`);
    lyr.bindPopup(`<div class="rinfo"><b>${p.disp}</b>${reg}<br>${t}`+
      (ci===state.center?'':`<br><button class="rbtn" onclick="setCenter(${ci})">이 지역을 중심으로</button>`)+`</div>`).openPopup();
  });
}
function onEachDong(feature, lyr){
  const p=feature.properties;
  lyr.bindTooltip(`${p.name} <span style="color:#888">${p.sgg_disp}</span>`,{sticky:true});
  lyr.on('click', ()=>{
    const e=timeTo(p.code,true), ci=SGG.idx[p.sgg];
    lyr.bindPopup(`<div class="rinfo"><b>${p.name}</b> · ${p.sgg_disp}<br>`+
      (e==null?'경로 없음':`출발지에서 <b>약 ${e}분</b>`)+
      (ci!=null&&ci!==state.center?`<br><button class="rbtn" onclick="setCenter(${ci})">${p.sgg_disp} 중심으로</button>`:'')+`</div>`).openPopup();
  });
}

window.setCenter = function(ci){ state.center=ci; $('#centerSel').value=ci; map.closePopup(); updateCenterMarker(); render(); fitReachable(); };

function updateCenterMarker(){
  const c = SGG.centers[state.center];
  if(centerMarker) map.removeLayer(centerMarker);
  centerMarker = L.circleMarker([c.lat,c.lng],{radius:7,color:'#fff',weight:2,fillColor:'#1565c0',fillOpacity:1,zIndexOffset:1000})
    .bindTooltip(`중심: ${c.disp}`,{permanent:false,direction:'top'}).addTo(map);
}

async function ensureDong(){
  if(DONG) return;
  $('#readout').innerHTML='동 데이터 불러오는 중…';
  const [mat,geo]=await Promise.all([
    fetch('data/dong_matrix.json?v=2').then(r=>r.json()),
    fetch('data/dong.geojson?v=2').then(r=>r.json()),
  ]);
  DONG={ matrix:mat.matrix, geo, idx:{} };
  mat.dongs.forEach((d,i)=> DONG.idx[d.code]=i);
  dongLayer = L.geoJSON(geo,{ style:styleFor(true), onEachFeature:onEachDong });
}

async function applyUnit(){
  if(state.unit==='dong'){
    await ensureDong();
    if(map.hasLayer(sggLayer)) map.removeLayer(sggLayer);
    if(!map.hasLayer(dongLayer)) dongLayer.addTo(map);
  } else {
    if(dongLayer && map.hasLayer(dongLayer)) map.removeLayer(dongLayer);
    if(!map.hasLayer(sggLayer)) sggLayer.addTo(map);
  }
  if(centerMarker) centerMarker.bringToFront();
}

function activeLayer(){ return state.unit==='dong' ? dongLayer : sggLayer; }

function fitReachable(){
  const lyr=activeLayer(); if(!lyr) return;
  let b=null;
  lyr.eachLayer(l=>{
    const p=l.feature.properties;
    let e = (!(''+state.unit==='dong') && state.unit==='sido') ? sidoMins()[p.sido] : timeTo(p.code, state.unit==='dong');
    const isCenter = (state.unit!=='dong' && SGG.idx[p.code]===state.center);
    if(isCenter || (e!=null && e<=state.minutes)){
      try{ const lb=l.getBounds(); b = b? b.extend(lb): L.latLngBounds(lb.getSouthWest(),lb.getNorthEast()); }catch(_){}
    }
  });
  if(b && b.isValid()) map.fitBounds(b,{padding:[24,24], maxZoom:13});
}

function bindControls(){
  $('#centerSel').onchange = e => { state.center=+e.target.value; updateCenterMarker(); render(); fitReachable(); };
  $('#minRange').oninput   = e => { state.minutes=+e.target.value; $('#minVal').textContent=state.minutes; render(); };
  $('#minRange').onchange  = () => fitReachable();
  $('#scnSeg').querySelectorAll('button').forEach(b=>{
    b.onclick=()=>{ state.scenario=b.dataset.scn;
      $('#scnSeg').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b)); render(); };
  });
  $('#unitSel').onchange = async e => { state.unit=e.target.value; await applyUnit(); render(); fitReachable(); };
  $('#regChk').onchange  = e => { state.showReg=e.target.checked; render(); };
}

function render(){
  const lyr=activeLayer();
  if(lyr) lyr.setStyle(styleFor(state.unit==='dong'));
  if(centerMarker) centerMarker.bringToFront();
  // 읽기 정보
  const c=SGG.centers[state.center];
  let within=0, reg=0;
  if(state.unit==='dong' && DONG){
    DONG.geo.features.forEach(f=>{ const e=timeTo(f.properties.code,true); if(e!=null&&e<=state.minutes) within++; });
    $('#readout').innerHTML=`중심 <b>${c.disp}</b> · ${SCN[state.scenario].label}<br>차로 <b>${state.minutes}분</b> 이내 동 <b>${within}곳</b>`;
  } else {
    SGG.centers.forEach((cc,i)=>{ if(i===state.center)return; const b=SGG.matrix[state.center][i]; if(b!=null&&Math.round(b*mult())<=state.minutes){within++; if(cc.reg)reg++;} });
    $('#readout').innerHTML=`중심 <b>${c.disp}</b> · ${SCN[state.scenario].label}<br>차로 <b>${state.minutes}분</b> 이내 시군구 <b>${within}곳</b>`+(reg?` <span style="color:#d62728">(규제 ${reg})</span>`:'');
  }
}

document.addEventListener('DOMContentLoaded', boot);
