# Estado do projeto

**Onde está:** Etapas 0 a 5 concluídas. O jogo está completo e já tem as seis fotos. O Fernando viu no computador e aprovou tudo, menos a tela de título, que foi corrigida. Falta ele testar no celular real, escolher o modo das fotos e revisar os textos.

O pedido completo está em `PEDIDO.md`. Como mexer no conteúdo está no `LEIAME.md`.

## Pronto

- **Etapa 1:** personagem aprovada em cima de `assets/brutos/conceito.png`. Não mudar sem ele pedir.
- **Etapa 2:** 15 de 20 gerações usadas (`assets/brutos/REGISTRO.md`), 63 sprites, paleta única de 48 cores.
- **Etapa 3:** mapa, câmera, colisão, toque, teclado, álbum, bússola do brinco, vaga-lume, gato, Athena, som, salvamento e final.
- **Etapa 4:** textos, fotos e música vêm de `conteudo/`.
- **Etapa 5:** `dist/index.html` com 1,1 MB (já com as fotos) e 12 testes em `testes/`, todos passando.

## Decisões

- **Resolução dobrada em relação ao pedido.** Ele aprovou a personagem com o detalhe da folha original e não gostou da versão reduzida a 42 pixels. Tile 32 (era 16), quadro 64x96 (era 32x48), figura com 84 pixels, retrato 104x120, velocidade 144 e vista mínima de 352 (era 176). Na tela, tudo ocupa o mesmo tamanho que ocuparia com as medidas do pedido.
- **Óculos pendurados**, como no conceito aprovado. Ele não respondeu a essa pergunta.
- **Athena:** a cachorra do casal, husky siberiano de capa preta e olhos azuis, pedida por ele. Fica no jardim e começa ao lado da casa. Usa o mesmo código do gato (`src/bichos.js`). A folha dela também não entra no cálculo da paleta, e os cinzas são trocados antes da redução, porque a paleta não tem cinza neutro.
- **Pendrive:** `npm run pendrive` monta a pasta `pendrive/`. O `.exe` (`ferramentas/pendrive/Abrir.cs`, compilado pelo `csc.exe` do próprio Windows) só abre o `.html` ao lado no Edge em modo aplicativo e maximiza a janela. Foi escolhido em vez do Electron para não passar de 100 MB. Não tem assinatura digital. Testado só no computador do Fernando.
- **Publicação:** no ar desde 23/12/2026, com o ok do Fernando, em https://fernandogt8.github.io/nosso-mundinho/. O `npm run publicar` envia só o `index.html` para o repositório público `nosso-mundinho`, com um commit só e e-mail `noreply`. O código fica em outro repositório, o `Laraina`, criado por ele e público por decisão dele (23/12/2026): não sugerir mudar de novo.
- **Aviso sem JavaScript:** pessoas receberam o `.html` e ele não abriu no celular. A causa provável é a prévia de anexos, que não roda JavaScript e parava em "Carregando...". Agora aparece um aviso pedindo o link.
- **Caixa de texto no alto:** no carinho, se o bicho estiver no pé da tela, a caixa sobe para não cobrir ele.
- **Duas ilustrações de título:** `titulo` para tela em pé e `titulo-largo` para tela deitada, com ela no centro. A larga não entra no cálculo da paleta. Antes, a de celular era repetida espelhada nos lados e o texto ficava à esquerda; ele achou desalinhado.
- **Escala com `transform`**, e não com largura em CSS. O navegador arredonda larguras, e isso borrava colunas em telas de densidade 2,625, comuns no Android.
- **Algarismos da fonte Silkscreen** (OFL), porque o 2 da Pixelify Sans parecia um 8. São três regras `@font-face`, uma por peso; uma faixa de pesos quebra as letras.
- **`conteudo/textos.json`** é um arquivo a mais, para nenhum texto ficar no código.
- **Campo `posicao`** em `memorias.json` permite memória nova sem mexer em código.
- **Píer desenhado por código**, para encaixar na água.
- **Aviso de "memória nova"** só aparece depois que a janela fecha, para não cobrir a foto.
- O `gptimage` usa `Desktop\Programacao` como raiz: passe caminhos absolutos em `out` e `reference_images`.

## Para testar por script

`window.jogo` expõe o estado e `window.pausarLaco(true)` para o laço. `testes/apoio.mjs` tem um piloto que joga apertando teclas de verdade. `PASTA_CONTEUDO` aponta o build para outra pasta de conteúdo, e os testes de foto usam isso para nunca tocar nas fotos reais.

## Pendências

- Testar em aparelho real: toque, som, desempenho e Safari do iPhone. Nada disso foi testado.
- Duração: só andando pelo caminho mais curto, são 54 segundos. Falta medir uma partida de verdade; pode ficar abaixo dos 10 minutos pedidos.
- Modo das fotos: ele ainda vai escolher entre `revelar` (atual) e `pixelado`. As capturas estão em `testes/capturas/fotos-revelar.png` e `fotos-pixelado.png`.
- Textos: os 14 ainda estão com `rascunho: true`.
- `references/fernando.png` não existe. O final funciona sem o boneco dele.

## Próximo passo

Esperar a escolha do modo das fotos e o teste no celular. O jogo está publicado: depois de mudar conteúdo, só rodar `npm run publicar` se ele pedir para atualizar o link.
