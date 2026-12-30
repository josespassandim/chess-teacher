{
const $ = id => document.getElementById(id);
const { Position, START, name, sq, FROM, TO, PROMO } = Engine;
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const PCN = { P: 'peão', N: 'cavalo', B: 'bispo', R: 'torre', Q: 'dama', K: 'rei' };
const LV = [['Aprendiz', 'Vê um lance à frente e engana-se muitas vezes'], ['Amador', 'Vê dois lances e ainda se distrai'],
  ['Praticante', 'Castiga erros simples'], ['Clube', 'Não oferece peças'], ['Forte', 'Pensa quase dois segundos por lance']];
const SVG = {};
for (const k in PIECES) SVG[k] = `<svg viewBox="0 0 45 45" aria-hidden="true">${PIECES[k].replaceAll('#000', '#14213f').replaceAll('#fff', k[0] === 'w' ? '#fffdf6' : '#dbe6fb')}</svg>`;
const key = p => (p > 8 ? 'b' : 'w') + '.PNBRQK'[p & 7];
const cl = c => c ? 'b' : 'w', cn = c => c === 'b' ? 'pretas' : 'brancas';

// ---------- Dados guardados: neste aparelho e, com sessão iniciada, na conta ----------
const KEY = 'escola-xadrez-1';
// pz e ln: [certos ou feitos, falhas ou sem erros, caixa de revisão, dia da próxima revisão, última vez]
// fn: [vezes, 100 - melhor número de lances]; dy: dias com desafio do dia feito; rt: [nível em desafios, n]
const S = { ep: 0, pz: {}, ln: {}, gm: {}, fn: {}, dy: {}, rt: null, nt: 'pt', game: null };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}
let cloud = null, cTimer = 0, cBusy = false, cDirty = false;
const part = () => ({ ep: S.ep, pz: S.pz, ln: S.ln, gm: S.gm, fn: S.fn, dy: S.dy, rt: S.rt });
const wipe = () => { S.pz = {}; S.ln = {}; S.gm = {}; S.fn = {}; S.dy = {}; S.rt = null; };
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const GAP = [0, 1, 3, 7, 16, 35, 80]; // dias até à próxima revisão, por caixa
// Converte o progresso da fase 1, que só tinha dois contadores
function norm() {
  const t = today();
  for (const k in S.ln) { const v = S.ln[k]; if (v.length < 5) S.ln[k] = [v[0] || 0, v[1] || 0, Math.min(v[1] || 0, 2) || 1, t, 0]; }
  for (const k in S.pz) { const v = S.pz[k]; if (v.length < 5) S.pz[k] = [v[0] || 0, v[1] || 0, 0, v[1] && !v[0] ? t : 0, 0]; }
}
norm();
function save(sync = true) {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  if (sync && cloud) { cDirty = true; clearTimeout(cTimer); cTimer = setTimeout(push, 1200); }
}
async function push() {
  if (cBusy || !cDirty) return;
  cBusy = true; cDirty = false;
  try { await cloud.set(JSON.parse(JSON.stringify(part()))); } catch {}
  cBusy = false; if (cDirty) push();
}
// Junta dois registos: contadores ficam com o maior valor, a revisão com a mais recente; um recomeço (ep maior) ganha sempre
function merge(o) {
  if (!o || typeof o !== 'object' || (o.ep | 0) < S.ep) return;
  if ((o.ep | 0) > S.ep) { S.ep = o.ep | 0; wipe(); }
  for (const g of ['pz', 'ln', 'gm', 'fn', 'dy']) for (const [k, v] of Object.entries(o[g] || {})) {
    if (!Array.isArray(v)) continue;
    const y = v.map(n => +n || 0), x = S[g][k] || [];
    if (g === 'pz' || g === 'ln') S[g][k] = [0, 1].map(i => Math.max(x[i] || 0, y[i] || 0)).concat(((y[4] || 0) > (x[4] || 0) || !x.length ? y : x).slice(2));
    else S[g][k] = y.map((n, i) => Math.max(n, x[i] || 0));
  }
  if (Array.isArray(o.rt) && (+o.rt[1] || 0) > (S.rt?.[1] || 0)) S.rt = [+o.rt[0] || 800, +o.rt[1]];
  norm();
}
(async () => {
  try {
    const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]);
    const id = db && user && await user.id();
    if (!id) return;
    const doc = db.doc(`data/users/${id}/progress`), snap = await doc.get();
    if (snap.metadata?.fromCache) return;
    if (snap.exists) merge(snap.data());
    cloud = doc; save(); paintAll();
  } catch {}
})();
const inc = (g, k, i, n) => { (S[g][k] ||= Array(n).fill(0))[i]++; save(); };

// ---------- Notação ----------
const PT = { N: 'C', B: 'B', R: 'T', Q: 'D', K: 'R' };
const fmt = s => S.nt === 'pt' ? s.replace(/[NBRQK]/g, c => PT[c]) : s;
const txt = s => s.replace(/\{(.+?)\}/g, (_, m) => `<b>${fmt(m)}</b>`);
const plain = s => s.replace(/\{(.+?)\}/g, (_, m) => fmt(m));
for (const o of OPENINGS) { const notes = {}; for (const l of o.lines) {
  l.op = o; l.san = l.moves.map(m => m.split(' ')[0]);
  l.note = l.moves.map((m, i) => { const k = l.san.slice(0, i + 1).join(' '), t = m.slice(l.san[i].length + 1); notes[k] ||= t; return t || notes[k] || ''; });
  const P = new Position(); l.uci = l.san.map(x => { const m = P.fromSan(x), u = P.uci(m); P.make(m); return u; });
} }
const LINES = OPENINGS.flatMap(o => o.lines);
const lineBy = id => LINES.find(l => l.id === id);
const replay = (moves, start = START) => { const P = new Position(start); for (const u of moves) P.make(P.fromUci(u)); return P; };

// ---------- Motor em segundo plano ----------
let wk = null, askId = 0; const wait = {};
const local = q => { const P = replay(q.moves, q.start), r = q.level ? Engine.play(P, q.level) : Engine.best(P, q.ms); return { move: r && P.uci(r.m), score: r && r.s }; };
try {
  wk = new Worker('engine.js');
  wk.onmessage = e => { wait[e.data.id]?.ok(e.data); delete wait[e.data.id]; };
  wk.onerror = e => { e.preventDefault?.(); wk = null; for (const i in wait) { const w = wait[i]; delete wait[i]; w.ok(local(w.q)); } };
} catch { wk = null; }
const ask = q => new Promise(ok => {
  q.id = ++askId;
  if (wk) { wait[q.id] = { ok, q }; wk.postMessage(q); } else setTimeout(() => ok(local(q)), 60);
});

