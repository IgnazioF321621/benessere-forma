// ═══════════════════════════════════════════════════════════
// NUTRITION · COSA HO IN CASA (Nutrition 310, 28 dicembre 2026)
// ═══════════════════════════════════════════════════════════
// Dentro la scheda «Ricette»: l'elenco degli ingredienti che la persona tiene di solito, ognuno c'è o è finito (tabella `dispensa`, senza quantità).
// Da qui escono le ricette che si possono fare adesso e «Un'idea da Pirsi», che si salva solo se la persona la conferma.
// Le scritture passano dalla coda (scriviConCoda) e l'elenco resta sul telefono: al supermercato la rete può mancare.
let _dispensaLetta = 0, _dispensaInLettura = false, _dispensaModifiche = 0, _dispensaFoglio = null;

const _dispensaChiave = () => 'zt_dispensa_' + ST.user.id;
const _dispensaOrdina = (l) => l.sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
function _dispensaMemoria(){
  if(!ST.user) return [];
  if(ST.dispensaDi !== ST.user.id){
    let v = null; try { v = JSON.parse(localStorage.getItem(_dispensaChiave())); } catch(e){}
    ST.dispensa = Array.isArray(v) ? v : []; ST.dispensaDi = ST.user.id; _dispensaLetta = 0;
  }
  return ST.dispensa;
}
function _dispensaMostra(){
  try { localStorage.setItem(_dispensaChiave(), JSON.stringify(ST.dispensa)); } catch(e){}
  if(ST.page === 'ricette') _ricetteDisegna();
  _dispensaFoglioDisegna();
}
async function dispensaCarica(){
  if(!ST.user || _dispensaInLettura || codaInAttesa() > 0) return;   // con salvataggi in attesa il database è più vecchio del telefono
  _dispensaMemoria();
  if(_dispensaLetta && Date.now() - _dispensaLetta < RICETTE_RILEGGI_MS) return;
  const chi = ST.user.id, prima = _dispensaModifiche;
  _dispensaInLettura = true;
  try {
    const { data, error } = await dbq('leggere cosa hai in casa', supa.from('dispensa').select('id,nome,in_casa').eq('user_id', chi).order('nome'));
    if(error || !ST.user || ST.user.id !== chi || prima !== _dispensaModifiche) return;
    _dispensaLetta = Date.now(); ST.dispensa = _dispensaOrdina(data || []);
  } finally { _dispensaInLettura = false; }
  _dispensaMostra();
}

// ═══ Quale ingrediente è quale ═══
// «Ceci (scolati)» e «Ceci», «Penne integrali» e «Pasta integrale», «Uovo» e «Uova» sono la stessa cosa. Una cosa in casa vale per
// l'ingrediente di una ricetta se tutte le sue parole ci sono: «Merluzzo» vale per «Bastoncini di merluzzo», «Nuggets di soia» no per «Straccetti di soia».
const _DISPENSA_CONTORNO = new Set('di del della dei delle d da il lo la i gli le un una e con senza al alla in integral congelat surgelat fresc scolat sgocciolat cott crud secc parboiled precott grigliat arrostit arrost sod strapazzat scatol bust barattol extravergin evo natural spicc filett fett fettin foglie succ mezz'.split(' '));
const _DISPENSA_SINONIMI = { spaghett: 'past', penn: 'past', fusill: 'past', rigaton: 'past', linguin: 'past', farfall: 'past', maccheron: 'past', tagliatell: 'past', pomodorin: 'pomodor', gamber: 'gamberett', gamberon: 'gamberett', };
// Un prodotto diverso da ciò di cui è fatto: i pomodori in casa non valgono per la passata
const _DISPENSA_DERIVATI = ['passat', 'sals', 'farin', 'latt', 'bevand', 'crem', 'burr', 'ol', 'brod', 'acet', 'concentrat', 'pest', 'yogurt'];
// Condimenti e odori: si danno per presenti, o si sostituiscono senza cambiare il piatto
const _DISPENSA_SCONTATI = ['ol', 'sal', 'pep', 'acq', 'spez', 'acet', 'prezzemol', 'basilic', 'rosmarin', 'origan', 'tim', 'salv', 'ment'];
function dispensaParole(nome){
  const s = String(nome || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*?\)/g, ' ').replace(/cous\s+cous/g, 'couscous');
  const p = s.split(/[^a-z]+/).filter(Boolean).map(x => x.length > 3 ? x.replace(/h?[aeiou]+$/, '') : x).map(x => _DISPENSA_SINONIMI[x] || x).filter(x => !_DISPENSA_CONTORNO.has(x));
  if(p[0] === 'ol') return ['ol'];   // extravergine, d'oliva, evo: sempre olio
  return [...new Set(p.length > 1 ? p.filter(x => x !== 'fagiol') : p)];
}
function dispensaVale(inCasa, ingrediente){
  const c = dispensaParole(inCasa), r = dispensaParole(ingrediente);
  return c.length > 0 && c.every(x => r.includes(x)) && !r.some(x => _DISPENSA_DERIVATI.includes(x) && !c.includes(x));
}
// Gli ingredienti di una ricetta che non risultano in casa
function dispensaManca(ricetta){
  const ho = _dispensaMemoria().filter(d => d.in_casa);
  return ricetta.ingredienti.map(i => i.name).filter(n => { const p = dispensaParole(n); return p.length && !_DISPENSA_SCONTATI.includes(p[0]) && !ho.some(d => dispensaVale(d.nome, n)); });
}
const _dispensaMancaTesto = (m) => !m.length ? 'Hai tutto' : `Manca: ${m.map(x => x.replace(/\s*\(.*?\)/g, '').toLowerCase()).join(', ')}`;

