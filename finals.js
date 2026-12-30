// Finais. steps: lição (posição, setas e casas, texto). starts: posições de treino.
// goal: 'mate'; 'promo' (promover sem perder a dama); 'torre' (promover ou ganhar a torre); 'peao' (ganhar o peão);
// 'empate' (aguentar "limit" lances sem ficar perdido). side: lado do jogador, 'w' se faltar. sf: o adversário é o Stockfish.
const FINALS = [
  { id: 'torres', name: 'Duas torres', goal: 'mate', limit: 12, say: 'A escada: uma torre corta, a outra dá xeque. O rei nem precisa de ajudar.', steps: [
    ['8/8/8/4k3/7R/R7/8/4K3 w - - 0 1', 'a3a5', 'A torre de h4 fecha a 4.ª linha: o rei preto não a pode atravessar. A outra torre dá xeque na linha seguinte.'],
    ['8/8/4k3/R7/7R/8/8/4K3 w - - 0 1', 'h4h6', 'O rei recuou. As torres trocam de papel: a de a5 fecha, a de h4 dá xeque.'],
    ['8/2k5/7R/R7/8/8/8/4K3 w - - 0 1', 'a5a7', 'Repete até à última linha. Aqui {Ra7+} serve, mas repara antes se o rei consegue atacar a torre.'],
    ['8/8/1k6/R7/7R/8/8/4K3 w - - 0 1', 'a5g5', 'O rei atacou a torre de a5. Leva-a para o outro lado do tabuleiro, na mesma linha, e a escada continua.'],
    ['3k4/6R1/7R/8/8/8/8/4K3 w - - 0 1', 'h6h8', 'O último degrau: mate.']],
    starts: ['8/8/8/3k4/8/8/8/R3K2R w - - 0 1', '8/8/4k3/8/8/1R6/6R1/4K3 w - - 0 1', '8/8/2k5/8/8/R7/7R/6K1 w - - 0 1', '8/5k2/8/8/8/8/1R6/R5K1 w - - 0 1', '8/8/8/4k3/8/R7/8/2K4R w - - 0 1'] },
  { id: 'dama', name: 'Rei e dama', goal: 'mate', limit: 15, say: 'A dama empurra o rei para a borda e o teu rei vem ajudar. O perigo é afogá-lo.', steps: [
    ['8/8/8/4k3/8/8/6Q1/4K3 w - - 0 1', 'g2g4', 'A dama fecha o rei numa caixa. Põe-na a um salto de cavalo do rei preto, sem dar xeque: aqui, em g4.'],
    ['8/8/3k4/8/6Q1/8/8/4K3 w - - 0 1', 'g4f5', 'O rei mexe-se e a dama copia o movimento. A caixa fica cada vez mais pequena.'],
    ['8/2k5/8/5Q2/8/8/8/4K3 w - - 0 1', 'f5e6', 'Continua a copiar, sempre à distância de um salto de cavalo, até o rei chegar à borda.'],
    ['k7/2Q5/8/8/8/3K4/8/8 b - - 0 1', '', 'Cuidado! As pretas jogam, não estão em xeque e não têm lances: rei afogado, empate. Com o rei no canto, deixa-lhe sempre uma casa livre.'],
    ['4k3/Q7/8/4K3/8/8/8/8 w - - 0 1', 'e5e6', 'Com o rei preso na borda, a dama fica na 7.ª linha e é a vez de o teu rei se aproximar.'],
    ['5k2/Q7/5K2/8/8/8/8/8 w - - 0 1', 'a7f7', 'A dama, apoiada pelo rei, dá mate mesmo em frente ao rei preto.']],
    starts: ['8/8/8/4k3/8/8/8/3QK3 w - - 0 1', '8/8/3k4/8/8/8/1Q6/K7 w - - 0 1', '8/8/5k2/8/8/1Q6/8/6K1 w - - 0 1', '8/2k5/8/8/8/8/5Q2/7K w - - 0 1', '8/8/8/3k4/8/8/7Q/2K5 w - - 0 1'] },
  { id: 'torre', name: 'Rei e torre', goal: 'mate', limit: 25, say: 'Aqui o rei tem de trabalhar desde o início. É o final que toda a gente devia saber.', steps: [
    ['8/8/8/4k3/8/8/8/R3K3 w - - 0 1', 'a1a4', 'A torre fecha uma linha inteira. O rei preto fica preso na metade de cima.'],
    ['8/8/8/4k3/R7/8/4K3/8 w - - 0 1', 'e2e3', 'A torre sozinha não chega: traz o rei para junto do dele.'],
    ['8/8/8/4k3/R7/4K3/8/8 w - - 0 1', 'a4a5', 'O momento chave: reis frente a frente, com uma casa entre eles. Agora o xeque obriga o rei preto a recuar uma linha.'],
    ['8/8/8/1k6/R7/3K4/8/8 w - - 0 1', 'a4h4', 'Se o rei atacar a torre, leva-a para longe na mesma linha. A parede mantém-se.'],
    ['8/8/3k4/R7/4K3/8/8/8 w - - 0 1', 'a5h5', 'Se os reis não estão frente a frente, faz um lance de espera com a torre na mesma linha. As pretas têm de se mexer.'],
    ['4k3/8/4K3/8/8/8/8/R7 w - - 0 1', 'a1a8', 'Na borda, com os reis frente a frente, o xeque é mate.']],
    starts: ['8/8/8/4k3/8/8/8/R3K3 w - - 0 1', '8/8/3k4/8/8/8/8/4K2R w - - 0 1', '8/8/5k2/8/8/2K5/8/7R w - - 0 1', '8/3k4/8/8/3K4/8/8/R7 w - - 0 1', '8/8/8/2k5/8/8/6R1/6K1 w - - 0 1'] },
  { id: 'peao', name: 'Rei e peão', goal: 'promo', limit: 20, say: 'Quem ganha a oposição ganha o final. O rei vai à frente, o peão atrás.', steps: [
    ['4k3/8/8/4K3/4P3/8/8/8 w - - 0 1', 'e5e6', 'O rei vai à frente do peão. Assim ficas em oposição: reis frente a frente, e é a vez das pretas. Quem tem de se mexer perde terreno.'],
    ['3k4/8/4K3/8/4P3/8/8/8 w - - 0 1', 'e6f7', 'O rei preto cedeu para um lado. O teu avança pelo outro e controla e8, a casa da promoção.'],
    ['8/3k1K2/8/8/4P3/8/8/8 w - - 0 1', 'e4e5', 'Agora o peão corre protegido pelo rei. Ninguém o para.'],
    ['4k3/4P3/4K3/8/8/8/8/8 b - - 0 1', '', 'O erro clássico: o peão foi à frente. As pretas jogam e não têm lances: rei afogado, empate.'],
    ['8/4k3/8/4K3/8/4P3/8/8 w - - 0 1', 'e3e4', 'Reis frente a frente, mas a vez é tua. Um lance de peão passa a vez às pretas: por isso guarda-o para quando fizer falta.']],
    starts: ['4k3/8/8/4K3/4P3/8/8/8 w - - 0 1', '8/3k4/8/3K4/8/3P4/8/8 w - - 0 1', '8/5k2/8/5K2/8/5P2/8/8 w - - 0 1', '8/8/2k5/8/2K5/8/2P5/8 w - - 0 1', '8/8/6k1/8/6K1/8/6P1/8 w - - 0 1', '2k5/8/8/2K5/2P5/8/8/8 w - - 0 1'] },
  { id: 'lucena', name: 'Posição de Lucena', goal: 'torre', limit: 20, sf: 1, aim: 'Promove o peão ou obriga as pretas a dar a torre por ele.', say: 'Torre e peão contra torre: a ponte que ganha. É o final mais importante que há.', steps: [
    ['6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1', 'g7 g8', 'O peão está a um passo de ser dama, mas o teu rei tapa-lhe o caminho. Se ele sair já, a torre preta não para de dar xeques. Precisas de um abrigo.'],
    ['6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1', 'f1f4', 'Começa a ponte: a torre vai para a 4.ª linha. Parece estranho, mas já vais ver para quê.'],
    ['6K1/4k1P1/8/8/5R2/8/8/7r w - - 0 1', 'f4e4', 'Agora um xeque, para afastar o rei preto e dar espaço ao teu.'],
    ['6K1/3k2P1/8/8/4R3/8/8/7r w - - 0 1', 'g8f7', 'O rei sai. Os xeques vão começar, e tu desces com o rei em direção à torre.'],
    ['8/3k2P1/8/6K1/4R3/8/8/6r1 w - - 0 1', 'e4g4', 'A ponte está feita: a torre tapa o xeque na 4.ª linha, e o peão vai a dama.']],
    starts: ['6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1', '2K5/2P1k3/8/8/8/8/1r6/3R4 w - - 0 1', '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', '3K4/3P1k2/8/8/8/8/2r5/4R3 w - - 0 1', '4K3/4P1k1/8/8/8/8/3r4/5R2 w - - 0 1'] },
  { id: 'philidor', name: 'Posição de Philidor', goal: 'empate', limit: 15, side: 'b', sf: 1, aim: 'Aguenta 15 lances sem ficares perdido.', say: 'A outra face: com torre contra torre e peão, como salvar o empate.', steps: [
    ['4k3/7R/r7/3KP3/8/8/8/8 b - - 0 1', 'b6 c6 d6 e6 f6 g6', 'Tens um peão a menos. O segredo é a torre na 6.ª linha: ela não deixa o rei branco avançar.'],
    ['4k3/7R/r7/3KP3/8/8/8/8 b - - 0 1', 'a6b6', 'Não faças nada de especial. Espera, com a torre a andar pela mesma linha e o rei em frente ao peão.'],
    ['4k3/7R/1r2P3/3K4/8/8/8/8 b - - 0 1', 'b6b1', 'O peão avançou. Agora o rei branco já não tem onde se esconder, e a torre corre para o outro lado do tabuleiro.'],
    ['4k3/7R/3KP3/8/8/8/8/1r6 b - - 0 1', 'b1d1', 'Xeques por trás, sem parar. O rei não tem abrigo: é empate.']],
    starts: ['4k3/7R/r7/3KP3/8/8/8/8 b - - 0 1', '3k4/7R/r7/4K3/3P4/8/8/8 b - - 0 1', '4k3/R7/7r/4K3/4P3/8/8/8 b - - 0 1', '5k2/R7/7r/4KP2/8/8/8/8 b - - 0 1', '2k5/7R/r7/3K4/2P5/8/8/8 b - - 0 1'] },
  { id: 'damapeao', name: 'Dama contra peão', goal: 'peao', limit: 20, sf: 1, aim: 'Ganha o peão, ou dá mate, em 20 lances ou menos.', say: 'O peão está a um passo de ser dama. A tua dama chega para o parar, se souberes como.', steps: [
    ['8/8/8/8/Q7/8/3kp3/7K w - - 0 1', 'a4d4', 'Aproxima a dama com xeques. Assim o peão nunca tem tempo para avançar.'],
    ['8/1K6/8/8/8/4Q3/4p3/5k2 w - - 0 1', 'e3f3', 'Este é o xeque que interessa: para não perder o peão, o rei tem de se pôr à frente dele.'],
    ['8/1K6/8/8/8/5Q2/4p3/4k3 w - - 0 1', 'b7c6', 'O rei preto tapa o próprio peão. É o teu momento: aproxima o rei um passo. Depois repete tudo.'],
    ['8/8/8/8/8/3K1Q2/4p3/4k3 w - - 0 1', 'f3e2', 'Quando o rei chega, a dama come o peão e é mate.'],
    ['8/8/8/8/8/1Q6/p7/k6K b - - 0 1', '', 'A exceção: com peões nas colunas a, c, f ou h e o teu rei longe, costuma ser empate. Aqui as pretas não têm lances: rei afogado.']],
    starts: ['8/8/8/8/Q7/8/3kp3/7K w - - 0 1', '8/8/8/8/8/8/3kp3/K6Q w - - 0 1', 'Q7/8/8/8/8/8/1p1k4/6K1 w - - 0 1', '7Q/8/8/8/8/8/3pk3/K7 w - - 0 1', 'Q7/8/8/8/8/8/1pk5/6K1 w - - 0 1'] },
  { id: 'defesa', name: 'Salvar um peão a menos', goal: 'empate', limit: 12, side: 'b', sf: 1, aim: 'Aguenta 12 lances sem ficares perdido.', say: 'Só tens o rei contra rei e peão. Com a oposição, empatas.', steps: [
    ['8/4k3/8/4K3/4P3/8/8/8 w - - 0 1', 'e7 e5', 'Reis frente a frente, e a vez é das brancas: a oposição é tua. O rei branco não consegue passar.'],
    ['4k3/8/8/3PK3/8/8/8/8 b - - 0 1', 'e8d7', 'Põe-te sempre à frente do peão, o mais perto possível dele.'],
    ['8/3k4/3P4/3K4/8/8/8/8 b - - 0 1', 'd7d8', 'Se tiveres de recuar, recua a direito. Para o lado perde.'],
    ['3k4/8/3PK3/8/8/8/8/8 b - - 0 1', 'd8e8', 'Assim, quando o rei branco avança, ficas outra vez frente a frente com ele.'],
    ['3k4/3P4/3K4/8/8/8/8/8 b - - 0 1', '', 'O peão chegou à 7.ª linha e não tens lances. Rei afogado: empate.']],
    starts: ['4k3/8/8/3PK3/8/8/8/8 b - - 0 1', '8/4k3/8/3KP3/8/8/8/8 b - - 0 1', '8/8/3k4/3P4/3K4/8/8/8 b - - 0 1', '8/5k2/8/4KP2/8/8/8/8 b - - 0 1', '8/4k3/8/4K3/4P3/8/8/8 w - - 0 1', '8/8/4k3/8/4KP2/8/8/8 w - - 0 1'] }
];
if (typeof module !== 'undefined') module.exports = FINALS;