// ---------- Tabuleiro ----------
class Board {
  constructor(el, onMove) {
    this.el = el; this.onMove = onMove; this.flip = false; this.can = null; this.sel = -1; this.P = new Position(); this.last = 0; this.arrows = [];
    this.cells = Array.from({ length: 64 }, () => { const b = document.createElement('button'); b.type = 'button'; b.className = 'sq'; el.append(b); return b; });
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('class', 'arrows'); this.svg.setAttribute('viewBox', '0 0 8 8'); el.append(this.svg);
    el.addEventListener('pointerdown', e => this.down(e));
    el.addEventListener('pointermove', e => this.move(e));
    el.addEventListener('pointerup', e => this.up(e));
    el.addEventListener('pointercancel', () => this.drop());
    el.addEventListener('click', e => { if (e.detail === 0) this.tap(this.sqOf(e.target)); });
    el.addEventListener('keydown', e => {
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key], i = this.cells.indexOf(e.target);
      if (d && i >= 0) { e.preventDefault(); this.cells[i + d]?.focus(); }
    });
  }
  at(i) { const r = i >> 3, f = i & 7; return this.flip ? r * 16 + 7 - f : (7 - r) * 16 + f; }
  cell(s) { const r = s >> 4, f = s & 7; return this.cells[this.flip ? r * 8 + 7 - f : (7 - r) * 8 + f]; }
  sqOf(t) { const i = this.cells.indexOf(t.closest?.('.sq')); return i < 0 ? -1 : this.at(i); }
  sqAt(e) { const r = this.el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 8 | 0, y = (e.clientY - r.top) / r.height * 8 | 0; return e.clientX < r.left || e.clientY < r.top || x > 7 || y > 7 ? -1 : this.at(y * 8 + x); }
  mine(s) { return s >= 0 && this.can && this.P.b[s] && cl(this.P.b[s] >> 3) === this.can && cl(this.P.stm) === this.can; }
  set(P, { last = 0, can = null, flip = this.flip, arrows = [], anim = true } = {}) {
    this.P = P; this.can = can; this.flip = flip; this.last = last; this.arrows = arrows; this.sel = -1;
    this.el.querySelector('.promo')?.remove(); this.drop(); this.draw();
    if (last && anim && !calm.matches) {
      const a = this.cell(FROM(last)), b = this.cell(TO(last)), v = b.querySelector('svg');
      v?.animate([{ transform: `translate(${a.offsetLeft - b.offsetLeft}px,${a.offsetTop - b.offsetTop}px)` }, { transform: 'none' }], { duration: 170, easing: 'ease-out' });
    }
  }
  draw() {
    const P = this.P, chk = P.inCheck() ? P.k[P.stm] : -1;
    const tg = this.sel >= 0 ? P.legal().filter(m => FROM(m) === this.sel).map(TO) : [];
    this.cells.forEach((c, i) => {
      const s = this.at(i), p = P.b[s], k = p ? key(p) : '', co = this.flip + '';
      let cls = 'sq' + (((s >> 4) + s) & 1 ? '' : ' d');
      if (this.last && (s === FROM(this.last) || s === TO(this.last))) cls += ' last';
      if (s === chk) cls += ' chk';
      if (s === this.sel) cls += ' sel';
      if (tg.includes(s)) cls += p ? ' to full' : ' to';
      if (this.mine(s)) cls += ' own';
      if (c.className !== cls) c.className = cls;
      if (c.dataset.p !== k || c.dataset.c !== co) {
        c.dataset.p = k; c.dataset.c = co;
        c.innerHTML = (k ? SVG[k] : '') + (i % 8 === 0 ? `<i class="r">${(s >> 4) + 1}</i>` : '') + (i > 55 ? `<i class="f">${'abcdefgh'[s & 7]}</i>` : '');
        c.setAttribute('aria-label', name(s) + (k ? `, ${PCN[k[1]]} ${k[0] === 'w' ? 'branco' : 'preto'}` : ''));
      }
    });
    const xy = s => this.flip ? [7.5 - (s & 7), (s >> 4) + .5] : [(s & 7) + .5, 7.5 - (s >> 4)];
    this.svg.innerHTML = this.arrows.map(([a, b]) => {
      const [x, y] = xy(a), [u, v] = xy(b);
      if (a === b) return `<circle cx="${x}" cy="${y}" r=".43" fill="none" stroke="#e07a00" stroke-width=".11"/>`;
      const n = Math.hypot(u - x, v - y), dx = (u - x) / n, dy = (v - y) / n, ex = u - dx * .42, ey = v - dy * .42;
      return `<path d="M${x + dx * .3} ${y + dy * .3}L${ex} ${ey}" stroke="#e07a00" stroke-width=".17" opacity=".9"/><path d="M${u - dx * .06} ${v - dy * .06}L${ex - dy * .24} ${ey + dx * .24}L${ex + dy * .24} ${ey - dx * .24}z" fill="#e07a00" opacity=".9"/>`;
    }).join('');
  }
  down(e) {
    if (e.target.closest('.promo') || e.button > 0) return;
    const s = this.sqAt(e);
    if (this.mine(s)) {
      this.was = this.sel === s; this.sel = s; this.draw();
      this.dr = { s, x: e.clientX, y: e.clientY, on: false }; try { this.el.setPointerCapture(e.pointerId); } catch {}
    } else if (this.sel >= 0) this.tap(s);
  }
  move(e) {
    const d = this.dr; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.on && Math.hypot(dx, dy) < 6) return;
    d.on = true; const c = this.cell(d.s), v = c.querySelector('svg'); c.classList.add('drag');
    if (v) v.style.transform = `translate(${dx}px,${dy}px) scale(1.25)`;
  }
  up(e) {
    const d = this.dr; if (!d) return;
    const on = d.on, s = this.sqAt(e); this.drop();
    if (on) { if (s !== d.s) this.go(d.s, s, true); } else if (this.was) { this.sel = -1; this.draw(); }
  }
  drop() { if (this.dr) { const c = this.cell(this.dr.s), v = c.querySelector('svg'); c.classList.remove('drag'); if (v) v.style.transform = ''; this.dr = null; } }
  tap(s) {
    if (s < 0) return;
    if (this.mine(s)) { this.sel = this.sel === s ? -1 : s; this.draw(); }
    else if (this.sel >= 0) this.go(this.sel, s);
  }
  go(a, b, dragged) {
    const ms = this.P.legal().filter(m => FROM(m) === a && TO(m) === b);
    this.sel = -1; this.draw();
    if (!ms.length) return;
    if (ms.length === 1) return this.onMove(ms[0], dragged);
    const box = document.createElement('div'); box.className = 'promo';
    box.innerHTML = '<div>' + ms.map((m, i) => `<button type="button" data-i="${i}" aria-label="Promover a ${PCN['.PNBRQK'[PROMO(m)]]}">${SVG[cl(this.P.stm) + '.PNBRQK'[PROMO(m)]]}</button>`).join('') + '</div>';
    box.onclick = e => { const t = e.target.closest('button'); box.remove(); if (t) this.onMove(ms[t.dataset.i], dragged); };
    this.el.append(box);
  }
}
const who = (side, label, extra = '') => `<span class="dot ${side}"></span>${label}${extra}`;
const listMoves = (el, sans, cur, stm0 = 0) => {
  el.innerHTML = sans.map((s, i) => ((i + stm0) % 2 === 0 ? `<span>${((i + stm0) >> 1) + 1}.</span>` : '') + `<button type="button" data-i="${i}"${i === cur ? ' aria-current="true"' : ''}>${fmt(s)}</button>`).join('');
  const c = el.querySelector('[aria-current]');
  if (c) el.scrollLeft = c.offsetLeft - el.clientWidth / 2;
};

// ---------- Jogar ----------
let G = S.game || { moves: [], level: 2, side: 'w', done: false }, view = -1, think = 0, gFlip = false, gNote = '', gArrow = [];
try { G.moves.forEach((u, i) => { if (!replay(G.moves.slice(0, i)).fromUci(u)) throw 0; }); } catch { G = { moves: [], level: 2, side: 'w', done: false }; }
if (G.end && (typeof G.end.win !== 'number' || !['desististe', 'por acordo'].includes(G.end.why))) G.end = null;
const bPlay = new Board($('bPlay'), (m, dragged) => { gMove(bPlay.P.uci(m), !dragged); gReply(); });

