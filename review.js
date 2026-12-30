// Análise de uma partida: classifica cada lance e explica o erro em palavras. Não fala com o motor: recebe as avaliações.
// Avaliação: centésimos de peão, vista das brancas. Mate em n = ±(100000 - n); posição final de mate = ±100000.
const Review = (() => {
  const { FROM, TO, PROMO, KIND, name } = Engine;
  const V = [0, 1, 3, 3, 5, 9, 0];
  const O = ['', 'o peão', 'o cavalo', 'o bispo', 'a torre', 'a dama', 'o rei'];
  const isMate = v => Math.abs(v) > 90000, mateN = v => 100000 - Math.abs(v);
  // Hipóteses de ganhar das brancas, de -100 a 100 (curva do Lichess)
  const chance = v => isMate(v) ? Math.sign(v) * 100 : 200 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, v)))) - 100;
  const show = v => isMate(v) ? (mateN(v) ? `mate em ${mateN(v)}` : 'mate') : (v > 0 ? '+' : v < 0 ? '−' : '') + (Math.abs(v) / 100).toFixed(1).replace('.', ',');

  const lead = v => isMate(v) ? `${v > 0 ? 'Brancas' : 'Pretas'}: ${show(v)}` : Math.abs(v) < 5 ? 'Igual' : `${v > 0 ? 'Brancas' : 'Pretas'} +${(Math.abs(v) / 100).toFixed(1).replace('.', ',')}`;

  const mat = (P, c) => { let n = 0; for (let s = 0; s < 128; s++) if (!(s & 136) && P.b[s]) n += V[P.b[s] & 7] * (P.b[s] >> 3 === c ? 1 : -1); return n; };
  // Diferença de material para "c" ao longo de uma variante, medida quando as trocas acabam
  function swing(fen, pv, c) {
    const P = new Engine.Position(fen), base = mat(P, c); let d = 0, open = false, k = 0;
    for (const u of pv.slice(0, 10)) {
      const m = P.fromUci(u); if (!m) break;
      const loud = P.b[TO(m)] || KIND(m) === 1 || PROMO(m);
      if (!loud) { d = mat(P, c) - base; open = false; } else open = true;
      P.make(m); k++;
    }
    return open && (k < 10 || !d) ? mat(P, c) - base : d;
  }
  // Capturas possíveis de "c", mesmo que não seja a vez dele: [de, para]
  function hits(P, c) {
    const flip = P.stm !== c; if (flip) P.nullMove();
    const r = P.gen(true).filter(m => P.b[TO(m)] && P.b[TO(m)] >> 3 !== c).map(m => [FROM(m), TO(m)]);
    if (flip) P.undoNull(); return r;
  }
  // A peça em s está cravada ao rei?
  function pinned(P, s) {
    const p = P.b[s], d = p >> 3; if ((p & 7) === 6 || P.attacked(P.k[d], d ^ 1)) return false;
    P.b[s] = 0; const y = P.attacked(P.k[d], d ^ 1); P.b[s] = p; return y;
  }
  const RAY = { 3: [15, 17, -15, -17], 4: [1, -1, 16, -16], 5: [1, -1, 16, -16, 15, 17, -15, -17] };
  // Que tema tático tem o primeiro lance de uma variante que ganha material
  function tactic(fen, pv) {
    const P = new Engine.Position(fen), c = P.stm, m = P.fromUci(pv[0]); if (!m) return null;
    const san = `{${P.san(m)}}`, a = FROM(m), t = TO(m), me = P.b[a] & 7, cap = P.b[t] & 7;
    const safe = !P.attacked(t, c ^ 1);
    if (cap > 1 && !safe) { // defendida só no papel: quem defende está cravado
      P.make(m); const free = !P.inCheck() && !P.legal().some(x => TO(x) === t); P.undo();
      if (free) return { th: 'pin', t: `${san} captura ${O[cap]} de ${name(t)}: quem defendia essa casa está cravado.` };
    }
    if (cap > 1 && safe) return { th: 'hangingPiece', t: `${san} captura ${O[cap]} de ${name(t)}, que estava sem defesa.` };
    if (cap > 1 && V[cap] > V[me] && me < 6) return { th: 'hangingPiece', t: `${san} captura ${O[cap]} de ${name(t)} com uma peça menos valiosa.` };
    const before = new Set(hits(P, c).map(h => h.join())); P.make(m);
    const now = hits(P, c), who = PROMO(m) || me;
    const good = ([f, x]) => { const v = P.b[x] & 7; return v === 6 || V[v] > V[P.b[f] & 7] || (v > 1 && !P.attacked(x, c ^ 1)); };
    const names = l => { const n = [...new Map(l.map(h => [h[1], h])).values()].sort((x, y) => (V[P.b[y[1]] & 7] || 99) - (V[P.b[x[1]] & 7] || 99)).slice(0, 2).map(h => [O[P.b[h[1]] & 7], name(h[1])]);
      return n[0][0] === n[1][0] ? `${n[0][0]} de ${n[0][1]} e ${n[1][0]} de ${n[1][1]}` : `${n[0][0]} e ${n[1][0]}`; };
    const mine = now.filter(h => h[0] === t && good(h));
    if (new Set(mine.map(h => h[1])).size > 1) return { th: 'fork', t: `${san} é um garfo: ${O[who]} ataca ${names(mine)} ao mesmo tempo.` };
    const opened = now.filter(h => h[0] !== t && !before.has(h.join()) && good(h) && [3, 4, 5].includes(P.b[h[0]] & 7) && KIND(m) !== 2);
    if (opened.length) { const h = opened[0]; return { th: 'discoveredAttack', t: `${san} é um ataque descoberto: ${O[P.b[h[0]] & 7]} de ${name(h[0])} passa a atacar ${O[P.b[h[1]] & 7]} de ${name(h[1])}.` }; }
    for (const d of RAY[who] || []) { // cravada e espeto: duas peças na mesma linha
      const two = []; for (let x = t + d; !(x & 136) && two.length < 2; x += d) if (P.b[x]) { if (P.b[x] >> 3 === c) break; two.push(x); }
      if (two.length < 2) continue;
      const [x, y] = two, X = P.b[x] & 7, Y = P.b[y] & 7, vx = V[X] || 99, vy = V[Y] || 99;
      if (vx > vy && vy > 1 && vx > V[who]) return { th: 'skewer', t: `${san} é um espeto: ${O[X]} tem de fugir e deixa ${O[Y]} de ${name(y)} para trás.` };
      if (vx > 1 && vy > vx && vy > V[who]) return { th: 'pin', t: `${san} crava ${O[X]} de ${name(x)} contra ${O[Y]}.` };
    }
    const nail = now.find(h => h[0] === t && (P.b[h[1]] & 7) > 1 && pinned(P, h[1]));
    if (nail) return { th: 'pin', t: `${san} ataca ${O[P.b[nail[1]] & 7]} de ${name(nail[1])}, que está cravado e não pode fugir.`.replace(/(a (?:torre|dama) de .., que está crava)do/, '$1da') };
    return null;
  }
  // Mate na primeira linha, com o rei preso pelos próprios peões
  function corridor(fen, pv, c) {
    const P = new Engine.Position(fen); let m = 0;
    for (const u of pv) { m = P.fromUci(u); if (!m) return false; P.make(m); }
    if (!m || !P.inCheck() || P.legal().length) return false;
    const k = P.k[c], t = TO(m), up = c ? -16 : 16;
    return k >> 4 === (c ? 7 : 0) && t >> 4 === k >> 4 && [4, 5].includes(P.b[t] & 7) && [-1, 0, 1].filter(d => P.b[k + up + d] === 1 + c * 8).length > 1;
  }
  // Sem tema claro: diz pelo menos que peça acaba por cair
  function falls(fen, pv) {
    const P = new Engine.Position(fen), c = P.stm, first = P.fromUci(pv[0]); if (!first) return '';
    const san = `{${P.san(first)}}`; let top = null;
    for (const u of pv.slice(0, 8)) { const m = P.fromUci(u); if (!m) break; const k = P.b[TO(m)] & 7; if (P.stm === c && k > 1 && (!top || V[k] > V[top.k])) top = { k, s: P.san(m), sq: name(TO(m)), now: u === pv[0] }; P.make(m); }
    return !top ? `${san} ganha material.` : top.now ? `${san} captura ${O[top.k]} de ${top.sq}.` : `${san} ganha material: a seguir pode cair ${O[top.k]}, com {${top.s}}.`;
  }
  // Avaliação em palavras
  function words(v) {
    const n = Math.abs(v), w = v > 0 ? 'as brancas' : 'as pretas';
    return isMate(v) ? `perdida para ${v > 0 ? 'as pretas' : 'as brancas'}` : n < 50 ? 'equilibrada' : n < 150 ? `um pouco melhor para ${w}` : n < 350 ? `claramente melhor para ${w}` : `quase ganha para ${w}`;
  }
  const pawns = n => n > 8 ? 'muito material' :  n === 1 ? 'um peão' : `o equivalente a ${n} peões`;

  // fen: antes do lance; u: lance; b/a: avaliação antes/depois; pb: melhor variante; pa: resposta depois do lance
  function explain({ fen, u, b, a, pb, pa, theory }) {
    const P = new Engine.Position(fen), c = P.stm, s = c ? -1 : 1, B = b * s, A = a * s;
    const best = pb[0] && P.fromUci(pb[0]), bs = best ? `{${P.san(best)}}` : '', m = P.fromUci(u), castle = P.cast & (c ? 12 : 3), king = (P.b[FROM(m)] & 7) === 6 && KIND(m) !== 2;
    P.make(m); const fen1 = P.fen(), r = pa[0] && P.fromUci(pa[0]), rs = r ? `{${P.san(r)}}` : '';
    if (isMate(B) && B > 0 && !(isMate(A) && A > 0)) { const n = mateN(b); return { ar: 'best', th: n < 4 ? 'mateIn' + n : 'mateIn3', t: n === 1 ? `Havia mate num só lance: ${bs}.` : `Havia mate em ${n}, a começar por ${bs}.` }; }
    if (isMate(A) && A < 0 && !(isMate(B) && B < 0)) {
      const n = mateN(a), co = corridor(fen1, pa, c);
      return { ar: 'reply', th: co ? 'backRankMate' : n < 4 ? 'mateIn' + n : 'mateIn3', t: `${n === 1 ? `Permite mate no lance seguinte: ${rs}.` : `Permite mate em ${n}, a começar por ${rs}.`}${co ? ' É o mate do corredor: o rei não tem por onde sair.' : ''}` };
    }
    const lose = swing(fen, [u, ...pa], c), won = swing(fen, pb, c);
    if (rs && lose <= -1 && won - lose >= 1) {
      const T = tactic(fen1, pa); return { ar: 'reply', th: T?.th, t: `${T ? T.t : falls(fen1, pa)} No fim, custa ${pawns(-lose)}.` };
    }
    if (bs && won >= 1 && won - lose >= 1) {
      const T = tactic(fen, pb); return { ar: 'best', th: T?.th, t: `Havia melhor. ${T ? T.t : falls(fen, pb)} No fim, valia ${pawns(won)}.` };
    }
    let t = '';
    if (king && castle && [...P.b].some(p => p === (c ? 5 : 13))) t = 'O rei perde o direito de rocar com as damas ainda em jogo. ';
    if (theory) t += `Aqui a teoria (${theory.name}) segue com {${theory.san}}. `;
    return { ar: 'best', th: theory ? 'theory' : null, t: `${t}${words(a) === words(b) ? `Não perde peças já, mas dá mais vantagem ${c ? 'às brancas' : 'às pretas'}.` : `Não perde peças já, mas piora a posição. Antes: ${words(b)}. Agora: ${words(a)}.`}` };
  }
  // Perda de um lance, de 0 a 200, e a sua classe
  function judge(b, a, c, same) {
    const s = c ? -1 : 1, drop = same ? 0 : Math.max(0, (chance(b) - chance(a)) * s), B = b * s, A = a * s;
    let cat = drop >= 30 ? 'bl' : drop >= 20 ? 'er' : drop >= 10 ? 'im' : '';
    // Mate permitido ou falhado conta sempre, mais ou menos conforme a partida já estivesse decidida
    if (!same && isMate(A) && A < 0 && !(isMate(B) && B < 0)) cat = B < -999 ? 'im' : B < -700 ? 'er' : 'bl';
    if (!same && isMate(B) && B > 0 && !(isMate(A) && A > 0)) cat = A > 999 ? 'im' : A > 700 ? 'er' : 'bl';
    return { drop, cat, acc: Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop / 2) - 3.1669)) };
  }
  return { chance, show, lead, words, isMate, mateN, explain, judge, tactic, swing };
})();
if (typeof module !== 'undefined') module.exports = Review;
