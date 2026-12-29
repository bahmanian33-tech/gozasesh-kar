/* v38: mission covers late like leave */
(function(){
  var s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/gh/bahmanian33-tech/gozasesh-kar@d0391c8/app.js';
  s.onload = function(){
    var s2 = document.createElement('script');
    s2.src = './app-ot.js?v=38&t=' + Date.now();
    document.head.appendChild(s2);
  };
  s.onerror = function(){
    var el = document.getElementById('statusMessage');
    if(el) el.innerHTML = '<div class="status-message status-error">خطا در بارگذاری هسته</div>';
  };
  document.head.appendChild(s);
})();
