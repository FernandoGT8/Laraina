# Nosso Mundinho

Um jogo de passeio em pixel art, feito para ser jogado no celular em pé. O jogo pronto é um arquivo só: `dist/index.html`.

## Comandos

Abra o terminal nesta pasta. Na primeira vez em outro computador, rode `npm install` antes.

| Comando | O que faz |
|---|---|
| `npm run dev` | Abre o jogo no computador e recarrega sozinho quando você salva um arquivo. |
| `npm run celular` | Serve o jogo na rede Wi-Fi e mostra o endereço para abrir no celular. |
| `npm run validar` | Lista textos em rascunho, fotos faltando e erros de escrita no JSON. |
| `npm run build` | Gera o `dist/index.html`. |
| `npm run pendrive` | Monta a pasta `pendrive/`, com o executável para Windows, pronta para copiar. |
| `npm run publicar` | Põe o jogo no GitHub Pages, com um link para abrir no celular. |
| `npm test` | Gera o jogo e roda todos os testes. Para rodar um só: `npm test -- fotos`. |
| `npm run sprites` | Refaz os sprites a partir de `assets/brutos/`. Só precisa se você trocar uma imagem. |

O `npm run celular` pode mostrar mais de um endereço. O do Wi-Fi costuma começar com `192.168`. Se não abrir, aceite o aviso do Firewall do Windows para redes privadas. Enquanto ele estiver ligado, qualquer pessoa no mesmo Wi-Fi consegue abrir.

## Trocar uma foto

1. Copie a foto para `conteudo/fotos/` com o nome certo:

   | Arquivo | Onde aparece |
   |---|---|
   | `m03.jpg` | Varal, no jardim |
   | `m05.jpg` | Mural da praça |
   | `m08.jpg` | Fogueira |
   | `m10.jpg` | Barquinho |
   | `m12.jpg` | Ponta do píer |
   | `final.jpg` | Declaração no mirante |

2. Rode `npm run validar` e depois `npm run build`.

Também valem `.jpeg`, `.png` e `.webp`. A foto pode ser vertical, horizontal ou quadrada, e aparece inteira. O build reduz para no máximo 1080 pixels, acerta a rotação e apaga os metadados, inclusive a localização. O arquivo original não é alterado.

Fotos do iPhone em `.heic` precisam ser convertidas para `.jpg` antes.

Para as fotos ficarem em pixel art, troque `"modoFoto": "revelar"` por `"modoFoto": "pixelado"` em `conteudo/config.json`.

## Editar um texto

Abra `conteudo/memorias.json`, mude o que está entre aspas em `"texto"` e troque `"rascunho": true` por `"rascunho": false`. Depois, `npm run validar` e `npm run build`.

- Para usar aspas dentro do texto, escreva `\"`.
- Não apague as vírgulas entre os itens. Se escapar alguma, o `validar` diz perto de qual linha está o erro.

Os outros textos:

- `conteudo/config.json`: título, nome dela, sua assinatura e quantas memórias abrem o mirante. Com `nomeDela` preenchido, a tela de título mostra "Para (nome), de (assinatura)".
- `conteudo/textos.json`: explicação inicial, nomes das áreas, avisos e as reações engraçadinhas dos objetos.

## Adicionar uma memória nova

Acrescente um item em `conteudo/memorias.json`, antes do item `final`:

```json
{
  "id": "m13",
  "area": "Vila",
  "objeto": "Bilhete na praça",
  "tipo": "frase",
  "texto": "Seu texto aqui.",
  "rascunho": false,
  "posicao": { "x": 27, "y": 44 }
},
```

- `tipo` pode ser `frase`, `carta` ou `foto`. Para foto, acrescente `"foto": "m13.jpg"`.
- `posicao` é o lugar no mapa, em blocos: `x` vai de 0 a 48, da esquerda para a direita, e `y` vai de 0 a 64, de cima para baixo. O jardim vai de `y` 52 a 64, a vila de 40 a 52, o bosque de 28 a 40, o lago de 15 a 28 e o mirante fica acima disso.
- Para descobrir uma posição, rode `npm run dev`, leve a personagem até lá, aperte F12 e digite no console `jogo.situacao()`. Divida o `x` e o `y` por 32.

O contador passa sozinho para 13, e a carta secreta passa a exigir as 13. O `validar` avisa se não der para chegar na posição escolhida.

## Levar num pendrive

1. Rode `npm run pendrive`.
2. Copie tudo o que está dentro da pasta `pendrive/` para o pendrive.

| Arquivo | Para que serve |
|---|---|
| `Nosso Mundinho.exe` | Windows 10 e 11: dois cliques e o jogo abre em janela própria. |
| `Nosso Mundinho.html` | O jogo em si. No Mac e no Linux, abra este. |
| `Como abrir.txt` | As instruções, para quem receber o pendrive. |

