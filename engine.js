// Regras completas do xadrez + adversário. Usado pela página e, como Web Worker, para pensar em segundo plano.
// Tabuleiro 0x88: casa = linha*16 + coluna, a1 = 0. Peças: 1 P, 2 N, 3 B, 4 R, 5 Q, 6 K; pretas = +8.
const Engine = (() => {
  const LET = '.PNBRQK';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const N_D = [31, 33, 14, 18, -31, -33, -14, -18], K_D = [1, -1, 16, -16, 15, 17, -15, -17];
  const B_D = [15, 17, -15, -17], R_D = [1, -1, 16, -16];
  const name = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
  const sq = n => n.charCodeAt(0) - 97 + (n.charCodeAt(1) - 49) * 16;

  // Zobrist: duas chaves de 32 bits
  let seed = 20240607;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const Z1 = new Int32Array(16 * 128).map(rnd), Z2 = new Int32Array(16 * 128).map(rnd);
  const ZC1 = new Int32Array(16).map(rnd), ZC2 = new Int32Array(16).map(rnd);
  const ZE1 = new Int32Array(128).map(rnd), ZE2 = new Int32Array(128).map(rnd);
  const ZS1 = rnd(), ZS2 = rnd();

  // Direitos de roque perdidos quando se toca numa casa
  const CM = new Uint8Array(128).fill(15);
  CM[0] = 13; CM[7] = 14; CM[4] = 12; CM[112] = 7; CM[119] = 11; CM[116] = 3;

  // Lance codificado: de | para<<7 | promoção<<14 | tipo<<17 (1 en passant, 2 roque, 3 avanço duplo)
  const FROM = m => m & 127, TO = m => (m >> 7) & 127, PROMO = m => (m >> 14) & 7, KIND = m => m >> 17;

  class Position {
    constructor(fen = START) { this.load(fen); }

    load(fen) {
      const [bd, stm, ca, ep, half, full] = fen.trim().split(/\s+/);
      this.b = new Int8Array(128); this.k = [-1, -1];
      bd.split('/').forEach((row, i) => {
        let s = (7 - i) * 16;
        for (const c of row) {
          if (c > '0' && c < '9') { s += +c; continue; }
          const t = LET.indexOf(c.toUpperCase()), p = c === c.toUpperCase() ? t : t + 8;
          this.b[s] = p; if (t === 6) this.k[p >> 3] = s;
          s++;
        }
      });
      this.stm = stm === 'b' ? 1 : 0;
      this.cast = [...'KQkq'].reduce((a, c, i) => a | ((ca || '').includes(c) ? 1 << i : 0), 0);
      this.ep = ep && ep !== '-' ? sq(ep) : -1;
      this.half = +half || 0; this.full = +full || 1;
      this.h1 = this.h2 = 0;
      for (let s = 0; s < 128; s++) if (!(s & 136) && this.b[s]) this.xor(this.b[s], s);
      if (this.stm) { this.h1 ^= ZS1; this.h2 ^= ZS2; }
      this.h1 ^= ZC1[this.cast]; this.h2 ^= ZC2[this.cast];
      if (this.ep >= 0) { this.h1 ^= ZE1[this.ep]; this.h2 ^= ZE2[this.ep]; }
      this.st = [];
    }

    xor(p, s) { const i = p * 128 + s; this.h1 ^= Z1[i]; this.h2 ^= Z2[i]; }

    fen() {
      let o = '';
      for (let r = 7; r >= 0; r--) {
        let e = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.b[r * 16 + f];
          if (!p) { e++; continue; }
          if (e) { o += e; e = 0; }
          o += p > 8 ? LET[p - 8].toLowerCase() : LET[p];
        }
        if (e) o += e;
        if (r) o += '/';
      }
      const ca = [...'KQkq'].filter((c, i) => this.cast & (1 << i)).join('') || '-';
      return `${o} ${this.stm ? 'b' : 'w'} ${ca} ${this.ep < 0 ? '-' : name(this.ep)} ${this.half} ${this.full}`;
    }

    attacked(s, by) {
      const b = this.b, o = by * 8, d = by ? 16 : -16;
      let t = s + d - 1; if (!(t & 136) && b[t] === 1 + o) return true;
      t = s + d + 1; if (!(t & 136) && b[t] === 1 + o) return true;
      for (let i = 0; i < 8; i++) {
        t = s + N_D[i]; if (!(t & 136) && b[t] === 2 + o) return true;
        t = s + K_D[i]; if (!(t & 136) && b[t] === 6 + o) return true;
      }
      for (let i = 0; i < 4; i++) {
        for (t = s + B_D[i]; !(t & 136); t += B_D[i]) if (b[t]) { if (b[t] === 3 + o || b[t] === 5 + o) return true; break; }
        for (t = s + R_D[i]; !(t & 136); t += R_D[i]) if (b[t]) { if (b[t] === 4 + o || b[t] === 5 + o) return true; break; }
      }
      return false;
    }

    inCheck(c = this.stm) { return this.attacked(this.k[c], c ^ 1); }

    // Lances pseudo-legais; onlyCaps = só capturas e promoções
    gen(onlyCaps) {
      const b = this.b, c = this.stm, o = c * 8, out = [];
      const add = (f, t, p = 0, k = 0) => out.push(f | t << 7 | p << 14 | k << 17);
      for (let s = 0; s < 128; s++) {
        if (s & 136) { s += 7; continue; }
        const p = b[s];
        if (!p || p >> 3 !== c) continue;
        const ty = p & 7;
        if (ty === 1) {
          const d = c ? -16 : 16, last = c ? 0 : 7;
          const push = t => { if (t >> 4 === last) for (const q of [5, 2, 4, 3]) add(s, t, q); else add(s, t); };
          let t = s + d;
          if (!b[t]) {
            if (t >> 4 === last) push(t);
            else if (!onlyCaps) { add(s, t); if (s >> 4 === (c ? 6 : 1) && !b[t + d]) add(s, t + d, 0, 3); }
          }
          for (const e of [-1, 1]) {
            t = s + d + e;
            if (t & 136) continue;
            if (b[t] && b[t] >> 3 !== c) push(t);
            else if (t === this.ep) add(s, t, 0, 1);
          }
        } else if (ty === 2 || ty === 6) {
          const D = ty === 2 ? N_D : K_D;
          for (let i = 0; i < 8; i++) {
            const t = s + D[i];
            if (t & 136) continue;
            if (b[t] ? b[t] >> 3 !== c : !onlyCaps) add(s, t);
          }
          if (ty === 6 && !onlyCaps && s === (c ? 116 : 4)) {
            if (this.cast & (c ? 4 : 1) && !b[s + 1] && !b[s + 2] && b[s + 3] === 4 + o &&
              !this.attacked(s, c ^ 1) && !this.attacked(s + 1, c ^ 1)) add(s, s + 2, 0, 2);
            if (this.cast & (c ? 8 : 2) && !b[s - 1] && !b[s - 2] && !b[s - 3] && b[s - 4] === 4 + o &&
              !this.attacked(s, c ^ 1) && !this.attacked(s - 1, c ^ 1)) add(s, s - 2, 0, 2);
          }
        } else {
          const D = ty === 3 ? B_D : ty === 4 ? R_D : K_D;
          for (const d of D) for (let t = s + d; !(t & 136); t += d) {
            if (b[t]) { if (b[t] >> 3 !== c) add(s, t); break; }
            if (!onlyCaps) add(s, t);
          }
        }
      }
      return out;
    }

    // Faz o lance; devolve false (e desfaz) se deixar o próprio rei em xeque
    make(m) {
      const b = this.b, f = FROM(m), t = TO(m), pr = PROMO(m), k = KIND(m), c = this.stm, p = b[f];
      let cap = b[t], cs = t;
      if (k === 1) { cs = t + (c ? 16 : -16); cap = b[cs]; }
      this.st.push([m, cap, this.cast, this.ep, this.half, this.h1, this.h2]);
      if (cap) { b[cs] = 0; this.xor(cap, cs); }
      b[f] = 0; this.xor(p, f);
      const q = pr ? pr + c * 8 : p;
      b[t] = q; this.xor(q, t);
      if ((p & 7) === 6) this.k[c] = t;
      if (k === 2) {
        const rf = t > f ? t + 1 : t - 2, rt = t > f ? t - 1 : t + 1, r = b[rf];
        b[rf] = 0; b[rt] = r; this.xor(r, rf); this.xor(r, rt);
      }
      this.h1 ^= ZC1[this.cast]; this.h2 ^= ZC2[this.cast];
      this.cast &= CM[f] & CM[t];
      this.h1 ^= ZC1[this.cast]; this.h2 ^= ZC2[this.cast];
      if (this.ep >= 0) { this.h1 ^= ZE1[this.ep]; this.h2 ^= ZE2[this.ep]; }
      this.ep = -1;
      if (k === 3) {
        // só conta como en passant se houver mesmo um peão que possa capturar
        const e = (f + t) >> 1, en = 1 + (c ^ 1) * 8;
        if ((!((t + 1) & 136) && b[t + 1] === en) || (!((t - 1) & 136) && b[t - 1] === en)) {
          this.ep = e; this.h1 ^= ZE1[e]; this.h2 ^= ZE2[e];
        }
      }
      this.half = cap || (p & 7) === 1 ? 0 : this.half + 1;
      if (c) this.full++;
      this.stm ^= 1; this.h1 ^= ZS1; this.h2 ^= ZS2;
      if (this.attacked(this.k[c], c ^ 1)) { this.undo(); return false; }
      return true;
    }

    undo() {
      const [m, cap, ca, ep, half, h1, h2] = this.st.pop();
      const b = this.b, f = FROM(m), t = TO(m), k = KIND(m);
      this.stm ^= 1;
      const c = this.stm, p = PROMO(m) ? 1 + c * 8 : b[t];
      b[t] = 0; b[f] = p;
      if (cap) b[k === 1 ? t + (c ? 16 : -16) : t] = cap;
      if ((p & 7) === 6) this.k[c] = f;
      if (k === 2) { const rf = t > f ? t + 1 : t - 2, rt = t > f ? t - 1 : t + 1; b[rf] = b[rt]; b[rt] = 0; }
      if (c) this.full--;
      this.cast = ca; this.ep = ep; this.half = half; this.h1 = h1; this.h2 = h2;
    }

    nullMove() {
      this.st.push([0, 0, this.cast, this.ep, this.half, this.h1, this.h2]);
      if (this.ep >= 0) { this.h1 ^= ZE1[this.ep]; this.h2 ^= ZE2[this.ep]; this.ep = -1; }
      this.stm ^= 1; this.h1 ^= ZS1; this.h2 ^= ZS2; this.half++;
    }
    undoNull() { const s = this.st.pop(); this.stm ^= 1; this.ep = s[3]; this.half = s[4]; this.h1 = s[5]; this.h2 = s[6]; }

    legal() { return this.gen().filter(m => this.make(m) && (this.undo(), true)); }

    repeats() {
      let n = 1;
      for (let i = this.st.length - 2; i >= 0 && i >= this.st.length - this.half; i -= 2)
        if (this.st[i][5] === this.h1 && this.st[i][6] === this.h2) n++;
      return n;
    }

    poor() { // material insuficiente para mate
      const pcs = [];
      for (let s = 0; s < 128; s++) if (!(s & 136) && this.b[s] && (this.b[s] & 7) !== 6) pcs.push([this.b[s] & 7, ((s >> 4) + s) & 1]);
      if (!pcs.length) return true;
      if (pcs.length === 1) return pcs[0][0] === 2 || pcs[0][0] === 3;
      return pcs.every(p => p[0] === 3 && p[1] === pcs[0][1]);
    }

    // null enquanto a partida continua
    result() {
      if (!this.legal().length) return this.inCheck() ? { win: this.stm ^ 1, why: 'xeque-mate' } : { win: -1, why: 'rei afogado' };
      if (this.poor()) return { win: -1, why: 'material insuficiente' };
      if (this.half >= 100) return { win: -1, why: 'regra dos 50 lances' };
      if (this.repeats() >= 3) return { win: -1, why: 'repetição da posição' };
      return null;
    }

    uci(m) { return name(FROM(m)) + name(TO(m)) + (PROMO(m) ? LET[PROMO(m)].toLowerCase() : ''); }
    fromUci(u) { return this.legal().find(m => this.uci(m) === u) || 0; }

    san(m) {
      const f = FROM(m), t = TO(m), ty = this.b[f] & 7, cap = this.b[t] || KIND(m) === 1;
      let s;
      if (KIND(m) === 2) s = t > f ? 'O-O' : 'O-O-O';
      else if (ty === 1) s = (cap ? 'abcdefgh'[f & 7] + 'x' : '') + name(t) + (PROMO(m) ? '=' + LET[PROMO(m)] : '');
      else {
        const tw = this.legal().filter(x => TO(x) === t && FROM(x) !== f && this.b[FROM(x)] === this.b[f]).map(FROM);
        let d = '';
        if (tw.length) d = tw.every(x => (x & 7) !== (f & 7)) ? name(f)[0] : tw.every(x => x >> 4 !== f >> 4) ? name(f)[1] : name(f);
        s = LET[ty] + d + (cap ? 'x' : '') + name(t);
      }
      this.make(m);
      if (this.inCheck()) s += this.legal().length ? '+' : '#';
      this.undo();
      return s;
    }
    fromSan(x) { const c = x.replace(/[!?+#]/g, ''); return this.legal().find(m => this.san(m).replace(/[+#]/g, '') === c) || 0; }
  }

  // ---------- Avaliação ----------
  const VAL = [0, 100, 320, 330, 500, 900, 0];
  const T = s => s.trim().split(/\s+/).map(Number); // escrito da 8.ª para a 1.ª linha
  const PST = [null,
    T(`0 0 0 0 0 0 0 0  50 50 50 50 50 50 50 50  10 10 20 30 30 20 10 10  5 5 10 25 25 10 5 5
       0 0 0 20 20 0 0 0  5 -5 -10 0 0 -10 -5 5  5 10 10 -20 -20 10 10 5  0 0 0 0 0 0 0 0`),
    T(`-50 -40 -30 -30 -30 -30 -40 -50  -40 -20 0 0 0 0 -20 -40  -30 0 10 15 15 10 0 -30  -30 5 15 20 20 15 5 -30
       -30 0 15 20 20 15 0 -30  -30 5 10 15 15 10 5 -30  -40 -20 0 5 5 0 -20 -40  -50 -40 -30 -30 -30 -30 -40 -50`),
    T(`-20 -10 -10 -10 -10 -10 -10 -20  -10 0 0 0 0 0 0 -10  -10 0 5 10 10 5 0 -10  -10 5 5 10 10 5 5 -10
       -10 0 10 10 10 10 0 -10  -10 10 10 10 10 10 10 -10  -10 5 0 0 0 0 5 -10  -20 -10 -10 -10 -10 -10 -10 -20`),
    T(`0 0 0 0 0 0 0 0  5 10 10 10 10 10 10 5  -5 0 0 0 0 0 0 -5  -5 0 0 0 0 0 0 -5
       -5 0 0 0 0 0 0 -5  -5 0 0 0 0 0 0 -5  -5 0 0 0 0 0 0 -5  0 0 0 5 5 0 0 0`),
    T(`-20 -10 -10 -5 -5 -10 -10 -20  -10 0 0 0 0 0 0 -10  -10 0 5 5 5 5 0 -10  -5 0 5 5 5 5 0 -5
       0 0 5 5 5 5 0 -5  -10 5 5 5 5 5 0 -10  -10 0 5 0 0 0 0 -10  -20 -10 -10 -5 -5 -10 -10 -20`),
    T(`-30 -40 -40 -50 -50 -40 -40 -30  -30 -40 -40 -50 -50 -40 -40 -30  -30 -40 -40 -50 -50 -40 -40 -30  -30 -40 -40 -50 -50 -40 -40 -30
       -20 -30 -30 -40 -40 -30 -30 -20  -10 -20 -20 -20 -20 -20 -20 -10  20 20 0 0 0 0 20 20  20 30 10 0 0 10 30 20`),
    T(`-50 -40 -30 -20 -20 -30 -40 -50  -30 -20 -10 0 0 -10 -20 -30  -30 -10 20 30 30 20 -10 -30  -30 -10 30 40 40 30 -10 -30
       -30 -10 30 40 40 30 -10 -30  -30 -10 20 30 30 20 -10 -30  -30 -30 0 0 0 0 -30 -30  -50 -30 -30 -30 -30 -30 -30 -50`)];
  const PASS = [0, 5, 10, 20, 40, 70, 120, 0];

  function evaluate(P) {
    const b = P.b, sc = [0, 0], bi = [0, 0], np = [0, 0], pw = [[], []], fl = [new Uint8Array(10), new Uint8Array(10)], rk = [];
    for (let s = 0; s < 128; s++) {
      if (s & 136) { s += 7; continue; }
      const p = b[s]; if (!p) continue;
      const c = p >> 3, ty = p & 7, f = s & 7, r = s >> 4;
      if (ty === 6) continue;
      sc[c] += VAL[ty] + PST[ty][(c ? r : 7 - r) * 8 + f];
      if (ty === 1) { pw[c].push(s); fl[c][f + 1]++; } else np[c] += VAL[ty];
      if (ty === 3) bi[c]++;
      if (ty === 4) rk.push(s);
    }
    const eg = np[0] + np[1] <= 2600;
    for (const c of [0, 1]) {
      const k = P.k[c], r = k >> 4, f = k & 7;
      sc[c] += PST[eg ? 7 : 6][(c ? r : 7 - r) * 8 + f];
      if (bi[c] > 1) sc[c] += 30;
      for (const s of pw[c]) {
        const pf = s & 7, pr = c ? 7 - (s >> 4) : s >> 4;
        if (fl[c][pf + 1] > 1) sc[c] -= 10;
        if (!fl[c][pf] && !fl[c][pf + 2]) sc[c] -= 12;
        if (!pw[c ^ 1].some(e => Math.abs((e & 7) - pf) < 2 && (c ? 7 - (e >> 4) : e >> 4) > pr)) sc[c] += PASS[pr] * (eg ? 1.5 : 1) | 0;
      }
      if (!eg) for (let e = f; e <= f + 2; e++) if (e > 0 && e < 9 && !fl[c][e]) sc[c] -= 14;
      // sem peões contra: empurrar o rei adversário para a borda e aproximar o nosso
      if (np[c] >= 500 && !np[c ^ 1] && !pw[c ^ 1].length) {
        const e = P.k[c ^ 1], er = e >> 4, ef = e & 7;
        sc[c] += (Math.max(3 - er, er - 4) + Math.max(3 - ef, ef - 4)) * 12 - (Math.abs(r - er) + Math.abs(f - ef)) * 5;
      }
    }
    for (const s of rk) { const c = b[s] >> 3, f = (s & 7) + 1; if (!fl[c][f]) sc[c] += fl[c ^ 1][f] ? 10 : 20; }
    return P.stm ? sc[1] - sc[0] : sc[0] - sc[1];
  }

  // ---------- Pesquisa ----------
  const MATE = 30000, TS = 1 << 18;
  const tk = new Int32Array(TS), tm = new Int32Array(TS), ts = new Int16Array(TS), td = new Int8Array(TS), tf = new Uint8Array(TS);
  let stop, nodes, killers, hist, root;

  function order(P, ms, tt, ply) {
    const b = P.b, k = killers[ply] || [];
    return ms.map(m => {
      const v = b[TO(m)] & 7;
      let s = m === tt ? 1e9 : v ? 1e7 + VAL[v] * 10 - VAL[b[FROM(m)] & 7] / 10 : PROMO(m) ? 9e6 + PROMO(m) : k.includes(m) ? 8e6 : hist[(b[FROM(m)] << 7) + TO(m)];
      return [s, m];
    }).sort((x, y) => y[0] - x[0]).map(x => x[1]);
  }

  const tick = () => { if (!(++nodes & 2047) && Date.now() > stop) throw stop; };

  function quiesce(P, a, be, ply) {
    tick();
    const chk = P.inCheck();
    if (!chk) {
      const e = evaluate(P);
      if (e >= be || ply > 60) return e;
      if (e > a) a = e;
    } else if (ply > 60) return evaluate(P);
    let any = false;
    for (const m of order(P, P.gen(!chk), 0, 99)) {
      if (!P.make(m)) continue;
      any = true;
      const s = -quiesce(P, -be, -a, ply + 1);
      P.undo();
      if (s >= be) return s;
      if (s > a) a = s;
    }
    return chk && !any ? -MATE + ply : a;
  }

  function search(P, d, a, be, ply, nul) {
    tick();
    if (ply && (P.half >= 100 || P.repeats() > 1 || (P.half > 1 && P.poor()))) return 0;
    const chk = P.inCheck();
    if (chk && ply < 40) d++;
    if (d <= 0) return quiesce(P, a, be, ply);
    const i = P.h1 & (TS - 1);
    let tt = 0;
    if (tk[i] === P.h2) {
      tt = tm[i];
      if (ply && td[i] >= d) {
        let s = ts[i]; s = s > 29000 ? s - ply : s < -29000 ? s + ply : s;
        if (tf[i] === 0 || (tf[i] === 1 && s >= be) || (tf[i] === 2 && s <= a)) return s;
      }
    }
    if (nul && !chk && d >= 3 && ply && be < 29000) {
      let big = 0;
      for (let s = 0; s < 120 && !big; s++) if (!(s & 136) && P.b[s] >> 3 === P.stm && (P.b[s] & 7) > 1 && (P.b[s] & 7) < 6) big = 1;
      if (big && evaluate(P) >= be) {
        P.nullMove();
        let s; try { s = -search(P, d - 3, -be, -be + 1, ply + 1, false); } finally { P.undoNull(); }
        if (s >= be) return be;
      }
    }
    let best = -MATE, bm = 0, n = 0; const a0 = a;
    for (const m of order(P, P.gen(), tt, ply)) {
      const quiet = !P.b[TO(m)] && !PROMO(m);
      if (!P.make(m)) continue;
      n++;
      let s;
      try {
        if (n === 1) s = -search(P, d - 1, -be, -a, ply + 1, true);
        else {
          const r = n > 4 && d >= 3 && quiet && !chk && !P.inCheck() ? 1 : 0;
          s = -search(P, d - 1 - r, -a - 1, -a, ply + 1, true);
          if (s > a && (r || s < be)) s = -search(P, d - 1, -be, -a, ply + 1, true);
        }
      } finally { P.undo(); }
      if (s > best) { best = s; bm = m; if (!ply) root = { m, s }; }
      if (s > a) a = s;
      if (a >= be) {
        if (quiet) { const k = killers[ply] ||= []; if (k[0] !== m) { k[1] = k[0]; k[0] = m; } hist[(P.b[FROM(m)] << 7) + TO(m)] += d * d; }
        break;
      }
    }
    if (!n) return chk ? -MATE + ply : 0;
    tk[i] = P.h2; tm[i] = bm; td[i] = d; tf[i] = best >= be ? 1 : best <= a0 ? 2 : 0;
    ts[i] = best > 29000 ? best + ply : best < -29000 ? best - ply : best;
    return best;
  }

  const fresh = ms => { stop = Date.now() + ms; nodes = 0; killers = []; hist = new Int32Array(16 * 128); };

  // Melhor lance dentro do tempo dado
  function best(P, ms = 1000, maxD = 30) {
    fresh(ms); root = null;
    let r = null; const depth = P.st.length;
    for (let d = 1; d <= maxD; d++) {
      try { search(P, d, -MATE, MATE, 0, false); r = { ...root, d }; if (Math.abs(root.s) > 29000 && d > MATE - Math.abs(root.s)) break; }
      catch (e) { if (e !== stop) throw e; while (P.st.length > depth) P.undo(); break; }
    }
    if (!r) { const m = P.legal()[0]; r = m ? { m, s: 0, d: 0 } : null; }
    return r;
  }

  // Níveis: os três primeiros veem pouco e enganam-se de propósito
  const LEVELS = [
    { d: 1, noise: 130, slip: .3 }, { d: 2, noise: 70, slip: .1 }, { d: 3, noise: 25, slip: 0 },
    { ms: 500, max: 5 }, { ms: 1800, max: 30 }];
  function play(P, level) {
    const L = LEVELS[level - 1];
    // Contra um rei sozinho, todos os níveis sabem dar mate: sem isto os mais fracos andavam às voltas
    let bare = true;
    for (let s = 0; s < 128 && bare; s++) if (!(s & 136) && P.b[s] && P.b[s] >> 3 !== P.stm && (P.b[s] & 7) !== 6) bare = false;
    if (bare) return best(P, 600);
    if (L.ms) return best(P, L.ms, L.max);
    const ms = P.legal();
    if (!ms.length) return null;
    if (Math.random() < L.slip) return { m: ms[Math.random() * ms.length | 0], s: 0 };
    fresh(4000);
    let top = null; const depth = P.st.length;
    for (const m of ms) {
      let s;
      P.make(m);
      try { s = -search(P, L.d - 1, -MATE, MATE, 1, false); }
      catch (e) { if (e !== stop) throw e; while (P.st.length > depth) P.undo(); break; }
      P.undo();
      s += (Math.random() - .5) * 2 * L.noise;
      if (!top || s > top.s) top = { m, s };
    }
    return top || { m: ms[0], s: 0 };
  }

  return { Position, START, name, sq, FROM, TO, PROMO, KIND, evaluate, best, play };
})();

// Modo Worker: recebe {id, start, moves, level} e devolve o lance em notação de coordenadas
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  onmessage = ({ data: q }) => {
    const P = new Engine.Position(q.start);
    for (const u of q.moves) P.make(P.fromUci(u));
    const r = q.level ? Engine.play(P, q.level) : Engine.best(P, q.ms);
    postMessage({ id: q.id, move: r && P.uci(r.m), score: r && r.s });
  };
}
if (typeof module !== 'undefined') module.exports = Engine;
