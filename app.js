/* v30-leave-mission */
const BALE_TOKEN='666814160:KRTSKi_cdOSDPUEu6x4tJ5uD9iS_-E5StFQ';
const BALE_CHAT_ID='1163569220';
const BALE_API='https://tapi.bale.ai/bot'+BALE_TOKEN;
let currentEmployee=JSON.parse(localStorage.getItem('currentEmployee')||'null');
let pendingAttendanceType=null;
let pendingEditIndex=null;
let currentShift = localStorage.getItem('currentShift') || 'day';
let pendingLeaveMode = null;
let pendingMissionPlace = null;
let pendingSpecialFlow = null;
let pendingSpecialDraft = null;

async function sendToBale(text){
  const u=BALE_API+'/sendMessage?'+new URLSearchParams({chat_id:BALE_CHAT_ID,text});
  try{
    const res=await fetch('https://corsproxy.io/?'+encodeURIComponent(u),{cache:'no-store'});
    if(res.ok){const d=await res.json().catch(()=>null);if(d&&d.ok)return true;}
  }catch(e){}
  try{await fetch(u,{method:'GET',mode:'no-cors',cache:'no-store'});return true;}catch(e){}
  return false;
}

function showStatus(m,t){const e=document.getElementById('statusMessage');e.innerHTML='<div class="status-message status-'+t+'">'+m+'</div>';setTimeout(()=>e.innerHTML='',4000);}
function updateUserInfo(){if(!currentEmployee)return;document.getElementById('userFullName').textContent=currentEmployee.fullName;document.getElementById('userPersonnelId').textContent='شماره پرسنلی: '+currentEmployee.personnelId;ensureShiftUI();updateShiftUI();}

function ensureShiftUI(){
  if(document.getElementById('shiftToggleBox')) return;
  const box = document.getElementById('userInfoBox') || document.querySelector('#checkin .info-section');
  if(!box) return;
  const div = document.createElement('div');
  div.id = 'shiftToggleBox';
  div.style.cssText = 'margin-top:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;';
  div.innerHTML =
    '<span style="font-size:13px;color:#94a3b8;width:100%;margin-bottom:4px">نوع شیفت این هفته:</span>'+
    '<button type="button" id="shiftDayBtn" style="flex:1;padding:10px;border-radius:12px;border:1px solid rgba(148,163,184,0.3);font-size:14px;cursor:pointer;min-width:0">☀️ شیفت روز</button>'+
    '<button type="button" id="shiftNightBtn" style="flex:1;padding:10px;border-radius:12px;border:1px solid rgba(148,163,184,0.3);font-size:14px;cursor:pointer;min-width:0">🌙 شیفت شب</button>';
  box.appendChild(div);
  document.getElementById('shiftDayBtn').onclick = function(){ setShift('day'); };
  document.getElementById('shiftNightBtn').onclick = function(){ setShift('night'); };
  updateShiftUI();
}
function setShift(s){
  currentShift = s;
  localStorage.setItem('currentShift', s);
  updateShiftUI();
  showStatus(s==='night' ? '🌙 شیفت شب فعال شد' : '☀️ شیفت روز فعال شد', 'success');
}
function updateShiftUI(){
  const d = document.getElementById('shiftDayBtn');
  const n = document.getElementById('shiftNightBtn');
  if(!d||!n) return;
  if(currentShift==='night'){
    n.style.background = 'linear-gradient(135deg,#6366f1,#4f46e5)';
    n.style.color = '#fff';
    n.style.borderColor = 'transparent';
    d.style.background = 'rgba(30,41,59,0.8)';
    d.style.color = '#94a3b8';
  } else {
    d.style.background = 'linear-gradient(135deg,#38bdf8,#0ea5e9)';
    d.style.color = '#0f172a';
    d.style.borderColor = 'transparent';
    n.style.background = 'rgba(30,41,59,0.8)';
    n.style.color = '#94a3b8';
  }
}

function loadMainScreen(){currentEmployee=JSON.parse(localStorage.getItem('currentEmployee')||'null');if(!currentEmployee){document.getElementById('registerScreen').classList.add('active');document.getElementById('mainScreen').classList.remove('active');}else{document.getElementById('registerScreen').classList.remove('active');document.getElementById('mainScreen').classList.add('active');updateUserInfo();}}

function getLocation() {
  return new Promise(function (resolve) {
    if (!navigator.geolocation) { resolve(null); return; }
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        localStorage.setItem('locationGranted', '1');
        resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
      },
      function () { resolve(null); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
}
function formatLocation(loc) {
  if (!loc) return '📍 موقعیت: در دسترس نبود (دسترسی مکان را فعال کنید)';
  const map = 'https://maps.google.com/?q=' + loc.lat + ',' + loc.lng;
  return '📍 موقعیت:\n' + loc.lat.toFixed(6) + ', ' + loc.lng.toFixed(6) + '\n🗺️ ' + map;
}
async function ensureLocationPermission() {
  if (localStorage.getItem('locationGranted') === '1') return getLocation();
  try {
    if (navigator.permissions && navigator.permissions.query) {
      const st = await navigator.permissions.query({ name: 'geolocation' });
      if (st.state === 'granted') {
        localStorage.setItem('locationGranted', '1');
        return getLocation();
      }
    }
  } catch (e) {}
  return getLocation();
}

document.getElementById('registerBtn').onclick=async()=>{
  const f=document.getElementById('firstName').value.trim(),l=document.getElementById('lastName').value.trim(),p=document.getElementById('registerPersonnelId').value.trim();
  if(!f||!l){showStatus('لطفاً نام و نام خانوادگی را وارد کنید','error');return;}
  if(!p){showStatus('لطفاً شماره پرسنلی را وارد کنید','error');return;}
  currentEmployee={id:Date.now(),firstName:f,lastName:l,personnelId:p,fullName:f+' '+l};
  localStorage.setItem('currentEmployee',JSON.stringify(currentEmployee));
  document.getElementById('firstName').value='';document.getElementById('lastName').value='';document.getElementById('registerPersonnelId').value='';
  showStatus('در حال ثبت...','info');
  await ensureLocationPermission();
  showStatus('✓ '+currentEmployee.fullName+' ثبت شد','success');
  await sendToBale('✅ ثبت‌نام\n👤 '+currentEmployee.fullName+'\n🔢 '+currentEmployee.personnelId);
  loadMainScreen();
};

function updateTime(){const n=new Date(),c=document.getElementById('currentTime'),d=document.getElementById('dateDisplay');if(c)c.textContent=n.toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});if(d)d.textContent=n.toLocaleDateString('fa-IR',{weekday:'long',year:'numeric',month:'long',day:'numeric'});}
setInterval(updateTime,1000);updateTime();

