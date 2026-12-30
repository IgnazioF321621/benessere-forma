// ═══════════════════════════════════════════════════════════
// HOME — la scala del giorno (veste «verde unico», 25 dicembre 2026)
// ═══════════════════════════════════════════════════════════
// Scelte di Ignazio del 25/12/2026: i tre cerchi della giornata dentro la scala, un verde solo in sfumature, il corallo riservato
// a ciò che conta adesso, chiara di giorno e scura di sera secondo il telefono. I tre cerchi stanno SOLO in Home.
// In cinque secondi: a che punto sono (cerchi e scala) · che cosa conta adesso (la scheda «Adesso», una sola) · che cosa faccio (un tasto).
// Qui solo disegno e scelte di ordine: i numeri vengono dalle funzioni di sempre (dayTotals, ST.TARGET, getWeighIns, quadro della
// settimana, getProssimaAzioneSimple, confermaVoci). Nessuna lettura nuova dal database. L'aspetto sta in app/stile.css, classi hs-.

const _hsArr = (n) => Math.round(Number(n) || 0);
const _hsOra = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const _hsMin = (t) => String(t || '').slice(0, 5);
const _hsFrase = (t) => { const s = String(t || '').toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
const _HS_GIORNI = ['Domenica','Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato'];

// ── «Più tardi» e «Non oggi» ──
// Un rinvio vale su questo telefono e solo per oggi: { giorno, voci: { 'seduta': minuto della giornata fino a cui tacere } }.
// Più tardi = un'ora; Non oggi = fino a mezzanotte. La cosa rinviata non sparisce: resta nelle righe sotto. Un pasto o gli integratori si saltano con saltaOggi.
const HS_RINVIO_MIN = 60, HS_FINE_GIORNO = 24 * 60;
function _hsRinviiChiave(){ return 'zt_rinvii_' + ((ST.user && ST.user.id) || 'anon'); }
function _hsRinvii(){
  try { const r = JSON.parse(localStorage.getItem(_hsRinviiChiave()) || 'null'); return r && r.giorno === todayKey() ? r.voci || {} : {}; } catch(e){ return {}; }
}
function _hsMinutoOra(){ const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
function _hsRinviate(){ const v = _hsRinvii(), m = _hsMinutoOra(); return Object.keys(v).filter(k => v[k] > m); }
function _hsNonOggi(chiave){ return _hsRinvii()[chiave] >= HS_FINE_GIORNO; }
function homeRinvia(chiave, tuttoIlGiorno){
  const voci = _hsRinvii();
  voci[chiave] = tuttoIlGiorno ? HS_FINE_GIORNO : Math.min(HS_FINE_GIORNO - 1, _hsMinutoOra() + HS_RINVIO_MIN);
  try { localStorage.setItem(_hsRinviiChiave(), JSON.stringify({ giorno: todayKey(), voci })); } catch(e){}
  showToast(tuttoIlGiorno ? 'Va bene, per oggi lo lascio stare' : 'Te lo ripropongo tra un\'ora', '👌');
  _hsRidisegna();
}

// ── Conferma e salto con un tocco (le stesse scritture del foglio «Da confermare») ──
let _hsInCorso = null;
// Gli stessi tasti stanno nella scheda «Adesso» della Home di Nutrition e di Body: si ridisegna la pagina da cui si è toccato
function _hsRidisegna(){ if(ST.page === 'oggi') renderOggi(); else if(ST.page === 'body') renderBody(); else renderHome(); }
async function homeConferma(id){
  if(_hsInCorso) return;
  const v = confermaVoci().find(x => x.id === id);
  if(!v || (v.tipo === 'pasto' && !v.proposta)) { apriConferma(); return; }
  _hsInCorso = id; _hsRidisegna();
  try { await _confermaSalva(v); }
  finally { _hsInCorso = null; chiudiAvvisiRisolti(); _hsRidisegna(); }
}
async function homeSalta(slot){
  if(_hsInCorso) return;
  // Un gruppo di integratori («int-08:00») salta tutto insieme; uno alla volta sta in «Uno a uno» (feedback d865020f, 30 dicembre 2026)
  const v = /^int-/.test(slot) ? confermaVoci().find(x => x.id === slot) : null, chiavi = v ? v.supps.map(s => 'int:' + s.local_id) : ['pasto:' + slot];
  if(/^int-/.test(slot) && !v) { _hsRidisegna(); return; }
  _hsInCorso = slot; _hsRidisegna();
  try { if(await saltaOggi(chiavi, true)) showToast('Saltato per oggi', '👌'); }
  finally { _hsInCorso = null; chiudiAvvisiRisolti(); _hsRidisegna(); }
}
async function homeRimetti(chiave){
  if(_hsInCorso) return;
  _hsInCorso = chiave; _hsRidisegna();
  try { await saltaOggi([chiave], false); }
  finally { _hsInCorso = null; _hsRidisegna(); }
}
function homeCambia(id){
  apriConferma();
  if(_conferma) { _conferma.aperta = id; confermaDisegna(); }
}
// Un passo ancora da venire: il form del pasto già compilato con quello che il piano prevede
function homePassoFuturo(slot){
  const p = confermaProposta(slot), info = MEAL_SLOTS.find(x => x.id === slot) || {};
  _confermaAltro({ slot, quando: (p && _hsMin(p.ora)) || info.time || _hsOra() }, p ? (p.ingredienti || p.descrizione) : '');
}
function homeNuovoPasto(){ ST.activeDay = todayKey(); showPage('oggi'); openMealLogForm(); }
function homeComeStai(){ if(ST.comeStaiAperta === todayKey()) comeStaiChiudi(); else comeStaiApri(); }
function homePirsi(){ ST.homePirsiAperto = !ST.homePirsiAperto; renderHome(); }

// ── I numeri ──
// Proteine o calorie di un giorno fino a un'ora («ieri a quest'ora»): pasti, integratori presi ed extra con l'orario già passato
function _hsFinoA(chiave, ora, campo){
  const d = ST.db && ST.db.days && ST.db.days[chiave];
  if(!d) return null;
  const pasti = (d.meals || []).filter(m => (_hsMin(m.time) || '00:00') <= ora);
  const presi = (d.suppsTaken || []).filter(id => { const s = (ST.supps || []).find(x => x.local_id === id); return s && (_hsMin(s.slot) || '00:00') <= ora; });
  const extra = ((ST.extrasByDay || {})[chiave] || []).filter(e => (_hsMin(e.slot) || '00:00') <= ora);
  if(!(d.meals || []).length && !(d.suppsTaken || []).length) return null;
  return mealTotals(pasti)[campo] + suppTotalsForIds(presi)[campo] + extra.reduce((t, e) => t + (Number(campo === 'protein' ? e.proteine : e[campo]) || 0), 0);
}
// I gradini già fatti oggi: ogni pasto, e integratori ed extra (una sola riga, se portano proteine)
function _hsGradiniFatti(day, cons){
  const g = (day.meals || []).map(m => ({ ora: _hsMin(m.time), nome: (MEAL_SLOTS.find(x => x.id === m.slot) || {}).label || 'Pasto', g: Number(m.protein) || 0 }));
  const altri = cons.protein - mealTotals(day.meals).protein;
  if(altri >= 0.5){
    const ore = (ST.supps || []).filter(s => (day.suppsTaken || []).includes(s.local_id) && Number(s.protein) > 0).map(s => _hsMin(s.slot))
      .concat(((ST.extrasByDay || {})[todayKey()] || []).filter(e => Number(e.proteine) > 0).map(e => _hsMin(e.slot))).filter(Boolean).sort();
    g.push({ ora: ore[0] || '', nome: 'Integratori', g: altri });
  }
  return g.sort((a, b) => a.ora < b.ora ? -1 : a.ora > b.ora ? 1 : 0);
}
// Su un telefono la scheda «Adesso» deve stare nella prima schermata: oltre `max` gradini, i primi si raccolgono in uno
function _hsRaccogli(g, max){
  if(g.length <= max) return g;
  const n = g.length - max + 1, primi = g.slice(0, n);
  return [{ ora: primi[0].ora, nome: primi.map((x, i) => i ? x.nome.toLowerCase() : x.nome).join(', '), g: primi.reduce((t, x) => t + x.g, 0) }].concat(g.slice(n));
}
const _hsProt = (p) => p ? p.items.reduce((t, x) => t + (Number(x.protein) || 0), 0) : 0;
// I pasti ancora da venire oggi, secondo il piano o le abitudini
function _hsGradiniFuturi(day){
  if(day.fasting || pausaAttivaPer('cibo')) return [];
  const h = new Date().getHours(), saltati = saltatiOggi();
  return CONFERMA_FASCE.filter(f => f.da > h && !saltati.includes('pasto:' + f.slot) && !(day.meals || []).some(m => m.slot === f.slot)).map(f => {
    const p = confermaProposta(f.slot);
    return p ? { slot: f.slot, ora: _hsMin(p.ora) || MEAL_SLOTS.find(x => x.id === f.slot).time, nome: p.descrizione, g: _hsProt(p), kcal: p.kcal } : null;
  }).filter(Boolean);
}

// ── Che cosa conta adesso: una cosa sola ──
// L'ordine è quello di getProssimaAzioneSimple (deciso con Ignazio il 13 ottobre), senza le cose rinviate. Se non resta niente da aprire
// ma manca un pasto o un integratore, tocca a quello: «giornata in ordine» si dice solo quando è vero.
// Fra le cose che mancano fino a quest'ora: prima un pasto (l'ultimo, meglio se già pronto), poi gli integratori
function _hsPrimaVoce(voci, rinviate){
  const libere = voci.filter(v => !rinviate.includes(v.tipo === 'pasto' ? 'pasto:' + v.slot : v.id));
  return libere.filter(x => x.tipo === 'pasto' && x.proposta).pop() || libere.filter(x => x.tipo === 'pasto').pop() || libere[0] || null;
}
function _hsAdessoIntegratori(v){
  return { tipo: v.titolo, titolo: v.supps.map(s => s.name).join(', '), perche: 'L\'orario è passato: se li hai presi, segnali.',
    tasto: v.supps.length === 1 ? 'Preso' : 'Presi', fai: `homeConferma('${esc(v.id)}')`, voce: v.id, altri: [['Uno a uno', `homeCambia('${esc(v.id)}')`], ['Più tardi', `homeRinvia('${esc(v.id)}')`], ['Salta', `homeSalta('${esc(v.id)}')`]] };
}
function _hsAdesso(voci, cons, target){
  const rinviate = _hsRinviate();
  let az = getProssimaAzioneSimple(rinviate);
  if(!az.azione){
    const v = _hsPrimaVoce(voci, rinviate);
    if(v && v.tipo === 'pasto') az = { titolo: `${v.titolo} da registrare`, azione: 'pasto', arg: v.slot, pulsante: 'Registra' };
    else if(v) return _hsAdessoIntegratori(v);
  }
  if(!az.azione) return { tipo: '', titolo: az.titolo, perche: rinviate.length && az.titolo === 'Giornata in ordine' ? 'Quello che hai rimandato è qui sotto.' : az.dettaglio, altri: [] };
  if(az.azione === 'pasto'){
    const v = voci.find(x => x.id === az.arg), p = v && v.proposta, info = MEAL_SLOTS.find(x => x.id === az.arg) || {};
    const nome = info.label || 'Pasto', manca = target.protein - cons.protein, art = az.arg === 'pranzo' ? 'il' : /^snack_m/.test(az.arg) ? 'lo' : 'la';
    const altri = [['Più tardi', `homeRinvia('pasto:${az.arg}')`], ['Salta', `homeSalta('${az.arg}')`]];
    if(!p) return { tipo: nome, titolo: az.titolo, perche: manca > 0 ? `Oggi ti mancano ancora ${_hsArr(manca)} g di proteine.` : 'Così i numeri di oggi restano giusti.', tasto: 'Registra', fai: `prossimaAzioneVai('pasto', '${az.arg}')`, voce: az.arg, altri };
    const g = _hsProt(p), q = manca > 0 ? g / manca : 0;
    const parte = q >= .95 ? 'e arrivi all\'obiettivo di oggi' : q >= .6 ? 'più di metà di quello che manca' : q >= .42 ? 'circa metà di quello che manca' : q >= .29 ? 'circa un terzo di quello che manca' : q >= .2 ? 'circa un quarto di quello che manca' : `poi mancano ${_hsArr(manca - g)} g`;
    return { tipo: nome, titolo: p.descrizione, g, kcal: p.kcal, perche: manca <= 0 ? 'Alle proteine di oggi sei già arrivato.' : `Se confermi sali a ${_hsArr(cons.protein + g)} g${q >= .95 ? ' ' : q >= .2 ? ': è ' : ', '}${parte}.`,
      tasto: `Conferma ${art} ${nome.toLowerCase()}`, fai: `homeConferma('${az.arg}')`, voce: az.arg, altri: [['Cambia', `homeCambia('${az.arg}')`]].concat(altri) };
  }
  const k = az.azione, fai = `prossimaAzioneVai('${k}'${az.arg ? `, '${esc(az.arg)}'` : ''})`;
  let perche = az.dettaglio, coda = '';
  if(k === 'seduta'){
    const sess = getTrainingSession(az.arg), t = ((ST.weeklyPicture || {})[wpMonday()] || {}).training, hd = ST.trainHomeData || {};
    if(!hd.inProgress && sess) perche = `${minutiSeduta(sess, az.arg)} minuti${t && t.sessions_planned && t.sessions_done < t.sessions_planned ? `, la numero ${t.sessions_done + 1} di ${t.sessions_planned} questa settimana` : ''}. ${az.dettaglio}`;
    if(az.nextHint) coda = `${_hsFrase(az.nextHint.eyebrow)}: ${az.nextHint.chip}`;
  }
  return { tipo: { seduta: 'Allenamento', check: 'Check fisico', misure: 'Misure', pesata: 'Peso' }[k] || '', titolo: az.titolo, perche, coda, tasto: az.pulsante, fai,
    altri: [['Più tardi', `homeRinvia('${k}')`], ['Non oggi', `homeRinvia('${k}', true)`]] };
}

// ── I tre cerchi ──
// Ogni testo è scritto due volte e tagliato al livello: chiaro sul vuoto, scuro sul pieno, così si legge a ogni altezza.
// Il livello sale da dov'era (0 alla prima apertura): `--su` è la distanza, l'animazione sta nel foglio di stile (ferma con «Riduci movimento»).
let _hsLivelli = {};
const HS_ANIMA_MS = 700;
// Il pelo dell'acqua, da sinistra a destra, a una quota (0…1): lo stesso segno per il riempimento e per il taglio dei testi
function _hsOnda(x, y, r, q){
  const w = r / 2, yy = (y + r - 2 * r * Math.min(1, q)).toFixed(1);
  return q >= .995 ? `M${x} ${y - r}h${2 * r}` : `M${x} ${yy}q${w / 2} -5 ${w} 0t${w} 0 ${w} 0 ${w} 0`;
}
function _hsCerchio(id, x, y, r, bande, classe){
  const onde = bande.filter(b => b.q > 0).sort((a, b) => b.q - a.q).map(b => {
    return `<path class="${b.cl}" d="${_hsOnda(x - r, y, r, b.q)}V${y + r}H${x - r}z"/>`;
  }).join('');
  const q = bande.reduce((m, b) => Math.max(m, b.q), 0), prima = _hsLivelli[id] || 0;
  if(Math.abs(q - prima) > .004 && !_hsLivelli['_' + id]) { _hsLivelli['_' + id] = { su: 2 * r * (q - prima), da: Date.now() }; }
  _hsLivelli[id] = q;
  const an = _hsLivelli['_' + id], passati = an ? Date.now() - an.da : HS_ANIMA_MS;
  if(an && passati >= HS_ANIMA_MS) delete _hsLivelli['_' + id];
  const stile = an && passati < HS_ANIMA_MS ? ` class="hs-sale" style="--su:${an.su.toFixed(1)}px;animation-delay:-${passati}ms"` : '';
  return `<clipPath id="hs-c-${id}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><circle class="hs-vuoto" cx="${x}" cy="${y}" r="${r}"/><g clip-path="url(#hs-c-${id})"><g${stile}>${onde}</g></g><circle class="hs-bordo ${classe}" cx="${x}" cy="${y}" r="${r - 1.25}"/>`;
}
function _hsTesti(x, y, r, q, righe){
  const h = righe.map(([top, html]) => `<span style="top:${top}px">${html}</span>`).join(''), onda = _hsOnda(0, y, r, q), posto = `left:${x - r}px;width:${2 * r}px`;
  return `<div class="hs-testi" style="${posto};clip-path:path('${onda}V0H0z')">${h}</div><div class="hs-testi hs-scuri" aria-hidden="true" style="${posto};clip-path:path('${onda}V300H0z')">${h}</div>`;
}
const _hsNum = (px, t, unita) => `<b style="font-size:${px}px">${t}${unita ? `<small>${unita}</small>` : ''}</b>`;
// Quanta strada verso il peso obiettivo: dalla prima pesata registrata a oggi
function _hsStradaPeso(pesate, w, goal){
  const inizio = pesate.length ? Number(pesate[pesate.length - 1].weight_kg) : null;
  if(w == null || !(goal > 0) || inizio == null) return 0;
  if(Math.abs(w - goal) < 0.05 || Math.sign(inizio - goal) !== Math.sign(w - goal)) return 1;
  return Math.max(0, Math.min(1, (inizio - w) / (inizio - goal)));
}
function _hsCerchi(day, cons, target, adesso, corpo){
  const T = Math.max(1, target.protein), fatto = cons.protein, manca = T - fatto, arrivato = manca < 0.5;
  const qf = Math.min(1, fatto / T), qn = adesso.g ? Math.min(1, (fatto + adesso.g) / T) : 0;
  const h = new Date().getHours(), vuoto = day.fasting ? 'digiuno' : null;
  // Il pelo dell'acqua non deve tagliare i numeri: se passa di lì, il testo si sposta appena sopra o appena sotto
  const L = (y, r, q) => y + r - 2 * r * Math.min(1, q), lA = L(98, 97, Math.max(qn, qf)), lF = qf < .995 && qf > 0 ? L(98, 97, qf) : 0;
  const nA = lA > 10 && lA <= 66 ? lA + 10 : lA > 66 && lA < 76 ? lA - 62 : 18, eA = lA > 66 && lA < 92 ? lA + 8 : nA + 54;
  const fA = lF > 150 && lF <= 168 ? lF + 6 : lF > 168 && lF < 180 ? lF - 20 : 157;
  const testoA = vuoto ? [[34, _hsNum(34, 'Digiuno')], [72, 'oggi non si conta']]
    : [[nA, _hsNum(arrivato ? 56 : 60, fmtNum(arrivato ? fatto : manca))], [eA, arrivato ? 'g, obiettivo raggiunto' : h >= 20 ? 'g che mancano' : 'g da qui a stasera']];
  testoA.push([fA, `${fmtNum(fatto)} su ${fmtNum(T)}`]);
  const piccolo = (q) => { const l = L(218, 78, q); return l > 196 && l < 212 ? Math.max(207, l + 8) : l >= 212 && l < 238 ? l - 34 : 207; };
  const sotto = (q, base, max) => { const l = L(218, 78, q); return Math.max(base, piccolo(q) + 36, l >= 238 && l <= max ? l + 6 : 0); };
  // allenamento
  const pic = (ST.weeklyPicture || {})[wpMonday()], t = pic && pic.training, hd = ST.trainHomeData;
  const stato = !hasTraining() ? 'nessun<br>programma' : hd && hd.inProgress ? 'allenamenti<br>uno in corso' : hd && hd.doneToday ? 'allenamenti<br>oggi fatto' : hd && /^rest/.test(hd.nextSession || '') ? 'allenamenti<br>oggi riposo' : 'allenamenti<br>in settimana';
  const nT = !hasTraining() || !t ? '—' : t.sessions_planned ? `${t.sessions_done} su ${t.sessions_planned}` : String(t.sessions_done);
  const qT = t && t.sessions_planned ? Math.min(1, t.sessions_done / t.sessions_planned) : 0;
  const kg = corpo.w != null ? kgEsatto(corpo.w) : '—';
  const apriT = hd && hd.errore ? 'loadTrainingHomeData()' : "showPage('training')";
  return `<div class="hs-cerchi"><svg viewBox="0 0 310 300" aria-hidden="true"><defs><pattern id="hs-righe" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect class="hs-r1" width="11" height="11"/><rect class="hs-r2" width="4" height="11"/></pattern></defs>
      ${_hsCerchio('t', 70, 218, 78, [{ q: qT, cl: 'hs-p-tr' }], 'hs-b-tr')}${_hsCerchio('b', 240, 218, 78, [{ q: corpo.strada, cl: 'hs-p-co' }], 'hs-b-co')}${_hsCerchio('n', 155, 98, 97, [{ q: qn, cl: 'hs-p-ora' }, { q: qf, cl: 'hs-p-ci' }], 'hs-b-ci')}</svg>
      ${_hsTesti(155, 98, 97, Math.max(qn, qf), testoA)}
      ${_hsTesti(70, 218, 78, qT, [[piccolo(qT), _hsNum(piccolo(qT) < 207 ? 28 : 32, nT)], [sotto(qT, 243, 252), stato]])}
      ${_hsTesti(240, 218, 78, corpo.strada, [[piccolo(corpo.strada), _hsNum(kg.length > 4 ? 30 : 34, kg, corpo.w != null ? ' kg' : '')], [sotto(corpo.strada, 246, 266), corpo.goal ? `obiettivo ${kgEsatto(corpo.goal).replace(/,0$/, '')}` : 'peso']])}
      <button class="hs-tocco hs-t1" onclick="${apriT}" aria-label="Allenamenti della settimana: ${nT}. Apri Training"></button>
      <button class="hs-tocco hs-t2" onclick="showPage('body')" aria-label="Peso ${kg} chili. Apri Body"></button>
      <button class="hs-tocco hs-t3" onclick="showPage('oggi')" aria-label="Proteine di oggi: ${fmtNum(fatto)} grammi su ${fmtNum(T)}. Apri Nutrition"></button>
    </div>`;
}

// ── La scala ──
function _hsGradino(o, da, max, cl, fai){
  const x = Math.min(100, da / max * 100), w = Math.max(.8, Math.min(100 - x, o.g / max * 100));
  return `<${fai ? 'button' : 'div'} class="hs-gradino ${cl}" style="--x:${x.toFixed(1)}%;--w:${w.toFixed(1)}%"${fai ? ` onclick="${fai}"` : ''}><span class="hs-riga1"><span class="hs-ora">${esc(o.ora || '')}</span><span class="hs-nome">${esc(o.nome)}</span><b>+${_hsArr(o.g)}</b></span>${o.g > 0 ? '<i></i>' : ''}</${fai ? 'button' : 'div'}>`;
}
function _hsScala(day, cons, target, adesso){
  const T = Math.max(1, target.protein), ieri = _giornoAccanto(todayKey(), -1), ora = _hsOra();
  const fatti = _hsRaccogli(_hsGradiniFatti(day, cons), adesso.tasto ? 2 : 6), futuri = _hsGradiniFuturi(day);
  const fine = cons.protein + (adesso.g || 0) + futuri.reduce((t, x) => t + x.g, 0), max = Math.max(T, fine);
  const pIeri = _hsFinoA(ieri, ora, 'protein'), totIeri = ST.db && ST.db.days && ST.db.days[ieri] && pIeri != null ? dayTotals(getDay(ieri)).protein : null;
  let da = 0;
  const ultimoFatto = fatti.length - 1, seguono = adesso.g > 0 || futuri.length;
  const su = fatti.map((g, i) => { const r = _hsGradino(g, da, max, i === ultimoFatto ? 'hs-ultimo' : '', "showPage('oggi')"); da += g.g; return r; }).join('');
  const inCorso = _hsInCorso && _hsInCorso === adesso.voce;
  const scheda = `<section class="hs-adesso" aria-label="Adesso">
      ${adesso.g > 0 ? _hsGradino({ ora: 'Adesso', nome: adesso.tipo, g: adesso.g }, da, max, 'hs-ora-qui hs-ultimo') : `<div class="hs-gradino hs-ora-qui hs-senza"><span class="hs-riga1"><span class="hs-ora">Adesso</span><span class="hs-nome">${esc(adesso.tipo)}</span></span></div>`}
      <h1>${esc(adesso.titolo)}</h1>
      <p>${esc(adesso.perche)}${adesso.coda ? `<br>${esc(adesso.coda)}` : ''}</p>
      ${adesso.tasto ? `<div class="hs-tasti"><button class="hs-vai" onclick="${adesso.fai}"${_hsInCorso ? ' disabled' : ''}>${inCorso ? 'Un momento…' : esc(adesso.tasto)}</button>
      <div class="hs-altri">${adesso.altri.map(([t, f]) => `<button onclick="${f}"${_hsInCorso ? ' disabled' : ''}>${t}</button>`).join('')}</div></div>` : ''}
    </section>`;
  da += adesso.g || 0;
  const giu = futuri.map((g, i) => { const r = _hsGradino(g, da, max, 'hs-poi' + (i === futuri.length - 1 ? ' hs-ultimo' : ''), `homePassoFuturo('${g.slot}')`); da += g.g; return r; }).join('');
  const niente = !fatti.length ? `<p class="hs-niente">${day.fasting ? 'Oggi è un giorno di digiuno.' : pausaAttivaPer('cibo') ? 'Il cibo è in pausa: oggi non conto niente.' : 'Oggi non hai ancora registrato niente: la scala parte dal primo pasto.'}</p>` : '';
  const kcalFine = cons.kcal + (adesso.kcal || 0) + futuri.reduce((t, x) => t + (x.kcal || 0), 0), oltre = cons.kcal - target.kcal;
  const senza = _nutrOreDallUltimo();
  return `<div class="hs-scala" style="--ob:${(100 - T / max * 100).toFixed(1)}%">
      <div class="hs-testa-scala"><span>${pIeri != null ? `Ieri a quest'ora <b>${_hsArr(pIeri)} g</b>` : 'Ieri niente registrato'}</span><b>${fmtNum(T)} g</b></div>
      ${niente}${su}${scheda}${giu}
    </div>
    <p class="hs-fine">${seguono ? `<b>Seguendo il piano arrivi a ${_hsArr(fine)} g.</b>` : `<b>Proteine: ${_hsArr(cons.protein)} su ${fmtNum(T)} g.</b>`}${totIeri != null ? ` Ieri ${_hsArr(totIeri)}.` : ''}</p>
    <p class="hs-fine"><b>Calorie: ${fmtNum(cons.kcal)} su ${fmtNum(target.kcal)}${oltre > 0 ? `, ${fmtNum(oltre)} oltre` : ''}.</b>${seguono ? ` Col piano chiudi a ${fmtNum(kcalFine)}.` : ''}${senza != null ? ` Ultimo pasto ${senza} h fa.` : ''}</p>`;
}

// ── Le proteine della settimana ──
function _hsSettimana(target){
  const lun = wpMonday(), oggi = todayKey(), T = Math.max(1, target.protein);
  const val = (k) => { const d = ST.db && ST.db.days && ST.db.days[k]; return d && ((d.meals || []).length || (d.suppsTaken || []).length) && k <= oggi ? dayTotals(getDay(k)).protein : null; };
  const sett = (inizio) => [0, 1, 2, 3, 4, 5, 6].map(i => val(wpAddDays(inizio, i)));
  const media = (v) => { const x = v.filter(n => n != null); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; };
  const v = sett(lun), iOggi = [0, 1, 2, 3, 4, 5, 6].findIndex(i => wpAddDays(lun, i) === oggi), chiusi = v.filter((x, i) => i < iOggi);
  const m = media(chiusi), prima = media(sett(wpAddDays(lun, -7))), max = Math.max(T, ...v.map(x => x || 0)) * 1.02;
  const d = m != null && prima != null ? _hsArr(m) - _hsArr(prima) : null;
  const frase = m == null ? (prima != null ? `La scorsa settimana la media era ${_hsArr(prima)} g` : 'Ogni giorno che registri alza una barra')
    : `Media ${_hsArr(m)} g${d == null ? '' : d === 0 ? ', come la scorsa' : `, ${Math.abs(d)} ${d > 0 ? 'più' : 'meno'} della scorsa`}`;
  return `<section class="hs-sett"><div class="hs-sett-testa"><span><b>Proteine, questa settimana</b><small>${frase}</small></span>${_wpUsable() ? '<button class="hs-link" onclick="openQuadro()">La settimana</button>' : ''}</div>
      <div class="hs-barre"><u style="bottom:${(T / max * 100).toFixed(1)}%"></u>${v.map((x, i) => `<div class="${i === iOggi ? 'hs-oggi' : ''}">${x != null ? `<i style="height:${Math.max(3, x / max * 100).toFixed(1)}%"><b>${_hsArr(x)}</b></i>` : '<i class="hs-zero"></i>'}</div>`).join('')}</div>
      <div class="hs-giorni">${['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((g, i) => `<span${i === iOggi ? ' class="hs-oggi"' : ''}>${g}</span>`).join('')}</div></section>`;
}

// ── Le righe: ognuna una domanda, una risposta, un tasto ──
function _hsRiga(titolo, sotto, destra, tocco){
  const testo = `<b>${esc(titolo)}</b>${sotto ? `<small>${esc(sotto)}</small>` : ''}`;
  return `<div class="hs-riga">${tocco ? `<button class="hs-riga-testo" onclick="${tocco}">${testo}</button>` : `<span class="hs-riga-testo">${testo}</span>`}${destra || ''}</div>`;
}
const _hsBtn = (t, f) => `<button class="hs-btn" onclick="${f}"${_hsInCorso ? ' disabled' : ''}>${t}</button>`;
function _hsRigheDaFare(voci, adesso, day){
  const righe = voci.filter(v => v.id !== adesso.voce).map(v => {
    if(v.tipo === 'integratori') return _hsRiga(v.titolo, v.supps.map(s => s.name).join(', '), _hsBtn(v.supps.length === 1 ? 'Preso' : 'Presi', `homeConferma('${esc(v.id)}')`), `homeCambia('${esc(v.id)}')`);
    return v.proposta ? _hsRiga(`${v.titolo} da confermare`, v.proposta.descrizione, _hsBtn('Confermo', `homeConferma('${v.slot}')`), `homeCambia('${v.slot}')`)
      : _hsRiga(`${v.titolo} da registrare`, '', _hsBtn('Registra', `prossimaAzioneVai('pasto', '${v.slot}')`), 'apriConferma()');
  });
  const rinviate = _hsRinviate(), az = getProssimaAzioneSimple(rinviate);
  const altre = getDaFareOggi(az).filter(v => !_hsNonOggi(v.azione) && (voci.length ? v.azione !== 'pasto' && v.azione !== 'integratori' : v.azione !== 'pasto' || !day.fasting));
  if(!altre.some(v => v.azione === 'check') && az.azione !== 'check' && !_hsNonOggi('check')){ const r = checkDaFareV5(); if(r) altre.push({ etichetta: r, azione: 'check' }); }
  const tasto = { check: 'Apri', misure: 'Apri', pesata: 'Pesati', integratori: 'Segna', pasto: 'Registra' };
  const saltate = _confermaSaltate();
  if(saltate.length) righe.push(_hsRiga('Saltato oggi', saltate.map(x => x.titolo).join(', '), _hsBtn('Rimetti', saltate.length === 1 ? `homeRimetti('${esc(saltate[0].chiave)}')` : 'apriConferma()')));
  return righe.concat(altre.map(v => _hsRiga(v.etichetta, '', _hsBtn(tasto[v.azione] || 'Apri', `prossimaAzioneVai('${v.azione}'${v.arg ? `, '${esc(v.arg)}'` : ''})`)))).join('');
}
// La seduta che viene, coi giorni scelti dalla persona (la stessa regola del Calendario): { data, sid } o null
function _hsProssimaSeduta(hd){
  const giorni = ZTRotazione.giorniScelti(ST.profile && ST.profile.train_giorni);
  if(!giorni || pausaAttivaPer('allenamento')) return null;
  const e = ZTRotazione.sedutePreviste({ allenamenti: hd.ultimi || [], ciclo: getRotationCycle(), oggi: todayKey(), giorni, settimane: 2, facoltativa: !!(ST.userTrainingSessions && ST.userTrainingSessions[ZTRotazione.FACOLTATIVA]),
    profile: ST.profile, fattaOggi: hd.inProgress ? hd.lastSession : null }).find(x => x.date > todayKey());
  return e || null;
}
function _hsRigaAllenamento(){
  if(!hasTraining()) return '';
  const hd = ST.trainHomeData, apri = "showPage('training')";
  if(hd == null) return _hsRiga('Allenamenti', 'Sto caricando…', '', apri);
  if(hd.errore) return _hsRiga('Allenamenti', 'Non riesco a leggerli adesso', _hsBtn('Riprova', 'loadTrainingHomeData()'), apri);
  const nome = (sid) => (getTrainingSession(sid) || {}).name || 'Allenamento', ora = _hsMin((ST.profile || {}).train_orario);
  const stato = [_statoGiornoTraining(hd)].filter(Boolean).map(s => s.toLowerCase().split(' · ').join(', ')).join('');
  const sett = `settimana ${getCycleWeekInfo().weekNum} di 6`;
  let poi = null; try { poi = _hsProssimaSeduta(hd); } catch(e){}
  const quando = poi ? (poi.date === _giornoAccanto(todayKey(), 1) ? 'Domani' : _HS_GIORNI[new Date(poi.date + 'T12:00:00').getDay()]) + (ora ? ' ' + ora : '') : '';
  const minuti = (sid) => { const s = getTrainingSession(sid); return s ? `${minutiSeduta(s, sid)} minuti` : ''; };
  const unisci = (...x) => { const t = x.filter(Boolean).join(', '); return t.charAt(0).toUpperCase() + t.slice(1); };
  if(hd.inProgress){ const a = _anelloSerieV5(hd, ''); return _hsRiga(`${nome(hd.lastSession)}, in corso`, unisci(a.tot ? `${a.fatte} serie su ${a.tot}` : '', sett, stato), _hsBtn('Riprendi', `apriSessioneDallaHome('${hd.lastSession}')`), apri); }
  if(hd.notStarted) return _hsRiga('Inizia il programma', unisci(nome('upperA'), minuti('upperA'), stato), _hsBtn('Inizia', "apriSessioneDallaHome('upperA')"), apri);
  const riposo = /^rest/.test(hd.nextSession || '');
  if(!hd.doneToday && !riposo) return _hsRiga(`Oggi${ora && poi ? ' ' + ora : ''}, ${nome(hd.nextSession)}`, unisci(minuti(hd.nextSession), sett, stato), _hsBtn('Apri', `apriSessioneDallaHome('${hd.nextSession}')`), apri);
  if(poi) return _hsRiga(`${quando}, ${nome(poi.sid)}`, unisci(minuti(poi.sid), sett, hd.doneToday ? `oggi ${nome(hd.lastSession)} fatta` : '', stato), _hsBtn('Apri', apri), apri);
  return hd.doneToday ? _hsRiga(`${nome(hd.lastSession)} fatta`, unisci(riposo ? '' : `prossima ${nome(hd.nextSession)}`, sett, stato), _hsBtn('Apri', apri), apri) : _hsRiga('Oggi riposo', unisci(sett, stato.replace(/^oggi riposo(, )?/, '')), _hsBtn('Apri', apri), apri);
}
function _hsLinea(pesate){
  const da = _giornoAccanto(todayKey(), -42), p = pesate.filter(x => x.date >= da).reverse();
  if(p.length < 2) return '';
  const t = (k) => new Date(k + 'T12:00:00').getTime(), t0 = t(p[0].date), t1 = t(p[p.length - 1].date), v = p.map(x => Number(x.weight_kg)), mi = Math.min(...v), ma = Math.max(...v);
  const xy = p.map((x, i) => [3 + (t(x.date) - t0) / (t1 - t0 || 1) * 101, ma - mi < .05 ? 17 : 5 + (ma - v[i]) / (ma - mi) * 24].map(n => n.toFixed(1)).join(' '));
  const [cx, cy] = xy[xy.length - 1].split(' ');
  return `<svg class="hs-linea" width="110" height="34" viewBox="0 0 110 34" aria-hidden="true"><path d="M${xy.join('L')}"/><circle cx="${cx}" cy="${cy}" r="4.5"/></svg>`;
}
function _hsRigaPeso(corpo){
  if(corpo.carica) return _hsRiga('Peso', 'Sto caricando…', '', "showPage('body')");
  const p = corpo.pesate, u = p[0];
  if(!u) return _hsRiga('Peso', corpo.w != null ? `${kgEsatto(corpo.w)} kg nel profilo, nessuna pesata ancora` : 'Nessuna pesata ancora: comincia da oggi', _hsBtn('Pesati', 'openWeighInSheet()'), "showPage('body')");
  const g = (a, b) => Math.round((new Date(a + 'T12:00:00') - new Date(b + 'T12:00:00')) / 86400000);
  const rif = p.find(x => g(u.date, x.date) >= 7) || p[p.length - 1], n = g(u.date, rif.date), d = Number(u.weight_kg) - Number(rif.weight_kg);
  const parti = [];
  if(n > 0) parti.push(`${Math.abs(d) < .005 ? 'uguale' : (d > 0 ? '+' : '−') + kgEsatto(Math.abs(d)).replace(/,0$/, '')} in ${n} ${n === 1 ? 'giorno' : 'giorni'}`);
  if(corpo.goal) parti.push(Math.abs(corpo.w - corpo.goal) < .05 ? 'obiettivo raggiunto' : `ne mancano ${kgEsatto(Math.abs(corpo.w - corpo.goal)).replace(/,0$/, '')}`);
  const oggi = u.date === todayKey();
  return _hsRiga(`Peso ${kgEsatto(u.weight_kg)} kg${oggi ? '' : ' ' + _daQuando(u.date).replace(/^da /, '').replace(/^dal /, 'il ').replace(/^dall'/, "l'")}`, _hsFrase(parti.join(', ')), _hsLinea(p), "showPage('body')");
}
function _hsRigaComeStai(){
  if(!ST.user || !ST.user.id) return '';
  const card = _comeStaiHTML(), g = getDailyLog(todayKey()) || {}, aperta = ST.comeStaiAperta === todayKey();
  const parti = [];
  if(g.sleep_hours != null) parti.push(`Sonno ${_csOre(Number(g.sleep_hours))}`);
  if(g.energy != null) parti.push(`${parti.length ? 'e' : 'E'}nergia ${diarioParola('energy', g.energy)}`);
  const giu = [g.stress != null ? `Stress ${diarioParola('stress', g.stress)}` : '', g.note || ''].filter(Boolean).join('. ');
  const riga = _hsRiga(parti.join(', ') || 'Come stai oggi?', giu || (parti.length ? '' : 'Sonno, energia e stress in tre tocchi'), _hsBtn(aperta ? 'Fatto' : parti.length || giu ? 'Aggiorna' : 'Segna', 'homeComeStai()'));
  return aperta ? `<div class="hs-aperta">${riga}${card}</div>` : riga;
}
function _hsRigaPirsi(){
  const card = _cpHomeCardHTML(), lista = _cpPending();
  if(!card) return '';
  const riga = _hsRiga(`${COACH_NAME}: ${lista[0].title}`, lista.length > 1 ? `e ${lista.length === 2 ? 'un\'altra proposta' : `altre ${lista.length - 1} proposte`}` : lista[0].reason, _hsBtn(ST.homePirsiAperto ? 'Chiudi' : 'Vedi', 'homePirsi()'));
  return ST.homePirsiAperto ? `<div class="hs-aperta">${riga}${card}</div>` : riga;
}

const _HS_ICONE = { pasto: '<path d="M12 5v14M5 12h14"/>', peso: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.500 10a4.500 4.500 0 0 1 7 0l-2.500 2h-2z"/>', allenati: '<path d="M2.500 12h2M19.500 12h2M8 12h8M6 7.500v9M18 7.500v9M8.500 6v12M15.500 6v12"/>' };
function _hsScorciatoie(){
  const b = (ic, t, f) => `<button onclick="${f}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${_HS_ICONE[ic]}</svg>${t}</button>`;
  const hd = ST.trainHomeData || {}, sid = hd.inProgress ? hd.lastSession : hd.notStarted ? 'upperA' : hd.nextSession;
  const alleno = sid && !hd.doneToday && !/^rest/.test(sid) ? `apriSessioneDallaHome('${sid}')` : "showPage('training')";
  return `<div class="hs-scorciatoie">${b('pasto', 'Pasto', 'homeNuovoPasto()')}${b('peso', 'Pesati', 'openWeighInSheet()')}${hasTraining() ? b('allenati', 'Allenati', alleno) : ''}</div>`;
}

function homeScalaHTML(testa){
  const day = getDay(todayKey()), cons = dayTotals(day), target = ST.TARGET || { kcal: 2000, protein: 150 }, now = new Date();
  let voci = []; try { voci = confermaVoci(); } catch(e){}
  const adesso = _hsAdesso(voci, cons, target);
  const carica = ST.bodyLogs === null || ST.bodyMeasurements === null, pesate = carica ? [] : getWeighIns(), pr = ST.profile || {};
  const w = pesate[0] ? Number(pesate[0].weight_kg) : pr.weight_kg != null ? Number(pr.weight_kg) : null, goal = Number(pr.goal_weight_kg) || null;
  const corpo = { carica, pesate, w, goal, strada: _hsStradaPeso(pesate, w, goal) };
  return `<div class="hs">
      ${testa.installa}
      <header class="hs-testa"><span>${_HS_GIORNI[now.getDay()]}<br>${now.getDate()} ${['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'][now.getMonth()]}</span>
        <button class="hs-io" onclick="openSettingsModal()" aria-label="Impostazioni">${esc(testa.iniziali)}</button></header>
      <div class="hs-a">${_hsCerchi(day, cons, target, adesso, corpo)}</div>
      <div class="hs-b">${_hsScala(day, cons, target, adesso)}</div>
      <div class="hs-c">${_hsScorciatoie()}</div>
      <div class="hs-d">${_hsSettimana(target)}</div>
      <div class="hs-e">${_hsRigheDaFare(voci, adesso, day)}${_hsRigaAllenamento()}${_hsRigaPeso(corpo)}${_hsRigaComeStai()}${_hsRigaPirsi()}</div>
      <div class="hs-f"><h2>Calorie, questa settimana</h2>${_barreSettimanaV5(target)}<h2>I tuoi obiettivi della settimana</h2>${_cerchiSettimanaV5()}</div>
      <div class="hs-v">${versionFooter()}</div>
    </div>`;
}

// La fascia dell'orologio (theme-color) segue la pagina: il fondo della veste, chiaro o scuro, dove c'è già, e quello di sempre sulle altre
function coloreFascia(){
  const m = document.querySelector('meta[name="theme-color"]'), casa = document.querySelector('.page.active .hs');
  if(m) m.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue(casa ? '--h-bg' : '--bg').trim() || m.getAttribute('content'));
}
try { matchMedia('(prefers-color-scheme:dark)').addEventListener('change', coloreFascia); } catch(e){}
