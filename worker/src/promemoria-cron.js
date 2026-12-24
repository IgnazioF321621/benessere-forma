// Il promemoria del pasto non registrato — il giro delle ore (Notifiche 170, 1 novembre 2026)
//
// Trigger pianificato: ogni ora («0 * * * *», il terzo cron del Worker: il piano Free ne dà 5 per account).
// Cloudflare ragiona in UTC e l'ora legale cambia due volte l'anno: qui si guarda che ora è a Roma e si
// lavora solo alle 10, alle 15 e alle 22 (ZTPromemoria.ORE), come fa il lunedì di Pirsi propone.
//
// A quell'ora, per chi ha acceso almeno un promemoria (profiles.promemoria_pasti):
//   1. i pasti di oggi (meals), i digiuni di oggi (fasting_days), i telefoni iscritti (push_iscrizioni)
//      e gli avvisi già mandati oggi (promemoria_inviati): quattro letture in tutto, per tutti insieme,
//      filtrate per GIORNO e non per elenco di persone (un `in.(…)` con centinaia di uuid sfonderebbe
//      l'indirizzo: revisione del 1 novembre 2026); si incrociano in memoria
//   2. la regola, la STESSA dell'app: shared/promemoria.js → pastoMancante (spuntini ed extra non contano,
//      niente nei giorni di digiuno e con la pausa cibo)
//   3. un avviso a ogni telefono della persona (Web Push, src/webpush.js), poi una riga in
//      promemoria_inviati: un giro ripetuto nella stessa ora non manda due volte
//   4. gli indirizzi morti (404/410 dal servizio push) si cancellano; agli altri si segna l'ultimo invio
//
// Il piano Free dà 50 sottorichieste e 10 ms di CPU a esecuzione. Le sottorichieste: 4 letture, un POST per
// telefono, al massimo 7 scritture (promemoria_inviati, un PATCH per esito, il DELETE dei morti, la pulizia).
// La CPU: cifrare un avviso costa una coppia ECDH, tre HKDF e un AES, e la firma del JWT VAPID si fa una
// volta per origine (Apple, Google, Mozilla), non per telefono. Il giro si ferma a MAX_AVVISI_GIRO telefoni
// e lo scrive nei log («rimandato: giro pieno»): oggi i telefoni iscritti sono pochi; prima di alzare il
// tetto si misura il CPU time nei log di `wrangler dev --test-scheduled`; quando i telefoni saranno di più
// il giro va diviso (Queues o più cron), ed è una decisione a parte.
// Alle 22 il giro toglie anche le righe di promemoria_inviati più vecchie di PULIZIA_GIORNI (una richiesta).
//
// Nei log (wrangler tail) solo metadati: utente abbreviato, pasto, esito. Mai il testo dei pasti.
// Variabili per le prove: PROMEMORIA_FORCE=1 salta il controllo dell'ora (wrangler dev --test-scheduled),
// PROMEMORIA_DRY=1 legge e decide ma non manda e non scrive niente.

import ZTPromemoria from '../../shared/promemoria.js';
import { inviaPush } from './webpush.js';

const SUPABASE_URL = 'https://qxiyeiahpoiliwpqslpr.supabase.co';
const PAGE = 1000;
export const MAX_AVVISI_GIRO = 15;
export const PULIZIA_GIORNI = 30;
// Il nome del coach nel titolo dell'avviso. Nell'app vive in COACH_NAME (zona-tracker.html); il Worker non
// legge la pagina, quindi qui c'è la seconda e ultima copia fuori dai prompt (docs/COACH.md → La costante).
export const COACH_NAME = 'Pirsi';
// Relativo alla cartella dell'app: lo completa il service worker del telefono, così vale a qualunque indirizzo.
// ?apri=conferma apre il foglio coi pasti e gli integratori da confermare, ?apri=pesata quello della pesata (Notifiche 180)
const URL_APERTURA = 'zona-tracker.html?apri=';
const GIORNI_PESATE = 15;   // quanto indietro si leggono le pesate: un giorno più della soglia più lunga
// L'argomento (header Topic): uno nuovo sostituisce quello non ancora consegnato. Apple lo decodifica come base64url
// e, se la lunghezza diviso 4 dà resto 1, risponde 400 BadWebPushTopic: «pasto», 5 caratteri, ha fatto rifiutare
// tutti gli avvisi fino al 23 dicembre 2026. Si resta su 8 caratteri; lo controlla prova_promemoria_cron.mjs.
export const TOPIC = { conferma: 'zt-pasti', pesata: 'zt-peso1' };

