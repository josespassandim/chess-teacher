# Escola de xadrez

App de xadrez em português que se instala no telemóvel e funciona sem internet: partidas contra o computador, 11 aberturas, 12 lições de estratégia, 8 finais, 600 desafios com revisões espaçadas e análise das partidas com o Stockfish, que transforma os teus erros em desafios.

Não precisa de compilação. Serve-se tal como está, por exemplo com o GitHub Pages.

## Alterar a app

1. Edita os ficheiros na raiz: são os mesmos que o site serve.
2. `node tools/testar.js` verifica regras, aberturas, desafios, finais e análise.
3. `python3 tools/versao.py` atualiza a versão no `sw.js`. Sem isso, os telemóveis continuam com a versão antiga.
4. Faz commit e push para `master`. O GitHub Pages publica sozinho.

| Ficheiro | O que tem |
|---|---|
| `engine.js` | Regras do xadrez e adversário |
| `app.js`, `index.html` | Interface e progresso |
| `content.js`, `openings2.js` | Aberturas e temas |
| `strategy.js` | Curso de estratégia |
| `finals.js`, `puzzles.js` | Finais e desafios |
| `review.js` | Classificação e explicação dos erros |
| `sw.js` | Funcionamento sem internet |

Os ids das aberturas e dos desafios estão no progresso guardado das pessoas: acrescentar é seguro, mudar ou retirar não.

## Créditos

- Problemas: base aberta do Lichess (CC0)
- Desenho das peças: Colin M.L. Burnett (licença BSD)
- Análise: [Stockfish.js 19.0.2](https://github.com/nmrugg/stockfish.js), versão leve num só processo, sem alterações. Licença GPLv3, em `stockfish-LICENSE.txt`; o código-fonte está nessa ligação. Corre como programa separado, por mensagens UCI.
- Letras: Young Serif e Figtree (SIL Open Font License)
