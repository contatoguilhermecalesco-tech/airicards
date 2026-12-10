-- Prazo dos bundles na loja (payload.expires_at). Regra: 14 dias na vitrine,
-- a não ser que o Admin escolha outro prazo ou "sem prazo".
-- ESPIRITO DE NATAL fica até o fim do dia de Natal.
UPDATE public.shop_items
SET payload = COALESCE(payload, '{}'::jsonb) || '{"expires_at":"2026-12-26T02:59:59.000Z"}'::jsonb
WHERE id = 'bundle.espirito_inverno';

-- CRIADORA MÍTICA: 14 dias a partir de hoje (10/12) → 24/12, 23:59 (Brasília).
UPDATE public.shop_items
SET payload = COALESCE(payload, '{}'::jsonb) || '{"expires_at":"2026-12-25T02:59:59.000Z"}'::jsonb
WHERE id = 'bundle-danca-dos-mitos-mx91skon'
  AND NOT (COALESCE(payload, '{}'::jsonb) ? 'expires_at');
