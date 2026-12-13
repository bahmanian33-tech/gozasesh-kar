function overtimeMinutes(checkinHM, checkoutHM, dow, shift){
  // شیفت روز: مثل قبل | شیفت شب: ورود زودتر از ۱۶ تا ۱۶ (با کسر ۱۳–۱۳:۴۵ اگر ورود قبل ۱۳)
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

  // —— شیفت روز ——
  if(!checkoutHM) return 0;
  const endMin = checkoutHM.h * 60 + checkoutHM.m;
  // پنج‌شنبه: کل حضور (کسر کار ندارد — جداگانه)
  if(dow === 4){
    if(!checkinHM){
      const start = 7*60;
      const end = Math.min(endMin, 17*60);
      return end > start ? end - start : 0;
    }
    const startMin = checkinHM.h * 60 + checkinHM.m;
    return endMin > startMin ? endMin - startMin : 0;
  }
  // شنبه تا سه‌شنبه: آستانه ۱۶:۳۰ | چهارشنبه: ۱۵:۳۰
  const thresh = (dow === 3) ? (15*60 + 30) : (16*60 + 30);
  const ot = endMin - thresh;
  return ot > 0 ? ot : 0;
}

/** تأخیر ورود بعد از ۷:۰۰ (دقیقه) — فقط شیفت روز؛ پنج‌شنبه و جمعه = ۰ */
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

/**
 * خالص اضافه‌کار و کسر کار یک روز:
 * تأخیر از اضافه‌کار همان روز کم می‌شود؛
 * اگر تأخیر بیشتر بود → کسر کار؛ اگر مساوی → هیچ‌کدام.
 * مثال: ورود ۷:۱۵ خروج ۱۶:۳۰ → کسر ۱۵ | ورود ۷:۱۵ خروج ۱۶:۴۵ → صفر و صفر
 */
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
    '<p style="margin-top:8px;font-size:11px;color:#94a3b8;line-height:1.6">ورود بعد از ۷ صبح از اضافه‌کار همان روز کم می‌شود. اگر اضافه‌کار نباشد، به‌عنوان کسر کار ثبت می‌شود. پنج‌شنبه کسر کار ندارد. آستانه خروج: ۱۶:۳۰ (چهارشنبه ۱۵:۳۰).</p>';
  box.style.display='block';
  showStatus('اضافه کار: '+otText+' | کسر کار: '+dedText,'success');
  sendToBale('⏱️ '+msgOt+'\n📉 '+msgDed);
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
