-- Portal Temporal: novo efeito "congelar o tempo" por 72h.
-- (O antigo "antecipar revisões das próximas 24h" quase nunca fazia nada,
-- porque as cartas já voltam para a revisão em até 10 minutos.)
UPDATE public.shop_items
SET
  description = 'Congela o tempo por 72h: você não perde LP por ficar sem estudar nem por cartas inimigas esquecidas.',
  payload = COALESCE(payload, '{}'::jsonb) || '{"duration_h":72}'::jsonb
WHERE id = 'pu.time_warp';
