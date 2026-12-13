/* v32-deduction bootstrap parts */
(async function(){
  try {
    const [a,b] = await Promise.all([
      fetch('./app-part1.js?v=32').then(r=>r.text()),
      fetch('./app-part2.js?v=32').then(r=>r.text())
    ]);
    const s = document.createElement('script');
    s.textContent = a + b;
    document.head.appendChild(s);
  } catch (e) {
    console.error(e);
    const el = document.getElementById('statusMessage');
    if (el) el.innerHTML = '<div class="status-message status-error">خطا در بارگذاری — رفرش کنید</div>';
  }
})();
