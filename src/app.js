/* ==========================================================================
   نقطة التشغيل — التوجيه، المظهر، ربط الوحدات
   ========================================================================== */
(function () {
  'use strict';

  var viewEl = document.getElementById('view');
  var current = null;
  var currentName = '';
  var media = window.matchMedia('(prefers-color-scheme: dark)');

  var ROUTES = {
    dashboard: { title: 'لوحة التحكم', sub: '' },
    review: { title: 'المراجعة', sub: 'نظام المراجعة المتباعدة' },
    library: { title: 'المكتبة', sub: 'كل الآيات المحفوظة' },
    settings: { title: 'الإعدادات', sub: 'تخصيص التطبيق وإدارة البيانات' }
  };

  var Ayat = window.Ayat = window.Ayat || { views: {} };

  function route() { return currentName; }

  function navigate(name) {
    if (!ROUTES[name]) name = 'dashboard';
    var target = '#/' + name;
    if (location.hash === target) renderRoute();
    else location.hash = target;
  }

  function renderRoute() {
    var hash = location.hash.replace(/^#\/?/, '').split('?')[0];
    var name = ROUTES[hash] ? hash : 'dashboard';

    if (current && current.destroy) {
      try { current.destroy(); } catch (e) { console.error(e); }
    }

    current = Ayat.views[name];
    currentName = name;
    viewEl.replaceChildren();
    current.render(viewEl);

    applyPageMeta(name);
    setActiveNav(name);
    updateChrome();
    window.scrollTo(0, 0);
  }

  function refresh() {
    if (!current) return;
    viewEl.replaceChildren();
    current.render(viewEl);
    updateChrome();
  }

  function applyPageMeta(name) {
    var meta = ROUTES[name];
    var sub = meta.sub;
    if (name === 'dashboard') {
      sub = new Date().toLocaleDateString('ar-EG', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      });
    }
    document.getElementById('pageTitle').textContent = meta.title;
    document.getElementById('pageSub').textContent = sub;
    document.title = meta.title + ' — آيات';
  }

  function setActiveNav(name) {
    document.querySelectorAll('.nav-item').forEach(function (item) {
      if (item.getAttribute('data-route') === name) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
  }

  function goReview(opts) {
    Ayat.views.review.startWith(opts || {});
    if (currentName === 'review') refresh();
    else navigate('review');
  }

  /* ---------- المظهر ---------- */

  function resolveTheme() {
    var setting = window.Store.getState().settings.theme;
    if (setting === 'system') return media.matches ? 'dark' : 'light';
    return setting;
  }

  function applyAppearance() {
    var theme = resolveTheme();
    document.documentElement.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#111310' : '#f5f3ec');

    var button = document.getElementById('themeBtn');
    button.replaceChildren(UI.icon(theme === 'dark' ? 'sun' : 'moon'));
    button.setAttribute('aria-label', theme === 'dark' ? 'التبديل إلى المظهر الفاتح' : 'التبديل إلى المظهر الداكن');

    document.documentElement.style.setProperty(
      '--quran-size',
      window.Store.getState().settings.quranSize + 'px'
    );
  }

  /* ---------- الشريط الجانبي ---------- */

  function updateChrome() {
    var stats = window.Store.stats();
    var badge = document.getElementById('navDue');
    if (stats.ready > 0) {
      badge.hidden = false;
      badge.textContent = stats.ready > 99 ? '99+' : String(stats.ready);
    } else {
      badge.hidden = true;
    }
    updateSyncUi();
  }

  function updateSyncUi() {
    var status = window.Cloud.status();
    var dot = document.getElementById('syncDot');
    var label = document.getElementById('accountLabel');
    var sub = document.getElementById('accountSub');

    dot.dataset.state = status.phase === 'synced' ? 'on'
      : status.phase === 'syncing' ? 'syncing'
      : status.phase === 'error' ? 'error' : 'off';

    if (status.email) {
      label.textContent = status.email.split('@')[0];
      if (status.phase === 'syncing') sub.textContent = 'جارٍ المزامنة…';
      else if (status.phase === 'error') sub.textContent = 'تعذرت المزامنة';
      else if (status.lastSync) {
        sub.textContent = 'متزامن · ' + new Date(status.lastSync).toLocaleTimeString('ar-EG', {
          hour: '2-digit', minute: '2-digit'
        });
      } else sub.textContent = 'متزامن';
    } else {
      label.textContent = 'غير متصل';
      sub.textContent = 'المزامنة اختيارية';
    }
  }

  /* ---------- الأحداث ---------- */

  document.getElementById('themeBtn').addEventListener('click', function () {
    window.Store.setSettings({ theme: resolveTheme() === 'dark' ? 'light' : 'dark' });
  });

  document.getElementById('addBtn').addEventListener('click', function () {
    window.VerseForm.open(null).then(function (saved) {
      if (!saved) return;
      UI.toast('تمت إضافة الآية.');
      refresh();
    });
  });

  document.getElementById('accountBtn').addEventListener('click', function () {
    window.AccountModal.open();
  });

  window.addEventListener('hashchange', renderRoute);

  window.Store.subscribe(function (source, detail) {
    if (source === 'error') {
      UI.toast((detail && detail.message) || 'تعذر حفظ البيانات.', 'error');
      return;
    }
    applyAppearance();
    updateChrome();
    if (source === 'remote' || source === 'import') refresh();
  });

  window.Cloud.subscribe(updateSyncUi);

  media.addEventListener('change', function () {
    if (window.Store.getState().settings.theme === 'system') applyAppearance();
  });

  /* ---------- الإقلاع ---------- */

  Ayat.navigate = navigate;
  Ayat.refresh = refresh;
  Ayat.updateChrome = updateChrome;
  Ayat.goReview = goReview;
  Ayat.route = route;

  UI.hydrateIcons(document);
  applyAppearance();

  if (!location.hash) location.replace('#/dashboard');
  renderRoute();

  window.Cloud.remember();
})();
