"""Duas janelas abertas não podem apagar o progresso uma da outra.

Precisa de: pip install playwright, e do Chrome instalado. Correr: python3 tools/testar_janelas.py
"""
import asyncio,subprocess,sys
from pathlib import Path
from playwright.async_api import async_playwright
srv=subprocess.Popen(['python3','-m','http.server','8135','-d',str(Path(__file__).resolve().parent.parent)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
FAST="const _s=window.setTimeout;window.setTimeout=(f,t,...a)=>_s(f,(t||0)/15,...a);"
U='http://localhost:8135/'
async def train(g,lid):
  await g.goto(U+'#aberturas'); await g.wait_for_timeout(200)
  await g.click('nav a[href="#aberturas"]'); await g.click('.op[data-id="italiana"]'); await g.click(f'[data-l="{lid}"]'); await g.click('[data-m="ver"]'); await g.click('[data-m="treino"]')
  uci=await g.evaluate(f"OPENINGS[0].lines.find(l=>l.id==='{lid}').uci")
  for i,u in enumerate(uci):
    if i%2==0:
      await g.wait_for_function(f"document.querySelector('#tWho .cap').textContent.startsWith('{i} de')"); await g.click(f'#bTrain .sq[aria-label^="{u[:2]}"]'); await g.click(f'#bTrain .sq[aria-label^="{u[2:4]}"]')
  await g.wait_for_selector('[data-a=more]')
N="Object.keys(JSON.parse(localStorage['escola-xadrez-1']||'{}').ln||{}).length"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    c=await b.new_context(viewport={'width':390,'height':760},service_workers='block'); await c.add_init_script(FAST)
    velha=await c.new_page(); await velha.goto(U)          # janela antiga, aberta antes de treinar
    g=await c.new_page()
    for l in ['it-main','it-2n','it-na5','it-liver']: await train(g,l)
    print('treinos guardados:',await g.evaluate(N))
    await g.reload(); print('depois de reabrir:',await g.evaluate(N))
    await velha.click('#bPlay .sq[aria-label^="e2"]'); await velha.click('#bPlay .sq[aria-label^="e4"]'); await velha.wait_for_timeout(300)
    assert await g.evaluate(N)==4,'a janela antiga apagou o progresso'
    await velha.click('nav a[href="#progresso"]'); await velha.wait_for_timeout(200); print('janela antiga mostra',(await velha.locator('#t-progresso').inner_text()).split('Todas')[1][:12].replace(chr(10),' '))
    L=lambda x:x.evaluate("(({nt,game,ln})=>[nt,game&&game.moves.length,Object.keys(ln).length])(JSON.parse(localStorage['escola-xadrez-1']))")
    await velha.click('[data-n=en]'); await train(g,'it-main'); print('definição e partida mantidas:',await L(g))
    await velha.click('[data-reset]'); await velha.click('[data-reset]'); print('apagar:',await L(g)); await g.click('nav a[href="#progresso"]'); await g.wait_for_timeout(200); await g.click('[data-n=pt]'); assert (await L(g))[2]==0,'o progresso apagado voltou'
    await train(g,'it-2n'); await velha.reload(); print('novo treino depois de apagar:',await L(velha))
    print('tudo certo')
    await b.close()
try: asyncio.run(main())
finally: srv.kill()
