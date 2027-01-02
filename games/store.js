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
  var KEYS = ["relaxing-progress-v1", "relaxing-settings-v1", "relaxing-drive-settings-v1", "relaxing-slime-mode-v1", "relaxing-slime-scene-v1", "relaxing-wall-shop-v1", "relaxing-drive-bank-v1", "relaxing-marble-place-v1"];
  var mem = {}, changed = {}, listeners = [], cloud = null, timers = {}, busy = {};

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
  function set(key, text) { keep(key, text); changed[key] = true; push(key); }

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
  var owner = false;
  try {
    if (window.claude && typeof window.claude.use === "function") {
      Promise.all([window.claude.use("db"), window.claude.use("user")]).then(function (got) {
        var db = got[0], user = got[1];
        // Is this the person who made the page, signed in to their own account? (Drive around unlocks every car for them.)
        if (user && typeof user.isOwner === "function") {
          try { Promise.resolve(user.isOwner()).then(function (yes) { owner = !!yes; }, function () {}); } catch (e) {}
        }
        if (!db || !user) return;
        return user.id().then(function (id) {
          if (!id) return;
          var folder = db.collection("data/users/" + id);  // private to you: nobody else can read it
          cloud = { doc: function (key) { return folder.doc(key); } };
          fetchAll();
        });
      }).catch(function () {});
    }
  } catch (e) {}

  window.Store = { get: get, set: set, onChange: function (fn) { listeners.push(fn); }, usesDatabase: function () { return !!cloud; }, isOwner: function () { return owner; } };
})();
