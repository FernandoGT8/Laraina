# Jogo de exploração em pixel art: presente para a minha esposa

## 1. Contexto

Você é desenvolvedor de jogos 2D para navegador, com prática em pixel art, controles de toque e JavaScript sem engine.

- Eu sou o Fernando. O jogo é um presente surpresa para a minha esposa. Ela é a personagem principal.
- Ela vai jogar no celular, com o aparelho em pé, provavelmente abrindo um link. Não suponha que ela tenha hábito de jogar.
- Uma partida completa dura cerca de 10 minutos. É passeio e descoberta: sem inimigos, sem cronômetro, sem derrota.
- Eu programo e estou estudando JavaScript. Quero abrir o código depois e entender.
- Ambiente: Windows, pasta atual vazia, exceto por este arquivo e duas fotos dela.
- As fotos do casal ainda não existem na pasta. Vou colocá-las depois, e a troca não pode exigir mexer em código.

## 2. Ação

Construa o jogo completo e funcionando, nesta ordem. Só existe uma parada obrigatória: a aprovação da personagem, no fim da Etapa 1. Depois do meu ok, siga até o fim da Etapa 5 sem pedir nova autorização.

### Etapa 0: preparar

1. Confira `node --version` (precisa ser 20 ou maior) e crie a estrutura de pastas da seção 4.
2. Mova `esposa-perfil.png` e `esposa-frente.png` para `references/`.
3. Verifique se as ferramentas do servidor MCP `gptimage` estão disponíveis (`generate_image`, `image_auth_status`, `list_references`). Leia a descrição delas antes de usar. É esse servidor que faz a ponte Codex/GPT.
4. Chame `image_auth_status`. Se estiver autenticado, siga para a Etapa 1.
5. Se o servidor não aparecer ou a geração falhar duas vezes com o mesmo erro, pare de tentar. Me diga o erro exato, use sprites provisórios desenhados por código e continue pela Etapa 3. O jogo não pode ficar travado por causa das imagens.

### Etapa 1: conceito da personagem (parada obrigatória)

Gere uma folha de conceito com `reference_images: ["references/esposa-perfil.png", "references/esposa-frente.png"]`, `size: "1536x1024"` e `quality: "high"`, usando este prompt:

> Folha de conceito em pixel art de uma personagem original para um RPG de exploração visto de cima em 3/4, no espírito dos jogos de 16 bits. A mesma mulher em três poses de corpo inteiro, lado a lado, com a mesma altura e os pés na mesma linha: de frente, de perfil virada para a esquerda e de costas. À direita, separado, um retrato de busto sorrindo.
> A Imagem 1 define o perfil, o volume do cabelo, o brinco e a roupa. A Imagem 2 define o rosto de frente e o sorriso. Ignore o fundo e as outras pessoas das duas fotos.
> Traços a manter: cabelo cacheado, volumoso, castanho-escuro com pontas mais claras, meio preso atrás; sobrancelhas marcadas; tom de pele das fotos; brinco dourado em formato de orelha de elfo com pedrinhas vermelhas e uma pérola; colar fino dourado; blusa preta de um ombro só, com óculos de armação metálica hexagonal pendurados nela. Complete com calça jeans e tênis claros.
> Proporção de cerca de 2,5 cabeças de altura, silhueta fácil de reconhecer em tamanho pequeno, expressão simpática. Pixels grandes e nítidos, contorno escuro, no máximo 24 cores, sem degradê e sem suavização.
> Fundo liso na cor #FF00FF, sem sombra no chão, sem cenário, sem texto, sem logotipo e sem linhas de grade.

Antes de me mostrar, confira a imagem você mesmo e refaça se faltar o brinco, se o cabelo não estiver cacheado ou se as três poses parecerem pessoas diferentes. Limite de três tentativas.

Depois reduza as poses para o tamanho real do jogo, mostre a folha original e a versão reduzida ampliada 8x, e **pare**. Pergunte só isto: se parece com ela, o que mudar, e se prefere óculos no rosto, pendurados ou sem óculos.

### Etapa 2: demais imagens

Com o conceito aprovado como Imagem 1 das próximas gerações, produza a lista da seção 3.3 e passe tudo pelo tratamento da seção 3.4.

### Etapa 3: jogo jogável

Mapa, câmera, movimento, colisão, controles, interação, diálogos, álbum, salvamento e final, usando fotos provisórias.

### Etapa 4: conteúdo

Ligue tudo aos arquivos de `conteudo/`, com o sistema de troca de fotos da seção 3.6.

### Etapa 5: build e testes

Gere o arquivo único, rode todos os testes da seção 6, corrija o que falhar e me entregue o relatório.

## 3. Variáveis