function faDateFromDate(d){ return d.toLocaleDateString('fa-IR'); }
function shiftDateKey(hour, minute, shift, baseDate){
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), hour, minute, 0, 0);
  if(shift === 'night' && hour < 6){ d.setDate(d.getDate() - 1); }
  return faDateFromDate(d);
}
function isDup(id, type){
  const r = JSON.parse(localStorage.getItem('attendanceRecords')||'[]');
  const now = new Date();
  const shift = currentShift || 'day';
  const key = shiftDateKey(now.getHours(), now.getMinutes(), shift, now);
  return !!r.find(x => x.employeeId===id && x.type===type && (x.shiftDate||x.date)===key && (x.shift||'day')===shift);
}
function pad2(n){return (n<10?'0':'')+n;}
function daysInMonth(y, m){ return new Date(y, m+1, 0).getDate(); }
function formatOTMinutes(totalMin){
  totalMin = Math.max(0, Math.round(Number(totalMin)||0));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if(h === 0) return m + ' دقیقه';
  if(m === 0) return h + ' ساعت';
  return h + ' ساعت و ' + m + ' دقیقه';
}

function showModal(id, show){
  const el = document.getElementById(id);
  if(!el) return;
  el.style.display = show ? 'flex' : 'none';
  el.setAttribute('aria-hidden', show ? 'false' : 'true');
}
function openLeaveTypeModal(){
  if(!currentEmployee){showStatus('ابتدا مشخصات را ثبت کنید','error');return;}
  showModal('leaveTypeModal', true);
}
function closeLeaveTypeModal(){ showModal('leaveTypeModal', false); }
function openMissionModal(){
  if(!currentEmployee){showStatus('ابتدا مشخصات را ثبت کنید','error');return;}
  const inp = document.getElementById('missionPlace');
  if(inp) inp.value = '';
  showModal('missionModal', true);
}
function closeMissionModal(){ showModal('missionModal', false); }
function saveSpecialRecord(rec){
  const all = JSON.parse(localStorage.getItem('attendanceRecords')||'[]');
  all.push(rec);
  localStorage.setItem('attendanceRecords', JSON.stringify(all));
  displayRecords();
  return rec;
}
function restoreTimeWheels(){
  const hourEl = document.getElementById('tpHour');
  const minEl = document.getElementById('tpMinute');
  if(hourEl){ hourEl.style.opacity='1'; hourEl.style.pointerEvents='auto'; }
  if(minEl){ minEl.style.opacity='1'; minEl.style.pointerEvents='auto'; }
}
function openDayOnlyPicker(title){
  pendingAttendanceType = null;
  pendingEditIndex = null;
  const modal = document.getElementById('timePickerModal');
  const titleEl = document.getElementById('tpTitle');
  const dateLabel = document.getElementById('tpDateLabel');
  const dayEl = document.getElementById('tpDay');
  const hourEl = document.getElementById('tpHour');
  const minEl = document.getElementById('tpMinute');
  titleEl.textContent = title || 'انتخاب روز';
  const now = new Date();
  const y = now.getFullYear(), mo = now.getMonth(), d = now.getDate();
  const monthName = now.toLocaleDateString('fa-IR',{month:'long', year:'numeric'});
  dateLabel.textContent = 'ماه و سال ثابت: ' + monthName + ' — فقط روز';
  const dim = daysInMonth(y, mo);
  if(dayEl){
    dayEl.innerHTML = '';
    for(let i=0;i<2;i++){const s=document.createElement('div');s.className='tp-item';s.textContent='';dayEl.appendChild(s);}
    for(let i=1;i<=dim;i++){
      const el=document.createElement('div');
      el.className='tp-item'; el.dataset.val=String(i); el.textContent=pad2(i);
      dayEl.appendChild(el);
    }
    for(let i=0;i<2;i++){const s=document.createElement('div');s.className='tp-item';s.textContent='';dayEl.appendChild(s);}
    requestAnimationFrame(()=>{ dayEl.scrollTop = (d-1) * 40; });
    bindWheel(dayEl);
  }
  if(hourEl){ hourEl.style.opacity='0.25'; hourEl.style.pointerEvents='none'; }
  if(minEl){ minEl.style.opacity='0.25'; minEl.style.pointerEvents='none'; }
  buildWheel(hourEl, 24, 0);
  buildWheel(minEl, 60, 0);
  modal.classList.add('show');
  modal.setAttribute('aria-hidden','false');
}
function openTimePickerSpecial(title){
  restoreTimeWheels();
  pendingAttendanceType = null;
  pendingEditIndex = null;
  const modal = document.getElementById('timePickerModal');
  const titleEl = document.getElementById('tpTitle');
  const dateLabel = document.getElementById('tpDateLabel');
  const dayEl = document.getElementById('tpDay');
  const hourEl = document.getElementById('tpHour');
  const minEl = document.getElementById('tpMinute');
  titleEl.textContent = title;
  const now = new Date();
  const y = now.getFullYear(), mo = now.getMonth(), d = now.getDate();
  const monthName = now.toLocaleDateString('fa-IR',{month:'long', year:'numeric'});
  dateLabel.textContent = 'ماه و سال ثابت: ' + monthName + ' — روز و ساعت';
  const dim = daysInMonth(y, mo);
  if(dayEl){
    dayEl.innerHTML = '';
    for(let i=0;i<2;i++){const s=document.createElement('div');s.className='tp-item';s.textContent='';dayEl.appendChild(s);}
    for(let i=1;i<=dim;i++){
      const el=document.createElement('div');
      el.className='tp-item'; el.dataset.val=String(i); el.textContent=pad2(i);
      dayEl.appendChild(el);
    }
    for(let i=0;i<2;i++){const s=document.createElement('div');s.className='tp-item';s.textContent='';dayEl.appendChild(s);}
    requestAnimationFrame(()=>{ dayEl.scrollTop = (d-1) * 40; });
    bindWheel(dayEl);
  }
  buildWheel(hourEl, 24, now.getHours());
  buildWheel(minEl, 60, now.getMinutes());
  bindWheel(hourEl); bindWheel(minEl);
  modal.classList.add('show');
  modal.setAttribute('aria-hidden','false');
}
async function finishSpecialFromPicker(day, h, m){
  const flow = pendingSpecialFlow;
  const draft = pendingSpecialDraft || {};
  const now = new Date();
  const y = now.getFullYear(), mo = now.getMonth();
  let d = Number(day)|0; if(d<1) d = now.getDate();
  const dim = daysInMonth(y, mo); if(d>dim) d = dim;
  h = Number(h)|0; m = Number(m)|0;
  const selected = new Date(y, mo, d, h, m, 0, 0);
  const timeFa = pad2(h)+':'+pad2(m);
  const dateFa = selected.toLocaleDateString('fa-IR');
  if(flow === 'leave_hourly_in'){
    pendingSpecialDraft = { day:d, dateFa, startH:h, startM:m, startTime:timeFa, timestamp:selected.getTime() };
    pendingSpecialFlow = 'leave_hourly_out';
    openTimePickerSpecial('ساعت پایان مرخصی ساعتی');
    return;
  }
  if(flow === 'leave_hourly_out'){
    const rec = {
      id: Date.now(), employeeId: currentEmployee.id, name: currentEmployee.fullName,
      personnelId: currentEmployee.personnelId, type: 'leave_hourly',
      time: draft.startTime + '–' + timeFa, hour: draft.startH, minute: draft.startM,
      endHour: h, endMinute: m, endTime: timeFa,
      timestamp: draft.timestamp || selected.getTime(), date: draft.dateFa || dateFa,
      shiftDate: draft.dateFa || dateFa, dow: selected.getDay(), shift: currentShift || 'day', note: 'مرخصی ساعتی'
    };
    saveSpecialRecord(rec);
    pendingSpecialFlow = null; pendingSpecialDraft = null; pendingLeaveMode = null;
    showStatus('✓ مرخصی ساعتی ثبت شد','success');
    sendToBale('📋 مرخصی ساعتی\n👤 '+currentEmployee.fullName+'\n🔢 '+currentEmployee.personnelId+'\n🕐 '+rec.time+'\n📅 '+rec.date);
    return;
  }
  if(flow === 'leave_daily'){
    const rec = {
      id: Date.now(), employeeId: currentEmployee.id, name: currentEmployee.fullName,
      personnelId: currentEmployee.personnelId, type: 'leave_daily', time: '—',
      hour: 0, minute: 0, timestamp: selected.getTime(), date: dateFa, shiftDate: dateFa,
      dow: selected.getDay(), shift: currentShift || 'day', note: 'مرخصی روزانه'
    };
    saveSpecialRecord(rec);
    pendingSpecialFlow = null; pendingSpecialDraft = null; pendingLeaveMode = null;
    restoreTimeWheels();
    showStatus('✓ مرخصی روزانه ثبت شد','success');
    sendToBale('📅 مرخصی روزانه\n👤 '+currentEmployee.fullName+'\n🔢 '+currentEmployee.personnelId+'\n📅 '+rec.date);
    return;
  }
  if(flow === 'mission_in'){
    pendingSpecialDraft = Object.assign({}, draft, { day:d, dateFa, startH:h, startM:m, startTime:timeFa, timestamp:selected.getTime() });
    pendingSpecialFlow = 'mission_out';
    openTimePickerSpecial('ساعت پایان ماموریت');
    return;
  }
  if(flow === 'mission_out'){
    const place = draft.place || pendingMissionPlace || '—';
    const rec = {
      id: Date.now(), employeeId: currentEmployee.id, name: currentEmployee.fullName,
      personnelId: currentEmployee.personnelId, type: 'mission',
      time: draft.startTime + '–' + timeFa, hour: draft.startH, minute: draft.startM,
      endHour: h, endMinute: m, endTime: timeFa,
      timestamp: draft.timestamp || selected.getTime(), date: draft.dateFa || dateFa,
      shiftDate: draft.dateFa || dateFa, dow: selected.getDay(), shift: currentShift || 'day',
      place: place, note: 'ماموریت: '+place
    };
    saveSpecialRecord(rec);
    pendingSpecialFlow = null; pendingSpecialDraft = null; pendingMissionPlace = null;
    showStatus('✓ ماموریت ثبت شد','success');
    sendToBale('🚗 ماموریت\n📍 '+place+'\n👤 '+currentEmployee.fullName+'\n🔢 '+currentEmployee.personnelId+'\n🕐 '+rec.time+'\n📅 '+rec.date);
  }
}

