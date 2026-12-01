/* ==========================================================================
   أدوات الواجهة: أيقونات، إنشاء عناصر، تنبيهات، نوافذ
   ========================================================================== */
(function () {
  'use strict';

  var PATHS = {
    home: '<path d="M3 9.8 12 2.5l9 7.3V20a1 1 0 0 1-1 1h-5.2v-6.2H9.2V21H4a1 1 0 0 1-1-1z"/>',
    repeat: '<path d="M17 2.5l4 4-4 4"/><path d="M3 11.5v-2a4 4 0 0 1 4-4h14"/><path d="M7 21.5l-4-4 4-4"/><path d="M21 12.5v2a4 4 0 0 1-4 4H3"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3"/><path d="M1.5 14h5M9.5 8h5M17.5 16h5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-3.6-3.6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.6 3.4a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14.5H6L5 6"/><path d="M10 11v6M14 11v6"/>',
    check: '<path d="m20 6-11 11-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    cloud: '<path d="M17.5 19a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.6 1.5A3.5 3.5 0 0 0 6.5 19z"/>',
    'cloud-off': '<path d="m2 2 20 20"/><path d="M6.5 19a3.5 3.5 0 0 1-.6-6.9A6 6 0 0 1 9.4 5.6"/><path d="M17.5 19H17"/><path d="M17.5 10a4.5 4.5 0 0 1 2.6 8.2"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 1.9"/>',
    flame: '<path d="M12 22c3.9 0 6.2-2.6 6.2-6 0-2.8-1.7-4.8-3.2-6.4C13.4 7.9 12.4 5 12.4 2c-1 4-5.4 6.2-5.4 10.2 0 1.4.4 2.6 1.2 3.6"/>',
    undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="m2 2 20 20"/><path d="M6.7 6.7C3.9 8.6 2 12 2 12s3.5 7 10 7c1.9 0 3.6-.6 5.1-1.4"/><path d="M9.9 5.2A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17.5 17.5 0 0 1-2.7 3.4"/>',
    play: '<path d="M7 4.5 20 12 7 19.5z"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="9" cy="9" r="1.6"/><path d="m21 15.5-5-5L5 21"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.9 18a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>',
    'log-in': '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
    'log-out': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    pause: '<path d="M8.5 5v14M15.5 5v14"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    dot: '<circle cx="12" cy="12" r="2.5"/>'
  };

  function icon(name) {
    var tpl = document.createElement('template');
    tpl.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (PATHS[name] || PATHS.dot) + '</svg>';
    return tpl.content.firstElementChild;
  }

  function hydrateIcons(root) {
    root.querySelectorAll('[data-icon]').forEach(function (node) {
      var name = node.getAttribute('data-icon');
      node.removeAttribute('data-icon');
      node.replaceChildren(icon(name));
    });
  }

  function append(parent, children) {
    (children || []).flat(Infinity).forEach(function (child) {
      if (child === null || child === undefined || child === false) return;
      parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
    });
  }

  function el(tag, props) {
    var node = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (key) {
        var value = props[key];
        if (value === null || value === undefined || value === false) return;
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = value;
        else if (key === 'html') node.innerHTML = value;
        else if (key === 'style' && typeof value === 'object') Object.assign(node.style, value);
        else if (key === 'dataset') Object.assign(node.dataset, value);
        else if (key === 'value' || key === 'checked' || key === 'selected') node[key] = value;
        else if (key.slice(0, 2) === 'on' && typeof value === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), value);
        } else node.setAttribute(key, value === true ? '' : value);
      });
    }
    append(node, Array.prototype.slice.call(arguments, 2));
    return node;
  }

  function badge(text, tone) {
    return el('span', { class: 'badge', 'data-tone': tone || 'muted' }, text);
  }

  function pageHead(title, subtitle, actions) {
    return el('div', { class: 'page-head' },
      el('div', null, el('h2', null, title), subtitle ? el('p', null, subtitle) : null),
      actions || null
    );
  }

  function emptyState(iconName, title, message, action) {
    return el('div', { class: 'empty' },
      el('div', { class: 'empty-icon' }, icon(iconName)),
      el('h3', null, title),
      message ? el('p', null, message) : null,
      action || null
    );
  }

  /* ---------- التنبيهات ---------- */

  function toast(message, tone) {
    var root = document.getElementById('toast-root');
    var node = el('div', { class: 'toast', 'data-tone': tone || 'ok', role: 'status' },
      icon(tone === 'error' ? 'alert' : 'check'),
      el('span', null, message)
    );
    root.append(node);
    setTimeout(function () {
      node.style.opacity = '0';
      node.style.transform = 'translateY(6px)';
      node.style.transition = 'opacity .2s ease, transform .2s ease';
      setTimeout(function () { node.remove(); }, 220);
    }, tone === 'error' ? 5200 : 2800);
  }

  /* ---------- النوافذ ---------- */

  var openCount = 0;

  function openModal(opts) {
    var root = document.getElementById('modal-root');
    var closed = false;
    var previousFocus = document.activeElement;

    var modal = el('div', { class: 'modal' + (opts.size === 'sm' ? ' sm' : ''), role: 'dialog', 'aria-modal': 'true' });

    function close(result) {
      if (closed) return;
      closed = true;
      backdrop.remove();
      document.removeEventListener('keydown', onKey);
      openCount = Math.max(0, openCount - 1);
      if (!openCount) document.body.classList.remove('no-scroll');
      if (previousFocus && previousFocus.focus) {
        try { previousFocus.focus(); } catch (e) { /* تجاهل */ }
      }
      if (opts.onClose) opts.onClose(result);
    }

    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        close('cancel');
      }
    }

    var head = el('div', { class: 'modal-head' },
      el('h3', null, opts.title || ''),
      el('button', {
        class: 'icon-btn sm modal-close',
        type: 'button',
        'aria-label': 'إغلاق',
        onclick: function () { close('cancel'); }
      }, icon('x'))
    );

    var body = el('div', { class: 'modal-body' }, opts.body || null);
    var foot = opts.footer ? el('div', { class: 'modal-foot' }, opts.footer) : null;

    modal.append(head, body);
    if (foot) modal.append(foot);

    var backdrop = el('div', { class: 'modal-backdrop' }, modal);
    backdrop.addEventListener('mousedown', function (e) {
      if (e.target === backdrop) close('cancel');
    });

    root.append(backdrop);
    openCount++;
    document.body.classList.add('no-scroll');
    document.addEventListener('keydown', onKey);

    setTimeout(function () {
      var focusable = modal.querySelector('input, textarea, select, button');
      if (focusable) focusable.focus();
    }, 30);

    return { el: modal, body: body, close: close };
  }

  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      var settled = false;
      function done(value) {
        if (settled) return;
        settled = true;
        resolve(value);
      }
      var modal = openModal({
        title: opts.title || 'تأكيد',
        size: 'sm',
        body: el('p', { style: { fontSize: '13.5px', lineHeight: '1.9', color: 'var(--ink-2)' } }, opts.message || ''),
        footer: [
          el('button', {
            class: 'btn', type: 'button',
            onclick: function () { modal.close('cancel'); }
          }, 'إلغاء'),
          el('button', {
            class: 'btn ' + (opts.danger ? 'btn-danger' : 'btn-primary'),
            type: 'button',
            onclick: function () { modal.close('confirm'); }
          }, opts.confirmLabel || 'تأكيد')
        ],
        onClose: function (reason) { done(reason === 'confirm'); }
      });
    });
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 ك.ب';
    var kb = bytes / 1024;
    if (kb < 1024) return Math.round(kb) + ' ك.ب';
    return (kb / 1024).toFixed(1) + ' م.ب';
  }

  function formatDuration(ms) {
    var totalSeconds = Math.max(1, Math.round(ms / 1000));
    var minutes = Math.floor(totalSeconds / 60);
    var seconds = totalSeconds % 60;
    if (!minutes) return seconds + ' ثانية';
    return minutes + ' دقيقة' + (seconds ? ' و' + seconds + ' ثانية' : '');
  }

  window.UI = {
    icon: icon,
    hydrateIcons: hydrateIcons,
    el: el,
    badge: badge,
    pageHead: pageHead,
    emptyState: emptyState,
    toast: toast,
    openModal: openModal,
    confirmDialog: confirmDialog,
    formatBytes: formatBytes,
    formatDuration: formatDuration
  };
})();
