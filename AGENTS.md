<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Atualizações operacionais usam tabelas e leituras próprias, separadas das notificações pessoais, para manter contadores e estados independentes.
- Comentários sociais retornam a linha criada e atualizam o feed local imediatamente; o tempo real sincroniza os demais perfis.
- Exclusões de cartas e decks mantêm marcadores sincronizados para impedir restauração por caches ou dispositivos desatualizados.
- Links compartilhados de Patch Notes usam o domínio público estável para funcionar fora da prévia.
- Focus emotes share AiriMascot configuration across study screens; daily briefings are Home-mounted, profile-scoped local reminders that wait for other dialogs, never changing study completion.
- Home and Streak use the shared airi-streak-mood resolver to keep mascot state selection consistent.
- Shop mascot balance states use a shared pure resolver; purchase celebrations appear only after confirmed success and never grant currency or items.
- Desafio Relâmpago: regras puras em src/lib/lightning-challenge.ts; jogado 1x/dia por perfil via localStorage, prêmio só ao vencer.
- Admin rank overrides are built by pure rules in src/lib/rank-override.ts and stamp adminOverrideAt, which beats the higher-totalEarned merge so stale devices cannot undo them.
- Scope Home presentation styles under .home-page so shared mascot and challenge screens retain their own layouts.
- Seasonal falling snow uses one shared ChristmasSnow renderer in shop previews and both profile views so equipped effects match the store.

- Dynamic cover particles share DynamicOverlay across Admin, shop and profiles; load Three.js only inside the effect and retain CSS fallback so SSR and devices without WebGL remain usable.
- Catalog read policies require a linked application profile; retain inactive cosmetic/bundle reads for owned inventory and shared cosmetic rendering.
- Non-admin featured-slot reads enforce active state and the configured schedule in the database, not only the UI.
- Public patch-note reads enforce the publication timestamp; keep anonymous reads for stable shared links and admin access for future entries.
- Notification automation reads require a linked application profile or administrator; keep writes administrator-only and preserve server-side delivery checks so unlinked sessions cannot enumerate controls.
- Social mural reads require a linked application profile in database policies; keep the mural shared between linked profiles and writes author-only so unlinked sessions cannot enumerate notes.
- User preference reads require a linked application profile in database policies; preserve shared reads for social privacy choices and owner-only writes so unlinked sessions cannot enumerate preferences.
