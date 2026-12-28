-- ═══════════════════════════════════════════════════════════
-- Nutrition 310 · «Cosa ho in casa» (28 dicembre 2026)
-- ═══════════════════════════════════════════════════════════
-- Una riga per ingrediente che la persona tiene di solito; in_casa dice se adesso c'è o è finito. Senza quantità: si tocca, non si pesa.
-- Solo una tabella nuova: niente di esistente cambia.
create table public.dispensa (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  nome        text not null check (length(btrim(nome)) between 1 and 80),
  in_casa     boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index dispensa_user_nome on public.dispensa (user_id, lower(btrim(nome)));

alter table public.dispensa enable row level security;
create policy dispensa_own on public.dispensa for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.dispensa to authenticated;
grant all on public.dispensa to service_role;

comment on table public.dispensa is 'Nutrition 310: gli ingredienti che la persona tiene in casa, con un sì o no.';
