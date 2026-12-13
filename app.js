/* v32-deduction — loader */
(function(){
  function load(src){
    return new Promise(function(resolve, reject){
      var s=document.createElement('script');
      s.src=src;
      s.onload=resolve;
      s.onerror=function(){ reject(new Error('fail '+src)); };
      document.head.appendChild(s);
    });
  }
  // اگر از قبل در index لود نشده باشند
  if (typeof overtimeMinutes !== 'function' || typeof dayNetOTAndDeduction !== 'function') {
    load('./app-core.js').then(function(){ return load('./app-ot.js'); }).catch(function(e){ console.error(e); });
  }
})();
