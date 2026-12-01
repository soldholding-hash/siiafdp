-- Comptes des structures professionnelles : fonctions réservées au Régisseur (regisseur@siiafdp.cg).
-- À exécuter une seule fois dans Supabase > SQL Editor. Ne modifie ni ne supprime aucune donnée existante.

create or replace function public.regisseur_creer_compte(
  p_identifiant text, p_mot_de_passe text, p_nom text, p_compte_id text, p_meta jsonb
) returns uuid
language plpgsql security definer
set search_path = public, extensions, auth
as $fn$
declare
  v_id uuid := gen_random_uuid();
  v_email text := lower(p_identifiant) || '@siiafdp.cg';
begin
  if coalesce(auth.jwt() ->> 'email', '') <> 'regisseur@siiafdp.cg' then
    raise exception 'Action réservée au Régisseur des Accès Professionnels';
  end if;
  if p_identifiant !~ '^[a-z0-9._-]{4,}$' then raise exception 'Identifiant invalide'; end if;
  if length(coalesce(p_mot_de_passe, '')) < 8 then raise exception 'Mot de passe trop court (8 caractères minimum)'; end if;
  if exists (select 1 from auth.users where email = v_email) then raise exception 'Cet identifiant est déjà utilisé'; end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    crypt(p_mot_de_passe, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    coalesce(p_meta, '{}'::jsonb) || jsonb_build_object('structure', true, 'nom_complet', p_nom, 'role', 'principal'),
    now(), now(), '', '', '', ''
  );

  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id,
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
    'email', v_id::text, now(), now(), now());

  update public.profiles set compte_id = p_compte_id, role = 'principal', nom_complet = p_nom where id = v_id;
  return v_id;
end
$fn$;

create or replace function public.regisseur_maj_compte(p_identifiant text, p_meta jsonb)
returns boolean
language plpgsql security definer
set search_path = public, extensions, auth
as $fn$
begin
  if coalesce(auth.jwt() ->> 'email', '') <> 'regisseur@siiafdp.cg' then
    raise exception 'Action réservée au Régisseur des Accès Professionnels';
  end if;
  update auth.users
     set raw_user_meta_data = raw_user_meta_data || p_meta, updated_at = now()
   where email = lower(p_identifiant) || '@siiafdp.cg'
     and raw_user_meta_data ->> 'structure' = 'true';
  if not found then raise exception 'Compte de structure introuvable'; end if;
  return true;
end
$fn$;

create or replace function public.regisseur_statut_compte(p_identifiant text, p_actif boolean)
returns boolean
language plpgsql security definer
set search_path = public, extensions, auth
as $fn$
begin
  if coalesce(auth.jwt() ->> 'email', '') <> 'regisseur@siiafdp.cg' then
    raise exception 'Action réservée au Régisseur des Accès Professionnels';
  end if;
  update auth.users
     set banned_until = case when p_actif then null else 'infinity'::timestamptz end, updated_at = now()
   where email = lower(p_identifiant) || '@siiafdp.cg'
     and raw_user_meta_data ->> 'structure' = 'true';
  if not found then raise exception 'Compte de structure introuvable'; end if;
  return true;
end
$fn$;

revoke all on function public.regisseur_creer_compte(text, text, text, text, jsonb) from public, anon;
revoke all on function public.regisseur_maj_compte(text, jsonb) from public, anon;
revoke all on function public.regisseur_statut_compte(text, boolean) from public, anon;
grant execute on function public.regisseur_creer_compte(text, text, text, text, jsonb) to authenticated;
grant execute on function public.regisseur_maj_compte(text, jsonb) to authenticated;
grant execute on function public.regisseur_statut_compte(text, boolean) to authenticated;
