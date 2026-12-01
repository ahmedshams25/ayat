/* ==========================================================================
   لوحة التحكم
   ========================================================================== */
(function () {
  'use strict';

  var el = UI.el;
  var DAY_NAMES = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];
  var GRADE_LABELS = {
    again: { text: 'أُعيدت', tone: 'danger' },
    hard: { text: 'صعبة', tone: 'warn' },
    good: { text: 'جيدة', tone: 'accent' },
    easy: { text: 'سهلة', tone: 'info' }
  };

  function ago(ts) {
    var diff = Date.now() - ts;
    if (diff < 60 * 1000) return 'الآن';
    return 'قبل ' + window.SRS.humanize(diff);
  }

  function render(root) {
    var stats = window.Store.stats();
    var settings = window.Store.getState().settings;
    var newAvailable = Math.max(0, settings.newPerDay - stats.newToday);

    root.replaceChildren(
      hero(stats, newAvailable),
      statsGrid(stats),
      el('div', { class: 'grid-2' }, activityCard(stats), forecastCard(stats)),
      recentCard()
    );
  }

  function hero(stats, newAvailable) {
    var ready = stats.ready;
    var kicker, note, showEarly = false;

    if (!stats.total) {
      kicker = 'البداية';
      note = 'أضف أول آية لتبدأ رحلة الحفظ، وسيتولى التطبيق جدولة مراجعتها.';
    } else if (ready > 0) {
      kicker = 'جاهزة للمراجعة';
      var fresh = Math.min(newAvailable, stats.newCount);
      note = stats.dueNow > 0
        ? 'لديك ' + stats.dueNow + ' آية مستحقة' + (fresh ? ' و' + fresh + ' آية جديدة' : '') + ' في جلسة اليوم.'
        : 'لا مراجعات مستحقة، لكن لديك ' + fresh + ' آية جديدة للبدء اليوم.';
      showEarly = stats.review > 0;
    } else if (stats.learning > 0) {
      kicker = 'خطوات التعلم';
      note = 'لديك ' + stats.learning + (stats.learning > 1 ? ' آيات' : ' آية') + ' قيد التعلم. '
        + (stats.nextDue ? 'أقرب استحقاق ' + window.SRS.dueText(stats.nextDue) + '.' : 'ستظهر بعد قليل.');
      showEarly = true;
    } else {
      kicker = 'أنجزت مراجعة اليوم';
      note = stats.nextDue
        ? 'أقرب استحقاق ' + window.SRS.dueText(stats.nextDue) + '.'
        : (stats.newCount > 0
            ? 'أكملت حصة الآيات الجديدة اليوم. عد غدًا لمواصلة الحفظ.'
            : 'أضف آيات جديدة لمواصلة رحلتك.');
      showEarly = stats.review > 0;
    }

    return el('section', { class: 'hero' },
      el('div', null,
        el('span', { class: 'hero-kicker' }, UI.icon('clock'), kicker),
        el('div', { class: 'hero-count' },
          String(ready),
          el('small', null, ready > 1 ? 'آيات' : 'آية')
        ),
        el('p', { class: 'hero-note' }, note)
      ),
      el('div', { class: 'hero-actions' },
        el('button', {
          class: 'btn btn-primary btn-lg', type: 'button',
          onclick: function () {
            if (!stats.total) {
              window.VerseForm.open(null).then(function (saved) {
                if (saved) window.Ayat.refresh();
              });
              return;
            }
            window.Ayat.goReview();
          }
        }, UI.icon('play'), el('span', null, stats.total ? 'ابدأ المراجعة' : 'أضف آية')),
        showEarly
          ? el('button', {
              class: 'btn btn-lg', type: 'button',
              onclick: function () { window.Ayat.goReview({ early: true }); }
            }, UI.icon('repeat'), el('span', null, 'مراجعة إضافية'))
          : null
      )
    );
  }

  function statsGrid(stats) {
    var surahs = new Set();
    window.Store.getState().verses.forEach(function (v) {
      if (v.surah) surahs.add(v.surah);
    });

    return el('div', { class: 'stats-grid' },
      stat('إجمالي الآيات', stats.total, surahs.size + ' سورة'),
      stat('جديدة', stats.newCount, 'لم تبدأ بعد', 'accent'),
      stat('قيد التعلم', stats.learning, 'خطوات قصيرة', 'warn'),
      stat('متقنة', stats.mastered, 'فاصل ٢١ يومًا أو أكثر', 'ok')
    );
  }

  function stat(label, value, hint, tone) {
    return el('div', { class: 'stat', 'data-tone': tone || '' },
      el('span', { class: 'stat-label' }, label),
      el('span', { class: 'stat-value' }, String(value)),
      el('span', { class: 'stat-hint' }, hint)
    );
  }

  function activityCard(stats) {
    var max = Math.max.apply(null, stats.activity.map(function (a) { return a.count; }).concat([1]));
    var total = stats.activity.reduce(function (sum, a) { return sum + a.count; }, 0);
    var todayKey = window.SRS.dayKey(Date.now());

    var bars = el('div', { class: 'bars' },
      stats.activity.map(function (day) {
        var height = day.count ? Math.max(6, Math.round((day.count / max) * 100)) : 0;
        var date = new Date(day.date);
        return el('div', {
          class: 'bar-col',
          'data-today': String(day.key === todayKey),
          title: date.toLocaleDateString('ar-EG', { weekday: 'long' }) + ': ' + day.count + ' مراجعة'
        },
          el('div', { class: 'bar-track' },
            el('div', { class: 'bar', style: { height: height + '%' } })
          ),
          el('span', { class: 'bar-label' }, DAY_NAMES[date.getDay()])
        );
      })
    );

    return el('section', { class: 'card' },
      el('div', { class: 'card-head' },
        el('h3', null, 'النشاط'),
        el('span', null, total + ' مراجعة في آخر ٧ أيام')
      ),
      el('div', { class: 'card-body' }, bars)
    );
  }

  function forecastCard(stats) {
    var max = Math.max.apply(null, stats.forecast.map(function (f) { return f.count; }).concat([1]));
    var todayKey = window.SRS.dayKey(Date.now());

    var rows = stats.forecast.map(function (day, index) {
      var date = new Date(day.date);
      var key = window.SRS.dayKey(day.date);
      var label = index === 0 ? 'اليوم' : index === 1 ? 'غدًا'
        : date.toLocaleDateString('ar-EG', { weekday: 'long' });
      return el('div', { class: 'forecast-row', 'data-today': String(key === todayKey) },
        el('span', { class: 'day' }, label),
        el('div', { class: 'track' },
          el('div', { class: 'fill', style: { width: Math.round((day.count / max) * 100) + '%' } })
        ),
        el('span', { class: 'count' }, String(day.count))
      );
    });

    return el('section', { class: 'card' },
      el('div', { class: 'card-head' },
        el('h3', null, 'الاستحقاق القادم'),
        el('span', null, '٧ أيام')
      ),
      el('div', { class: 'card-body' }, el('div', { class: 'forecast' }, rows))
    );
  }

  function recentCard() {
    var log = window.Store.getState().log;
    var seen = new Set();
    var rows = [];

    for (var i = log.length - 1; i >= 0 && rows.length < 5; i--) {
      var entry = log[i];
      if (seen.has(entry.id)) continue;
      seen.add(entry.id);
      var verse = window.Store.getVerse(entry.id);
      if (!verse) continue;
      var grade = GRADE_LABELS[entry.grade] || GRADE_LABELS.good;
      rows.push(el('div', { class: 'recent-row' },
        el('div', null,
          el('div', { class: 'recent-ref' }, refText(verse)),
          el('div', { class: 'recent-meta' }, ago(entry.t))
        ),
        UI.badge(grade.text, grade.tone)
      ));
    }

    return el('section', { class: 'card' },
      el('div', { class: 'card-head' },
        el('h3', null, 'آخر ما راجعته'),
        el('span', null, rows.length ? 'آخر ' + rows.length + ' آية' : '')
      ),
      rows.length
        ? el('div', { class: 'recent' }, rows)
        : el('div', { class: 'card-body small muted' }, 'لم تراجع أي آية بعد. ابدأ جلستك الأولى.')
    );
  }

  function refText(verse) {
    var name = window.surahName(verse.surah);
    if (!verse.from) return 'سورة ' + name;
    if (verse.to && verse.to !== verse.from) {
      return 'سورة ' + name + ' · ' + verse.from + '–' + verse.to;
    }
    return 'سورة ' + name + ' · ' + verse.from;
  }

  window.Ayat = window.Ayat || { views: {} };
  window.Ayat.views.dashboard = { render: render };
})();
