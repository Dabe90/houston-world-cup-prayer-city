/**
 * ngHasSession(cb): tells pages that don't load Firebase whether this browser is
 * already signed in to the Nigeria hub, so they show "My dashboard" instead of "Sign in".
 * Firebase keeps the session in IndexedDB (firebaseLocalStorageDb) or, as a fallback,
 * in localStorage. This only looks; it never creates or changes either store.
 */
(function (global) {
  var KEY = 'firebase:authUser:';

  function inLocalStorage() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(KEY) === 0) {
          var v = localStorage.getItem(k);
          if (v && v !== 'null' && v.length > 20) return true;
        }
      }
    } catch (e) {}
    return false;
  }

  function inIndexedDb(cb) {
    var done = false;
    function finish(v) {
      if (done) return;
      done = true;
      cb(!!v);
    }
    try {
      if (!global.indexedDB) return finish(false);
      var req = global.indexedDB.open('firebaseLocalStorageDb');
      req.onupgradeneeded = function (e) {
        // The database does not exist yet: cancel so we don't create it.
        try { e.target.transaction.abort(); } catch (err) {}
        finish(false);
      };
      req.onerror = function () { finish(false); };
      req.onblocked = function () { finish(false); };
      req.onsuccess = function () {
        var db = req.result;
        try {
          if (!db.objectStoreNames.contains('firebaseLocalStorage')) {
            db.close();
            return finish(false);
          }
          var store = db.transaction('firebaseLocalStorage', 'readonly').objectStore('firebaseLocalStorage');
          var all = store.getAllKeys ? store.getAllKeys() : store.getAll();
          all.onsuccess = function () {
            var rows = all.result || [];
            var hit = rows.some(function (r) {
              var k = typeof r === 'string' ? r : r && r.fbase_key;
              return String(k || '').indexOf(KEY) === 0;
            });
            db.close();
            finish(hit);
          };
          all.onerror = function () { db.close(); finish(false); };
        } catch (err) {
          try { db.close(); } catch (e2) {}
          finish(false);
        }
      };
      setTimeout(function () { finish(false); }, 1500);
    } catch (e) {
      finish(false);
    }
  }

  global.ngHasSession = function (cb) {
    if (inLocalStorage()) return cb(true);
    inIndexedDb(cb);
  };
})(typeof window !== 'undefined' ? window : this);
