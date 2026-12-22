# Ideias de bundles — guardadas

Bundles escolhidos para criar depois. Cada um já segue a **régua de raridade**
do editor de bundles (itens obrigatórios + faixa de preço) e usa os campos que
existem hoje no editor de cosméticos do admin.

| # | Bundle | Raridade | Itens | Preço sugerido | Tom |
|---|---|---|---|---|---|
| 1 | Pato de Borracha | Raro | 3 | 390 ✦ | cômico, entrada barata |
| 2 | Modo Soneca | Épico | 5 | 590 ✦ | cômico e aconchegante |
| 3 | Dino Desajeitado | Épico | 5 | 620 ✦ | cômico e fofo |
| 4 | Neon Tokyo Night | Mítico | 8 | 940 ✦ | estético |
| 5 | Astronauta Perdido | Mítico | 8 | 920 ✦ | estético com humor |

**Lembrete da régua**

- **Raro (3, 350–450):** Adereço de avatar · Aura · Título
- **Épico (5, 550–680):** + Efeito de capa · Selo de duelo
- **Lendário (6, 720–820):** + Mesa
- **Mítico (8, 880–980):** + Cartão de jogador · (Moldura de deck **ou** Pingente)

---

## Base de estilo para os prompts de arte

Cole esta base **antes** de cada prompt de item, para todas as artes parecerem
da mesma coleção:

```
Estilo: ilustração cartoon fofa para jogo mobile, traço limpo com contorno
levemente grosso, cel shading simples, formas arredondadas, cores vivas mas
harmoniosas, luz suave vinda de cima. PNG com fundo totalmente transparente,
quadrado 1024x1024, objeto centralizado ocupando ~80% da área, sem sombra no
chão, sem cenário, sem texto, sem moldura. Precisa continuar legível quando
reduzido para 40 pixels. Personagem e design originais.
```

> Para **Mesa** e **Cartão de jogador** (que são fundos), troque as duas últimas
> frases por: "imagem cheia, sem fundo transparente, no formato indicado".

---

## 1. Pato de Borracha — Raro (390 ✦)

**Conceito:** o Raro mais barato da loja, para quem quer algo engraçado logo de
cara. Um patinho de borracha sentado na cabeça, como quem estuda na banheira.

**Paleta:** amarelo `#facc15` · laranja do bico `#fb923c` · azul água `#7dd3fc`

### Itens

**Adereço de avatar — "Patinho Fiel"**
- Tipo: Chapéu (topo) · Animação: **Balanço**
- Medalhão: ligado, cor `#7dd3fc`, intensidade **Suave (45%)**
- Ajuste: tamanho ~0.8, altura ~0.08 (o pato senta no topo, sem cobrir o rosto)
- Prompt: *"Um patinho de borracha amarelo clássico sentado, visto de lado em três quartos, olhando para frente com olhos grandes e brilhantes e um sorriso convencido. Uma gotinha de água escorrendo. A base do pato é reta, para apoiar em cima de uma cabeça."*

**Aura — "Bolhas de Banho"**
- Tipo: **Faíscas** ou **Giratório** · cores `#7dd3fc` / `#f0f9ff`
- Com arte: PNG de bolha de sabão orbitando (quantidade 6, tamanho médio)
- Prompt da bolha: *"Uma bolha de sabão transparente e redonda com reflexos de arco-íris e um brilho branco no canto."*

**Título — "Quack Fluente"**
- Degradê: `#facc15` → `#fb923c`

**Texto da loja:** *"Ele não fala inglês, mas te acompanha em todas as revisões. Quack."*

---

## 2. Modo Soneca — Épico (590 ✦)

**Conceito:** para quem estuda tarde da noite e meio dormindo. Tudo macio,
lento e com humor de sono.

**Paleta:** azul noite `#312e81` · lilás `#a78bfa` · amarelo lua `#fde68a`

### Itens

**Adereço de avatar — "Touca do Cochilo"**
- Tipo: Chapéu (topo) · Animação: **Balanço**
- Medalhão: ligado, cor `#a78bfa`, intensidade **Cor (100%)**
- Prompt: *"Uma touca de dormir comprida e mole, azul-noite com estrelinhas amarelas, caindo para o lado com um pompom branco fofo na ponta. A aba é uma faixa de tecido macio na base, para encaixar na cabeça."*