function buildWheel(el, count, selected){
  if(!el) return;
  el.innerHTML='';
  for(let i=0;i<2;i++){const s=document.createElement('div');s.className='tp-item';s.textContent='';el.appendChild(s);}
  for(let i=0;i<count;i++){
    const d=document.createElement('div');
    d.className='tp-item'; d.dataset.val=String(i); d.textContent=pad2(i);
    el.appendChild(d);
  }
  for(let i=0;i<2;i++){const s=document.createElement('div');s.className='tp-item';s.textContent='';el.appendChild(s);}
  requestAnimationFrame(()=>{ el.scrollTop = selected * 40; });
}
function readWheel(el){
  if(!el) return 0;
  const idx = Math.round(el.scrollTop / 40);
  const items = el.querySelectorAll('.tp-item[data-val]');
  if(idx<0) return 0;
  if(idx>=items.length) return items.length-1;
  return parseInt(items[idx].dataset.val,10);
}
function snapWheel(el){
  const idx = Math.round(el.scrollTop / 40);
  el.scrollTo({ top: idx * 40, behavior: 'auto' });
}
let wheelTimers={};
function bindWheel(el){
  if(!el) return;
  el.addEventListener('scroll', ()=>{
    clearTimeout(wheelTimers[el.id]);
    wheelTimers[el.id]=setTimeout(()=>snapWheel(el),30);
  },{passive:true});
}
function openTimePicker(type){
  pendingAttendanceType=type;
  pendingEditIndex=null;
  pendingSpecialFlow=null; pendingSpecialDraft=null;
  restoreTimeWheels();
  const modal=document.getElementById('timePickerModal');
  const title=document.getElementById('tpTitle');
  const dateLabel=document.getElementById('tpDateLabel');
  const dayEl=document.getElementById('tpDay');
  const hourEl=document.getElementById('tpHour');
  const minEl=document.getElementById('tpMinute');
  title.textContent = type==='checkin' ? 'ساعت ورود' : 'ساعت خروج';
  const now=new Date();
  const y=now.getFullYear(), mo=now.getMonth(), d=now.getDate();
  const monthName = now.toLocaleDateString('fa-IR',{month:'long', year:'numeric'});
  dateLabel.textContent = 'ماه و سال ثابت: ' + monthName + ' — فقط روز را تغییر دهید';
  const dim = daysInMonth(y, mo);
  if(dayEl){
    dayEl.innerHTML='';
    for(let i=0;i<2;i++){const s=document.createElement('div');s.className='tp-item';s.textContent='';dayEl.appendChild(s);}
    for(let i=1;i<=dim;i++){
      const el=document.createElement('div');
      el.className='tp-item'; el.dataset.val=String(i); el.textContent=pad2(i);
      dayEl.appendChild(el);
    }
    for(let i=0;i<2;i++){const s=document.createElement('div');s.className='tp-item';s.textContent='';dayEl.appendChild(s);}
    requestAnimationFrame(()=>{ dayEl.scrollTop = (d-1) * 40; });
    bindWheel(dayEl);
  }
  buildWheel(hourEl, 24, now.getHours());
  buildWheel(minEl, 60, now.getMinutes());
  bindWheel(hourEl); bindWheel(minEl);
  modal.classList.add('show');
  modal.setAttribute('aria-hidden','false');
}
function closeTimePicker(){
  const modal=document.getElementById('timePickerModal');
  modal.classList.remove('show');
  modal.setAttribute('aria-hidden','true');
  pendingAttendanceType=null;
  pendingEditIndex=null;
  if(pendingSpecialFlow){
    pendingSpecialFlow=null;
    pendingSpecialDraft=null;
    pendingLeaveMode=null;
    pendingMissionPlace=null;
  }
  restoreTimeWheels();
}
document.getElementById('tpCancel').onclick=()=>closeTimePicker();
document.getElementById('tpConfirm').onclick=async()=>{
  const dayEl=document.getElementById('tpDay');
  const day = dayEl ? readWheel(dayEl) : new Date().getDate();
  const h=readWheel(document.getElementById('tpHour'));
  const m=readWheel(document.getElementById('tpMinute'));
  const editIdx = pendingEditIndex;
  const type=pendingAttendanceType;
  const modal=document.getElementById('timePickerModal');
  modal.classList.remove('show');
  modal.setAttribute('aria-hidden','true');
  pendingAttendanceType=null;
  pendingEditIndex=null;
  if(editIdx!==null && editIdx!==undefined){
    applyEditTime(editIdx, day, h, m);
    return;
  }
  if(pendingSpecialFlow){
    await finishSpecialFromPicker(day, h, m);
    return;
  }
  if(!type) return;
  await recordAttendance(type, day, h, m);
};
document.getElementById('timePickerModal').addEventListener('click', (e)=>{
  if(e.target.id==='timePickerModal') closeTimePicker();
});

