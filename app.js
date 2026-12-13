/* v32-deduction — bootstrap */
(async function () {
  try {
    const n = 8;
    const parts = [];
    for (let i = 0; i < n; i++) {
      const r = await fetch('./core_b64_' + i + '.txt?v=32');
      if (!r.ok) throw new Error('chunk ' + i);
      parts.push(await r.text());
    }
    const bin = atob(parts.join(''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const code = new TextDecoder('utf-8').decode(bytes);
    const s1 = document.createElement('script');
    s1.textContent = code;
    document.head.appendChild(s1);
    await new Promise(function (res, rej) {
      const s2 = document.createElement('script');
      s2.src = './app-ot.js?v=32';
      s2.onload = res;
      s2.onerror = rej;
      document.head.appendChild(s2);
    });
  } catch (e) {
    console.error('bootstrap fail', e);
    const el = document.getElementById('statusMessage');
    if (el) el.innerHTML = '<div class="status-message status-error">خطا در بارگذاری برنامه — صفحه را رفرش کنید</div>';
  }
})();