function gSans() { const P = new Position(), o = []; for (const u of G.moves) { const m = P.fromUci(u); o.push(P.san(m)); P.make(m); } return o; }
function gOpening() { // a abertura mais específica que a partida já alcançou
  let best = null;
  for (const l of LINES) {
    let n = 0; while (n < l.uci.length && l.uci[n] === G.moves[n]) n++;
    if (n >= l.op.n && (!best || l.op.n > best.n)) best = l.op;
  }
  return best ? best.name : '';
}
function gMove(u, anim = true) { G.moves.push(u); S.game = G; view = -1; gNote = ''; gArrow = []; gPaint(anim); save(false); }
// G.end guarda um fim combinado (desistência ou empate aceite); G.done diz que a partida já contou nas estatísticas
function gEnd(P) {
  const r = G.end || P.result(); if (!r) return null;
  if (!G.done) { G.done = true; S.game = G; inc('gm', G.level, r.win < 0 ? 1 : cl(r.win) === G.side ? 0 : 2, 3); }
  return r;
}
const WHY = {
  'rei afogado': 'Quem tem a vez não está em xeque, mas não tem nenhum lance legal.',
  'repetição da posição': 'A mesma posição apareceu três vezes, com o mesmo jogador a mover.',
  'regra dos 50 lances': 'Passaram 50 lances de cada lado sem capturas nem lances de peão.',
  'material insuficiente': 'Com estas peças, nenhum dos lados consegue dar mate.'
};
// Avisa quando um empate automático se aproxima
function gWarn(P) {
  if (P.repeats() === 2) return '<p class="warn">Esta posição já apareceu duas vezes. À terceira é empate.</p>';
  if (P.half >= 30) return `<p class="warn">${P.half >> 1} de 50 lances sem capturas nem lances de peão. Aos 50 é empate.</p>`;
  return '';
}
async function gReply() {
  const P = replay(G.moves);
  if (gEnd(P) || cl(P.stm) === G.side) return gPaint(false);
  const id = ++think; gPaint(false);
  const t0 = Date.now();
  // Repertório: enquanto a partida seguir uma linha principal, responde com teoria
  const next = LINES.filter(l => l.kind === 'main' && l.uci.length > G.moves.length && G.moves.every((u, i) => l.uci[i] === u)).map(l => l.uci[G.moves.length]);
  let u = next.length && (G.level > 2 || Math.random() < .7) ? next[Math.random() * next.length | 0] : null;
  if (!u) u = (await ask({ start: START, moves: G.moves.slice(), level: G.level })).move;
  await new Promise(r => setTimeout(r, Math.max(0, 480 - (Date.now() - t0))));
  if (id !== think || !u) return;
  think = 0; gMove(u); if (gEnd(replay(G.moves))) gPaint(false);
}
const VALS = { P: 1, N: 3, B: 3, R: 5, Q: 9 };
function taken(P, side) { // peças que "side" já capturou
  const c = side === 'w' ? 8 : 0, n = { P: 8, N: 2, B: 2, R: 2, Q: 1 }; let d = 0;
  for (let s = 0; s < 128; s++) if (!(s & 136) && P.b[s]) { const L = '.PNBRQK'[P.b[s] & 7]; if ((P.b[s] & 8) === c && n[L]) n[L]--; if (VALS[L]) d += VALS[L] * ((P.b[s] & 8) === c ? -1 : 1); }
  const got = 'QRBNP'.split('').filter(L => n[L] > 0);
  if (!got.length) return '';
  return `<span class="cap">${d > 0 ? `<b>+${d}</b>` : ''}<span class="tray" role="img" aria-label="Capturou: ${got.map(L => `${n[L]} ${PCN[L]}`).join(', ')}">${got.map(L => `<span>${SVG[(side === 'w' ? 'b' : 'w') + L]}${n[L] > 1 ? n[L] : ''}</span>`).join('')}</span></span>`;
}
function gPaint(anim = false) {
  const n = G.moves.length, at = view < 0 ? n : view, live = at === n;
  const prev = at ? replay(G.moves.slice(0, at - 1)) : null, P = replay(G.moves.slice(0, at));
  const last = at ? prev.fromUci(G.moves[at - 1]) : 0, r = live ? G.end || P.result() : null, over = !!(G.end || (live ? r : replay(G.moves).result()));
  const flip = (G.side === 'b') !== gFlip, opp = G.side === 'w' ? 'b' : 'w';
  bPlay.set(P, { last, flip, anim, can: live && !r && !think ? G.side : null, arrows: live ? gArrow : [] });
  const me = who(G.side, 'Tu', taken(P, G.side)), he = who(opp, LV[G.level - 1][0], taken(P, opp));
  $('whoTop').innerHTML = flip === (G.side === 'b') ? he : me; $('whoBot').innerHTML = flip === (G.side === 'b') ? me : he;
  const op = gOpening(), sub = op ? `<p class="old">Abertura: ${op}</p>` : '';
  let h;
  if (!live) h = `<p>Estás a rever o lance ${(at + 1) >> 1}. Toca no último lance para voltar à partida.</p>`;
  else if (r) h = `<p class="${r.win < 0 ? '' : cl(r.win) === G.side ? 'ok' : 'no'}">${r.win < 0 ? 'Empate' : cl(r.win) === G.side ? 'Ganhaste!' : 'Perdeste'}${r.why === 'por acordo' ? ' ' : ': '}${r.why}.</p><p>${WHY[r.why] ? WHY[r.why] : r.win >= 0 && cl(r.win) !== G.side ? 'Volta atrás e tenta outro caminho, ou começa de novo.' : 'Toca nos lances para rever a partida.'}</p>`;
  else if (gNote) h = `<p>${gNote}</p>`;
  else if (think) h = `<p>${LV[G.level - 1][0]} está a pensar…</p>${sub}`;
  else h = `<p>${P.inCheck() ? '<span class="no">Xeque!</span> Tens de proteger o rei.' : n < 2 ? 'É a tua vez. Toca numa peça para veres onde pode ir, ou arrasta-a.' : 'É a tua vez.'}</p>${gWarn(P) || sub}`;
  $('gSay').innerHTML = h;
  listMoves($('gMoves'), gSans(), at - 1); $('gMoves').hidden = !n;
  $('gUndo').disabled = !n || (n === 1 && G.side === 'b'); $('gHint').disabled = $('gDraw').disabled = !!(over || think || !live);
  $('gQuit').disabled = over || !n; $('gNew').className = over ? 'go' : '';
}
$('gMoves').onclick = e => { const b = e.target.closest('button'); if (b) { const i = +b.dataset.i + 1; view = i === G.moves.length ? -1 : i; gPaint(); } };
$('gUndo').onclick = () => {
  think = 0; view = -1; gNote = ''; gArrow = [];
  if (G.end) G.end = null; // depois de desistir ou combinar empate, volta só à posição
  else do G.moves.pop(); while (G.moves.length && (G.moves.length % 2 ? 'b' : 'w') !== G.side);
  S.game = G; save(false);
  gReply();
};
$('gHint').onclick = async () => {
  const n = G.moves.length; $('gHint').disabled = true; $('gSay').innerHTML = '<p>A procurar um bom lance…</p>';
  const u = (await ask({ start: START, moves: G.moves.slice(), ms: 900 })).move;
  if (G.moves.length !== n || think || !u) return;
  const P = replay(G.moves), m = P.fromUci(u);
  gArrow = [[FROM(m), TO(m)]]; gNote = `Sugestão: <b>${fmt(P.san(m))}</b>. Tenta perceber porquê antes de o jogares.`; view = -1; gPaint();
};
// Desistir e pedir empate
let asked = null;
function confirmBox(title, text, yes, fn) { $('askT').textContent = title; $('askP').textContent = text; $('askY').textContent = yes; asked = fn; $('dAsk').returnValue = ''; $('dAsk').showModal(); }
$('dAsk').onclose = () => { const f = asked; asked = null; if ($('dAsk').returnValue === 'yes') f?.(); };
function gStop(end) { think = 0; view = -1; gNote = ''; gArrow = []; G.end = end; gEnd(replay(G.moves)); save(); gPaint(); }
$('gQuit').onclick = () => confirmBox('Desistir da partida?', 'Conta como derrota.', 'Desistir', () => gStop({ win: G.side === 'w' ? 1 : 0, why: 'desististe' }));
$('gDraw').onclick = () => confirmBox('Pedir empate?', `${LV[G.level - 1][0]} só aceita se não estiver melhor.`, 'Pedir empate', async () => {
  const n = G.moves.length, g = G, he = LV[G.level - 1][0], no = t => { gNote = t; gArrow = []; view = -1; gPaint(); };
  if (n < 20) return no(`${he} recusa: ainda é cedo. Pede a partir do lance 10.`);
  if (G.ask && n >= G.ask && n - G.ask < 10) return no(`${he} já recusou há pouco. Espera uns lances e pede outra vez.`);
  $('gDraw').disabled = true; $('gSay').innerHTML = `<p>${he} está a avaliar a posição…</p>`;
  const r = await ask({ start: START, moves: G.moves.slice(), ms: 700 });
  if (G !== g || G.moves.length !== n || G.end || think) return;
  // a pontuação vem do teu lado: positiva quer dizer que estás melhor
  if (r.score >= -40) gStop({ win: -1, why: 'por acordo' });
  else { G.ask = n; S.game = G; save(false); no(`${he} recusa o empate: acha que está melhor.`); }
});
$('flip').onclick = () => { gFlip = !gFlip; gPaint(); };
function newGame(level, side, moves = []) {
  if (side === 'r') side = Math.random() < .5 ? 'w' : 'b';
  think = 0; view = -1; gNote = ''; gArrow = []; gFlip = false;
  G = { moves: moves.slice(), level, side, done: false }; S.game = G; save(false); gReply();
}
$('fLevels').insertAdjacentHTML('beforeend', LV.map((l, i) => `<label class="pick"><input type="radio" name="level" id="lv-${i + 1}" value="${i + 1}"><span>${l[0]}<small>${l[1]}</small></span></label>`).join(''));
$('gNew').onclick = () => {
  $('fOpen').innerHTML = '<option value="">Posição inicial</option>' + OPENINGS.map(o => `<optgroup label="${o.name}">${o.lines.filter(l => l.kind === 'main').map(l => `<option value="${l.id}">${plain(l.name)}</option>`).join('')}</optgroup>`).join('');
  $('lv-' + G.level).checked = true; $('dNew').showModal();
};
$('fCancel').onclick = () => $('dNew').close();
$('fNew').onsubmit = e => {
  e.preventDefault(); const f = new FormData(e.target), l = lineBy($('fOpen').value);
  $('dNew').close(); newGame(+f.get('level'), f.get('side'), l ? l.uci : []);
};

