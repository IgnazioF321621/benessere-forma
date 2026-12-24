-- Notifiche 190 · «Salta» per oggi in «Da confermare» (24 dicembre 2026)
-- Da eseguire PRIMA di unire in main e di pubblicare il Worker (tutti e due usano la colonna). Idempotente, aggiunge soltanto.
--   profiles.saltati_oggi   { "giorno": "2026-12-24", "chiavi": ["pasto:pranzo", "int:<id di supplements>"] }
--                           vale solo per il suo giorno; nullo = niente saltato. La regola è ZTPromemoria.saltatiDi
-- Nessuna tabella nuova: GRANT, RLS e regole invariate.

alter table public.profiles add column if not exists saltati_oggi jsonb;

comment on column public.profiles.saltati_oggi is 'Notifiche 190: pasti e integratori che la persona salta oggi ({giorno, chiavi}). Vale solo per quel giorno: niente avvisi e niente «manca».';