// ═══ Nella scheda Ricette ═══
const DISPENSA_MAX_RIGHE = 6, DISPENSA_MAX_MANCA = 2;
function dispensaSezioneHTML(ricette){
  const tutte = _dispensaMemoria(), n = tutte.filter(d => d.in_casa).length;
  const apri = `<button class="hs-btn" onclick="dispensaApri()">${n ? 'Aggiorna' : 'Segna'}</button>`;
  if(!n) return _nsSezione('ns-3', 'Cosa ho in casa', '', _hsRiga('Segna cosa c\'è in cucina', 'Ti dico quali ricette puoi fare adesso', apri, 'dispensaApri()'));
  const voci = ricette.map(r => ({ r, m: dispensaManca(r) })).filter(v => v.m.length <= DISPENSA_MAX_MANCA && v.m.length < v.r.ingredienti.length)
    .sort((a, b) => a.m.length - b.m.length || (a.r.stato === 'confermata' ? 0 : 1) - (b.r.stato === 'confermata' ? 0 : 1) || a.r.nome.localeCompare(b.r.nome, 'it')).slice(0, DISPENSA_MAX_RIGHE);
  const righe = voci.map(({ r, m }) => _hsRiga(r.nome, _dispensaMancaTesto(m), '<span class="ns-freccia" aria-hidden="true">›</span>', `ricettaApri('${esc(r.id)}')`)).join('');
  return _nsSezione('ns-3', 'Con quello che ho in casa', `${fmtNum(n)} ${n === 1 ? 'ingrediente' : 'ingredienti'} in casa. Olio, sale, spezie ed erbe li do per presenti.`,
    (righe || '<p class="ns-vuoto">Nessuna delle tue ricette è vicina a quello che hai. Chiedi un\'idea nuova.</p>') + `<div class="hs-scorciatoie"><button onclick="dispensaIdeaApri()">Un'idea da ${COACH_NAME}</button></div>`, apri);
}

