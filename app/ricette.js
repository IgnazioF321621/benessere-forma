// ═══════════════════════════════════════════════════════════
// NUTRITION · RICETTE — il ricettario personale (Nutrition 300, 28 dicembre 2026)
// ═══════════════════════════════════════════════════════════
// La quinta scheda di Nutrition. Tabella `ricette`: quantità e valori sono per UNA porzione; il foglio le mostra anche per due, e
// «L'ho mangiata» ne registra sempre una, per la strada di «Da confermare» (_confermaSalva → smartSavePasto).
// Una ricetta proposta entra nel ricettario solo con «La tengo» (o salvandola): niente si aggiunge da solo.
// Le scritture passano dalla coda (scriviConCoda), le ricette lette restano sul telefono: in cucina la rete può mancare.
const RICETTE_TAG = ['Veloce', 'Equilibrata', 'Vegetariana', 'Pesce'];
const RICETTE_RILEGGI_MS = 60000;
let _ricetteLette = 0, _ricetteInLettura = false, _ricetteErrore = false, _ricetteModifiche = 0, _ricettaFoglio = null;

const _ricetteChiave = () => 'zt_ricette_' + ST.user.id;
function _ricettePulisci(r){
  const lista = (v) => Array.isArray(v) ? v : [], n = (v) => Math.max(0, Number(v) || 0);
  return { ...r, nome: String(r.nome || ''), procedura: lista(r.procedura).map(String), tag: lista(r.tag).map(String), spezie: r.spezie || '', varianti: r.varianti || '',
    ingredienti: lista(r.ingredienti).map(i => ({ name: String(i.name || ''), quantity: n(i.quantity), unit: ['g', 'ml', 'pz'].includes(i.unit) ? i.unit : 'g', kcal: n(i.kcal), protein: n(i.protein), carbs: n(i.carbs), fat: n(i.fat) })) };
}
function _ricetteMemoria(){
  if(!ST.user) return [];
  if(ST.ricetteDi !== ST.user.id){
    let v = null; try { v = JSON.parse(localStorage.getItem(_ricetteChiave())); } catch(e){}
    ST.ricette = Array.isArray(v) ? v.map(_ricettePulisci) : null; ST.ricetteDi = ST.user.id; _ricetteLette = 0; _ricetteErrore = false;
  }
  return ST.ricette || [];
}
function _ricetteCopia(){ try { localStorage.setItem(_ricetteChiave(), JSON.stringify(ST.ricette || [])); } catch(e){} }
async function ricetteCarica(){
  if(!ST.user || _ricetteInLettura || codaInAttesa() > 0) return;   // con salvataggi in attesa il database è più vecchio del telefono
  _ricetteMemoria();
  const chi = ST.user.id, prima = _ricetteModifiche;
  _ricetteInLettura = true;
  try {
    const { data, error } = await dbq('leggere le tue ricette', supa.from('ricette').select('*').eq('user_id', chi).neq('stato', 'scartata').order('nome'));
    if(!ST.user || ST.user.id !== chi) return;
    _ricetteLette = Date.now(); _ricetteErrore = !!error;
    if(!error && prima === _ricetteModifiche){ ST.ricette = (data || []).map(_ricettePulisci); _ricetteCopia(); }
  } finally { _ricetteInLettura = false; }
  if(ST.page === 'ricette') _ricetteDisegna();
}
function renderRicette(){
  _ricetteMemoria();
  _ricetteDisegna();
  if(!_ricetteLette || Date.now() - _ricetteLette > RICETTE_RILEGGI_MS) ricetteCarica();
  dispensaCarica();
}