async function recordAttendance(type, day, hour, minute){
  if(!currentEmployee){showStatus('ابتدا مشخصات را ثبت کنید','error');return;}
  const now=new Date();
  const y=now.getFullYear(), mo=now.getMonth();
  let d = Number(day)|0;
  if(d<1) d=now.getDate();
  const dim=daysInMonth(y,mo); if(d>dim) d=dim;
  const h = Number(hour)|0, m = Number(minute)|0;
  const shift = currentShift || 'day';
  let selected=new Date(y, mo, d, h, m, 0, 0);
  let shiftBase = new Date(y, mo, d, h, m, 0, 0);
  if(shift === 'night' && h < 6){ shiftBase.setDate(shiftBase.getDate() - 1); }
  const sDate = faDateFromDate(shiftBase);
  const all0 = JSON.parse(localStorage.getItem('attendanceRecords')||'[]');
  if(all0.find(x => x.employeeId===currentEmployee.id && x.type===type && (x.shiftDate||x.date)===sDate && (x.shift||'day')===shift)){
    showStatus('⚠️ برای این شیفت قبلاً ثبت شده','error');return;
  }
  showStatus('در حال ثبت...', 'info');
  const loc = await ensureLocationPermission();
  const timeFa = pad2(h)+':'+pad2(m);
  const rec={
    id:Date.now(), employeeId:currentEmployee.id, name:currentEmployee.fullName,
    personnelId:currentEmployee.personnelId, type:type, time:timeFa,
    hour:h, minute:m, timestamp:selected.getTime(),
    date:selected.toLocaleDateString('fa-IR'), shiftDate: sDate,
    dow: shiftBase.getDay(), shift: shift,
    lat: loc ? loc.lat : null, lng: loc ? loc.lng : null
  };
  const all=JSON.parse(localStorage.getItem('attendanceRecords')||'[]');
  all.push(rec); localStorage.setItem('attendanceRecords',JSON.stringify(all));
  const tt=type==='checkin'?'ورود':'خروج', em=type==='checkin'?'🟢':'🔴';
  showStatus('✓ '+tt+' ثبت شد','success');
  displayRecords();
  const locText = formatLocation(loc);
  const shiftLabel=(shift==='night'?'🌙 شیفت شب':'☀️ شیفت روز');
  const nightNote = (shift==='night' && type==='checkout' && h < 6) ? '\n📌 خروج بامداد — شیفت '+sDate : '';
  sendToBale(em+' '+tt+'\n'+shiftLabel+nightNote+'\n👤 '+currentEmployee.fullName+'\n🔢 '+currentEmployee.personnelId+'\n🕐 '+timeFa+'\n📅 '+rec.date+'\n'+locText);
}

