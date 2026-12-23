Contexto das últimas mudanças no airi, feitas fora do Lovable. Leia antes de mexer no passe, no perfil ou nos emotes. Não desfaça nada disto sem eu pedir.

## 1. Tela do Passe redesenhada (`src/routes/passe.tsx`, `src/styles.css`)
- Topo: botão de voltar redondo, nome do passe com coroa (quebra linha em vez de cortar), contagem em chip.
- Destaque do item: título maior, selo de status (resgatado / pronto / precisa do Premium / bloqueado) e botão Experimentar.
- Trilha com duas linhas por nível: Premium em cima, Grátis embaixo, hexágono do nível no meio e rótulos fixos à esquerda.
- Estados: cadeado só na linha Premium para quem não tem Premium; item pronto brilha e flutua; resgatado ganha check com animação.
- Rodapé: "Nível X / total" com barra de XP; botão Resgatar só aparece quando há algo para resgatar; botão Premium com brilho.
- Animações novas no fim de `styles.css` (`pass-fade-up`, `pass-splash-in`, `pass-ready`, `pass-burst`, `pass-pop`, `pass-shine`), respeitando `prefers-reduced-motion`.

## 2. Emote equipado aparece no perfil
- `src/components/profile/EmoteBubble.tsx`: balão com o emote ao lado da foto. Tocar no balão (ou na foto de outra pessoa) faz o emote "pular" grande na tela (`emote-bubble`, `emote-pop` em `styles.css`).
- Usado em: meu perfil (`perfil.tsx`), perfil de outra pessoa (`perfil_.$id.tsx`), prévia do amigo (`FriendPreviewHero.tsx`, prop `emoteKey`) e cartão da lista de amigos (`FriendsList.tsx`, sem toque porque a linha já é um botão).
- No meu perfil, tocar na foto continua abrindo a troca de foto; a reação é pelo balão.

## 3. Um emote diferente para cada lugar do app
- `src/lib/emote-spots.ts`: lugares `profile` (Perfil), `friends` (Amigos) e `duel` (Duelo). `emoteForSpot(wallet, lugar)` devolve o emote daquele lugar; lugar sem escolha usa `equipped.emote`. O valor `"none"` esconde o emote (não vale para o Duelo).
- Fica salvo em `wallets.inventory.emoteSpots` (`WalletState.emoteSpots`, `setEmoteSpot` em `wallet-store.ts`; `profile-view.ts` lê para os amigos). Não mudei nada no banco: o RPC `get_public_profile_snapshot` já devolve o inventário inteiro.
- Os emotes grátis (`emote:base_gg`, `emote:base_reage`) contam como possuídos.
- Duelo: `useMyEmotes` coloca primeiro o emote do lugar `duel`.
- Tela: `src/components/profile/EmoteSpotsPanel.tsx`, mostrada na aba **Emote** de Meus cosméticos (`CosmeticWardrobe.tsx` troca a grade normal por este painel quando o slot é `emote`). Tem miniaturas de cada lugar (foto com balão, cartão de amigo, bandeja do duelo), marcas em cada emote mostrando onde está em uso e o botão "Usar em todos".
- A aba Emote fica no grupo **Perfil** de Meus cosméticos (`SLOT_GROUPS` em `perfil.tsx`) e aparece sempre, porque todo mundo tem os emotes grátis.

## 4. Passe Temporada 01 agora tem 20 níveis (dados no Supabase, publicados pelo Admin)
`app_settings.battle_pass` e `battle_pass_draft`, temporada `2027-S1`, 600 XP por nível. Os níveis 1–10 não mudaram. Do 11 ao 20, duas linhas de skins alternam no Premium: **Doce** (confeitaria kawaii, cor `#ff8fb8`) e **Sakura Noturna** (cerejeira sob a lua, cor `#6d5bd0`).

| Nível | Grátis | Premium | Chave |
|---|---|---|---|
| 11 | 40 Arlys | Pirulito Estrelado (pingente, Doce) | `charm:s1_item_11` |
| 12 | 30 LP | Airi ao Luar (emote, Sakura) | `emote:s1_emote_12` |
| 13 | Arlys Duplo | Flor da Meia-Noite (título, Sakura) | `title:s1_item_13` |
| 14 | 50 Arlys | Selo Granulado (selo de inimigo, Doce) | `enemy_seal:s1_item_14` |
| 15 | 100 Arlys | Airi Glacê (emote, Doce) | `emote:s1_emote_15` |
| 16 | 30 Arlys | Luar de Sakura (aura, Sakura) | `decoration:s1_sakura_aura` |
| 17 | 25 LP | Confeitaria Pastel (mesa, Doce) | `table:s1_doce_mesa` |
| 18 | Portal Temporal | Jardim ao Luar (mesa, Sakura) | `table:s1_sakura_mesa` |
| 19 | 50 Arlys | Moldura de Biscoito (moldura de deck, Doce) | `deck_frame:s1_doce_moldura` |
| 20 | 150 Arlys | Sakura Noturna (cartão de jogador, Sakura) | `player_card:s1_sakura_cartao` |

- Todos são cosméticos dinâmicos criados pelo Admin, **inativos** (fora da loja, só pelo passe), 50 ✦, raridade rara.
- As artes ainda são **provisórias** (balão "?" e fundos simples). As finais serão trocadas pelo Admin editando cada item; as chaves não mudam. Os prompts das artes estão em `docs/passe-linhas-doce-sakura/LINHAS.md`.

## Regras do projeto que continuam valendo
- Itens do passe são sempre novos, de tipos que já existem no catálogo. Nunca colocar som (slot `sound`) no passe.
- Nunca remover a vitrine do topo da loja.
- Não criar ofertas diárias na loja.
