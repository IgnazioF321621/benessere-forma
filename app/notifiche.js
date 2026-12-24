// ═══════════════════════════════════════════════════════════
// NOTIFICHE — i promemoria del pasto non registrato (Notifiche 170, 1 novembre 2026)
// ═══════════════════════════════════════════════════════════
// Ignazio ha scelto le ore fisse: se manca la colazione entro le 10, il pranzo entro le 15 o la cena entro
// le 22 (ora di Roma), arriva un avviso sul telefono. La regola è in shared/promemoria.js, l'avviso lo manda
// il Worker (Web Push, ogni ora alle 10, 15 e 22), qui c'è la parte del telefono:
//   - nelle Impostazioni › Cibo tre interruttori, uno per pasto, SPENTI all'inizio: ognuno li accende da sé.
//     Al primo acceso l'app chiede il permesso delle notifiche (dal tocco della persona, come vuole il
//     telefono), iscrive il telefono al servizio push con la chiave pubblica del Worker (GET /push-chiave)
//     e salva l'iscrizione in push_iscrizioni; la scelta sta in profiles.promemoria_pasti, scritta subito,
//     non al «Salva» delle Impostazioni.
//   - su iPhone le notifiche arrivano solo con l'app aggiunta alla schermata Home (iOS 16.4+): se non è
//     installata l'interruttore resta spento e la nota lo dice.
//   - a ogni apertura, se i promemoria sono accesi e il permesso c'è, l'iscrizione si riallinea in silenzio
//     (pushRiallinea: dopo un logout la riga è stata tolta, dopo un cambio di chiave il telefono si iscrive
//     di nuovo); un marcatore sul telefono (zt_push_<utente>) evita di riscrivere la stessa riga ogni volta.
//   - al logout l'iscrizione di questo telefono si toglie (pushDisiscrivi): chi entra dopo non riceve gli
//     avvisi di chi è uscito.
//   - il tocco sull'avviso apre il tab Nutrition: sw.js manda un messaggio alla pagina aperta o apre
//     ?apri=oggi, e qui si fa showPage('oggi').
// Mai la parola «errore» nei testi (Regia, 1 novembre 2026).

// Il service worker registrato, o null: MAI `navigator.serviceWorker.ready`, che senza registrazione non si
// risolve e terrebbe appeso il logout (revisione del 1 novembre 2026)
async function _swRegistrazione() {
  try {
    if(typeof navigator === 'undefined' || !navigator.serviceWorker || !navigator.serviceWorker.getRegistration) return null;
    return (await navigator.serviceWorker.getRegistration()) || null;
  } catch(e) { return null; }
}

function _pushChiave() { return 'zt_push_' + ((ST.user && ST.user.id) || 'anon'); }
function _eIphone() { try { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); } catch(e) { return false; } }
function promemoriaAccesi() { return ZTPromemoria.accesi(ST.profile || {}); }
function promemoriaAltriAccesi() { return ZTPromemoria.altriAccesi(ST.profile || {}); }   // pesata e integratori (Notifiche 180)

// Il telefono può ricevere le notifiche? { ok, motivo }: 'installa' (iPhone senza l'app sulla schermata Home),
// 'browser' (niente Web Push qui), 'bloccate' (permesso negato una volta: si riaccende dalle impostazioni del telefono)
function notifichePossibili() {
  const pushCe = typeof Notification !== 'undefined' && typeof navigator !== 'undefined' && 'serviceWorker' in navigator && navigator.serviceWorker && typeof PushManager !== 'undefined';
  if(!pushCe) return { ok:false, motivo: _eIphone() && !appInstallata() ? 'installa' : 'browser' };
  if(Notification.permission === 'denied') return { ok:false, motivo:'bloccate' };
  return { ok:true, motivo:null };
}

