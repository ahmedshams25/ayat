/* ==========================================================================
   المخزن — مصدر الحقيقة الوحيد لحالة التطبيق
   يتحمل: الترحيل من النسخة القديمة، الحفظ المحلي، السجل، الإحصاءات، الدمج السحابي.
   ========================================================================== */
(function () {
  'use strict';

  var KEY = 'ayat.state.v2';
  var LEGACY_KEY = 'quranVerses';
  var MAX_LOG = 4000;
  var MAX_TOMBSTONES = 800;

  var state = null;
  var listeners = new Set();

  var DEFAULT_SETTINGS = {
    theme: 'system',
    quranSize: 28,
    newPerDay: 10,
    sessionLimit: 40,
    order: 'due',
    recall: true
  };

  function uid() {
    return 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function emptyState() {
    return {
      version: 2,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      verses: [],
      log: [],
      tombstones: [],
      settings: Object.assign({}, DEFAULT_SETTINGS)
    };
  }

  function emit(source, detail) {
    listeners.forEach(function (fn) {
      try { fn(source, detail); } catch (e) { console.error(e); }
    });
  }

  /* ---------- التطبيع والترحيل ---------- */

  function guessSurah(value) {
    if (typeof value === 'number' && value > 0) return value;
    var text = String(value == null ? '' : value).trim();
    if (!text) return 0;
    if (/^\d+$/.test(text)) return Number(text);
    var found = window.QURAN_SURAHS.find(function (s) { return s.name === text; });
    return found ? found.number : 0;
  }

  function parseAyahNumbers(value) {
    var text = String(value == null ? '' : value);
    var range = text.match(/(\d+)\s*[-–—]\s*(\d+)/);
    if (range) return { from: Number(range[1]), to: Number(range[2]) };
    var single = text.match(/\d+/);
    if (single) return { from: Number(single[0]), to: Number(single[0]) };
    return { from: 0, to: 0 };
  }

  function normalizeReview(raw, fallbackDue) {
    if (!raw || typeof raw !== 'object') return window.SRS.newReview(fallbackDue || Date.now());
    var base = window.SRS.newReview(fallbackDue || Date.now());
    return {
      state: ['new', 'learning', 'review'].indexOf(raw.state) !== -1 ? raw.state : 'new',
      ease: typeof raw.ease === 'number' ? raw.ease : base.ease,
      interval: typeof raw.interval === 'number' ? raw.interval : 0,
      reps: raw.reps | 0,
      lapses: raw.lapses | 0,
      step: raw.step | 0,
      relearning: !!raw.relearning,
      due: typeof raw.due === 'number' ? raw.due : (fallbackDue || Date.now()),
      lastReviewed: typeof raw.lastReviewed === 'number' ? raw.lastReviewed : null,
      lastGrade: raw.lastGrade || null,
      history: Array.isArray(raw.history) ? raw.history.slice(-20) : []
    };
  }

  function normalizeVerse(raw) {
    var now = Date.now();
    var numbers = parseAyahNumbers(raw.numbers);
    var from = Number(raw.from != null ? raw.from : raw.ayahFrom);
    var to = Number(raw.to != null ? raw.to : raw.ayahTo);
    if (!from || isNaN(from)) from = numbers.from;
    if (!to || isNaN(to)) to = numbers.to || from;
    if (to < from) to = from;

    var review = normalizeReview(raw.review, now);
    if (!raw.review && raw.status === 'memorized') {
      review.state = 'review';
      review.interval = 1;
      review.reps = 1;
      review.ease = 2.5;
      review.due = now;
    }

    return {
      id: String(raw.id != null ? raw.id : uid()),
      surah: guessSurah(raw.surah != null ? raw.surah : raw.surahName),
      from: from | 0,
      to: to | 0,
      text: String(raw.text || '').trim(),
      label: String(raw.label != null ? raw.label : (raw.name || '')).trim(),
      notes: String(raw.notes || '').trim(),
      image: typeof raw.image === 'string' && raw.image ? raw.image : null,
      createdAt: raw.createdAt || now,
      updatedAt: raw.updatedAt || now,
      suspended: !!raw.suspended,
      review: review
    };
  }

  function sanitize(raw) {
    var base = emptyState();
    if (!raw || typeof raw !== 'object') return base;

    var verses = Array.isArray(raw.verses) ? raw.verses.map(normalizeVerse) : [];
    var seen = new Set();
    verses = verses.filter(function (v) {
      if (seen.has(v.id)) return false;
      seen.add(v.id);
      return true;
    });

    return {
      version: 2,
      createdAt: raw.createdAt || base.createdAt,
      updatedAt: raw.updatedAt || base.updatedAt,
      verses: verses,
      log: Array.isArray(raw.log) ? raw.log.slice(-MAX_LOG) : [],
      tombstones: Array.isArray(raw.tombstones) ? raw.tombstones.slice(-MAX_TOMBSTONES) : [],
      settings: Object.assign({}, DEFAULT_SETTINGS, raw.settings || {})
    };
  }

  function load() {
    try {
      var stored = localStorage.getItem(KEY);
      if (stored) {
        state = sanitize(JSON.parse(stored));
        return;
      }
    } catch (e) {
      console.warn('تعذر قراءة البيانات المحلية', e);
    }

    state = emptyState();

    try {
      var legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy) {
        var arr = JSON.parse(legacy);
        if (Array.isArray(arr) && arr.length) {
          state.verses = arr.map(normalizeVerse);
          localStorage.setItem(LEGACY_KEY + '.backup', legacy);
          persist();
        }
      }
    } catch (e) {
      console.warn('تعذر ترحيل البيانات القديمة', e);
    }
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      console.error(e);
      return false;
    }
  }

  function save(source) {
    state.updatedAt = Date.now();
    var ok = persist();
    if (!ok) {
      emit('error', new Error('امتلأت مساحة التخزين المحلي. احذف بعض الصور أو صدّر بياناتك.'));
      return false;
    }
    emit(source || 'local');
    return true;
  }

  /* ---------- الاستعلام ---------- */

  function getState() { return state; }

  function getVerse(id) {
    return state.verses.find(function (v) { return v.id === id; }) || null;
  }

  function countNewIntroduced(now) {
    var key = window.SRS.dayKey(now || Date.now());
    return state.log.filter(function (e) {
      return e.wasNew && window.SRS.dayKey(e.t) === key;
    }).length;
  }

  function stats(now) {
    now = now || Date.now();
    var dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);
    var start = dayStart.getTime();
    var end = start + window.SRS.DAY;

    var s = {
      total: state.verses.length,
      newCount: 0,
      learning: 0,
      review: 0,
      mastered: 0,
      suspended: 0,
      dueNow: 0,
      dueToday: 0,
      nextDue: null,
      reviewedToday: 0,
      newToday: 0,
      streak: 0,
      activity: [],
      forecast: [],
      totalReviews: state.log.length
    };

    state.verses.forEach(function (v) {
      if (v.suspended) { s.suspended++; return; }
      var r = v.review;
      if (r.state === 'new') s.newCount++;
      else if (r.state === 'learning') s.learning++;
      else {
        s.review++;
        if (window.SRS.isMastered(r)) s.mastered++;
      }
      if (r.state !== 'new' && r.due <= now) s.dueNow++;
      if (r.due < end) s.dueToday++;
      if (r.state !== 'new' && r.due > now && (s.nextDue === null || r.due < s.nextDue)) {
        s.nextDue = r.due;
      }
    });

    // نشاط آخر ٧ أيام + السلسلة
    var byDay = {};
    state.log.forEach(function (e) {
      var k = window.SRS.dayKey(e.t);
      byDay[k] = (byDay[k] || 0) + 1;
      if (e.t >= start && e.t < end) {
        s.reviewedToday++;
        if (e.wasNew) s.newToday++;
      }
    });

    for (var i = 6; i >= 0; i--) {
      var d = new Date(start - i * window.SRS.DAY);
      var key = window.SRS.dayKey(d.getTime());
      s.activity.push({ date: d.getTime(), key: key, count: byDay[key] || 0 });
    }

    var cursor = new Date(start);
    if (!byDay[window.SRS.dayKey(cursor.getTime())]) {
      cursor = new Date(start - window.SRS.DAY);
    }
    while (byDay[window.SRS.dayKey(cursor.getTime())]) {
      s.streak++;
      cursor = new Date(cursor.getTime() - window.SRS.DAY);
      if (s.streak > 3650) break;
    }

    // توقعات الأيام السبعة القادمة
    for (var j = 0; j < 7; j++) {
      var from = start + j * window.SRS.DAY;
      var to = from + window.SRS.DAY;
      var count = 0;
      state.verses.forEach(function (v) {
        if (v.suspended || v.review.state === 'new') return;
        var due = v.review.due;
        if (j === 0 ? due < to : (due >= from && due < to)) count++;
      });
      s.forecast.push({ date: from, count: count });
    }

    s.newAvailable = Math.max(0, (state.settings.newPerDay | 0) - s.newToday);
    s.ready = s.dueNow + Math.min(s.newAvailable, s.newCount);

    return s;
  }

  /** يبني قائمة معرّفات الآيات لجلسة مراجعة. */
  function buildQueue(now, opts) {
    now = now || Date.now();
    opts = opts || {};
    var settings = state.settings;

    var due = [];
    var fresh = [];

    state.verses.forEach(function (v) {
      if (v.suspended) return;
      if (v.review.state === 'new') {
        fresh.push(v);
      } else if (v.review.due <= now) {
        due.push(v);
      }
    });

    due.sort(function (a, b) { return a.review.due - b.review.due; });
    fresh.sort(function (a, b) {
      return (a.surah - b.surah) || (a.from - b.from) || (a.createdAt - b.createdAt);
    });

    var allowedNew = Math.max(0, (settings.newPerDay | 0) - countNewIntroduced(now));
    var queue = due.concat(fresh.slice(0, allowedNew));

    if (opts.early) {
      var upcoming = state.verses.filter(function (v) {
        return !v.suspended &&
          (v.review.state === 'review' || v.review.state === 'learning') &&
          v.review.due > now;
      }).sort(function (a, b) { return a.review.due - b.review.due; }).slice(0, 20);
      queue = queue.concat(upcoming);
    }

    var order = opts.order || settings.order;
    if (order === 'surah') {
      queue.sort(function (a, b) {
        return (a.surah - b.surah) || (a.from - b.from);
      });
    } else if (order === 'random') {
      for (var i = queue.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = queue[i]; queue[i] = queue[j]; queue[j] = tmp;
      }
    }

    var limit = settings.sessionLimit | 0;
    if (limit > 0) queue = queue.slice(0, limit);

    return queue.map(function (v) { return v.id; });
  }

  /* ---------- التعديل ---------- */

  function addVerse(data) {
    var now = Date.now();
    var verse = normalizeVerse(Object.assign({}, data, {
      id: uid(),
      createdAt: now,
      updatedAt: now,
      review: window.SRS.newReview(now)
    }));
    state.verses.push(verse);
    save();
    return verse;
  }

  function updateVerse(id, patch) {
    var verse = getVerse(id);
    if (!verse) return null;
    var merged = normalizeVerse(Object.assign({}, verse, patch, {
      id: verse.id,
      createdAt: verse.createdAt,
      updatedAt: Date.now(),
      review: verse.review
    }));
    Object.assign(verse, merged);
    save();
    return verse;
  }

  function deleteVerse(id) {
    var before = state.verses.length;
    state.verses = state.verses.filter(function (v) { return v.id !== id; });
    if (state.verses.length === before) return;
    state.tombstones.push({ id: id, t: Date.now() });
    if (state.tombstones.length > MAX_TOMBSTONES) {
      state.tombstones = state.tombstones.slice(-MAX_TOMBSTONES);
    }
    save();
  }

  function setSuspended(id, suspended) {
    var verse = getVerse(id);
    if (!verse) return;
    verse.suspended = !!suspended;
    verse.updatedAt = Date.now();
    save();
  }

  function gradeVerse(id, grade, now) {
    now = now || Date.now();
    var verse = getVerse(id);
    if (!verse) return null;
    var prev = verse.review;
    var wasNew = prev.state === 'new';
    var next = window.SRS.schedule(prev, grade, now);

    verse.review = next;
    verse.updatedAt = now;

    state.log.push({
      t: now,
      id: id,
      grade: grade,
      wasNew: wasNew,
      interval: next.interval
    });
    if (state.log.length > MAX_LOG) state.log = state.log.slice(-MAX_LOG);

    save();
    return { prev: prev, next: next, wasNew: wasNew, logLength: state.log.length };
  }

  function restoreReview(id, review, logLength) {
    var verse = getVerse(id);
    if (!verse) return;
    verse.review = normalizeReview(review);
    verse.updatedAt = Date.now();
    if (typeof logLength === 'number') state.log = state.log.slice(0, logLength);
    save();
  }

  function resetProgress(id) {
    var verse = getVerse(id);
    if (!verse) return;
    verse.review = window.SRS.newReview();
    verse.updatedAt = Date.now();
    save();
  }

  function resetAllProgress() {
    var now = Date.now();
    state.verses.forEach(function (v) {
      v.review = window.SRS.newReview(now);
      v.updatedAt = now;
    });
    state.log = [];
    save();
  }

  function clearAll() {
    state.verses = [];
    state.log = [];
    state.tombstones = [];
    save();
  }

  function setSettings(patch) {
    Object.assign(state.settings, patch);
    save();
  }

  /* ---------- التصدير والاستيراد والمزامنة ---------- */

  function exportData() {
    return {
      app: 'ayat',
      version: 2,
      exportedAt: new Date().toISOString(),
      verses: state.verses,
      log: state.log,
      tombstones: state.tombstones,
      settings: state.settings
    };
  }

  function importData(payload, opts) {
    opts = opts || {};
    if (!payload || !Array.isArray(payload.verses)) {
      throw new Error('ملف غير صالح: لا يحتوي على قائمة آيات.');
    }
    var next = sanitize(payload);
    if (opts.keepSettings) next.settings = state.settings;
    state = next;
    save('import');
    return state.verses.length;
  }

  /** دمج نسخة سحابية اعتمادًا على أحدث updatedAt لكل آية. */
  function mergeRemote(payload) {
    if (!payload || !Array.isArray(payload.verses)) return false;
    var changed = false;
    var byId = new Map();
    state.verses.forEach(function (v) { byId.set(v.id, v); });

    payload.verses.forEach(function (raw) {
      var remote = normalizeVerse(raw);
      var local = byId.get(remote.id);
      if (!local) {
        state.verses.push(remote);
        byId.set(remote.id, remote);
        changed = true;
      } else if ((remote.updatedAt || 0) > (local.updatedAt || 0)) {
        Object.assign(local, remote);
        changed = true;
      }
    });

    var known = new Set(state.tombstones.map(function (t) { return t.id; }));
    (payload.tombstones || []).forEach(function (t) {
      if (!t || !t.id) return;
      if (!known.has(t.id)) {
        state.tombstones.push({ id: String(t.id), t: t.t || Date.now() });
        known.add(t.id);
        changed = true;
      }
    });

    if (state.tombstones.length) {
      var removed = new Set();
      state.tombstones.forEach(function (t) {
        var verse = byId.get(t.id);
        if (verse && (verse.updatedAt || 0) <= t.t) removed.add(t.id);
      });
      if (removed.size) {
        state.verses = state.verses.filter(function (v) { return !removed.has(v.id); });
        changed = true;
      }
    }

    if (changed) save('remote');
    return changed;
  }

  function storageBytes() {
    try {
      return new Blob([JSON.stringify(state)]).size;
    } catch (e) {
      return JSON.stringify(state).length * 2;
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return function () { listeners.delete(fn); };
  }

  load();

  window.Store = {
    subscribe: subscribe,
    getState: getState,
    getVerse: getVerse,
    stats: stats,
    buildQueue: buildQueue,
    countNewIntroduced: countNewIntroduced,
    addVerse: addVerse,
    updateVerse: updateVerse,
    deleteVerse: deleteVerse,
    setSuspended: setSuspended,
    gradeVerse: gradeVerse,
    restoreReview: restoreReview,
    resetProgress: resetProgress,
    resetAllProgress: resetAllProgress,
    clearAll: clearAll,
    setSettings: setSettings,
    exportData: exportData,
    importData: importData,
    mergeRemote: mergeRemote,
    storageBytes: storageBytes
  };
})();
