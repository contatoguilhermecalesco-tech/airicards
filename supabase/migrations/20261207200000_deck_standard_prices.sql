-- Tabela padrão de preços da loja: decks custam 2 ✦ por carta (mínimo 40).
-- Ajusta apenas os 5 decks oficiais da Airi (os demais seguem como estão).
UPDATE public.published_decks
SET price = GREATEST(40, ROUND(card_count * 2 / 10.0) * 10)
WHERE id IN (
  'be50c367-7834-4e1d-b3c2-8b85ccd1a5e5',
  '5723f733-ff21-429f-947e-9b49fc114eb4',
  'e56c8c7f-bfbe-4467-8859-397471eea70e',
  '21e3d232-8968-45bf-9e43-63703e75c77d',
  'f0ec1c13-972a-478d-9778-441007db8cbf'
)
AND price > 0;