**Aura — "Sono Profundo"**
- Tipo: **Duplo** · paleta **Sombra** (`#7c3aed` / `#1e1b4b`), velocidade lenta

**Efeito de capa — "Zzz"**
- Partículas: **Brasas** (sobem) com PNG · velocidade **0.6×** · quantidade **14** · tamanho **1.4×**
- Prompt: *"As letras 'Z z z' em tamanhos decrescentes, gordinhas e arredondadas, em lilás claro com contorno roxo e um leve brilho."*

**Selo de duelo — "Travesseirada"**
- Cor `#a78bfa` · acerto: **"Acordei!"** · erro: **"Zzz…"**
- Prompt: *"Um travesseiro branco fofo amassado no meio, com algumas peninhas voando, como se tivesse acabado de acertar algo."*

**Título — "Estudei Dormindo"**
- Degradê: `#a78bfa` → `#fde68a`

**Texto da loja:** *"Cinco minutinhos… depois dessa carta."*

---

## 3. Dino Desajeitado — Épico (620 ✦)

**Conceito:** um dinossauro fofinho e atrapalhado. Combina muito com o efeito
**Quicar** (ovos que caem, quicam e racham).

**Paleta:** verde `#4ade80` · verde escuro `#15803d` · creme `#fef3c7`

### Itens

**Adereço de avatar — "Capuz de Dino"**
- Tipo: Chapéu (topo) · Animação: **Balanço**
- Medalhão: ligado, cor `#4ade80`, intensidade **Cor (100%)**
- Prompt: *"O topo de um capuz de fantasia de dinossauro verde, com olhinhos grandes e bobos, dentinhos brancos de feltro na borda e espinhos macios laranja nas costas. A borda de baixo é a aba do capuz, para encaixar na cabeça."*

**Aura — "Era Jurássica"**
- Tipo: **Giratório** · paleta **Esmeralda** (`#34d399` / `#a7f3d0`)
- Com arte: folhinha pré-histórica orbitando (quantidade 5)
- Prompt da folha: *"Uma folha de samambaia pré-histórica verde, curvada, simples."*

**Efeito de capa — "Chuva de Ovos"**
- Partículas: **Quicar** com PNG · velocidade **1×** · quantidade **7** · tamanho **1.3×**
- Prompt: *"Um ovo de dinossauro creme com pintinhas verdes, com uma rachadura em zigue-zague no meio e dois olhinhos espiando pela rachadura, assustados."*

**Selo de duelo — "Pisão"**
- Cor `#15803d` · acerto: **"RAWR!"** · erro: **"Ops, pisei"**
- Prompt: *"Uma pegada de dinossauro de três dedos, verde-escura, com rachaduras em volta como se tivesse afundado no chão."*

**Título — "Extinto de Cansaço"**
- Degradê: `#4ade80` → `#fef3c7`

**Texto da loja:** *"Braços curtos, vontade grande de aprender."*

---

## 4. Neon Tokyo Night — Mítico (940 ✦)

**Conceito:** o bundle estético de "vitrine": cidade noturna, chuva e neon
rosa/ciano. Sem personagens ou marcas existentes — só a atmosfera.

**Paleta:** rosa neon `#f0abfc` · magenta `#ec4899` · ciano `#22d3ee` · fundo `#0b0b1a`

### Itens

**Adereço de avatar — "Viseira Neon"**
- Tipo: Chapéu (topo) · Animação: **Flutuar**
- Medalhão: ligado, cor `#ec4899`, intensidade **Brilhante (140%)**
- Prompt: *"Uma viseira futurista translúcida em forma de arco, com bordas de luz neon rosa e ciano e pequenos símbolos de interface brilhando. Vista de frente, para encaixar no topo da cabeça."*

**Aura — "Sinal Fraco"**
- Tipo: **Glitch** · paleta **Neon** (`#f0abfc` / `#22d3ee`), velocidade normal

**Efeito de capa — "Chuva Neon"**
- Partículas: **Neve** (gotas finas) ou **Papel** · cor `#22d3ee`, brilho `#f0abfc` · velocidade **1.6×** · quantidade **40** · tamanho **0.6×**
- Opcional com PNG: *"Uma gota de chuva fina e alongada refletindo luz neon rosa e ciano."*

**Selo de duelo — "Erro 404"**
- Cor `#ec4899` · acerto: **"CONNECTED"** · erro: **"ERRO 404"**
- Prompt: *"Um selo quadrado de luz neon rosa piscando, com bordas tremidas de efeito glitch e um ícone de raio no centro."*

