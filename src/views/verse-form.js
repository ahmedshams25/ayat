/* ==========================================================================
   نموذج إضافة/تعديل آية
   ========================================================================== */
(function () {
  'use strict';

  var el = UI.el;

  function field(label, control, opts) {
    opts = opts || {};
    var children = [el('label', opts.id ? { for: opts.id } : null, label), control];
    if (opts.help) children.push(el('span', { class: 'help' }, opts.help));
    return el('div', { class: 'field' + (opts.span ? ' span-' + opts.span : '') }, children);
  }

  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) {
        reject(new Error('الملف المختار ليس صورة.'));
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 1100;
          var scale = Math.min(1, max / Math.max(img.width, img.height));
          var canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          var ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        };
        img.onerror = function () { reject(new Error('تعذر قراءة الصورة.')); };
        img.src = reader.result;
      };
      reader.onerror = function () { reject(new Error('تعذر قراءة الملف.')); };
      reader.readAsDataURL(file);
    });
  }

  function open(verse) {
    return new Promise(function (resolve) {
      var editing = !!verse;
      var image = verse && verse.image ? verse.image : null;
      var busy = false;
      var closed = false;

      /* ---- الحقول ---- */

      var surahSelect = el('select', { class: 'select-field', id: 'vf-surah' },
        el('option', { value: '0' }, 'اختر السورة'),
        window.QURAN_SURAHS.map(function (s) {
          return el('option', {
            value: String(s.number),
            selected: verse && verse.surah === s.number
          }, s.number + ' — ' + s.name);
        })
      );

      var fromInput = el('input', {
        class: 'input', id: 'vf-from', type: 'number', min: '1', max: '286',
        inputmode: 'numeric', placeholder: '1',
        value: verse && verse.from ? String(verse.from) : ''
      });

      var toInput = el('input', {
        class: 'input', id: 'vf-to', type: 'number', min: '1', max: '286',
        inputmode: 'numeric', placeholder: '1',
        value: verse && verse.to ? String(verse.to) : ''
      });

      var textArea = el('textarea', {
        class: 'textarea quran', id: 'vf-text', dir: 'rtl',
        placeholder: 'اكتب النص القرآني هنا، أو اجلبه من المصحف بالأعلى.'
      });
      textArea.value = verse ? verse.text : '';

      var labelInput = el('input', {
        class: 'input', id: 'vf-label', type: 'text',
        placeholder: 'مثال: آية الكرسي',
        value: verse ? verse.label : ''
      });

      var notesArea = el('textarea', {
        class: 'textarea', id: 'vf-notes', rows: '2',
        placeholder: 'تلميحات أو ملاحظات تظهر لك بعد كشف الآية.'
      });
      notesArea.value = verse ? verse.notes : '';

      var fetchStatus = el('span', { class: 'fetch-status' });
      var fetchBtn = el('button', {
        class: 'btn btn-sm', type: 'button',
        onclick: function () { fetchText(); }
      }, UI.icon('download'), el('span', null, 'جلب النص من المصحف'));

      var errorBox = el('div', { class: 'form-error', role: 'alert' });

      var imageSlot = el('div', { class: 'image-drop' });
      var fileInput = el('input', {
        type: 'file', accept: 'image/*',
        onchange: function (e) {
          var file = e.target.files && e.target.files[0];
          if (!file) return;
          imageSlot.setAttribute('data-loading', 'true');
          compressImage(file).then(function (dataUrl) {
            image = dataUrl;
            renderImage();
          }).catch(function (error) {
            errorBox.textContent = error.message;
          }).finally(function () {
            imageSlot.removeAttribute('data-loading');
            fileInput.value = '';
          });
        }
      });

      var fileLabel = el('label', { class: 'file-btn' },
        UI.icon('image'),
        el('span', null, image ? 'تغيير الصورة' : 'إرفاق صورة للآية'),
        fileInput
      );

      function renderImage() {
        imageSlot.replaceChildren(fileLabel);
        if (!image) return;
        imageSlot.append(
          el('div', { class: 'image-preview' },
            el('img', { src: image, alt: 'معاينة صورة الآية' }),
            el('button', {
              type: 'button', 'aria-label': 'إزالة الصورة',
              onclick: function () { image = null; renderImage(); }
            }, UI.icon('x'))
          )
        );
      }

      function fetchText() {
        var surah = Number(surahSelect.value);
        var from = Number(fromInput.value);
        var to = Number(toInput.value) || from;

        if (!surah) { fetchStatus.textContent = 'اختر السورة أولًا.'; fetchStatus.dataset.tone = 'error'; return; }
        if (!from) { fetchStatus.textContent = 'حدّد رقم الآية.'; fetchStatus.dataset.tone = 'error'; return; }
        if (to < from) { fetchStatus.textContent = 'نطاق الآيات غير صحيح.'; fetchStatus.dataset.tone = 'error'; return; }

        fetchBtn.disabled = true;
        fetchStatus.dataset.tone = '';
        fetchStatus.textContent = 'جارٍ جلب النص…';

        window.QuranAPI.getRange(surah, from, to).then(function (text) {
          var apply = function () {
            textArea.value = text;
            fetchStatus.textContent = 'تم جلب النص بنجاح.';
            fetchStatus.dataset.tone = 'ok';
          };
          if (textArea.value.trim()) {
            UI.confirmDialog({
              title: 'استبدال النص الحالي؟',
              message: 'سيحل النص المجلوب من المصحف محل النص المكتوب حاليًا.',
              confirmLabel: 'استبدال'
            }).then(function (ok) { if (ok) apply(); });
          } else {
            apply();
          }
        }).catch(function (error) {
          fetchStatus.textContent = error.name === 'AbortError'
            ? 'انتهت مهلة الاتصال. تحقق من الشبكة.'
            : error.message;
          fetchStatus.dataset.tone = 'error';
        }).finally(function () {
          fetchBtn.disabled = false;
        });
      }

      renderImage();

      /* ---- النموذج ---- */

      var form = el('form', {
        id: 'verse-form', novalidate: true,
        onsubmit: function (e) {
          e.preventDefault();
          if (busy) return;
          errorBox.textContent = '';

          var surah = Number(surahSelect.value);
          var from = Number(fromInput.value);
          var to = Number(toInput.value) || from;
          var text = textArea.value.trim();

          if (!surah) { errorBox.textContent = 'اختر السورة.'; return; }
          if (!from || from < 1) { errorBox.textContent = 'أدخل رقم الآية.'; return; }
          if (to < from) { errorBox.textContent = 'آية النهاية يجب ألا تسبق البداية.'; return; }
          if (!text) { errorBox.textContent = 'نص الآية مطلوب للمراجعة.'; return; }

          busy = true;
          var payload = {
            surah: surah,
            from: from,
            to: to,
            text: text,
            label: labelInput.value.trim(),
            notes: notesArea.value.trim(),
            image: image
          };

          var saved;
          try {
            saved = editing
              ? window.Store.updateVerse(verse.id, payload)
              : window.Store.addVerse(payload);
          } catch (error) {
            busy = false;
            errorBox.textContent = 'تعذر الحفظ: ' + error.message;
            return;
          }

          if (!saved) {
            busy = false;
            errorBox.textContent = 'تعذر حفظ الآية.';
            return;
          }

          closed = true;
          modal.close('saved');
          resolve(saved);
        }
      });

      form.append(
        el('div', { class: 'form-grid' },
          field('السورة', surahSelect, { span: 2, id: 'vf-surah' }),
          field('من الآية', fromInput, { span: 1, id: 'vf-from' }),
          field('إلى الآية', toInput, { span: 1, id: 'vf-to' }),
          el('div', { class: 'field span-2', style: { justifyContent: 'flex-end' } },
            el('div', { class: 'fetch-row' }, fetchBtn, fetchStatus)
          ),
          field('النص القرآني', textArea, { id: 'vf-text' }),
          field('عنوان أو وصف مختصر', labelInput, {
            span: 3, id: 'vf-label', help: 'اختياري — يظهر في المكتبة وبطاقة المراجعة.'
          }),
          field('ملاحظات', notesArea, {
            span: 3, id: 'vf-notes', help: 'اختياري — تظهر بعد كشف الآية.'
          }),
          field('صورة الآية', imageSlot, {
            help: 'اختياري — تُضغط الصورة وتُحفظ على جهازك.'
          })
        ),
        errorBox
      );

      var modal = UI.openModal({
        title: editing ? 'تعديل الآية' : 'إضافة آية جديدة',
        body: form,
        footer: [
          el('button', {
            class: 'btn', type: 'button',
            onclick: function () { modal.close('cancel'); }
          }, 'إلغاء'),
          el('button', {
            class: 'btn btn-primary', type: 'submit', form: 'verse-form'
          }, editing ? 'حفظ التعديلات' : 'إضافة الآية')
        ],
        onClose: function () {
          if (!closed) resolve(null);
        }
      });

      setTimeout(function () { textArea.focus(); }, 60);
    });
  }

  window.VerseForm = { open: open };
})();
