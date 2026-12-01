/* ==========================================================================
   جلب النص القرآني (رواية حفص عن عاصم — الرسم العثماني)
   المصدر: alquran.cloud — مع تخزين مؤقت في الذاكرة أثناء الجلسة.
   ========================================================================== */
(function () {
  'use strict';

  var BASE = 'https://api.alquran.cloud/v1/surah/';
  var cache = new Map();
  var TIMEOUT = 15000;

  function normalize(text) {
    return String(text)
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[ٱأإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^\u0600-\u06FF\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  async function fetchSurah(number) {
    if (cache.has(number)) return cache.get(number);

    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, TIMEOUT);

    try {
      var response = await fetch(BASE + number + '/quran-uthmani', {
        signal: controller.signal
      });
      if (!response.ok) throw new Error('تعذر الاتصال بخدمة النص القرآني');
      var json = await response.json();
      var ayahs = json && json.data && json.data.ayahs;
      if (!Array.isArray(ayahs)) throw new Error('استجابة غير متوقعة من الخادم');

      var map = new Map();
      ayahs.forEach(function (ayah) { map.set(ayah.numberInSurah, ayah.text); });
      cache.set(number, map);
      return map;
    } finally {
      clearTimeout(timer);
    }
  }

  function stripBasmala(text, surah, ayah) {
    if (ayah !== 1 || surah === 1 || surah === 9) return text;
    var words = String(text).split(/\s+/);
    if (words.length > 4 && normalize(words.slice(0, 4).join(' ')) === 'بسم الله الرحمن الرحيم') {
      return words.slice(4).join(' ');
    }
    return text;
  }

  async function getRange(surah, from, to) {
    var map = await fetchSurah(surah);
    var parts = [];
    for (var i = from; i <= to; i++) {
      var text = map.get(i);
      if (!text) throw new Error('الآية ' + i + ' غير موجودة في هذه السورة');
      parts.push(stripBasmala(text, surah, i));
    }
    return parts.join(' ');
  }

  window.QuranAPI = {
    getRange: getRange,
    fetchSurah: fetchSurah,
    normalize: normalize
  };
})();
