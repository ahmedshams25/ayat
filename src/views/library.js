/* ==========================================================================
   المكتبة — تصفح الآيات والبحث فيها وإدارتها
   ========================================================================== */
(function () {
  'use strict';

  var el = UI.el;
  var filters = { q: '', status: 'all', surah: 'all', sort: 'surah' };
  var listNode = null;

  function norm(text) {
    return String(text == null ? '' : text)
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[ٱأإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .toLowerCase();
  }

  function refText(verse) {
    var name = window.surahName(verse.surah);
    if (!verse.from) return 'سورة ' + name;
    if (verse.to && verse.to !== verse.from) {
      return 'سورة ' + name + ' · ' + verse.from + '–' + verse.to;
    }
    return 'سورة ' + name + ' · ' + verse.from;
  }

  function render(root) {
    root.replaceChildren();

    var search = el('input', {
      type: 'search', placeholder: 'ابحث في النص أو السورة أو العنوان…',
      value: filters.q,
      'aria-label': 'بحث',
      oninput: function (e) { filters.q = e.target.value; updateList(); }
    });

    var statusSelect = el('select', {
      class: 'select', 'aria-label': 'تصفية بالحالة',
      onchange: function (e) { filters.status = e.target.value; updateList(); }
    }, [
      ['all', 'كل الحالات'], ['due', 'مستحقة الآن'], ['new', 'جديدة'],
      ['learning', 'قيد التعلم'], ['review', 'مراجعة'], ['mastered', 'متقنة'],
      ['suspended', 'موقوفة']
    ].map(function (pair) {
      return el('option', { value: pair[0], selected: filters.status === pair[0] }, pair[1]);
    }));

    var surahSelect = el('select', {
      class: 'select', 'aria-label': 'تصفية بالسورة',
      onchange: function (e) { filters.surah = e.target.value; updateList(); }
    }, [
      el('option', { value: 'all' }, 'كل السور')
    ].concat(window.QURAN_SURAHS.map(function (s) {
      return el('option', {
        value: String(s.number),
        selected: filters.surah === String(s.number)
      }, s.number + ' — ' + s.name);
    })));

    var sortSelect = el('select', {
      class: 'select', 'aria-label': 'الترتيب',
      onchange: function (e) { filters.sort = e.target.value; updateList(); }
    }, [
      ['surah', 'ترتيب المصحف'], ['due', 'الأقرب استحقاقًا'], ['recent', 'الأحدث إضافة']
    ].map(function (pair) {
      return el('option', { value: pair[0], selected: filters.sort === pair[0] }, pair[1]);
    }));

    listNode = el('div', { class: 'list' });

    root.append(
      UI.pageHead(
        'المكتبة',
        window.Store.getState().verses.length + ' آية محفوظة',
        el('button', {
          class: 'btn', type: 'button',
          onclick: function () { openForm(); }
        }, UI.icon('plus'), el('span', null, 'إضافة آية'))
      ),
      el('div', { class: 'toolbar' },
        el('div', { class: 'search-field' }, UI.icon('search'), search),
        statusSelect, surahSelect, sortSelect
      ),
      listNode
    );

    updateList();
  }

  function updateList() {
    if (!listNode) return;
    var now = Date.now();
    var all = window.Store.getState().verses;
    var list = all.slice();
    var query = norm(filters.q).trim();

    if (filters.surah !== 'all') {
      var surah = Number(filters.surah);
      list = list.filter(function (v) { return v.surah === surah; });
    }

    if (filters.status !== 'all') {
      if (filters.status === 'due') {
        list = list.filter(function (v) {
          return !v.suspended && v.review.state !== 'new' && v.review.due <= now;
        });
      } else {
        list = list.filter(function (v) { return window.SRS.statusOf(v).key === filters.status; });
      }
    }

    if (query) {
      list = list.filter(function (v) {
        return norm(v.text).indexOf(query) !== -1 ||
          norm(v.label).indexOf(query) !== -1 ||
          norm(window.surahName(v.surah)).indexOf(query) !== -1 ||
          String(v.from).indexOf(query) !== -1;
      });
    }

    if (filters.sort === 'surah') {
      list.sort(function (a, b) { return (a.surah - b.surah) || (a.from - b.from); });
    } else if (filters.sort === 'due') {
      list.sort(function (a, b) {
        var aNew = a.review.state === 'new';
        var bNew = b.review.state === 'new';
        if (aNew !== bNew) return aNew ? 1 : -1;
        if (aNew) return (a.surah - b.surah) || (a.from - b.from);
        return a.review.due - b.review.due;
      });
    } else {
      list.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    }

    listNode.replaceChildren();

    if (!all.length) {
      listNode.append(UI.emptyState(
        'book',
        'المكتبة فارغة',
        'أضف أول آية لتبدأ. يمكنك جلب نصها مباشرة من المصحف.',
        el('button', {
          class: 'btn btn-primary', type: 'button',
          onclick: function () { openForm(); }
        }, UI.icon('plus'), el('span', null, 'إضافة آية'))
      ));
      return;
    }

    if (!list.length) {
      listNode.append(UI.emptyState(
        'search',
        'لا توجد نتائج',
        'جرّب كلمة أخرى أو أعد ضبط عوامل التصفية.',
        el('button', {
          class: 'btn', type: 'button',
          onclick: function () {
            filters = { q: '', status: 'all', surah: 'all', sort: 'surah' };
            window.Ayat.refresh();
          }
        }, 'إعادة الضبط')
      ));
      return;
    }

    list.forEach(function (verse) {
      listNode.append(row(verse, now));
    });
  }

  function row(verse, now) {
    var status = window.SRS.statusOf(verse);
    var preview = verse.text.length > 220 ? verse.text.slice(0, 220) + '…' : verse.text;

    var meta = [
      'الاستحقاق: ' + (verse.suspended ? 'موقوفة' : window.SRS.dueText(verse.review.due, now)),
      'الفاصل: ' + window.SRS.intervalText(verse.review.interval),
      'المراجعات: ' + verse.review.reps
    ];
    if (verse.review.lapses) meta.push('التعثرات: ' + verse.review.lapses);

    return el('article', { class: 'verse-row', 'data-suspended': String(verse.suspended) },
      el('div', null,
        el('div', { class: 'verse-row-head' },
          el('span', { class: 'verse-ref' }, refText(verse)),
          UI.badge(status.label, status.tone),
          verse.label ? el('span', { class: 'verse-label' }, verse.label) : null
        ),
        el('p', { class: 'verse-excerpt' }, preview),
        el('div', { class: 'verse-meta' }, meta.map(function (m) {
          return el('span', null, m);
        }))
      ),
      el('div', { class: 'verse-actions' },
        el('div', { class: 'row-actions' },
          iconButton('play', 'مراجعة الآن', function () {
            window.Ayat.goReview({ ids: [verse.id] });
          }),
          iconButton('edit', 'تعديل', function () { openForm(verse); }),
          iconButton(verse.suspended ? 'play' : 'pause',
            verse.suspended ? 'استئناف' : 'إيقاف مؤقت',
            function () {
              window.Store.setSuspended(verse.id, !verse.suspended);
              UI.toast(verse.suspended ? 'تم استئناف الآية.' : 'تم إيقاف الآية مؤقتًا.');
              updateList();
            }),
          iconButton('trash', 'حذف', function () { remove(verse); }, true)
        )
      )
    );
  }

  function iconButton(name, title, onClick, danger) {
    return el('button', {
      class: 'icon-btn sm', type: 'button', title: title, 'aria-label': title,
      style: danger ? { color: 'var(--danger)' } : null,
      onclick: onClick
    }, UI.icon(name));
  }

  function openForm(verse) {
    window.VerseForm.open(verse || null).then(function (saved) {
      if (!saved) return;
      UI.toast(verse ? 'تم تحديث الآية.' : 'تمت إضافة الآية.');
      updateList();
      window.Ayat.updateChrome();
    });
  }

  function remove(verse) {
    UI.confirmDialog({
      title: 'حذف الآية',
      message: 'سيتم حذف «' + refText(verse) + '» مع سجل مراجعتها. لا يمكن التراجع عن هذا الإجراء.',
      confirmLabel: 'حذف',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      window.Store.deleteVerse(verse.id);
      UI.toast('تم حذف الآية.');
      updateList();
    });
  }

  window.Ayat = window.Ayat || { views: {} };
  window.Ayat.views.library = { render: render };
})();
