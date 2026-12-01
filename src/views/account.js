/* ==========================================================================
   حساب المستخدم والمزامنة السحابية
   ========================================================================== */
(function () {
  'use strict';

  var el = UI.el;

  function statusText(status) {
    if (status.phase === 'syncing') return 'جارٍ المزامنة…';
    if (status.phase === 'synced') return 'متزامن';
    if (status.phase === 'error') return 'تعذرت المزامنة';
    return 'غير متصل';
  }

  function lastSyncText(status) {
    if (!status.lastSync) return 'لم تتم مزامنة بعد';
    var d = new Date(status.lastSync);
    return 'آخر مزامنة: ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  }

  /* ---------- لوحة الحساب (تُستخدم في الإعدادات أيضًا) ---------- */

  function panel() {
    var node = el('div', { class: 'card' });

    function render() {
      var status = window.Cloud.status();
      node.replaceChildren();

      if (!status.email) {
        node.append(
          el('div', { class: 'account-panel' },
            el('div', { class: 'account-avatar' }, UI.icon('cloud')),
            el('div', { class: 'grow' },
              el('b', null, 'المزامنة السحابية'),
              el('small', null, 'بياناتك محفوظة على جهازك. سجّل الدخول لنسخها احتياطيًا بين أجهزتك.')
            ),
            el('button', {
              class: 'btn btn-primary', type: 'button',
              onclick: function () { open(); }
            }, UI.icon('log-in'), el('span', null, 'تسجيل الدخول'))
          )
        );
        return;
      }

      var letter = (status.email || '؟').charAt(0).toUpperCase();
      node.append(
        el('div', { class: 'account-panel' },
          el('div', { class: 'account-avatar' }, letter),
          el('div', { class: 'grow' },
            el('b', { dir: 'ltr', style: { textAlign: 'start' } }, status.email),
            el('small', null, statusText(status) + ' · ' + lastSyncText(status)),
            status.error ? el('small', { style: { color: 'var(--danger)' } }, status.error) : null
          ),
          el('div', { class: 'inline-row' },
            el('button', {
              class: 'btn btn-sm', type: 'button',
              onclick: function () { window.Cloud.syncNow(); }
            }, UI.icon('refresh'), el('span', null, 'مزامنة الآن')),
            el('button', {
              class: 'btn btn-sm btn-danger', type: 'button',
              onclick: function () { window.Cloud.signOut(); }
            }, UI.icon('log-out'), el('span', null, 'خروج'))
          )
        )
      );
    }

    render();
    var unsubscribe = window.Cloud.subscribe(render);

    return {
      node: node,
      destroy: unsubscribe
    };
  }

  /* ---------- نافذة الدخول ---------- */

  function open(mode) {
    var current = mode || 'signin';
    var busy = false;
    var content = el('div');
    var errorBox = el('div', { class: 'form-error', role: 'alert' });
    var tabs = el('div', { class: 'tabs', role: 'tablist' });

    var modal = UI.openModal({
      title: 'الحساب والمزامنة',
      body: el('div', null,
        el('p', { class: 'small muted', style: { marginBottom: '14px' } },
          'المزامنة اختيارية. تبقى آياتك محفوظة على هذا الجهاز حتى بدون حساب.'),
        tabs,
        content,
        errorBox
      ),
      footer: [
        el('button', {
          class: 'btn', type: 'button',
          onclick: function () { modal.close('cancel'); }
        }, 'إغلاق')
      ]
    });

    function setMode(next) {
      current = next;
      errorBox.textContent = '';
      errorBox.style.color = 'var(--danger)';
      tabs.replaceChildren();
      [['signin', 'تسجيل الدخول'], ['signup', 'حساب جديد'], ['reset', 'استعادة كلمة المرور']]
        .forEach(function (pair) {
          tabs.append(el('button', {
            type: 'button',
            role: 'tab',
            'aria-selected': String(pair[0] === current),
            onclick: function () { setMode(pair[0]); }
          }, pair[1]));
        });
      buildForm();
    }

    function buildForm() {
      var email = el('input', {
        class: 'input', type: 'email', id: 'acc-email',
        placeholder: 'name@example.com', dir: 'ltr', autocomplete: 'email', required: true
      });

      var password = el('input', {
        class: 'input', type: 'password', id: 'acc-pass',
        placeholder: '••••••••', dir: 'ltr', required: true,
        autocomplete: current === 'signup' ? 'new-password' : 'current-password'
      });

      var submit = el('button', {
        class: 'btn btn-primary', type: 'submit',
        style: { width: '100%', marginTop: '4px' }
      }, current === 'signin' ? 'دخول' : current === 'signup' ? 'إنشاء الحساب' : 'إرسال رابط الاستعادة');

      var form = el('form', {
        novalidate: true,
        onsubmit: function (e) {
          e.preventDefault();
          if (busy) return;
          errorBox.textContent = '';
          var mail = email.value.trim();
          if (!mail) { errorBox.textContent = 'أدخل البريد الإلكتروني.'; return; }
          if (current !== 'reset' && password.value.length < 6) {
            errorBox.textContent = 'كلمة المرور يجب أن تكون ٦ أحرف على الأقل.';
            return;
          }

          busy = true;
          submit.disabled = true;
          var label = submit.textContent;
          submit.textContent = 'جارٍ التنفيذ…';

          var action;
          if (current === 'signin') action = window.Cloud.signIn(mail, password.value);
          else if (current === 'signup') action = window.Cloud.signUp(mail, password.value);
          else action = window.Cloud.resetPassword(mail);

          action.then(function () {
            if (current === 'reset') {
              UI.toast('أُرسل رابط الاستعادة إلى بريدك.');
              errorBox.textContent = 'تحقق من بريدك الوارد.';
              errorBox.style.color = 'var(--ok)';
            } else {
              modal.close('done');
              UI.toast('تم تسجيل الدخول، وجارٍ مزامنة بياناتك…');
            }
          }).catch(function (error) {
            errorBox.style.color = 'var(--danger)';
            errorBox.textContent = window.Cloud.friendly(error);
          }).finally(function () {
            busy = false;
            submit.disabled = false;
            submit.textContent = label;
          });
        }
      });

      form.append(
        el('div', { class: 'field', style: { marginBottom: '12px' } },
          el('label', { for: 'acc-email' }, 'البريد الإلكتروني'), email),
        current !== 'reset'
          ? el('div', { class: 'field', style: { marginBottom: '16px' } },
              el('label', { for: 'acc-pass' }, 'كلمة المرور'), password)
          : null,
        submit
      );

      content.replaceChildren(form);
      setTimeout(function () { email.focus(); }, 30);
    }

    setMode(current);
  }

  window.AccountModal = { open: open, panel: panel };
})();
