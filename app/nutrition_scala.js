// ═══════════════════════════════════════════════════════════
// NUTRITION — le quattro schede nella veste «verde unico» (25 dicembre 2026, disegno approvato da Ignazio)
// ═══════════════════════════════════════════════════════════
// Un cerchio solo per scheda, coi suoi dati: Oggi = le calorie che restano · Integratori = i presi di oggi · Analisi = i giorni in
// zona · Piano = i giorni pronti. Il corallo è solo del pasto che conta adesso.
// Qui solo disegno e scelte di ordine: i numeri vengono dalle funzioni di sempre di app/nutrition.js, che con la veste accesa chiama
// queste; i pezzi in comune (cerchio, righe, «Adesso», rinvii) stanno in app/home_scala.js. L'aspetto è in app/stile.css, classi ns-.

const _NS_MESI = ['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const _nsVeste = () => document.documentElement.classList.contains('v5');
const _nsMinuscola = (t) => String(t || '').charAt(0).toLowerCase() + String(t || '').slice(1);
const _nsElenco = (v) => v.length < 2 ? v.join('') : v.slice(0, -1).join(', ') + ' e ' + v[v.length - 1];
const _nsDi = (k) => new Date(k + 'T12:00:00');
const _nsArticolo = (slot) => slot === 'pranzo' ? 'il' : /^snack_m/.test(slot) ? 'lo' : 'la';
const _nsPiu = (n, uno, tanti) => `${fmtNum(n)} ${n === 1 ? uno : tanti}`;

function _nsTesta(attiva){
  const schede = [['oggi', 'Oggi'], ['integratori', 'Integratori'], ['analisi', 'Analisi'], ['ricette', 'Ricette'], ['piano', 'Piano']];
  return `<header class="ns-testa"><h1>Nutrition</h1><nav class="ns-schede" aria-label="Schede di Nutrition">${schede.map(([id, n]) =>
    `<button class="${id === attiva ? 'on' : ''}"${id === attiva ? ' aria-current="page"' : ''} onclick="showPage('${id}')">${n}</button>`).join('')}</nav></header>`;
}
// sx e dx: le due colonne sullo schermo largo; sul telefono i blocchi si mettono in fila col loro ordine (ns-1, ns-2…)
function _nsPagina(attiva, sopra, sx, dx, fuori){
  return `<div class="hs ns">${_nsTesta(attiva)}${sopra || ''}<div class="ns-cor"><div class="ns-sx">${sx}</div><div class="ns-dx">${dx}</div></div>${versionFooter()}</div>${fuori || ''}`;
}

// ── Il cerchio grande: testi a sinistra, frecce in basso ──
// Il pelo dell'acqua non deve tagliare il numero: se passa di lì, il testo si sposta appena sopra o appena sotto
function _nsCerchio(id, bande, numero, sotto, px){
  const R = 131, q = bande.reduce((m, b) => Math.max(m, b.q), 0), L = 2 * R * (1 - Math.min(1, q)), n = px || 54, alto = n + 44;
  let top = 84;
  if(q > 0 && L > top - 6 && L < top + alto) top = L - alto - 6 >= 26 ? L - alto - 6 : L + 12;
  return `<div class="ns-cerchio"><svg viewBox="0 0 262 262" aria-hidden="true"><defs><pattern id="ns-righe-${id}" width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect class="hs-r1" width="15" height="15"/><rect class="hs-r2" width="5" height="15"/></pattern></defs>${_hsCerchio(id, R, R, R - 2, bande.map(b => ({ q: b.q, cl: b.cl })), 'hs-b-ci')}</svg>
    ${_hsTesti(R, R, R, q, [[top, _hsNum(n, numero)], [top + n * .9 + 6, sotto]])}</div>`;
}
function _nsHero(cerchio, lato, frecce){
  return `<div class="ns-hero ns-1">${cerchio}<div class="ns-lato">${lato.filter(Boolean).map(([t, s]) => `<p>${t ? `<b>${t}</b>` : ''}${s || ''}</p>`).join('')}</div>${frecce ? `<div class="ns-frecce">
    <button onclick="${frecce.prima}" aria-label="${frecce.nome} prima"${frecce.noPrima ? ' disabled' : ''}>‹</button><button onclick="${frecce.dopo}" aria-label="${frecce.nome} dopo"${frecce.noDopo ? ' disabled' : ''}>›</button></div>` : ''}</div>`;
}
function _nsSezione(classe, titolo, sotto, dentro, destra){
  return `<section class="ns-sez ${classe}"><div class="ns-sez-testa"><h2>${titolo}</h2>${destra || ''}</div>${sotto ? `<p class="ns-sotto">${sotto}</p>` : ''}${dentro}</section>`;
}

// ═══ OGGI ═══
// Adesso: il pasto o gli integratori che mancano fino a quest'ora; se non manca niente, il prossimo pasto, senza corallo
function _nsAdesso(voci, cons, target, futuri){
  const rinviate = _hsRinviate(), v = _hsPrimaVoce(voci, rinviate);
  if(v && v.tipo === 'integratori') return _hsAdessoIntegratori(v);
  if(v){
    const p = v.proposta, nome = v.titolo;
    const altri = [['Più tardi', `homeRinvia('pasto:${v.slot}')`], ['Salta', `homeSalta('${v.slot}')`]], restano = target.kcal - cons.kcal;
    if(!p) return { tipo: nome, titolo: `${nome} da registrare`, perche: restano > 0 ? `Ti restano ${fmtNum(restano)} kcal per oggi.` : 'Così i numeri di oggi restano giusti.', tasto: 'Registra', fai: `prossimaAzioneVai('pasto', '${v.slot}')`, voce: v.slot, altri };
    const dopo = restano - p.kcal, chi = futuri.map(f => _nsMinuscola(f.nome));
    return { tipo: nome, titolo: p.descrizione, kcal: p.kcal, items: p.items, voce: v.slot, tasto: `Conferma ${_nsArticolo(v.slot)} ${nome.toLowerCase()}`, fai: `homeConferma('${v.slot}')`,
      perche: `${fmtNum(p.kcal)} kcal. ${dopo >= 0 ? `Te ne restano ${fmtNum(dopo)}${chi.length ? ` per ${_nsElenco(chi)}` : ''}.` : `Così vai ${fmtNum(-dopo)} oltre l'obiettivo.`}`,
      altri: [['Cambia', `homeCambia('${v.slot}')`]].concat(altri) };
  }
  const f = futuri[0];
  if(f) return { calmo: true, tipo: '', titolo: 'Per ora è tutto registrato', perche: `Il prossimo è ${_nsArticolo(f.slot)} ${_nsMinuscola(f.nome)}, alle ${f.ora}: ${f.desc}.`, altri: [] };
  return { calmo: true, tipo: '', titolo: rinviate.length ? 'Niente adesso' : 'Per oggi è tutto registrato', perche: rinviate.length ? 'Quello che hai rimandato è nella giornata, qui sotto.' : '', altri: [] };
}
function _nsAdessoHTML(a){
  if(a.calmo) return `<div class="ns-calma"><b>${esc(a.titolo)}</b>${a.perche ? `<p>${esc(a.perche)}</p>` : ''}</div>`;
  const fermo = _hsInCorso ? ' disabled' : '';
  return `<section class="hs-adesso ns-adesso" aria-label="Adesso"><div class="ns-ades-testo"><p class="ns-ora-qui"><b>Adesso</b>${esc(a.tipo)}</p><h2>${esc(a.titolo)}</h2><p>${esc(a.perche)}</p></div>
    <div class="hs-tasti"><button class="hs-vai" onclick="${a.fai}"${fermo}>${_hsInCorso && _hsInCorso === a.voce ? 'Un momento…' : esc(a.tasto)}</button><div class="hs-altri">${a.altri.map(([t, f]) => `<button onclick="${f}"${fermo}>${t}</button>`).join('')}</div></div></section>`;
}

// ── Che cosa manca: carboidrati, proteine, grassi ──
const _NS_MACRO = [['carbs', 'Carboidrati', 'pCarbo', 'pC'], ['protein', 'Proteine', 'pProt', 'pP'], ['fat', 'Grassi', 'pFat', 'pF']];
function _nsFraseZona(cons, target, oggi){
  const stato = ZTNutrizione.statoZona(cons, target), q = ZTNutrizione.percentualiMacro(cons);
  if(stato === 'unset') return oggi ? 'Dal primo pasto ti dico anche se sei in zona.' : 'Troppo poco per dire se era in zona.';
  if(stato === 'in') return `<b>${oggi ? 'Sei' : 'Eri'} in zona:</b> ${q.pC}, ${q.pP} e ${q.pF} per cento.`;
  const [, nome, obj, chi] = _NS_MACRO.slice().sort((a, b) => Math.abs(q[b[3]] - target[b[2]]) - Math.abs(q[a[3]] - target[a[2]]))[0];
  return `<b>${oggi ? 'Per ora ' : ''}${stato === 'near' ? (oggi ? 'quasi in zona' : 'Quasi in zona') : oggi ? 'fuori zona' : 'Fuori zona'}:</b> ${nome === 'Proteine' ? 'le' : 'i'} ${nome.toLowerCase()} ${oggi ? 'sono' : 'erano'} il ${q[chi]}%, l'obiettivo è ${target[obj]}%.`;
}
function _nsMacro(cons, target, adesso, oggi){
  const piu = (k) => (adesso.items || []).reduce((t, x) => t + (Number(x[k]) || 0), 0);
  const righe = _NS_MACRO.map(([k, nome]) => {
    const T = Number(target[k]) || 0, a = Number(cons[k]) || 0, p = piu(k), max = Math.max(T, a + p, 1), manca = Math.round(T) - Math.round(a);
    const dx = !T ? `${fmtNum(a)} g` : manca >= 0 ? `${oggi ? 'restano' : 'mancavano'} <b>${fmtNum(manca)} g</b> su ${fmtNum(T)}` : `<b>${fmtNum(-manca)} g oltre</b> su ${fmtNum(T)}`;
    return `<div class="ns-mr"><span>${nome}</span><em>${dx}</em><div class="ns-barra"><i style="width:${(a / max * 100).toFixed(1)}%"></i>${p > 0 ? `<i class="ns-striscia" style="width:${(p / max * 100).toFixed(1)}%"></i>` : ''}${T && a + p > T ? `<s style="left:${(T / max * 100).toFixed(1)}%"></s>` : ''}</div></div>`;
  }).join('');
  return _nsSezione('ns-3', oggi ? 'Che cosa manca' : 'Com\'è andata', adesso.items ? `A righe, quello che aggiunge ${_nsArticolo(adesso.voce)} ${esc(_nsMinuscola(adesso.tipo))}` : '', `<div class="ns-macro">${righe}</div><p class="ns-zona">${_nsFraseZona(cons, target, oggi)}</p>`);
}

// ── La giornata: una linea del tempo, il cerchio grande quanto le calorie ──
const _nsDiametro = (kcal) => Math.max(12, Math.min(66, Math.round(Math.sqrt(Math.max(0, kcal || 0)) * 2.05)));
// I pasti che il piano o le abitudini prevedono e che nel giorno aperto non ci sono: { slot, ora, nome, desc, kcal, idx, mancava }
function _nsPrevisti(day, voci, oggi){
  ST._plannedRows = [];
  if(day.fasting || (oggi && pausaAttivaPer('cibo'))) return [];
  const saltati = oggi ? saltatiOggi() : [], piano = getTodayPianoMeals() || {};
  return CONFERMA_FASCE.filter(f => !saltati.includes('pasto:' + f.slot) && !(day.meals || []).some(m => m.slot === f.slot)).map(f => {
    const info = MEAL_SLOTS.find(x => x.id === f.slot), p = oggi ? confermaProposta(f.slot) : null, pi = piano[f.slot], v = voci.find(x => x.id === f.slot);
    if(!p && !pi && !v) return null;
    const desc = p ? p.descrizione : pi ? pi.piatto : '', ora = (v && v.quando) || (p && _hsMin(p.ora)) || info.time;
    ST._plannedRows.push({ slot: f.slot, time: ora, descrizione: p ? (p.ingredienti || p.descrizione) : pi ? (pi.ingredienti || pi.piatto) : '' });
    return { slot: f.slot, ora, nome: info.label, desc, kcal: p ? p.kcal : pi ? pi.kcal : null, idx: ST._plannedRows.length - 1, mancava: !!v, pronta: !!p };
  }).filter(Boolean);
}
function _nsRiga(ora, tondo, testo, tocco, destra, sotto, classe){
  const dentro = `<b>${esc(testo[0])}</b>${testo[1] ? `<small>${esc(testo[1])}</small>` : ''}`;
  return `<div class="ns-g ${classe || ''}"><span class="ns-ora">${esc(ora)}</span>${tondo}${tocco ? `<button class="ns-testo" onclick="${tocco}">${dentro}</button>` : `<div class="ns-testo">${dentro}</div>`}${destra || ''}</div>${sotto || ''}`;
}
const _nsTondo = (cl, d) => `<i class="ns-d ${cl}" style="--d:${d}px"></i>`;
const _nsKcal = (n) => n != null ? `<span class="ns-k">${fmtNum(n)}<small>kcal</small></span>` : '';
function nsApri(chiave){ ST.nsAperto = ST.nsAperto === chiave ? null : chiave; renderOggi(); }

// Il dettaglio di un gruppo di integratori: uno a uno, la dose, l'orario e «Togli» (le stesse scritture di prima)
function _nsDettaglioSupp(ora, supps, presi){
  const oggi = ST.activeDay === todayKey(), saltati = oggi ? rsSaltati(getDay(ST.activeDay)) : [];
  const orari = [...new Set(ST.supps.filter(x => x.active).map(x => x.slot).concat(supps.map(s => s.slot)))].filter(Boolean).sort();
  const righe = supps.map(s => {
    const on = presi.includes(s.local_id), via = !on && saltati.includes(s.local_id), giorni = _suppDaysLeft(s);
    const nota = [via ? 'saltato oggi' : '', s.kcal ? `${fmtNum(s.kcal)} kcal` : '', Number(s.protein) > 0 ? `${_hsArr(s.protein)} g di proteine` : '', !s.active ? 'sospeso' : '', giorni === 0 ? 'finito' : giorni != null && giorni <= 7 ? `ne resta per ${_nsPiu(giorni, 'giorno', 'giorni')}` : ''].filter(Boolean).join(', ');
    return `<div class="ns-supp"><button class="ns-spunta${on ? ' on' : ''}" role="checkbox" aria-checked="${on}" aria-label="${esc(s.name)}" onclick="nsSpunta('${s.local_id}')">${on ? '✓' : ''}</button>
      <span class="ns-supp-nome"><b>${esc(s.name)}</b>${nota ? `<small>${esc(nota)}</small>` : ''}</span>
      <label>Dose<input type="number" value="${parseFloat(s.dose_die) || 1}" step="0.5" min="0.5" onchange="liveDoseUpdateOggi('${s.local_id}',+this.value);saveOggiSuppDose('${s.local_id}',+this.value);renderOggi()"></label>
      <label>Ora<select onchange="setSuppSlotOggi('${s.local_id}',this.value)">${orari.map(o => `<option${o === s.slot ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>${oggi && s.active && !on ? `<button class="hs-link ns-salta" aria-label="${via ? 'Rimetti' : 'Salta'} ${esc(s.name)}" onclick="nsSalta('${s.local_id}', ${!via})">${via ? 'Rimetti' : 'Salta'}</button>` : ''}</div>`;
  }).join('');
  return `<div class="ns-aperto">${righe}<div class="ns-aperto-fine"><label>${supps.length > 1 ? 'Sposta tutti alle' : 'Sposta alle'}<input type="time" value="${esc(ora)}" onchange="updateSuppSlotTime('${esc(ora)}',this.value,'${supps.map(s => s.local_id).join(',')}')"></label>
    ${supps.some(s => presi.includes(s.local_id)) ? `<button class="hs-link" onclick="deleteSuppGroup('${esc(ora)}')">Togli dal giorno</button>` : ''}</div></div>`;
}
function nsSpunta(id){ const s = ST.supps.find(x => x.local_id === id); if(!s) return; rsImpostaSaltato(getDay(ST.activeDay), id, false); return toggleSuppTaken(id, s.name); }
// «Salta» solo per oggi, un integratore alla volta: la stessa scrittura del foglio «Da confermare»; si rimette da qui o da «Saltato oggi»
async function nsSalta(id, si){ if(await saltaOggi(['int:' + id], si) && si) showToast('Saltato per oggi', '👌'); chiudiAvvisiRisolti(); renderOggi(); }
// «Presi»: tutti quelli del gruppo che mancano, sul giorno aperto
async function nsPresi(ids){
  const day = getDay(ST.activeDay), da = ids.split(',').map(id => ST.supps.find(s => s.local_id === id)).filter(s => s && !day.suppsTaken.includes(s.local_id));
  da.forEach(s => day.suppsTaken.push(s.local_id));
  renderOggi();
  await Promise.all(da.map(s => dbToggleSuppTaken(day.key || ST.activeDay, s.local_id, s.name, true, s.slot || '')));
  renderOggi(); saveCache(); chiudiAvvisiRisolti();
}
// Le righe registrate a mano di un prodotto che non è più nella libreria: dose e «Togli»
function nsTogliRiga(i){ const l = (getDay(ST.activeDay).rawSuppLogs || [])[i]; if(l) return deleteSuppLog(l.name, l.time); }
function nsDoseRiga(i, v){ const l = (getDay(ST.activeDay).rawSuppLogs || [])[i]; if(l){ updateExtraLogDose(extraLogKey(l.name, l.time), v); renderOggi(); } }
function nsTogliExtra(id){ const x = (ST.extras || []).find(e => String(e.id) === String(id)); if(x) confirmDeleteExtraFromTimeline(x.id, x.name); }

function _nsPasto(m){
  const id = m.id || m.local_id, info = MEAL_SLOTS.find(s => s.id === m.slot) || MEAL_SLOTS[0], f = ST.smartForm;
  if(f && f.editingMealId && f.editingMealId === id) return `<div class="ns-modifica">${mealCardHTML(m)}</div>`;   // in modifica la card di sempre
  const items = m.items || [], sotto = m.description || (items.length ? _nsPiu(items.length, 'ingrediente', 'ingredienti') : 'Pasto intero, senza ingredienti');
  const riga = _nsRiga(_hsMin(m.time), _nsTondo('', _nsDiametro(m.kcal)), [info.label, sotto], `smartOpenEdit('${ST.activeDay}','${id}')`, _nsKcal(m.kcal), '', 'ns-registrato');
  return `<div class="swipe-wrap" id="sw-${id}"><button class="swipe-delete-btn" tabindex="-1" onclick="chiediEliminaPasto('${ST.activeDay}','${id}')">Elimina</button><div class="swipe-inner" id="si-${id}" ontouchstart="swipeStart(event,'${id}')" ontouchmove="swipeMove(event,'${id}')" ontouchend="swipeEnd(event,'${id}')">${riga}</div></div>`;
}
function _nsGiornata(day, voci, previsti, adesso, oggi){
  const presi = day.suppsTaken || [], saltati = rsSaltati(day), adessoOra = _hsOra(), ev = [];
  const fra = (min) => { const d = _hsMinutoOra() + min; return String(Math.min(23, Math.floor(d / 60))).padStart(2, '0') + ':' + String(d % 60).padStart(2, '0'); }, vicino = fra(60);
  if(!day.fasting) (day.meals || []).forEach(m => ev.push([_hsMin(m.time) || (MEAL_SLOTS.find(s => s.id === m.slot) || {}).time || '00:00', _nsPasto(m)]));
  previsti.forEach(p => {
    const ora = adesso.voce === p.slot, tocco = `openLogFromPlanned(${p.idx})`;
    const dx = ora ? _nsKcal(p.kcal) : p.mancava ? _hsBtn(p.pronta ? 'Confermo' : 'Registra', p.pronta ? `homeConferma('${p.slot}')` : tocco) : !oggi ? _hsBtn('Registra', tocco) : _nsKcal(p.kcal);
    ev.push([ora ? adessoOra : p.ora, _nsRiga(ora ? adessoOra : p.ora, _nsTondo(ora ? 'ns-ades' : 'ns-poi', _nsDiametro(p.kcal)), [p.nome, p.desc || 'da registrare'], tocco, dx, '', ora ? 'ns-qui' : '')]);
  });
  // gli integratori: un gruppo per orario (gli Shake hanno il loro delle 06:30, come sempre)
  const gruppi = {};
  suppsDelGiorno(day).forEach(s => { const o = s.grp === 'Shake Mami' ? '06:30' : s.slot || ''; (gruppi[o] = gruppi[o] || []).push(s); });
  Object.keys(gruppi).forEach(o => {
    const ss = gruppi[o], n = ss.filter(s => presi.includes(s.local_id)).length, vivi = ss.filter(s => !presi.includes(s.local_id) && !saltati.includes(s.local_id));
    if(!n && (!oggi || !vivi.length)) return;
    const stato = !vivi.length ? (ss.length === 1 ? 'preso' : n === ss.length ? 'presi' : `${n} presi, gli altri saltati`) : n ? `${n} su ${ss.length} presi` : 'da prendere';
    const tasto = vivi.length && (!oggi || o <= vicino) ? _hsBtn(vivi.length === 1 ? 'Preso' : 'Presi', `nsPresi('${vivi.map(s => s.local_id).join(',')}')`) : '';
    const k = 'int-' + o;
    ev.push([o || '00:00', _nsRiga(o, _nsTondo('ns-punto' + (vivi.length ? ' ns-poi' : ''), 14), [ss.map(s => s.name).join(', '), stato], `nsApri('${esc(k)}')`, tasto, ST.nsAperto === k ? _nsDettaglioSupp(o, ss, presi) : '')]);
  });
  (day.rawSuppLogs || []).forEach((l, i) => {
    if(_logCoperto(l, presi)) return;
    const s = _suppDelLog(l), c = (ST.catalog || []).find(x => x.nome === l.name) || {}, dose = l.dose || parseFloat(s && s.dose_die) || 1, k = 'riga-' + i;
    const kcal = Math.round((Number((s && s.kcal) != null ? s.kcal : c.kcal) || 0) * dose / (parseFloat(s && s.dose_die) || 1));
    ev.push([_hsMin(l.time) || '00:00', _nsRiga(_hsMin(l.time), _nsTondo('ns-punto', 14), [l.name, 'extra, preso'], `nsApri('${k}')`, kcal ? _nsKcal(kcal) : '', ST.nsAperto === k
      ? `<div class="ns-aperto"><div class="ns-aperto-fine"><label>Dose<input type="number" value="${dose}" step="0.5" min="0.5" onchange="nsDoseRiga(${i},+this.value)"></label><button class="hs-link" onclick="nsTogliRiga(${i})">Togli dal giorno</button></div></div>` : '')]);
  });
  (ST.extras || []).filter(x => x.date === ST.activeDay).forEach(x => ev.push([_hsMin(x.slot) || '00:00',
    _nsRiga(_hsMin(x.slot), _nsTondo('ns-punto', 14), [x.name, `extra, ${String(x.dose).replace('.', ',')} ${x.dose_unit || 'cps'}`], `nsTogliExtra('${esc(x.id)}')`, Math.round(x.kcal || 0) ? _nsKcal(x.kcal) : '')]));
  ev.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  const saltate = oggi ? _confermaSaltate() : [];
  const rimetti = saltate.length ? _hsRiga('Saltato oggi', saltate.map(x => x.titolo).join(', '), _hsBtn('Rimetti', saltate.length === 1 ? `homeRimetti('${esc(saltate[0].chiave)}')` : 'apriConferma()')) : '';
  const vuoto = `<p class="ns-vuoto">${day.fasting ? 'Nessun integratore da prendere.' : oggi ? 'Ancora niente. Tocca «+ Pasto» e scrivi che cosa hai mangiato: ai numeri penso io.' : 'In questo giorno non c\'è niente. Puoi ancora aggiungere quello che manca.'}</p>`;
  const pasti = (day.meals || []).length ? 'Più grande il cerchio, più calorie. Tocca un pasto per cambiarlo.' : '';
  return _nsSezione('ns-4', 'La giornata', ev.length ? pasti : '', (ev.length ? `<div class="ns-gior">${ev.map(x => x[1]).join('')}</div>` : vuoto) + rimetti,
    voci.length > 1 ? `<button class="hs-link" onclick="apriConferma()">${voci.length} da confermare</button>` : '');
}

// ── Pirsi: che cosa mangio al prossimo pasto ──
function _nsConsiglio(){
  const s = MEAL_SLOTS.find(x => x.id === ST.nextSlot) || {}, domani = ST.nextSlotIsTomorrow && !ST.nextSlotUserOverride;
  const domanda = ST.activeDay !== todayKey() ? 'Un consiglio su questa giornata' : `Che cosa mangio a ${String(s.label || 'pasto').toLowerCase()}${domani ? ' domani' : ''}?`;
  const riga = _hsRiga(domanda, `${COACH_NAME} guarda la giornata e riequilibra`, `<button class="hs-btn" onclick="fetchAdvice()"${ST.advLoading ? ' disabled' : ''}>${ST.advLoading ? 'Ci pensa…' : ST.advice ? 'Un altro' : 'Chiedi'}</button>`);
  return `<section class="ns-sez ns-5 ns-consiglio">${riga}${ST.advice ? `<p class="ns-risposta">${esc(ST.advice)}</p>${ST.adviceOk && !ST.advLoading ? _hsBtn('Registra questo', 'registraConsiglio()') : ''}` : ''}</section>`;
}

function nutritionOggiHTML(day, cons, primoGiorno, modulo, perfetto){
  const oggi = ST.activeDay === todayKey(), target = ST.TARGET || { kcal: 2000, protein: 150, carbs: 200, fat: 67 }, d = _nsDi(ST.activeDay), T = Math.max(1, target.kcal);
  let voci = []; if(oggi) try { voci = confermaVoci(); } catch(e){}
  const previsti = _nsPrevisti(day, voci, oggi), pausa = oggi && !day.fasting && pausaAttivaPer('cibo');
  const adesso = oggi && !day.fasting && !pausa ? _nsAdesso(voci, cons, target, previsti.filter(p => !p.mancava)) : { calmo: true };
  const restano = Math.round(T) - Math.round(cons.kcal), q = Math.min(1, cons.kcal / T), qn = adesso.kcal ? Math.min(1, (cons.kcal + adesso.kcal) / T) : 0;
  const cerchio = day.fasting ? _nsCerchio('nk', [], 'Digiuno', 'oggi non si conta', 44)
    : _nsCerchio('nk', [{ q: qn, cl: 'ns-p-ora' }, { q, cl: 'hs-p-ci' }], fmtNum(oggi ? Math.abs(restano) : cons.kcal), !oggi ? 'kcal mangiate' : restano < 0 ? 'kcal oltre l\'obiettivo' : 'kcal che restano oggi');
  const ieri = oggi ? _hsFinoA(_giornoAccanto(ST.activeDay, -1), _hsOra(), 'kcal') : null;
  const confronto = oggi ? (ieri != null ? `ieri a quest'ora ${fmtNum(ieri)}` : 'ieri niente registrato') : `obiettivo ${fmtNum(T)}, ${restano === 0 ? 'centrato' : `${fmtNum(Math.abs(restano))} ${restano > 0 ? 'in meno' : 'in più'}`}`;
  const n = (day.meals || []).length;
  const lato = [[`${_HS_GIORNI[d.getDay()]} ${d.getDate()}${oggi ? '' : ' ' + _NS_MESI[d.getMonth()].slice(0, 3)}`, day.fasting ? 'acqua, tè e caffè senza zucchero' : confronto],
    day.fasting ? null : oggi ? [fmtNum(cons.kcal), `mangiate su ${fmtNum(T)}`] : [fmtNum(n), n === 1 ? 'pasto registrato' : 'pasti registrati']];
  const frecce = { nome: 'Il giorno', prima: 'navDay(-1)', dopo: 'navDay(1)', noPrima: ST.activeDay <= primoGiorno && ST.storicoCompleto, noDopo: oggi };
  const avvisi = (perfetto ? `<p class="ns-perfetto"><b>🏆 Giorno perfetto.</b> In zona e con le calorie giuste.</p>` : '') + (pausa ? '<p class="ns-calma"><b>Il cibo è in pausa</b>Oggi non ti chiedo i pasti, ma puoi sempre registrarli.</p>' : '');
  const tasti = ST.logOpen && !day.fasting ? `<div class="ns-modulo">${modulo}</div>` : `<div id="registra-pasto-form" class="hs-scorciatoie">${day.fasting ? '' : `<button onclick="${MEAL_SLOTS.some(x => x.id === adesso.voce) ? `ST.logSlot='${adesso.voce}';` : ''}openMealLogForm()">+ Pasto</button>`}<button onclick="openSuppSheet()">+ Integratori</button></div>`;
  const digiuno = day.fasting ? _hsRiga('Giorno detox', oggi ? 'Oggi niente pasti' : 'Quel giorno niente pasti', _hsBtn('Togli', 'toggleFasting()')) : '';
  return _nsPagina('oggi', '', _nsHero(cerchio, lato, frecce) + (day.fasting ? '' : _nsMacro(cons, target, adesso, oggi)),
    `<div class="ns-2">${avvisi}${oggi && !day.fasting && !pausa ? _nsAdessoHTML(adesso) : ''}${digiuno}${tasti}${renderWeightReminderBannerOggi()}</div>${_nsGiornata(day, voci, previsti, adesso, oggi)}${day.fasting ? '' : _nsConsiglio()}`, _extraEliminaHTML());
}

// ═══ INTEGRATORI ═══
function nsSegnaIntegratori(){
  if(ST.activeDay !== todayKey()){ ST.activeDay = todayKey(); ST.advice = ''; loadExtras(ST.activeDay).catch(e => console.warn('nsSegnaIntegratori loadExtras:', e)); }
  openSuppSheet();
}
function nutritionIntegratoriHTML(pacchetti, singoli){
  const day = getDay(todayKey()), presi = day.suppsTaken || [], saltati = rsSaltati(day), attivi = (ST.supps || []).filter(s => s.active && !saltati.includes(s.local_id));
  const fatti = attivi.filter(s => presi.includes(s.local_id)).length, mancano = attivi.filter(s => !presi.includes(s.local_id)).sort((a, b) => (a.slot || '') < (b.slot || '') ? -1 : 1), ora = _hsOra();
  const nomi = (o) => _nsElenco(mancano.filter(s => s.slot === o).map(s => s.name)), passati = mancano.filter(s => s.slot && s.slot <= ora), poi = mancano.find(s => s.slot && s.slot > ora);
  const lato = !attivi.length ? [['Nessuno', 'aggiungi i tuoi qui sotto']] : !mancano.length ? [['Tutto preso', 'per oggi hai finito']]
    : [passati.length ? [passati[0].slot, `da segnare: ${esc(nomi(passati[0].slot))}`] : null, poi ? [poi.slot, `i prossimi: ${esc(nomi(poi.slot))}`] : null];
  const cerchio = _nsCerchio('ni', [{ q: attivi.length ? fatti / attivi.length : 0, cl: 'hs-p-ci' }], attivi.length ? `${fatti} su ${attivi.length}` : '0', 'presi oggi', 48);
  const freccia = '<span class="ns-freccia" aria-hidden="true">›</span>';
  const pk = pacchetti.map(p => {
    const v = (p.items || []).map(i => i.supplement).filter(Boolean), sosp = v.filter(s => !s.active).length, nomiP = v.filter(s => s.active).map(s => s.name);
    const finisce = v.filter(s => { const g = _suppDaysLeft(s); return g !== null && g <= 7; }).map(s => s.name);
    const sotto = [[_hsMin(p.time), _nsElenco(nomiP) || 'vuoto'].filter(Boolean).join(', '), sosp ? _nsPiu(sosp, 'sospeso', 'sospesi') : '', finisce.length ? `sta finendo: ${_nsElenco(finisce)}` : ''].filter(Boolean).join('. ');
    return _hsRiga(p.name || 'Pacchetto', sotto, freccia, `openPackageEditor('${esc(p.id)}')`);
  }).join('');
  const riga = (s) => _hsRiga(s.name, [_hsMin(s.slot) || 'senza orario', s.active ? '' : 'sospeso'].filter(Boolean).join(', '), freccia, `openExtraEditor('${esc(s.local_id)}')`);
  const vivi = singoli.filter(s => s.active), fermi = singoli.filter(s => !s.active);
  return _nsPagina('integratori', '', _nsHero(cerchio, lato) + (attivi.length ? `<div class="hs-scorciatoie ns-2"><button onclick="nsSegnaIntegratori()">Segna i presi di oggi</button></div>` : ''),
    _nsSezione('ns-3', 'I miei pacchetti', 'Si segnano tutti insieme, a un\'ora', (pk || '<p class="ns-vuoto">Non ne hai ancora. Un pacchetto mette insieme quello che prendi alla stessa ora, e lo segni con un tocco.</p>') + '<div class="hs-scorciatoie"><button onclick="openPackageEditor(null)">+ Nuovo pacchetto</button></div>')
    + _nsSezione('ns-4', 'Singoli', 'Fuori dai pacchetti', (vivi.map(riga).join('') || `<p class="ns-vuoto">${fermi.length ? 'Sono tutti sospesi: aprine uno e tocca «Riprendi».' : 'Nessuno, per ora.'}</p>`) + (fermi.length ? `<h3 class="ns-h3">Sospesi</h3>${fermi.map(riga).join('')}` : '') + '<div class="hs-scorciatoie"><button onclick="openCatalogForExtra()">+ Singolo integratore</button></div>'));
}

// ═══ ANALISI ═══
const _NS_PERIODI = { SETTIMANA: ['Settimana', 'la settimana'], MESE: ['Mese', 'il mese'], '3MESI': ['3 mesi', 'i tre mesi'], '6MESI': ['6 mesi', 'i sei mesi'] };
const _NS_ZONA = { inZone: 'in', almostZone: 'quasi', outOfZone: 'fuori', noData: 'niente' }, _NS_ZONA_NOME = { in: 'in zona', quasi: 'quasi in zona', fuori: 'fuori zona', niente: 'senza dati', oggi: 'giornata ancora aperta' };
function nutritionAnalisiGuscio(finestra){
  return `<div class="hs ns">${_nsTesta('analisi')}<div class="ns-periodi" role="group" aria-label="Periodo">${Object.keys(_NS_PERIODI).map(w => `<button class="${w === finestra ? 'on' : ''}" aria-pressed="${w === finestra}" onclick="setAnalisiWindow('${w}')">${_NS_PERIODI[w][0]}</button>`).join('')}</div><div id="analisi-content"></div>${versionFooter()}</div>`;
}
function nsApriSettimana(k){
  ST.analisi = { window: 'SETTIMANA', dateOffset: Math.min(0, Math.round((_nsDi(k) - _nsDi(wpMonday())) / 604800000)) };
  renderAnalisi();
}
// Una barra per giorno (settimana, mese) o per settimana (3 e 6 mesi): alta quanto le calorie, l'obiettivo tratteggiato
function _nsBarre(giorni, finestra, T, aperto){
  const oggi = todayKey(), lungo = finestra === '3MESI' || finestra === '6MESI', sett = finestra === 'SETTIMANA';
  let b;
  if(!lungo) b = giorni.map(g => ({ k: g.key, v: g.totals.kcal, z: aperto && g.key === oggi ? 'oggi' : _NS_ZONA[g.status], x: g.extrasN > 0, futuro: g.key > oggi, nome: `${_HS_GIORNI[g.date.getDay()]} ${g.date.getDate()}`, et: sett ? 'DLMMGVS'[g.date.getDay()] : g.date.getDate() === 1 || g.date.getDate() % 5 === 0 ? g.date.getDate() : '', fai: `openDayDetailScreen('${g.key}')`, oggi: g.key === oggi }));
  else {
    const per = {}; giorni.forEach(g => { const l = wpAddDays(g.key, -((g.date.getDay() + 6) % 7)); (per[l] = per[l] || []).push(g); });
    let mese = -1;
    b = Object.keys(per).sort().map(l => { const con = per[l].filter(g => g.totals.kcal > 0 && !(aperto && g.key === oggi)), m = _nsDi(l).getMonth(), et = m !== mese ? _NS_MESI[m].slice(0, 3) : ''; mese = m;
      return { k: l, v: con.length ? con.reduce((t, g) => t + g.totals.kcal, 0) / con.length : 0, z: 'in', futuro: l > oggi, nome: `Settimana del ${_nsDi(l).getDate()} ${_NS_MESI[m]}, media`, et, fai: `nsApriSettimana('${l}')`, oggi: l === wpMonday() }; });
  }
  const max = Math.max(T, ...b.map(x => x.v)) * 1.06;
  return `<div class="ns-grafico${sett ? '' : ' ns-fitto'}" style="--ob:${(T / max * 100).toFixed(1)}%;--n:${b.length}"><u>${fmtNum(T)}</u>${b.map(x => `<button class="${x.oggi ? 'ns-oggi' : ''}"${x.futuro ? ' disabled' : ` onclick="${x.fai}"`} aria-label="${esc(x.nome)}: ${x.v ? `${fmtNum(x.v)} kcal${lungo ? '' : ', ' + _NS_ZONA_NOME[x.z]}${x.x ? ', con un extra' : ''}` : 'niente registrato'}"><i class="ns-z-${x.v ? x.z : 'niente'}" style="height:${x.v ? Math.max(2, x.v / max * 100).toFixed(1) : 0}%">${sett && x.v ? `<b>${fmtNum(x.v)}</b>` : ''}${x.x && !lungo ? '<em>+</em>' : ''}</i></button>`).join('')}</div>
    <div class="ns-etichette" style="--n:${b.length}">${b.map(x => `<span class="${x.oggi ? 'ns-oggi' : ''}">${x.et}</span>`).join('')}</div>`;
}
const _nsLegenda = (extra, oggi) => `<div class="ns-legenda"><span class="ns-z-in">in zona</span><span class="ns-z-quasi">quasi</span><span class="ns-z-fuori">fuori</span>${oggi ? '<span class="ns-z-oggi">oggi, ancora aperto</span>' : ''}${extra ? '<span class="ns-senza">+ con un extra</span>' : ''}</div>`;
function _nsCalendario(giorni, aperto){
  const oggi = todayKey(), mesi = {};
  giorni.forEach(g => { const m = g.key.slice(0, 7); (mesi[m] = mesi[m] || []).push(g); });
  return `<div class="ns-calendari">${Object.keys(mesi).map(m => `<div><b>${_hsFrase(_NS_MESI[Number(m.slice(5)) - 1])}</b><div class="ns-cal">${'<i></i>'.repeat((mesi[m][0].date.getDay() + 6) % 7)}${mesi[m].map(g => { const z = aperto && g.key === oggi ? 'niente' : _NS_ZONA[g.status];
    return `<button class="ns-z-${z}${g.key === oggi ? ' ns-oggi' : ''}"${g.key > oggi ? ' disabled' : ` onclick="openDayDetailScreen('${g.key}')"`} aria-label="${g.date.getDate()} ${_NS_MESI[g.date.getMonth()]}: ${_NS_ZONA_NOME[z]}">${g.date.getDate()}</button>`; }).join('')}</div></div>`).join('')}</div>`;
}
// Una giornata ancora aperta non entra nelle medie né nei giorni in zona (alle 10 di mattina sarebbe sempre «fuori»): conta dalle
// NS_ORA_CHIUSA, la stessa ora del «Giorno perfetto». Se nel periodo c'è solo oggi, si mostra oggi.
const NS_ORA_CHIUSA = 21;
function nutritionAnalisiHTML(giorni, prima, finestra, offset, start, end){
  const T = ST.TARGET || {}, oggi = todayKey(), finiti = giorni.filter(g => g.key < oggi && g.totals.kcal > 0).length;
  const aperto = new Date().getHours() < NS_ORA_CHIUSA && finiti > 0, dentro = giorni.filter(g => aperto ? g.key < oggi : g.key <= oggi), agg = _analisiAggregate(dentro), passati = dentro.length;
  const corto = (d) => `${d.getDate()} ${_NS_MESI[d.getMonth()].slice(0, 3)}`;
  const quando = finestra === 'SETTIMANA' ? (start.getMonth() === end.getMonth() ? `${start.getDate()}–${corto(end)}` : `${corto(start)} – ${corto(end)}`) : finestra === 'MESE' ? `${_hsFrase(_NS_MESI[start.getMonth()])} ${start.getFullYear()}` : `${_hsFrase(_NS_MESI[start.getMonth()].slice(0, 3))}–${_NS_MESI[end.getMonth()].slice(0, 3)} ${end.getFullYear()}`;
  const diff = agg.inZoneN - prima.inZoneN, prec = _NS_PERIODI[finestra][1].replace(/^la /, 'della ').replace(/^il /, 'del ').replace(/^i /, 'dei ') + ' prima';
  // il confronto coi giorni in zona ha senso solo fra due periodi interi
  const intero = passati === giorni.length, conf = !intero ? (aperto ? 'fino a ieri' : 'fino a oggi') : !prima.withDataN ? '' : diff === 0 ? `come ${_NS_PERIODI[finestra][1]} prima` : `${fmtNum(Math.abs(diff))} in ${diff > 0 ? 'più' : 'meno'} ${prec}`;
  const px = String(agg.inZoneN).length + String(passati).length > 3 ? 40 : 48;
  const hero = _nsHero(_nsCerchio('na', [{ q: passati ? agg.inZoneN / passati : 0, cl: 'hs-p-ci' }], `${agg.inZoneN} su ${passati}`, passati === 1 ? 'giorno in zona' : 'giorni in zona', px),
    [[quando, conf], agg.withDataN ? [agg.avgMeals.toFixed(1).replace('.', ','), 'pasti al giorno'] : null],
    { nome: 'Il periodo', prima: `setAnalisiDateOffset(${offset - 1})`, dopo: `setAnalisiDateOffset(${offset + 1})`, noDopo: offset >= 0 });
  if(!agg.withDataN) return `<div class="ns-cor"><div class="ns-sx">${hero}</div><div class="ns-dx"><section class="ns-sez ns-2"><h2>Qui non c'è ancora niente</h2><p class="ns-vuoto">In questo periodo non hai registrato pasti. Il primo che registri fa partire il grafico.</p><div class="hs-scorciatoie"><button onclick="goToDay(todayKey())">Registra un pasto</button></div></section></div></div>`;
  const dk = agg.avgKcal - prima.avgKcal, buchi = passati - agg.withDataN, lungo = finestra === '3MESI' || finestra === '6MESI';
  const media = `Media ${fmtNum(agg.avgKcal)}${!prima.withDataN || !intero ? '' : dk === 0 ? `, come ${_NS_PERIODI[finestra][1]} prima` : `, ${fmtNum(Math.abs(dk))} ${dk > 0 ? 'più' : 'meno'} ${prec}`}. ${buchi > 0 ? `${_nsPiu(buchi, 'giorno', 'giorni')} senza pasti registrati. ` : ''}Tocca ${lungo ? 'una settimana' : 'un giorno'} per aprirl${lungo ? 'a' : 'o'}.`;
  const grafico = _nsSezione('ns-2', lungo ? 'Calorie, settimana per settimana' : 'Calorie, giorno per giorno', media, _nsBarre(giorni, finestra, Math.max(1, T.kcal || 2000), aperto) + (lungo ? '' : _nsLegenda(giorni.some(g => g.extrasN > 0), aperto && !!(giorni.find(g => g.key === oggi) || {}).mealsN)));
  const calendario = finestra === 'SETTIMANA' ? '' : _nsSezione('ns-4', 'La zona, giorno per giorno', `L'obiettivo è ${T.pCarbo || 40}, ${T.pProt || 30} e ${T.pFat || 30} per cento. Tocca un giorno per aprirlo.`, _nsCalendario(giorni, aperto) + _nsLegenda());
  const m = [['Carboidrati', agg.avgCarb, agg.avgPC, T.pCarbo || 40], ['Proteine', agg.avgProt, agg.avgPP, T.pProt || 30], ['Grassi', agg.avgFat, agg.avgPF, T.pFat || 30]], scala = Math.max(50, ...m.map(x => Math.max(x[2], x[3])));
  const macro = _nsSezione('ns-3', 'Come si dividono', 'Media al giorno, la tacca è l\'obiettivo', `<div class="ns-macro">${m.map(([n, g, p, t]) => `<div class="ns-mr"><span>${n}</span><em><b>${fmtNum(g)} g</b>, ${p}% su ${t}%</em><div class="ns-barra ns-tacca"><i style="width:${(p / scala * 100).toFixed(1)}%"></i><s style="left:${(t / scala * 100).toFixed(1)}%"></s></div></div>`).join('')}</div>`);
  return `<div class="ns-cor"><div class="ns-sx">${hero}${macro}</div><div class="ns-dx">${grafico}${calendario}</div></div>`;
}

// ═══ PIANO ═══
function nsSettimanaPiano(d){ ST.pianoV4WeekOffset = (ST.pianoV4WeekOffset || 0) + d; renderPianoV4(); }
// «Che cosa sa Pirsi dei tuoi gusti»: quello che usa davvero, cioè il profilo e i pasti che si ripetono
function nsGusti(){
  const p = ST.profile || {}, riga = (t) => `<p>${t}</p>`, intol = (p.intolleranze || []).map(x => esc(String(x).replace(/_/g, ' ')));
  const soliti = CONFERMA_FASCE.map(f => { const s = pastiSoliti(ST.db && ST.db.days, f.slot)[0]; return s && s.volte > 1 ? `<b>${MEAL_SLOTS.find(x => x.id === f.slot).label}:</b> ${esc(s.descrizione)}, ${s.volte} volte` : null; }).filter(Boolean);
  avvisa(riga(`<b>Dal profilo:</b> ${p.dieta ? esc(String(p.dieta).replace(/_/g, ' ')) : 'nessun regime scelto'}, ${intol.length ? 'niente ' + _nsElenco(intol) : 'nessuna intolleranza'}.`) + (soliti.length ? riga('Quello che mangi più spesso:') + soliti.map(riga).join('') : riga('Non hai ancora pasti che si ripetono: li impara man mano che registri.')), { titolo: `${COACH_NAME} e i tuoi gusti`, html: true });
}
function nutritionPianoHTML(dati){
  const { offset, inizio, giorni, pronti, haPiano, legge, richiesta, obiettivo, kcal, macro, pesoOgni } = dati, fine = new Date(inizio); fine.setDate(inizio.getDate() + 6);
  const corto = (d) => `${d.getDate()} ${_NS_MESI[d.getMonth()].slice(0, 3)}`, quando = inizio.getMonth() === fine.getMonth() ? `${inizio.getDate()}–${corto(fine)}` : `${corto(inizio)} – ${corto(fine)}`;
  const nota = legge ? 'sto leggendo il piano…' : haPiano ? 'pranzi e cene pronti' : offset === 0 ? 'nessun piano: puoi prepararlo adesso' : offset < 0 ? 'settimana passata, senza piano' : 'si prepara domenica sera, o adesso se vuoi';
  const lavora = ST._pianoRigeneraLoading, tasto = lavora ? 'Lo sto preparando…' : haPiano ? 'Rigenera il piano' : richiesta.corrente && richiesta.daGiorno > 1 ? 'Prepara da oggi a domenica' : 'Prepara il piano';
  const righe = giorni.map((g, i) => {
    const pasti = g.pasti || [], nome = g.isToday ? 'Oggi' : _hsFrase(g.name).slice(0, 3);
    return `<button class="ns-pg${g.isToday ? ' ns-oggi' : ''}" onclick="openPianoV4DayOverlay(${i + 1})"><b>${nome}<small>${g.dateLabel}</small></b><span>${pasti.length ? pasti.map((m, j) => { const t = (m.time ? `<em>${esc(_hsMin(m.time))}</em> ` : '') + esc(m.name || ''); return j ? `<small>${t}</small>` : t; }).join('') : `<small>${legge ? '…' : 'Nessun pasto previsto'}</small>`}</span><i class="ns-freccia" aria-hidden="true">›</i></button>`;
  }).join('');
  const detox = !!getDay(todayKey()).fasting, pesate = ST.bodyLogs === null ? [] : getWeighIns(), kg = pesate[0] ? pesate[0].weight_kg : (ST.profile || {}).weight_kg;
  const altro = `<div class="ns-4 ns-altro"><div class="hs-riga"><span class="hs-riga-testo"><b>Giorno detox</b><small>${detox ? 'Oggi digiuno: acqua, tè e caffè senza zucchero' : 'Oggi niente pasti, solo acqua, tè e caffè'}</small></span><button type="button" class="ns-leva" role="switch" aria-checked="${detox}" aria-label="Giorno detox" onclick="toggleDetoxOggi()"><i></i></button></div>
    ${pianoRicetteRigaHTML()}
    ${_hsRiga(`Che cosa sa ${COACH_NAME} dei tuoi gusti`, 'Impara dai pasti e dalle sostituzioni', _hsBtn('Vedi', 'nsGusti()'))}
    ${_hsRiga(kg != null ? `Peso ${kgEsatto(kg)} kg` : 'Peso', kg != null ? `Il piano ne tiene conto. ${pesoOgni === 'Libero' ? 'Ti pesi quando vuoi' : 'Ti pesi ' + pesoOgni.toLowerCase()}` : 'Nessuna pesata ancora: comincia da oggi', _hsLinea(pesate) + _hsBtn('Pesati', 'openWeighInSheet()'))}
    ${_hsRiga([obiettivo, kcal].filter(Boolean).join(', ') || 'Obiettivi del piano', macro ? `Carboidrati ${macro[0]}, proteine ${macro[1]}, grassi ${macro[2]} per cento` : 'Da scegliere nelle impostazioni', _hsBtn('Modifica', 'openSettingsModal()'))}</div>`;
  return _nsPagina('piano', '', _nsHero(_nsCerchio('np', [{ q: pronti / 7, cl: 'hs-p-ci' }], legge ? '…' : `${pronti} su 7`, pronti === 1 ? 'giorno pronto' : 'giorni pronti', 48), [[quando, nota]], { nome: 'La settimana', prima: 'nsSettimanaPiano(-1)', dopo: 'nsSettimanaPiano(1)' })
    + (richiesta.passata ? '' : `<div class="hs-scorciatoie ns-2"><button onclick="pianoV4RigeneraPiano()"${lavora ? ' disabled' : ''}>${tasto}</button></div>`) + altro, `<div class="ns-3 ns-giorni">${righe}</div>`);
}