function ricettaTotali(r){
  return r.ingredienti.reduce((t, i) => { ['kcal', 'protein', 'carbs', 'fat'].forEach(c => { t[c] += i[c]; }); return t; }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });
}
const _ricettaSotto = (r) => { const t = ricettaTotali(r); return [r.tempo_min ? `${r.tempo_min} min` : '', `${fmtNum(t.kcal)} kcal`, `${fmtNum(t.protein)} g di proteine`].filter(Boolean).join(', '); };
const _ricettaQta = (i, porzioni) => i.quantity ? `${String(_smartArrotonda(i.quantity * porzioni, i.unit)).replace('.', ',')} ${i.unit}` : 'q.b.';

// ═══ La scheda ═══
function _ricetteDisegna(){
  const pagina = document.getElementById('page-ricette'); if(!pagina) return;
  const tutte = _ricetteMemoria(), mie = tutte.filter(r => r.stato === 'confermata'), nuove = tutte.filter(r => r.stato === 'proposta');
  const legge = ST.ricette === null && !_ricetteErrore, tag = RICETTE_TAG.filter(t => mie.some(r => r.tag.includes(t)));
  if(ST.ricetteTag && !tag.includes(ST.ricetteTag)) ST.ricetteTag = null;
  const viste = ST.ricetteTag ? mie.filter(r => r.tag.includes(ST.ricetteTag)) : mie;
  const riga = (r) => _hsRiga(r.nome, _ricettaSotto(r), '<span class="ns-freccia" aria-hidden="true">›</span>', `ricettaApri('${esc(r.id)}')`);
  const cerchio = _nsCerchio('nr', [{ q: tutte.length ? mie.length / tutte.length : 0, cl: 'hs-p-ci' }], legge ? '…' : fmtNum(mie.length), mie.length === 1 ? 'ricetta tua' : 'ricette tue', 54);
  const lato = [nuove.length ? [fmtNum(nuove.length), 'da confermare'] : mie.length ? ['Tutte tue', 'le hai confermate tu'] : null];
  const vuoto = legge ? 'Sto leggendo le ricette…' : _ricetteErrore && !tutte.length ? 'Non riesco a leggere le ricette adesso.' : nuove.length ? 'Ancora nessuna. Apri una proposta e tocca «La tengo».' : 'Ancora nessuna. Aggiungi la prima con «+ Nuova ricetta».';
  const filtri = tag.length > 1 ? `<div class="ns-periodi rc-filtri">${[null, ...tag].map(t => `<button class="${t === (ST.ricetteTag || null) ? 'on' : ''}" aria-pressed="${t === (ST.ricetteTag || null)}" onclick="ricetteFiltra(${t ? `'${t}'` : 'null'})">${t || 'Tutte'}</button>`).join('')}</div>` : '';
  pagina.innerHTML = _nsPagina('ricette', '', _nsHero(cerchio, lato) + `<div class="hs-scorciatoie ns-2"><button onclick="ricettaNuova()">+ Nuova ricetta</button></div>`,
    dispensaSezioneHTML(tutte) + (nuove.length ? _nsSezione('ns-3', 'Da confermare', 'Ricavate dai pasti che hai registrato', nuove.map(riga).join('')) : '')
    + _nsSezione('ns-4', 'Le mie ricette', mie.length ? 'I valori sono per una porzione' : '', filtri + (viste.map(riga).join('') || `<p class="ns-vuoto">${vuoto}</p>${_ricetteErrore && !tutte.length ? _hsBtn('Riprova', 'ricetteCarica()') : ''}`)));
}
function ricetteFiltra(t){ ST.ricetteTag = t; _ricetteDisegna(); }

