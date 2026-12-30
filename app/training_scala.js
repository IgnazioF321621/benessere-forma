// ═══════════════════════════════════════════════════════════
// TRAINING — Programma, Progressione e seduta nella veste «verde unico» (25 dicembre 2026, disegno approvato da Ignazio)
// ═══════════════════════════════════════════════════════════
// Un cerchio solo per schermata, coi suoi dati: Programma = le sedute della settimana · seduta = le serie fatte · recupero = i secondi
// che restano · Progressione = gli esercizi che crescono. Il corallo è solo di quello che conta adesso.
// La GIF dell'esercizio si vede SEMPRE, nella serie e nel recupero (Ignazio, 25 dicembre 2026).
// Qui solo disegno e scelte di ordine: dati, regole e scritture sono quelli di app/training.js, che con la veste accesa chiama queste
// funzioni. I pezzi in comune (cerchio, «Adesso», righe) stanno in app/home_scala.js e app/nutrition_scala.js; l'aspetto in app/stile.css (ts-).

const _TS_BREVI = ['Dom','Lun','Mar','Mer','Gio','Ven','Sab'];
const _TS_MUSCOLI = { 'deltoidi laterali':'Spalle, lati', 'deltoidi posteriori':'Spalle, dietro', quadricipiti:'Quadricipiti', ischiocrurali:'Femorali' };
const _tsMaiuscola = (t) => String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1);
const _tsMuscolo = (g) => _TS_MUSCOLI[g] || _tsMaiuscola(g);
const _tsVeste = _nsVeste;
const _tsLavoro = (sid) => !!sid && !/^(rest|recovery)/.test(sid);
const _tsNome = (sid) => (getTrainingSession(sid) || {}).name || 'Allenamento';
const _tsMinuti = (sid) => { const s = getTrainingSession(sid); return s ? minutiSeduta(s, sid) : 0; };
const _tsOra = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const _tsAttr = (t) => String(t).replace(/'/g, "\\'");
// In cima alla pagina: lì stanno il cerchio e «Adesso»
function _tsInCima(){ requestAnimationFrame(() => { try { window.scrollTo({ top:0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } catch(e){} }); }

function _tsTesta(attiva){
  return `<header class="ns-testa"><h1>Training</h1><nav class="ns-schede" aria-label="Schede di Training">${[['piano', 'Programma'], ['progressione', 'Progressione']].map(([id, n]) =>
    `<button class="${id === attiva ? 'on' : ''}"${id === attiva ? ' aria-current="page"' : ''} onclick="ST.trainTab='${id}';renderTraining();">${n}</button>`).join('')}</nav></header>`;
}
// Le frasi brevi del registro («S2 · 9r · S3: 10 reps · RIR 3») in parole intere
const _tsParole = (t) => String(t || '').replace(/^Serie \d+: S(\d+) · /, 'Serie $1: ').replace(/(^| · )S\d+: /g, '$1ora ').replace(/(\d)r\b/g, '$1 ripetizioni').replace(/\breps\b/g, 'ripetizioni').replace(/\bRIR (\d)/g, 'margine $1').replace(/\b1 ripetizioni\b/g, '1 ripetizione').replace(/^ora /, 'Ora ');
const _tsAttrezzi = (a) => _nsMinuscola(_attrezziTesto(a)).replace(/ · (.)/g, (_, c) => ', ' + c.toLowerCase());
const _tsColonne = (sx, dx) => `<div class="ns-cor"><div class="ns-sx">${sx}</div><div class="ns-dx">${dx}</div></div>`;

// ═══ PROGRAMMA ═══
// Le sedute previste nei giorni scelti (la regola del calendario, shared/rotazione.js); senza giorni scelti non c'è niente da prevedere
function _tsPreviste(hd){
  const p = ST.profile || {}, giorni = ZTRotazione.giorniScelti(p.train_giorni);
  if(!giorni || !hd || hd.errore || (ST.schedaAttiva && !ST.schedaAttiva.scheda)) return [];
  return ZTRotazione.sedutePreviste({ allenamenti: hd.ultimi || [], ciclo: getRotationCycle(), oggi: todayKey(), giorni, settimane: 1,
    facoltativa: !!(ST.userTrainingSessions && ST.userTrainingSessions[ZTRotazione.FACOLTATIVA]), profile: p, fattaOggi: hd.inProgress ? hd.lastSession : null });
}
// La settimana da lunedì: { data, sid, stato } per ogni giorno; stato: fatta · corso · adesso · prevista · riposo
function _tsSettimana(hd){
  const oggi = todayKey(), lun = wpMonday(), fatte = {};
  (ST.trainAllCompleted || []).concat((hd && hd.ultimi || []).filter(w => w.completed)).forEach(w => {
    if(w.date < lun) return;
    fatte[w.date] = fatte[w.date] || [];
    if(!fatte[w.date].includes(w.session_type)) fatte[w.date].push(w.session_type);
  });
  const previste = _tsPreviste(hd), fermo = pausaAttivaPer('allenamento') || !!getInjuryPeriod();
  return Array.from({ length:7 }, (_, i) => {
    const data = ZTQuadro.addDays(lun, i), f = (fatte[data] || []).slice().sort((a, b) => _tsLavoro(b) - _tsLavoro(a));
    if(data === oggi && hd && hd.inProgress) return { data, sid: hd.lastSession, stato:'corso' };
    if(f.length) return { data, sid: f[0], stato:'fatta', lavori: f.filter(_tsLavoro).length };
    const v = previste.find(x => x.date === data);
    if(data === oggi && v && !fermo) return { data, sid: v.sid, stato:'adesso' };
    if(data > oggi && v) return { data, sid: v.sid, stato:'prevista' };
    return { data, sid:null, stato:'riposo' };
  });
}
function _tsConto(sett, hd){
  const t = ((ST.weeklyPicture || {})[wpMonday()] || {}).training, giorni = ZTRotazione.giorniScelti((ST.profile || {}).train_giorni);
  const fatte = sett.reduce((n, g) => n + (g.stato === 'fatta' ? g.lavori : 0), 0);
  const previste = Math.max(fatte, (t && t.sessions_planned) || (giorni ? giorni.length : ZTQuadro.workPerGiroForCycle(ST.userSessionCycle)) || 0);
  return { fatte, previste, oggi: !!hd && !hd.errore && !hd.notStarted && !hd.doneToday && sett.some(g => g.stato === 'adesso' || g.stato === 'corso') };
}

// ── Le serie della settimana, dalle serie registrate davvero (una lettura sola, rifatta dopo ogni serie salvata o tolta) ──
async function tsLeggiSettimana(){
  const lun = wpMonday();
  if(ST.tsSerie && ST.tsSerie.lun === lun) return;
  const s = ST.tsSerie = { lun, righe:null };
  if(!ST.user || ST.user.id === 'test-user-001'){ s.righe = []; return; }
  const r = await dbq('leggere le serie della settimana', supa.from('training_logs').select('exercise_name, exercise_code, date').eq('user_id', ST.user.id).gte('date', lun), { silenzioso:true });
  if(ST.tsSerie !== s) return;
  if(r.error) s.errore = true; else s.righe = r.data || [];
  if(ST.page === 'training' && !ST.trainSession) renderTraining();
}
// Quante serie per muscolo: fatte, oggi, nei prossimi giorni. Il conto è quello del generatore (volumeSettimanale)
function _tsMuscoli(sett){
  const info = (ex) => (ex && ex.codice && ST.catalogInfoByCodice instanceof Map) ? ST.catalogInfoByCodice.get(ex.codice) : null;
  const conta = (ex) => volumeSettimanale([{ id:'', type:'', exercises: ex }], info), righe = (ST.tsSerie && ST.tsSerie.righe) || [], oggi = todayKey();
  const fatte = conta(righe.map(r => { const codice = r.exercise_code || _codiceDaNome(r.exercise_name), s = findExInAllSessions(r.exercise_name); return Object.assign({}, s && s.ex, { codice, sets:1 }); }));
  const g = sett.find(x => x.data === oggi && (x.stato === 'adesso' || x.stato === 'corso')), eser = (sid) => ((getTrainingSession(sid) || {}).exercises || []);
  const oggiEx = g ? conta(eser(g.sid).map(e => ({ ...e, sets: Math.max(0, (Number(e.sets) || 0) - _serieFatteOggi(g.sid, e.name)) }))) : {};
  const poi = conta([].concat(...sett.filter(x => x.stato === 'prevista').map(x => eser(x.sid))));
  return _volumeScheda().map(r => ({ gruppo: r.gruppo, minimo: r.minimo, scheda: r.serie, sotto: r.sotto, fatte: fatte[r.gruppo] || 0, oggi: oggiEx[r.gruppo] || 0, poi: poi[r.gruppo] || 0 }));
}
function _tsMuscoliHTML(m){
  if(!ST.schedaAttiva || !ST.schedaAttiva.scheda || !m.some(r => r.scheda > 0)) return '';
  if(!ST.tsSerie || (!ST.tsSerie.righe && !ST.tsSerie.errore)) return _nsSezione('ns-3', 'Serie per muscolo', '', '<p class="ns-vuoto">Sto contando le serie…</p>');
  if(ST.tsSerie.errore) return _nsSezione('ns-3', 'Serie per muscolo', '', '<p class="ns-vuoto">Non riesco a leggere le serie di questa settimana.</p>', '<button class="hs-link" onclick="ST.tsSerie=null;renderTraining()">Riprova</button>');
  const n = (v) => String(v).replace('.', ','), min = m[0].minimo, max = Math.max(min * 1.25, ...m.map(r => r.fatte + r.oggi + r.poi)), w = (v) => (v / max * 100).toFixed(1) + '%';
  const sotto = m.filter(r => r.sotto), parti = ['Fatte questa settimana', m.some(r => r.oggi) && 'a righe quelle di oggi', m.some(r => r.poi) && 'tratteggiate quelle dei prossimi giorni'].filter(Boolean).join(', ');
  const righe = m.map(r => `<div class="ts-m" title="${esc(_tsMuscolo(r.gruppo))}: ${n(r.fatte)} fatte, ${n(r.oggi)} oggi, ${n(r.poi)} nei prossimi giorni"><span>${esc(_tsMuscolo(r.gruppo))}</span><em>${r.fatte ? `<i style="width:${w(r.fatte)}"></i>` : ''}${r.oggi ? `<i class="ns-striscia" style="width:${w(r.oggi)}"></i>` : ''}${r.poi ? `<i class="ts-poi" style="width:${w(r.poi)}"></i>` : ''}</em><b>${n(r.fatte)}</b></div>`).join('');
  const frase = sotto.length ? `Nella scheda ${sotto.length === 1 ? 'resta sotto il minimo' : 'restano sotto il minimo'}: ${sotto.map(r => _nsMinuscola(_tsMuscolo(r.gruppo))).join(' · ')}.` : 'Con tutte le sedute della scheda ogni muscolo arriva al minimo.';
  const conto = ST.trainVolumeOpen ? `<div class="ts-spiega"><p>Il minimo dipende dal tuo obiettivo: circa 10 serie a settimana per crescere, 6-8 per mantenere. Un esercizio che muove più muscoli conta per intero sul principale e a metà su quelli che aiutano. Il blocco nuovo riempie da solo quello che manca: prima una serie in più, poi un esercizio.</p>
    <p><b>Nella scheda intera:</b> ${m.map(r => `${_nsMinuscola(_tsMuscolo(r.gruppo))} ${n(r.scheda)}`).join(' · ')}.</p></div>` : '';
  return _nsSezione('ns-3', 'Serie per muscolo', parti, `<div class="ts-mu" id="volume-card" style="--m:${(min / max).toFixed(3)}"><u>minimo ${min}</u>${righe}</div><p class="ns-zona ts-frase">${frase}</p>${conto}`,
    `<button class="hs-link" aria-expanded="${!!ST.trainVolumeOpen}" onclick="ST.trainVolumeOpen=!ST.trainVolumeOpen;renderTraining();">${ST.trainVolumeOpen ? 'Chiudi' : 'Come si conta'}</button>`);
}

// ── Adesso: la seduta proposta, la stessa della Home (sedutaProposta) ──
function _tsPerche(sid, m, sett){
  const s = getTrainingSession(sid), parti = [], arrivano = (ST.tsSerie && ST.tsSerie.righe ? m : []).filter(r => r.oggi && r.fatte < r.minimo && r.fatte + r.oggi >= r.minimo).map(r => _nsMinuscola(_tsMuscolo(r.gruppo)).split(',')[0]);
  const chi = [...new Set(arrivano)].slice(0, 3), soft = getSoftReturn();
  if(soft) parti.push('È la prima settimana leggera dopo lo stop.');
  else if(getCycleWeekInfo().isScarico) parti.push('È la settimana di scarico: carichi più leggeri, senza arrivare al limite.');
  if(chi.length) parti.push(`Con questa ${_nsElenco(chi)} ${chi.length === 1 && !/[ie]$/.test(chi[0]) ? 'arriva' : 'arrivano'} al minimo della settimana.`);
  else if(!parti.length && s) parti.push(`${(s.exercises || []).length} esercizi${s.rir != null ? `, fermandoti ${rirSedutaOggi(s)} ripetizioni prima del limite` : ''}.`);
  return parti.join(' ');
}
function _tsAdessoHTML(hd, m, sett){
  const altra = ['Altra seduta', "document.getElementById('ts-sedute').scrollIntoView({behavior:'smooth'})"], riposo = ['Oggi riposo', 'markRestChosen()'];
  if(hd == null) return _nsAdessoHTML({ calmo:true, titolo:'Sto caricando la tua settimana…' });
  if(hd.errore) return _nsAdessoHTML({ tipo:'', titolo:'Non riesco a leggere gli allenamenti', perche:'Controlla la rete e riprova: non si è perso niente.', tasto:'Riprova', fai:'loadTrainingHomeData().then(renderTraining)', altri:[altra] });
  const apri = (sid) => `openTrainingSession('${sid}')`, ora = _hsMin((ST.profile || {}).train_orario), titolo = (sid) => { const n = _tsMinuti(sid); return `${_tsNome(sid)}${n ? `, ${n} minuti` : ''}`; };
  if(hd.inProgress){
    const s = getTrainingSession(hd.lastSession), tot = ((s && s.exercises) || []).reduce((a, e) => a + (Number(e.sets) || 0), 0);
    return _nsAdessoHTML({ tipo:'In corso', titolo:_tsNome(hd.lastSession), perche: tot ? `Hai fatto ${_nsPiu(hd.serieOggi || 0, 'serie', 'serie')} su ${tot}.` : 'La seduta è aperta.', tasto:'Riprendi la seduta', fai:apri(hd.lastSession), altri:[altra] });
  }
  if(pausaAttivaPer('allenamento')) return _nsAdessoHTML({ calmo:true, titolo:'Sei in pausa', perche:'Il blocco è fermo: riprendi da dove eri. Se vuoi allenarti lo stesso, le sedute sono qui sotto.' });
  if(getInjuryPeriod()) return _nsAdessoHTML({ calmo:true, titolo:'Oggi pensi a guarire', perche:'Quando stai bene tocca «Sto bene, riprendo».' });
  const prossima = sett.find(g => g.stato === 'prevista'), sid = sedutaProposta();
  const poi = prossima ? `La prossima è ${_tsNome(prossima.sid)}, ${prossima.data === _giornoAccanto(todayKey(), 1) ? 'domani' : _HS_GIORNI[_nsDi(prossima.data).getDay()].toLowerCase()}${ora ? ' alle ' + ora : ''}.` : sid && !/^rest/.test(sid) ? `La prossima è ${_tsNome(sid)}.` : '';
  if(hd.doneToday) return _nsAdessoHTML({ calmo:true, titolo:`Oggi hai fatto ${_tsNome(hd.lastSession)}`, perche: poi });
  if(!sid || /^rest/.test(sid)) return _nsAdessoHTML({ calmo:true, titolo:'Oggi riposo', perche:`Il recupero fa parte del programma. ${poi}` });
  return _nsAdessoHTML({ tipo:`${_HS_GIORNI[new Date().getDay()]}${ora ? ', ' + ora : ''}`, titolo: titolo(sid), perche: hd.notStarted ? 'È la prima seduta del programma: parti leggero e prendi le misure.' : _tsPerche(sid, m, sett), tasto:'Inizia la seduta', fai:apri(sid), altri:[altra, riposo] });
}

// ── La settimana: sette giorni, il cerchio grande quanto le serie della seduta ──
function _tsGiorniHTML(sett){
  const oggi = todayKey(), giorni = ZTRotazione.giorniScelti((ST.profile || {}).train_giorni);
  const celle = sett.map(g => {
    const serie = g.sid ? ((getTrainingSession(g.sid) || {}).exercises || []).reduce((a, e) => a + (Number(e.sets) || 0), 0) : 0;
    const d = g.stato === 'riposo' ? 8 : _tsLavoro(g.sid) ? Math.max(26, Math.min(46, Math.round(Math.sqrt(serie) * 9.5))) : 22, cl = { fatta:'', corso:'ns-ades', adesso:'ns-ades', prevista:'ns-poi', riposo:'ts-no' }[g.stato];
    const nome = g.sid ? _tsNome(g.sid).replace(/^Upper Pump$/, 'Pump').replace(/^Recovery Day$/, 'Recupero') : '', dow = _TS_BREVI[_nsDi(g.data).getDay()];
    const detto = { fatta:'fatta', corso:'in corso', adesso:'oggi', prevista:'prevista', riposo:'riposo' }[g.stato];
    const tocco = g.stato === 'fatta' ? `openDayDetail('${g.data}')` : g.sid ? `openTrainingSession('${g.sid}')` : '';
    return `<button class="${g.data === oggi ? 'ts-oggi' : ''}"${tocco ? ` onclick="${tocco}"` : ' disabled'} aria-label="${_HS_GIORNI[_nsDi(g.data).getDay()]}: ${esc(nome)} ${detto}"><span><i class="ns-d ${cl}" style="--d:${d}px"></i></span>${dow}<small>${esc(nome)}</small></button>`;
  }).join('');
  return _nsSezione('ns-3', 'La settimana', giorni ? 'Tocca un giorno per rileggere o aprire la seduta' : 'Scegli i giorni nelle Impostazioni e qui vedi anche le prossime sedute', `<div class="ts-sett">${celle}</div>`);
}

// ── Il blocco: sei settimane ──
function _tsBloccoHTML(){
  const w = getCycleWeekInfo().weekNum, alte = [62, 74, 88, 100, 116, 46], nomi = ['Base', '+1 rip.', '+1 serie', '+1 rip.', 'Picco', 'Scarico'];
  const frase = w === 6 ? 'Adesso scarico: carichi più leggeri e almeno 3 ripetizioni di margine.' : `Adesso il margine è di ${_nsPiu(ZTQuadro.rirSettimana(w, 2), 'ripetizione', 'ripetizioni')} nelle sedute di forza e ${ZTQuadro.rirSettimana(w, 1)} in quelle di ipertrofia.`;
  return _nsSezione('ns-4', 'Il blocco, sei settimane', 'Cinque a salire, poi una di scarico', `<div class="ts-bl">${nomi.map((n, i) => `<div class="${i + 1 === w ? 'ts-qui' : i + 1 < w ? 'ts-fatta' : ''}"><i class="${i + 1 === w ? 'ns-striscia' : ''}" style="height:${alte[i]}px">${i + 1}</i>${n}</div>`).join('')}</div><p class="ns-zona ts-frase">${frase}</p>`,
    `<button class="hs-link" onclick="showInfoModal('scarico')">Perché</button>`);
}

// ── Tutte le sedute della scheda, i recuperi, la Upper Pump ──
function _tsSeduteHTML(sett){
  const ciclo = getRotationCycle(), fac = ZTRotazione.FACOLTATIVA, oggi = todayKey(), ultima = ST.sessionLastCompletion || {};
  const sid = [...new Set(ciclo.filter(_tsLavoro).concat(ST.userTrainingSessions && ST.userTrainingSessions[fac] ? [fac] : [], ciclo.filter(x => /^recovery/.test(x)), ['recoveryUpper', 'recoveryLower']))].filter(x => getTrainingSession(x));
  const riga = (id) => {
    const s = getTrainingSession(id), n = (s.exercises || []).length, d = ultima[id], g = sett.find(x => x.sid === id && x.stato !== 'fatta');
    const quando = d === oggi ? 'Fatta oggi' : g ? (g.data === oggi ? 'Oggi' : _HS_GIORNI[_nsDi(g.data).getDay()]) : d ? `Ultima volta ${fmtDate(d)}` : '';
    const tipo = id === fac ? 'Facoltativa, spalle e braccia' : s.type === 'Recupero' ? 'Recupero' : s.type || '';
    return _hsRiga(id === 'recoveryLower' ? `${s.name}, parte bassa` : /^recovery/.test(id) ? `${s.name}, parte alta` : s.name, `${[tipo, `${n} esercizi`, `${s.type === 'Recupero' ? 25 : minutiSeduta(s, id)} minuti`].filter(Boolean).join(', ')}${quando ? '. ' + quando : ''}`, '<i class="ns-freccia" aria-hidden="true">›</i>', `openTrainingSession('${id}')`);
  };
  return `<div class="ns-4" id="ts-sedute">${_nsSezione('', 'Tutte le sedute', 'Ne puoi aprire una qualsiasi, quando vuoi', sid.map(riga).join(''))}</div>`;
}

function _tsAltroHTML(){
  const vive = _pausaVive(), stato = vive.some(z => z.attiva) ? 'In corso' : vive.length ? 'In programma' : 'Vacanza, viaggio, lavoro, malattia';
  const passo = (n, t) => `<li><b>${n}</b><span>${t}</span></li>`;
  const cresci = ST.trainComeCresciOpen ? `<div class="ts-spiega"><ol>${passo(1, 'Fai le serie fermandoti alle ripetizioni di margine della settimana (il RIR): con 2, smetti quando ne avresti ancora 2.')}${passo(2, 'Quando arrivi in cima alle ripetizioni con quel margine, fai un passo avanti. Quale te lo dico io: più carico, ritmo più lento, più ripetizioni o una variante più difficile.')}${passo(3, 'Riparti dal minimo delle ripetizioni e risali.')}</ol>
    <p>Un esempio, 4-6 ripetizioni: 5, 5, 5, 5. Poi 6, 6, 5, 5. Poi 6, 6, 6, 6. A quel punto sali di carico e riparti da 4, 4, 4, 4.</p><button class="hs-link" onclick="showInfoModal('progressione')">Leggi di più</button></div>` : '';
  return _nsSezione('ns-5', 'Altro', '', `${_hsRiga('Oggi riposo', 'Lo scegli tu, non sposta la rotazione', _hsBtn('Segna', 'markRestChosen()'))}
    ${_hsRiga('Riposo per infortunio', 'Dici la zona e per quanto ti fermi', _hsBtn('Segna', 'openInjuryModal()'))}
    ${_hsRiga('Mi fermo per un periodo', stato, _hsBtn(vive.length ? 'Modifica' : 'Imposta', 'apriPausa()'))}
    ${ST.schedaAttiva && ST.schedaAttiva.scheda ? `<div id="rinnova-riscaldamento">${_hsRiga('Riscaldamento', 'Esercizi nuovi, stessa durata', _hsBtn('Rinnova', 'rinnovaRiscaldamento()'))}</div>` : ''}
    ${_hsRiga('Come cresci', 'Prima le ripetizioni, poi il carico', _hsBtn(ST.trainComeCresciOpen ? 'Chiudi' : 'Leggi', 'toggleTrainComeCresci()'))}${cresci}`);
}

function tsProgrammaHTML(){
  const hd = ST.trainHomeData, sett = _tsSettimana(hd), c = _tsConto(sett, hd), w = getCycleWeekInfo().weekNum;
  tsLeggiSettimana();
  const m = _tsMuscoli(sett), q = c.previste ? c.fatte / c.previste : 0, qo = c.oggi && c.previste ? Math.min(1, (c.fatte + 1) / c.previste) : 0;
  const nome = ST.profile && ST.profile.train_start_date ? _nsMinuscola(_nomeBlocco(ST.profile.train_start_date)) : '';
  const cerchio = _nsCerchio('ts', [{ q: qo, cl:'ts-p-ora' }, { q, cl:'hs-p-tr' }], c.previste ? `${c.fatte} su ${c.previste}` : String(c.fatte), 'sedute questa settimana', 46);
  const avvisi = [_renderInjuryBar(), _renderPausaBar(), _renderBloccoNuovoCard(w === 6), _renderSerieForzaCard(), _renderTabataAParte()].filter(x => x.trim()).join('');
  return _tsTesta('piano') + _tsColonne(_nsHero(cerchio, [[`Settimana ${w} di 6`, `${nome}${w === 6 ? '<br>scarico' : ''}`]]) + _tsBloccoHTML() + _tsAltroHTML(),
    `<div class="ns-2">${_tsAdessoHTML(hd, m, sett)}</div>${avvisi ? `<div class="ns-2 ts-avvisi">${avvisi}</div>` : ''}${_tsGiorniHTML(sett)}${_tsMuscoliHTML(m)}${_tsSeduteHTML(sett)}`);
}

// ═══ LA SEDUTA ═══
// La GIF dell'esercizio: sempre in vista, nella serie e nel recupero. Se la rete non l'ha data si riprova da sola dopo 20 secondi.
const TS_GIF_RIPROVA_MS = 20000;
function _tsGif(ex){
  const k = ex.codice || ex.name, g = ST.exerciseGifCache[k];
  if(g && g.status === 'error' && Date.now() - (g.quando || 0) > TS_GIF_RIPROVA_MS) delete ST.exerciseGifCache[k];
  ensureRestGif(ex.name, ex.codice || null);
  const o = ST.exerciseGifCache[k] || {};
  if(o.status === 'cached' && o.url) return `<img class="ts-gif" src="${esc(o.url)}" alt="Come si fa: ${esc(ex.name)}" onerror="tsGifRotta(this)">`;
  return `<div class="ts-gif ts-gif-senza">${o.status === 'loading' ? 'Carico l\'immagine…' : o.status === 'error' ? 'Immagine non arrivata: serve la rete' : 'Immagine non ancora pronta per questo esercizio'}</div>`;
}
function tsGifRotta(img){ const d = document.createElement('div'); d.className = 'ts-gif ts-gif-senza'; d.textContent = 'Immagine non arrivata: serve la rete'; img.replaceWith(d); }
// A ogni ridisegno (un tocco su + o −) la GIF che si sta guardando resta la stessa e non riparte dal primo fotogramma
// I fogli e i blocchi di sempre (attivazione, riscaldamento, Tabata, infortunio, dettaglio del giorno) hanno colori scritti nell'HTML:
// dentro la veste diventano i suoi nomi, chiari e scuri. A veste spenta restano com'erano.
const _TS_COLORI = [[/([^-])color:#fff\b/gi, '$1color:var(--h-bg)'], [/background:\s*#fff\b/gi, 'background:var(--h-s)'], [/#1A1A1A\b/g, 'var(--h-t)'], [/#(?:2A7A6F|6FA99B|16A34A)\b/g, 'var(--h-testa)'], [/#(?:5A2A0A|3A1A0A|7A5500|BBB|9A9388)\b/g, 'var(--h-t2)'],
  [/#(?:D97706|C4880A|B84C2A|B45309|9A8F73|DC2626)\b/g, 'var(--h-ora-testo)'], [/#(?:F3EFE5|FEF3C7|FFF7E0|FFF7E6|F0F7F5|F1F8F4|F0F4F0|F0F6FA|FFE4D5|FFCAB0|E0F2EE|B5DFD5)\b/g, 'var(--h-solco)'], [/#(?:DDD|CCC|E5E7EB|F0B85A)\b/g, 'var(--h-l)'], [/#111\b/g, 'var(--h-testa)'], [/'Syne',\s*sans-serif/g, 'var(--font-casa)']];
const _tsColori = (html) => _TS_COLORI.reduce((h, [da, a]) => h.replace(da, a), html);
function _tsTieniGif(pagina, html){
  const vecchia = pagina.querySelector('img.ts-gif');
  pagina.innerHTML = _tsColori(html);
  const nuova = vecchia && pagina.querySelector('img.ts-gif');
  if(nuova && nuova.getAttribute('src') === vecchia.getAttribute('src')){ vecchia.alt = nuova.alt; nuova.replaceWith(vecchia); }
}

// Da quanto è cominciata la seduta: si segna alla prima cosa fatta (attivazione, riscaldamento, prima serie) e vale per il giorno
const _tsChiaveInizio = (sel) => `zt_seduta_inizio_${(ST.user && ST.user.id) || 'anon'}_${sel}_${todayKey()}`;
function tsSegnaInizio(sel){
  try {
    if(localStorage.getItem(_tsChiaveInizio(sel))) return;
    Object.keys(localStorage).filter(k => k.startsWith('zt_seduta_inizio_') && !k.endsWith(todayKey())).forEach(k => localStorage.removeItem(k));
    localStorage.setItem(_tsChiaveInizio(sel), String(Date.now()));
  } catch(e){}
}
function _tsPassati(sel){
  let da = 0; try { da = Number(localStorage.getItem(_tsChiaveInizio(sel))) || 0; } catch(e){}
  const min = da ? Math.floor((Date.now() - da) / 60000) : -1;
  return min >= 0 && min < 240 ? min : null;
}
// Quanto manca, sui tempi veri della scheda (durataSeduta) e sulle serie che restano
function _tsRestano(s, sel){
  const ex = (s.exercises || []).map(e => ({ ...e, sets: Math.max(0, (Number(e.sets) || 0) - _serieFatteOggi(sel, e.name)) })).filter(e => e.sets > 0);
  if(!ex.length) return 0;
  const cominciata = Object.keys(ST.trainLoggedSets).some(k => k.startsWith(sel + '_') && k.endsWith('_' + todayKey()));
  return minutiSeduta(cominciata ? { ...s, exercises: ex, warmup: [], finisher: null } : s, sel);
}
function _tsSerie(s, sel){
  const tot = (s.exercises || []).reduce((a, e) => a + (Number(e.sets) || 0), 0);
  return { tot, fatte: (s.exercises || []).reduce((a, e) => a + Math.min(Number(e.sets) || 0, _serieFatteOggi(sel, e.name)), 0) };
}
const _tsRecupero = () => { const cd = ST.trainCountdown; return cd && cd.blocco && !cd.done && document.documentElement.classList.contains('v5') ? cd : null; };
function _tsHeroSeduta(s, sel){
  const cd = _tsRecupero(), n = _tsSerie(s, sel), passati = _tsPassati(sel), restano = _tsRestano(s, sel), fine = restano ? [`${restano} min`, 'alla fine, circa'] : null;
  if(cd) return _nsHero(_nsCerchio('tr', [{ q: cd.total > 0 ? cd.seconds / cd.total : 0, cl:'ts-p-ora' }], _tsOra(cd.seconds), cd.blocco.prepara ? 'prepara il blocco ' + cd.blocco.prepara.lettera : 'recupero', 62), [[`${n.fatte} su ${n.tot}`, 'serie fatte'], fine]);
  return _nsHero(_nsCerchio('tf', [{ q: n.tot && n.fatte < n.tot ? (n.fatte + 1) / n.tot : 0, cl:'ts-p-ora' }, { q: n.tot ? n.fatte / n.tot : 0, cl:'hs-p-tr' }], `${n.fatte} su ${n.tot}`, 'serie fatte', 46), [passati != null ? [`${passati} min`, 'passati'] : null, fine]);
}
// Ogni secondo cambia solo il cerchio: la GIF non si tocca
function tsTicRecupero(){
  const h = document.querySelector('#ts-hero'), sel = ST.trainSession, s = sel && getTrainingSession(sel);
  if(!h || !s || !_tsRecupero()) return false;
  h.innerHTML = _tsHeroSeduta(s, sel);
  return true;
}
// Il recupero più lungo o più corto di 15 secondi
function tsRecupero(delta){
  const cd = ST.trainCountdown;
  if(!cd || cd.done) return;
  cd.endTime = Math.max(Date.now() + 1000, cd.endTime + delta * 1000);
  cd.seconds = Math.max(1, Math.ceil((cd.endTime - Date.now()) / 1000));
  cd.total = Math.max(cd.total, cd.seconds);
  for(let i = 1; i <= 5; i++) cd.prepBeeped[i] = cd.seconds <= i;
  tsTicRecupero();
}
// Che cosa mettere pronto per un esercizio: l'attrezzo e il carico (o l'elastico) che la riga «Adesso» proporrà
function _tsDaPreparare(sel, ex){
  const v = _valoriProposti(sel, ex.name, _serieFatteOggi(sel, ex.name) + 1), carico = v.versoBanda ? v.band : v.conCarico && v.resist > 0 ? `${v.resist} ${(ST.profile && ST.profile.unit) || 'lbs'}` : '';
  return _tsAttrezzi(ZTRotazione.attrezziDi([ex])).replace('niente: ', '') + (carico ? `, ${v.versoBanda ? 'banda ' + carico.toLowerCase() : carico}` : '');
}
function tsVediPrepara(nome){ ST.tsPrepara = nome; renderTraining(); }
// «Poi»: quello che tocca dopo il recupero, con la sua GIF, i numeri e cosa preparare
function _tsPoiHTML(cd, sel, a, testo){
  // Mentre si prepara un blocco si vedono tutti i suoi esercizi, ognuno con attrezzo e carico da preparare, non solo il primo (feedback 9bc4bfe5,
  // 26 dicembre 2026); al tocco la scheda mostra la GIF e i numeri di quello scelto (feedback 3e636d09, 28 dicembre). «Sono pronto» parte sempre dal primo.
  const voci = cd.blocco.prepara && a.blocco.voci.length > 1 ? a.blocco.voci : [], voce = voci.find(v => v.ex.name === ST.tsPrepara) || a.voce, altra = voce !== a.voce;
  voci.forEach(v => ensureRestGif(v.ex.name, v.ex.codice || null));
  const ex = voce.ex, safe = _tsAttr(ex.name), cue = ST.aiCue[`${sel}_${ex.name}`], prima = cd.daEx && _ultimaChiave(sel, cd.daEx);
  if(altra){ const r = rigaNumeriV5(ex.name, sel); testo = r ? varianteFacileHTML(ex.name, sel, r.testo + (r.ultima ? ` · ${r.ultima}` : '')) : ''; }
  const coppia = voci.length ? `<ul class="ts-insieme" aria-label="Esercizi del blocco ${a.blocco.lettera}">${voci.map(v => `<li><button aria-pressed="${v === voce}" data-ex="${esc(v.ex.name)}" onclick="tsVediPrepara(this.dataset.ex)"><b>${v.tag}</b><span>${nomeCortoConTag(v.ex.name)}<small>${esc(_tsDaPreparare(sel, v.ex))}</small></span></button></li>`).join('')}</ul>` : '';
  const prepara = cd.blocco.prepara && !coppia ? `Prepara: ${_tsAttrezzi(cd.blocco.prepara.attrezzi)}.` : '';
  return `<section class="hs-adesso ns-adesso ts-adesso" id="adesso5" aria-label="Poi"><p class="ns-ora-qui"><b>Poi</b>${voce.tag}, serie ${altra ? Math.min(Number(ex.sets) || 1, _serieFatteOggi(sel, ex.name) + 1) : a.serie} di ${ex.sets}</p>
    <h2><button onclick="openExerciseAI('${safe}','${sel}','','')">${nomeCortoConTag(ex.name)}</button></h2>${coppia}${_tsGif(ex)}
    ${testo ? `<p class="ts-riferimento" id="adesso5-riferimento">${testo}</p>` : ''}${prepara ? `<p>${esc(prepara)}</p>` : ''}
    <button class="hs-vai" id="ts-pronto" onclick="skipCountdown()">Sono pronto</button>
    <div class="hs-altri"><button onclick="tsRecupero(-15)">− 15 secondi</button><button onclick="tsRecupero(15)">+ 15 secondi</button></div>
    ${prima ? `<button class="hs-link ts-correggi" onclick="ST.tsAperto=ST.trainCountdown.daEx;editLog('${_tsAttr(prima)}');">Correggi la serie appena fatta</button>` : ''}
    ${ex.alert ? `<p class="ts-attento">${ex.alert}</p>` : ''}${cue ? `<p class="ts-cue"><b>${esc(COACH_NAME)}:</b> ${String(cue).replace(/\n/g, '<br>')}</p>` : ''}</section>`;
}
// Il registro completo della serie, uguale nella scheda «Adesso» e nella riga dell'esercizio
function _tsRegistro(ex, sel, setNum){
  const pr = ex.reps ? parseRepsRange(ex.reps) : null, unit = (ST.profile && ST.profile.unit) || 'lbs';
  return _registroV5(ex, setNum, !!(pr && pr.kind === 'seconds') || !!ex.isTimed, pr, bandaDi(ex.name, sel, ex), unit, RESIST_VALUES.map(v => `<option value="${v}" ${ST.trainLogResist === v ? 'selected' : ''}>${v}</option>`).join(''));
}

// ── Una riga dell'elenco: il nome, i numeri, i pallini delle serie; al tocco si apre e c'è tutto il resto ──
function tsApri(nome){ ST.tsAperto = ST.tsAperto === nome ? null : nome; renderTraining(); }
function _tsFatteTesto(sel, ex){
  const serie = Object.keys(ST.trainLoggedSets).filter(k => k.startsWith(`${sel}_${ex.name}_`) && k.endsWith(`_${todayKey()}`)).sort((a, b) => parseInt(a.split('_').slice(-2)[0], 10) - parseInt(b.split('_').slice(-2)[0], 10)).map(k => ST.trainLoggedSets[k]);
  const gruppi = [];
  serie.forEach(d => { const c = caricoTesto((d.band_color && BAND_COLORS.includes(d.band_color)) ? d.band_color : d.resistance), r = _repsTesto(d, ''), g = gruppi[gruppi.length - 1]; if(g && g.c === c) g.r.push(r); else gruppi.push({ c, r:[r] }); });
  return gruppi.map(g => g.c ? `${g.c} × ${g.r.join(', ')}` : `${g.r.join(', ')}${g.r.some(r => /[a-z]/i.test(r)) ? '' : ' ripetizioni'}`).join(' · ');
}
// o: { ex, sel, tag, riemp, serie: html delle serie fatte, qui, aperto, dettagli, note, registro, prossima }
function tsEsercizioHTML(o){
  const ex = o.ex, safe = _tsAttr(ex.name), tot = Number(ex.sets) || 0, fatte = _serieFatteOggi(o.sel, ex.name), tutte = fatte >= tot;
  const sotto = fatte ? _tsFatteTesto(o.sel, ex) : [`${tot} × ${_bersaglioReps(ex)}`, String(ex.eq || '').toLowerCase()].filter(Boolean).join(', ');
  const aperto = o.aperto || ST.tsAperto === ex.name;
  return `<div class="ts-es exercise-card${o.qui ? ' ts-es-qui' : ''}${tutte ? ' done' : ''}" id="excard-${ex.name.replace(/[^a-zA-Z0-9]/g, '_')}">
    <button class="ts-es-testa" aria-expanded="${aperto}" data-ex="${esc(ex.name)}" onclick="tsApri(this.dataset.ex)"><b class="ts-tag">${o.tag}</b><span><b>${nomeCortoConTag(ex.name)}</b><small>${esc(sotto)}</small>${ex.oggiAlPostoDi ? `<small>Oggi al posto di ${esc(ex.oggiAlPostoDi.name)}</small>` : ''}${o.riemp ? '<small>Riempitivo leggero: si fa nel recupero degli altri due</small>' : ''}
      <span class="ts-pallini" aria-label="${fatte} serie su ${tot}">${Array.from({ length: Math.max(tot, fatte) }, (_, i) => `<i class="${i < fatte ? 'ts-f' : i === fatte && o.qui ? 'ts-o' : ''}"></i>`).join('')}</span></span><i class="ns-freccia" aria-hidden="true">${aperto ? '⌃' : '›'}</i></button>
    ${aperto ? `<div class="ts-es-dentro">${o.dettagli}${o.serie ? `<div class="ts-serie">${o.serie}</div>` : ''}${o.registro || `<div class="ts-es-tasti">${tutte ? '' : `<button class="hs-btn" onclick="openTrainExec('${o.sel}','${safe}',${fatte + 1});">Inizia la serie ${fatte + 1}</button>`}<button class="hs-btn" onclick="openExerciseAI('${safe}','${o.sel}','','')">Come si fa</button>${tutte ? '' : `<button class="hs-btn" onclick="apriCambioOggi('${o.sel}','${safe}')">Cambia per oggi</button>`}<button class="hs-btn" onclick="openNoteEditor('${safe}')">Nota</button></div>`}${o.note}</div>` : ''}</div>`;
}

function _tsBloccoTesta(b, sel){
  const fatto = b.voci.every(v => _serieFatteOggi(sel, v.ex.name) >= (Number(v.ex.sets) || 0));
  const giro = b.voci.length > 1 ? `Un giro ogni ${restSecToCompact(b.giro)}, ${b.voci[0].pausa} secondi fra un esercizio e l'altro` : `Recupero ${restSecToCompact(b.voci[0].pausa)} fra le serie`;
  return `<div class="ts-blocco${fatto ? ' finito' : ''}" id="blocco5-${b.lettera}"><h3>${esc(b.titolo)}</h3><small>${fatto ? 'fatto' : `circa ${b.minuti} min`}</small>${fatto ? '' : `<p><b>Prepara</b> ${esc(_tsAttrezzi(b.attrezzi))}. ${giro}.</p>`}</div>`;
}

// d: { s, sel, blocchi, righe {nome: html}, avvisi, prima, finisher, recupero (html della seduta di recupero) }
function tsSedutaHTML(d){
  const { s, sel } = d, info = (t, k) => `<button class="hs-link" onclick="showInfoModal('${k}')">${t}</button>`;
  const tipo = [s.type && s.type !== 'Recupero' ? s.type : 'Recupero attivo', s.rir != null ? `${rirSedutaOggi(s)} ripetizioni di margine` : ''].filter(Boolean).join(', ');
  const testa = `<header class="ts-sopra"><button class="ts-indietro" aria-label="Torna al programma" onclick="closeTrainingSession();">‹</button><div><h1>${esc(s.name)}</h1><p>${esc(tipo)}${s.rir != null ? info('Che cos\'è', 'rir') : ''}${d.scarico ? info('Settimana di scarico', 'scarico') : ''}${d.rientro ? info('Settimana leggera', 'rientro') : ''}</p></div></header>`;
  if(d.recupero) return testa + d.avvisi + `<div class="ts-recupero">${d.recupero}</div>`;
  // prima della prima serie si comincia da qui; dopo va in fondo, a meno che non stia andando
  const n = _tsSerie(s, sel), sopra = !n.fatte || !!ST.trainActivationFlow.active || !!(ST.trainWarmupFlow && ST.trainWarmupFlow.active), prima = d.prima ? _nsSezione(`${sopra ? 'ns-3' : 'ns-5'} ts-prima`, 'Prima di iniziare', '', d.prima) : '', dopo = n.fatte > 0;
  const fine = dopo ? `<button class="hs-btn ts-fine" onclick="completeSession('${sel}');">Finisci la seduta</button>` : '';
  const elenco = `<section class="ns-sez ns-4" id="ts-elenco"><h2>La seduta</h2><p class="ns-sotto">${d.blocchi.length} blocchi, ${n.tot} serie, circa ${minutiSeduta(s, sel)} minuti. Tocca un esercizio per aprirlo</p>${d.blocchi.map(b => _tsBloccoTesta(b, sel) + b.voci.map(v => d.righe[v.ex.name] || '').join('')).join('')}${d.finisher || ''}${fine}</section>`;
  return testa + d.avvisi + _tsColonne(`<div class="ns-1 ts-piccolo" id="ts-hero">${_tsHeroSeduta(s, sel)}</div>${sopra ? prima : ''}<div class="ns-3">${_rigaAdessoHTML(sel, d.blocchi)}</div>`, elenco + (sopra ? '' : prima));
}

// ═══ PROGRESSIONE ═══
// Chi cresce: nelle ultime sei settimane, la serie migliore dell'ultima volta contro la prima, con la misura di ogni esercizio (progMisura).
// Le settimane di scarico non contano: lì si va più leggeri apposta. Le righe sono quelle già lette per l'elenco degli esercizi.
const TS_CRESCITA_GIORNI = 42;
function _tsCrescita(){
  if(!ST.tsStorico) return null;
  const inizio = ZTQuadro.addDays(todayKey(), -TS_CRESCITA_GIORNI), blocco = (ST.profile || {}).train_start_date, scarico = {}, per = {};
  const fuori = (d) => { if(!(d in scarico)) scarico[d] = (blocco && d < blocco) ? d >= ZTQuadro.addDays(blocco, -7) : !!getCycleWeekInfo({ asOf: d }).isScarico; return scarico[d]; };
  ST.tsStorico.forEach(r => { if(r.date < inizio || !r.exercise_name) return; const n = _nomeDaCodice(r.exercise_code) || r.exercise_name; (per[n] = per[n] || []).push(r); });
  return Object.keys(per).map(nome => {
    const mis = progMisura(nome, per[nome]), giorni = {};
    _serieDellaMisura(mis, per[nome]).forEach(r => { if(!fuori(r.date)) (giorni[r.date] = giorni[r.date] || []).push(r); });
    const s = Object.keys(giorni).sort().map(date => { const b = bestSetOfDay(giorni[date], mis); return { date, v: mis.valore(b), reps: Number(b.reps) || 0 }; });
    if(s.length < 2) return null;
    const cfr = (a, b) => Math.sign(b.v - a.v) || Math.sign(b.reps - a.reps), u = s[s.length - 1], p = s[s.length - 2];
    return { nome, mis, ultima:u, prima:p, esito: cfr(s[0], u), passo: cfr(p, u) };
  }).filter(Boolean).sort((a, b) => b.ultima.date.localeCompare(a.ultima.date) || a.nome.localeCompare(b.nome, 'it'));
}
function _tsMisuraTesto(mis, x){
  if(mis.tipo === 'sec') return `${x.v} secondi`;
  if(mis.tipo === 'reps') return `${x.reps} ripetizioni`;
  return `${mis.tipo === 'banda' ? _nsMinuscola(mis.testo(x.v)) : x.v > 0 ? `${String(x.v).replace('.', ',')} ${mis.unit}` : 'corpo libero'} × ${x.reps}`;
}
function _tsPassoTesto(r){
  const dv = r.ultima.v - r.prima.v, dr = r.ultima.reps - r.prima.reps;
  if(!r.passo) return 'come l\'ultima volta';
  if(r.mis.tipo === 'sec') return `${_nsPiu(Math.abs(dv), 'secondo', 'secondi')} ${dv > 0 ? 'in più' : 'in meno'}`;
  if(dv && r.mis.tipo !== 'reps') return r.mis.tipo === 'banda' ? (r.mis.verso === 'resistenza' ? (dv > 0 ? 'elastico più duro' : 'elastico più leggero') : (dv > 0 ? 'meno aiuto' : 'più aiuto')) : dv > 0 ? 'più carico' : 'meno carico';
  return `${Math.abs(dr) === 1 ? 'una ripetizione' : Math.abs(dr) + ' ripetizioni'} ${dr > 0 ? 'in più' : 'in meno'}`;
}
function _tsElencoCrescita(c){
  if(!c) return _nsSezione('ns-4', 'Tutti gli esercizi', '', '<p class="ns-vuoto">Sto leggendo le tue serie…</p>');
  if(!c.length) return _nsSezione('ns-4', 'Tutti gli esercizi', '', '<p class="ns-vuoto">Servono almeno due sedute con lo stesso esercizio. Registra le serie e il confronto arriva da solo.</p>');
  const gruppo = (titolo, l) => l.length ? `<h3 class="ns-h3">${titolo}, ${l.length}</h3>${(l.length > 6 && !(ST.tsTutti || {})[titolo] ? l.slice(0, 5) : l).map(r => `<button class="ts-cr" data-ex="${esc(r.nome)}" onclick="tsVediEsercizio(this.dataset.ex)"><span><b>${nomeCortoConTag(r.nome)}</b><small>volta prima ${esc(_tsMisuraTesto(r.mis, r.prima))}</small></span><em>${esc(_tsMisuraTesto(r.mis, r.ultima))}<small>${_tsPassoTesto(r)}</small></em></button>`).join('')}${l.length > 6 ? `<button class="hs-link" onclick="ST.tsTutti={...ST.tsTutti,'${titolo}':${!(ST.tsTutti || {})[titolo]}};renderTraining()">${(ST.tsTutti || {})[titolo] ? 'Mostra meno' : `Mostra tutti e ${l.length}`}</button>` : ''}` : '';
  return _nsSezione('ns-4', 'Tutti gli esercizi', 'Le ultime sei settimane, senza lo scarico. Tocca per vedere il grafico', gruppo('Crescono', c.filter(r => r.esito > 0)) + gruppo('Fermi', c.filter(r => !r.esito)) + gruppo('In calo', c.filter(r => r.esito < 0)));
}
function tsVediEsercizio(nome){ selectProgEx(nome); const e = document.getElementById('ts-esercizio'); if(e) e.scrollIntoView({ block:'start' }); }

// Il grafico di un esercizio: una linea, un punto per seduta, i valori scritti solo dove servono
function tsLineaHTML(p){   // p: { valori, date, testo(v), max, bande }
  const W = 354, H = 200, sx = p.bande ? 74 : 44, dx = 14, su = 26, giu = 28, n = p.valori.length, alto = H - su - giu;
  const mn = p.bande ? 0 : Math.min(...p.valori), mx = p.bande ? p.max : Math.max(...p.valori), agio = p.bande ? 0 : Math.max((mx - mn) * .25, mx * .05, 1), lo = Math.max(0, mn - agio), hi = mx + agio || 1;
  const x = (i) => n > 1 ? sx + 8 + i * (W - sx - dx - 16) / (n - 1) : (sx + W - dx) / 2, y = (v) => su + alto - (v - lo) / (hi - lo || 1) * alto, migliore = p.valori.lastIndexOf(Math.max(...p.valori));
  const tacche = p.bande ? Array.from({ length: p.max + 1 }, (_, i) => i) : [lo, (lo + hi) / 2, hi].map(v => Math.round(v)).filter((v, i, a) => a.indexOf(v) === i), ogni = Math.max(1, Math.ceil(n / 5));
  const punti = p.valori.map((v, i) => `<circle class="${i === n - 1 ? 'ts-ult' : ''}" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${i === n - 1 ? 6 : 4}"/>${i === migliore || i === n - 1 ? `<text class="ts-val" x="${Math.min(W - 20, x(i)).toFixed(1)}" y="${(y(v) - 12).toFixed(1)}" text-anchor="middle">${esc(p.testo(v))}</text>` : ''}${(n - 1 - i) % ogni === 0 ? `<text x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="middle">${p.date[i].breve}</text>` : ''}<rect x="${(x(i) - 14).toFixed(1)}" y="${su}" width="28" height="${alto}" onclick="openDayDetail('${p.date[i].data}')"><title>${p.date[i].breve}: ${esc(p.testo(v))}</title></rect>`).join('');
  return `<svg class="ts-linea" viewBox="0 0 ${W} ${H}" role="img" aria-label="Andamento in ${n} sedute">${tacche.map(t => `<path class="ts-asse" d="M${sx} ${y(t).toFixed(1)}H${W - dx}"/><text x="0" y="${(y(t) + 4).toFixed(1)}">${esc(p.testo(t))}</text>`).join('')}<path class="ts-tratto" d="${p.valori.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')}"/>${punti}</svg>`;
}
// Le zone: quante serie pesanti, medie e lunghe in ogni seduta
function tsZoneHTML(z){
  const max = Math.max(1, ...z.map(x => x.total)), l = z.slice(-14), ogni = Math.max(1, Math.ceil(l.length / 6)), h = (v) => (v / max * 150).toFixed(0);
  return `<div class="ts-zone" style="--n:${l.length}">${l.map((x, i) => `<button onclick="openDayDetail('${x.date}')" aria-label="${x.dateShort}: ${x.forza} serie fino a 5 ripetizioni, ${x.iper} da 6 a 12, ${x.res} da 13 in su"><i class="ts-z3" style="height:${h(x.res)}px"></i><i class="ts-z2" style="height:${h(x.iper)}px"></i><i class="ts-z1" style="height:${h(x.forza)}px"></i><small>${(l.length - 1 - i) % ogni === 0 ? x.dateShort : ''}</small></button>`).join('')}</div>
    <p class="ts-leg"><span class="ts-z1">fino a 5 ripetizioni</span><span class="ts-z2">da 6 a 12</span><span class="ts-z3">da 13 in su</span></p>`;
}
// d: { scelte: [[id, nome]], attiva, grafico, numeri: [[valore, nome]], frase }
function tsEsercizioGrafico(d){
  return `<div class="ns-periodi" role="group" aria-label="Che cosa vedere">${d.scelte.map(([id, n]) => `<button class="${id === d.attiva ? 'on' : ''}" aria-pressed="${id === d.attiva}" onclick="ST.trainProgChart='${id}';renderTraining();">${n}</button>`).join('')}</div>${d.grafico}
    <div class="ts-numeri">${d.numeri.map(([v, n]) => `<div><b>${v}</b>${n}</div>`).join('')}</div><p class="ns-zona ts-frase"><b>${esc(COACH_NAME)}:</b> ${esc(d.frase.replace(' — ', ': '))}</p>`;
}
function _tsCalendario(){
  const offset = ST.trainCalStripOffset || 0, oggi = todayKey(), lun = ZTQuadro.addDays(wpMonday(), -7 * offset), fatti = new Set((ST.trainWorkouts || []).filter(w => w.completed && !/^rest/.test(w.session_type || '')).map(w => w.date));
  const celle = Array.from({ length:7 }, (_, i) => { const k = ZTQuadro.addDays(lun, i), d = _nsDi(k); return `<button class="${k === oggi ? 'ts-oggi' : ''}"${k > oggi ? ' disabled' : ''} onclick="openDayDetail('${k}')" aria-label="${d.getDate()} ${_NS_MESI[d.getMonth()]}${fatti.has(k) ? ', allenamento' : ''}"><small>${_TS_BREVI[d.getDay()].charAt(0)}</small>${d.getDate()}<i class="${fatti.has(k) ? 'ts-f' : ''}"></i></button>`; }).join('');
  const a = _nsDi(lun);
  return _nsSezione('ns-5', 'I giorni', 'Tocca un giorno per rileggere, correggere o togliere la seduta', ST.trainWorkouts == null ? '<p class="ns-vuoto">Sto caricando…</p>' : `<p class="ts-mese">${_tsMaiuscola(_NS_MESI[a.getMonth()])} ${a.getFullYear()}</p><div class="ts-cal"><button aria-label="Settimana prima" onclick="ST.trainCalStripOffset=(ST.trainCalStripOffset||0)+1;renderTraining();">‹</button>${celle}<button aria-label="Settimana dopo"${offset ? '' : ' disabled'} onclick="ST.trainCalStripOffset--;renderTraining();">›</button></div>`);
}
function tsProgressioneHTML(scelta, contenuto){
  const c = _tsCrescita(), su = c ? c.filter(r => r.esito > 0).length : 0, fermi = c ? c.filter(r => !r.esito).length : 0, giu = c ? c.length - su - fermi : 0;
  const q = c && c.length ? su / c.length : 0, detto = c && c.length ? [fermi ? _nsPiu(fermi, 'fermo', 'fermi') : '', giu ? `${giu} in calo` : ''].filter(Boolean).join(', ') || 'nessuno fermo' : '';
  return _tsTesta('progressione') + _tsColonne(_nsHero(_nsCerchio('tp', [{ q, cl:'hs-p-tr' }], c && c.length ? `${su} su ${c.length}` : '—', c && c.length ? 'esercizi in crescita' : 'ancora pochi dati', 40), [['Ultime 6 settimane', detto]]) + _tsCalendario(),
    `<section class="ns-sez ns-2 ts-uno" id="ts-esercizio"><h2>Un esercizio</h2>${scelta}${contenuto}</section>${_tsElencoCrescita(c)}`);
}