const svc = (env) => ({ apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` });
const breve = (id) => String(id).slice(0, 8);

async function rest(env, path, init) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...(init || {}), headers: { ...svc(env), ...((init && init.headers) || {}) } });
  if (!r.ok) throw new Error(`${(init && init.method) || 'GET'} ${path.split('?')[0]} → ${r.status}`);
  const txt = await r.text();
  return txt ? JSON.parse(txt) : null;
}
async function leggiTutto(env, path) {
  const out = [];
  for (let from = 0; ; from += PAGE) {
    const rows = await rest(env, `${path}&limit=${PAGE}&offset=${from}`);
    out.push(...(rows || []));
    if (!rows || rows.length < PAGE) break;
  }
  return out;
}
const UUID_RE = /^[0-9a-f-]{36}$/i;
const inElenco = (ids) => `in.(${ids.filter((x) => UUID_RE.test(x)).join(',')})`;

// Un giro. Restituisce l'esito per i log e per la prova; con dry non manda e non scrive.
export async function runPromemoria(env, { nowTs, dry } = {}) {
  const { ora, giorno } = ZTPromemoria.oraRoma(nowTs);
  const esito = { giorno, ora, utenti: [], avvisi: 0, telefoni: 0, morti: 0, errori: 0, saltato: null, rimandati: 0, puliti: false };
  if (!ZTPromemoria.ORE.includes(ora) && env.PROMEMORIA_FORCE !== '1') { esito.saltato = 'ora'; return esito; }
  if (!String(env.VAPID_PUBLIC_KEY || '').trim() || !String(env.VAPID_PRIVATE_KEY || '').trim()) { esito.saltato = 'chiavi'; return esito; }

  const profili = (await leggiTutto(env, 'profiles?select=id,promemoria_pasti,promemoria_altri,saltati_oggi,weight_tracking_mode,pausa_inizio,pausa_fine,pausa_motivo,pausa_moduli,pause&or=(promemoria_pasti.not.is.null,promemoria_altri.not.is.null)'))
    .filter((p) => ZTPromemoria.accesi(p).length || ZTPromemoria.altriAccesi(p).length);
  if (!profili.length) return esito;
  // Alle 7 servono solo le pesate, alle ore dei pasti solo pasti e integratori: le altre letture non partono
  const oraPesata = ora === ZTPromemoria.ORA_PESATA;
  const vuole = (cosa) => profili.some((p) => ZTPromemoria.altriAccesi(p).includes(cosa));
  const dal = new Date(Date.parse(giorno + 'T00:00:00Z') - GIORNI_PESATE * 86400000).toISOString().slice(0, 10);
  const se = (cond, path) => (cond ? leggiTutto(env, path) : Promise.resolve([]));
  const [pasti, digiuni, supps, presi, pesateRapide, pesateMisure, iscrizioni, inviati] = await Promise.all([
    se(!oraPesata, `meals?select=user_id,date,slot&date=eq.${giorno}`),
    se(!oraPesata, `fasting_days?select=user_id&date=eq.${giorno}`),
    se(!oraPesata && vuole('integratori'), 'supplements?select=id,user_id,name,slot,active&active=eq.true'),
    se(!oraPesata && vuole('integratori'), `supplements_log?select=user_id,supplement_id,supplement_name,is_extra&date=eq.${giorno}`),
    se(oraPesata && vuole('pesata'), `weight_logs?select=user_id,date,weight_kg&date=gte.${dal}`),
    se(oraPesata && vuole('pesata'), `body_logs?select=user_id,date,weight_kg&date=gte.${dal}`),
    leggiTutto(env, `push_iscrizioni?select=id,user_id,endpoint,p256dh,auth`),
    leggiTutto(env, `promemoria_inviati?select=user_id,slot&date=eq.${giorno}`),
  ]);
  const digiunoDi = new Set(digiuni.map((d) => d.user_id));
  const pesate = pesateRapide.concat(pesateMisure);

  const daScrivere = [], morti = [], esitiPer = {};   // esitiPer['mandato'] = [id…], esitiPer['servizio push 500'] = [id…]
  const jwts = new Map();
  for (const p of profili) {
    const riga = { user: breve(p.id), pasto: null, esito: 'niente da dire' };
    esito.utenti.push(riga);
    try {
      const sue = (righe) => righe.filter((r) => r.user_id === p.id);
      const ctx = { pasti: sue(pasti), giorno, ora, profile: p, digiuno: digiunoDi.has(p.id), supps: sue(supps), presi: sue(presi), pesate: sue(pesate) };
      const tutte = ZTPromemoria.vociAvviso(ctx);
      if (!tutte.length) continue;
      riga.pasto = tutte.map((v) => v.chiave).join('+');
      const voci = ZTPromemoria.vociAvviso({ ...ctx, inviati: sue(inviati).map((i) => i.slot) });
      if (!voci.length) { riga.esito = 'già mandato'; continue; }
      const telefoni = iscrizioni.filter((i) => i.user_id === p.id);
      if (!telefoni.length) { riga.esito = 'nessun telefono'; continue; }
      if (esito.telefoni + telefoni.length > MAX_AVVISI_GIRO) { riga.esito = 'rimandato: giro pieno'; esito.rimandati++; continue; }
      const t = ZTPromemoria.testoVoci(voci, COACH_NAME);
      const payload = { titolo: t.titolo, corpo: t.corpo, slot: voci[0].slot || null, tag: t.tag, url: URL_APERTURA + t.apri };
      let ok = 0;
      for (const tel of telefoni) {
        esito.telefoni++;
        if (dry) { ok++; continue; }
        let r;
        try { r = await inviaPush(tel, payload, env, { jwts, topic: TOPIC[t.apri] }); } catch (e) { r = { status: 0, viva: true, motivo: e.message }; }
        if (!r.viva) morti.push(tel.id);
        else if (r.status >= 200 && r.status < 300) { ok++; (esitiPer.mandato = esitiPer.mandato || []).push(tel.id); }
        else { riga.esito = `servizio push ${r.status}`; (esitiPer[riga.esito] = esitiPer[riga.esito] || []).push(tel.id); }
      }
      if (ok) { esito.avvisi++; riga.esito = `mandato a ${ok}`; voci.forEach((v) => daScrivere.push({ user_id: p.id, date: giorno, slot: v.chiave, telefoni: ok })); }
    } catch (e) {
      esito.errori++;
      riga.esito = 'fallito: ' + e.message;
    }
  }
  esito.morti = morti.length;
  if (dry) return esito;
  try {
    if (daScrivere.length) await rest(env, 'promemoria_inviati?on_conflict=user_id,date,slot', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(daScrivere) });
    const quando = new Date(nowTs == null ? Date.now() : nowTs).toISOString();
    for (const [es, ids] of Object.entries(esitiPer).slice(0, 3)) {   // un PATCH per esito, al massimo tre: il budget è contato
      await rest(env, `push_iscrizioni?id=${inElenco(ids)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ ultimo_invio: quando, ultimo_esito: es }) });
    }
    if (morti.length) await rest(env, `push_iscrizioni?id=${inElenco(morti)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    if (ora === 22) {   // la pulizia della sera: le righe degli avvisi più vecchie di PULIZIA_GIORNI
      const limite = new Date(Date.parse(giorno + 'T00:00:00Z') - PULIZIA_GIORNI * 86400000).toISOString().slice(0, 10);
      await rest(env, `promemoria_inviati?date=lt.${limite}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
      esito.puliti = true;
    }
  } catch (e) {
    esito.errori++;
    esito.scrittura = e.message;
  }
  return esito;
}

