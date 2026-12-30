// Testes sem dependências: node tools/testar.js
const p = f => require('../' + f);
global.Engine = p('engine.js');
const C = p('content.js'); global.OPENINGS = C.OPENINGS; global.THEMES = C.THEMES; p('openings2.js');
const PUZZLES = p('puzzles.js'), FINALS = p('finals.js'), Review = p('review.js'), { Position, START, best } = Engine;
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FALHA', t); } };

// 1. Regras: número de posições conhecido (perft)
const perft = (P, d) => { if (!d) return 1; let n = 0; for (const m of P.gen()) if (P.make(m)) { n += perft(P, d - 1); P.undo(); } return n; };
for (const [f, d, n] of [[START, 4, 197281], ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 5, 674624], ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379]]) ok(perft(new Position(f), d) === n, 'perft ' + f);

// 2. Aberturas: lances legais, notação exata e explicação em todos
let lines = 0;
for (const o of OPENINGS) { const notes = new Set(); for (const l of o.lines) { lines++; const P = new Position(); let k = '';
  for (const mv of l.moves) { const x = mv.split(' ')[0], m = P.fromSan(x); k += ' ' + x; if (mv.length > x.length) notes.add(k);
    ok(m && P.san(m) === x, `${l.id} ${x}`); ok(notes.has(k), `${l.id} sem explicação em${k}`); if (!m) break; P.make(m); } } }

// 3. Desafios: legais, ids únicos, mates que são mesmo mate
ok(new Set(PUZZLES.map(x => x[0])).size === PUZZLES.length, 'ids repetidos');
for (const [id, th, , fen, mv] of PUZZLES) { const P = new Position(fen); ok(THEMES[th], id + ' tema');
  for (const u of mv.split(' ')) { const m = P.fromUci(u); ok(m, `${id} ${u}`); if (!m) break; P.make(m); }
  if (/mate/i.test(th)) ok(P.inCheck() && !P.legal().length, id + ' não é mate'); }

// 4. Finais: setas legais e posições de treino que se ganham
for (const f of FINALS) { for (const [fen, u] of f.steps) if (u) ok(new Position(fen).fromUci(u), `${f.id} ${u}`);
  for (const s of f.starts) { const P = new Position(s); let n = 0; ok(!P.inCheck(1), s + ' ilegal');
    while (!P.result() && n < 100 && !(f.goal === 'promo' && !P.stm && [...P.b].some(x => x === 5 || x === 4))) { P.make(best(P, 150).m); n++; }
    const r = P.result(); ok(r ? r.win === 0 : n < 100, `${f.id} ${s}`); } }

// 5. Análise: reconhece os temas na maioria dos problemas conhecidos
for (const [th, min] of [['fork', 40], ['hangingPiece', 45], ['discoveredAttack', 25], ['pin', 25], ['skewer', 25]]) {
  const n = PUZZLES.filter(x => x[1] === th).filter(x => { const P = new Position(x[3]), m = x[4].split(' '); P.make(P.fromUci(m[0])); return Review.tactic(P.fen(), m.slice(1))?.th === th; }).length;
  ok(n >= min, `${th}: só ${n}`); }

console.log(`${lines} linhas, ${PUZZLES.length} desafios, ${FINALS.length} finais: ${bad ? bad + ' falhas' : 'tudo certo'}`);
process.exit(bad ? 1 : 0);