### 3.1 Técnica

| Item | Decisão |
|---|---|
| Linguagem | JavaScript puro (módulos ES), Canvas 2D, HTML e CSS. Sem engine e sem framework. |
| Ferramentas | `esbuild` para empacotar, `sharp` para imagens, `playwright` para testes. Só em desenvolvimento. |
| Tile | 16x16 pixels |
| Quadro da personagem | 32x48 pixels, com a figura ocupando cerca de 40 de altura |
| Retrato nos diálogos | 96x96 pixels |
| Mapa | 48 tiles de largura por 64 de altura |
| Escala | Inteira, em pixels físicos: `max(1, floor(menorLadoDaTela * devicePixelRatio / 176))` |
| Velocidade | 72 pixels lógicos por segundo, independente da taxa de quadros |
| Colisão | Retângulo de 10x6 nos pés, deslizando ao encostar em quina |
| Textos | HTML por cima do canvas, com a fonte Pixelify Sans (`@fontsource/pixelify-sans`, licença OFL), embutida. O arquivo `latin` tem os acentos do português, mas não tem ♥: desenhe corações como sprite. |

### 3.2 Mundo

O mapa sobe de baixo para cima, com transições visuais entre as áreas e um caminho principal que nunca deixa dúvida de para onde ir:

1. **Jardim de casa** (início): casa, caixa de correio, canteiro, varal.
2. **Vila**: pracinha, café com mesa na calçada, mural, vitrine.
3. **Bosque**: árvores altas, fogueira, árvore com um coração entalhado, um canto escondido.
4. **Lago**: areia, píer, barquinho, vaga-lumes.
5. **Mirante** (final): portão florido que abre com 8 memórias, banco e céu estrelado.

Dê vida ao cenário: água animada, folhas caindo, luz que vai de tarde no jardim a noite no mirante, e um gato que anda pela vila e ronrona quando ela interage. Inclua pelo menos 6 objetos com reações curtas e engraçadinhas que não contam como memória.

### 3.3 Imagens a gerar

| Imagem | Conteúdo |
|---|---|
| Caminhada (3 imagens) | Frente, costas e perfil esquerdo. Cada uma com 3 quadros: parada, passo esquerdo, passo direito. O perfil direito é espelhado por código. |
| Retrato | Busto do conceito aprovado: sorrindo e surpresa. |
| Natureza | Árvores, arbustos, flores, pedras, tronco. |
| Vila | Casa, café, mesa, banco, poste, mural, vitrine, cerca, portão florido. |
| Lago e bosque | Píer, barquinho, garrafa, fogueira, baú, árvore com coração entalhado. |
| Memórias | Carta, polaroid, coração, brilho de item. |
| Gato | Parado, andando e deitado. |
| Tela de título | A personagem de costas, olhando o mundo do jogo ao entardecer. Sem texto na imagem. |
| Mirante | Céu estrelado e horizonte para o final. |

- Limite de 20 gerações ao todo, contando as tentativas. Se for estourar, me avise antes.
- Se existir `references/fernando.png`, gere também o meu boneco no mesmo estilo (parado, de frente, até 3 tentativas fora do limite). Se não existir, o final funciona sem ele.
- O chão (grama, terra, areia, água, calçada e bordas) é desenhado por código, não gerado: modelo de imagem raramente entrega tile que encaixa sem emenda.
- Anote em `assets/brutos/REGISTRO.md` o prompt, as referências e o arquivo escolhido de cada geração. A ferramenta cria versões novas em vez de sobrescrever.

### 3.4 Tratamento das imagens

O modelo entrega uma imagem com cara de pixel art, não pixels em grade. Escreva um script que:

1. Remove o fundo de cor chapada, inclusive nos vãos entre braço e corpo. Use #FF00FF por padrão e #00FFFF se o objeto tiver rosa.
2. Separa cada quadro ou objeto e usa a **mesma escala** para todos os quadros da personagem.
3. Reduz pegando a cor dominante de cada bloco, nunca a média.
4. Deixa a transparência binária: pixel visível ou invisível.
5. Aplica uma paleta única de no máximo 48 cores para o jogo todo, reservando o dourado e o vermelho do brinco.
6. Alinha os quadros pelos pés, no mesmo ponto.
7. Salva uma prévia ampliada 8x em `assets/previa/` e confere o resultado olhando para ela.

Se o brinco sumir na redução, redesenhe os pixels dele por código. Se as pernas ficarem incoerentes depois de duas tentativas, anime a caminhada deslocando os pixels do quadro parado.

### 3.5 Como se joga

