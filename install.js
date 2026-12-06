// نصب PWA — اندروید: اولین ورود + آیکن مثل اپ واقعی
(function () {
  function isAndroid() {
    return /Android/i.test(navigator.userAgent);
  }
  function isStandalone() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches ||
      window.navigator.standalone === true ||
      document.referrer.includes('android-app://')
    );
  }

  let deferredInstallPrompt = null;

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredInstallPrompt = e;
    var hint = document.getElementById('installHint');
    if (hint) {
      hint.innerHTML = '✅ آماده نصب است — روی <b>نصب برنامه</b> بزنید تا مثل اپ اندروید روی گوشی نصب شود.';
    }
    var btn = document.getElementById('installAppBtn');
    if (btn) {
      btn.disabled = false;
      btn.classList.add('pulse-install');
    }
    if (isAndroid() && !isStandalone() && localStorage.getItem('skipInstall') !== '1' && localStorage.getItem('appInstalled') !== '1') {
      showInstallOverlay();
    }
  });

  window.addEventListener('appinstalled', function () {
    localStorage.setItem('appInstalled', '1');
    localStorage.removeItem('skipInstall');
    deferredInstallPrompt = null;
    hideInstallOverlay();
    try {
      showToast('🎉 برنامه نصب شد — از صفحه اصلی باز کنید');
    } catch (e) {}
  });

  function showInstallOverlay() {
    var el = document.getElementById('installOverlay');
    if (!el) return;
    el.classList.add('show');
    var root = document.getElementById('appRoot');
    if (root) root.style.visibility = 'hidden';
  }

  function hideInstallOverlay() {
    var el = document.getElementById('installOverlay');
    if (el) el.classList.remove('show');
    var root = document.getElementById('appRoot');
    if (root) root.style.visibility = '';
  }

  function showToast(msg) {
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText =
      'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:999999;background:linear-gradient(135deg,#6366f1,#ec4899,#f59e0b);color:#fff;padding:12px 20px;border-radius:16px;font-size:14px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,0.4);max-width:90%;text-align:center';
    document.body.appendChild(t);
    setTimeout(function () {
      t.remove();
    }, 4000);
  }

  function setupInstallUI() {
    if (isStandalone() || localStorage.getItem('appInstalled') === '1') {
      document.documentElement.classList.add('is-standalone');
      hideInstallOverlay();
      return;
    }

    var btn = document.getElementById('installAppBtn');
    var hint = document.getElementById('installHint');
    var skip = document.getElementById('skipInstallBtn');

    if (btn) {
      btn.addEventListener('click', async function () {
        btn.disabled = true;
        btn.textContent = 'در حال نصب...';
        try {
          if (deferredInstallPrompt) {
            deferredInstallPrompt.prompt();
            var choice = await deferredInstallPrompt.userChoice;
            if (choice && choice.outcome === 'accepted') {
              localStorage.setItem('appInstalled', '1');
              hideInstallOverlay();
              return;
            }
            if (hint) {
              hint.innerHTML = 'نصب لغو شد. دوباره «نصب برنامه» را بزنید یا از منوی کروم ⋮ گزینه Install app را انتخاب کنید.';
            }
          } else {
            if (hint) {
              hint.innerHTML =
                'پنجره خودکار هنوز آماده نیست.<br>' +
                '۱) منوی <b>⋮</b> بالای کروم<br>' +
                '۲) <b>Install app</b> یا <b>Add to Home screen</b><br>' +
                '۳) یا چند ثانیه صبر کنید و دوباره «نصب برنامه» را بزنید';
            }
          }
        } catch (err) {
          if (hint) {
            hint.textContent = 'از منوی کروم ⋮ → Install app استفاده کنید.';
          }
        }
        btn.disabled = false;
        btn.textContent = '📱 نصب برنامه';
      });
    }

    if (skip) {
      skip.addEventListener('click', function () {
        localStorage.setItem('skipInstall', '1');
        hideInstallOverlay();
      });
    }

    if (isAndroid() && !isStandalone() && localStorage.getItem('skipInstall') !== '1' && localStorage.getItem('appInstalled') !== '1') {
      showInstallOverlay();
    } else {
      hideInstallOverlay();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupInstallUI);
  } else {
    setupInstallUI();
  }
})();
