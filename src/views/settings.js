/* ==========================================================================
   الإعدادات — المظهر، المراجعة، البيانات، الحساب
   ========================================================================== */
(function () {
  'use strict';

  var el = UI.el;
  var accountCleanup = null;

  function render(root) {
    if (accountCleanup) { accountCleanup(); accountCleanup = null; }

    var settings = window.Store.getState().settings;

    var themeSelect = el('select', {
      class: 'select-field', 'aria-label': 'المظهر',
      onchange: function (e) { window.Store.setSettings({ theme: e.target.value }); }
    }, [
      ['system', 'حسب النظام'], ['light', 'فاتح'], ['dark', 'داكن']
    ].map(function (pair) {
      return el('option', { value: pair[0], selected: settings.theme === pair[0] }, pair[1]);
    }));

    var sizeValue = el('span', { class: 'small mono-num', style: { minWidth: '34px', textAlign: 'center' } },
      settings.quranSize + 'px');

    var sizeRange = el('input', {
      type: 'range', min: '22', max: '40', step: '1', value: String(settings.quranSize),
      'aria-label': 'حجم خط المصحف',
      oninput: function (e) {
        sizeValue.textContent = e.target.value + 'px';
        document.documentElement.style.setProperty('--quran-size', e.target.value + 'px');
      },
      onchange: function (e) {
        window.Store.setSettings({ quranSize: Number(e.target.value) });
      }
    });

    var newPerDay = el('input', {
      class: 'input', type: 'number', min: '0', max: '100', value: String(settings.newPerDay),
      'aria-label': 'عدد الآيات الجديدة يوميًا',
      onchange: function (e) {
        var value = Math.max(0, Math.min(100, Number(e.target.value) || 0));
        e.target.value = String(value);
        window.Store.setSettings({ newPerDay: value });
      }
    });

    var sessionLimit = el('input', {
      class: 'input', type: 'number', min: '5', max: '200', value: String(settings.sessionLimit),
      'aria-label': 'الحد الأقصى لطول الجلسة',
      onchange: function (e) {
        var value = Math.max(5, Math.min(200, Number(e.target.value) || 40));
        e.target.value = String(value);
        window.Store.setSettings({ sessionLimit: value });
      }
    });

    var orderSelect = el('select', {
      class: 'select-field', 'aria-label': 'ترتيب المراجعة',
      onchange: function (e) { window.Store.setSettings({ order: e.target.value }); }
    }, [
      ['due', 'الأقرب استحقاقًا'], ['surah', 'ترتيب المصحف'], ['random', 'عشوائي']
    ].map(function (pair) {
      return el('option', { value: pair[0], selected: settings.order === pair[0] }, pair[1]);
    }));

    var recallToggle = el('input', {
      type: 'checkbox', checked: settings.recall,
      'aria-label': 'إخفاء النص قبل المراجعة',
      onchange: function (e) { window.Store.setSettings({ recall: e.target.checked }); }
    });

    var storageText = UI.formatBytes(window.Store.storageBytes());

    var fileInput = el('input', {
      type: 'file', accept: 'application/json,.json',
      style: { display: 'none' },
      onchange: function (e) {
        var file = e.target.files && e.target.files[0];
        if (file) importFile(file);
        e.target.value = '';
      }
    });

    var account = window.AccountModal.panel();
    accountCleanup = account.destroy;

    root.replaceChildren(
      el('div', { class: 'settings-stack' },

        section('المظهر', [
          row('المظهر', 'فاتح، داكن، أو حسب إعداد الجهاز.', themeSelect),
          row('حجم خط المصحف', 'يؤثر على نص الآيات في المراجعة والمكتبة.',
            el('div', { class: 'range-wrap' }, sizeRange, sizeValue))
        ]),

        section('المراجعة', [
          row('آيات جديدة يوميًا', 'حد أعلى للآيات الجديدة التي تدخل جلسة اليوم.', newPerDay),
          row('الحد الأقصى للجلسة', 'عدد الآيات التي قد تظهر في الجلسة الواحدة.', sessionLimit),
          row('ترتيب المراجعة', 'كيف تُرتّب الآيات داخل الجلسة.', orderSelect),
          row('إخفاء النص قبل المراجعة', 'يعرض المرجع فقط، ثم تكشف النص لتقييم نفسك.', recallToggle)
        ]),

        section('البيانات', [
          row('حجم البيانات', 'تقديري، ويشمل الصور المرفقة.', el('span', { class: 'small mono-num muted' }, storageText)),
          row('تصدير نسخة احتياطية', 'ملف JSON يحتوي الآيات وسجل المراجعة والإعدادات.',
            el('button', {
              class: 'btn btn-sm', type: 'button',
              onclick: exportData
            }, UI.icon('download'), el('span', null, 'تصدير'))),
          row('استيراد نسخة احتياطية', 'سيستبدل هذا بياناتك الحالية بالنسخة المختارة.',
            el('div', { class: 'inline-row' },
              fileInput,
              el('button', {
                class: 'btn btn-sm', type: 'button',
                onclick: function () { fileInput.click(); }
              }, UI.icon('upload'), el('span', null, 'استيراد')))),
          row('إعادة ضبط التقدم', 'تعود كل الآيات إلى حالة "جديدة" مع حذف سجل المراجعة.',
            el('button', {
              class: 'btn btn-sm btn-danger', type: 'button',
              onclick: resetProgress
            }, 'إعادة الضبط')),
          row('حذف كل البيانات', 'حذف جميع الآيات والسجل من هذا الجهاز.',
            el('button', {
              class: 'btn btn-sm btn-danger', type: 'button',
              onclick: deleteAll
            }, UI.icon('trash'), el('span', null, 'حذف الكل')))
        ]),

        account.node,

        section('كيف يعمل نظام المراجعة', [
          el('div', { class: 'card-body', style: { paddingTop: '14px' } },
            el('ol', { class: 'small', style: { paddingInlineStart: '18px', lineHeight: '2', color: 'var(--ink-2)' } },
              el('li', null, 'كل آية جديدة تدخل جلسة اليوم حتى تصل إلى حد الآيات الجديدة.'),
              el('li', null, 'تقييمك بعد الكشف يحدد موعد المراجعة القادم: «أعد» تعيدها لخطوات قصيرة، و«سهل» تباعدها أكثر.'),
              el('li', null, 'الفاصل الزمني يتضاعف تدريجيًا كلما نجحت في المراجعة، وتُعدّ الآية متقنة عند وصول الفاصل إلى ٢١ يومًا.'),
              el('li', null, 'الآيات المتعثرة تعود تلقائيًا لخطوات التعلم القصيرة قبل أن تُجدول من جديد.')
            )
          )
        ])
      )
    );
  }

  function section(title, rows) {
    return el('section', { class: 'card' },
      el('div', { class: 'card-head' }, el('h3', null, title)),
      rows
    );
  }

  function row(title, description, control) {
    return el('div', { class: 'setting-row' },
      el('div', { class: 'setting-text' },
        el('b', null, title),
        el('small', null, description)
      ),
      el('div', { class: 'setting-control' }, control)
    );
  }

  function exportData() {
    var payload = window.Store.exportData();
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'ayat-backup-' + window.SRS.dayKey(Date.now()) + '.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    UI.toast('تم تصدير نسخة احتياطية.');
  }

  function importFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var payload;
      try {
        payload = JSON.parse(String(reader.result));
      } catch (e) {
        UI.toast('الملف ليس ملف JSON صالحًا.', 'error');
        return;
      }
      if (!payload || !Array.isArray(payload.verses)) {
        UI.toast('الملف لا يحتوي على بيانات آيات.', 'error');
        return;
      }

      UI.confirmDialog({
        title: 'استيراد نسخة احتياطية',
        message: 'سيتم استبدال ' + window.Store.getState().verses.length +
          ' آية حالية بـ ' + payload.verses.length + ' آية من الملف. هل تريد المتابعة؟',
        confirmLabel: 'استيراد واستبدال'
      }).then(function (ok) {
        if (!ok) return;
        try {
          window.Store.importData(payload, { keepSettings: true });
          UI.toast('تم استيراد ' + payload.verses.length + ' آية.');
        } catch (error) {
          UI.toast(error.message, 'error');
        }
      });
    };
    reader.onerror = function () { UI.toast('تعذر قراءة الملف.', 'error'); };
    reader.readAsText(file);
  }

  function resetProgress() {
    UI.confirmDialog({
      title: 'إعادة ضبط التقدم',
      message: 'ستعود جميع الآيات إلى حالة "جديدة" ويُحذف سجل المراجعة. لن تُحذف الآيات نفسها.',
      confirmLabel: 'إعادة الضبط',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      window.Store.resetAllProgress();
      UI.toast('تمت إعادة ضبط تقدم المراجعة.');
      window.Ayat.refresh();
    });
  }

  function deleteAll() {
    UI.confirmDialog({
      title: 'حذف كل البيانات',
      message: 'سيتم حذف جميع الآيات وسجل المراجعة نهائيًا من هذا الجهاز. صدّر نسخة احتياطية أولًا إن أردت.',
      confirmLabel: 'حذف نهائي',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      window.Store.clearAll();
      UI.toast('تم حذف جميع البيانات.');
      window.Ayat.navigate('dashboard');
    });
  }

  function destroy() {
    if (accountCleanup) { accountCleanup(); accountCleanup = null; }
  }

  window.Ayat = window.Ayat || { views: {} };
  window.Ayat.views.settings = { render: render, destroy: destroy };
})();
