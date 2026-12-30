/* v39: weekday + holiday label in records; mission/leave late cover */
function showHolidayModal(){
  return new Promise(function(resolve){
    var modal = document.getElementById('holidayModal');
    if(!modal){ resolve(false); return; }
    modal.style.display = 'flex';
    modal.setAttribute('aria-hidden','false');
    function done(val){
      modal.style.display = 'none';
      modal.setAttribute('aria-hidden','true');
      document.getElementById('holidayYesBtn').onclick = null;
      document.getElementById('holidayNoBtn').onclick = null;
      resolve(val);
    }
    document.getElementById('holidayYesBtn').onclick = function(){ done(true); };
    document.getElementById('holidayNoBtn').onclick = function(){ done(false); };
  });
}

function overtimeMinutes(checkinHM, checkoutHM, dow, shift, isHoliday){
  if(!checkoutHM && !checkinHM) return 0;
  shift = shift || 'day';
  if(isHoliday){
    if(!checkoutHM) return 0;
    const endMin = checkoutHM.h * 60 + checkoutHM.m;
    if(!checkinHM){
      const start = 7*60;
      const end = Math.min(endMin, 23*60+59);
      return end > start ? end - start : 0;
    }
    const startMin = checkinHM.h * 60 + checkinHM.m;
    return endMin > startMin ? endMin - startMin : 0;
  }
  if(shift === 'night'){
    if(!checkinHM) return 0;
    const startMin = checkinHM.h * 60 + checkinHM.m;
    const endShift = 16 * 60;
    if(startMin >= endShift) return 0;
    let ot = endShift - startMin;
    if(startMin < 13 * 60){
      const exclStart = 13 * 60;
      const exclEnd = 13 * 60 + 45;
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
      const start = 7*60;
      const end = Math.min(endMin, 17*60);
      return end > start ? end - start : 0;
    }
    const startMin = checkinHM.h * 60 + checkinHM.m;
    return endMin > startMin ? endMin - startMin : 0;
  }
  const thresh = (dow === 3) ? (15*60 + 30) : (16*60 + 30);
  const ot = endMin - thresh;
  return ot > 0 ? ot : 0;
}

function lateMinutes(checkinHM, dow, shift, isHoliday, leaves){
  if(!checkinHM) return 0;
  if(isHoliday) return 0;
  shift = shift || 'day';
  if(shift === 'night') return 0;
  if(dow === 4 || dow === 5) return 0;
  leaves = leaves || [];
  if(leaves.some(function(l){ return l.type === 'leave_daily'; })) return 0;
  const official = 7 * 60;
  const startMin = checkinHM.h * 60 + checkinHM.m;
  if(startMin <= official) return 0;
  let late = startMin - official;
  leaves.forEach(function(l){
    if(l.type !== 'leave_hourly' && l.type !== 'mission') return;
    var ls = Number(l.startMin)||0;
    var le = Number(l.endMin)||0;
    if(le < ls){ var t=ls; ls=le; le=t; }
    var oStart = Math.max(official, ls);
    var oEnd = Math.min(startMin, le);
    if(oEnd > oStart) late -= (oEnd - oStart);
  });
  return late > 0 ? Math.round(late) : 0;
}

function dayNetOTAndDeduction(checkinHM, checkoutHM, dow, shift, isHoliday, leaves){
  const otRaw = overtimeMinutes(checkinHM, checkoutHM, dow, shift, isHoliday);
  const late = lateMinutes(checkinHM, dow, shift, isHoliday, leaves);
  if(isHoliday || ((shift||'day') === 'day' && dow === 4)){
    const r = Math.max(0, Math.round(otRaw));
    return { ot: r, deduction: 0, otRaw: r, late: 0 };
  }
  if(leaves && leaves.some(function(l){ return l.type === 'leave_daily'; })){
    return { ot: Math.max(0, Math.round(otRaw)), deduction: 0, otRaw: Math.round(otRaw), late: 0 };
  }
  const netOt = Math.max(0, otRaw - late);
  const netDed = Math.max(0, late - otRaw);
  return { ot: Math.round(netOt), deduction: Math.round(netDed), otRaw: Math.round(otRaw), late: Math.round(late) };
}