// ═══ Le scritture ═══
// Prima sul telefono, poi nel database; se il database rifiuta torna com'era solo ciò che è stato toccato
async function _dispensaScrivi(operazione, ids, dopo, op){
  const prima = _dispensaMemoria().filter(d => ids.includes(d.id));
  _dispensaModifiche++;
  ST.dispensa = _dispensaOrdina(dopo(ST.dispensa)); _dispensaMostra();
  const res = await scriviConCoda(operazione, { tabella: 'dispensa', ...op });
  _dispensaModifiche++;
  if(res.error){ ST.dispensa = _dispensaOrdina(ST.dispensa.filter(d => !ids.includes(d.id)).concat(prima)); _dispensaMostra(); }
  return !res.error;
}
const _dispensaAdesso = () => new Date().toISOString();
function dispensaSegna(id, in_casa){
  return _dispensaScrivi('segnare l\'ingrediente', [id], l => l.map(d => d.id === id ? { ...d, in_casa } : d), { tipo: 'update', righe: { in_casa, updated_at: _dispensaAdesso() }, filtri: [['id', id], ['user_id', ST.user.id]] });
}
function dispensaTutto(in_casa){
  return _dispensaScrivi('segnare gli ingredienti', _dispensaMemoria().map(d => d.id), l => l.map(d => ({ ...d, in_casa })), { tipo: 'update', righe: { in_casa, updated_at: _dispensaAdesso() }, filtri: [['user_id', ST.user.id]] });
}
function dispensaTogli(id){
  return _dispensaScrivi('togliere l\'ingrediente', [id], l => l.filter(d => d.id !== id), { tipo: 'delete', filtri: [['id', id], ['user_id', ST.user.id]] });
}
// «ceci, uova, 2 avocado»: più cose insieme; quelle già in elenco si accendono, non si ripetono
async function dispensaAggiungi(testo){
  const nomi = String(testo).split(/[,;\n]+/).map(x => x.replace(/^[\s\-•]*(\d+\s+)?/, '').trim().slice(0, 80)).filter(Boolean), nuovi = [], lavori = [];
  nomi.forEach(n => {
    const nome = n.charAt(0).toUpperCase() + n.slice(1), uguale = (d) => d.nome.toLowerCase() === nome.toLowerCase(), c = _dispensaMemoria().find(uguale);
    if(c){ if(!c.in_casa) lavori.push(() => dispensaSegna(c.id, true)); }
    else if(!nuovi.some(uguale)) nuovi.push({ id: nuovoId(), nome, in_casa: true });
  });
  if(nuovi.length) lavori.push(() => _dispensaScrivi('aggiungere gli ingredienti', nuovi.map(d => d.id), l => l.concat(nuovi), { tipo: 'insert', righe: nuovi.map(d => ({ ...d, user_id: ST.user.id })) }));
  return (await Promise.all(lavori.map(f => f()))).every(Boolean);
}

// ═══ Il foglio ═══
function dispensaApri(){
  if(_dispensaFoglio) return;
  _csaFoglio((box, chiudi) => {
    box.classList.add('conf-foglio', 'rc-foglio');
    _dispensaFoglio = { box, chiudi, togli: false, testo: '' };
    box.addEventListener('click', e => { const b = e.target.closest('[data-di]'); if(b) _dispensaTocco(b.dataset.di, b.dataset.arg); });
    box.addEventListener('keydown', e => { if(e.key === 'Enter' && e.target.id === 'di-nuovo'){ e.preventDefault(); _dispensaTocco('aggiungi'); } });
    _dispensaFoglioDisegna();
  }).then(() => { _dispensaFoglio = null; });
}
function _dispensaFoglioDisegna(){
  const f = _dispensaFoglio; if(!f) return;
  const campo = f.box.querySelector('#di-nuovo'), scritto = campo ? campo.value : '', dentro = campo && document.activeElement === campo;
  const l = _dispensaMemoria(), n = l.filter(d => d.in_casa).length, scorri = f.box.scrollTop;
  const tasto = (cosa, testo, classe, arg) => `<button type="button" class="${classe}" data-di="${cosa}"${arg != null ? ` data-arg="${esc(String(arg))}"` : ''}>${testo}</button>`;
  const pillole = l.map(d => f.togli ? `<button type="button" class="rc-pill" data-di="via" data-arg="${esc(d.id)}" aria-label="Togli ${esc(d.nome)}">${esc(d.nome)} ×</button>`
    : `<button type="button" class="rc-pill" data-di="segna" data-arg="${esc(d.id)}" aria-pressed="${!!d.in_casa}">${esc(d.nome)}</button>`).join('');
  f.box.innerHTML = `<h3>Cosa ho in casa</h3><p>${f.togli ? 'Tocca quello che non vuoi più in elenco.' : l.length ? 'Tocca quello che c\'è: diventa verde. Quando finisce, toccalo di nuovo.' : 'Scrivi quello che hai, separato da virgole.'}</p>
    ${f.togli ? '' : `<div class="rc-aggiungi"><input class="inp" id="di-nuovo" aria-label="Aggiungi ingredienti" placeholder="Ceci, uova…" enterkeyhint="done">${tasto('aggiungi', 'Aggiungi', 'btn btn-ghost')}</div>`}
    ${l.length ? `<p class="rc-sotto">${n === 1 ? '1 in casa' : `${fmtNum(n)} in casa`} su ${fmtNum(l.length)}</p><div class="rc-scelte">${pillole}</div>` : ''}
    <div class="rc-tasti">${tasto('chiudi', 'Fatto', _rcPrimo)}${l.length ? `<div class="rc-due">${f.togli ? tasto('togli', 'Torna a segnare', _rcAltro) : tasto('tutto', n === l.length ? 'Spegni tutto' : 'Ho tutto', _rcAltro) + tasto('togli', 'Accorcia l\'elenco', _rcAltro)}</div>` : ''}</div>`;
  const nuovo = f.box.querySelector('#di-nuovo');
  if(nuovo){ nuovo.value = scritto; if(dentro) nuovo.focus(); }
  f.box.scrollTop = scorri;
}
async function _dispensaTocco(cosa, arg){
  const f = _dispensaFoglio; if(!f) return;
  const campo = f.box.querySelector('#di-nuovo'), scritto = campo ? campo.value.trim() : '';
  if(cosa === 'segna'){ const d = _dispensaMemoria().find(x => x.id === arg); if(d) dispensaSegna(arg, !d.in_casa); return; }
  if(cosa === 'via'){ dispensaTogli(arg); return; }
  if(cosa === 'tutto'){ dispensaTutto(_dispensaMemoria().some(d => !d.in_casa)); return; }
  if(cosa === 'togli'){ f.togli = !f.togli; _dispensaFoglioDisegna(); return; }
  if(cosa === 'aggiungi' || (cosa === 'chiudi' && scritto)){   // «Fatto» con qualcosa ancora scritto: non si perde
    if(!scritto){ showToast('Scrivi prima un ingrediente', '✍️'); return; }
    campo.value = '';
    const ok = await dispensaAggiungi(scritto), ora = f.box.querySelector('#di-nuovo');
    if(!ok){ if(ora && !ora.value) ora.value = scritto; return; }
  }
  if(cosa === 'chiudi') f.chiudi(null);
}

