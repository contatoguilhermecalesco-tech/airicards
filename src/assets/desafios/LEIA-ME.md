# Artes dos Desafios diários

Coloque os arquivos nesta pasta com o nome certo. A página pega sozinha.

**Nome:** `<missão>-<lugar>.webp` (também aceita .png e .jpg)

| Missão            | Nome no arquivo  |
|-------------------|------------------|
| Revisar cartas    | `review_n`       |
| Acertar cartas    | `correct_n`      |
| Derrotar inimigos | `defeat_enemies` |
| Escrita           | `writing`        |
| Sessão de estudo  | `study_session`  |
| Duelo             | `duel`           |
| Recompensa final  | `final`          |

| Lugar    | Tamanho         | Proporção | Onde aparece / área segura |
|----------|-----------------|-----------|----------------------------|
| `splash` | 1600 × 1000 px  | 16:10     | Destaque do topo. Personagem nos 60% da direita; 40% da esquerda escuros para o texto. No celular as laterais são cortadas: rosto entre 50% e 80% da largura. |
| `card`   | 900 × 450 px    | 2:1       | Cards da lista. Personagem à direita/topo; 40% de baixo mais limpos (nome e recompensa). |
| `thumb`  | 400 × 240 px    | 5:3       | Miniaturas do carrossel. Rosto centralizado. Opcional (usa o card). |

Exemplo: `writing-splash.webp`, `writing-card.webp`, `final-splash.webp`.

Se faltar alguma, usa a próxima (miniatura → card → destaque) e, sem nenhuma, o emote atual da Airi.
Fundo: arte cheia (sem borda branca de adesivo), escura nas bordas para combinar com o app.
Exporte em .webp (qualidade ~85) para ficar leve.