function _b64urlAByte(s) {
  const t = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + (t.length % 4 ? '='.repeat(4 - (t.length % 4)) : ''));
  const out = new Uint8Array(bin.length);
  for(let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function _byteAB64url(buf) {
  const b = new Uint8Array(buf); let s = '';
  for(let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// La chiave pubblica del Worker, letta una volta per apertura
let _pushChiavePubblica = null;
async function _leggiChiavePush() {
  if(_pushChiavePubblica) return _pushChiavePubblica;
  const r = await fetch(WORKER_URL + '/push-chiave');
  if(!r.ok) return null;
  const j = await r.json();
  _pushChiavePubblica = (j && typeof j.chiave === 'string' && j.chiave.length > 80) ? j.chiave : null;
  return _pushChiavePubblica;
}

// Iscrive questo telefono (o ritrova l'iscrizione che ha) e la salva in push_iscrizioni. null se non si può.
async function pushIscrivi() {
  if(!ST.user || !ST.user.id) return null;
  const chiave = await _leggiChiavePush();
  if(!chiave) return null;
  const reg = await _swRegistrazione();
  if(!reg || !reg.pushManager) return null;
  let sub = await reg.pushManager.getSubscription();
  // un'iscrizione fatta con un'altra chiave del Worker non serve più: si rifà
  if(sub && sub.options && sub.options.applicationServerKey && _byteAB64url(sub.options.applicationServerKey) !== chiave) { try { await sub.unsubscribe(); } catch(e) {} sub = null; }
  if(!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey: _b64urlAByte(chiave) });
  const j = sub.toJSON ? sub.toJSON() : sub;
  if(!j || !j.endpoint || !j.keys || !j.keys.p256dh || !j.keys.auth) return null;
  const telefono = (typeof ZTSegnala !== 'undefined' && ZTSegnala.telefonoDa) ? ZTSegnala.telefonoDa(navigator.userAgent, appInstallata()) : null;
  const riga = { user_id: ST.user.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, telefono };
  let r = await dbq('iscrivere il telefono alle notifiche', supa.from('push_iscrizioni').upsert(riga, { onConflict:'endpoint' }), { silenzioso:true });
  if(r.error && String(r.error.code) === '42501') {
    // l'indirizzo è ancora a nome di chi usava il telefono prima (è uscito senza rete): se ne prende uno nuovo
    try { await sub.unsubscribe(); } catch(e) {}
    sub = await reg.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey: _b64urlAByte(chiave) });
    const j2 = sub.toJSON ? sub.toJSON() : sub;
    riga.endpoint = j2.endpoint; riga.p256dh = j2.keys.p256dh; riga.auth = j2.keys.auth;
    r = await dbq('iscrivere il telefono alle notifiche', supa.from('push_iscrizioni').upsert(riga, { onConflict:'endpoint' }), { silenzioso:true });
  }
  if(r.error) return null;
  try { localStorage.setItem(_pushChiave(), riga.endpoint); } catch(e) {}
  return riga;
}

// Toglie l'iscrizione di questo telefono: la riga (con la sessione di chi esce) e l'iscrizione nel browser
async function pushDisiscrivi() {
  try { localStorage.removeItem(_pushChiave()); } catch(e) {}
  if(typeof navigator === 'undefined' || !navigator.serviceWorker || typeof PushManager === 'undefined') return;
  let sub = null;
  try { const reg = await _swRegistrazione(); sub = reg && reg.pushManager ? await reg.pushManager.getSubscription() : null; } catch(e) { sub = null; }
  if(!sub) return;
  if(ST.user && ST.user.id) await dbq('togliere il telefono dalle notifiche', supa.from('push_iscrizioni').delete().eq('user_id', ST.user.id).eq('endpoint', sub.endpoint), { silenzioso:true });
  try { await sub.unsubscribe(); } catch(e) {}
}