// ---------- Aprender: aberturas ----------
function mini(P, flip) {
  let h = ''; for (let i = 0; i < 64; i++) { const s = flip ? (i >> 3) * 16 + 7 - (i & 7) : (7 - (i >> 3)) * 16 + (i & 7), p = P.b[s]; h += `<span${((s >> 4) + s) & 1 ? '' : ' class="d"'}>${p ? SVG[key(p)] : ''}</span>`; }
  return `<div class="mini" aria-hidden="true">${h}</div>`;
}
const jobs = o => o.lines.flatMap(l => l.kind === 'main' ? [l.id + ':w', l.id + ':b'] : [l.id + ':' + l.you]);
const JOBS = OPENINGS.flatMap(jobs);
const isDue = v => v && v[3] > 0 && v[3] <= today();
const dueLines = () => JOBS.filter(k => isDue(S.ln[k])).sort((a, b) => S.ln[a][3] - S.ln[b][3]);
const when = d => { const n = d - today(); return n <= 0 ? 'hoje' : n === 1 ? 'amanhã' : `daqui a ${n} dias`; };
const GROUPS = [['Com as brancas', ['italiana', 'espanhola', 'londres', 'gdama']], ['Contra e4', ['aberto', 'carokann', 'siciliana', 'francesa']], ['Contra d4', ['gdr', 'eslava', 'indiarei']]];
let op = null, side = 'w', T = null, F = null, shelf = 'ab';
const show3 = id => { for (const x of ['opList', 'opPage', 'trainer']) $(x).hidden = x !== id; };
function opHome() {
  T = null; F = null; show3('opList');
  const n = dueLines().length;
  const card = id => { const o = OPENINGS.find(x => x.id === id), j = jobs(o), d = j.filter(k => S.ln[k]?.[0]).length;
    return `<button type="button" class="op" data-id="${id}">${mini(replay(o.lines[0].uci.slice(0, { carokann: 4, francesa: 4, indiarei: 6 }[id] || o.n)), o.side === 'b')}<div><h2>${o.name}</h2><p>${txt(o.first)}</p><span class="tag">${d} de ${j.length} treinos</span></div></button>`; };
  const fin = f => `<button type="button" class="op" data-f="${f.id}">${mini(new Position(f.steps[0][0]))}<div><h2>${f.name}</h2><p>${f.say}</p><span class="tag">${S.fn[f.id] ? `Conseguido ${S.fn[f.id][0]}× · melhor: ${100 - S.fn[f.id][1]} lances` : 'Por conseguir'}</span></div></button>`;
  $('opList').innerHTML = `<div class="field head"><div class="wrap"><h1>Aprender</h1><p>${shelf === 'ab' ? 'Onze aberturas, treinadas dos dois lados. O que aprendes volta para rever, cada vez mais espaçado.' : 'Estás a ganhar. Agora tens de saber acabar.'}</p></div></div>
    <div class="wrap sec" style="padding-bottom:0"><div class="seg"><button type="button" data-shelf="ab" aria-pressed="${shelf === 'ab'}">Aberturas</button><button type="button" data-shelf="fi" aria-pressed="${shelf === 'fi'}">Finais</button></div>
    ${shelf === 'ab' && n ? `<div class="due"><p>${n === 1 ? '1 linha' : n + ' linhas'} para rever hoje</p><button type="button" class="btn" data-review>Rever</button></div>` : ''}</div>
    <div class="wrap">${shelf === 'ab' ? GROUPS.map(([t, ids]) => `<h2 class="grp">${t}</h2><div class="ops">${ids.map(card).join('')}</div>`).join('') : `<div class="ops">${FINALS.map(fin).join('')}</div>`}</div>`;
}
$('opList').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.shelf) { shelf = d.shelf; opHome(); }
  else if ('review' in d) reviewNext();
  else if (d.f) finStart(FINALS.find(f => f.id === d.f), 'ver');
  else { op = OPENINGS.find(o => o.id === d.id); side = op.side; opView(); scrollTo(0, 0); }
};
function reviewNext() {
  const k = dueLines()[0]; if (!k) { op = null; opHome(); scrollTo(0, 0); return; }
  const [id, sd] = k.split(':'), l = lineBy(id); op = l.op; side = sd; startLine(l, 'treino', false, true);
}
function opView() {
  T = null; show3('opPage');
  const li = l => { const r = S.ln[l.id + ':' + side]; return `<button type="button" data-l="${l.id}"><span><b>${txt(l.name)}</b><small>${txt(l.say)}</small></span><em class="${r?.[0] ? 'done' : ''}">${!r?.[0] ? 'Por treinar' : isDue(r) ? 'Rever hoje' : r[2] > 3 ? 'Dominada' : 'Treinada'}</em></button>`; };
  const tr = op.lines.filter(l => l.kind === 'trap' && l.you === side);
  $('opPage').innerHTML = `<div class="field"><div class="bar wrap"><button class="icon" data-back aria-label="Todas as aberturas"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button></div>
    <div class="head wrap" style="padding-top:2px"><h1>${op.name}</h1><p>${op.idea}</p></div></div>
    <div class="wrap sec"><div class="seg" aria-label="Lado"><button type="button" data-s="w" aria-pressed="${side === 'w'}">Com as brancas</button><button type="button" data-s="b" aria-pressed="${side === 'b'}">Com as pretas</button></div>
    <div><h2>O teu plano</h2><ul class="plans">${op[side].map(x => `<li>${txt(x)}</li>`).join('')}</ul></div>
    ${tr.length ? '<button type="button" class="btn go" data-surprise>Treinar um desvio surpresa</button>' : ''}</div>
    <div class="wrap cols"><div class="sec lines"><h2>Linhas principais</h2><div>${op.lines.filter(l => l.kind === 'main').map(li).join('')}</div></div>
    ${tr.length ? `<div class="sec lines"><h2>Desvios e armadilhas</h2><div>${tr.map(li).join('')}</div></div>` : ''}</div>`;
}
$('opPage').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('back' in b.dataset) { op = null; opHome(); }
  else if (b.dataset.s) { side = b.dataset.s; opView(); return; }
  else if (b.dataset.l) startLine(lineBy(b.dataset.l), S.ln[b.dataset.l + ':' + side] ? 'treino' : 'ver');
  else {
    const c = op.lines.filter(l => l.kind === 'trap' && l.you === side), un = c.filter(l => !S.ln[l.id + ':' + side]?.[0]), pool = un.length ? un : c;
    startLine(pool[Math.random() * pool.length | 0], 'treino', true); return;
  }
  scrollTo(0, 0);
};