// ═══ Le scritture ═══
// Prima sul telefono, poi nel database; se il database rifiuta si torna com'era
async function _ricettaScrivi(operazione, dopo, op){
  const prima = ST.ricette || [];
  _ricetteModifiche++;
  ST.ricette = dopo(prima).sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
  const res = await scriviConCoda(operazione, { tabella: 'ricette', ...op });
  _ricetteModifiche++;
  if(res.error) ST.ricette = prima;
  _ricetteCopia();
  if(ST.page === 'ricette') _ricetteDisegna();
  return !res.error;
}
function ricettaStato(id, stato){
  return _ricettaScrivi(stato === 'confermata' ? 'tenere la ricetta' : 'scartare la ricetta', l => stato === 'scartata' ? l.filter(r => r.id !== id) : l.map(r => r.id === id ? { ...r, stato } : r),
    { tipo: 'update', righe: { stato, updated_at: new Date().toISOString() }, filtri: [['id', id], ['user_id', ST.user.id]] });
}
function ricettaSalva(r){
  const campi = { nome: r.nome, stato: 'confermata', tempo_min: r.tempo_min || null, ingredienti: r.ingredienti, procedura: r.procedura, spezie: r.spezie || null, varianti: r.varianti || null, tag: r.tag, updated_at: new Date().toISOString() };
  if(r.id) return _ricettaScrivi('salvare la ricetta', l => l.map(x => x.id === r.id ? _ricettePulisci({ ...x, ...campi }) : x), { tipo: 'update', righe: campi, filtri: [['id', r.id], ['user_id', ST.user.id]] });
  const riga = { id: nuovoId(), user_id: ST.user.id, ...campi };
  return _ricettaScrivi('salvare la ricetta', l => l.concat(_ricettePulisci(riga)), { tipo: 'insert', righe: riga });
}

// ═══ Il foglio di una ricetta ═══
function _ricettaApriFoglio(stato){
  if(_ricettaFoglio) return;
  _csaFoglio((box, chiudi) => {
    box.classList.add('conf-foglio', 'rc-foglio');
    _ricettaFoglio = { ...stato, box, chiudi, inCorso: false };
    box.addEventListener('click', e => { const b = e.target.closest('[data-rc]'); if(b) _ricettaTocco(b.dataset.rc, b.dataset.arg); });
    _ricettaFoglioDisegna();
  }).then(() => { _ricettaFoglio = null; });
}
// piano = gli ingredienti con le dosi di un pasto del piano (app/piano_ricette.js): la ricetta si apre su quelle
function ricettaApri(id, piano){ if(_ricetteMemoria().some(r => r.id === id)) _ricettaApriFoglio({ vista: 'leggi', id, piano, porzioni: piano ? 0 : 1 }); }
const _ricettaVista = (f, r) => f.piano && !f.porzioni ? { ...r, ingredienti: f.piano } : r;
function ricettaNuova(){ _ricettaApriFoglio({ vista: 'testo', testo: '' }); }

const _rcTasto = (cosa, testo, classe, arg) => `<button type="button" class="${classe}" data-rc="${cosa}"${arg != null ? ` data-arg="${esc(String(arg))}"` : ''}>${testo}</button>`;
const _rcPrimo = 'btn btn-primary btn-full', _rcAltro = 'btn btn-ghost btn-full';

