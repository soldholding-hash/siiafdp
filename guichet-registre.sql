-- Guichet de Sûreté : état partagé entre les comptes (démonstration). À coller dans Supabase > SQL Editor > Run.
create table if not exists public.guichet_registre (
  id int primary key,
  etat jsonb not null,
  maj timestamptz not null default now()
);
alter table public.guichet_registre enable row level security;

drop policy if exists "guichet_lecture" on public.guichet_registre;
create policy "guichet_lecture" on public.guichet_registre for select to authenticated using (true);
drop policy if exists "guichet_ecriture" on public.guichet_registre;
create policy "guichet_ecriture" on public.guichet_registre for insert to authenticated with check (true);
drop policy if exists "guichet_maj" on public.guichet_registre;
create policy "guichet_maj" on public.guichet_registre for update to authenticated using (true) with check (true);

notify pgrst, 'reload schema';