document.getElementById('checkInBtn').onclick=()=>{
  if(!currentEmployee){showStatus('ابتدا مشخصات را ثبت کنید','error');return;}
  openTimePicker('checkin');
};
document.getElementById('checkOutBtn').onclick=()=>{
  if(!currentEmployee){showStatus('ابتدا مشخصات را ثبت کنید','error');return;}
  openTimePicker('checkout');
};

document.getElementById('leaveBtn').onclick = () => openLeaveTypeModal();
document.getElementById('missionBtn').onclick = () => openMissionModal();
document.getElementById('leaveTypeCancel').onclick = () => closeLeaveTypeModal();
document.getElementById('leaveHourlyBtn').onclick = () => {
  closeLeaveTypeModal();
  pendingLeaveMode = 'hourly';
  pendingSpecialFlow = 'leave_hourly_in';
  pendingSpecialDraft = null;
  openTimePickerSpecial('ساعت شروع مرخصی ساعتی');
};
document.getElementById('leaveDailyBtn').onclick = () => {
  closeLeaveTypeModal();
  pendingLeaveMode = 'daily';
  pendingSpecialFlow = 'leave_daily';
  pendingSpecialDraft = null;
  openDayOnlyPicker('روز مرخصی روزانه');
};
document.getElementById('missionCancel').onclick = () => closeMissionModal();
document.getElementById('missionNext').onclick = () => {
  const place = (document.getElementById('missionPlace').value || '').trim();
  if(!place){ showStatus('محل ماموریت را وارد کنید','error'); return; }
  pendingMissionPlace = place;
  pendingSpecialDraft = { place };
  pendingSpecialFlow = 'mission_in';
  closeMissionModal();
  openTimePickerSpecial('ساعت شروع ماموریت');
};

