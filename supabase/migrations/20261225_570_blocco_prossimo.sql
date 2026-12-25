-- Training 570 (25 dicembre 2026): il blocco nuovo accettato può partire più avanti (di norma il lunedì dopo).
-- { "scheda_id": uuid di schede_utente (spenta), "parte_il": "YYYY-MM-DD" }. Nullo = niente in programma.
-- Colonna nuova e basta: nessun valore cambia, i permessi e le regole di profiles restano quelli.
alter table public.profiles add column if not exists blocco_prossimo jsonb;