window.recordAttendance = async function(type, day, hour, minute){
  if(!currentEmployee){showStatus('ابتدا مشخصات را ثبت کنید','error');return;}
  const isHoliday = await showHolidayModal();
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
  const timeFa = (typeof pad2==='function'?pad2(h):((h<10?'0':'')+h))+':'+(typeof pad2==='function'?pad2(m):((m<10?'0':'')+m));
  const rec={
    id:Date.now(), employeeId:currentEmployee.id, name:currentEmployee.fullName,
    personnelId:currentEmployee.personnelId, type:type, time:timeFa,
    hour:h, minute:m, timestamp:selected.getTime(),
    date:selected.toLocaleDateString('fa-IR'), shiftDate: sDate,
    dow: shiftBase.getDay(), shift: shift,
    isHoliday: !!isHoliday,
    lat: loc ? loc.lat : null, lng: loc ? loc.lng : null
  };
  const all=JSON.parse(localStorage.getItem('attendanceRecords')||'[]');
  all.push(rec); localStorage.setItem('attendanceRecords',JSON.stringify(all));
  const tt=type==='checkin'?'ورود':'خروج', em=type==='checkin'?'🟢':'🔴';
  showStatus('✓ '+tt+' ثبت شد'+(isHoliday?' (تعطیل رسمی)':''),'success');
  if(typeof displayRecords==='function') displayRecords();
  const locText = typeof formatLocation==='function' ? formatLocation(loc) : '';
  const shiftLabel=(shift==='night'?'🌙 شیفت شب':'☀️ شیفت روز');
  const holNote = isHoliday ? '\n🏛️ تعطیل رسمی — محاسبه مثل پنج‌شنبه' : '';
  const nightNote = (shift==='night' && type==='checkout' && h < 6) ? '\n📌 خروج بامداد — شیفت '+sDate : '';
  sendToBale(em+' '+tt+'\n'+shiftLabel+holNote+nightNote+'\n👤 '+currentEmployee.fullName+'\n🔢 '+currentEmployee.personnelId+'\n🕐 '+timeFa+'\n📅 '+rec.date+'\n'+locText);
};

function persianMonthKey(ts){
  try{
    const d = new Date(typeof ts==='number'?ts:Date.parse(ts)||Date.now());
    const fmt = new Intl.DateTimeFormat('en-US-u-ca-persian',{year:'numeric',month:'numeric'});
    const p = fmt.formatToParts(d);
    const y = p.find(x=>x.type==='year').value;
    const m = p.find(x=>x.type==='month').value;
    return y + '-' + m;
  }catch(e){
    const d = new Date(ts);
    return d.getFullYear() + '-' + (d.getMonth()+1);
  }
}
function persianMonthLabel(key){
  try{
    const [y,m] = key.split('-').map(Number);
    const sample = new Date();
    for(let i=0;i<400;i++){
      const dt = new Date(sample.getTime() - i*86400000);
      const fmt = new Intl.DateTimeFormat('en-US-u-ca-persian',{year:'numeric',month:'numeric'});
      const p = fmt.formatToParts(dt);
      if(parseInt(p.find(x=>x.type==='year').value,10)===y && parseInt(p.find(x=>x.type==='month').value,10)===m){
        return new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'long'}).format(dt);
      }
    }
  }catch(e){}
  return key;
}

