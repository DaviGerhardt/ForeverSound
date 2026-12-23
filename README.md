# ForeverSound

O [MyInstants](https://www.myinstants.com/pt/index/br/) dentro do Adobe Premiere Pro. **by revmpt**

- Em alta no Brasil, recentes, categorias e busca com previsões
- Nivelador: o som entra no Premiere no volume certo
- Corte automático do silêncio e do chiado do começo
- Onda com agulha, início e fim, fades, zoom e barra de rolagem
- Arraste para a timeline: o som já chega pronto
- Histórico, favoritos e cache que se limpa sozinho

## Instalar

Baixe o `.zip` em [Releases](https://github.com/DaviGerhardt/ForeverSound/releases), extraia e dê dois cliques no `Instalar.bat`. Depois abra o Premiere: **Janela > Extensões > ForeverSound**.

Precisa do Premiere Pro 2022 ou mais novo, no Windows.

## Testes

```
node test/corte.js <pasta com mp3>
SONS=<pasta> node test/painel.js <pasta para fotos>
```

O ForeverSound não tem ligação com o MyInstants nem com a Adobe.