export async function handlePromemoria(event, env) {
  const t0 = Date.now();
  try {
    const esito = await runPromemoria(env, { nowTs: event.scheduledTime, dry: env.PROMEMORIA_DRY === '1' });
    if (esito.saltato === 'ora') return;    // 20 giri su 24 finiscono qui, in silenzio
    if (esito.saltato === 'chiavi') { console.log('[promemoria] chiavi VAPID assenti: niente avvisi'); return; }
    esito.utenti.filter((u) => u.pasto).forEach((u) => console.log(`[promemoria] ${esito.giorno} ${esito.ora}:00 utente ${u.user}: ${u.pasto} · ${u.esito}`));
    console.log(`[promemoria] ${esito.giorno} ${esito.ora}:00 fine${env.PROMEMORIA_DRY === '1' ? ' (prova, niente mandato)' : ''}: ${esito.utenti.length} utenti, ${esito.avvisi} avvisi a ${esito.telefoni} telefoni, ${esito.morti} indirizzi tolti, ${esito.rimandati} rimandati, ${esito.errori} errori, ${Date.now() - t0} ms` + (esito.scrittura ? ` · scrittura: ${esito.scrittura}` : ''));
  } catch (e) {
    console.log(`[promemoria] giro fallito: ${e.message}`);
  }
}
