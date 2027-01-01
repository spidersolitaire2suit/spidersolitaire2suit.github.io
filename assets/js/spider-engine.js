/* Spider Solitaire rules and solver. Used by the game page, the background worker and the tests. */
(function (root) {
  'use strict';
  // A card is a number 0-51: suit * 13 + (rank - 1). Suits: 0 spades, 1 hearts, 2 clubs, 3 diamonds.
  var rank = function (c) { return c % 13 + 1; }, suit = function (c) { return c / 13 | 0; };
  function rng(a) { return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function deal(no, suits) {
    var d = [], i, j, r = rng(no * 7919 + suits * 104729), t;
    for (i = 0; i < 104; i++) d.push(((i / 13 | 0) % suits) * 13 + i % 13);
    for (i = 0; i < 9; i++) r();
    for (i = 103; i > 0; i--) { j = r() * (i + 1) | 0; t = d[i]; d[i] = d[j]; d[j] = t; }
    var cols = [], down = [];
    for (i = 0; i < 10; i++) { cols.push([]); down.push(i < 4 ? 5 : 4); }
    for (i = 0; i < 54; i++) cols[i % 10].push(d[i]);
    return { no: no, suits: suits, cols: cols, down: down, stock: d.slice(54), done: [], moves: 0, undos: 0 };
  }
  // First card of the run at the end of a column that can move together
  function runStart(col, down) { var i = col.length - 1; while (i > down && col[i - 1] === col[i] + 1 && rank(col[i]) < 13) i--; return i; }
  function canPick(s, c, i) { return i >= s.down[c] && i >= runStart(s.cols[c], s.down[c]) && i < s.cols[c].length; }
  function canDrop(s, card, to) { var t = s.cols[to]; return !t.length || rank(t[t.length - 1]) === rank(card) + 1; }
  function legal(s) {
    var out = [], a, b, i, st;
    for (a = 0; a < 10; a++) { if (!s.cols[a].length) continue; st = runStart(s.cols[a], s.down[a]);
      for (i = st; i < s.cols[a].length; i++) for (b = 0; b < 10; b++) if (b !== a && canDrop(s, s.cols[a][i], b) && !(i === 0 && !s.cols[b].length)) out.push({ from: a, at: i, to: b }); }
    return out;
  }
  function canDeal(s) { return s.stock.length > 0 && (s.cols.every(function (c) { return c.length; }) || s.cols.reduce(function (n, c) { return n + c.length; }, 0) < 10); }
  // Flip the new end card and take away finished runs. Returns what happened.
  function settle(s, list) {
    var ev = [];
    list.forEach(function (c) {
      var col = s.cols[c], n = col.length, st;
      if (n >= 13 && rank(col[n - 1]) === 1) { st = runStart(col, s.down[c]); if (n - st >= 13) { s.done.push(suit(col[n - 1])); ev.push({ type: 'run', col: c, cards: col.splice(n - 13, 13) }); } }
      if (col.length && s.down[c] >= col.length) { s.down[c] = col.length - 1; ev.push({ type: 'flip', col: c }); }
    });
    return ev;
  }
  function move(s, m) { var part = s.cols[m.from].splice(m.at); Array.prototype.push.apply(s.cols[m.to], part); s.moves++; return settle(s, [m.to, m.from]); }
  function dealRow(s) { var i; for (i = 0; i < 10; i++) s.cols[i].push(s.stock.shift()); s.moves++; return settle(s, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]); }
  function score(s) { return 500 - s.moves - s.undos + s.done.length * 100; }
  function won(s) { return s.done.length === 8; }
  function copy(s) { return { no: s.no, suits: s.suits, cols: s.cols.map(function (c) { return c.slice(); }), down: s.down.slice(), stock: s.stock.slice(), done: s.done.slice(), moves: s.moves, undos: s.undos }; }

  // ---------- Column values, shared by hints and the solver ----------
  function colValue(col, down) {
    var n = col.length, v = 0, i, run = 1;
    if (!n) return 34;
    v -= down * 11; if (down) v -= 6;
    for (i = down + 1; i < n; i++) {
      if (col[i - 1] === col[i] + 1 && rank(col[i]) < 13) { run++; v += 2.2 + run * .35; }
      else { run = 1; v -= rank(col[i - 1]) === rank(col[i]) + 1 ? 1.2 : 7 + (rank(col[i]) > rank(col[i - 1]) ? 1.5 : 0); }
    }
    if (!down && rank(col[0]) === 13) v += 6;
    return v;
  }
  function value(s) { var v = s.done.length * 62, i; for (i = 0; i < 10; i++) v += colValue(s.cols[i], s.down[i]); return v; }
  // Good moves first. Looks only at cards the player can see.
  function hints(s) {
    var base = value(s), out = [], seen = {};
    legal(s).forEach(function (m) {
      var a = s.cols[m.from], b = s.cols[m.to], part = a.slice(m.at), rest = a.slice(0, m.at), d = s.down[m.from], flip = m.at > 0 && d === m.at, g, joined = b.concat(part);
      var above = m.at > d ? a[m.at - 1] : -1, fits = above >= 0 && rank(above) === rank(a[m.at]) + 1, same = b.length && b[b.length - 1] === a[m.at] + 1;
      g = colValue(rest, flip ? d - 1 : d) + colValue(joined, s.down[m.to]) - colValue(a, d) - colValue(b, s.down[m.to]);
      if (flip) g += 5;
      var L = joined.length, full = L >= 13 && rank(joined[L - 1]) === 1 && L - runStart(joined, s.down[m.to]) >= 13; if (full) g += 90;
      if (!b.length) { if (!flip) { if (m.at === 0) return; g -= 4; if (above >= 0 && fits) return; } var k = 'e' + m.from + '-' + m.at; if (seen[k]) return; seen[k] = 1; }
      else if (fits && !(same && above !== a[m.at] + 1)) return; // would only shuffle equal cards
      out.push({ from: m.from, at: m.at, to: m.to, gain: g });
    });
    out.base = base;
    return out.sort(function (x, y) { return y.gain - x.gain; });
  }

  // ---------- Solver: a beam search in stages, one stage for each row in the stock ----------
  function solve(start, width, opts) {
    opts = opts || {};
    var cache = new Map(), N = 0, t0 = Date.now(), limit = opts.ms || 1e9, rnd = rng(77);
    function C(str, down) {
      var k = down + str, c = cache.get(k); if (c) return c;
      var a = [], i; for (i = 0; i < str.length; i++) a.push(str.charCodeAt(i) - 48);
      c = { s: str, a: a, d: down, n: a.length, v: colValue(a, down), r: a.length ? runStart(a, down) : 0, h: rnd() * 9007199254740991, t: a.length ? rank(a[a.length - 1]) : 0 };
      if (cache.size > 900000) cache.clear();
      cache.set(k, c); return c;
    }
    function str(a) { return String.fromCharCode.apply(null, a.map(function (x) { return x + 48; })); }
    function node(cols, done, parent, mv) { var v = done * 62, h = done * 1237, i; for (i = 0; i < 10; i++) { v += cols[i].v; h += cols[i].h; } N++; return { c: cols, done: done, v: v, h: h, p: parent, m: mv }; }
    function tidy(col) { // finished run, then flip
      var got = 0, a = col.a, n = col.n, d = col.d, s = col.s;
      if (n >= 13 && a[n - 1] % 13 === 0 && n - col.r >= 13) { s = s.slice(0, n - 13); n -= 13; got = 1; }
      if (n && d >= n) d = n - 1; if (got || d !== col.d) col = C(s, n ? d : 0);
      return [col, got];
    }
    function expand(x, out) {
      for (var a = 0; a < 10; a++) {
        var A = x.c[a]; if (!A.n) continue;
        var last = A.n - 1;
        for (var i = A.r; i <= last; i++) {
          var usedEmpty = false, r = rank(A.a[i]);
          for (var b = 0; b < 10; b++) {
            if (b === a) continue; var B = x.c[b];
            if (B.n ? B.t !== r + 1 : (usedEmpty || i === 0)) continue;
            if (!B.n) usedEmpty = true;
            else if (i > A.r && (B.a[B.n - 1] !== A.a[i] + 1 || B.n - B.r <= i - A.r)) continue; // only split a clean run to make a longer one
            var P = tidy(C(A.s.slice(0, i), i ? A.d : 0)), Q = tidy(C(B.s + A.s.slice(i), B.d));
            var cols = x.c.slice(); cols[a] = P[0]; cols[b] = Q[0];
            out.push(node(cols, x.done + Q[1], x, [a, i, b]));
          }
        }
      }
    }
    var stock = start.stock.slice(), front = [node(start.cols.map(function (c, i) { return C(str(c), start.down[i]); }), start.done.length, null, null)], seen = new Set([front[0].h]);
    function finish(x) { var path = []; while (x.p) { path.push(x.m); x = x.p; } return { won: true, path: path.reverse(), nodes: N, ms: Date.now() - t0 }; }
    while (true) {
      var pool = [], depth = 0, idle = 0, best = -1e9; seen = new Set(front.map(function (x) { return x.h; }));
      pool = front.slice();
      while (front.length && depth++ < 130) {
        var next = [], uniq = [], i;
        for (i = 0; i < front.length; i++) expand(front[i], next);
        for (i = 0; i < next.length; i++) { if (next[i].done === 8) return finish(next[i]); if (!seen.has(next[i].h)) { seen.add(next[i].h); uniq.push(next[i]); } }
        uniq.sort(function (p, q) { return q.v - p.v; }); front = uniq.slice(0, width);
        if (stock.length) { for (i = 0; i < front.length; i++) pool.push(front[i]); if (pool.length > width * 6) { pool.sort(function (p, q) { return q.v - p.v; }); pool.length = width * 2; } }
        if (front.length && front[0].v > best + .01) { best = front[0].v; idle = 0; } else if (++idle > (stock.length ? 9 : 26)) break;
        if (Date.now() - t0 > limit) return { won: false, timeout: true, nodes: N, ms: Date.now() - t0 };
      }
      if (!stock.length) return { won: false, nodes: N, ms: Date.now() - t0 };
      var row = stock.splice(0, 10), ready = [], guard = 0, filled = new Set(); front = [];
      pool.sort(function (p, q) { return q.v - p.v; }); pool.length = Math.min(pool.length, width * 2);
      // Every column needs a card before a deal, so fill the empty ones in the cheapest ways first
      while (pool.length && guard++ < 11) {
        var fill = [];
        pool.forEach(function (x) {
          var total = 0, hole = -1, k; for (k = 0; k < 10; k++) { total += x.c[k].n; if (!x.c[k].n) hole = k; }
          if (hole < 0 || total < 10) { ready.push(x); return; }
          for (k = 0; k < 10; k++) { var A = x.c[k]; for (var i = Math.max(1, A.r); i < A.n; i++) { var P = tidy(C(A.s.slice(0, i), A.d)), cols = x.c.slice(); cols[k] = P[0]; cols[hole] = C(A.s.slice(i), 0); var y = node(cols, x.done, x, [k, i, hole]); if (!filled.has(y.h)) { filled.add(y.h); fill.push(y); } } }
        });
        fill.sort(function (p, q) { return q.v - p.v; }); pool = fill.slice(0, width * 2);
      }
      ready.sort(function (p, q) { return q.v - p.v; });
      for (i = 0; i < ready.length && front.length < width; i++) {
        var x = ready[i];
        var got = 0, cs = x.c.map(function (c, j) { var t = tidy(C(c.s + String.fromCharCode(row[j] + 48), c.d)); got += t[1]; return t[0]; });
        front.push(node(cs, x.done + got, x, 'deal')); if (x.done + got === 8) return finish(front[front.length - 1]);
      }
    }
  }
  var api = { rank: rank, suit: suit, rng: rng, deal: deal, runStart: runStart, canPick: canPick, canDrop: canDrop, legal: legal, canDeal: canDeal, move: move, dealRow: dealRow, score: score, won: won, copy: copy, hints: hints, value: value, colValue: colValue, solve: solve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Spider = api;
})(typeof self !== 'undefined' ? self : this);
