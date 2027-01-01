/* Score calculator on the scoring page */
(function () {
  var m = document.getElementById('cMoves'), r = document.getElementById('cRuns'), o = document.getElementById('cOut'); if (!m) return;
  function go() { var a = Math.max(0, Math.min(5000, Math.floor(+m.value) || 0)), b = Math.max(0, Math.min(8, Math.floor(+r.value) || 0)); o.innerHTML = '<b>' + Math.max(0, 500 - a + b * 100) + '</b>500 - ' + a + ' + ' + b + ' × 100'; }
  m.addEventListener('input', go); r.addEventListener('input', go);
})();