- **Celular:** arrastar o dedo em qualquer lugar da tela cria um direcional ali. Um botão grande no canto inferior direito interage. Tocar direto num objeto próximo também interage.
- **Computador:** setas ou WASD para andar, E ou Espaço para interagir, Esc para fechar.
- **O brinco é a bússola:** as pedrinhas vermelhas brilham perto de uma memória ainda não encontrada, e o brilho acelera conforme ela se aproxima. Uma carta curta no início explica isso.
- **Ajuda discreta:** 90 segundos sem achar nada e um vaga-lume aparece indicando a direção da memória mais próxima.
- **Álbum:** um botão mostra o contador (por exemplo, 5 de 12) e permite rever tudo o que já foi encontrado.
- **Final:** no mirante, a declaração final aparece aos poucos com a foto final. Com as 12 memórias, surge uma carta secreta extra. Depois, ela pode continuar passeando.
- **Som:** música calma e efeitos simples criados com Web Audio, iniciados no primeiro toque, com botão de mudo. Se existir `conteudo/musica.mp3`, ela substitui a música criada.
- **Progresso:** salvo em `localStorage`, com `try/catch`, e o jogo continua funcionando se o salvamento falhar.

### 3.6 Conteúdo que eu vou trocar

Todo texto e toda foto ficam em `conteudo/`. Os arquivos são estes:

- `config.json`: `titulo` (inicial: "Nosso Mundinho"), `nomeDela` (inicial: vazio), `assinatura` (inicial: "Fernando"), `memoriasParaAbrirMirante` (8), `modoFoto` ("revelar" ou "pixelado").
- `memorias.json`: a lista abaixo, com `id`, `area`, `objeto`, `tipo`, `texto`, `foto` e `rascunho`.
- `fotos/`: `m03.jpg`, `m05.jpg`, `m08.jpg`, `m10.jpg`, `m12.jpg` e `final.jpg`. Aceite também `.jpeg`, `.png` e `.webp`.

No modo `revelar`, a foto abre em blocos grandes de pixel e vai ficando nítida em cerca de 2 segundos. No modo `pixelado`, ela continua em pixel art. Foto vertical, horizontal ou quadrada aparece inteira, numa moldura de polaroid, sem corte.

Enquanto a foto não existir, gere uma imagem provisória com moldura, um coração e o nome do arquivo esperado.

| id | Área | Objeto | Tipo | Texto de rascunho |
|---|---|---|---|---|
| m01 | Jardim | Caixa de correio | carta | Fiz um mundo inteiro só pra você passear. Anda sem pressa: tem pedacinho da gente em cada canto. Quando seu brinco brilhar, é porque tem alguma coisa por perto. |
| m02 | Jardim | Canteiro | frase | Plantei uma flor pra cada vez que pensei em você. Faltou jardim. |
| m03 | Jardim | Varal | foto | Essa eu pendurei pra ver todo dia. |
| m04 | Vila | Mesa do café | frase | Mesa pra dois, reservada. Vale pra hoje e pra daqui a cinquenta anos. |
| m05 | Vila | Mural da praça | foto | Procura-se: o casal mais bonito da vila. |
| m06 | Vila | Vitrine | frase | Olhei a vitrine inteira. O que eu queria estava no reflexo, do meu lado. |
| m07 | Bosque | Árvore entalhada | carta | Tem dia que é corrido, tem dia que é difícil. Aí você ri de alguma bobeira e o dia vira outro. Obrigado por fazer isso sem nem perceber. |
| m08 | Bosque | Fogueira | foto | Lugar quentinho é onde você está. |
| m09 | Bosque | Baú escondido | frase | Você achou o que estava escondido. Comigo foi igualzinho. |
| m10 | Lago | Barquinho | foto | Pra onde a gente vai agora? |
| m11 | Lago | Garrafa na areia | carta | Se essa mensagem chegou até você, então deu certo: eu queria te dizer que escolheria você de novo. Hoje, amanhã e em qualquer mapa. |
| m12 | Lago | Ponta do píer | foto | Se eu pudesse pausar um momento, seria um desses. |
| final | Mirante | Banco | declaração | Você andou esse mundo todo e encontrou um monte de pedacinho nosso. O melhor deles não coube aqui dentro: é a vida que a gente tem do lado de fora da tela. Eu te amo. |
| secreta | Mirante | Estrela cadente | carta | Achou tudo, né? Eu sabia. Vale um prêmio: vem aqui cobrar um beijo. |

Todos começam com `rascunho: true`. Use os textos como estão. Eu vou reescrever e trocar para `false`.

## 4. Entrega

