/* v33: monthly reports + official holiday like Thursday */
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

function lateMinutes(checkinHM, dow, shift, isHoliday){
  if(!checkinHM) return 0;
  if(isHoliday) return 0;
  shift = shift || 'day';
  if(shift === 'night') return 0;
  if(dow === 4 || dow === 5) return 0;
  const startMin = checkinHM.h * 60 + checkinHM.m;
  const official = 7 * 60;
  const late = startMin - official;
  return late > 0 ? late : 0;
}

function dayNetOTAndDeduction(checkinHM, checkoutHM, dow, shift, isHoliday){
  const otRaw = overtimeMinutes(checkinHM, checkoutHM, dow, shift, isHoliday);
  const late = lateMinutes(checkinHM, dow, shift, isHoliday);
  if(isHoliday || ((shift||'day') === 'day' && dow === 4)){
    return { ot: Math.max(0, Math.round(otRaw)), deduction: 0 };
  }
  const netOt = Math.max(0, otRaw - late);
  const netDed = Math.max(0, late - otRaw);
  return { ot: Math.round(netOt), deduction: Math.round(netDed) };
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
    if(!g[k]) g[k] = { ci:null, co:null, dow: getDow(r), shift: r.shift || 'day', isHoliday: false };
    if(r.shift) g[k].shift = r.shift;
    if(r.isHoliday) g[k].isHoliday = true;
    if(r.type==='checkin'){
      g[k].ci = getHM(r);
      if(typeof r.dow === 'number') g[k].dow = r.dow;
    } else if(r.type==='checkout'){
      g[k].co = getHM(r);
      if(typeof r.dow === 'number') g[k].dow = r.dow;
    }
  });

  let totalOt=0, totalDed=0;
  Object.values(g).forEach(x=>{
    const net = dayNetOTAndDeduction(x.ci, x.co, x.dow, x.shift, x.isHoliday);
    totalOt += net.ot;
    totalDed += net.deduction;
  });
  totalOt = Math.round(totalOt);
  totalDed = Math.round(totalDed);

  let monthName='';
  try{monthName=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{month:'long'}).format(start);}catch(e){monthName='';}
  const otText=formatOTMinutes(totalOt);
  const dedText=formatOTMinutes(totalDed);
  const msgOt='اضافه کار «'+currentEmployee.fullName+'» از تاریخ ۲۱ '+monthName+' تا کنون برابر با '+otText+' است';
  const msgDed='کسر کار «'+currentEmployee.fullName+'» از تاریخ ۲۱ '+monthName+' تا کنون برابر با '+dedText+' است';
  const box=document.getElementById('overtimeList'),content=document.getElementById('overtimeContent');
  content.innerHTML=
    '<div class="overtime-item"><span class="overtime-name">⏱️ اضافه کار</span><span class="overtime-hours">'+otText+'</span></div>'+
    '<div class="overtime-item" style="margin-top:8px"><span class="overtime-name" style="color:#fda4af">📉 کسر کار</span><span class="overtime-hours" style="background:linear-gradient(90deg,#f43f5e,#fb7185);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent">'+dedText+'</span></div>'+
    '<p style="margin-top:12px;font-size:13px;color:#fecaca;line-height:1.7">'+msgOt+'</p>'+
    '<p style="margin-top:8px;font-size:13px;color:#fda4af;line-height:1.7">'+msgDed+'</p>'+
    '<p style="margin-top:8px;font-size:11px;color:#94a3b8;line-height:1.6">تعطیل رسمی و پنج‌شنبه: کل حضور اضافه‌کار است و کسر کار ندارد. ورود بعد از ۷ صبح در روز عادی از اضافه‌کار همان روز کم می‌شود.</p>';
  box.style.display='block';
  showStatus('اضافه کار: '+otText+' | کسر کار: '+dedText,'success');
  sendToBale('⏱️ '+msgOt+'\n📉 '+msgDed);
};