// A ogni apertura: promemoria accesi e permesso dato → l'iscrizione c'è ed è a nome di chi è dentro
async function pushRiallinea() {
  if(!ST.user || !(promemoriaAccesi().length + promemoriaAltriAccesi().length) || !notifichePossibili().ok || Notification.permission !== 'granted') return;
  try {
    const reg = await _swRegistrazione();
    if(!reg || !reg.pushManager) return;
    const sub = await reg.pushManager.getSubscription();
    let segnato = null; try { segnato = localStorage.getItem(_pushChiave()); } catch(e) {}
    if(sub && segnato === sub.endpoint) return;   // già salvata a nome di questa persona
    await pushIscrivi();
  } catch(e) {}
}

// L'interruttore di un pasto: accende (permesso + iscrizione + profilo) o spegne (profilo; con l'ultimo spento
// anche l'iscrizione). Scrive subito, non al «Salva».
let _promemoriaInCorso = false;
async function togglePromemoria(slot) {
  const altro = ZTPromemoria.ALTRI.includes(slot);   // pesata o integratori: stessa strada, colonna promemoria_altri
  if(_promemoriaInCorso || !ST.user || !ST.profile || !(altro || ZTPromemoria.pastoPer(slot))) return;
  const colonna = altro ? 'promemoria_altri' : 'promemoria_pasti', ordine = altro ? ZTPromemoria.ALTRI : ZTPromemoria.SLOT;
  _promemoriaInCorso = true;
  try {
    const accesi = altro ? promemoriaAltriAccesi() : promemoriaAccesi();
    const on = accesi.includes(slot);
    let nuovi;
    if(!on) {
      const p = notifichePossibili();
      if(!p.ok) { _setPromemoriaStato(p.motivo); return; }
      let permesso = Notification.permission;
      if(permesso !== 'granted') { try { permesso = await Notification.requestPermission(); } catch(e) { permesso = 'denied'; } }
      if(permesso !== 'granted') { _setPromemoriaStato('bloccate'); return; }
      let iscritto = null;
      try { iscritto = await pushIscrivi(); } catch(e) { iscritto = null; }
      if(!iscritto) { _setPromemoriaStato('non-iscritto'); return; }
      nuovi = ordine.filter(s => s === slot || accesi.includes(s));
    } else {
      nuovi = accesi.filter(s => s !== slot);
    }
    const valore = nuovi.length ? nuovi : null;
    const r = await dbq(on ? 'spegnere il promemoria' : 'accendere il promemoria', supa.from('profiles').update({ [colonna]: valore }).eq('id', ST.user.id));
    if(r.error) { _setPromemoriaStato(); return; }
    ST.profile[colonna] = valore;
    if(typeof saveCache === 'function') saveCache();
    if(!promemoriaAccesi().length && !promemoriaAltriAccesi().length) { try { await pushDisiscrivi(); } catch(e) {} }
    _setPromemoriaStato();
  } finally {
    _promemoriaInCorso = false;
  }
}

// Le tre righe con l'interruttore disegnato (le caselle native sono invisibili nell'app): lo stesso disegno del
// foglio della pausa (Metodo 210)
function _promemoriaRigheHTML() {
  const accesi = promemoriaAccesi().concat(promemoriaAltriAccesi());
  return ZTPromemoria.SLOT.concat(ZTPromemoria.ALTRI).map(slot => {
    // l'ora viene dalla regola, una sola
    const p = ZTPromemoria.pastoPer(slot), on = accesi.includes(slot);
    const nome = p ? p.breve : slot === 'pesata' ? 'Pesata' : 'Integratori';
    const entro = p ? 'entro le ' + p.entro : slot === 'pesata' ? 'alle ' + ZTPromemoria.ORA_PESATA : 'insieme ai pasti';
    return `<button type="button" class="prom-riga" data-slot="${slot}" role="switch" aria-checked="${on}" onclick="togglePromemoria('${slot}')" style="width:100%;display:flex;align-items:center;gap:12px;padding:10px 0;border:none;border-bottom:1px solid var(--s2);background:none;text-align:left;cursor:pointer;">
      <span style="flex:1;min-width:0;">
        <span style="display:block;font-family:var(--font-sans);font-size:15px;font-weight:700;color:var(--t1);">${nome} <span style="font-family:var(--font-mono);font-size:11px;font-weight:700;letter-spacing:.04em;color:${on ? 'var(--acc)' : 'var(--t3)'};">· ${entro.toUpperCase()}</span></span>
      </span>
      <span aria-hidden="true" style="flex-shrink:0;width:50px;height:30px;border-radius:999px;background:${on ? 'var(--acc)' : 'var(--s3)'};position:relative;transition:background .15s;">
        <span style="position:absolute;top:3px;left:${on ? '23px' : '3px'};width:24px;height:24px;border-radius:50%;background:var(--bianco);box-shadow:0 1px 3px rgba(var(--nero-rgb),.25);transition:left .15s;"></span>
      </span>
    </button>`;
  }).join('');
}

