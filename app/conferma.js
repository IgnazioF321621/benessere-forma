// ═══════════════════════════════════════════════════════════
// DA CONFERMARE — il pasto già pronto, e la pesata che arriva da sola (Notifiche 180, 24 dicembre 2026)
// ═══════════════════════════════════════════════════════════
// Ignazio: «che non sia io a dovermi ricordare di inserire le cose». Il tocco sull'avviso (?apri=conferma) e «Registra»
// della Home aprono un foglio con quello che oggi manca fino a quest'ora, già compilato: si conferma con un tocco.
//   - colazione e spuntini: il solito, cioè lo stesso pasto almeno CONFERMA_VOLTE volte negli ultimi CONFERMA_GIORNI
//   - pranzo e cena: il piatto del piano di oggi coi suoi numeri; senza piano, il solito
//   - integratori: i gruppi con l'orario già passato
// Niente si registra da solo: un pasto non mangiato non deve finire nei numeri. «Confermo i soliti» prende solo quello
// che è davvero abitudine (soliti e integratori), mai il piatto del piano. Si salva per la strada di sempre (smartSavePasto,
// dbToggleSuppTaken): id scelto dal telefono e coda senza rete.
const CONFERMA_VOLTE = 3, CONFERMA_GIORNI = 30;
const CONFERMA_FASCE = [   // da che ora ha senso chiedere quel pasto
  { slot:'colazione', da:6 }, { slot:'snack_mattina', da:10 }, { slot:'pranzo', da:12 }, { slot:'snack_pomeriggio', da:16 }, { slot:'cena', da:19 },
];

// Il pasto pronto per quello slot, oggi: { tipo:'solito'|'piano', descrizione, kcal, ora, items } o null
function confermaProposta(slot) {
  if(slot === 'pranzo' || slot === 'cena') {
    const p = _nutrPianoDiOggi(slot);
    if(p && p.piatto && p.kcal > 0) return { tipo:'piano', descrizione:p.piatto, kcal:p.kcal, ora:p.ora,
      items:[{ name:p.piatto, quantity:1, unit:'pz', kcal:p.kcal, protein:p.protein, carbs:p.carbs, fat:p.fat, source:'manual' }] };
  }
  const dal = _giornoAccanto(todayKey(), -CONFERMA_GIORNI), giorni = {};
  Object.keys((ST.db && ST.db.days) || {}).filter(k => k >= dal && k < todayKey()).forEach(k => { giorni[k] = ST.db.days[k]; });
  const s = pastiSoliti(giorni, slot)[0];
  if(!s || s.volte < CONFERMA_VOLTE) return null;
  const ultimo = (giorni[s.ultimo].meals || []).find(m => m.slot === slot && _solitoChiave(m.description) === s.chiave) || {};
  return { tipo:'solito', descrizione:s.descrizione, kcal:s.kcal, ora:String(ultimo.time || '').slice(0, 5), items:s.items };
}
function confermaHaProposta(slot) { try { return !!confermaProposta(slot); } catch(e) { return false; } }

// Quello che oggi manca fino a quest'ora, in ordine di giornata
function confermaVoci() {
  const day = getDay(todayKey()), now = new Date(), h = now.getHours();
  const ora = String(h).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  if(day.fasting || pausaAttivaPer('cibo')) return [];
  const voci = [];
  CONFERMA_FASCE.filter(f => h >= f.da && !(day.meals || []).some(m => m.slot === f.slot)).forEach(f => {
    const info = MEAL_SLOTS.find(x => x.id === f.slot), p = confermaProposta(f.slot), spuntino = /^snack/.test(f.slot);
    if(!p && spuntino) return;   // uno spuntino che non è un'abitudine non è una cosa che manca
    let quando = (p && /^\d\d:\d\d$/.test(p.ora)) ? p.ora : info.time;
    if(quando > ora) quando = ora;
    voci.push({ id:f.slot, tipo:'pasto', slot:f.slot, titolo:info.label, icona:info.icon, proposta:p, quando, solita:!!p && p.tipo === 'solito' });
  });
  const presi = day.suppsTaken || [], saltati = rsSaltati(day), perOra = {};
  (ST.supps || []).filter(s => s.active && /^\d\d:\d\d$/.test(s.slot || '') && s.slot <= ora && !presi.includes(s.local_id) && !saltati.includes(s.local_id))
    .forEach(s => { (perOra[s.slot] = perOra[s.slot] || []).push(s); });
  Object.keys(perOra).forEach(t => voci.push({ id:'int-' + t, tipo:'integratori', titolo:'Integratori delle ' + t, icona:'🌿', supps:perOra[t], quando:t, solita:true }));
  return voci.sort((a, b) => a.quando < b.quando ? -1 : a.quando > b.quando ? 1 : 0);
}

