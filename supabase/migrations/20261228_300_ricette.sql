-- ═══════════════════════════════════════════════════════════
-- Nutrition 300 · Il ricettario personale (28 dicembre 2026)
-- ═══════════════════════════════════════════════════════════
-- Una riga per ricetta, quantità e valori per UNA porzione. Solo una tabella nuova: niente di esistente cambia. Idempotente.
--   stato        'proposta' (da confermare) · 'confermata' (nel ricettario) · 'scartata' (non si mostra, resta recuperabile)
--   ingredienti  [{ name, quantity, unit: g|ml|pz, kcal, protein, carbs, fat }], come le righe di meal_items
--   procedura    ["passo 1", "passo 2", …]
--   tag          ["Veloce", "Vegetariana", …]
create table if not exists public.ricette (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  nome        text not null check (length(btrim(nome)) > 0),
  stato       text not null default 'confermata' check (stato in ('proposta', 'confermata', 'scartata')),
  tempo_min   integer check (tempo_min is null or tempo_min between 1 and 600),
  ingredienti jsonb not null default '[]'::jsonb check (jsonb_typeof(ingredienti) = 'array'),
  procedura   jsonb not null default '[]'::jsonb check (jsonb_typeof(procedura) = 'array'),
  spezie      text,
  varianti    text,
  tag         jsonb not null default '[]'::jsonb check (jsonb_typeof(tag) = 'array'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists ricette_user_idx on public.ricette (user_id);

alter table public.ricette enable row level security;
drop policy if exists ricette_own on public.ricette;
create policy ricette_own on public.ricette for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.ricette from anon;
grant select, insert, update, delete on public.ricette to authenticated;
grant all on public.ricette to service_role;

comment on table public.ricette is 'Nutrition 300: ricettario personale; quantità e valori per una porzione.';