// ═══ Un'idea da Pirsi con quello che c'è ═══
// Le stesse quote del Piano: pranzo 35% e cena 25% della giornata (_pianoV4F2aTargets)
function dispensaIdeaApri(){ _ricettaApriFoglio({ vista: 'idea', gia: [] }); }
function _dispensaIdeaHTML(f){
  return `<h3>Un'idea con quello che hai</h3><p>${COACH_NAME} prepara una ricetta con gli ingredienti che hai in casa e i tuoi obiettivi. La guardi prima: entra nel ricettario solo se la salvi.</p>
    <h4>Per quale pasto?</h4><div class="rc-tasti rc-stretti">${f.inCorso ? _rcTasto('idea', 'La sto pensando…', _rcPrimo) : `<div class="rc-due">${_rcTasto('idea', 'Pranzo', _rcPrimo, 'pranzo')}${_rcTasto('idea', 'Cena', _rcPrimo, 'cena')}</div>`}${_rcTasto('chiudi', 'Annulla', _rcAltro)}</div>`;
}
async function dispensaIdea(pasto, evita){
  const p = ST.profile || {}, t = _pianoV4F2aTargets(ST.TARGET)[pasto === 'cena' ? 'dinner' : 'lunch'], ho = _dispensaMemoria().filter(d => d.in_casa).map(d => d.nome);
  const escluse = [].concat(p.intolleranze || []).filter(Boolean).join(', ');
  const nomi = [..._ricetteMemoria().map(r => r.nome), ...evita].slice(-30);
  const prompt = `Inventa UNA ricetta per ${pasto === 'cena' ? 'la cena' : 'il pranzo'}, in italiano semplice.

Ingredienti in casa (usa SOLO questi, più olio, sale, spezie, erbe e acqua; non servono tutti):
${ho.join(', ')}

Regole:
- Veloce e semplice, 3-6 ingredienti, che stiano bene insieme in un piatto vero.
- Per UNA porzione, vicino a ${t.kcal} kcal, ${t.protein} g di proteine, ${t.carbs} g di carboidrati, ${t.fat} g di grassi.
- ${p.dieta ? `Regime alimentare: ${p.dieta}. ` : ''}${escluse ? `VIETATO, anche in tracce: ${escluse}. ` : ''}Niente pesce crudo.
- Diversa da: ${nomi.join('; ') || 'nessuna'}.
- Procedura in 3-6 passaggi brevi. Quantità realistiche; pasta, riso e couscous a peso secco. Unità: "g", "ml", "pz".
- Sale, spezie ed erbe vanno in "spezie", non fra gli ingredienti. L'olio sì, coi grammi.
- "tag": solo tra ${RICETTE_TAG.map(x => `"${x}"`).join(', ')}, quelli che valgono davvero (Veloce = entro 20 minuti; Vegetariana = senza carne né pesce).

${_RICETTA_JSON}`;
  return _ricettaDaCoach(prompt);
}