// Il riquadro in Home e in Nutrition: c'è solo se manca qualcosa, dice cosa, e un tocco apre il foglio (24 dicembre 2026:
// prima ci si arrivava solo dall'avviso o da «Registra», e Ignazio non lo trovava)
function confermaRiquadroHTML() {
  let voci = [];
  try { voci = confermaVoci(); } catch(e) { return ''; }
  if(!voci.length) return '';
  const cosa = voci.map((v, i) => i ? v.titolo.charAt(0).toLowerCase() + v.titolo.slice(1) : v.titolo).join(', ');
  return `<button type="button" class="conf-riquadro" onclick="apriConferma()">
      <span class="conf-riquadro-n">${voci.length}</span>
      <span class="conf-riquadro-testo"><b>Da confermare</b><span>${esc(cosa)}</span></span>
      <span class="conf-riquadro-freccia">›</span>
    </button>`;
}

let _conferma = null;   // il foglio aperto: { box, chiudi, fatte:{id:titolo}, inCorso }
function apriConferma() {
  if(_conferma) return;
  if(!confermaVoci().length) { showToast('Per ora è tutto registrato', '✅'); return; }
  _csaFoglio((box, chiudi) => {
    box.classList.add('conf-foglio');
    _conferma = { box, chiudi, fatte:[], inCorso:false };
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-conf]');
      if(b) _confermaTocco(b.dataset.conf, b.dataset.id);
    });
    confermaDisegna();
  }).then(() => { _conferma = null; if(ST.page === 'home') renderHome(); });
  // Il piano della settimana può non essere ancora in memoria: quando arriva, pranzo e cena si compilano
  const sett = _pianoV4WeekStartIsoForDate(todayKey());
  if(!_pianoV4GetCachedPlanWeek(sett)) Promise.resolve(_pianoV4LoadRealPlanForWeek(sett)).then(confermaAggiorna).catch(() => {});
}
// Dati freschi mentre il foglio è aperto (rinfresco al rientro): si ridisegna, mai a metà di un salvataggio
function confermaAggiorna() { if(_conferma && !_conferma.inCorso) confermaDisegna(); }

