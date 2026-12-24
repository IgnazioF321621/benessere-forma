-- Body 210 (24 dicembre 2026): il peso del profilo con due decimali, come le pesate (weight_logs).
-- Prima era numeric(5,1): 72,65 diventava 72,7. Si allarga e basta, nessun valore si perde.
-- Prima: copia di sicurezza di profiles.
alter table public.profiles
  alter column weight_kg type numeric(5,2),
  alter column goal_weight_kg type numeric(5,2);

-- Il peso arrotondato torna quello dell'ultima pesata, solo dove la differenza è l'arrotondamento
update public.profiles p set weight_kg = u.weight_kg
from (select distinct on (user_id) user_id, weight_kg from public.weight_logs
      where weight_kg is not null order by user_id, date desc) u
where u.user_id = p.id and p.weight_kg = round(u.weight_kg, 1) and p.weight_kg <> u.weight_kg;