function _ricettaLeggiHTML(f, ricetta){
  const r = _ricettaVista(f, ricetta), nelPiano = r !== ricetta;
  const manca = _dispensaMemoria().some(d => d.in_casa) ? dispensaManca(r) : [];
  const t = ricettaTotali(r), pezzo = (titolo, testo) => testo ? `<h4>${titolo}</h4><p>${esc(testo)}</p>` : '';
  const slot = f.scegli ? `<h4>Che pasto era?</h4><div class="rc-scelte">${MEAL_SLOTS.map(s => _rcTasto('slot', s.label, 'rc-pill', s.id)).join('')}</div>` : '';
  const tasti = r.stato === 'proposta'
    ? _rcTasto('tieni', 'La tengo', _rcPrimo) + `<div class="rc-due">${_rcTasto('modifica', 'Modifica', _rcAltro)}${_rcTasto('scarta', 'Non la tengo', _rcAltro)}</div>`
    : (f.scegli ? '' : _rcTasto('mangiata', 'L\'ho mangiata', _rcPrimo)) + `<div class="rc-due">${_rcTasto('modifica', 'Modifica', _rcAltro)}${_rcTasto('togli', 'Togli', _rcAltro)}</div>`;
  return `<h3>${esc(r.nome)}</h3><p class="rc-sotto">${[r.tempo_min ? `${r.tempo_min} minuti` : '', ...r.tag].filter(Boolean).map(esc).join(' · ')}</p>
    <div class="rc-valori">${[['kcal', t.kcal, ''], ['proteine', t.protein, ' g'], ['carboidrati', t.carbs, ' g'], ['grassi', t.fat, ' g']].map(([n, v, u]) => `<span><b>${fmtNum(v)}${u}</b>${n}</span>`).join('')}</div>
    <p class="rc-sotto">Valori stimati, ${nelPiano ? 'per la porzione del piano' : 'per una porzione'}</p>
    <div class="rc-testa"><h4>Ingredienti</h4><div class="rc-scelte">${(f.piano ? [0, 1, 2] : [1, 2]).map(n => `<button type="button" class="rc-pill" data-rc="porzioni" data-arg="${n}" aria-pressed="${f.porzioni === n}">${n ? (f.piano ? n : n === 1 ? '1 porzione' : '2 porzioni') : 'Nel piano'}</button>`).join('')}</div></div>
    <ul class="rc-ing">${r.ingredienti.map(i => `<li><span>${esc(i.name)}${manca.includes(i.name) ? '<small>non in casa</small>' : ''}</span><b>${_ricettaQta(i, f.porzioni || 1)}</b></li>`).join('')}</ul>
    ${r.procedura.length ? `<h4>Procedura</h4><ol class="rc-passi">${r.procedura.map(p => `<li>${esc(p)}</li>`).join('')}</ol>` : ''}
    ${pezzo('Spezie', r.spezie)}${pezzo('Varianti', r.varianti)}${slot}
    <div class="rc-tasti">${tasti}${_rcTasto('chiudi', 'Chiudi', _rcAltro)}</div>`;
}
function _ricettaTestoHTML(f){
  return `<h3>Nuova ricetta</h3><p>Scrivila o incollala come ce l'hai: ${COACH_NAME} mette in ordine ingredienti, grammi e passaggi. Poi la controlli prima di salvarla.</p>
    <textarea class="inp rc-lungo" id="rc-testo" rows="8" aria-label="Testo della ricetta" placeholder="Per esempio: ceci in padella con un uovo, paprika e limone…">${esc(f.testo)}</textarea>
    <div class="rc-tasti">${_rcTasto('prepara', f.inCorso ? 'La sto preparando…' : 'Mettila in ordine', _rcPrimo)}${_rcTasto('mano', 'Compilo io', _rcAltro)}${_rcTasto('chiudi', 'Annulla', _rcAltro)}</div>`;
}
function _ricettaModuloHTML(f){
  const r = f.bozza, campo = (et, dentro) => `<label class="rc-campo"><span>${et}</span>${dentro}</label>`;
  const manca = f.idea ? dispensaManca(r) : [];
  return `<h3>${r.id ? 'Modifica la ricetta' : 'Controlla e salva'}</h3>${manca.length ? `<p class="rc-sotto">Non ${manca.length === 1 ? 'risulta' : 'risultano'} in casa: ${esc(manca.join(', '))}</p>` : ''}
    ${campo('Nome', `<input class="inp" id="rc-nome" value="${esc(r.nome)}">`)}
    ${campo('Minuti', `<input class="inp" id="rc-tempo" inputmode="numeric" value="${r.tempo_min || ''}">`)}
    <h4>Ingredienti per una porzione</h4>
    ${r.ingredienti.map((i, n) => `<div class="rc-riga"><input class="inp" data-rc-ing="name" aria-label="Ingrediente ${n + 1}" value="${esc(i.name)}">
      <input class="inp" data-rc-ing="quantity" inputmode="decimal" aria-label="Quantità di ${esc(i.name) || 'ingrediente ' + (n + 1)}" value="${i.quantity ? String(i.quantity).replace('.', ',') : ''}">
      <select class="inp" data-rc-ing="unit" aria-label="Unità">${['g', 'ml', 'pz'].map(u => `<option${u === i.unit ? ' selected' : ''}>${u}</option>`).join('')}</select>${_rcTasto('via', '×', 'conf-togli', n)}</div>`).join('')}
    ${_rcTasto('ingrediente', '+ Ingrediente', _rcAltro)}
    ${campo('Procedura, un passo per riga', `<textarea class="inp rc-lungo" id="rc-procedura" rows="6">${esc(r.procedura.join('\n'))}</textarea>`)}
    ${campo('Spezie', `<input class="inp" id="rc-spezie" value="${esc(r.spezie)}">`)}
    ${campo('Varianti', `<textarea class="inp rc-lungo" id="rc-varianti" rows="3">${esc(r.varianti)}</textarea>`)}
    <div class="rc-scelte">${RICETTE_TAG.map(t => `<button type="button" class="rc-pill" data-rc="tag" data-arg="${t}" aria-pressed="${r.tag.includes(t)}">${t}</button>`).join('')}</div>
    <div class="rc-tasti">${_rcTasto('salva', f.inCorso ? 'Salvo…' : 'Salva nel ricettario', _rcPrimo)}${f.idea ? _rcTasto('altra', 'Un\'altra idea', _rcAltro) : ''}${_rcTasto('chiudi', 'Annulla', _rcAltro)}</div>`;
}
function _ricettaFoglioDisegna(){
  const f = _ricettaFoglio; if(!f) return;
  const r = f.vista === 'leggi' ? _ricetteMemoria().find(x => x.id === f.id) : null;
  if(f.vista === 'leggi' && !r){ f.chiudi(null); return; }
  const scorri = f.box.scrollTop;
  f.box.innerHTML = r ? _ricettaLeggiHTML(f, r) : f.vista === 'testo' ? _ricettaTestoHTML(f) : f.vista === 'idea' ? _dispensaIdeaHTML(f) : _ricettaModuloHTML(f);
  f.box.scrollTop = scorri;
  if(f.inCorso) f.box.querySelectorAll('button,input,textarea,select').forEach(b => { b.disabled = true; });
}
// Quello che è scritto nei campi, prima di ogni ridisegno: niente si perde aggiungendo o togliendo una riga
function _ricettaRaccogli(f){
  const v = (id) => f.box.querySelector('#rc-' + id).value.trim(), b = f.bozza, righe = [...f.box.querySelectorAll('.rc-riga')];
  Object.assign(b, { nome: v('nome'), tempo_min: Math.min(600, Math.round(_smartLeggiQta(v('tempo')))) || null, spezie: v('spezie'), varianti: v('varianti'), procedura: v('procedura').split('\n').map(x => x.replace(/^\s*\d+[.)]\s+/, '').trim()).filter(Boolean) });
  righe.forEach((el, n) => {
    const i = b.ingredienti[n], di = (c) => el.querySelector(`[data-rc-ing="${c}"]`).value;
    i.name = di('name').trim(); i.quantity = _smartLeggiQta(di('quantity')); i.unit = di('unit');
  });
}
const _ricettaBozza = (r) => ({ ...r, tag: [...r.tag], ingredienti: r.ingredienti.map(i => ({ ...i, _di: { ...i } })) });   // _di = com'era: dice quali valori rifare
// I valori di un ingrediente cambiato: stessa cosa e altra quantità = in proporzione; cosa diversa = li stima il coach
async function _ricettaIngrediente(i){
  const { _di, ...ora } = i;
  if(!ora.quantity) return { ...ora, kcal: 0, protein: 0, carbs: 0, fat: 0 };   // «q.b.»
  if(_di && _di.name === ora.name && _di.unit === ora.unit && _di.quantity > 0) return _di.quantity === ora.quantity ? ora : { ...ora, ...ZTNutrizione.valoriPerQuantita(_di, ora.quantity) };
  return { ...ora, ...await estimateSingleItem(ora.name, ora.quantity, ora.unit) };
}
const _RICETTA_JSON = `Rispondi SOLO con JSON valido:
{"nome":"string","tempo_min":number,"ingredienti":[{"name":"string","quantity":number,"unit":"g|ml|pz","kcal":number,"protein":number,"carbs":number,"fat":number}],"procedura":["string"],"spezie":"string","varianti":"string","tag":["string"]}`;
async function ricettaDaTesto(testo){
  const prompt = `Metti in ordine questa ricetta, in italiano semplice.

Ricetta:
"""${testo.slice(0, 4000)}"""

Regole:
- Quantità e valori sono per UNA porzione: se la ricetta è per più persone, dividi.
- Riporta gli ingredienti e i passaggi che ci sono, senza aggiungerne altri. Se manca una quantità, stimane una ragionevole per un adulto attivo.
- Unità ammesse: "g", "ml", "pz". Pasta, riso e couscous a peso secco.
- Spezie e sale non sono ingredienti: vanno in "spezie".
- kcal, proteine, carboidrati e grassi riferiti alla quantità indicata.
- "tag": solo tra ${RICETTE_TAG.map(t => `"${t}"`).join(', ')}, quelli che valgono davvero (Veloce = entro 20 minuti; Vegetariana = senza carne né pesce).

${_RICETTA_JSON}`;
  return _ricettaDaCoach(prompt);
}
// La risposta del coach, ripulita: solo i campi e i tipi che il ricettario conosce
async function _ricettaDaCoach(prompt){
  const txt = await callAI(prompt, 2000), r = _ricettePulisci(JSON.parse(txt.replace(/```json|```/g, '').trim()));
  if(!r.nome.trim() || !r.ingredienti.length) throw new Error('ricetta vuota');
  return { nome: r.nome.trim(), tempo_min: Math.min(600, Math.round(Number(r.tempo_min) || 0)) || null, ingredienti: r.ingredienti.filter(i => i.name.trim()), procedura: r.procedura, spezie: String(r.spezie), varianti: String(r.varianti), tag: r.tag.filter(t => RICETTE_TAG.includes(t)) };
}

