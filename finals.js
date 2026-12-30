// Finais básicos. steps: lição (posição, seta, texto). starts: posições de treino, sempre ganhas e com as brancas a jogar.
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
    starts: ['4k3/8/8/4K3/4P3/8/8/8 w - - 0 1', '8/3k4/8/3K4/8/3P4/8/8 w - - 0 1', '8/5k2/8/5K2/8/5P2/8/8 w - - 0 1', '8/8/2k5/8/2K5/8/2P5/8 w - - 0 1', '8/8/6k1/8/6K1/8/6P1/8 w - - 0 1', '2k5/8/8/2K5/2P5/8/8/8 w - - 0 1'] }
];
if (typeof module !== 'undefined') module.exports = FINALS;