// ---------- Treino de uma linha ----------
const bTrain = new Board($('bTrain'), (m, dragged) => F ? finTry(m, dragged) : tTry(m, dragged));
let tTimer = 0;
const B = (id, t, go, dis) => `<button type="button" class="btn${go ? ' go' : ''}" data-a="${id}"${dis ? ' disabled' : ''}>${t}</button>`;
const modes = m => { for (const b of $('tMode').children) b.setAttribute('aria-pressed', b.dataset.m === m); };
function startLine(l, mode, secret = false, review = false) {
  clearTimeout(tTimer); F = null; T = { l, mode, secret, review, i: 0, miss: 0, err: 0, msg: '', arrows: [], done: false };
  show3('trainer'); scrollTo(0, 0); tPaint(false); if (mode === 'treino') tAuto();
}
const myTurn = () => (T.i % 2 ? 'b' : 'w') === side;
function tAuto() {
  clearTimeout(tTimer);
  if (T.i >= T.l.uci.length) return tFinish();
  if (!myTurn()) tTimer = setTimeout(() => { T.i++; T.msg = ''; tPaint(true); tAuto(); }, T.i ? 850 : 500);
}
function tFinish() {
  if (T.done) return; T.done = true;
  // Repetição espaçada: sem erros sobe de caixa (se já era altura de rever), com erros volta amanhã
  const k = T.l.id + ':' + side, v = (S.ln[k] || [0, 0, 0, 0, 0]).slice(), t = today();
  v[0]++;
  if (T.err) { v[2] = 1; v[3] = t + 1; }
  else { v[1]++; if (v[3] <= t) { v[2] = Math.min(v[2] + 1, 6); v[3] = t + GAP[v[2]]; } }
  v[4] = Date.now(); S.ln[k] = v; save(); badges();
  tPaint(false);
}
function tTry(m, dragged) {
  const u = bTrain.P.uci(m);
  if (u === T.l.uci[T.i]) { T.i++; T.miss = 0; T.arrows = []; T.msg = '<span class="ok">Certo.</span> '; tPaint(!dragged); tAuto(); return; }
  T.miss++; T.err++;
  const alt = LINES.find(l => l !== T.l && l.uci[T.i] === u && (l.kind === 'main' || l.you === side) && l.uci.slice(0, T.i).every((x, i) => x === T.l.uci[i]));
  const w = sq(T.l.uci[T.i]), pc = PCN['.PNBRQK'[bTrain.P.b[w] & 7]], sn = fmt(bTrain.P.san(m));
  T.msg = alt ? `<b>${sn}</b> também se joga (${alt.op.name}), mas esta linha segue outro lance.` : `<span class="no">${sn} não é o lance desta linha.</span>`;
  if (T.miss > 1) { T.arrows = [[w, sq(T.l.uci[T.i].slice(2))]]; T.msg += ' Segue a seta.'; } else T.msg += ` Pista: joga com ${pc === 'torre' || pc === 'dama' ? 'a' : 'o'} ${pc}.`;
  tPaint(false);
}
function tPaint(anim) {
  const { l, i, mode } = T, n = l.uci.length, tr = mode === 'treino', sec = T.secret && !T.done;
  const prev = i ? replay(l.uci.slice(0, i - 1)) : null, P = replay(l.uci.slice(0, i)), last = i ? prev.fromUci(l.uci[i - 1]) : 0;
  bTrain.set(P, { last, anim, flip: side === 'b', can: tr && i < n && myTurn() ? side : null, arrows: T.arrows });
  $('tName').textContent = sec ? 'Desvio surpresa' : plain(l.name);
  $('tWho').innerHTML = who(side, T.review ? `${l.op.name}, com as ${cn(side)}` : `Jogas com as ${cn(side)}`, `<span class="cap">${i} de ${n}</span>`);
  modes(mode); $('tMode').hidden = T.review;
  const say = k => `<b>${fmt(l.san[k])}</b> ${txt(l.note[k])}`;
  let h = '';
  if (!tr) h = i ? `<p>${say(i - 1)}</p>` : `<p>${txt(l.say)}</p><p class="old">Avança lance a lance para perceberes a ideia de cada um.</p>`;
  else if (T.done) h = `<p><span class="ok">${T.err ? 'Linha completa.' : 'Linha completa, sem erros!'}</span> ${T.secret ? `Era: ${txt(l.name)}. ` : ''}Revês ${when(S.ln[l.id + ':' + side][3])}.</p><p>${say(n - 1)}</p>`;
  else if (T.miss) h = `<p>${T.msg}</p>`;
  else {
    if (i > 1 && myTurn()) h += `<p class="old">${say(i - 2)}</p>`;
    if (i) h += `<p>${T.msg}${say(i - 1)}</p>`; else h += `<p>${sec ? 'O adversário vai sair da teoria. Descobre como o castigar.' : txt(l.say)}</p>`;
    if (myTurn() && i < n) h += '<p><b>É a tua vez.</b></p>';
  }
  $('tSay').innerHTML = h;
  const left = T.review ? dueLines().length : 0;
  $('tBtns').innerHTML = !tr ? (i < n ? B('prev', 'Anterior', 0, !i) + B('next', 'Seguinte', 1) : B('prev', 'Anterior') + B('train', 'Treinar agora', 1) + B('play', 'Continuar contra o computador'))
    : T.done ? B('more', T.review ? left ? `Próxima revisão (${left})` : 'Terminar' : T.secret ? 'Outro desvio' : 'Próxima linha', 1) + (T.review && !T.err ? '' : B('again', 'Repetir')) + (P.result() || T.review ? '' : B('play', 'Continuar contra o computador')) : B('hint', 'Mostrar lance', 0, !myTurn()) + B('again', 'Recomeçar');
  $('tMoves').hidden = !i; listMoves($('tMoves'), l.san.slice(0, i), i - 1);
}
$('tMode').onclick = e => { const m = e.target.dataset.m; if (!m) return; if (F) finStart(F.f, m); else startLine(T.l, m, m === 'treino' && T.secret); };
$('tBack').onclick = () => { clearTimeout(tTimer); if (F || T.review) { op = null; opHome(); scrollTo(0, 0); } else opView(); };
$('tMoves').onclick = e => { const b = e.target.closest('button'); if (b && T?.mode === 'ver') { T.i = +b.dataset.i + 1; tPaint(false); } };
$('tBtns').onclick = e => {
  const a = e.target.closest('button')?.dataset.a; if (!a) return;
  if (F) return finBtn(a);
  if (a === 'next') { T.i++; tPaint(true); }
  if (a === 'prev') { T.i--; tPaint(false); }
  if (a === 'train') startLine(T.l, 'treino');
  if (a === 'again') { // repetir não pode apagar um erro: a nova tentativa já não sobe de caixa hoje
    startLine(T.l, 'treino', T.secret && !T.done, T.review);
  }
  if (a === 'hint') { const u = T.l.uci[T.i]; T.err++; T.miss = 2; T.arrows = [[sq(u), sq(u.slice(2))]]; T.msg = 'Segue a seta.'; tPaint(false); }
  if (a === 'play') { newGame(G.level, side, T.l.uci); location.hash = 'jogar'; }
  if (a === 'more') {
    if (T.review) return reviewNext();
    const c = op.lines.filter(l => T.secret ? l.kind === 'trap' && l.you === side : l.kind === 'main' || l.you === side);
    const n = c[(c.indexOf(T.l) + 1) % c.length]; startLine(n, T.secret || S.ln[n.id + ':' + side] ? 'treino' : 'ver', T.secret);
  }
};

