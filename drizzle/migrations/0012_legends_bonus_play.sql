-- SPC Legends Bonus Play (owner request 2026-12-22): the power-up meter. Free spins rounds, jackpots and the wheel need no
-- columns of their own: the server plays them inside the spin that won them, and they are saved with that spin.
-- Safe to apply before Bonus Play is switched on: nothing calls legends_commit_play until then, and
-- legends_commit_spin is untouched. The meter's size and each power-up's length live in
-- supabase/functions/_shared/legends/bonus-play.ts and are passed in by the legends-spin function.
ALTER TABLE public.legends_players ADD COLUMN IF NOT EXISTS power_charge int NOT NULL DEFAULT 0 CHECK (power_charge >= 0);
ALTER TABLE public.legends_players ADD COLUMN IF NOT EXISTS power_active text CHECK (power_active IN ('candy', 'wild-reel'));
ALTER TABLE public.legends_players ADD COLUMN IF NOT EXISTS power_left int NOT NULL DEFAULT 0 CHECK (power_left >= 0);

-- One spin with Bonus Play on. `_power` is what the board was dealt with, and `_picked` says it was started by this spin.
-- Both are checked here, under the player's row lock, against what the player really has; a mismatch spends nothing and
-- answers 'power_changed', so the caller deals again. Spending, XP and replays stay in legends_commit_spin.
CREATE OR REPLACE FUNCTION public.legends_commit_play(
  _user uuid, _key text, _board jsonb, _outcome jsonb, _power text, _picked boolean, _lasts int, _full int)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  p public.legends_players%ROWTYPE;
  running text;
  existing jsonb;
  answer jsonb;
BEGIN
  INSERT INTO public.legends_players (user_id) VALUES (_user) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO p FROM public.legends_players WHERE user_id = _user FOR UPDATE;

  SELECT s.result INTO existing FROM public.legends_spins s WHERE s.user_id = _user AND s.idempotency_key = _key;
  IF existing IS NOT NULL THEN
    RETURN existing || jsonb_build_object('replayed', true);
  END IF;

  running := CASE WHEN p.power_left > 0 THEN p.power_active END;
  IF _picked THEN
    IF _power IS NULL OR running IS NOT NULL OR p.power_charge < _full OR _lasts < 1 THEN
      RETURN jsonb_build_object('error', 'power_changed');
    END IF;
    p.power_charge := 0; p.power_left := _lasts;
  ELSIF _power IS DISTINCT FROM running THEN
    RETURN jsonb_build_object('error', 'power_changed');
  END IF;

  answer := public.legends_commit_spin(_user, _key, _board, _outcome);
  IF answer ? 'error' THEN RETURN answer; END IF;

  IF _power IS NULL THEN
    p.power_charge := LEAST(_full, p.power_charge + 1); p.power_left := 0;
  ELSE
    p.power_left := p.power_left - 1;
  END IF;
  p.power_active := CASE WHEN p.power_left > 0 THEN _power END;

  UPDATE public.legends_players
     SET power_charge = p.power_charge, power_active = p.power_active, power_left = p.power_left
   WHERE user_id = _user;
  answer := answer || jsonb_build_object('power', jsonb_build_object('charge', p.power_charge, 'active', p.power_active, 'left', p.power_left));
  UPDATE public.legends_spins s SET result = answer WHERE s.user_id = _user AND s.idempotency_key = _key;
  RETURN answer;
END;
$$;
REVOKE ALL ON FUNCTION public.legends_commit_play(uuid, text, jsonb, jsonb, text, boolean, int, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.legends_commit_play(uuid, text, jsonb, jsonb, text, boolean, int, int) TO service_role;
