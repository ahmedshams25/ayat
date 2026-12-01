/* ==========================================================================
   محرك المراجعة المتباعدة (SM-2 معدّل)
   يعمل على كائن المراجعة داخل كل آية، دون أي اعتماد على الواجهة.
   ========================================================================== */
(function () {
  'use strict';

  var MINUTE = 60 * 1000;
  var DAY = 24 * 60 * MINUTE;

  var LEARNING_STEPS = [1 * MINUTE, 10 * MINUTE];
  var RELEARN_STEPS = [10 * MINUTE];
  var HARD_STEP = 6 * MINUTE;
  var EASY_GRADUATE_DAYS = 4;
  var MAX_INTERVAL = 365;
  var MASTERED_DAYS = 21;

  var GRADES = ['again', 'hard', 'good', 'easy'];

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function newReview(now) {
    now = now || Date.now();
    return {
      state: 'new',
      ease: 2.5,
      interval: 0,
      reps: 0,
      lapses: 0,
      step: 0,
      relearning: false,
      due: now,
      lastReviewed: null,
      lastGrade: null,
      history: []
    };
  }

  /**
   * يعيد كائن مراجعة جديدًا بعد تطبيق التقييم.
   * @param {object} review الحالة الحالية
   * @param {'again'|'hard'|'good'|'easy'} grade
   * @param {number} now
   */
  function schedule(review, grade, now) {
    now = now || Date.now();
    var r = Object.assign({}, review || newReview(now));
    r.history = Array.isArray(r.history) ? r.history.slice(-19) : [];
    r.reps = (r.reps || 0) + 1;
    r.lastReviewed = now;
    r.lastGrade = grade;

    var learning = r.state === 'new' || r.state === 'learning';
    var steps = r.relearning ? RELEARN_STEPS : LEARNING_STEPS;

    if (grade === 'again') {
      r.ease = clamp(r.ease - 0.2, 1.3, 2.8);
      if (!learning) {
        r.lapses = (r.lapses || 0) + 1;
        r.relearning = true;
      }
      r.state = 'learning';
      r.step = 0;
      r.due = now + steps[0];
    } else if (grade === 'hard') {
      r.ease = clamp(r.ease - 0.15, 1.3, 2.8);
      if (learning) {
        r.state = 'learning';
        r.due = now + HARD_STEP;
      } else {
        r.interval = clamp(Math.max(r.interval + 1, Math.round(r.interval * 1.2)), 1, MAX_INTERVAL);
        r.due = now + r.interval * DAY;
      }
    } else if (grade === 'good') {
      if (learning) {
        r.step = (r.step || 0) + 1;
        if (r.step >= steps.length) {
          r.interval = r.relearning
            ? clamp(Math.round((r.interval || 1) * 0.7), 1, MAX_INTERVAL)
            : 1;
          r.state = 'review';
          r.relearning = false;
          r.step = 0;
          r.due = now + r.interval * DAY;
        } else {
          r.state = 'learning';
          r.due = now + steps[r.step];
        }
      } else {
        r.interval = clamp(Math.max(r.interval + 1, Math.round(r.interval * r.ease)), 1, MAX_INTERVAL);
        r.due = now + r.interval * DAY;
      }
    } else {
      // easy
      r.ease = clamp(r.ease + 0.15, 1.3, 2.8);
      if (learning) {
        r.interval = EASY_GRADUATE_DAYS;
        r.state = 'review';
        r.relearning = false;
        r.step = 0;
      } else {
        r.interval = clamp(Math.max(r.interval + 2, Math.round(r.interval * r.ease * 1.3)), 1, MAX_INTERVAL);
      }
      r.due = now + r.interval * DAY;
    }

    if (r.state === 'review') r.relearning = false;

    r.history.push({
      t: now,
      grade: grade,
      interval: r.interval,
      ease: Math.round(r.ease * 100) / 100
    });

    return r;
  }

  /** فواصل الاستحقاق المتوقعة لكل تقييم (بالمللي ثانية من الآن). */
  function preview(review, now) {
    now = now || Date.now();
    var out = {};
    GRADES.forEach(function (g) {
      out[g] = Math.max(0, schedule(review, g, now).due - now);
    });
    return out;
  }

  function isMastered(review) {
    return !!review && review.state === 'review' && review.interval >= MASTERED_DAYS;
  }

  /** تصنيف مقروء لحالة الآية. */
  function statusOf(verse) {
    if (verse && verse.suspended) return { key: 'suspended', label: 'موقوفة', tone: 'muted' };
    var r = verse && verse.review;
    if (!r || r.state === 'new') return { key: 'new', label: 'جديدة', tone: 'info' };
    if (r.state === 'learning') return { key: 'learning', label: 'قيد التعلم', tone: 'warn' };
    if (isMastered(r)) return { key: 'mastered', label: 'متقنة', tone: 'ok' };
    return { key: 'review', label: 'مراجعة', tone: 'accent' };
  }

  function humanize(ms) {
    if (ms <= 0) return 'الآن';
    var minutes = Math.round(ms / MINUTE);
    if (minutes < 60) {
      if (minutes <= 1) return 'دقيقة';
      if (minutes === 2) return 'دقيقتان';
      if (minutes <= 10) return minutes + ' دقائق';
      return minutes + ' دقيقة';
    }
    var hours = Math.round(ms / (60 * MINUTE));
    if (hours < 24) {
      if (hours === 1) return 'ساعة';
      if (hours === 2) return 'ساعتان';
      if (hours <= 10) return hours + ' ساعات';
      return hours + ' ساعة';
    }
    var days = Math.round(ms / DAY);
    if (days < 30) return daysLabel(days);
    var months = Math.round(days / 30);
    if (months < 12) {
      if (months === 1) return 'شهر';
      if (months === 2) return 'شهران';
      if (months <= 10) return months + ' أشهر';
      return months + ' شهرًا';
    }
    var years = Math.round(days / 365);
    return years === 1 ? 'سنة' : years === 2 ? 'سنتان' : years + ' سنوات';
  }

  function daysLabel(days) {
    if (days === 1) return 'يوم';
    if (days === 2) return 'يومان';
    if (days <= 10) return days + ' أيام';
    return days + ' يومًا';
  }

  /** نص الاستحقاق: "الآن" أو "بعد ٣ أيام" أو تاريخ محدد. */
  function dueText(ts, now) {
    now = now || Date.now();
    if (!ts) return '—';
    var diff = ts - now;
    if (diff <= 0) return 'الآن';
    if (diff < 12 * 60 * MINUTE) return 'بعد ' + humanize(diff);
    if (diff < 30 * DAY) return 'بعد ' + humanize(diff);
    var d = new Date(ts);
    return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
  }

  function intervalText(days) {
    if (!days) return 'جديدة';
    return daysLabel(days);
  }

  function dayKey(ts) {
    var d = new Date(ts);
    var m = String(d.getMonth() + 1);
    var day = String(d.getDate());
    return d.getFullYear() + '-' + (m.length < 2 ? '0' + m : m) + '-' + (day.length < 2 ? '0' + day : day);
  }

  window.SRS = {
    MINUTE: MINUTE,
    DAY: DAY,
    GRADES: GRADES,
    MASTERED_DAYS: MASTERED_DAYS,
    newReview: newReview,
    schedule: schedule,
    preview: preview,
    isMastered: isMastered,
    statusOf: statusOf,
    humanize: humanize,
    dueText: dueText,
    intervalText: intervalText,
    dayKey: dayKey
  };
})();