// ---------- Finais ----------
function finStart(f, mode) {
  clearTimeout(tTimer); T = null; const again = F?.f === f ? F.k + 1 : Math.random() * f.starts.length | 0;
  F = { f, mode, i: 0, k: again, start: f.starts[again % f.starts.length], moves: [], help: false, busy: false, end: null, arrows: [], msg: '' };
  show3('trainer'); $('tMode').hidden = false; scrollTo(0, 0); finPaint(false);
}
const finN = () => Math.ceil(F.moves.length / 2);
function finCheck(P, replied) { // devolve o fim do treino, se houver
  const r = P.result();
  if (r) return r.win === 0 ? { ok: true, t: 'Xeque-mate' } : { ok: false, t: WHY[r.why] };
  const big = [...P.b].some(p => p === 5 || p === 4);
  if (F.f.goal === 'promo') return big && replied ? { ok: true, t: 'Peão promovido' } : null;
  return null;
}
function finEnd(e) {
  F.end = e; const n = finN();
  if (e.ok && !F.help) { const v = S.fn[F.f.id] || [0, 0]; S.fn[F.f.id] = [v[0] + 1, Math.max(v[1], 100 - n)]; save(); }
  finPaint(true);
}
async function finTry(m, dragged) {
  F.moves.push(bTrain.P.uci(m)); F.arrows = []; F.msg = ''; F.busy = true;
  const f = F, P = replay(F.moves, F.start); let e = finCheck(P, false);
  if (e) { F.busy = false; return finEnd(e); }
  finPaint(!dragged);
  const n = F.moves.length, [r] = await Promise.all([ask({ start: F.start, moves: F.moves.slice(), ms: 250 }), new Promise(ok => setTimeout(ok, 450))]);
  if (F !== f || F.moves.length !== n || !F.busy) return;
  F.busy = false; F.moves.push(r.move); e = finCheck(replay(F.moves, F.start), true);
  if (e) finEnd(e); else finPaint(true);
}
function finPaint(anim) {
  const { f, mode, i } = F, ver = mode === 'ver'; modes(mode);
  $('tName').textContent = f.name; $('tMoves').hidden = true;
  if (ver) {
    const [fen, ar, t] = f.steps[i];
    bTrain.set(new Position(fen), { flip: false, arrows: ar ? [[sq(ar), sq(ar.slice(2))]] : [] });
    $('tWho').innerHTML = who('w', 'Tu és as brancas', `<span class="cap">${i + 1} de ${f.steps.length}</span>`);
    $('tSay').innerHTML = `<p>${txt(t)}</p>`;
    $('tBtns').innerHTML = B('prev', 'Anterior', 0, !i) + (i < f.steps.length - 1 ? B('next', 'Seguinte', 1) : B('train', 'Treinar agora', 1));
    return;
  }
  const P = replay(F.moves, F.start), L = F.moves.length, last = L ? replay(F.moves.slice(0, -1), F.start).fromUci(F.moves[L - 1]) : 0, n = finN(), e = F.end;
  bTrain.set(P, { last, anim, flip: false, can: e || F.busy ? null : 'w', arrows: F.arrows });
  $('tWho').innerHTML = who('w', 'Tu és as brancas', `<span class="cap">Lance ${e ? n : n + (F.busy ? 0 : 1)}, objetivo ${f.limit}</span>`);
  const aim = f.goal === 'mate' ? `Dá mate em ${f.limit} lances ou menos.` : `Promove o peão em ${f.limit} lances ou menos.`;
  $('tSay').innerHTML = e ? `<p><span class="${e.ok ? 'ok' : 'no'}">${e.ok ? `${e.t} em ${n} ${n === 1 ? 'lance' : 'lances'}!` : 'Empate. '}</span> ${e.ok ? n > f.limit ? `O objetivo era ${f.limit}: tenta ser mais direto.` : '' : e.t}</p>${e.ok && F.help ? '<p>Conseguiste com ajuda. Tenta agora sem ela.</p>' : ''}`
    : `<p>${F.msg || (L ? F.busy ? 'As pretas estão a pensar…' : 'É a tua vez.' : aim)}</p>${P.half >= 60 ? `<p>${P.half >> 1} de 50 lances sem progresso. Aos 50 é empate.</p>` : ''}`;
  $('tBtns').innerHTML = e ? B('again', e.ok ? 'Outra posição' : 'Tentar outra vez', 1) + (e.ok ? '' : B('undo', 'Voltar atrás')) + B('lesson', 'Ver a lição') : B('hint', 'Dica', 0, F.busy) + B('undo', 'Voltar atrás', 0, L < 2 || F.busy) + B('again', 'Outra posição');
}
async function finBtn(a) {
  if (a === 'next') { F.i++; finPaint(); }
  if (a === 'prev') { F.i--; finPaint(); }
  if (a === 'train') finStart(F.f, 'treino');
  if (a === 'lesson') finStart(F.f, 'ver');
  if (a === 'again') { const bad = F.end && !F.end.ok, st = F.start, k = F.k; finStart(F.f, 'treino'); if (bad) { F.start = st; F.k = k; finPaint(false); } }
  if (a === 'undo') { do F.moves.pop(); while (F.moves.length % 2); F.end = null; F.help = true; F.arrows = []; F.msg = ''; finPaint(false); }
  if (a === 'hint') {
    const f = F, n = F.moves.length; F.msg = 'A procurar…'; F.busy = true; finPaint(false);
    const u = (await ask({ start: F.start, moves: F.moves.slice(), ms: 700 })).move;
    if (F !== f || F.moves.length !== n) return;
    F.busy = false; F.help = true; const P = replay(F.moves, F.start);
    F.arrows = [[sq(u), sq(u.slice(2))]]; F.msg = `Sugestão: <b>${fmt(P.san(P.fromUci(u)))}</b>.`; finPaint(false);
  }
}