function confermaDisegna() {
  const c = _conferma; if(!c) return;
  const voci = confermaVoci(), solite = voci.filter(v => v.solita);
  const riga = (v) => {
    const p = v.proposta;
    const cosa = v.tipo === 'integratori' ? v.supps.map(s => s.name).join(' · ') : p ? p.descrizione : 'Non ho un pasto pronto da proporti.';
    const nota = v.tipo === 'integratori' ? '' : p ? `${p.tipo === 'piano' ? 'Dal piano' : 'Il solito'} · ${fmtNum(Math.round(p.kcal))} kcal` : '';
    const tasti = v.tipo === 'integratori'
      ? `<button type="button" class="conf-altro" data-conf="scegli" data-id="${esc(v.id)}">Scegli</button><button type="button" class="conf-si" data-conf="si" data-id="${esc(v.id)}">Presi</button>`
      : p ? `<button type="button" class="conf-altro" data-conf="altro" data-id="${esc(v.id)}">Altro</button><button type="button" class="conf-si" data-conf="si" data-id="${esc(v.id)}">Confermo</button>`
          : `<button type="button" class="conf-altro" data-conf="altro" data-id="${esc(v.id)}">Scrivi cosa hai mangiato</button>`;
    return `<div class="conf-voce" data-voce="${esc(v.id)}">
      <div class="conf-testa"><span>${v.icona} ${esc(v.titolo)}</span>${nota ? `<span class="conf-nota">${esc(nota)}</span>` : ''}</div>
      <div class="conf-cosa">${esc(cosa)}</div>
      <div class="conf-tasti">${tasti}</div>
    </div>`;
  };
  c.box.innerHTML = `<h3>${voci.length ? 'Da confermare' : 'Tutto registrato'}</h3>
    ${c.fatte.map(t => `<div class="conf-fatta">✓ ${esc(t)}</div>`).join('')}
    ${voci.map(riga).join('')}
    ${solite.length > 1 ? `<button type="button" class="btn btn-primary btn-full conf-tutti" data-conf="tutti">Confermo i soliti · ${solite.length}</button>` : ''}
    <button type="button" class="btn btn-ghost btn-full" data-conf="chiudi">${voci.length ? 'Non ora' : 'Chiudi'}</button>`;
  if(c.inCorso) c.box.querySelectorAll('button').forEach(b => { b.disabled = true; });
}

async function _confermaTocco(cosa, id) {
  const c = _conferma; if(!c || c.inCorso) return;
  if(cosa === 'chiudi') { c.chiudi(null); return; }
  const voci = confermaVoci(), v = voci.find(x => x.id === id);
  if(cosa === 'scegli') { c.chiudi(null); ST.activeDay = todayKey(); showPage('oggi'); openSuppSheet(); return; }
  if(cosa === 'altro') { c.chiudi(null); if(v) _confermaAltro(v); return; }
  const da = cosa === 'tutti' ? voci.filter(x => x.solita) : v ? [v] : [];
  if(!da.length) { confermaDisegna(); return; }
  c.inCorso = true; confermaDisegna();
  try {
    for(const x of da) if(await _confermaSalva(x)) c.fatte.push(x.titolo);
  } finally {
    c.inCorso = false;
    if(_conferma === c) confermaDisegna();
  }
  if(_conferma === c && !confermaVoci().length) c.chiudi(null);
}

// «Altro»: il form di sempre, sullo slot giusto (coi soliti in fila)
function _confermaAltro(v) {
  ST.activeDay = todayKey();
  showPage('oggi');
  openMealLogForm();
  ST.logSlot = v.slot; ST.logTime = v.quando;
  renderOggi();
}

async function _confermaSalva(v) {
  const oggi = todayKey();
  if(v.tipo === 'integratori') {
    const day = getDay(oggi), da = v.supps.filter(s => !day.suppsTaken.includes(s.local_id));
    const esiti = await Promise.all(da.map(s => dbToggleSuppTaken(oggi, s.local_id, s.name, true, s.slot || '').then(() => s, () => null)));
    esiti.filter(Boolean).forEach(s => { if(!day.suppsTaken.includes(s.local_id)) day.suppsTaken.push(s.local_id); });
    if(ST.page === 'oggi') renderOggi();
    saveCache();
    return esiti.every(Boolean);
  }
  // Il pasto passa da smartSavePasto. Il form e il giorno aperti prima si rimettono com'erano: chi stava scrivendo non perde niente
  const prima = { smartForm:ST.smartForm, logSlot:ST.logSlot, logOpen:ST.logOpen, activeDay:ST.activeDay };
  const quanti = (getDay(oggi).meals || []).length;
  ST.activeDay = oggi; ST.logSlot = v.slot;
  ST.smartForm = { items: v.proposta.items.map((it, i) => _smartNormalizza({ tempId:_newItemId(), ...it, expanded:false, calculating:false, sortOrder:i })),
    freeText:'', notes:'', porzione:1, analyzing:false, editingMealId:null, editingSlot:null, editingTime:null, editingDescription:'', oraScelta:v.quando };
  try { await smartSavePasto(); }
  finally { Object.assign(ST, prima); if(ST.page === 'oggi') renderOggi(); }
  return (getDay(oggi).meals || []).length > quanti;
}