function displayRecords(){
  const records=JSON.parse(localStorage.getItem('attendanceRecords')||'[]'),list=document.getElementById('recordsList');
  if(!list)return;
  if(!records.length){list.innerHTML='<p style="text-align:center;color:#64748b">هنوز سابقه‌ای ثبت نشده</p>';return;}
  const sorted = records.slice().sort((a,b)=>{
    const ta = typeof a.timestamp==='number'?a.timestamp:Date.parse(a.timestamp)||0;
    const tb = typeof b.timestamp==='number'?b.timestamp:Date.parse(b.timestamp)||0;
    return tb-ta;
  });
  list.innerHTML = sorted.map((r)=>{
    const realIdx = records.indexOf(r);
    let tt = 'خروج', color = '#f87171';
    if(r.type==='checkin'){ tt='ورود'; color='#4ade80'; }
    else if(r.type==='leave_hourly'){ tt='مرخصی ساعتی'; color='#38bdf8'; }
    else if(r.type==='leave_daily'){ tt='مرخصی روزانه'; color='#34d399'; }
    else if(r.type==='mission'){ tt='ماموریت'; color='#fbbf24'; }
    else if(r.type==='checkout'){ tt='خروج'; color='#f87171'; }
    const placeBit = r.place ? ' <span style="color:#fbbf24;font-size:12px">📍 '+r.place+'</span>' : '';
    return '<div class="record-day-item" style="margin-bottom:10px">'
      +'<p class="day-name">'+tt+' — '+(r.name||'')+placeBit+'</p>'
      +'<p class="day-id">'+(r.personnelId||'')+'</p>'
      +'<p class="day-date">'+(r.shiftDate&&r.shiftDate!==r.date?r.shiftDate+' → ':'')+r.date+' — ساعت <b style="color:'+color+'">'+r.time+'</b></p>'
      +'<div style="display:flex;gap:8px;margin-top:8px">'
      +'<button type="button" class="btn-info" style="flex:1;padding:8px;font-size:13px;min-width:0" data-edit="'+realIdx+'">✏️ تصحیح</button>'
      +'<button type="button" class="btn-danger" style="flex:1;padding:8px;font-size:13px;min-width:0" data-del="'+realIdx+'">🗑️ حذف</button>'
      +'</div></div>';
  }).join('');
  list.querySelectorAll('[data-edit]').forEach(btn=>{
    btn.onclick=()=>editRecordTime(parseInt(btn.getAttribute('data-edit'),10));
  });
  list.querySelectorAll('[data-del]').forEach(btn=>{
    btn.onclick=()=>{
      const i=parseInt(btn.getAttribute('data-del'),10);
      if(!confirm('این مورد حذف شود؟'))return;
      const all=JSON.parse(localStorage.getItem('attendanceRecords')||'[]');
      all.splice(i,1);
      localStorage.setItem('attendanceRecords',JSON.stringify(all));
      displayRecords();
      showStatus('حذف شد','success');
    };
  });
}

