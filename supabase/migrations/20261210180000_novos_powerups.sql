-- Três power-ups novos: Dica Arcana, Amuleto da Promoção e Troca de Missão.
INSERT INTO public.shop_items (id, kind, name, description, price, payload, icon, accent, active, sort_order) VALUES
('pu.mission_swap',  'powerup', 'Troca de Missão',
 'Troca uma missão diária que você não quer fazer por outra de outro tipo.',
 50, '{"effect":"mission_swap","uses":1}'::jsonb,
 'target', 'lime', true, 70),
('pu.hint_arcana',   'powerup', 'Dica Arcana',
 'Mostra a primeira letra de cada palavra da resposta na revisão. 3 usos.',
 60, '{"effect":"hint_arcana","uses":3}'::jsonb,
 'book',   'cyan', true, 80),
('pu.promo_amulet',  'powerup', 'Amuleto da Promoção',
 'Na série de promoção, a derrota que te eliminaria não conta. Guarde até 2.',
 120, '{"effect":"promo_amulet","uses":1,"max":2}'::jsonb,
 'crown',  'ruby', true, 90)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  payload = EXCLUDED.payload,
  icon = EXCLUDED.icon,
  accent = EXCLUDED.accent,
  active = EXCLUDED.active,
  sort_order = EXCLUDED.sort_order;