- O `.exe` não funciona sozinho: ele abre o `.html` que está ao lado. Deixe os dois na mesma pasta.
- Ele usa o Edge, que já vem no Windows, ou o Chrome. Não instala nada e não precisa de internet.
- O programa não tem assinatura digital, que é paga. Algum antivírus ou computador de empresa pode bloquear. Nesse caso, abra o `.html`, que é o mesmo jogo.
- O progresso fica no computador, não no pendrive. Em outro computador, o jogo começa do zero.
- As fotos vão dentro do `.html`: quem pegar o pendrive consegue ver.
- Mudou um texto ou uma foto? Rode o comando de novo e copie outra vez.

## Publicar na internet

Mandar o `.html` pelo WhatsApp não funciona bem: a prévia de anexos costuma mostrar a página sem rodar o jogo. No celular, use um link.

O jogo está em **https://fernandogt8.github.io/nosso-mundinho/**. Sempre que mudar um texto ou uma foto, rode `npm run publicar`: em cerca de um minuto o link mostra a versão nova. Quem já estava com o jogo aberto precisa recarregar a página.

- **Qualquer pessoa com o link vê as fotos e lê os textos.** O repositório `nosso-mundinho` também aparece no seu perfil do GitHub.
- Só o arquivo do jogo é enviado. O código e as fotos originais ficam de fora.
- Cada publicação substitui a anterior, sem guardar a versão antiga no histórico.
- Para tirar do ar, apague o repositório `nosso-mundinho` no GitHub. Isso não alcança cópias que alguém já tenha feito. Para publicar de novo depois disso, rode `npm run publicar -- --criar`.

## Trocar a música

Coloque um arquivo em `conteudo/musica.mp3` e rode o build. Ele substitui a música criada pelo jogo e toca em repetição. O jogo inteiro precisa ficar com até 10 MB, então prefira um arquivo pequeno.

## O que tem em cada arquivo de `src/`

Uma boa ordem de leitura para quem está estudando: `main.js`, `jogo.js`, `tela.js`, `entrada.js` e `colisao.js`.

| Arquivo | O que faz |
|---|---|
| `main.js` | Ponto de partida. Carrega tudo, mostra o título e liga o laço do jogo. |
| `jogo.js` | O coração: guarda o estado, atualiza a cada quadro, move a câmera e desenha. |
| `tela.js` | Calcula a escala inteira que mantém os pixels nítidos em qualquer aparelho. |
| `entrada.js` | Transforma dedo, mouse e teclado em uma direção só. |
| `colisao.js` | Diz onde ela pode pisar e faz o corpo deslizar nas quinas. |
| `constantes.js` | As medidas do mundo: bloco, velocidade, alcance. |
| `mapa.js` | O tipo de chão em cada ponto e onde fica cada objeto. |
| `objetos.js` | Como cada tipo de objeto se comporta: parte sólida, luz e altura. |
| `chao.js` | Pinta grama, terra, areia, água, calçada e píer. |
| `luz.js` | Faz a luz ir da tarde no jardim até a noite no mirante. |
| `particulas.js` | Folhas, pétalas, vaga-lumes, fumaça, brilhos e corações. |
| `personagem.js` | Posição, animação da caminhada e brilho do brinco. |
| `bichos.js` | O gato da vila e a Athena, no jardim: passeio, soneca e carinho. A tabela no começo define a área e a velocidade de cada um. |
| `caminho.js` | Acha o caminho entre dois pontos. O vaga-lume e os testes usam. |
| `interface.js` | Tudo que é texto por cima do jogo: cartas, frases, fotos, álbum e avisos. |
| `fotos.js` | Mostra a foto nos modos `revelar` e `pixelado`. |
| `final.js` | A cena do final, com a declaração aparecendo aos poucos. |
| `som.js` | Música e efeitos feitos com Web Audio. |
| `salvar.js` | Guarda e lê o progresso no aparelho. |
| `sprites.js` | Carrega as imagens embutidas. |
| `acaso.js` | Sorteios que saem sempre iguais, para as árvores não mudarem de lugar. |
| `index.html` e `estilo.css` | A página e a aparência dos textos e botões. |

## As outras pastas

- `ferramentas/`: build, servidor, validação e tratamento das imagens. Em `ferramentas/pendrive/` está o código do executável, em C#.
- `testes/`: um arquivo por assunto. As capturas ficam em `testes/capturas/`.
- `assets/brutos/`: imagens geradas, com os prompts em `REGISTRO.md`. `assets/prontos/` tem os sprites finais e `assets/previa/`, as ampliações.
- `references/`: as fotos de referência. Não entram no jogo.

## Privacidade

As fotos só saem deste computador se você enviar o jogo a alguém ou rodar `npm run publicar`. O `dist/index.html` leva as fotos do casal dentro dele: quem tiver o arquivo, ou o link depois de publicado, consegue ver as fotos. A página pede aos buscadores para não aparecer em resultados (`noindex`), mas isso não é senha.

No repositório do código, o `.gitignore` já deixa de fora as fotos, as referências, as imagens brutas, o `dist/` e o `pendrive/`.
