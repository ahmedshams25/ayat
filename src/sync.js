/* ==========================================================================
   المزامنة السحابية (اختيارية) — Firebase Realtime Database + Auth
   تُحمّل حِزم Firebase عند الحاجة فقط، ولا يعتمد التطبيق عليها للعمل.
   ========================================================================== */
(function () {
  'use strict';

  var CONFIG = {
    apiKey: 'AIzaSyCoAixyqXO4nPapkhe0KUXGEJVgLZedHv4',
    authDomain: 'ayat-8d3d0.firebaseapp.com',
    projectId: 'ayat-8d3d0',
    storageBucket: 'ayat-8d3d0.appspot.com',
    messagingSenderId: '201289603281',
    appId: '1:201289603281:web:17f89c18272290a068cdf0',
    databaseURL: 'https://ayat-8d3d0-default-rtdb.firebaseio.com'
  };

  var SDK = [
    'https://www.gstatic.com/firebasejs/9.6.0/firebase-app-compat.js',
    'https://www.gstatic.com/firebasejs/9.6.0/firebase-auth-compat.js',
    'https://www.gstatic.com/firebasejs/9.6.0/firebase-database-compat.js'
  ];

  var initialized = false;
  var initializing = null;
  var db = null;
  var auth = null;
  var user = null;
  var detach = null;
  var pushTimer = null;
  var applyingRemote = false;

  var status = {
    phase: 'signed-out', // signed-out | syncing | synced | error
    email: null,
    lastSync: null,
    error: null
  };

  var subscribers = new Set();

  function emit() {
    subscribers.forEach(function (fn) {
      try { fn(status); } catch (e) { console.error(e); }
    });
  }

  function setStatus(patch) {
    Object.assign(status, patch);
    emit();
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = src;
      script.async = false;
      script.onload = function () { resolve(); };
      script.onerror = function () { reject(new Error('تعذر تحميل خدمة المزامنة')); };
      document.head.appendChild(script);
    });
  }

  async function ensureSdk() {
    if (window.firebase) return;
    for (var i = 0; i < SDK.length; i++) {
      await loadScript(SDK[i]);
    }
  }

  function init() {
    if (initialized) return Promise.resolve();
    if (initializing) return initializing;

    initializing = (async function () {
      await ensureSdk();
      if (!window.firebase) throw new Error('تعذر تحميل خدمة المزامنة');
      if (!firebase.apps.length) firebase.initializeApp(CONFIG);
      auth = firebase.auth();
      db = firebase.database();
      auth.onAuthStateChanged(handleAuth);
      initialized = true;
      initializing = null;
    })().catch(function (error) {
      initializing = null;
      setStatus({ phase: 'error', error: error.message });
      throw error;
    });

    return initializing;
  }

  function path() {
    return 'users/' + user.uid + '/ayat/v2';
  }

  async function handleAuth(nextUser) {
    user = nextUser;
    if (detach) { detach(); detach = null; }

    if (!nextUser) {
      setStatus({ phase: 'signed-out', email: null, lastSync: null });
      return;
    }

    localStorage.setItem('ayat.cloud', '1');
    setStatus({ phase: 'syncing', email: nextUser.email || null, error: null });
    try {
      await pull();
      watch();
      setStatus({ phase: 'synced', lastSync: Date.now() });
    } catch (error) {
      setStatus({ phase: 'error', error: friendly(error) });
    }
  }

  async function pull() {
    var snapshot = await db.ref(path()).once('value');
    var value = snapshot.val();
    if (!value) return;
    applyingRemote = true;
    try {
      Store.mergeRemote(value);
    } finally {
      applyingRemote = false;
    }
  }

  function watch() {
    var ref = db.ref(path());
    function handler(snapshot) {
      if (applyingRemote) return;
      var value = snapshot.val();
      if (!value) return;
      applyingRemote = true;
      try {
        var changed = Store.mergeRemote(value);
        if (changed) setStatus({ phase: 'synced', lastSync: Date.now() });
      } finally {
        applyingRemote = false;
      }
    }
    ref.on('value', handler);
    detach = function () { ref.off('value', handler); };
  }

  function schedulePush() {
    if (!user || !db) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(push, 1200);
  }

  async function push() {
    if (!user || !db) return;
    setStatus({ phase: 'syncing' });
    try {
      var state = Store.getState();
      await db.ref(path()).set({
        verses: state.verses,
        tombstones: state.tombstones,
        updatedAt: Date.now()
      });
      setStatus({ phase: 'synced', lastSync: Date.now(), error: null });
    } catch (error) {
      setStatus({ phase: 'error', error: friendly(error) });
    }
  }

  function friendly(error) {
    var code = error && error.code;
    var map = {
      'auth/invalid-email': 'البريد الإلكتروني غير صالح.',
      'auth/user-not-found': 'لا يوجد حساب بهذا البريد.',
      'auth/wrong-password': 'كلمة المرور غير صحيحة.',
      'auth/invalid-credential': 'بيانات الدخول غير صحيحة.',
      'auth/invalid-login-credentials': 'بيانات الدخول غير صحيحة.',
      'auth/email-already-in-use': 'هذا البريد مسجّل بالفعل.',
      'auth/weak-password': 'كلمة المرور قصيرة جدًا (٦ أحرف على الأقل).',
      'auth/network-request-failed': 'تعذر الاتصال بالشبكة.',
      'auth/too-many-requests': 'محاولات كثيرة. حاول بعد قليل.',
      'auth/operation-not-allowed': 'تسجيل الدخول بالبريد غير مفعّل في المشروع.',
      'auth/missing-email': 'أدخل البريد الإلكتروني.'
    };
    return map[code] || (error && error.message) || 'حدث خطأ غير متوقع.';
  }

  async function signIn(email, password) {
    await init();
    await auth.signInWithEmailAndPassword(email, password);
    localStorage.setItem('ayat.cloud', '1');
  }

  async function signUp(email, password) {
    await init();
    await auth.createUserWithEmailAndPassword(email, password);
    localStorage.setItem('ayat.cloud', '1');
  }

  async function resetPassword(email) {
    await init();
    await auth.sendPasswordResetEmail(email);
  }

  async function signOut() {
    if (auth) await auth.signOut();
    localStorage.removeItem('ayat.cloud');
  }

  function remember() {
    if (localStorage.getItem('ayat.cloud') === '1') {
      init().catch(function () { /* الصمت مقصود: التطبيق يعمل محليًا */ });
    }
  }

  // أي تغيير محلي يُرسل للسحابة بعد فترة وجيزة (ما عدا التغييرات القادمة منها).
  Store.subscribe(function (source) {
    if (source === 'remote' || source === 'error') return;
    schedulePush();
  });

  window.Cloud = {
    init: init,
    remember: remember,
    status: function () { return status; },
    subscribe: function (fn) {
      subscribers.add(fn);
      return function () { subscribers.delete(fn); };
    },
    signIn: signIn,
    signUp: signUp,
    resetPassword: resetPassword,
    signOut: signOut,
    syncNow: push,
    friendly: friendly
  };
})();