// ---------- Desafios ----------
const PZ = PUZZLES.map(([id, th, r, fen, mv]) => ({ id, th, r, fen, mv: mv.split(' ') })).sort((a, b) => a.r - b.r);
let mode = '', Q = null, pTimer = 0; const recent = []; // mode: '' para ti, 'day', 'due' ou um tema
const bPuz = new Board($('bPuz'), (m, dragged) => pTry(m, dragged));
const clean = p => !!S.pz[p.id]?.[0], seen = p => { const v = S.pz[p.id]; return !!v && (v[0] > 0 || v[1] > 0); };
const duePuz = () => PZ.filter(p => isDue(S.pz[p.id]));
function rating() { // sem histórico começa em 800; com o progresso da fase 1, pela média dos cinco mais difíceis resolvidos
  if (S.rt) return S.rt[0];
  const t = PZ.filter(clean).slice(-5); return t.length === 5 ? Math.round(t.reduce((a, p) => a + p.r, 0) / 5) : 800;
}
const DAYS = PZ.filter(p => p.r >= 900 && p.r <= 1700).sort((a, b) => a.id < b.id ? -1 : 1);
const daily = () => DAYS[today() * 167 % DAYS.length];
function streak() { let d = today(), n = 0; if (!S.dy[d]) d--; while (S.dy[d]) { n++; d--; } return n; }
const near = list => { const t = rating() - 80 + Math.random() * 200; return list.reduce((b, p) => !b || Math.abs(p.r - t) < Math.abs(b.r - t) ? p : b, null); };
function pNext() {
  clearTimeout(pTimer);
  const fresh = p => !recent.slice(-3).includes(p.id), due = duePuz(); let p;
  if (mode === 'day') p = daily();
  else if (mode === 'due') { p = due.find(fresh) || due.find(x => x.id !== Q?.p.id) || due[0]; if (!p) mode = ''; }
  if (!p) {
    const pool = PZ.filter(x => !mode || x.th === mode), d = due.filter(x => fresh(x) && (!mode || x.th === mode));
    // um em cada três é revisão, se houver alguma à espera
    if (d.length && recent.length % 3 === 2) p = d[0];
    else p = near(pool.filter(x => !seen(x) && fresh(x))) || d[0] || near(pool.filter(x => !clean(x) && fresh(x))) || near(pool.filter(fresh));
  }
  Q = { p, i: 0, fail: false, hint: 0, done: false, msg: '', arrows: [] }; recent.push(p.id);
  pPaint(false); pTimer = setTimeout(() => { Q.i = 1; pPaint(true); }, 750);
}
const pMe = () => Q.p.fen.split(' ')[1] === 'w' ? 'b' : 'w';
function pRecord(ok) {
  const p = Q.p, t = today(), v = (S.pz[p.id] || [0, 0, 0, 0, 0]).slice();
  if (!seen(p)) { // o nível só mexe com problemas novos
    const r = rating(), n = S.rt?.[1] || 0, e = 1 / (1 + 10 ** ((p.r - r) / 400));
    S.rt = [Math.max(400, Math.round(r + (n < 15 ? 60 : 24) * ((ok ? 1 : 0) - e))), n + 1];
  }
  if (ok) { v[0]++; if (isDue(v)) { v[2]++; v[3] = v[2] > 4 ? 0 : t + GAP[v[2]]; } }
  else { v[1]++; v[2] = 0; v[3] = t; }
  v[4] = Date.now(); S.pz[p.id] = v; save(); badges();
}
function pMiss() { if (!Q.fail) { Q.fail = true; pRecord(false); } }
function pTry(m, dragged) {
  const P = bPuz.P, u = P.uci(m), good = Q.p.mv[Q.i];
  P.make(m); const mate = P.inCheck() && !P.legal().length; P.undo();
  if (u !== good && !mate) {
    pMiss(); Q.msg = `<span class="no">${fmt(P.san(m))} não resolve.</span> Procura outra vez.`; return pPaint(false);
  }
  Q.i++; Q.hint = 0; Q.arrows = [];
  if (mate && u !== good) { Q.alt = u; }
  if (mate || Q.i >= Q.p.mv.length) {
    Q.done = true; if (!Q.fail) pRecord(true);
    if (Q.p === daily()) { S.dy[today()] = [1]; save(); }
    return pPaint(!dragged);
  }
  Q.msg = '<span class="ok">Certo.</span> Continua.'; pPaint(!dragged);
  pTimer = setTimeout(() => { Q.i++; pPaint(true); }, 650);
}
function pPaint(anim) {
  const { p, i } = Q, mv = p.mv.slice(0, i); if (Q.alt) mv[i - 1] = Q.alt;
  const last = i ? replay(mv.slice(0, -1), p.fen).fromUci(mv[i - 1]) : 0, P = replay(mv, p.fen), me = pMe(), my = i % 2 === 1 && !Q.done;
  bPuz.set(P, { last, anim, flip: me === 'b', can: my ? me : null, arrows: Q.arrows });
  const T0 = THEMES[p.th], th = THEMES[mode], pool = PZ.filter(x => x.th === mode), v = S.pz[p.id], nd = duePuz().length, st = streak();
  $('pCount').textContent = th ? `${pool.filter(clean).length} de ${pool.length}` : mode === 'day' ? st ? `${st} ${st === 1 ? 'dia' : 'dias'} seguidos`.replace('dia seguidos', 'dia') : 'Desafio do dia' : `O teu nível: ${rating()}`;
  $('pWho').innerHTML = who(me, `Jogas com as ${cn(me)}`, `<span class="cap">Dificuldade ${p.r}</span>`);
  const back = Q.fail ? 'Volta daqui a pouco, para o fixares.' : v?.[1] ? v[3] ? `Volta ${when(v[3])}.` : 'Este já está consolidado.' : '';
  $('pSay').innerHTML = Q.done ? `<p><span class="ok">${Q.fail ? 'Resolvido.' : 'Resolvido à primeira!'}</span> ${back}</p><p><b>${T0[0]}.</b> ${T0[1]}</p>`
    : `<p>${Q.msg || (i ? 'Encontra o melhor lance.' : 'O adversário vai jogar…')}</p>${th || Q.hint ? `<p class="old"><b>${T0[0]}.</b> ${T0[1]}</p>` : ''}`;
  $('pBtns').innerHTML = Q.done ? B('next', 'Desafio seguinte', 1)
    : B('hint', ['Dica', 'Mostrar a peça', 'Mostrar o lance', 'Mostrar o lance'][Q.hint], 0, !my || Q.hint > 2) + B('next', 'Saltar');
  $('pChips').innerHTML = [['', 'Para ti'], ['day', S.dy[today()] ? 'Do dia, feito' : 'Do dia'], ...(nd || mode === 'due' ? [['due', `Rever (${nd})`]] : []), ...Object.entries(THEMES).map(([k, x]) => [k, x[0]])].map(([k, x]) => `<button type="button" data-t="${k}" aria-pressed="${k === mode}">${x}</button>`).join('');
}
$('pBtns').onclick = e => {
  const a = e.target.closest('button')?.dataset.a;
  if (a === 'next') { if (mode === 'day') mode = ''; pNext(); }
  if (a === 'hint') { // 1: tema, 2: peça, 3: lance (as duas últimas contam como falha)
    const u = Q.p.mv[Q.i]; Q.hint++; Q.msg = '';
    if (Q.hint > 1) { pMiss(); Q.arrows = [[sq(u), Q.hint > 2 ? sq(u.slice(2)) : sq(u)]]; }
    pPaint(false);
  }
};
$('pChips').onclick = e => { const b = e.target.closest('button'); if (b) { const x = $('pChips').scrollLeft; mode = b.dataset.t; pNext(); $('pChips').scrollLeft = x; } };

