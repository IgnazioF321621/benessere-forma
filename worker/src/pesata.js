// POST /pesata?t=<token> — la pesata che arriva da sola (Notifiche 180, 24 dicembre 2026).
//
// Ignazio: «che non sia io a dovermi ricordare di inserire le cose». La bilancia Fitdays scrive il peso in Apple
// Salute; una pagina web non può leggere Salute, ma un'automazione di Comandi rapidi sì: quando si chiude Fitdays
// prende il peso di OGGI e lo manda qui. Il corpo è { "peso": 72.4 } (vanno bene anche "72,4 kg" e il campione di Salute intero: leggiPeso).
//
// Regole:
//   - il giorno è oggi a Roma: il comando cerca solo i campioni di oggi, così non serve mandare una data
//   - una pesata al giorno (UNIQUE user_id,date): se oggi c'è già, resta quella. Il comando può partire dieci volte
//   - niente peso nel corpo (oggi non ti sei pesato) = 200 «niente di nuovo», non un guasto
//   - un numero lontano più del 10% dall'ultima pesata non si scrive (libbre al posto di chili, o un'altra persona)
//   - il token (profiles.pesata_token) sa solo aggiungere la pesata di oggi: non legge e non cambia niente.
//     Sconosciuto → 404, malformato → 400, a raffica → 429. Nei log mai il peso, solo l'esito.

import ZTPromemoria from '../../shared/promemoria.js';
import { entroIlLimite } from './porta.js';

const SUPABASE_URL = 'https://qxiyeiahpoiliwpqslpr.supabase.co';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RICHIESTE_AL_MINUTO = 10;
const MAX_CORPO = 20000;
const PESO_MIN = 30, PESO_MAX = 250;
export const SCARTO_MAX = 0.10;

const risposta = (status, esito, messaggio) => new Response(JSON.stringify({ esito, messaggio }), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

// Il peso dentro quello che manda Comandi rapidi (Notifiche 190): il numero (72.4, "72,4 kg") o il campione di Salute intero,
// come testo o come oggetto, con date e ore intorno. Nell'ordine: il numero seguito da kg; il campo «valore» di un campione;
// un testo con un numero solo. Con più numeri e nessun «kg» non si indovina: NaN, e la pesata non si scrive. null = nessun numero.
export function leggiPeso(v) {
  const t = (v && typeof v === 'object' ? JSON.stringify(v) : String(v == null ? '' : v)).replace(/(\d),(\d)/g, '$1.$2');
  const numeri = t.match(/\d+(?:\.\d+)?/g);
  if (!numeri) return null;
  const m = t.match(/(\d+(?:\.\d+)?)\s*(?:kg|chil)/i) || t.match(/"(?:value|valore|quantity|quantità|peso)"\s*:\s*"?(\d+(?:\.\d+)?)"?\s*[,}]/i) || (numeri.length === 1 ? [null, numeri[0]] : null);
  return m ? Math.round(Number(m[1]) * 100) / 100 : NaN;
}

async function rest(env, path, init) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...(init || {}), headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, ...((init && init.headers) || {}) } });
  if (!r.ok) throw new Error(`${(init && init.method) || 'GET'} ${path.split('?')[0]} → ${r.status}`);
  const t = await r.text();
  return t ? JSON.parse(t) : [];
}

export async function handlePesata(request, env, { nowTs } = {}) {
  if (request.method !== 'POST') return risposta(405, 'metodo', 'Solo POST');
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return risposta(500, 'config', 'Servizio non configurato');
  const token = (new URL(request.url).searchParams.get('t') || '').trim().toLowerCase();
  if (!UUID_RE.test(token)) return risposta(400, 'collegamento', 'Collegamento non valido');
  const ip = request.headers.get('cf-connecting-ip') || 'sconosciuto';
  if (!(await entroIlLimite(env.LIMITE_COACH, 'pesata:' + ip, RICHIESTE_AL_MINUTO))) return risposta(429, 'troppe', 'Troppe richieste, riprova fra un minuto');

  const grezzo = await request.text();
  if (grezzo.length > MAX_CORPO) return risposta(413, 'corpo', 'Richiesta troppo grande');
  let corpo;
  try { corpo = grezzo ? JSON.parse(grezzo) : {}; } catch (_) { corpo = grezzo; }   // non è JSON: si cerca il peso nel testo
  const peso = leggiPeso(corpo && typeof corpo === 'object' && corpo.peso != null ? corpo.peso : corpo);
  if (typeof corpo === 'string' && peso == null) return risposta(400, 'corpo', 'Corpo della richiesta non leggibile');

  try {
    const p = (await rest(env, `profiles?select=id&pesata_token=eq.${token}&limit=1`))[0];
    if (!p) return risposta(404, 'collegamento', 'Collegamento non trovato: copialo di nuovo dall\'app');
    if (peso == null) return risposta(200, 'niente', 'Nessuna pesata di oggi in Salute');
    if (Number.isNaN(peso)) return risposta(422, 'formato', 'Ci sono più numeri e non capisco qual è il peso: non l\'ho salvato');
    if (peso < PESO_MIN || peso > PESO_MAX) return risposta(422, 'peso', 'Peso fuori misura: non l\'ho salvato');
    const ultima = (await rest(env, `weight_logs?select=weight_kg&user_id=eq.${p.id}&order=date.desc&limit=1`))[0];
    if (ultima && Number(ultima.weight_kg) > 0 && Math.abs(peso - ultima.weight_kg) / ultima.weight_kg > SCARTO_MAX) {
      return risposta(422, 'lontano', 'Peso troppo lontano dall\'ultima pesata: non l\'ho salvato. Se è giusto, inseriscilo nell\'app');
    }
    const { giorno } = ZTPromemoria.oraRoma(nowTs);
    const scritte = await rest(env, 'weight_logs?on_conflict=user_id,date', { method: 'POST',
      headers: { 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=representation' },
      body: JSON.stringify([{ user_id: p.id, date: giorno, weight_kg: peso }]) });
    const nuova = scritte.length > 0;
    // Come «Pesati ora» nell'app (Body 020): anche il peso del profilo, che leggono coach e generatore. Se non va, la pesata resta
    if (nuova) await rest(env, `profiles?id=eq.${p.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ weight_kg: peso }) }).catch((e) => console.log(`[pesata] profilo: ${e.message}`));
    console.log(`[pesata] ${giorno} utente ${String(p.id).slice(0, 8)}: ${nuova ? 'salvata' : 'c\'era già'}`);
    return nuova ? risposta(200, 'salvata', `Pesata di oggi salvata: ${String(peso).replace('.', ',')} kg`) : risposta(200, 'gia', 'La pesata di oggi c\'è già');
  } catch (e) {
    console.log(`[pesata] ${e && e.message}`);
    return risposta(502, 'servizio', 'Non riesco a salvare adesso, riprova più tardi');
  }
}
