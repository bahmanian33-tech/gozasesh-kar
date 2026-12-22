/* v37: leave covers late deduction */
(function(){
  var s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/gh/bahmanian33-tech/gozasesh-kar@d0391c8/app.js';
  s.onload = function(){
    var s2 = document.createElement('script');
    s2.src = './app-ot.js?v=37&t=' + Date.now();
    s2.onload = function(){ console.log('[ot] v37 leave-late loaded'); };
    s2.onerror = function(){ console.error('[ot] failed'); };
    document.head.appendChild(s2);
  };
  s.onerror = function(){
    var el = document.getElementById('statusMessage');
    if(el) el.innerHTML = '<div class="status-message status-error">خطا در بارگذاری هسته — اینترنت را چک کنید</div>';
  };
  document.head.appendChild(s);
})();
