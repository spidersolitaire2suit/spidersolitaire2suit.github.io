/* Spider Solitaire table: drawing, input, saving. The rules are in spider-engine.js. */
(function () {
  'use strict';
  var E = window.Spider, box = document.getElementById('spider'); if (!E || !box) return;
  var $ = function (id) { return document.getElementById(id); }, board = $('sdBoard'), SUITS = +box.dataset.suits, KEY = 'spider_v1_';
  var RN = ['', 'ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king'], SN = ['spades', 'hearts', 'clubs', 'diamonds'];
  function load(k) { try { return JSON.parse(localStorage.getItem(KEY + k)); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) {} }
  var small = window.matchMedia('(max-width: 720px)'), calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var opts = Object.assign({ deck: small.matches ? 'large' : 'classic', felt: 'green', back: '0', dim: true, relax: false, sound: true }, load('opts'));
  var blank = { played: 0, won: 0, streak: 0, best: 0, time: 0, moves: 0, run: 0 }, stats = Object.assign({}, blank, load('stats' + SUITS));
  var g, s, ids, nodes = [], geo = {}, cur = { c: 0, i: -1 }, hintAt = 0, plan = null, busy = false, playing = null, clock = null, keys = false, worker = null, asked = 0, toastT;

  /* ---------- Deals ---------- */
  function winnable(i) { var d = window.SpiderDeals[SUITS], n = d[0] - d[1].length; i = i % n; var no = i + 1; d[1].forEach(function (bad) { if (bad <= no) no++; }); return no; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function daily() { var d = new Date(); return winnable(Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 864e5) * 37 + 11); }
  function begin(no, kind, quiet) {
    stopPlay(); if (g && g.log.length && !g.over) lose();
    g = { no: no, kind: kind, log: [], pos: 0, acts: 0, time: 0, over: false, help: false }; plan = null; hintAt = 0;
    replay(0); store(); draw(quiet ? 'still' : 'deal'); if (!quiet) { noise('deal'); say('New game. Number ' + no + '.'); }
  }
  function lose() { if (g.help) return; stats.played++; stats.streak = 0; save('stats' + SUITS, stats); }
  function store() { save('game' + SUITS, g.over ? null : g); }

  /* ---------- State, with an id for every card so it can be animated ---------- */
  function fresh() { var i, c = []; for (i = 0; i < 10; i++) c.push([]); for (i = 0; i < 54; i++) c[i % 10].push(i); var st = []; for (i = 54; i < 104; i++) st.push(i); return { cols: c, stock: st, done: [] }; }
  function apply(op) {
    var ev;
    if (op === 'deal') { ev = E.dealRow(s); for (var i = 0; i < 10; i++) ids.cols[i].push(ids.stock.shift()); }
    else { ev = E.move(s, { from: op[0], at: op[1], to: op[2] }); Array.prototype.push.apply(ids.cols[op[2]], ids.cols[op[0]].splice(op[1])); }
    ev.forEach(function (e) { if (e.type === 'run') { var c = ids.cols[e.col]; ids.done.push(c.splice(c.length - 13)); } });
    return ev;
  }
  function replay(n) { s = E.deal(g.no, SUITS); ids = fresh(); for (var i = 0; i < n; i++) apply(g.log[i]); g.pos = n; }
  function act(op) {
    if (g.over) return; g.log.length = g.pos; g.log.push(op); g.pos++; g.acts++; hintAt = 0;
    if (plan) { if (plan.length && String(plan[0]) === String(op)) plan.shift(); else plan = null; }
    var ev = apply(op), run = ev.some(function (e) { return e.type === 'run'; }); tick();
    draw(op === 'deal' ? 'row' : run ? 'run' : 'move'); noise(run ? 'run' : op === 'deal' ? 'deal' : 'card');
    if (run) { var left = 8 - s.done.length; say(left ? 'Run complete! ' + left + ' to go.' : 'You win!', true); }
    if (E.won(s)) return win(); store(); if (!run) stuck();
  }
  function undo() { if (!g.pos || g.over) return; stopPlay(); plan = null; replay(g.pos - 1); g.acts++; hintAt = 0; store(); draw('move'); noise('card'); hush(); }
  function redo() { if (g.pos >= g.log.length || g.over) return; stopPlay(); plan = null; replay(g.pos + 1); g.acts++; hintAt = 0; store(); draw('move'); noise('card'); hush(); }
  function score() { return Math.max(0, 500 - g.acts + s.done.length * 100); }
  function mayDeal() { return s.stock.length && (opts.relax || E.canDeal(s)); }
  function dealNow() {
    if (g.over) return; if (!s.stock.length) return say('The stock is empty. No more rows to deal.', true);
    if (!mayDeal()) { s.cols.forEach(function (c, i) { if (!c.length) slots[i].classList.add('ask'); }); setTimeout(function () { slots.forEach(function (x) { x.classList.remove('ask'); }); }, 1600); return say('Put a card in every empty column first. Then you can deal.', true); }
    act('deal'); if (!g.over && s.done.length < 8) say(s.stock.length ? s.stock.length / 10 + (s.stock.length === 10 ? ' row' : ' rows') + ' left in the stock.' : 'That was the last row.', false);
  }
  function stuck() { if (s.stock.length || E.hints(s).length || s.cols.some(function (c) { return !c.length; })) return; info('No more moves', '<p>There is no useful move left and the stock is empty. Go back a few moves, or start again.</p>', [['Undo', undo], ['Find my way back', goBack], ['New game', openNew, 1]]); }

  /* ---------- Drawing ---------- */
  var slots = [], piles = [], stockEl;
  function build() {
    var i, d; for (i = 0; i < 10; i++) { d = document.createElement('div'); d.className = 'slot'; board.appendChild(d); slots.push(d); }
    for (i = 0; i < 8; i++) { d = document.createElement('div'); d.className = 'slot pile'; board.appendChild(d); piles.push(d); }
    stockEl = document.createElement('button'); stockEl.type = 'button'; stockEl.className = 'stock'; stockEl.tabIndex = -1; board.appendChild(stockEl); stockEl.addEventListener('click', dealNow);
    for (i = 0; i < 104; i++) { d = document.createElement('div'); d.className = 'c'; d.dataset.id = i; board.appendChild(d); nodes.push(d); }
  }
  function measure() {
    var full = box.classList.contains('max') || document.fullscreenElement === box, W = board.clientWidth, H;
    if (full) { H = window.innerHeight - box.querySelector('.sd-top').offsetHeight - box.querySelector('.sd-tools').offsetHeight - 44; }
    else H = small.matches ? Math.max(360, Math.min(window.innerHeight - 318, W * 1.5)) : Math.max(430, Math.min(window.innerHeight - 226, 860));
    var gap = W < 560 ? 3 : Math.min(26, W * .016), w = Math.min((W - gap * 9) / 10, H * .24 / 1.4); gap = Math.min((W - w * 10) / 9, w * .34);
    geo = { W: W, H: H, w: w, h: w * 1.4, gap: gap, x0: (W - w * 10 - gap * 9) / 2 }; geo.top = geo.h + Math.max(10, geo.h * .12);
    board.style.height = H + 'px'; board.style.setProperty('--w', w + 'px'); board.style.setProperty('--h', geo.h + 'px');
  }
  function colX(c) { return geo.x0 + c * (geo.w + geo.gap); }
  function colY(c) { // y position of every card in a column
    var n = s.cols[c].length, d = s.down[c], big = opts.deck === 'large', up = geo.h * (big ? .36 : .27), dn = geo.h * .115, room = geo.H - geo.top - geo.h - 4, need = d * dn + Math.max(0, n - 1 - d) * up, k = need > room ? room / need : 1, y = geo.top, out = [];
    if (k < 1) { var dn2 = Math.max(geo.h * .05, dn * k); up = Math.min(up, (room - d * dn2) / Math.max(1, n - 1 - d)); dn = dn2; }
    for (var i = 0; i < n; i++) { out.push(y); y += i < d ? dn : up; }
    out.up = up; return out;
  }
  function put(id, x, y, z, card, cls, delay) {
    var e = nodes[id], t = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)', was = e.dataset.f;
    e.style.transitionDelay = delay ? delay + 'ms' : ''; if (e.style.transform !== t) { e.style.transform = t; e.style.zIndex = z + (e.dataset.on ? 300 : 0); if (e.dataset.on) setTimeout(function () { e.style.zIndex = e.dataset.z; }, 240 + (delay || 0)); } else e.style.zIndex = z;
    e.dataset.z = z; e.dataset.on = 1; e.dataset.x = x; e.dataset.y = y;
    var f = card < 0 ? 'b' : String(card); e.className = 'c ' + (card < 0 ? 'bk' : 'r' + card % 13 + ' s' + (card / 13 | 0)) + (cls || '') + (was === 'b' && f !== 'b' && !calm.matches ? ' flip' : ''); e.dataset.f = f;
  }
  function draw(how) {
    if (how === 'still' || calm.matches) { board.classList.add('still'); }
    var c, i, first = how === 'deal';
    if (first) { board.classList.add('still'); for (i = 0; i < 104; i++) { nodes[i].dataset.f = 'b'; nodes[i].className = 'c bk'; nodes[i].style.transform = 'translate3d(' + colX(9) + 'px,0,0)'; } board.offsetWidth; if (!calm.matches) board.classList.remove('still'); }
    for (c = 0; c < 10; c++) {
      var y = colY(c), st = E.runStart(s.cols[c], s.down[c]), n = s.cols[c].length;
      slots[c].style.transform = 'translate(' + colX(c) + 'px,' + geo.top + 'px)';
      for (i = 0; i < n; i++) put(ids.cols[c][i], colX(c), y[i], 10 + i, i < s.down[c] ? -1 : s.cols[c][i], (opts.dim && i >= s.down[c] && i < st ? ' dim' : '') + (i < n - 1 ? ' under' : ''), first ? (i * 10 + c) * 16 : how === 'row' && i === n - 1 ? c * 45 : 0);
    }
    var step = Math.min(geo.w * .5, (colX(8) - geo.x0 - geo.w * 2) / 8);
    for (i = 0; i < 8; i++) { piles[i].style.transform = 'translate(' + (geo.x0 + i * step) + 'px,0)'; }
    ids.done.forEach(function (run, k) { run.forEach(function (id, j) { put(id, geo.x0 + k * step, 0, 20 + k * 14 + j, s.done[k] * 13 + 12 - j, j < 12 ? ' under' : '', how === 'run' && k === ids.done.length - 1 ? (12 - j) * 28 : 0); }); });
    var rows = Math.ceil(s.stock.length / 10), off = Math.min(9, geo.w * .13);
    ids.stock.forEach(function (id, k) { var r = rows - 1 - (k / 10 | 0); put(id, colX(9) - r * off, 0, 30 + r, -1, k % 10 ? ' gone' : ''); });
    stockEl.style.cssText = 'width:' + (geo.w + (rows - 1) * off) + 'px;transform:translate(' + (colX(9) - Math.max(0, rows - 1) * off) + 'px,0)'; stockEl.setAttribute('aria-label', 'Deal a new row. ' + rows + ' left.'); stockEl.classList.toggle('empty', !rows);
    board.dataset.deck = opts.deck; board.dataset.back = opts.back; box.dataset.felt = opts.felt;
    $('sdScore').textContent = score(); $('sdMoves').textContent = g.acts; $('sdNo').textContent = '#' + g.no; time();
    $('sdUndo').disabled = !g.pos || g.over; $('sdRedo').disabled = g.pos >= g.log.length || g.over; cursor();
    if (board.classList.contains('still')) requestAnimationFrame(function () { requestAnimationFrame(function () { if (!calm.matches) board.classList.remove('still'); }); });
  }
  function time() { var t = g.time; $('sdTime').textContent = fmt(t); }
  function fmt(t) { return (t / 60 | 0) + ':' + ('0' + t % 60).slice(-2); }
  function tick() { if (clock) return; clock = setInterval(function () { if (document.hidden || g.over || !g.log.length || box.querySelector('dialog[open]')) return; g.time++; time(); if (g.time % 5 === 0) store(); }, 1000); }

  /* ---------- Messages and sound ---------- */
  function say(t, show) { $('sdLive').textContent = t; if (!show) return; var b = $('sdToast'); b.textContent = t; b.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(hush, 2800); }
  function hush() { $('sdToast').classList.remove('on'); }
  var ac; function noise(k) {
    if (!opts.sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { return; }
    var t = ac.currentTime;
    function tap(at, v) { var n = ac.sampleRate * .05 | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0), i; for (i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 5); var q = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain(); q.buffer = b; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = .7; a.gain.value = v; q.connect(f); f.connect(a); a.connect(ac.destination); q.start(at); }
    function tone(at, hz, len) { var o = ac.createOscillator(), a = ac.createGain(); o.type = 'triangle'; o.frequency.value = hz; a.gain.setValueAtTime(.0001, at); a.gain.linearRampToValueAtTime(.09, at + .015); a.gain.exponentialRampToValueAtTime(.0001, at + len); o.connect(a); a.connect(ac.destination); o.start(at); o.stop(at + len); }
    if (k === 'card') tap(t, .32); else if (k === 'deal') for (var i = 0; i < 10; i++) tap(t + i * .045, .2); else if (k === 'run') [523, 659, 784].forEach(function (h, i) { tone(t + i * .08, h, .35); }); else if (k === 'win') [523, 659, 784, 1047, 1319].forEach(function (h, i) { tone(t + i * .12, h, .6); });
  }

  /* ---------- Moving cards ---------- */
  function find(id) { for (var c = 0; c < 10; c++) { var i = ids.cols[c].indexOf(id); if (i >= 0) return { c: c, i: i }; } return null; }
  function bestTo(c, i) {
    var card = s.cols[c][i], best = -1, v = -1; for (var b = 0; b < 10; b++) { if (b === c || !E.canDrop(s, card, b)) continue; var t = s.cols[b], x = !t.length ? (i ? 1 : -1) : t[t.length - 1] === card + 1 ? 100 + t.length - E.runStart(t, s.down[b]) : 50 - s.down[b]; if (x > v) { v = x; best = b; } } return best;
  }
  function name(card) { return RN[E.rank(card)] + ' of ' + SN[E.suit(card)]; }
  function tap(c, i) {
    if (i < s.down[c]) return; if (!E.canPick(s, c, i)) { shake(c, i); var st = E.runStart(s.cols[c], s.down[c]); return say('That card is blocked. Move the ' + name(s.cols[c][st]) + ' first.', true); }
    var b = bestTo(c, i); if (b < 0) { shake(c, i); return say('No place for the ' + name(s.cols[c][i]) + ' right now.', true); } act([c, i, b]);
  }
  function shake(c, i) { for (; i < s.cols[c].length; i++) (function (e) { e.classList.add('no'); setTimeout(function () { e.classList.remove('no'); }, 400); })(nodes[ids.cols[c][i]]); }
  var drag = null;
  board.addEventListener('pointerdown', function (e) {
    var t = e.target.closest('.c'); if (!t || e.button || g.over) return; stopPlay(); keys = false; cursor(); var p = find(+t.dataset.id); if (!p) return; 
    drag = { id: e.pointerId, c: p.c, i: p.i, x: e.clientX, y: e.clientY, on: false, ok: E.canPick(s, p.c, p.i) }; clearHint();
  });
  window.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) { if (!drag.ok || Math.hypot(dx, dy) < 6) return; drag.on = true; drag.set = ids.cols[drag.c].slice(drag.i).map(function (id) { return nodes[id]; }); drag.set.forEach(function (n, k) { n.classList.add('drag'); n.style.zIndex = 900 + k; }); for (var b = 0; b < 10; b++) if (b !== drag.c && E.canDrop(s, s.cols[drag.c][drag.i], b)) (s.cols[b].length ? nodes[ids.cols[b][ids.cols[b].length - 1]] : slots[b]).classList.add('into'); }
    drag.set.forEach(function (n) { n.style.transform = 'translate3d(' + (+n.dataset.x + dx) + 'px,' + (+n.dataset.y + dy) + 'px,0)'; }); drag.dx = dx; drag.dy = dy;
  });
  function drop(e) {
    if (!drag || e.pointerId !== drag.id) return; var d = drag; drag = null; board.querySelectorAll('.into').forEach(function (n) { n.classList.remove('into'); });
    if (!d.on) { if (e.type === 'pointerup') tap(d.c, d.i); return; }
    d.set.forEach(function (n) { n.classList.remove('drag'); });
    var x = colX(d.c) + d.dx, best = -1, near = geo.w * .85; for (var b = 0; b < 10; b++) if (b !== d.c && E.canDrop(s, s.cols[d.c][d.i], b) && !(d.i === 0 && !s.cols[b].length) && Math.abs(colX(b) - x) < near) { near = Math.abs(colX(b) - x); best = b; }
    if (best >= 0 && e.type === 'pointerup') act([d.c, d.i, best]); else draw('move');
  }
  window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop);

  /* ---------- Hints and solver ---------- */
  function clearHint() { board.querySelectorAll('.glow,.goal').forEach(function (n) { n.classList.remove('glow', 'goal'); }); }
  function light(op) {
    clearHint(); if (op === 'deal') { stockEl.classList.add('glow'); return say(mayDeal() ? 'Deal a new row.' : 'Fill the empty columns, then deal.', true); }
    ids.cols[op[0]].slice(op[1]).forEach(function (id) { nodes[id].classList.add('glow'); }); var t = ids.cols[op[2]]; (t.length ? nodes[t[t.length - 1]] : slots[op[2]]).classList.add('goal');
    var to = s.cols[op[2]]; say('Move the ' + name(s.cols[op[0]][op[1]]) + (to.length ? ' onto the ' + name(to[to.length - 1]) : ' to the empty column') + '.', true); setTimeout(clearHint, 2600);
  }
  function hint() {
    if (g.over) return; stopPlay(); if (plan && plan.length) return light(plan[0]);
    var h = E.hints(s), good = h.filter(function (x) { return x.gain > -3; }); if (!good.length) good = h.slice(0, 1);
    if (!good.length || hintAt >= good.length) { hintAt = 0; if (s.stock.length) return light('deal'); if (!good.length) return say('No useful move left. Try Undo.', true); }
    var m = good[hintAt++]; light([m.from, m.at, m.to]);
  }
  function ask(type, done) {
    if (!window.Worker) return say('Your browser cannot run the solver.', true);
    if (worker) worker.terminate(); worker = new Worker(box.dataset.base + 'spider-worker.js'); var id = ++asked;
    worker.onmessage = function (e) { if (e.data.id === id) { worker.terminate(); worker = null; done(e.data); } }; worker.onerror = function () { worker = null; info('The solver stopped', '<p>Something went wrong. Please try again.</p>', [['Close', null, 1]]); };
    worker.postMessage({ id: id, type: type, no: g.no, suits: SUITS, log: g.log.slice(0, g.pos) });
  }
  function quit() { asked++; if (worker) { worker.terminate(); worker = null; } }
  function canWin() {
    if (g.over) return; stopPlay(); info('Can I still win?', '<div class="think"><i></i><p>Checking thousands of ways to play on&hellip;</p></div>', [['Cancel', quit]]);
    ask('solve', function (r) {
      if (r.won) { var left = r.path.length; info('Yes, you can still win', '<p>The solver found a way to finish from here in ' + left + (left === 1 ? ' move.' : ' moves.') + '</p><p class="small">The solver can see the face-down cards. Finding the way yourself is the fun part.</p>', [['Show me the next move', function () { plan = r.path; light(plan[0]); }], ['Watch it finish', function () { plan = r.path; watch(); }], ['Keep playing', null, 1]]); }
      else info('No win found', '<p>The solver tried ' + (r.nodes < 1000 ? 'every move it could find' : (Math.round(r.nodes / 1000) * 1000).toLocaleString('en-US') + ' positions') + ' and found no way to win from here. ' + (SUITS === 4 ? 'With 4 suits it can miss one, so this is not proof.' : 'The game is very likely lost.') + '</p>', [['Find my way back', goBack], ['New game', openNew], ['Keep playing', null, 1]]);
    });
  }
  function goBack() {
    info('Looking back', '<div class="think"><i></i><p>Finding the last point where you could still win&hellip;</p></div>', [['Cancel', quit]]);
    ask('back', function (r) {
      if (!r.won) return info('No way back found', '<p>The solver found no win for this deal, even from the start. It may be one of the rare deals that can&rsquo;t be won.</p>', [['New game', openNew, 1], ['Close', null]]);
      var n = g.pos - r.at; info('Go back ' + n + (n === 1 ? ' move' : ' moves'), '<p>From there, the game can still be won.</p>', [['Go back', function () { g.acts += 1; replay(r.at); plan = null; store(); draw('move'); say('You can win from here.', true); }, 1], ['Stay here', null]]);
    });
  }
  function watch() { g.help = true; stopPlay(); box.classList.add('auto'); say('The solver is playing. Press any card to stop.', true); playing = setInterval(function () { if (!plan || !plan.length || g.over) return stopPlay(); act(plan[0]); }, calm.matches ? 700 : 330); }
  function stopPlay() { if (!playing) return; clearInterval(playing); playing = null; box.classList.remove('auto'); }

  /* ---------- Winning ---------- */
  function win() {
    stopPlay(); g.over = true; store(); var sc = score(), lines = '';
    if (!g.help) {
      stats.played++; stats.won++; stats.streak++; stats.run = Math.max(stats.run, stats.streak); var nb = sc > stats.best, nt = !stats.time || g.time < stats.time; stats.best = Math.max(stats.best, sc); if (nt) stats.time = g.time; stats.moves = stats.moves ? Math.min(stats.moves, g.acts) : g.acts; save('stats' + SUITS, stats);
      if (g.kind === 'daily') save('daily' + SUITS, today()); lines = (nb ? '<p class="best">New best score!</p>' : '') + (nt && !nb ? '<p class="best">New best time!</p>' : '');
    } else lines = '<p class="small">The solver helped, so this game is not in your statistics.</p>';
    draw('run'); setTimeout(function () { noise('win'); party(); }, 500);
    setTimeout(function () { info(g.help ? 'Solved' : 'You win!', lines + '<dl class="tiles"><div><dt>Score</dt><dd>' + sc + '</dd></div><div><dt>Moves</dt><dd>' + g.acts + '</dd></div><div><dt>Time</dt><dd>' + fmt(g.time) + '</dd></div></dl><p class="small">1,300 points minus ' + g.acts + ' moves.</p>', [['Copy result', copyResult, 0, 1], ['New game', openNew, 1]]); }, calm.matches ? 300 : 1900);
  }
  function copyResult(b) { var t = 'Spider Solitaire ' + SUITS + (SUITS === 1 ? ' suit' : ' suits') + ', game #' + g.no + ': ' + score() + ' points, ' + g.acts + ' moves, ' + fmt(g.time) + '. ' + location.origin + location.pathname; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { b.textContent = 'Copied'; }, function () { b.textContent = 'Could not copy'; }); }
  function party() {
    if (calm.matches) return; var cv = $('sdParty'), x = cv.getContext('2d'), W = cv.width = box.clientWidth, H = cv.height = box.clientHeight, img = new Image(), P = [], t0 = performance.now(), w = Math.max(34, geo.w * .7); img.src = getComputedStyle(nodes[0]).backgroundImage.replace(/^url\("?|"?\)$/g, '');
    for (var i = 0; i < 70; i++) P.push({ x: W * (.15 + Math.random() * .7), y: H + 40 + Math.random() * 160, vx: (Math.random() - .5) * 7, vy: -(H * .019 + Math.random() * H * .013), r: Math.random() * 6, vr: (Math.random() - .5) * .22, c: Math.random() * 13 | 0, s: Math.random() * SUITS | 0, f: Math.random() * 6 });
    cv.classList.add('on'); (function frame(t) { var go = t - t0 < 4200; x.clearRect(0, 0, W, H); P.forEach(function (p) { p.vy += H * .00042; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.f += .09; x.save(); x.translate(p.x, p.y); x.rotate(p.r); var k = Math.cos(p.f); x.scale(k, 1); var sw = img.width / 13, sh = img.height / 5; if (img.complete && sw) x.drawImage(img, (k > 0 ? p.c : +opts.back) * sw, (k > 0 ? p.s : 4) * sh, sw, sh, -w / 2, -w * .7, w, w * 1.4); x.restore(); }); if (go) requestAnimationFrame(frame); else { x.clearRect(0, 0, W, H); cv.classList.remove('on'); } })(t0);
  }

  /* ---------- Dialogs ---------- */
  function info(title, html, buttons) {
    var d = $('dlgInfo'), f = $('dlgInfoF'); $('dlgInfoT').textContent = title; $('dlgInfoB').innerHTML = html; f.innerHTML = '';
    buttons.forEach(function (b) { var x = document.createElement('button'); x.type = 'button'; x.textContent = b[0]; if (b[2]) x.className = 'main'; x.onclick = function () { if (!b[3]) d.close(); if (b[1]) b[1](x); }; f.appendChild(x); }); if (!d.open) d.showModal();
  }
  $('dlgInfo').addEventListener('cancel', quit);
  function openNew() { stopPlay(); var done = load('daily' + SUITS) === today(); $('dailyNote').textContent = done ? 'You already won today’s deal. Play it again?' : 'One new winnable deal every day.'; $('dlgNew').showModal(); }
  function showStats() {
    stopPlay(); var p = stats.played, r = function (k, v) { return '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>'; };
    info('Your statistics, ' + SUITS + (SUITS === 1 ? ' suit' : ' suits'), '<dl class="tiles">' + r('Games', p) + r('Wins', stats.won) + r('Win rate', p ? Math.round(100 * stats.won / p) + '%' : '-') + r('Best score', stats.best || '-') + r('Best time', stats.time ? fmt(stats.time) : '-') + r('Fewest moves', stats.moves || '-') + r('Streak', stats.streak) + r('Best streak', stats.run) + '</dl><p class="small">Saved only in this browser.</p>', [['Clear', function () { info('Clear your statistics?', '<p>This can&rsquo;t be undone.</p>', [['Clear', function () { stats = Object.assign({}, blank); save('stats' + SUITS, stats); }], ['Keep', null, 1]]); }], ['Done', null, 1]]);
  }
  box.querySelectorAll('[data-close]').forEach(function (b) { b.onclick = function () { b.closest('dialog').close(); }; });
  box.querySelectorAll('dialog').forEach(function (d) { d.addEventListener('click', function (e) { if (e.target === d) { if (d.id === 'dlgInfo') quit(); d.close(); } }); });
  box.querySelectorAll('[data-new]').forEach(function (b) { b.onclick = function () { $('dlgNew').close(); var k = b.dataset.new, n; if (k === 'again') return begin(g.no, g.kind); n = k === 'win' ? winnable(Math.random() * 1e6 | 0) : k === 'daily' ? daily() : 1 + Math.random() * 999998 | 0; begin(n, k); }; });
  $('sdPick').onsubmit = function (e) { e.preventDefault(); $('dlgNew').close(); begin(Math.min(999999, Math.max(1, +$('sdPickNo').value | 0)), 'number'); };
  [['optDeck', 'deck'], ['optFelt', 'felt'], ['optBack', 'back'], ['optDim', 'dim'], ['optRelax', 'relax'], ['optSound', 'sound']].forEach(function (o) { var e = $(o[0]), ck = e.type === 'checkbox'; if (ck) e.checked = opts[o[1]]; else e.value = opts[o[1]]; e.onchange = function () { opts[o[1]] = ck ? e.checked : e.value; save('opts', opts); draw('still'); }; });
  $('sdNew').onclick = openNew; $('sdUndo').onclick = undo; $('sdRedo').onclick = redo; $('sdHint').onclick = hint; $('sdAsk').onclick = canWin; $('sdStats').onclick = showStats; $('sdOptions').onclick = function () { stopPlay(); $('dlgOpt').showModal(); };
  function full() { if (document.fullscreenElement) document.exitFullscreen(); else if (box.requestFullscreen) box.requestFullscreen().catch(function () { box.classList.toggle('max'); size(); }); else { box.classList.toggle('max'); document.documentElement.style.overflow = box.classList.contains('max') ? 'hidden' : ''; size(); } }
  $('sdFull').onclick = full; document.addEventListener('fullscreenchange', function () { setTimeout(size, 60); });

  /* ---------- Keyboard ---------- */
  function cursor() { board.querySelectorAll('.cur').forEach(function (n) { n.classList.remove('cur'); }); if (!keys || document.activeElement !== board) return; var c = s.cols[cur.c]; if (!c.length) { slots[cur.c].classList.add('cur'); return; } var st = E.runStart(c, s.down[cur.c]); cur.i = Math.max(st, Math.min(c.length - 1, cur.i < 0 ? st : cur.i)); ids.cols[cur.c].slice(cur.i).forEach(function (id) { nodes[id].classList.add('cur'); }); }
  function read() { var c = s.cols[cur.c]; say('Column ' + (cur.c + 1) + (c.length ? ', ' + name(c[cur.i]) + (c.length - cur.i > 1 ? ' and ' + (c.length - cur.i - 1) + ' more' : '') + ', ' + s.down[cur.c] + ' face down' : ', empty')); }
  document.addEventListener('keydown', function (e) {
    if (e.altKey || box.querySelector('dialog[open]') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; var on = document.activeElement === board || board.contains(document.activeElement), k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { if (!on && document.activeElement !== document.body) return; e.preventDefault(); return k === 'y' || e.shiftKey ? redo() : undo(); } if (e.ctrlKey || e.metaKey) return;
    if (on) {
      if (k === 'arrowleft' || k === 'arrowright') { e.preventDefault(); if (keys) cur.c = (cur.c + (k === 'arrowleft' ? 9 : 1)) % 10; keys = true; cur.i = -1; cursor(); return read(); }
      if (k === 'arrowup' || k === 'arrowdown') { e.preventDefault(); keys = true; cur.i += k === 'arrowup' ? -1 : 1; cursor(); return read(); }
      if (k === 'enter') { e.preventDefault(); keys = true; cursor(); if (s.cols[cur.c].length) tap(cur.c, cur.i); cur.i = -1; return cursor(); }
      if (k === ' ') { e.preventDefault(); return dealNow(); }
    }
    if (k === 'u') undo(); else if (k === 'r') redo(); else if (k === 'h') hint(); else if (k === 'n') { e.preventDefault(); openNew(); } else if (k === 'f') full(); else if (k === 'm') { opts.sound = !opts.sound; $('optSound').checked = opts.sound; save('opts', opts); say(opts.sound ? 'Sound on' : 'Sound off', true); }
  });
  board.addEventListener('focus', cursor); board.addEventListener('blur', cursor);

  /* ---------- Start ---------- */
  function size() { measure(); draw('still'); }
  var lastW = window.innerWidth; window.addEventListener('resize', function () { if (small.matches && window.innerWidth === lastW && !document.fullscreenElement) return; lastW = window.innerWidth; size(); });
  build(); measure(); var old = load('game' + SUITS);
  if (old && old.no && Array.isArray(old.log)) { g = old; try { replay(Math.min(old.pos, old.log.length)); draw('still'); if (g.log.length) tick(); } catch (e) { g = null; } }
  if (!g) { var seen = load('seen' + SUITS); save('seen' + SUITS, 1); begin(seen ? winnable(Math.random() * 1e6 | 0) : daily(), seen ? 'win' : 'daily', true); }
  if (small.matches) requestAnimationFrame(size);
})();
