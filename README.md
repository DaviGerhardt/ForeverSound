# ForeverSound

O [MyInstants](https://www.myinstants.com/pt/index/br/) dentro do Adobe Premiere Pro. **by revmpt**

- Em alta no Brasil, recentes, categorias e busca com previsões
- Nivelador: o som entra no Premiere no volume certo
- Corte automático do silêncio e do chiado do começo
- Onda com agulha, início e fim, fades, zoom e barra de rolagem
- Arraste para a timeline: o som já chega pronto
- Histórico, favoritos e cache que se limpa sozinho

## Instalar

Baixe o `ForeverSound-Setup-v….exe` em [Releases](https://github.com/DaviGerhardt/ForeverSound/releases) e dê dois cliques. Depois, no Premiere: **Janela > Extensões > ForeverSound**.

Já tem uma versão antiga? O painel avisa e atualiza com um clique. Rodar o instalador novo por cima também atualiza. Sons, favoritos e histórico ficam como estão.

Precisa do Premiere Pro 2022 ou mais novo, no Windows. Não usa a Creative Cloud.

## Para quem mexe no código

| | |
|---|---|
| Painel | `extension/` |
| Instalador (Inno Setup) | `release/setup/`, `node release/build.js` |
| Logo e imagens | `node release/arte.js` |
| Testes | `test/` |

Cada push na `main` testa o instalador no Windows, sem publicar. Para publicar: suba a versão no `manifest.xml` e no `latest.json` e rode **Publicar versao** em Actions.

O ForeverSound não tem ligação com o MyInstants nem com a Adobe.