**Título — "Online às 3h"**
- Degradê: `#f0abfc` → `#22d3ee`

**Mesa — "Rua Molhada"**
- Acerto `#22d3ee` · erro `#ec4899`
- Prompt (fundo, 16:9): *"Rua estreita de cidade noturna futurista sob chuva fina, chão molhado refletindo letreiros neon rosa e ciano desfocados, sem nenhum texto legível, sem pessoas, clima calmo e bonito. Ilustração, cores escuras com neon."*

**Cartão de jogador — "Holo ID"**
- Prompt (vertical 3:4): *"Fundo vertical de cartão holográfico com gradiente rosa, roxo e ciano iridescente, linhas finas de circuito e brilho prismático, espaço livre no centro. Sem texto."*

**Moldura de deck — "Borda de Néon"**
- Prompt (quadrado, cantos ornamentados): *"Moldura retangular fina feita de tubos de neon rosa e ciano, com cantos em ângulo e pequenos parafusos metálicos. Centro totalmente transparente."*
- Ajuste no editor: slice ~25%, espessura ~10px, outset ~4px

**Texto da loja:** *"A cidade não dorme. Seu estudo também não."*

---

## 5. Astronauta Perdido — Mítico (920 ✦)

**Conceito:** um astronauta meio perdido no espaço, bonito de ver mas com
humor nos textos. Combina com **Quicar** em câmera lenta (gravidade baixa).

**Paleta:** azul espaço `#1e1b4b` · lilás `#a78bfa` · ciano `#22d3ee` · laranja foguete `#fb923c`

### Itens

**Adereço de avatar — "Capacete Espacial"**
- Tipo: Chapéu (topo) · Animação: **Flutuar**
- Medalhão: ligado, cor `#a78bfa`, intensidade **Cor (100%)**
- Ajuste: o capacete fica só no topo (como uma cúpula), sem cobrir o rosto
- Prompt: *"A metade de cima de um capacete de astronauta branco, com o vidro em cúpula refletindo estrelas e um planeta pequeno, uma anteninha com luz laranja no topo. A borda de baixo é reta, para encaixar na cabeça."*

**Aura — "Órbita"**
- Tipo: **Cósmico** · paleta **Galáxia** (`#a78bfa` / `#22d3ee`)

**Efeito de capa — "Gravidade Zero"**
- Partículas: **Quicar** com PNG · velocidade **0.5×** (câmera lenta) · quantidade **6** · tamanho **1.2×**
- Prompt: *"Um planetinha redondo e fofo com anel, rosto sonolento e bochechas rosadas, em tons de lilás e laranja."*

**Selo de duelo — "Houston"**
- Cor `#fb923c` · acerto: **"Pouso perfeito"** · erro: **"Houston, temos um erro"**
- Prompt: *"Um emblema redondo de missão espacial com um foguetinho, estrelas e uma faixa vazia, em azul, lilás e laranja."*

**Título — "Fora de Órbita"**
- Degradê: `#a78bfa` → `#22d3ee`

**Mesa — "Painel da Nave"**
- Acerto `#22d3ee` · erro `#fb923c`
- Prompt (fundo, 16:9): *"Vista de dentro de uma nave espacial: grande janela mostrando a Terra e estrelas, painel com botões e luzes suaves em ciano e laranja embaixo. Sem texto, clima calmo. Ilustração."*

**Cartão de jogador — "Crachá da Missão"**
- Prompt (vertical 3:4): *"Fundo vertical de crachá espacial: céu estrelado profundo com nebulosa lilás e ciano, um planeta com anel no canto de baixo, espaço livre no centro. Sem texto."*

**Pingente — "Foguetinho"**
- Ajuste: tamanho médio, balanço alto
- Prompt: *"Um foguetinho de brinquedo branco e laranja com janelinha redonda e uma chaminha saindo de baixo, com uma argolinha no topo para pendurar."*

**Texto da loja:** *"Perdido no espaço, mas achando todas as respostas."*

---

## Ordem sugerida para criar

1. **Pato de Borracha** — mais rápido (3 artes) e preenche o Raro barato da loja.
2. **Dino Desajeitado** — aproveita o Quicar recém-criado.
3. **Modo Soneca**
4. **Astronauta Perdido**
5. **Neon Tokyo Night** — deixar como lançamento de destaque.