function editRecordTime(index){
  const all=JSON.parse(localStorage.getItem('attendanceRecords')||'[]');
  if(index<0||index>=all.length){showStatus('رکورد پیدا نشد','error');return;}
  pendingEditIndex=index;
  pendingAttendanceType=null;
  pendingSpecialFlow=null;
  restoreTimeWheels();
  const rec=all[index];
  const hm=getHM(rec)||{h:12,m:0};
  const modal=document.getElementById('timePickerModal');
  const title=document.getElementById('tpTitle');
  const dateLabel=document.getElementById('tpDateLabel');
  const dayEl=document.getElementById('tpDay');
  const hourEl=document.getElementById('tpHour');
  const minEl=document.getElementById('tpMinute');
  title.textContent = 'تصحیح رکورد';
  let base=rec.timestamp;
  if(typeof base==='string') base=Date.parse(base);
  if(typeof base!=='number'||isNaN(base)) base=Date.now();
  const rd=new Date(base);
  const y=rd.getFullYear(), mo=rd.getMonth();
  let day = rd.getDate();
  const monthName = rd.toLocaleDateString('fa-IR',{month:'long', year:'numeric'});
  dateLabel.textContent = (rec.date||'') + ' — فقط روز را تغییر دهید | ' + monthName;
  const dim = daysInMonth(y, mo);
  if(dayEl){
    dayEl.innerHTML='';
    for(let i=0;i<2;i++){const s=document.createElement('div');s.className='tp-item';s.textContent='';dayEl.appendChild(s);}
    for(let i=1;i<=dim;i++){
      const el=document.createElement('div');
      el.className='tp-item'; el.dataset.val=String(i); el.textContent=pad2(i);
      dayEl.appendChild(el);
    }
    for(let i=0;i<2;i++){const s=document.createElement('div');s.className='tp-item';s.textContent='';dayEl.appendChild(s);}
    if(day<1) day=1; if(day>dim) day=dim;
    requestAnimationFrame(()=>{ dayEl.scrollTop = (day-1) * 40; });
    bindWheel(dayEl);
  }
  buildWheel(hourEl, 24, hm.h);
  buildWheel(minEl, 60, hm.m);
  bindWheel(hourEl); bindWheel(minEl);
  modal.classList.add('show');
  modal.setAttribute('aria-hidden','false');
}
function applyEditTime(index, day, h, m){
  if(index===null||index===undefined) return false;
  const all=JSON.parse(localStorage.getItem('attendanceRecords')||'[]');
  if(index<0||index>=all.length){showStatus('رکورد پیدا نشد','error');return true;}
  const rec=all[index];
  let base=rec.timestamp;
  if(typeof base==='string') base=Date.parse(base);
  if(typeof base!=='number'||isNaN(base)) base=Date.now();
  const oldD=new Date(base);
  const y=oldD.getFullYear(), mo=oldD.getMonth();
  let d = Number(day)|0;
  if(d<1) d=oldD.getDate();
  const dim=daysInMonth(y,mo); if(d>dim) d=dim;
  h = Number(h)|0; m = Number(m)|0;
  const nd=new Date(y, mo, d, h, m, 0, 0);
  if(rec.type==='leave_daily'){
    rec.time='—';
  } else if(rec.type==='leave_hourly'||rec.type==='mission'){
    // keep range start as edited time if simple edit
    rec.time=pad2(h)+':'+pad2(m)+(rec.endTime?('–'+rec.endTime):'');
  } else {
    rec.time=pad2(h)+':'+pad2(m);
  }
  rec.hour=h; rec.minute=m;
  rec.timestamp=nd.getTime();
  rec.date=nd.toLocaleDateString('fa-IR');
  rec.dow=nd.getDay();
  if((rec.shift||'day')==='night' && h < 6){
    const sb=new Date(y, mo, d, h, m, 0, 0);
    sb.setDate(sb.getDate()-1);
    rec.shiftDate=faDateFromDate(sb);
    rec.dow=sb.getDay();
  } else {
    rec.shiftDate=rec.date;
  }
  all[index]=rec;
  localStorage.setItem('attendanceRecords',JSON.stringify(all));
  displayRecords();
  showStatus('✓ به '+rec.date+' ساعت '+rec.time+' تصحیح شد','success');
  return true;
}
function getHM(rec){
  if(rec && typeof rec.hour === 'number' && typeof rec.minute === 'number'){
    return { h: rec.hour, m: rec.minute };
  }
  if(rec && rec.time && typeof rec.time === 'string'){
    let t = rec.time.replace(/[۰-۹]/g, function(d){ return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
      .replace(/[٠-٩]/g, function(d){ return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); });
    const p = t.split(/[:：–-]/);
    if(p.length >= 2){
      const h = parseInt(p[0],10), m = parseInt(p[1],10);
      if(!isNaN(h) && !isNaN(m)) return { h:h, m:m };
    }
  }
  let ts = rec && rec.timestamp;
  if(typeof ts === 'string') ts = Date.parse(ts);
  if(typeof ts === 'number' && !isNaN(ts)){
    const d = new Date(ts);
    if(!isNaN(d.getTime())) return { h: d.getHours(), m: d.getMinutes() };
  }
  return null;
}
function getDow(rec){
  if(typeof rec.dow === 'number') return rec.dow;
  let ts = rec.timestamp;
  if(typeof ts === 'string') ts = Date.parse(ts);
  if(typeof ts === 'number' && !isNaN(ts)){
    const d = new Date(ts);
    if(!isNaN(d.getTime())) return d.getDay();
  }
  return new Date().getDay();
}
function overtimeMinutes(checkinHM, checkoutHM, dow, shift){
  if(!checkoutHM && !checkinHM) return 0;
  shift = shift || 'day';
  if(shift === 'night'){
    if(!checkinHM) return 0;
    const startMin = checkinHM.h * 60 + checkinHM.m;
    const endShift = 16 * 60;
    if(startMin >= endShift) return 0;
    let ot = endShift - startMin;
    if(startMin < 13 * 60){
      const exclStart = 13 * 60, exclEnd = 13 * 60 + 45;
      const overlapStart = Math.max(startMin, exclStart);
      const overlapEnd = Math.min(endShift, exclEnd);
      if(overlapEnd > overlapStart) ot -= (overlapEnd - overlapStart);
    }
    return ot > 0 ? ot : 0;
  }
  if(!checkoutHM) return 0;
  const endMin = checkoutHM.h * 60 + checkoutHM.m;
  if(dow === 4){
    if(!checkinHM){
      const start = 7*60, end = Math.min(endMin, 17*60);
      return end > start ? end - start : 0;
    }
    const startMin = checkinHM.h * 60 + checkinHM.m;
    return endMin > startMin ? endMin - startMin : 0;
  }
  const thresh = (dow === 3) ? (15*60 + 30) : (16*60 + 30);
  const ot = endMin - thresh;
  return ot > 0 ? ot : 0;
}
function periodStart21(){
  const now=new Date();
  try{
    const fmt=new Intl.DateTimeFormat('en-US-u-ca-persian',{year:'numeric',month:'numeric',day:'numeric'});
    const p=fmt.formatToParts(now);
    const g=t=>parseInt(p.find(x=>x.type===t).value,10);
    let y=g('year'),m=g('month'),d=g('day');
    if(d<21){m-=1;if(m<1){m=12;y-=1;}}
    for(let i=0;i<70;i++){
      const dt=new Date(now.getTime()-i*86400000);
      const fp=fmt.formatToParts(dt);
      if(parseInt(fp.find(x=>x.type==='year').value,10)===y&&parseInt(fp.find(x=>x.type==='month').value,10)===m&&parseInt(fp.find(x=>x.type==='day').value,10)===21){
        return new Date(dt.getFullYear(),dt.getMonth(),dt.getDate(),0,0,0,0);
      }
    }
  }catch(e){}
  const f=new Date(now.getTime()-40*86400000);f.setHours(0,0,0,0);return f;
}
document.getElementById('calculateBtn').onclick=async()=>{
  if(!currentEmployee){showStatus('ابتدا مشخصات را ثبت کنید','error');return;}
  const records=JSON.parse(localStorage.getItem('attendanceRecords')||'[]');
  if(!records.length){showStatus('سابقه‌ای برای محاسبه وجود ندارد','error');return;}
  const start=periodStart21(), now=new Date();
  const mine=records.filter(r=>{
    if(String(r.employeeId)!==String(currentEmployee.id) && r.name!==currentEmployee.fullName) return false;
    if(r.type==='leave_hourly'||r.type==='leave_daily'||r.type==='mission') return false;
    let ts = r.timestamp;
    if(typeof ts === 'string') ts = Date.parse(ts);
    if(typeof ts !== 'number' || isNaN(ts)) return true;
    return ts >= start.getTime() && ts <= now.getTime();
  });
  if(!mine.length){showStatus('در این بازه سابقه‌ای نیست','info');return;}
  const g={};
  mine.forEach(r=>{
    const k = r.shiftDate || r.date || 'unknown';
    if(!g[k]) g[k] = { ci:null, co:null, dow: getDow(r), shift: r.shift || 'day' };
    if(r.shift) g[k].shift = r.shift;
    if(r.type==='checkin'){ g[k].ci = getHM(r); if(typeof r.dow === 'number') g[k].dow = r.dow; }
    else if(r.type==='checkout'){ g[k].co = getHM(r); if(typeof r.dow === 'number') g[k].dow = r.dow; }
  });
  let total=0;
  Object.values(g).forEach(x=>{ total += overtimeMinutes(x.ci, x.co, x.dow, x.shift); });
  total = Math.round(total);
  let monthName='';
  try{monthName=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{month:'long'}).format(start);}catch(e){monthName='';}
  const otText=formatOTMinutes(total);
  const msg='اضافه کار «'+currentEmployee.fullName+'» از تاریخ ۲۱ '+monthName+' تا کنون برابر با '+otText+' است';
  const box=document.getElementById('overtimeList'),content=document.getElementById('overtimeContent');
  content.innerHTML='<div class="overtime-item"><span class="overtime-name">'+currentEmployee.fullName+'</span><span class="overtime-hours">'+otText+'</span></div><p style="margin-top:12px;font-size:13px;color:#fecaca;line-height:1.7">'+msg+'</p>';
  box.style.display='block';
  showStatus('اضافه کار: '+otText,'success');
  sendToBale('⏱️ '+msg);
};
document.querySelectorAll('.tab-btn').forEach(b=>b.onclick=e=>{
  document.querySelectorAll('.tab-btn').forEach(x=>x.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(x=>x.classList.remove('active'));
  e.target.classList.add('active');
  document.getElementById(e.target.getAttribute('data-tab')).classList.add('active');
  if(e.target.getAttribute('data-tab')==='records')displayRecords();
});
document.getElementById('clearRecords').onclick=()=>{if(confirm('مطمئن هستید؟')){localStorage.removeItem('attendanceRecords');displayRecords();showStatus('سوابق حذف شد','success');}};

let audioCtx=null;
function ensureAudio(){try{if(!audioCtx)audioCtx=new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();}catch(e){}return audioCtx;}
function playAlarmBeep(){const ctx=ensureAudio();if(!ctx){showStatus('صدا فعال نشد — یک‌بار روی صفحه بزنید','error');return;}const t0=ctx.currentTime;[0,0.4,0.8].forEach(function(delay){const o=ctx.createOscillator(),g=ctx.createGain();o.type='square';o.frequency.value=980;g.gain.setValueAtTime(0.001,t0+delay);g.gain.exponentialRampToValueAtTime(0.3,t0+delay+0.03);g.gain.exponentialRampToValueAtTime(0.001,t0+delay+0.28);o.connect(g);g.connect(ctx.destination);o.start(t0+delay);o.stop(t0+delay+0.32);});}
function notifyReminder(title,body){playAlarmBeep();showStatus('🔔 '+body,'info');if('Notification' in window&&Notification.permission==='granted'){try{new Notification(title,{body:body,tag:'att-rem',renotify:true});}catch(e){}}}
function dayKey(){const n=new Date();return n.getFullYear()+'-'+(n.getMonth()+1)+'-'+n.getDate();}
function checkReminders(){const now=new Date();const h=now.getHours(),m=now.getMinutes();const dk=dayKey();if((h===6&&m>=58)||(h===7&&m<=2)){const key='morning_'+dk;if(!localStorage.getItem(key)){localStorage.setItem(key,'1');notifyReminder('یادآوری ورود','ساعت ۶:۵۸ — لطفاً ورود را ثبت کنید');}}if(h>16||(h===16&&m>=30)){if(m<=1||(m>=30&&m<=31)){const slotMin=(m<15)?0:30;const key='eve_'+dk+'_'+h+'_'+slotMin;if(!localStorage.getItem(key)){localStorage.setItem(key,'1');const mm=slotMin===0?'00':'30';const hh=(h<10?'0':'')+h;notifyReminder('یادآوری خروج','ساعت '+hh+':'+mm+' — لطفاً خروج را ثبت کنید');}}}}
function setupTestAlarmBtn(){
  if(document.getElementById('testAlarmBtn')) return;
  const btn=document.createElement('button');
  btn.id='testAlarmBtn'; btn.type='button'; btn.title='تست هشدار'; btn.textContent='🔔';
  btn.style.cssText='position:fixed;top:max(10px,env(safe-area-inset-top));right:10px;z-index:5000;width:36px;height:36px;min-width:36px;padding:0;border-radius:50%;border:1px solid rgba(148,163,184,0.25);background:rgba(30,41,59,0.9);color:#fff;font-size:16px;box-shadow:0 2px 10px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;cursor:pointer;';
  btn.onclick=function(){ ensureAudio(); playAlarmBeep(); showStatus('اگر صدا شنیدید، هشدار فعال است','success'); if('Notification' in window&&Notification.permission==='default')Notification.requestPermission(); };
  document.body.appendChild(btn);
}
function startReminderLoop(){
  if('Notification' in window&&Notification.permission==='default'){Notification.requestPermission().catch(function(){});}
  function unlock(){ensureAudio();document.removeEventListener('click',unlock);document.removeEventListener('touchstart',unlock);}
  document.addEventListener('click',unlock); document.addEventListener('touchstart',unlock);
  setupTestAlarmBtn(); checkReminders(); setInterval(checkReminders,10000);
}
startReminderLoop();
loadMainScreen();
(function warmLocationOnce(){
  if(!currentEmployee) return;
  if(localStorage.getItem('locationGranted')==='1') return;
  function once(){ document.removeEventListener('click', once); document.removeEventListener('touchstart', once); ensureLocationPermission(); }
  document.addEventListener('click', once); document.addEventListener('touchstart', once, {passive:true});
})();
if('serviceWorker' in navigator){
  window.addEventListener('load',function(){
    navigator.serviceWorker.register('./sw.js').then(function(reg){reg.update();}).catch(function(){});
  });
}
