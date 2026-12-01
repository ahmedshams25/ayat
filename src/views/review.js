/* ==========================================================================
   جلسة المراجعة — القلب التفاعلي للتطبيق
   ========================================================================== */
(function () {
  'use strict';

  var el = UI.el;
  var session = null;

  var GRADE_META = {
    again: { label: 'أعد', tone: 'danger' },
    hard: { label: 'صعب', tone: 'warn' },
    good: { label: 'جيد', tone: 'accent' },
    easy: { label: 'سهل', tone: 'info' }
  };

  function startWith(opts) {
    opts = opts || {};
    var now = Date.now();
    var ids = opts.ids
      ? opts.ids.slice()
      : window.Store.buildQueue(now, { early: !!opts.early });

    session = {
      ids: ids,
      index: 0,
      revealed: false,
      hint: false,
      counts: { again: 0, hard: 0, good: 0, easy: 0 },
      startedAt: now,
      undo: null,
      repeats: {},
      skips: {},
      early: !!opts.early
    };
    return session;
  }

  function refText(verse) {
    var name = window.surahName(verse.surah);
    if (!verse.from) return 'سورة ' + name;
    if (verse.to && verse.to !== verse.from) {
      return 'سورة ' + name + ' · الآيات ' + verse.from + '–' + verse.to;
    }
    return 'سورة ' + name + ' · الآية ' + verse.from;
  }

  function render(root) {
    if (!session) startWith();
    root.replaceChildren();

    if (!session.ids.length) { renderEmpty(root); return; }
    if (session.index >= session.ids.length) { renderSummary(root); return; }
    renderCard(root);
  }

  function renderCard(root) {
    var verse = window.Store.getVerse(session.ids[session.index]);
    if (!verse) {
      session.index++;
      if (session.index >= session.ids.length) renderSummary(root);
      else renderCard(root);
      return;
    }

    var status = window.SRS.statusOf(verse);
    var progress = Math.round((session.index / session.ids.length) * 100);

    var head = el('div', { class: 'review-head' },
      el('div', null,
        el('div', { class: 'review-ref' }, refText(verse)),
        el('div', { class: 'review-sub' }, verse.label || (session.early ? 'مراجعة إضافية' : 'مراجعة مجدولة'))
      ),
      UI.badge(status.label, status.tone)
    );

    var body = el('div', { class: 'review-body' });
    var foot = el('div', { class: 'review-foot' });

    if (!session.revealed) {
      body.append(recallPrompt(verse));
      foot.append(toolsRow(false));
    } else {
      body.append.apply(body, revealedContent(verse));
      foot.append(gradesRow(verse), toolsRow(true));
    }

    root.append(
      el('div', { class: 'review-shell' },
        el('div', { class: 'review-top' },
          el('div', { class: 'review-progress' }, el('i', { style: { width: progress + '%' } })),
          el('span', { class: 'review-counter' },
            (session.index + 1) + ' من ' + session.ids.length)
        ),
        el('div', { class: 'review-card' }, head, body, foot)
      )
    );
  }

  function recallPrompt(verse) {
    var hintText = null;
    if (session.hint) {
      var words = verse.text.split(/\s+/).slice(0, 4).join(' ');
      hintText = words + ' …';
    }

    return el('div', { class: 'recall' },
      el('div', { class: 'recall-icon' }, UI.icon('eye')),
      el('h2', null, 'استرجع الآية من حفظك'),
      el('p', null, 'تلاها ذهنيًا، ثم اكشف النص وقايِم نفسك بصدق.'),
      hintText ? el('div', { class: 'quran-text', style: { fontSize: '22px', opacity: '.8' } }, hintText) : null,
      el('div', { class: 'reveal-row', style: { marginTop: '18px' } },
        el('button', {
          class: 'btn btn-primary btn-lg', type: 'button',
          onclick: reveal
        }, UI.icon('eye'), el('span', null, 'إظهار الآية')),
        !session.hint
          ? el('button', {
              class: 'btn btn-lg', type: 'button',
              onclick: function () { session.hint = true; window.Ayat.refresh(); }
            }, 'تلميح')
          : null
      )
    );
  }

  function revealedContent(verse) {
    var nodes = [
      el('p', { class: 'quran-text' }, verse.text)
    ];
    if (verse.notes) {
      nodes.push(el('div', { class: 'review-notes' }, verse.notes));
    }
    if (verse.image) {
      nodes.push(el('div', { class: 'review-image' }, el('img', {
        src: verse.image, alt: 'صورة الآية'
      })));
    }
    return nodes;
  }

  function gradesRow(verse) {
    var now = Date.now();
    var preview = window.SRS.preview(verse.review, now);
    var keys = ['1', '2', '3', '4'];

    return el('div', { class: 'grades' },
      window.SRS.GRADES.map(function (grade, index) {
        var meta = GRADE_META[grade];
        return el('button', {
          class: 'grade', type: 'button', 'data-grade': grade,
          onclick: function () { applyGrade(grade); }
        },
          el('b', null, meta.label),
          el('span', null, window.SRS.humanize(preview[grade])),
          el('kbd', null, keys[index])
        );
      })
    );
  }

  function toolsRow(revealed) {
    var canSkip = !revealed && session.ids.length > 1 && !session.skips[session.ids[session.index]];

    return el('div', { class: 'review-tools' },
      el('div', { class: 'inline-row' },
        el('button', {
          class: 'btn btn-sm btn-ghost', type: 'button',
          disabled: !session.undo,
          title: 'تراجع عن آخر تقييم',
          onclick: undo
        }, UI.icon('undo'), el('span', null, 'تراجع')),
        canSkip
          ? el('button', {
              class: 'btn btn-sm btn-ghost', type: 'button',
              onclick: skip
            }, 'لاحقًا')
          : null
      ),
      el('div', { class: 'inline-row' },
        revealed
          ? el('span', { class: 'kbd-hint' },
              el('kbd', null, '1'), ' ', el('kbd', null, '2'), ' ', el('kbd', null, '3'), ' ', el('kbd', null, '4'), ' للتقييم')
          : el('span', { class: 'kbd-hint' }, el('kbd', null, 'Space'), ' للكشف'),
        el('button', {
          class: 'btn btn-sm btn-ghost', type: 'button',
          onclick: function () {
            session.index = session.ids.length;
            window.Ayat.refresh();
          }
        }, 'إنهاء الجلسة')
      )
    );
  }

  function reveal() {
    if (!session) return;
    session.revealed = true;
    session.hint = false;
    window.Ayat.refresh();
  }

  function skip() {
    var id = session.ids[session.index];
    session.skips[id] = true;
    session.ids.push(id);
    session.index++;
    session.revealed = false;
    session.hint = false;
    window.Ayat.refresh();
  }

  function applyGrade(grade) {
    var id = session.ids[session.index];
    var now = Date.now();
    var result = window.Store.gradeVerse(id, grade, now);

    if (!result) {
      session.index++;
      window.Ayat.refresh();
      return;
    }

    session.counts[grade]++;

    var undoEntry = {
      id: id,
      review: result.prev,
      grade: grade,
      logLength: result.logLength - 1,
      pushed: false
    };

    var updated = window.Store.getVerse(id);
    if (updated && updated.review.state === 'learning') {
      var wait = updated.review.due - now;
      var repeats = session.repeats[id] || 0;
      if (wait <= 2.5 * 60 * 1000 && repeats < 2) {
        session.ids.push(id);
        session.repeats[id] = repeats + 1;
        undoEntry.pushed = true;
      }
    }

    session.undo = undoEntry;
    session.index++;
    session.revealed = false;
    session.hint = false;
    window.Ayat.refresh();
  }

  function undo() {
    if (!session || !session.undo) return;
    var entry = session.undo;

    window.Store.restoreReview(entry.id, entry.review, entry.logLength);
    session.counts[entry.grade] = Math.max(0, session.counts[entry.grade] - 1);
    if (entry.pushed && session.ids[session.ids.length - 1] === entry.id) {
      session.ids.pop();
      session.repeats[entry.id] = Math.max(0, (session.repeats[entry.id] || 1) - 1);
    }
    session.index = Math.max(0, session.index - 1);
    session.revealed = true;
    session.undo = null;
    window.Ayat.refresh();
  }

  function renderSummary(root) {
    var counts = session.counts;
    var total = counts.again + counts.hard + counts.good + counts.easy;
    var duration = Date.now() - session.startedAt;
    var good = counts.good + counts.easy;
    var accuracy = total ? Math.round((good / total) * 100) : 0;
    var stats = window.Store.stats();

    var again = window.Store.buildQueue(Date.now(), { early: true }).length > 0;

    root.append(
      el('div', { class: 'review-shell' },
        el('div', { class: 'review-card' },
          el('div', { class: 'review-body' },
            el('div', { class: 'summary' },
              el('div', { class: 'summary-icon' }, UI.icon('check')),
              el('h2', null, total ? 'أتممت الجلسة' : 'انتهت الجلسة'),
              el('p', null, total
                ? 'أجريت ' + total + ' مراجعة في ' + UI.formatDuration(duration) + '.'
                : 'لم تُقيَّم أي آية في هذه الجلسة.'),
              el('div', { class: 'summary-grid' },
                summaryStat(counts.again, 'أُعيدت'),
                summaryStat(counts.hard, 'صعبة'),
                summaryStat(counts.good, 'جيدة'),
                summaryStat(counts.easy, 'سهلة')
              ),
              el('p', { class: 'small muted' },
                total
                  ? 'نسبة الإتقان في الجلسة: ' + accuracy + '%.'
                  : 'لا بأس، ابدأ بجلسة قصيرة عندما تكون مستعدًا.'
              ),
              stats.nextDue
                ? el('p', { class: 'small muted', style: { marginTop: '4px' } },
                    'أقرب استحقاق قادم ' + window.SRS.dueText(stats.nextDue) + '.')
                : null,
              el('div', { class: 'summary-actions' },
                again
                  ? el('button', {
                      class: 'btn btn-primary', type: 'button',
                      onclick: function () { startWith(); window.Ayat.refresh(); }
                    }, UI.icon('repeat'), el('span', null, 'جلسة أخرى'))
                  : null,
                el('button', {
                  class: 'btn', type: 'button',
                  onclick: function () { window.Ayat.navigate('dashboard'); }
                }, 'لوحة التحكم'),
                el('button', {
                  class: 'btn btn-ghost', type: 'button',
                  onclick: function () { window.Ayat.navigate('library'); }
                }, 'المكتبة')
              )
            )
          )
        )
      )
    );
  }

  function summaryStat(value, label) {
    return el('div', { class: 'summary-stat' },
      el('b', null, String(value)),
      el('span', null, label)
    );
  }

  function renderEmpty(root) {
    var stats = window.Store.stats();
    var settings = window.Store.getState().settings;
    var newAvailable = Math.max(0, settings.newPerDay - stats.newToday);
    var title, message, action;

    if (!stats.total) {
      title = 'لا توجد آيات بعد';
      message = 'أضف أول آية، وسيبدأ التطبيق بجدولة مراجعتها تلقائيًا.';
      action = el('button', {
        class: 'btn btn-primary', type: 'button',
        onclick: function () {
          window.VerseForm.open(null).then(function (saved) {
            if (saved) window.Ayat.refresh();
          });
        }
      }, UI.icon('plus'), el('span', null, 'إضافة آية'));
    } else if (stats.newCount > 0 && newAvailable === 0 && stats.dueNow === 0) {
      title = 'أكملت حصة اليوم';
      message = 'وصلت إلى حد الآيات الجديدة (' + settings.newPerDay + '). يمكنك زيادته من الإعدادات أو العودة غدًا.';
      action = el('button', {
        class: 'btn', type: 'button',
        onclick: function () { window.Ayat.navigate('settings'); }
      }, UI.icon('sliders'), el('span', null, 'تعديل الإعدادات'));
    } else if (stats.review > 0 || stats.learning > 0) {
      title = 'لا شيء مستحق الآن';
      message = stats.nextDue
        ? 'أقرب آية مستحقة ' + window.SRS.dueText(stats.nextDue) + '. يمكنك مراجعة بعض الآيات مبكرًا.'
        : 'كل الآيات مجدولة في المستقبل.';
      action = el('button', {
        class: 'btn btn-primary', type: 'button',
        onclick: function () { startWith({ early: true }); window.Ayat.refresh(); }
      }, UI.icon('repeat'), el('span', null, 'مراجعة إضافية'));
    } else {
      title = 'لا توجد آيات جاهزة للمراجعة';
      message = 'أضف آيات جديدة إلى مكتبتك لتبدأ.';
      action = el('button', {
        class: 'btn btn-primary', type: 'button',
        onclick: function () {
          window.VerseForm.open(null).then(function (saved) {
            if (saved) window.Ayat.refresh();
          });
        }
      }, UI.icon('plus'), el('span', null, 'إضافة آية'));
    }

    root.append(
      el('div', { class: 'review-shell' },
        el('div', { class: 'review-card' },
          el('div', { class: 'review-body' },
            el('div', { class: 'summary' },
              el('div', { class: 'summary-icon' }, UI.icon('check')),
              el('h2', null, title),
              el('p', null, message),
              el('div', { class: 'summary-actions' }, action)
            )
          )
        )
      )
    );
  }

  function destroy() {
    if (session && session.index >= session.ids.length) session = null;
  }

  document.addEventListener('keydown', function (e) {
    if (!session || !window.Ayat || window.Ayat.route() !== 'review') return;
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;

    if (e.key === ' ' || e.key === 'Enter') {
      if (!session.revealed && session.index < session.ids.length) {
        e.preventDefault();
        reveal();
      }
      return;
    }

    if (session.revealed && ['1', '2', '3', '4'].indexOf(e.key) !== -1) {
      e.preventDefault();
      applyGrade(window.SRS.GRADES[Number(e.key) - 1]);
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undo();
    }
  });

  window.Ayat = window.Ayat || { views: {} };
  window.Ayat.views.review = {
    render: render,
    destroy: destroy,
    startWith: startWith,
    reset: function () { session = null; }
  };
})();