// La nota sotto gli interruttori, per `motivo`: cosa manca o cosa è successo. Senza motivo, lo stato.
function _promemoriaNota(motivo) {
  if(motivo === 'installa') return 'Su iPhone gli avvisi arrivano solo con l\'app aggiunta alla schermata Home: in Safari tocca Condividi, poi «Aggiungi alla schermata Home», e riapri l\'app da lì.';
  if(motivo === 'browser') return 'Questo browser non riceve gli avvisi: apri l\'app dal telefono, aggiunta alla schermata Home.';
  if(motivo === 'bloccate') return 'Gli avvisi sono bloccati per questa app: riaccendili nelle impostazioni del telefono (Notifiche › Zona Tracker) e riprova.';
  if(motivo === 'non-iscritto') return 'Non riesco a iscrivere questo telefono adesso: riprova fra un po\', con la rete.';
  const n = promemoriaAccesi().length + promemoriaAltriAccesi().length;
  if(!n) return 'Partono spenti. Accendi quelli che vuoi: ti arriva un avviso solo se a quell\'ora manca qualcosa. Niente avvisi nei giorni detox e con la pausa cibo.';
  return 'Accesi. L\'avviso arriva solo se a quell\'ora manca qualcosa; se lo registri prima, niente. Niente avvisi nei giorni detox e con la pausa cibo. Su un altro telefono spegni e riaccendi un pasto: così si iscrive anche lui.';
}
function _setPromemoriaStato(motivo) {
  const box = document.getElementById('set-promemoria'), nota = document.getElementById('set-prom-nota');
  if(box) box.innerHTML = _promemoriaRigheHTML();
  if(nota) nota.textContent = _promemoriaNota(motivo);
}

