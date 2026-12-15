-- Aceitar desafio (Duelo v2) por uma função própria.
-- Antes o app atualizava a tabela `duels` direto e dependia da regra de acesso
-- da tabela; quando ela recusava, nada era gravado e o desafiado via só
-- "Não foi possível completar o duelo". A função confere quem está aceitando,
-- grava e devolve um motivo claro quando recusa.
CREATE OR REPLACE FUNCTION public.accept_duel_with_deck(
  p_duel_id uuid,
  p_cards jsonb,
  p_deck_name text,
  p_expires_at timestamptz
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me text := public.current_profile_id();
  d public.duels%ROWTYPE;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'Não reconheci seu perfil. Saia e entre de novo no app.';
  END IF;

  SELECT * INTO d FROM public.duels WHERE id = p_duel_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este duelo não existe mais.';
  END IF;
  IF d.opponent IS DISTINCT FROM me THEN
    RAISE EXCEPTION 'Só quem foi desafiado pode aceitar este duelo.';
  END IF;
  IF d.phase = 'ready' THEN
    RETURN 'ready'; -- já aceito (toque duplo)
  END IF;
  IF d.status <> 'active' THEN
    RAISE EXCEPTION 'Este duelo já foi encerrado.';
  END IF;
  IF d.phase <> 'awaiting_deck' THEN
    RAISE EXCEPTION 'Este duelo não está esperando deck.';
  END IF;
  IF jsonb_typeof(p_cards) <> 'array'
     OR jsonb_array_length(p_cards) < jsonb_array_length(d.cards_snapshot) + 3 THEN
    RAISE EXCEPTION 'O deck escolhido não tem cartas suficientes.';
  END IF;

  UPDATE public.duels
     SET cards_snapshot = p_cards,
         opponent_deck_name = left(coalesce(p_deck_name, ''), 120),
         phase = 'ready',
         expires_at = greatest(coalesce(p_expires_at, now() + interval '48 hours'), now() + interval '1 hour')
   WHERE id = p_duel_id;
  RETURN 'ready';
END;
$$;

REVOKE ALL ON FUNCTION public.accept_duel_with_deck(uuid, jsonb, text, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_duel_with_deck(uuid, jsonb, text, timestamptz) TO authenticated;
