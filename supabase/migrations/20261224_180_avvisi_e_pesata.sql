-- Notifiche 180 · Avvisi per pesata e integratori, e pesata automatica da Comandi rapidi (24 dicembre 2026)
-- Da eseguire PRIMA di pubblicare il Worker (che legge le colonne nuove). Idempotente, aggiunge soltanto.
--   profiles.promemoria_altri   text[] fra pesata e integratori: quali avvisi sono accesi. Nulla o vuoto = spenti
--   profiles.pesata_token       uuid scelto dall'app: l'indirizzo POST /pesata?t=<token> a cui il comando manda il peso
--   promemoria_inviati.slot     accetta anche pesata e integratori_10 / _15 / _22
-- Nessuna tabella nuova: GRANT, RLS e regole invariate.

alter table public.profiles
  add column if not exists promemoria_altri text[],
  add column if not exists pesata_token uuid;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_promemoria_altri_chk') then
    alter table public.profiles add constraint profiles_promemoria_altri_chk
      check (promemoria_altri is null or promemoria_altri <@ array['pesata', 'integratori']::text[]);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_pesata_token_key') then
    alter table public.profiles add constraint profiles_pesata_token_key unique (pesata_token);
  end if;
end $$;

alter table public.promemoria_inviati drop constraint if exists promemoria_inviati_slot_chk;
alter table public.promemoria_inviati add constraint promemoria_inviati_slot_chk
  check (slot in ('colazione', 'pranzo', 'cena', 'pesata', 'integratori_10', 'integratori_15', 'integratori_22'));

comment on column public.profiles.promemoria_altri is 'Notifiche 180: avvisi accesi oltre ai pasti (pesata alle 7, integratori insieme ai pasti, ora di Roma). Nulla o vuoto = spenti.';
comment on column public.profiles.pesata_token is 'Notifiche 180: l''indirizzo della pesata automatica (POST /pesata?t=<token> sul Worker). Scelto dall''app, rinnovabile; sa solo aggiungere la pesata di oggi.';
