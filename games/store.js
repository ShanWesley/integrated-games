// Remembers your settings and levels between visits.
//
// Everything is kept in two places:
//   1. the browser's own storage (localStorage), which is instant, and
//   2. where the page is published as a Claude artifact, your private part of the artifact's
//      database. A published artifact's browser storage does not always survive closing the page,
//      and the database also follows you from one device to another.
// On any other website (GitHub Pages, say) only the browser's storage is used.
//
// Use: Store.get(key) gives back the saved text or null. Store.set(key, text) saves it.
// Store.onChange(fn) calls fn(key) when a saved value arrives from the database after the page opened.
(function () {
  var KEYS = ["relaxing-progress-v1", "relaxing-settings-v1", "relaxing-drive-settings-v1", "relaxing-slime-mode-v1", "relaxing-slime-scene-v1", "relaxing-wall-shop-v1", "relaxing-drive-bank-v1"];
  var mem = {}, changed = {}, listeners = [], cloud = null, timers = {}, busy = {}, ready = [];

  function local(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function get(key) { return key in mem ? mem[key] : local(key); }
  function keep(key, text) { mem[key] = text; try { localStorage.setItem(key, text); } catch (e) {} }

  function push(key) {                                    // send to the database, a moment after the last change
    if (!cloud) return;
    clearTimeout(timers[key]);
    timers[key] = setTimeout(function send() {
      if (busy[key]) { timers[key] = setTimeout(send, 400); return; }   // one write at a time
      busy[key] = true;
      var done = function () { busy[key] = false; };
      try { cloud.doc(key).set({ json: mem[key], at: Date.now() }).then(done, done); } catch (e) { done(); }
    }, 700);
  }
  function set(key, text) { keep(key, text); changed[key] = true; push(key); pushCode(); }

  // ---- Restore code: a 4-digit number that names a copy of everything saved here, kept in the
  // artifact's database, so another device can type the number and load the copy.
  var CODE_KEY = "relaxing-code-v1", shared = null, me = null, codeTimer = null, codeBusy = false;
  function everything() { var all = {}; KEYS.forEach(function (key) { var v = get(key); if (typeof v === "string") all[key] = v; }); return all; }
  function pushCode() {                                   // keep the copy under your code up to date
    var code = local(CODE_KEY);
    if (!shared || !me || !/^\d{4}$/.test(code || "")) return;
    clearTimeout(codeTimer);
    codeTimer = setTimeout(function send() {
      if (codeBusy) { codeTimer = setTimeout(send, 600); return; }
      codeBusy = true;
      var done = function () { codeBusy = false; };
      try { shared.doc("codes/" + code).set({ owner: me, data: everything(), at: Date.now() }).then(done, done); } catch (e) { done(); }
    }, 1500);
  }
  // Reads a shared document for certain. A first answer can come from this device's own memory and
  // say "nothing there" when the database does have it, so this waits for the database's own answer.
  function readSure(path) {
    return new Promise(function (resolve, reject) {
      var stop = null, over = false;
      function end(fn, v) { if (over) return; over = true; clearTimeout(timer); try { if (stop) stop(); } catch (e) {} fn(v); }
      var timer = setTimeout(function () { end(reject, "timeout"); }, 12000);
      try {
        stop = shared.doc(path).onSnapshot(function (snap) {
          if (snap && (snap.exists || !(snap.metadata && snap.metadata.fromCache))) end(resolve, snap);
        }, function (e) { end(reject, e); });
        if (over && stop) stop();
      } catch (e) { end(reject, e); }
    });
  }
  function whenReady(ms) {                                // the database, once it is connected (false if it never is)
    return new Promise(function (resolve) {
      if (shared) { resolve(true); return; }
      var t = setTimeout(function () { resolve(false); }, ms);
      ready.push(function () { clearTimeout(t); resolve(true); });
    });
  }
  // Gives your code (making one the first time). Answers null where there is no database.
  function myCode() {
    if (!shared || !me) return Promise.resolve(null);
    var have = local(CODE_KEY);
    if (/^\d{4}$/.test(have || "")) { pushCode(); return Promise.resolve(have); }
    var tries = 0;
    function attempt() {
      var code = String(1000 + Math.floor(Math.random() * 9000));
      return readSure("codes/" + code).then(function (snap) {
        var data = snap && snap.exists ? snap.data() : null;
        if (data && data.owner !== me && ++tries < 12) return attempt();     // somebody else has that number
        try { localStorage.setItem(CODE_KEY, code); } catch (e) {}
        pushCode(); return code;
      });
    }
    return attempt().catch(function () { return null; });
  }
  // Loads the copy saved under a code. Answers "ok", "none" (no such code) or "off" (no database here).
  function restore(code) {
    if (!/^\d{4}$/.test(code)) return Promise.resolve("none");
    return whenReady(15000).then(function (ok) { return ok ? restoreNow(code) : "signedout"; });
  }
  function restoreNow(code) {
    return readSure("codes/" + code).then(function (snap) {
      var data = snap && snap.exists ? snap.data() : null;
      if (!data || !data.data || typeof data.data !== "object") return "none";
      KEYS.forEach(function (key) {
        if (typeof data.data[key] !== "string") return;
        keep(key, data.data[key]); changed[key] = true; push(key);
        listeners.forEach(function (fn) { try { fn(key); } catch (e) {} });
      });
      if (data.owner === me) { try { localStorage.setItem(CODE_KEY, code); } catch (e) {} }   // your own code: keep using it here
      pushCode();
      return "ok";
    }, function () { return "off"; });
  }

  function fetchAll() {
    KEYS.forEach(function (key) {
      var read;
      try { read = cloud.doc(key).get(); } catch (e) { return; }
      read.then(function (snap) {
        if (changed[key]) { push(key); return; }           // you already changed it this visit: yours wins
        var data = snap && snap.exists ? snap.data() : null;
        if (data && typeof data.json === "string") {
          if (data.json !== get(key)) { keep(key, data.json); listeners.forEach(function (fn) { try { fn(key); } catch (e) {} }); }
        } else if (snap && !snap.exists && !(snap.metadata && snap.metadata.fromCache) && local(key) !== null) {
          mem[key] = local(key); push(key);                // nothing saved there yet: copy up what this browser has
        }
      }, function () {});
    });
  }
  try {
    if (window.claude && typeof window.claude.use === "function") {
      Promise.all([window.claude.use("db"), window.claude.use("user")]).then(function (got) {
        var db = got[0], user = got[1];
        if (!db || !user) return;
        return user.id().then(function (id) {
          if (!id) return;
          var folder = db.collection("data/users/" + id);  // private to you: nobody else can read it
          cloud = { doc: function (key) { return folder.doc(key); } };
          shared = db; me = id; ready.forEach(function (fn) { try { fn(); } catch (e) {} });
          fetchAll();
        });
      }).catch(function () {});
    }
  } catch (e) {}

  window.Store = { get: get, set: set, onChange: function (fn) { listeners.push(fn); }, usesDatabase: function () { return !!cloud; },
    myCode: myCode, restore: restore, onReady: function (fn) { if (shared) fn(); else ready.push(fn); } };
})();