async function _ricettaTocco(cosa, arg){
  const f = _ricettaFoglio; if(!f || f.inCorso) return;
  if(f.vista === 'testo') f.testo = f.box.querySelector('#rc-testo').value;
  if(f.vista === 'modulo') _ricettaRaccogli(f);
  const r = f.vista === 'leggi' ? _ricetteMemoria().find(x => x.id === f.id) : null;
  const fai = async (lavoro) => { f.inCorso = true; _ricettaFoglioDisegna(); try { return await lavoro(); } finally { f.inCorso = false; if(_ricettaFoglio === f) _ricettaFoglioDisegna(); } };
  if(cosa === 'chiudi'){ f.chiudi(null); return; }
  if(cosa === 'porzioni') f.porzioni = Number(arg);
  if(cosa === 'mangiata') f.scegli = true;
  if(cosa === 'modifica'){ f.vista = 'modulo'; f.bozza = _ricettaBozza(r); f.box.scrollTop = 0; }
  if(cosa === 'mano'){ f.vista = 'modulo'; f.bozza = _ricettaBozza({ nome: '', tempo_min: null, ingredienti: [{ name: '', quantity: 0, unit: 'g', kcal: 0, protein: 0, carbs: 0, fat: 0 }], procedura: [], spezie: '', varianti: '', tag: [] }); }
  if(cosa === 'ingrediente') f.bozza.ingredienti.push({ name: '', quantity: 0, unit: 'g', kcal: 0, protein: 0, carbs: 0, fat: 0 });
  if(cosa === 'via') f.bozza.ingredienti.splice(Number(arg), 1);
  if(cosa === 'tag') f.bozza.tag = f.bozza.tag.includes(arg) ? f.bozza.tag.filter(t => t !== arg) : f.bozza.tag.concat(arg);
  if(cosa === 'tieni'){ if(await fai(() => ricettaStato(r.id, 'confermata'))){ showToast('È nel tuo ricettario', '✅'); f.chiudi(null); } return; }
  if(cosa === 'scarta'){ if(await fai(() => ricettaStato(r.id, 'scartata'))){ showToast('Tolta dalle proposte', '✅'); f.chiudi(null); } return; }
  if(cosa === 'togli'){
    f.chiudi(null);
    if(await chiediConferma(`«${r.nome}» esce dal ricettario. I pasti già registrati restano.`, { titolo: 'Togliere la ricetta?', ok: 'Togli', pericolo: true })) await ricettaStato(r.id, 'scartata');
    return;
  }
  if(cosa === 'slot'){ await fai(() => ricettaMangiata(_ricettaVista(f, r), arg)).then(ok => { if(ok) f.chiudi(null); }); return; }
  if(cosa === 'altra'){ f.vista = 'idea'; f.box.scrollTop = 0; }
  if(cosa === 'idea'){
    await fai(async () => {
      try { const b = await dispensaIdea(arg, f.gia); if(_ricettaFoglio === f){ f.gia.push(b.nome); f.idea = true; f.bozza = _ricettaBozza(b); f.vista = 'modulo'; f.box.scrollTop = 0; } }
      catch(e){ console.warn('[ricette] idea:', e); avvisa('Non mi è venuta una ricetta. ' + aiErrMsg(e.aiKind), { titolo: 'Riprova tra poco' }); }
    });
    return;
  }
  if(cosa === 'prepara'){
    if(!f.testo.trim()){ showToast('Scrivi prima la ricetta', '✍️'); return; }
    await fai(async () => {
      try { const b = await ricettaDaTesto(f.testo.trim()); if(_ricettaFoglio === f){ f.bozza = _ricettaBozza(b); f.vista = 'modulo'; f.box.scrollTop = 0; } }
      catch(e){ console.warn('[ricette] da testo:', e); avvisa('Non sono riuscito a mettere in ordine la ricetta. ' + aiErrMsg(e.aiKind), { titolo: 'Riprova o compila tu' }); }
    });
    return;
  }
  if(cosa === 'salva'){
    const b = f.bozza; b.ingredienti = b.ingredienti.filter(i => i.name);
    if(!b.nome){ showToast('Dai un nome alla ricetta', '✍️'); _ricettaFoglioDisegna(); return; }
    if(!b.ingredienti.length){ showToast('Scrivi almeno un ingrediente', '✍️'); _ricettaFoglioDisegna(); return; }
    const ok = await fai(async () => {
      let ingredienti;
      try { ingredienti = await Promise.all(b.ingredienti.map(_ricettaIngrediente)); }
      catch(e){ console.warn('[ricette] stima:', e); avvisa('Non sono riuscito a stimare i valori di un ingrediente: la ricetta non è ancora salvata. ' + aiErrMsg(e.aiKind), { titolo: 'Non salvata' }); return false; }
      return ricettaSalva({ ...b, ingredienti });
    });
    if(ok){ showToast('Ricetta salvata', '✅'); f.chiudi(null); }
    return;
  }
  _ricettaFoglioDisegna();
}

// Una porzione nella giornata di oggi, all'ora solita di quel pasto (o adesso, se quell'ora non è ancora arrivata)
async function ricettaMangiata(r, slot){
  const now = new Date(), ora = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'), info = MEAL_SLOTS.find(s => s.id === slot);
  const items = r.ingredienti.filter(i => i.quantity > 0).map(i => ({ ...i, source: 'manual' }));
  if(!info || !items.length) return false;
  return _confermaSalva({ tipo: 'pasto', slot, quando: info.time && info.time < ora ? info.time : ora, proposta: { items } });
}
