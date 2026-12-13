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

function lateMinutes(checkinHM, dow, shift){
  if(!checkinHM) return 0;
  shift = shift || 'day';
  if(shift === 'night') return 0;
  if(dow === 4 || dow === 5) return 0;
  const startMin = checkinHM.h * 60 + checkinHM.m;
  const official = 7 * 60;
  const late = startMin - official;
  return late > 0 ? late : 0;
}

function dayNetOTAndDeduction(checkinHM, checkoutHM, dow, shift){
  const otRaw = overtimeMinutes(checkinHM, checkoutHM, dow, shift);
  const late = lateMinutes(checkinHM, dow, shift);
  if((shift||'day') === 'day' && dow === 4){
    return { ot: Math.max(0, Math.round(otRaw)), deduction: 0 };
  }
  const netOt = Math.max(0, otRaw - late);
  const netDed = Math.max(0, late - otRaw);
  return { ot: Math.round(netOt), deduction: Math.round(netDed) };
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
    const net = dayNetOTAndDeduction(x.ci, x.co, x.dow, x.shift);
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
    '<p style="margin-top:8px;font-size:11px;color:#94a3b8;line-height:1.6">ورود بعد از ۷ صبح از اضافه‌کار همان روز کم می‌شود. اگر اضافه‌کار نباشد، به‌عنوان کسر کار ثبت می‌شود. پنج‌شنبه کسر کار ندارد. آستانه: ۱۶:۳۰ (چهارشنبه ۱۵:۳۰).</p>';
  box.style.display='block';
  showStatus('اضافه کار: '+otText+' | کسر کار: '+dedText,'success');
  sendToBale('⏱️ '+msgOt+'\n📉 '+msgDed);
};