function runMonthlyReport(mode){
  if(!currentEmployee){showStatus('ابتدا مشخصات را ثبت کنید','error');return;}
  const records=JSON.parse(localStorage.getItem('attendanceRecords')||'[]');
  if(!records.length){showStatus('سابقه‌ای برای محاسبه وجود ندارد','error');return;}
  const start = mode==='period' ? periodStart21() : null;
  const now = new Date();
  function inPeriod(r){
    if(mode!=='period') return true;
    let ts = r.timestamp;
    if(typeof ts === 'string') ts = Date.parse(ts);
    if(typeof ts !== 'number' || isNaN(ts)) return true;
    return ts >= start.getTime() && ts <= now.getTime();
  }
  function isMine(r){
    return String(r.employeeId)===String(currentEmployee.id) || r.name===currentEmployee.fullName;
  }
  const mine=records.filter(r=>{
    if(!isMine(r)) return false;
    if(r.type==='leave_hourly'||r.type==='leave_daily'||r.type==='mission') return false;
    return inPeriod(r);
  });
  const leaveRecs=records.filter(r=>{
    if(!isMine(r)) return false;
    if(r.type!=='leave_hourly' && r.type!=='leave_daily' && r.type!=='mission') return false;
    return inPeriod(r);
  });
  if(!mine.length){showStatus('در این بازه سابقه‌ای نیست','info');return;}

  const dayG={};
  mine.forEach(r=>{
    const k = r.shiftDate || r.date || 'unknown';
    if(!dayG[k]) dayG[k] = { ci:null, co:null, dow: getDow(r), shift: r.shift || 'day', isHoliday: false, ts: r.timestamp, leaves: [] };
    if(r.shift) dayG[k].shift = r.shift;
    if(r.isHoliday) dayG[k].isHoliday = true;
    let ts = r.timestamp;
    if(typeof ts === 'string') ts = Date.parse(ts);
    if(typeof ts === 'number' && !isNaN(ts)){
      if(!dayG[k].ts || ts < dayG[k].ts) dayG[k].ts = ts;
    }
    if(r.type==='checkin'){
      dayG[k].ci = getHM(r);
      if(typeof r.dow === 'number') dayG[k].dow = r.dow;
    } else if(r.type==='checkout'){
      dayG[k].co = getHM(r);
      if(typeof r.dow === 'number') dayG[k].dow = r.dow;
    }
  });
  leaveRecs.forEach(r=>{
    const k = r.shiftDate || r.date || 'unknown';
    if(!dayG[k]) return;
    if(!dayG[k].leaves) dayG[k].leaves = [];
    if(r.type==='leave_daily'){
      dayG[k].leaves.push({ type: 'leave_daily' });
    } else if(r.type==='leave_hourly' || r.type==='mission'){
      var sm = (Number(r.hour)||0)*60 + (Number(r.minute)||0);
      var em = (typeof r.endHour==='number' ? r.endHour : 0)*60 + (typeof r.endMinute==='number' ? r.endMinute : 0);
      if((!r.endHour && r.endHour!==0) && r.time && typeof r.time==='string'){
        try{
          var sep = r.time.indexOf('\u2013')>=0 ? '\u2013' : (r.time.indexOf('-')>=0 ? '-' : null);
          if(sep){
            var parts = r.time.split(sep);
            if(parts[1]){
              var emParts = parts[1].trim().replace(/[\u06F0-\u06F9]/g,function(d){return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d));}).split(':');
              em = (parseInt(emParts[0],10)||0)*60 + (parseInt(emParts[1],10)||0);
            }
          }
        }catch(e){}
      }
      dayG[k].leaves.push({ type: r.type, startMin: sm, endMin: em });
    }
  });

  if(mode === 'period'){
    let totalOt=0, totalDed=0, totalRaw=0;
    Object.values(dayG).forEach(x=>{
      const net = dayNetOTAndDeduction(x.ci, x.co, x.dow, x.shift, x.isHoliday, x.leaves);
      totalOt += net.ot;
      totalDed += net.deduction;
      totalRaw += (net.otRaw != null ? net.otRaw : net.ot);
    });
    totalOt = Math.round(totalOt);
    totalDed = Math.round(totalDed);
    totalRaw = Math.round(totalRaw);
    let monthName='';
    try{monthName=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{month:'long'}).format(start);}catch(e){monthName='';}
    const otText=formatOTMinutes(totalOt);
    const dedText=formatOTMinutes(totalDed);
    const rawText=formatOTMinutes(totalRaw);
    const msgOt='اضافه کار خالص «'+currentEmployee.fullName+'» از تاریخ ۲۱ '+monthName+' تا کنون برابر با '+otText+' است';
    const msgDed='کسر کار «'+currentEmployee.fullName+'» از تاریخ ۲۱ '+monthName+' تا کنون برابر با '+dedText+' است';
    const msgRaw='اضافه کار خام (قبل از کسر تأخیر): '+rawText;
    const box=document.getElementById('overtimeList'),content=document.getElementById('overtimeContent');
    content.innerHTML=
      '<div class="overtime-item"><span class="overtime-name">⏱️ اضافه کار خام</span><span class="overtime-hours">'+rawText+'</span></div>'+
      '<div class="overtime-item" style="margin-top:8px"><span class="overtime-name" style="color:#fda4af">📉 کسر کار (تأخیر)</span><span class="overtime-hours" style="background:linear-gradient(90deg,#f43f5e,#fb7185);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent">'+dedText+'</span></div>'+
      '<div class="overtime-item" style="margin-top:8px"><span class="overtime-name" style="color:#86efac">✓ اضافه کار خالص</span><span class="overtime-hours" style="background:linear-gradient(90deg,#22c55e,#4ade80);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent">'+otText+'</span></div>'+
      '<p style="margin-top:12px;font-size:12px;color:#94a3b8;line-height:1.7">خالص = خام منهای تأخیر. مرخصی و ماموریت از تأخیر کم می‌شوند. پنج‌شنبه، تعطیل رسمی و مرخصی روزانه کسر ندارند.</p>'+
      '<p style="margin-top:8px;font-size:13px;color:#fecaca;line-height:1.7">'+msgOt+'</p>'+
      '<p style="margin-top:8px;font-size:13px;color:#fda4af;line-height:1.7">'+msgDed+'</p>';
    box.style.display='block';
    showStatus('خام: '+rawText+' | کسر: '+dedText+' | خالص: '+otText,'success');
    sendToBale('⏱️ '+msgRaw+'\n⏱️ '+msgOt+'\n📉 '+msgDed);
    return;
  }

  const monthG={};
  Object.keys(dayG).forEach(dayKey=>{
    const x = dayG[dayKey];
    const mk = persianMonthKey(x.ts || Date.now());
    if(!monthG[mk]) monthG[mk] = { ot:0, ded:0, raw:0 };
    const net = dayNetOTAndDeduction(x.ci, x.co, x.dow, x.shift, x.isHoliday, x.leaves);
    monthG[mk].ot += net.ot;
    monthG[mk].ded += net.deduction;
    monthG[mk].raw += (net.otRaw != null ? net.otRaw : net.ot);
  });

  const keys = Object.keys(monthG).sort(function(a,b){
    const [ay,am]=a.split('-').map(Number);
    const [by,bm]=b.split('-').map(Number);
    return (ay-by) || (am-bm);
  });

  let grandOt=0, grandDed=0, grandRaw=0;
  let html = '';
  keys.forEach(function(mk){
    const m = monthG[mk];
    m.ot = Math.round(m.ot);
    m.ded = Math.round(m.ded);
    m.raw = Math.round(m.raw);
    grandOt += m.ot;
    grandDed += m.ded;
    grandRaw += m.raw;
    const label = persianMonthLabel(mk);
    html += '<div style="background:rgba(15,23,42,0.5);border:1px solid rgba(167,139,250,0.2);border-radius:14px;padding:12px;margin-bottom:10px">'+
      '<p style="font-weight:700;color:#e0e7ff;margin-bottom:8px">📅 '+label+'</p>'+
      '<div class="overtime-item"><span class="overtime-name">⏱️ اضافه کار خام</span><span class="overtime-hours">'+formatOTMinutes(m.raw)+'</span></div>'+
      '<div class="overtime-item"><span class="overtime-name" style="color:#fda4af">📉 کسر کار</span><span style="color:#fb7185;font-weight:700">'+formatOTMinutes(m.ded)+'</span></div>'+
      '<div class="overtime-item"><span class="overtime-name" style="color:#86efac">✓ اضافه کار خالص</span><span style="color:#4ade80;font-weight:700">'+formatOTMinutes(m.ot)+'</span></div>'+
      '</div>';
  });

  grandOt = Math.round(grandOt);
  grandDed = Math.round(grandDed);
  grandRaw = Math.round(grandRaw);
  const msg = 'گزارش همه ماه‌ها «'+currentEmployee.fullName+'»\n⏱️ خام: '+formatOTMinutes(grandRaw)+'\n✓ خالص: '+formatOTMinutes(grandOt)+'\n📉 کسر کار: '+formatOTMinutes(grandDed);
  html = '<div class="overtime-item" style="margin-bottom:8px"><span class="overtime-name">جمع خام اضافه‌کار</span><span class="overtime-hours">'+formatOTMinutes(grandRaw)+'</span></div>'+
    '<div class="overtime-item" style="margin-bottom:8px"><span class="overtime-name" style="color:#fda4af">جمع کسر کار</span><span style="color:#fb7185;font-weight:800">'+formatOTMinutes(grandDed)+'</span></div>'+
    '<div class="overtime-item" style="margin-bottom:14px"><span class="overtime-name" style="color:#86efac">جمع خالص اضافه‌کار</span><span style="color:#4ade80;font-weight:800">'+formatOTMinutes(grandOt)+'</span></div>'+
    '<p style="font-size:12px;color:#94a3b8;margin-bottom:12px;line-height:1.6">خالص = خام − تأخیر. مرخصی و ماموریت از تأخیر کم می‌شوند. مرخصی روزانه = بدون کسر کار.</p>'+
    html;

  const box=document.getElementById('overtimeList'),content=document.getElementById('overtimeContent');
  content.innerHTML = html;
  box.style.display='block';
  showStatus('خام: '+formatOTMinutes(grandRaw)+' | کسر: '+formatOTMinutes(grandDed)+' | خالص: '+formatOTMinutes(grandOt),'success');
  sendToBale('📊 '+msg);
}