```
/
├── references/          fotos de referência (não entram no jogo)
├── assets/
│   ├── brutos/          saída do gptimage e REGISTRO.md
│   ├── previa/          prévias ampliadas
│   └── prontos/         sprites finais
├── conteudo/            config.json, memorias.json, fotos/
├── src/                 código do jogo, um arquivo por responsabilidade
├── ferramentas/         tratamento de sprites, fotos, build e validação
├── testes/
├── dist/index.html      o jogo inteiro num arquivo só
├── ESTADO.md            ponto de retomada
└── LEIAME.md
```

Comandos que precisam existir:

- `npm run dev`: abre o jogo no computador e recarrega ao salvar.
- `npm run celular`: serve o jogo na rede Wi-Fi e mostra o endereço para abrir no celular.
- `npm run validar`: lista textos ainda em rascunho, fotos faltando e erros no JSON.
- `npm run build`: gera `dist/index.html`.
- `npm test`: roda os testes da seção 6.

O `LEIAME.md` explica, em português simples, como trocar uma foto, como editar um texto, como adicionar uma memória nova e o que faz cada arquivo de `src/`.

O `ESTADO.md` é atualizado ao fim de cada etapa com o que está pronto, decisões, pendências e próximo passo, para outra sessão continuar sem reler a conversa.

## 5. Regras

Em caso de conflito, a prioridade é: funcionar no celular, depois parecer com ela, depois acabamento visual, depois extras.

1. Entregue código completo. Sem `TODO`, sem função vazia, sem trecho omitido.
2. Comente em português o porquê das partes principais: loop, câmera, colisão, escala e direcional.
3. Não invente fatos sobre o casal: datas, lugares, apelidos, filhos ou histórias. Só eu escrevo isso.
4. As fotos são particulares. Não publique, não envie para repositório remoto e não use serviço externo, exceto o `gptimage` com o que estiver em `references/`. As fotos do casal nunca são enviadas para ele.
5. No build, reduza as fotos para no máximo 1080 pixels no maior lado, corrija a rotação e remova os metadados, que podem conter localização.
6. Não abra, copie nem mostre arquivos de credencial, incluindo `.codex/auth.json`. Não troque o `gptimage` por API paga sem eu autorizar.
7. Personagem, cenário e música são originais. Não use logotipos nem copie elementos de jogos existentes.
8. O jogo final roda sem internet: nada carregado de CDN.
9. Se usar git, só local, com `references/`, `conteudo/fotos/`, `assets/brutos/` e `dist/` no `.gitignore`. Nunca coloque `Co-Authored-By` nos commits.
10. Toda a interface fica em português do Brasil, com acentos.

## 6. Nível de qualidade

Teste no Chromium via Playwright em 360x640, 390x844 (ambos com toque) e 1366x768. Tire capturas e olhe para elas.

| Teste | Passa quando |
|---|---|
| Alcance | Uma busca no mapa, partindo do início e com o portão fechado, chega à área de interação das 12 memórias. Com o portão aberto, chega ao banco. |
| Partida completa | Um teste automático encontra as 12 memórias, abre o portão com a oitava, vê o final e a carta secreta. |
| Toque | Arrastar move a personagem. A página não rola, não dá zoom e não seleciona texto. |
| Pixels | Sprites nítidos em todos os tamanhos, sem borrão e sem linhas entre os tiles durante o movimento. |
| Semelhança | No tamanho do jogo dá para reconhecer cabelo cacheado, roupa preta e brinco dourado. O retrato mostra as pedrinhas vermelhas. |
| Textos | Mínimo de 16 px na tela, nenhum texto cortado ou fora da caixa, acentos corretos. |
| Fotos | Vertical, horizontal e quadrada aparecem inteiras. Colocar `m03.jpg` na pasta e rodar o build troca a foto sem mexer em código. |
| Privacidade | As fotos dentro do arquivo final não têm metadados. |
| Progresso | Recarregar a página mantém as memórias. Com `localStorage` bloqueado, o jogo ainda abre e termina. |
| Arquivo final | `dist/index.html` abre sozinho, sem internet, sem erro no console e com até 10 MB. |

No relatório, separe o que você testou de verdade do que não conseguiu testar. Emulação não substitui aparelho: diga que falta eu testar no celular real.

## 7. Ajuste

- Quando eu relatar um problema, reproduza primeiro, corrija só a causa e repita o teste ligado a ela. Preserve o que eu já aprovei, principalmente a personagem.
- Quando eu colocar as fotos, rode `validar`, depois `build`, e me mostre uma captura de cada foto dentro do jogo nos modos `revelar` e `pixelado`, para eu escolher.
- Quando eu pedir para publicar, apresente as opções gratuitas do momento e o que cada uma expõe. Inclua `noindex` na página e explique que qualquer pessoa com o link verá as fotos. Publique só depois do meu ok.

Comece agora pela Etapa 0.