// Il tocco sull'avviso: sw.js manda {apri:'oggi'} alla pagina aperta, o apre la pagina con ?apri=oggi
const APRI_VALIDI = ['oggi', 'conferma', 'pesata'];
let _apriRichiesto = null;
// Dove porta il tocco: 'conferma' = Nutrition col foglio «Da confermare», 'pesata' = il foglio della pesata (Notifiche 180)
function _apriPosto(t) {
  if(typeof showPage !== 'function') return;
  if(t === 'pesata') { showPage('home'); if(typeof openWeighInSheet === 'function') openWeighInSheet(); return; }
  showPage('oggi');
  if(t === 'conferma' && typeof apriConferma === 'function') apriConferma();
}
try {
  const q = new URLSearchParams(location.search).get('apri');
  if(APRI_VALIDI.includes(q)) { _apriRichiesto = q; const u = new URL(location.href); u.searchParams.delete('apri'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
} catch(e) {}
function apriDaNotifica() {
  if(!_apriRichiesto) return;
  const t = _apriRichiesto; _apriRichiesto = null;
  setTimeout(() => _apriPosto(t), 0);
}
try {
  if(typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.addEventListener) {
    navigator.serviceWorker.addEventListener('message', (e) => { if(e.data && APRI_VALIDI.includes(e.data.apri) && ST.user) _apriPosto(e.data.apri); });
  }
} catch(e) {}

// ── Confermo su un dispositivo, si aggiorna l'altro (Notifiche 200, 24 dicembre 2026) ──
// Ignazio: «se do la risposta in un device, nell'altro in automatico deve scomparire». Apple non ammette push silenziose
// (chi non mostra un avviso perde l'iscrizione): da lontano un avviso già mostrato non si toglie. Si fa quello che si può:
//   - finché l'app è visibile e c'è qualcosa da confermare, ogni ALLINEA_OGNI_MS si guarda se un altro dispositivo ha già
//     risposto (richieste minuscole, solo oggi); se sì parte il rinfresco di sempre, e il riquadro si aggiorna
//   - a ogni rinfresco e dopo ogni conferma l'app chiude da sola i suoi avvisi ormai risolti su questo dispositivo
const ALLINEA_OGNI_MS = 60000;
function _avvisoRisolto(tag) {
  if(tag === 'pesata') return Array.isArray(ST.weightLogs) && ST.weightLogs.some(w => w.date === todayKey());
  const voci = confermaVoci(), integ = voci.some(v => v.tipo === 'integratori');
  if(tag === 'integratori') return !integ;
  if(/^pasto-/.test(tag)) return !integ && !voci.some(v => v.id === tag.slice(6));   // l'avviso del pasto può portare anche gli integratori
  return false;
}
async function chiudiAvvisiRisolti() {
  try {
    const reg = await _swRegistrazione();
    if(!reg || !reg.getNotifications) return;
    (await reg.getNotifications()).forEach(n => { if(_avvisoRisolto(n.tag || '')) n.close(); });
  } catch(e) {}
}

// Vero se una delle cose che qui aspettano ha già avuto risposta su un altro dispositivo
async function _altroveCambiato() {
  const oggi = todayKey(), uid = ST.user.id, voci = confermaVoci();
  const pesata = (ST.profile || {}).pesata_token && Array.isArray(ST.weightLogs) && !ST.weightLogs.some(w => w.date === oggi);
  const zitto = { silenzioso:true };
  const [pasti, presi, prof, pesate] = await Promise.all([
    dbq('guardare i pasti di oggi', supa.from('meals').select('slot').eq('user_id', uid).eq('date', oggi), zitto),
    dbq('guardare gli integratori di oggi', supa.from('supplements_log').select('supplement_id,supplement_name,is_extra').eq('user_id', uid).eq('date', oggi), zitto),
    dbq('guardare cosa salti oggi', supa.from('profiles').select('saltati_oggi').eq('id', uid).single(), zitto),
    pesata ? dbq('guardare la pesata di oggi', supa.from('weight_logs').select('id').eq('user_id', uid).eq('date', oggi), zitto) : { data:[] },
  ]);
  if([pasti, presi, prof, pesate].some(r => r.error || !r.data)) return false;
  const firma = (a) => a.slice().sort().join('|');
  const preso = (s) => presi.data.some(l => !l.is_extra && ((l.supplement_id && l.supplement_id === s.local_id) || l.supplement_name === s.name));
  return voci.some(v => v.tipo === 'pasto' ? pasti.data.some(m => m.slot === v.slot) : v.supps.some(preso))
    || firma(ZTPromemoria.saltatiDi(prof.data, oggi)) !== firma(saltatiOggi())
    || pesate.data.length > 0;
}
let _allineoInCorso = false;
async function allineaDispositivi() {
  if(_allineoInCorso || document.visibilityState === 'hidden' || !ST.user || !ST.profile || ST.trainSession || senzaRete() || codaInAttesa() > 0) return;
  const el = document.activeElement;
  if(el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;   // non si ridisegna sotto le dita di chi scrive
  if(!confermaVoci().length || (_conferma && _conferma.inCorso)) return;   // niente in attesa: niente da far sparire
  _allineoInCorso = true;
  try { if(await _altroveCambiato()) await refreshInBackground(); } catch(e) {} finally { _allineoInCorso = false; }
}
setInterval(allineaDispositivi, ALLINEA_OGNI_MS);
window.addEventListener('focus', allineaDispositivi);