// ---------- Progresso ----------
let sure = false;
function badges() { for (const [id, n] of [['nbA', dueLines().length], ['nbD', duePuz().length]]) { $(id).hidden = !n; $(id).textContent = n > 99 ? '99+' : n; $(id).setAttribute('aria-label', n + ' para rever'); } }
addEventListener('pwa', () => { if (tab === 'progresso' && !document.querySelector('#t-progresso details[open]')) progress(); });
function progress() {
  const ok = PZ.filter(clean).length, tr = JOBS.filter(k => S.ln[k]?.[0]).length, st = streak(), t = today();
  const bar = (n, a, b) => `<div class="stat"><span>${n}</span><div class="meter"><i style="width:${b ? a / b * 100 : 0}%"></i></div><span>${a} de ${b}</span></div>`;
  const gm = LV.map((l, i) => [l[0], S.gm[i + 1]]).filter(x => x[1]);
  const plan = Array(7).fill(0); for (const v of [...JOBS.map(k => S.ln[k]), ...PZ.map(p => S.pz[p.id])]) if (v?.[3] && v[3] - t < 7) plan[Math.max(0, v[3] - t)]++;
  const top = Math.max(1, ...plan), wd = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], d0 = new Date().getDay();
  $('t-progresso').innerHTML = `<div class="field head"><div class="wrap"><h1>Progresso</h1><div class="cols" style="gap:14px;margin-top:18px"><div class="big">${rating()}<small>o teu nível<br>em desafios</small></div><div class="big">${st}<small>${st === 1 ? 'dia' : 'dias seguidos'} com<br>desafio do dia</small></div></div></div></div>
  <div class="wrap cols"><section class="sec"><h2>Revisões da semana</h2>${plan.some(Boolean) ? `<div class="week">${plan.map((n, i) => `<div><span>${n}</span><i style="height:${n / top * 80}px"></i><span>${i ? wd[(d0 + i) % 7] : 'hoje'}</span></div>`).join('')}</div>` : '<p>Nada para rever. Treina uma abertura e ela aparece aqui no dia certo.</p>'}</section>
  <section class="sec"><h2>Finais</h2>${FINALS.map(f => `<div class="stat"><span>${f.name}</span><span></span><span>${S.fn[f.id] ? `melhor: ${100 - S.fn[f.id][1]} lances` : 'por conseguir'}</span></div>`).join('')}</section>
  <section class="sec"><h2>Desafios</h2>${bar('<b>Todos</b>', ok, PZ.length)}${Object.entries(THEMES).map(([k, v]) => { const x = PZ.filter(p => p.th === k); return bar(v[0], x.filter(clean).length, x.length); }).join('')}</section>
  <section class="sec"><h2>Aberturas</h2>${bar('<b>Todas</b>', tr, JOBS.length)}${OPENINGS.map(o => { const j = jobs(o); return bar(o.name, j.filter(k => S.ln[k]?.[0]).length, j.length); }).join('')}</section>
  <section class="sec"><h2>Partidas</h2>${gm.length ? gm.map(([n, r]) => `<div class="stat"><span>${n}</span><span></span><span>${r[0]} V · ${r[1]} E · ${r[2]} D</span></div>`).join('') : '<p>Ainda não acabaste nenhuma partida. A primeira aparece aqui.</p>'}</section>
  <section class="sec"><h2>Definições</h2><div><span class="lab">Notação dos lances</span><div class="seg"><button type="button" data-n="pt" aria-pressed="${S.nt === 'pt'}">Portuguesa (Cf3)</button><button type="button" data-n="en" aria-pressed="${S.nt === 'en'}">Inglesa (Nf3)</button></div></div>
  ${window.PWA ? `<p>${PWA.waiting ? 'Há uma versão nova da app.' : PWA.ready ? '<span style="color:var(--ok);font-weight:700">Pronta a usar sem internet.</span>' : 'A guardar a app para usar sem internet…'}</p>${PWA.waiting ? '<button type="button" class="btn go" data-update>Atualizar agora</button>' : ''}` : ''}
  <details><summary>Passar o progresso para outro aparelho</summary><div style="display:grid;gap:10px;padding-top:10px"><p>Copia o código aqui e cola-o na app do outro aparelho. O progresso junta-se, não se apaga.</p>
  <button type="button" class="btn" data-copy>Copiar o meu código</button>
  <label class="lab" for="codeIn" style="margin:0">Colar um código</label><textarea id="codeIn" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="EX1.…"></textarea>
  <button type="button" class="btn" data-paste>Juntar este progresso</button><p id="codeMsg" aria-live="polite"></p></div></details>
  <button type="button" class="btn" data-reset>${sure ? 'Toca outra vez para apagar tudo' : 'Apagar o progresso'}</button>
  <p style="font-size:14px;color:var(--soft)">Problemas: base aberta do Lichess (CC0). Desenho das peças: Colin M.L. Burnett.</p></section></div>`;
}
$('t-progresso').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const note = t => { $('codeMsg').textContent = t; };
  if ('update' in b.dataset) { PWA.waiting.postMessage('go'); b.disabled = true; return; }
  if ('copy' in b.dataset) {
    const c = 'EX1.' + btoa(JSON.stringify(part()));
    const hand = () => { $('codeIn').value = c; $('codeIn').select(); note('Não consegui copiar sozinho. O código está na caixa: copia-o à mão.'); };
    try { navigator.clipboard.writeText(c).then(() => note('Código copiado.'), hand); } catch { hand(); }
    return;
  }
  if ('paste' in b.dataset) {
    let o; try { const c = $('codeIn').value.replace(/\s+/g, ''); if (!c.startsWith('EX1.')) throw 0; o = JSON.parse(atob(c.slice(4))); } catch { return note('Este código não está completo. Copia-o outra vez.'); }
    merge({ ...o, ep: S.ep }); save(); badges(); progress();
    document.querySelector('#t-progresso details').open = true; return $('codeMsg').textContent = 'Progresso junto.';
  }
  if (b.dataset.n) { S.nt = b.dataset.n; sure = false; save(false); }
  else if (!sure) sure = true;
  else { sure = false; S.ep++; wipe(); recent.length = 0; Q = null; save(); badges(); }
  progress();
};

// ---------- Navegação ----------
const TABS = ['jogar', 'aberturas', 'desafios', 'progresso'];
let tab = '';
function paintAll() {
  badges();
  if (tab === 'jogar') gPaint();
  if (tab === 'aberturas') { if (F) finPaint(false); else if (T) tPaint(false); else if (op) opView(); else opHome(); }
  if (tab === 'desafios') { if (Q) pPaint(false); else pNext(); }
  if (tab === 'progresso') { sure = false; progress(); }
}
function route() {
  const h = location.hash.slice(1), again = h === tab; tab = TABS.includes(h) ? h : 'jogar';
  for (const t of TABS) $('t-' + t).hidden = t !== tab;
  document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (!again) scrollTo(0, 0);
  paintAll();
}
document.querySelector('nav').onclick = e => { // tocar outra vez em Aprender volta à lista
  if (e.target.closest('a')?.hash === '#aberturas' && tab === 'aberturas') { clearTimeout(tTimer); op = null; opHome(); scrollTo(0, 0); }
};
addEventListener('hashchange', route);
route(); gReply();
}