// ── La pesata che arriva da sola (Impostazioni › Salute) ──
// Fitdays scrive in Apple Salute; una pagina web non legge Salute, un'automazione di Comandi rapidi sì: alla chiusura di
// Fitdays manda il peso di oggi al Worker (POST /pesata?t=<pesata_token>, worker/src/pesata.js). Il token è un uuid scelto
// dall'app, come quello del Calendario; «Spegni» lo toglie e l'indirizzo vecchio smette di funzionare.
function urlPesata(token) { return WORKER_URL.replace(/\/+$/, '') + '/pesata?t=' + encodeURIComponent(token); }
function _setPesataAuto() {
  const box = document.getElementById('set-pesata'); if(!box) return;
  const token = (ST.profile || {}).pesata_token;
  const testo = 'font-size:12px;color:var(--t2);font-family:var(--font-sans);line-height:1.5;margin:0 0 10px;';
  if(!token) {
    box.innerHTML = `<p style="${testo}">Ti pesi, chiudi Fitdays e il peso arriva qui da solo, passando da Apple Salute. Si prepara una volta sull'iPhone.</p>
      <button type="button" class="btn btn-primary btn-sm" id="set-pesata-attiva" onclick="attivaPesataAuto()">Attiva</button>`;
    return;
  }
  box.innerHTML = `<p style="${testo}">Attiva. Prepara il comando sull'iPhone, una volta sola:</p>
    <ol style="${testo}padding-left:18px;">
      <li>In Fitdays accendi la sincronizzazione con Apple Salute.</li>
      <li>In Comandi rapidi tocca +, poi Cerca, Automazioni, App. Imposta «Quando l'app Fitdays è Chiusa». Dalla freccetta accendi «Abilitato» e spegni «Avvisa».</li>
      <li>Aggiungi «Trova campioni di dati sanitari» e consenti l'accesso. Tipo è Peso, Data di inizio è oggi, Unità kg. Ordina per Data di inizio, Più recenti prima, Limite 1.</li>
      <li>Aggiungi «Ottieni contenuti dell'URL» e incolla l'indirizzo. Metodo POST, Corpo della richiesta JSON, nuovo campo Testo: chiave <b>peso</b>, valore «Campioni di dati sanitari».</li>
    </ol>
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" class="btn btn-primary btn-sm" id="set-pesata-copia" onclick="copiaPesataAuto()">Copia l'indirizzo</button>
      <button type="button" class="btn btn-ghost btn-sm" onclick="spegniPesataAuto()">Spegni</button>
    </div>
    <div style="font-size:10px;color:var(--t3);font-family:var(--font-mono);margin-top:6px;line-height:1.5;">L'indirizzo è personale: non darlo a nessuno. Se oggi hai già una pesata, resta quella.</div>`;
}
async function _scriviTokenPesata(token) {
  const r = await dbq('salvare la pesata automatica', supa.from('profiles').update({ pesata_token: token }).eq('id', ST.user.id), { silenzioso:true });
  if(r.error) { showToast('Non riesco a salvarlo adesso: riprova più tardi', '⚠️', 5500); return false; }
  ST.profile.pesata_token = token;
  saveCache(); _setPesataAuto();
  return true;
}
async function attivaPesataAuto() {
  const token = _tokenCalendario();
  if(!token || !ST.user || !ST.profile) return;
  await _scriviTokenPesata(token);
}
async function copiaPesataAuto() {
  const url = urlPesata(ST.profile.pesata_token);
  try { await navigator.clipboard.writeText(url); showToast('Indirizzo copiato', '📋'); }
  catch(e) { await chiediTesto('Copia questo indirizzo', { valore:url }); }
}
async function spegniPesataAuto() {
  if(!await chiediConferma('Il comando sull\'iPhone smette di funzionare. Le pesate già arrivate restano.', { titolo:'Spegnere la pesata automatica?', ok:'Spegni', annulla:'Lascia così' })) return;
  await _scriviTokenPesata(null);
}
