(function (root) {
  'use strict';
  function get(key, fallback = null) {
    try { const value = root.localStorage.getItem(key); return value === null ? fallback : value; }
    catch { return fallback; }
  }
  function set(key, value) {
    try { root.localStorage.setItem(key, String(value)); return true; }
    catch { return false; }
  }
  function remove(key) {
    try { root.localStorage.removeItem(key); return true; }
    catch { return false; }
  }
  function readJSON(key, fallback) {
    try { const raw = get(key); return raw === null ? fallback : JSON.parse(raw); }
    catch { return fallback; }
  }
  function writeJSON(key, value) {
    try { return set(key, JSON.stringify(value)); }
    catch { return false; }
  }
  root.PlannerStorage = Object.freeze({ get, set, remove, readJSON, writeJSON });
})(window);
