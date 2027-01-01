/* Runs the solver in the background, so the game never freezes. */
importScripts('spider-engine.js');
self.onmessage = function (e) {
  var q = e.data, E = self.Spider;
  function at(n) { var s = E.deal(q.no, q.suits); for (var i = 0; i < n; i++) q.log[i] === 'deal' ? E.dealRow(s) : E.move(s, { from: q.log[i][0], at: q.log[i][1], to: q.log[i][2] }); return s; }
  function tryIt(n, widths, ms) { var r; for (var i = 0; i < widths.length; i++) { r = E.solve(at(n), widths[i], { ms: ms }); r.total = (r.total || 0) + r.nodes; if (r.won) break; } return r; }
  var n = q.log.length, r, k;
  if (q.type === 'solve') { r = tryIt(n, q.suits === 4 ? [150, 900, 2500] : [40, 200, 1000], 9000); self.postMessage({ id: q.id, type: 'solve', won: r.won, path: r.path, nodes: r.total }); return; }
  // Look back for the last point where a win is still found
  for (k = 1; ; k = Math.ceil(k * 1.6)) {
    var p = Math.max(0, n - k); r = tryIt(p, q.suits === 4 ? [150, 700] : [40, 200], 4000);
    if (r.won) { self.postMessage({ id: q.id, type: 'back', won: true, at: p, path: r.path }); return; }
    if (!p) { self.postMessage({ id: q.id, type: 'back', won: false }); return; }
  }
};