function weekdayFaFromRec(r){
  var names = ['یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنج‌شنبه','جمعه','شنبه'];
  var d = (typeof r.dow === 'number') ? r.dow : null;
  if(d === null || d < 0 || d > 6){
    var ts = r.timestamp;
    if(typeof ts === 'string') ts = Date.parse(ts);
    if(typeof ts === 'number' && !isNaN(ts)) d = new Date(ts).getDay();
    else d = new Date().getDay();
  }
  return names[d] || '';
}

window.displayRecords = function displayRecords(){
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
    const dayName = weekdayFaFromRec(r);
    const holBit = r.isHoliday ? ' <span style="color:#fbbf24;font-weight:700">(تعطیل رسمی)</span>' : '';
    const dateLine = (r.shiftDate&&r.shiftDate!==r.date?r.shiftDate+' → ':'')+r.date;
    return '<div class="record-day-item" style="margin-bottom:10px">'
      +'<p class="day-name">'+tt+' — '+(r.name||'')+placeBit+'</p>'
      +'<p class="day-id">'+(r.personnelId||'')+'</p>'
      +'<p class="day-date"><span style="color:#a5b4fc;font-weight:600">'+dayName+'</span>'+holBit+' — '+dateLine+' — ساعت <b style="color:'+color+'">'+r.time+'</b></p>'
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
};

function bindReportButtons(){
  var btn = document.getElementById('calculateBtn');
  var all = document.getElementById('calculateAllBtn');
  if(btn){ btn.onclick = function(e){ if(e) e.preventDefault(); runMonthlyReport('period'); }; }
  if(all){ all.onclick = function(e){ if(e) e.preventDefault(); runMonthlyReport('all'); }; }
}
bindReportButtons();
setTimeout(bindReportButtons, 300);
setTimeout(bindReportButtons, 1000);
setTimeout(bindReportButtons, 2500);
if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', bindReportButtons);
}
try { if (typeof displayRecords === 'function') setTimeout(displayRecords, 400); } catch(e) {}
