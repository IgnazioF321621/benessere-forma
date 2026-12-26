// ═══════════════════════════════════════════════════════════
// BODY — le cinque schede nella veste «verde unico» (26 dicembre 2026, disegno approvato da Ignazio)
// ═══════════════════════════════════════════════════════════
// Un cerchio solo per scheda, coi suoi dati: Misure = il peso di oggi con la linea dell'obiettivo · Tendenza = la media di 7 giorni con
// la stessa linea · Check = i giorni dall'ultimo check · Energia = l'energia media del periodo · Analisi = i valori in fascia dell'ultimo
// prelievo. Il corallo è solo di quello che conta adesso o che va guardato.
// Qui solo disegno e scelte di ordine: dati, regole e scritture restano in app/body.js e app/analisi.js, che con la veste accesa chiamano
// queste funzioni. I pezzi in comune (cerchio, «Adesso», righe) stanno in app/home_scala.js e app/nutrition_scala.js; l'aspetto in
// app/stile.css (bs-).

const BS_CHECK_OGNI = 42;        // giorni fra due check: la stessa cadenza di getNextCheckpointInfo
const BS_PX_KG = 8;              // quanto sale l'acqua per ogni chilo di distanza dall'obiettivo
const BS_MEDIA_GIORNI = 7;
const _BS_SCHEDE = [['misure', 'Misure'], ['tendenza', 'Tendenza'], ['check', 'Check'], ['energia', 'Energia'], ['analisi', 'Analisi']];
const _bsVeste = _nsVeste;
const _bsN = (v) => fmtMeasure(v).replace('.', ',');
const _bsUno = (v) => fmtMetric(v).replace('.', ',');
const _bsSegno = (d, f) => (d > 0 ? '+' : d < 0 ? '−' : '') + (f || _bsN)(Math.abs(d));
const _bsLargo = () => (typeof innerWidth === 'number' && innerWidth >= 900) ? 640 : 354;
const _bsGiorni = (a, b) => Math.round((_nsDi(a) - _nsDi(b)) / 86400000);
const _bsAnno = (k) => k.slice(0, 4) === todayKey().slice(0, 4) ? '' : ' ' + k.slice(0, 4);
const _bsData = (k) => `${Number(k.slice(8, 10))} ${_NS_MESI[Number(k.slice(5, 7)) - 1]}${_bsAnno(k)}`;
const _bsVocale = (k) => [8, 11].includes(Number(k.slice(8, 10)));
const _bsIl = (k) => (_bsVocale(k) ? "l'" : 'il ') + _bsData(k);
const _bsDal = (k) => (_bsVocale(k) ? "dall'" : 'dal ') + _bsData(k);
const _bsQuando = (k) => k === todayKey() ? 'oggi' : k === _giornoAccanto(todayKey(), -1) ? 'ieri' : fmtDate(k) + _bsAnno(k);
const _bsKey = (t) => dayKey(new Date(t));
const _BS_FRECCIA = '<i class="ns-freccia" aria-hidden="true">›</i>';

function _bsTesta(attiva){
  return `<header class="ns-testa"><h1>Body</h1><nav class="ns-schede" aria-label="Schede di Body">${_BS_SCHEDE.map(([id, n]) =>
    `<button class="${id === attiva ? 'on' : ''}"${id === attiva ? ' aria-current="page"' : ''} onclick="ST.bodyTab='${id}';renderBody();">${n}</button>`).join('')}</nav></header>`;
}
function _bsPagina(attiva, sopra, sx, dx){
  return `<div class="hs ns bs">${_bsTesta(attiva)}${sopra || ''}<div class="ns-cor"><div class="ns-sx">${sx}</div><div class="ns-dx">${dx}</div></div>${versionFooter()}</div>`;
}
const _bsAvviso = (testo, fai) => `<div class="bs-avviso"><span>${testo}</span><button class="hs-btn" onclick="${fai}">Riprova</button></div>`;
const _bsPeriodi = (voci, scelto, campo) => `<div class="ns-periodi ns-2">${voci.map(([v, n]) => `<button class="${v === scelto ? 'on' : ''}" aria-pressed="${v === scelto}" onclick="ST.${campo}='${v}';renderBody();">${n}</button>`).join('')}</div>`;
// Una riga che si apre: titolo e sotto a sinistra, valore a destra
function _bsRiga(titolo, sotto, destra, sottoDestra, tocco, aperta){
  return `<button type="button" class="bs-riga" onclick="${tocco}"${aperta == null ? '' : ` aria-expanded="${aperta}"`}><span class="bs-chi"><b>${titolo}</b>${sotto ? `<small>${sotto}</small>` : ''}</span>${destra ? `<span class="bs-val"><b>${destra}</b>${sottoDestra ? `<small>${sottoDestra}</small>` : ''}</span>` : ''}${aperta ? '<i class="ns-freccia" aria-hidden="true">⌄</i>' : _BS_FRECCIA}</button>`;
}

// ── Il cerchio del peso: l'acqua è il peso, la linea tratteggiata l'obiettivo ──
// Chi deve scendere ha l'acqua sopra la linea, chi deve salire sotto. Il numero sta sempre dalla parte dove il pelo dell'acqua non passa.
function _bsCerchioPeso(id, v, sotto, goal){
  if(v == null) return _nsCerchio(id, [], '—', sotto);
  const num = _hsNum(54, _bsN(v));
  if(!(goal > 0)) return _nsCerchio(id, [{ q: 1, cl: 'hs-p-co' }], _bsN(v), sotto);
  const R = 131, scende = v >= goal, G = scende ? 92 : 170, L = G + (scende ? -1 : 1) * Math.min(76, Math.abs(v - goal) * BS_PX_KG), q = 1 - L / (2 * R);
  const meta = `obiettivo ${_bsN(goal)}`, mezza = Math.sqrt((R - 2) ** 2 - (G - R) ** 2);
  const righe = scende ? [[G + 8, meta], [G + 36, num], [G + 92, sotto]] : [[G - 122, num], [G - 66, sotto], [G - 27, meta]];
  return `<div class="ns-cerchio"><svg viewBox="0 0 262 262" aria-hidden="true">${_hsCerchio(id, R, R, R - 2, [{ q, cl: 'hs-p-co' }], 'hs-b-ci')}<path class="bs-meta${scende ? '' : ' bs-asciutta'}" d="M${(R - mezza).toFixed(1)} ${G}H${(R + mezza).toFixed(1)}"/></svg>${_hsTesti(R, R, R, q, righe)}</div>`;
}
// La media delle pesate nei 7 giorni che finiscono a «fine»; null se in quei giorni non ce n'è
function _bsMedia(pesate, fine){
  const v = pesate.filter(p => { const g = _bsGiorni(fine, p.date); return g >= 0 && g < BS_MEDIA_GIORNI; }).map(p => Number(p.weight_kg));
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
}
const _bsTono = (metrica, d, w) => { const e = direzioneBuona(metrica, d, ST.profile, w); return e === 'bene' ? ' class="bs-bene"' : e === 'male' ? ' class="bs-male"' : ''; };
const _bsObiettivo = () => { const g = Number((ST.profile || {}).goal_weight_kg); return g > 0 ? g : null; };
const _bsVersoObiettivo = (v, goal) => goal == null ? ['Obiettivo', '<button class="hs-link" onclick="openSettingsModal()">Scegli il peso</button>'] : Math.abs(v - goal) < .05 ? ['Ci sei', 'peso obiettivo raggiunto'] : [`${_bsN(Math.abs(v - goal))} kg`, 'all\'obiettivo'];

// ═══ ADESSO: report da salvare, pesata, check ═══
const _bsAltri = (k) => [['Più tardi', `homeRinvia('${k}')`], ['Non oggi', `homeRinvia('${k}', true)`]];
const _bsCheckAperto = () => (ST.bodyChecks || []).filter(c => c.status === 'in_progress').sort((a, b) => a.created_at < b.created_at ? 1 : -1)[0] || null;
function _bsUltimoCheck(){
  const c = getUnifiedBodyTimeline().filter(r => r.source === 'check' && r._ts).sort((a, b) => b._ts - a._ts)[0];
  return c ? _bsKey(c._ts) : null;
}
function _bsAdessoCheck(){
  const aperto = _bsCheckAperto(), ultimo = _bsUltimoCheck();
  const fa = ultimo ? _bsGiorni(todayKey(), ultimo) : null, perche = fa == null ? `Foto e misure ogni sei settimane: servono a ${COACH_NAME} per calibrare il piano.` : `L'ultimo completo è di ${fa === 0 ? 'oggi' : _nsPiu(fa, 'giorno', 'giorni') + ' fa'}. Va bene uno ogni 6 settimane.`;
  const base = { tipo: 'Check fisico', perche, fai: 'm2EntryIntro()', voce: 'check', altri: _bsAltri('check') };
  if(aperto) return { ...base, titolo: `Finisci il check iniziato ${aperto.created_at ? _bsIl(_bsKey(aperto.created_at)) : 'da poco'}`, tasto: 'Riprendi il check' };
  if(!checkDaFareV5() && !getBlockCheckReminder()) return null;
  return { ...base, titolo: fa == null ? 'Il primo check fisico' : 'È ora del check fisico', tasto: 'Comincia il check' };
}
function _bsAdesso(tab, x){
  if(pausaAttivaPer('pesate')) return null;
  const libera = (k) => !_hsRinviate().includes(k);
  if(tab === 'misure'){
    if(x.fitdays && _fitdaysDaSalvare() && libera('misure')) return { tipo: 'Report Fitdays', titolo: 'Salva le misure del report', perche: `Sono ${_bsQuando(x.fitdays.date) === 'oggi' ? 'di oggi' : 'di ' + _bsQuando(x.fitdays.date)}, già nelle caselle qui sotto.`, tasto: 'Salva le misure', fai: 'saveBodyLog()', voce: 'misure', altri: _bsAltri('misure') };
    if(libera('pesata') && (!x.pesate.length || (x.pesate[0].date !== todayKey() && _weightReminderShouldShow()))) {
      const u = x.pesate[0];
      return { tipo: 'Pesata', titolo: u ? 'Pesati, meglio appena sveglio' : 'La prima pesata', perche: u ? `L'ultima è ${_bsQuando(u.date) === 'ieri' ? 'di ieri' : 'di ' + _bsQuando(u.date)}: ${_bsN(u.weight_kg)} kg.` : 'Da qui partono il cerchio e la tendenza.', tasto: 'Pesati ora', fai: 'openWeighInSheet()', voce: 'pesata', altri: _bsAltri('pesata') };
    }
  }
  return libera('check') ? _bsAdessoCheck() : null;
}
const _bsAdessoHTML = (a) => a ? `<div class="bs-adesso ns-2">${_nsAdessoHTML(a)}</div>` : '';

// ═══ MISURE ═══
// L'ultimo valore scritto di una misura, con la sua data (misure rapide e check insieme, come getLatestBodyData)
function _bsUltimo(daLog, daCheck){
  const v = [];
  (ST.bodyLogs || []).forEach(l => { if(l[daLog] != null) v.push({ v: Number(l[daLog]), date: l.date, t: new Date(l.date).getTime() }); });
  (ST.bodyMeasurements || []).forEach(m => { if(daCheck && m[daCheck] != null) v.push({ v: Number(m[daCheck]), date: _bsKey(m.created_at), t: new Date(m.created_at).getTime() }); });
  v.sort((a, b) => b.t - a.t);
  return v.length ? { ...v[0], prima: v[1] || null } : null;
}
function _bsComposizione(w){
  const d = getLatestBodyData(), h = d.height_cm, bf = _bsUltimo('bf_pct', 'body_fat_pct'), mu = _bsUltimo('muscle_kg', 'muscle_mass_kg'), vi = _bsUltimo('visceral_fat', 'visceral_fat'), eta = _bsUltimo('body_age', 'metabolic_age'), vita = _bsUltimo('waist_cm', 'waist_cm');
  const bmi = w && h ? w / (h / 100) ** 2 : null, rif = bf || mu || vi || eta;
  const casella = (v, unita, nome, x) => v == null ? '' : `<div><b>${v}${unita ? `<i>${unita}</i>` : ''}</b>${nome}${x && rif && x.date !== rif.date ? `, ${_bsIl(x.date)}` : ''}</div>`;
  const metaVita = Number((ST.profile || {}).goal_waist_cm), dv = vita && vita.prima ? vita.v - vita.prima.v : null;
  const celle = [casella(bf && _bsUno(bf.v), '%', 'grasso'), casella(bf && w ? _bsUno(w * (1 - bf.v / 100)) : null, 'kg', 'massa magra'), casella(bf && w ? _bsUno(w * bf.v / 100) : null, 'kg', 'massa grassa'),
    casella(mu && _bsUno(mu.v), 'kg', 'muscolo', mu), casella(vi && _bsUno(vi.v), '', 'grasso viscerale', vi), casella(eta && _bsUno(eta.v), 'anni', 'età corporea', eta),
    casella(bmi && _bsUno(bmi), '', `BMI, ${bmi < 18.5 ? 'sottopeso' : bmi < 25 ? 'normopeso' : bmi < 30 ? 'sovrappeso' : 'obesità'}`),
    vita ? `<div><b>${_bsN(vita.v)}<i>cm</i></b>vita, ${_bsIl(vita.date)}${dv ? `, <span${_bsTono('vita', dv, w)}>${_bsSegno(dv)}</span>` : ''}${metaVita > 0 ? `, obiettivo ${_bsN(metaVita)}` : ''}</div>` : ''].filter(Boolean);
  if(!celle.length) return '';
  return _nsSezione('ns-3', 'Composizione', [rif ? `Dalla bilancia, ${_bsIl(rif.date)}.` : '', w && bf ? 'BMI e masse seguono l\'ultimo peso.' : ''].filter(Boolean).join(' '), `<div class="bs-co">${celle.join('')}</div>`);
}
const _BS_ALTRE = [['bl-bf', 'bf_pct', 'Grasso, %', '0.1', 3, 60, 'es. 14.4'], ['bl-muscle', 'muscle_kg', 'Muscolo, kg', '0.1', 20, 100, 'es. 58.2'], ['bl-visceral', 'visceral_fat', 'Grasso viscerale', '0.5', 1, 30, 'es. 9'], ['bl-bodyage', 'body_age', 'Età corporea', '1', 18, 99, 'es. 42'],
  ['bl-hip', 'hip_cm', 'Fianchi, cm', '0.5', 50, 200, 'es. 98'], ['bl-chest', 'chest_cm', 'Petto, cm', '0.5', 50, 200, 'es. 94'], ['bl-bicep', 'bicep_cm', 'Bicipite, cm', '0.5', 20, 60, 'es. 34']];
function _bsFitdays(L){
  if(!L) return '';
  const F = ZTFitdays;
  return `<div id="fitdays-card" class="bs-fit"><div class="hs-riga"><span class="hs-riga-testo"><b>Report letto da ${esc(COACH_NAME)}${L.data_ora_testo ? `, ${esc(L.data_ora_testo)}` : ''}</b><small>${L.letti} indicatori su ${F.CAMPI.length}, già nelle caselle: controlla e salva.</small></span><button class="hs-btn" onclick="fitdaysTogli()">Togli</button></div>${L.note ? `<p>${esc(L.note)}</p>` : ''}
    <details><summary>Tutti gli indicatori</summary>${F.CAMPI.map(c => `<div class="bs-coppia"><span>${esc(c.label)}</span><b>${esc(F.mostra(c, L.valori[c.chiave]))}</b></div>`).join('')}</details></div>`;
}
// Le stesse caselle di sempre (id bl-…): le legge saveBodyLog
function _bsModulo(x){
  const g = x.valori, fv = (v) => v != null ? v : '', aperte = ST.bodyAdvOpen;
  const campo = (id, etichetta, attr) => `<label class="bs-campo">${etichetta}<input id="${id}" ${attr}></label>`;
  const numero = (id, k, et, passo, min, max, es) => campo(id, et, `type="number" inputmode="decimal" step="${passo}" min="${min}" max="${max}" value="${fv(g[k])}" placeholder="${es}"`);
  const leggi = ST.user && ST.user.id !== 'test-user-001' ? `<div class="hs-riga"><span class="hs-riga-testo"><b>Leggi il report Fitdays</b><small>${ST.fitdaysBusy ? 'Lo sto leggendo…' : `${esc(COACH_NAME)} compila le caselle dallo screenshot`}</small></span><label class="hs-btn bs-file${ST.fitdaysBusy ? ' bs-spento' : ''}">${ST.fitdaysBusy ? 'Un momento' : 'Scegli'}<input id="bl-fitdays-file" type="file" accept="image/*,application/pdf" onchange="leggiReportFitdays(this)"${ST.fitdaysBusy ? ' disabled' : ''}></label></div>` : '';
  const altre = aperte ? `<div class="bs-campi">${_BS_ALTRE.map(a => numero(...a)).join('')}${campo('bl-notes', 'Nota', `type="text" value="${esc(g.notes || '')}" placeholder="facoltativa"`)}</div>`
    : `<div hidden>${_BS_ALTRE.map(([id, k]) => `<input id="${id}" type="hidden" value="${fv(g[k])}">`).join('')}<input id="bl-notes" type="hidden" value="${esc(g.notes || '')}"></div>`;
  return _nsSezione('ns-4', 'Aggiungi misure', '', `${leggi}<input id="bl-weight" type="hidden" value="${x.fitdays ? fv(g.weight_kg) : ''}">
    <div class="bs-campi">${campo('bl-date', 'Giorno', `type="date" value="${x.giorno}" max="${todayKey()}" onchange="bodyLogSetDate(this.value)"`)}${numero('bl-waist', 'waist_cm', 'Vita, cm', '0.1', 50, 200, 'es. 89')}</div>
    <button type="button" class="bs-riga" aria-expanded="${!!aperte}" onclick="ST.bodyAdvOpen=!ST.bodyAdvOpen;renderBody();"><span class="bs-chi"><b>Altre misure</b><small>Grasso, muscolo, fianchi, petto, bicipite e nota</small></span><i class="ns-freccia" aria-hidden="true">${aperte ? '⌃' : '⌄'}</i></button>
    ${altre}${_bsFitdays(x.fitdays)}<button class="bs-salva" onclick="saveBodyLog();"${ST.bodySaving ? ' disabled' : ''}>${ST.bodySaving ? 'Sto salvando…' : 'Salva le misure'}</button>`);
}
function _bsRegistrazioni(){
  const tl = getUnifiedBodyTimeline().slice(0, 8);
  if(!tl.length) return '';
  return _nsSezione('ns-5', 'Le ultime registrazioni', 'Tocca per correggere o eliminare', tl.map(l => {
    const check = l.source === 'check', w = l.weight_kg ?? l.check_weight_kg;
    const v = [w ? `${_bsN(w)} kg` : '', l.waist_cm ? `vita ${_bsN(l.waist_cm)} cm` : '', l.bf_pct ? `grasso ${_bsUno(l.bf_pct)}%` : ''].filter(Boolean);
    return `<button type="button" class="bs-riga bs-log" onclick="correggiRegistrazione('${check ? 'check' : 'log'}','${l.id || ''}','${l.check_id || ''}','${l.date}')"><span class="bs-giorno">${_bsQuando(l.date)}</span><span class="bs-chi"><b>${v[0] || 'Altre misure'}</b>${v.length > 1 || check ? `<small>${v.slice(1).concat(check ? 'check fisico' : []).join(', ')}</small>` : ''}</span>${_BS_FRECCIA}</button>`;
  }).join(''));
}
function _bsMisure(x){
  const p = x.pesate, u = p[0], w = u ? Number(u.weight_kg) : (ST.profile || {}).weight_kg != null ? Number(ST.profile.weight_kg) : null, goal = _bsObiettivo();
  const media = u ? _bsMedia(p, u.date) : null, prima = p[1], d = prima ? Number(u.weight_kg) - Number(prima.weight_kg) : null;
  const lato = w == null ? [['Il tuo peso', 'compare qui dalla prima pesata']] : [_bsVersoObiettivo(w, goal),
    prima ? [Math.abs(d) < .005 ? 'Uguale' : `<span${_bsTono('peso', d, w)}>${_bsSegno(d)} kg</span>`, `${Math.abs(d) < .005 ? 'a' : 'da'} ${_bsQuando(prima.date)}`] : null,
    media != null && p.length > 1 ? [`${_bsUno(media)} kg`, 'media di 7 giorni: conta più di un giorno solo'] : null];
  const a = _bsAdesso('misure', x);
  const hero = _nsHero(_bsCerchioPeso('bm', w, w == null ? 'nessuna pesata' : u ? `kg, ${_bsQuando(u.date)}` : 'kg, dal profilo', goal), lato);
  const pesati = a && a.voce === 'pesata' ? '' : '<div class="hs-scorciatoie ns-1"><button onclick="openWeighInSheet()">Pesati ora</button></div>';
  return _bsPagina('misure', x.avviso, hero + pesati + _bsComposizione(w), _bsAdessoHTML(a) + _bsModulo(x) + _bsRegistrazioni());
}

// ═══ TENDENZA ═══
const _BS_PERIODI = [['7d', '7 giorni'], ['30d', '30 giorni'], ['90d', '90 giorni'], ['all', 'Tutto']];
// Ogni pesata un puntino, la media di 7 giorni la linea, l'obiettivo tratteggiato (solo se sta vicino: lontano schiaccerebbe tutto)
function _bsGraficoPeso(pesate, tutte, goal){
  const W = _bsLargo(), H = W > 400 ? 260 : 210, sx = 34, dx = 12, su = 16, giu = 26, v = pesate.map(p => Number(p.weight_kg));
  let lo = Math.min(...v), hi = Math.max(...v);
  const meta = goal != null && goal > lo - 5 && goal < hi + 5;
  if(meta){ lo = Math.min(lo, goal); hi = Math.max(hi, goal); }
  const passo = [.5, 1, 2, 5, 10, 20].find(s => (hi - lo) / s <= 4) || 50;
  lo = Math.floor((lo - passo * .2) / passo) * passo; hi = Math.ceil((hi + passo * .2) / passo) * passo;
  const da = pesate[0].date, tot = Math.max(1, _bsGiorni(pesate[pesate.length - 1].date, da));
  const X = (k) => sx + 6 + _bsGiorni(k, da) / tot * (W - sx - dx - 6), Y = (n) => su + (hi - n) / (hi - lo) * (H - su - giu);
  const tacche = []; for(let n = lo; n <= hi + .001; n += passo) tacche.push(n);
  const ultimo = pesate[pesate.length - 1], xu = X(ultimo.date), yu = Y(Number(ultimo.weight_kg));
  // le date: la prima, l'ultima e quelle in mezzo che ci stanno senza toccarsi
  const breve = (k) => trendShortDate(k) + (k.slice(0, 4) !== todayKey().slice(0, 4) ? ` ${k.slice(2, 4)}` : ''), date = [];
  pesate.forEach(p => { const x = X(p.date); if(!date.length || (x - date[date.length - 1].x > 74 && xu - x > 74) || p === ultimo && x - date[date.length - 1].x > 50) date.push({ x, t: breve(p.date) }); });
  const linea = pesate.map(p => `${X(p.date).toFixed(1)} ${Y(_bsMedia(tutte, p.date)).toFixed(1)}`).join('L');
  return `<svg class="bs-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Il peso: ogni pesata e la media di 7 giorni">${tacche.map(n => `<path class="bs-gri" d="M${sx} ${Y(n).toFixed(1)}H${W}"/><text y="${(Y(n) + 4).toFixed(1)}">${_bsUno(n)}</text>`).join('')}
    ${date.map((d, i) => `<text x="${d.x.toFixed(1)}" y="${H - 4}" text-anchor="${i === 0 ? 'start' : i === date.length - 1 && d.x > W - 40 ? 'end' : 'middle'}">${d.t}</text>`).join('')}
    ${meta ? `<path class="bs-obi" d="M${sx} ${Y(goal).toFixed(1)}H${W}"/><text class="bs-orlo" x="${W}" y="${(Y(goal) + (goal <= Math.min(...v) ? -6 : 16)).toFixed(1)}" text-anchor="end">obiettivo ${_bsN(goal)}</text>` : ''}
    <path class="bs-linea" d="M${linea}"/>${pesate.map(p => `<circle class="${p === ultimo ? 'bs-ora' : 'bs-pun'}" cx="${X(p.date).toFixed(1)}" cy="${Y(Number(p.weight_kg)).toFixed(1)}" r="${p === ultimo ? 7 : pesate.length > 40 ? 3 : 4.5}"><title>${fmtDate(p.date)}: ${_bsN(p.weight_kg)} kg</title></circle>`).join('')}
    <text class="bs-forte bs-orlo" x="${(xu - 12).toFixed(1)}" y="${Math.max(15, yu + (_bsMedia(tutte, ultimo.date) >= Number(ultimo.weight_kg) ? 24 : -12)).toFixed(1)}" text-anchor="end">${_bsN(ultimo.weight_kg)}</text></svg>
    <div class="ns-legenda"><span class="bs-l-pun">ogni pesata</span><span class="bs-l-linea">media di 7 giorni</span></div>`;
}
function _bsLineetta(v){
  const a = Math.min(...v), b = Math.max(...v), k = Math.max(b - a, Math.abs(b) * .06, .01), m = (a + b) / 2;   // sotto il 6 per cento si vede quasi piatta: è rumore
  return `<svg class="bs-mini" viewBox="0 0 92 34" width="92" height="34" aria-hidden="true"><path class="bs-linea" d="M${v.map((x, i) => `${(4 + i * 84 / (v.length - 1)).toFixed(1)} ${(17 - (x - m) / k * 24).toFixed(1)}`).join('L')}"/></svg>`;
}
function _bsEvoluzione(righe, w, range){
  const nel = range === 'all' ? '' : ` in ${bodyTrendRangeDays(range)} giorni`, mancano = [], date = [];
  const html = _bodyMetriche(getLatestBodyData().height_cm).filter(d => d.metrica !== 'peso').map(def => {
    const pt = righe.filter(r => { const v = def.get(r); return v != null && !isNaN(v); }), v = pt.map(r => Number(def.get(r))), f = def.precise ? _bsN : _bsUno;
    if(!v.length){ mancano.push(def.name); return ''; }
    date.push(pt[0].date, pt[pt.length - 1].date);
    const d = v[v.length - 1] - v[0];
    const testo = v.length === 1 ? 'una misura sola' : Math.abs(d) < .05 ? 'stabile' : `<span${_bsTono(def.metrica, d, w)}>${_bsSegno(d, f)}${def.unit === '%' ? '%' : def.unit ? ' ' + def.unit : ''}${nel || ' ' + _bsDal(pt[0].date)}</span>`;
    return `<div class="bs-ev"><span class="bs-chi"><b>${def.name === 'BF%' ? 'Grasso' : def.name}</b><small>${testo}</small></span>${v.length > 1 ? _bsLineetta(v) : '<span></span>'}<span class="bs-val"><b>${f(v[v.length - 1])}</b>${def.unit ? `<small>${def.unit}</small>` : ''}</span></div>`;
  }).join('');
  date.sort();
  const nota = mancano.length ? `<p class="ns-vuoto">${_nsElenco(mancano.map((n, i) => { const t = n === 'BF%' ? 'grasso' : n === 'BMI' ? n : n.toLowerCase(); return i ? t : _hsFraseSola(t); }))}: nessuna misura ${range === 'all' ? 'ancora' : 'in questo periodo'}.</p>` : '';
  return _nsSezione('ns-4', 'Il resto del corpo', !date.length ? '' : date[0] === date[date.length - 1] ? _hsFraseSola(_bsIl(date[0])) : `${_hsFraseSola(_bsDal(date[0]))} ${_bsVocale(date[date.length - 1]) ? "all'" : 'al '}${_bsData(date[date.length - 1])}`, `<div class="bs-evg">${html}</div>${nota}`);
}
const _hsFraseSola = (t) => String(t).charAt(0).toUpperCase() + String(t).slice(1);
function _bsConfronto(range, w){
  const c = _bodyCoppiaCheck(range);
  if(!c.checks.length) return '';
  if(c.checks.length === 1) return _nsSezione('ns-5', 'Tra il primo e l\'ultimo check', '', '<p class="ns-vuoto">Con il secondo check fisico qui vedi che cosa è cambiato.</p>');
  const corta = (m) => trendShortDate(m.created_at);
  const righe = _BODY_CONFRONTO.map(def => {
    const a = def.get(c.first), b = def.get(c.last);
    if(a == null || b == null) return '';
    const d = b - a;
    return `<div class="bs-cf"><span>${def.name === 'BF%' ? 'Grasso' : def.name}${def.unit ? `, ${def.unit}` : ''}</span><span>${_bsUno(a)}</span><span>${_bsUno(b)}</span><b${_bsTono(def.metrica, d, w)}>${Math.abs(d) < .05 ? '=' : _bsSegno(d, _bsUno)}</b></div>`;
  }).join('');
  return _nsSezione('ns-5', 'Tra il primo e l\'ultimo check', `${c.days} giorni`, righe ? `<div class="bs-cf bs-cf-testa"><span></span><span>${corta(c.first)}</span><span>${corta(c.last)}</span><span>cambio</span></div>${righe}` : '<p class="ns-vuoto">I due check non hanno misure in comune.</p>');
}
function _bsTendenza(x){
  const range = ST.bodyTrendRange || '30d', p = x.pesate, u = p[0], goal = _bsObiettivo(), tl = getUnifiedBodyTimeline();
  const periodi = _bsPeriodi(_BS_PERIODI, range, 'bodyTrendRange');
  if(!tl.length) return _bsPagina('tendenza', x.avviso, _nsHero(_nsCerchio('bt', [], '—', 'nessuna misura'), [['La tendenza', 'nasce dalle tue pesate']]),
    '<div class="ns-calma ns-2"><b>Ancora niente da mostrare</b><p>Dopo due pesate vedi qui la linea.</p></div><div class="hs-scorciatoie ns-3"><button onclick="openWeighInSheet()">Pesati ora</button></div>');
  const dal = range === 'all' ? '0000' : _enAdd(todayKey(), -bodyTrendRangeDays(range)), nel = p.filter(q => q.date >= dal).slice().reverse();
  const media = u ? _bsMedia(p, u.date) : null, w = u ? Number(u.weight_kg) : null;
  // la media di adesso contro quella all'inizio del periodo (o la prima che c'è dentro)
  let cambio = null;
  if(u && nel.length > 1){ const inizio = range === 'all' ? null : _bsMedia(p, dal), rif = inizio != null ? inizio : _bsMedia(p, nel[0].date), d = Math.round((media - rif) * 10) / 10;
    cambio = [d === 0 ? 'Stabile' : `<span${_bsTono('peso', d, media)}>${_bsSegno(d, _bsUno)} kg</span>`, inizio != null ? `in ${bodyTrendRangeDays(range)} giorni` : _bsDal(nel[0].date)]; }
  const hero = _nsHero(_bsCerchioPeso('bt', media == null ? null : Math.round(media * 10) / 10, media == null ? 'nessuna pesata' : `media di 7 giorni${u.date === todayKey() ? '' : `, ${_bsQuando(u.date)}`}`, goal), [cambio, media != null ? _bsVersoObiettivo(Math.round(media * 10) / 10, goal) : null]);
  const peso = _nsSezione('ns-3', 'Il peso', nel.length > 1 ? 'I puntini saltano da un giorno all\'altro, la linea dice dove vai' : '', nel.length > 1 ? _bsGraficoPeso(nel, p, goal) : `<p class="ns-vuoto">${nel.length ? 'Una pesata sola in questo periodo: con la prossima nasce la linea.' : 'Nessuna pesata in questo periodo.'}</p>`);
  const righe = filterTimelineByRange(tl, range).slice().sort((a, b) => a._ts - b._ts);
  return _bsPagina('tendenza', x.avviso, hero + periodi + _bsConfronto(range, w), peso + _bsEvoluzione(righe, w, range));
}

// ═══ CHECK ═══
function _bsGraficoCheck(punti, unita){
  const W = _bsLargo(), H = 156, v = punti.map(p => p.v), lo = Math.min(...v), k = Math.max(Math.max(...v) - lo, 1);
  const X = (i) => 30 + i * (W - 60) / (punti.length - 1), Y = (n) => 40 + (lo + k - n) / k * 68, ogni = Math.ceil(punti.length / (W / 58));
  return `<svg class="bs-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Andamento nei check, in ${unita}"><path class="bs-linea" d="M${punti.map((p, i) => `${X(i).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('L')}"/>${punti.map((p, i) => `<circle class="bs-pieno" cx="${X(i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="6"/>${(punti.length - 1 - i) % ogni ? '' : `<text class="bs-forte" x="${X(i).toFixed(1)}" y="${(Y(p.v) - 14).toFixed(1)}" text-anchor="middle">${_bsN(p.v)}</text><text x="${X(i).toFixed(1)}" y="${H - 4}" text-anchor="middle">${trendShortDate(p.date)}</text>`}`).join('')}</svg>`;
}
function _bsCheck(x){
  const fatti = (ST.bodyChecks || []).filter(c => c.status === 'completed').sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const misure = (c) => (ST.bodyMeasurements || []).find(m => m.check_id === c.id) || {};
  const ultimo = _bsUltimoCheck() || (fatti[0] ? _bsKey(fatti[0].created_at) : null), fa = ultimo ? _bsGiorni(todayKey(), ultimo) : null, tardi = fa > BS_CHECK_OGNI, prossimo = ultimo ? _enAdd(ultimo, BS_CHECK_OGNI) : null;
  const cerchio = fa == null ? _nsCerchio('bk', [], '0', 'check fatti') : _nsCerchio('bk', [{ q: Math.min(1, fa / BS_CHECK_OGNI), cl: tardi ? 'bs-p-ora' : 'hs-p-ci' }], fmtNum(fa), fa === 1 ? 'giorno dall\'ultimo' : 'giorni dall\'ultimo');
  const lato = [fatti.length ? [`${fatti.length} check`, fatti.length === 1 ? 'completato' : 'completati'] : ['Il primo', 'è il punto di partenza'], [`Uno ogni ${BS_CHECK_OGNI} giorni`, prossimo ? `il prossimo ${tardi ? 'era atteso' : 'è'} ${_bsIl(prossimo)}` : 'foto e misure']];
  const serie = (k) => fatti.map(c => ({ v: Number(misure(c)[k]), date: _bsKey(c.created_at), c: misure(c)[k] != null })).filter(p => p.c).reverse();
  const vita = serie('waist_cm'), peso = serie('weight_kg'), scelta = vita.length > 1 ? vita : peso.length > 1 ? peso : null;
  const grafico = scelta ? _nsSezione('ns-3', `${scelta === vita ? 'La vita' : 'Il peso'}, check dopo check`, scelta === vita ? 'In centimetri' : 'In chili', _bsGraficoCheck(scelta, scelta === vita ? 'centimetri' : 'chili')) : '';
  const lista = fatti.length ? _nsSezione('ns-4', 'I tuoi check', `Tocca per vedere foto, misure e la lettura di ${esc(COACH_NAME)}`, fatti.map(c => { const m = misure(c);
    return _bsRiga(c.created_at ? _bsData(_bsKey(c.created_at)) : '—', m.waist_cm != null ? `vita ${_bsN(m.waist_cm)} cm` : '', m.weight_kg != null ? `${_bsN(m.weight_kg)} kg` : '', m.body_fat_pct != null ? `grasso ${_bsUno(m.body_fat_pct)}%` : '', `openBodyCheckDetail('${esc(c.id)}')`); }).join('')) : '';
  const a = _bsAdesso('check', x), nuovo = a ? '' : `<div class="hs-scorciatoie ns-5 bs-nuovo"><button onclick="m2EntryIntro();">${_bsCheckAperto() ? 'Riprendi il check fisico' : 'Nuovo check fisico'}</button></div>`;
  return _bsPagina('check', x.avviso, _nsHero(cerchio, lato) + nuovo, _bsAdessoHTML(a) + grafico + lista);
}

// ═══ ENERGIA ═══
function _bsGraficoEnergia(giorni){
  const W = _bsLargo(), H = 200, n = giorni.length, X = (i) => 38 + i * (W - 56) / Math.max(1, n - 1), Y = (v) => 14 + (5 - v) * 38, r = n > 10 ? 4 : 6.5;
  const linea = (campo, cl) => { const tratti = []; let t = [];
    giorni.forEach((g, i) => { if(g[campo] == null){ if(t.length) tratti.push(t); t = []; } else t.push(`${X(i).toFixed(1)} ${Y(g[campo]).toFixed(1)}`); }); if(t.length) tratti.push(t);
    return tratti.filter(x => x.length > 1).map(x => `<path class="${cl}" d="M${x.join('L')}"/>`).join(''); };
  return `<svg class="bs-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Energia e stress, media di ogni giorno">${[5, 4, 3, 2, 1].map(v => `<path class="bs-gri" d="M18 ${Y(v)}H${W}"/><text y="${Y(v) + 4}">${v}</text>`).join('')}
    ${linea('stress', 'bs-stress')}${linea('energy', 'bs-linea')}${giorni.map((g, i) => (g.stress != null ? `<rect class="bs-pun" x="${(X(i) - r).toFixed(1)}" y="${(Y(g.stress) - r).toFixed(1)}" width="${2 * r}" height="${2 * r}"/>` : '') + (g.energy != null ? `<circle class="bs-pieno" cx="${X(i).toFixed(1)}" cy="${Y(g.energy).toFixed(1)}" r="${r}"/>` : '')).join('')}
    ${giorni.map((g, i) => n > 10 && (n - 1 - i) % 7 ? '' : `<text x="${X(i).toFixed(1)}" y="${H - 6}" text-anchor="${n > 10 && i === n - 1 ? 'end' : 'middle'}">${_bsGiornino(g.giorno, n)}</text>`).join('')}</svg>
    <div class="ns-legenda"><span class="bs-l-linea">energia</span><span class="bs-l-stress">stress</span></div>`;
}
const _bsGiornino = (k, n) => n > 10 ? trendShortDate(k) : k === todayKey() ? 'oggi' : _nsDi(k).toLocaleDateString('it-IT', { weekday: 'short' }).slice(0, 3) + ' ' + Number(k.slice(8));
function _bsSonno(giorni){
  const n = giorni.length, max = Math.max(8, ...giorni.map(g => g.sonno || 0));
  if(!giorni.some(g => g.sonno != null)) return '';
  return _nsSezione('ns-4', 'Il sonno', 'Ore per notte', `<div class="bs-sonno${n > 10 ? ' bs-fitto' : ''}" style="--n:${n}">${giorni.map(g => g.sonno == null ? `<i class="bs-niente">${n > 10 ? '' : '–'}</i>` : `<i style="height:${Math.max(4, g.sonno / max * 100).toFixed(1)}%" title="${esc(fmtDate(g.giorno))}: ${_bsUno(g.sonno)} ore">${n > 10 ? '' : _bsUno(g.sonno)}</i>`).join('')}</div>
    <div class="ns-etichette bs-sotto-sonno" style="--n:${n > 10 ? 2 : n}">${n > 10 ? `<span>${trendShortDate(giorni[0].giorno)}</span><span>oggi</span>` : giorni.map(g => `<span>${_bsGiornino(g.giorno, n)}</span>`).join('')}</div>`);
}
function _bsEnergia(x){
  const periodo = ENERGIA_PERIODI[ST.energiaPeriodo] ? ST.energiaPeriodo : 'settimana', n = ENERGIA_PERIODI[periodo], oggi = todayKey();
  caricaRilevazioni(n);
  const periodi = _bsPeriodi([['settimana', 'Settimana'], ['mese', 'Mese']], periodo, 'energiaPeriodo');
  if(!ST.rilevazioni) return _bsPagina('energia', x.avviso, _nsHero(_nsCerchio('be', [], '—', 'sto leggendo…'), []) + periodi, '');
  const a = andamentoComeStai(ST.rilevazioni.righe, ST.dailyLog || {}, n, oggi);
  const avviso = ST.rilevazioni.fallita ? _bsAvviso(`Non sono riuscito a leggere le ultime risposte${senzaRete() ? ': sei senza rete' : ''}.`, 'ST.rilevazioni.letto=null;renderBody();') : '';
  const media = (k) => _enMedia(a.giorni.map(g => g[k]).filter(v => v != null)), en = media('energy'), st = media('stress'), notti = a.giorni.filter(g => g.sonno != null).length;
  const lato = [st != null ? [`${_bsUno(st)} su 5`, 'stress medio'] : null, a.sonnoMedio != null ? [`${_bsUno(a.sonnoMedio)} ore`, `sonno medio, ${_nsPiu(notti, 'notte segnata', 'notti segnate')} su ${n}`] : null, a.riposini ? [_nsPiu(a.riposini, 'riposino', 'riposini'), _enDurata(a.riposinoMin)] : null];
  const hero = _nsHero(_nsCerchio('be', en != null ? [{ q: en / 5, cl: 'hs-p-ci' }] : [], en != null ? _bsUno(en) : '—', en != null ? 'su 5, energia media' : 'nessuna risposta'), lato.some(Boolean) ? lato : [['Energia', 'rispondi e il cerchio si riempie']]);
  // «Come stai oggi» è quello della Home: stessa card, stessa scrittura
  const g = getDailyLog(oggi) || {}, manca = g.sleep_hours == null || g.energy == null || g.stress == null, aperta = ST.comeStaiAperta === oggi, chiede = !!(ST.user && ST.user.id && ST.dailyLog && manca && !aperta && !_hsRinviate().includes('diario'));
  const adesso = chiede ? _bsAdessoHTML({ tipo: 'Oggi', titolo: 'Come ti sei svegliato?', perche: 'Sonno, energia e stress: tre tocchi, e questa pagina si riempie.', tasto: 'Rispondi', fai: 'homeComeStai()', voce: 'diario', altri: _bsAltri('diario') }) : '';
  const verso = { cala: 'in calo', sale: 'in salita', stabile: 'stabile' }, V = [a.oggi.energia ? `energia ${verso[a.oggi.energia]}` : '', a.oggi.stress ? `stress ${verso[a.oggi.stress]}` : ''].filter(Boolean);
  const punti = a.oggi.punti.map(p => `<div class="bs-punto"><span class="bs-giorno">${p.momento === 'mattino' ? 'mattino' : 'ore ' + p.momento}</span><span class="bs-chi"><b>${p.energy != null ? `Energia ${p.energy}, ${esc(diarioParola('energy', p.energy))}` : 'Energia —'}</b><small>${p.stress != null ? `Stress ${p.stress}, ${esc(diarioParola('stress', p.stress))}` : 'Stress —'}${p.riposino_min > 0 ? `, riposino ${_enDurata(p.riposino_min)}` : ''}</small></span></div>`).join('');
  const oggiHTML = chiede && !punti ? '' : _nsSezione('ns-3', 'Oggi', V.length ? _hsFraseSola(V.join(', ')) : '', punti + (chiede || !ST.user ? '' : _hsRigaComeStai()));
  if(a.vuoto) return _bsPagina('energia', x.avviso + avviso, hero + periodi, (adesso || oggiHTML) + (adesso ? '' : '') + `<p class="ns-vuoto ns-4">Ancora niente da mostrare. Rispondi a «Come stai oggi» e a «Come stai adesso?»: qui vedrai come cambiano energia e stress.</p>`);
  const grafico = _nsSezione('ns-3', 'Energia e stress', 'Media di ogni giorno, da 1 a 5', _bsGraficoEnergia(a.giorni)), m = a.nellaGiornata;
  const giornata = m.length > 1 ? _nsSezione('ns-5', 'Nella giornata', periodo === 'settimana' ? 'Media della settimana' : 'Media del mese', `<div class="bs-scorri"><div class="bs-tab" style="--n:${m.length}"><span></span>${m.map(q => `<span class="bs-ore">${q.momento === 'mattino' ? 'mattino' : 'ore ' + q.momento}</span>`).join('')}<span class="bs-voce">Energia</span>${m.map(q => `<b>${q.energy == null ? '—' : _bsUno(q.energy)}</b>`).join('')}<span class="bs-voce">Stress</span>${m.map(q => `<b>${q.stress == null ? '—' : _bsUno(q.stress)}</b>`).join('')}</div></div>`) : '';
  return _bsPagina('energia', x.avviso + avviso, hero + periodi + giornata, adesso + oggiHTML + grafico + _bsSonno(a.giorni));
}

// ═══ ANALISI ═══
// La fascia giusta sta al centro della barra (o da un lato, se ha un solo limite), il punto è il valore
function _bsFascia(v, f){
  const stretto = (p) => Math.max(4, Math.min(96, p));
  if(!f || (f.min == null && f.max == null)) return null;
  if(f.min != null && f.max != null && f.max > f.min) return { a: 25, b: 75, p: stretto(25 + (v - f.min) / (f.max - f.min) * 50) };
  if(f.max != null) return { a: 0, b: 70, p: stretto(f.max ? v / f.max * 70 : 0) };
  return { a: 30, b: 100, p: stretto(f.min ? v / f.min * 30 : 100) };
}
function _bsValore(x, da){
  const f = x.ultimo.fascia, b = _bsFascia(x.ultimo.valore, f), aperto = ST.analisiValore && ST.analisiValore.id === x.id && ST.analisiValore.da === da;
  const freccia = { su: '↑', giu: '↓', pari: '→' }[x.tendenza] || '', parola = { su: 'in salita', giu: 'in calo', pari: 'stabile' }[x.tendenza];
  const ultima = ((_anRighe() || [])[0] || {}).test_date, vecchio = x.ultimo.date !== ultima;
  const limite = x.segno && f ? (f.max != null && x.ultimo.valore > f.max ? `sopra ${_anIt(f.max)}` : `sotto ${_anIt(f.min)}`) : esc(x.unita);
  return `<button type="button" class="bs-fa${x.segno ? ' bs-fuori' : ''}" onclick="apriValore('${esc(x.id)}','${da}')" aria-expanded="${!!aperto}"><span class="bs-chi"><b>${esc(x.label)}</b>${vecchio || da === 'fam' ? `<small>${esc(_anDataBreve(x.ultimo.date))}</small>` : ''}</span>${b ? `<span class="bs-barra" aria-hidden="true"><i style="left:${b.a}%;right:${100 - b.b}%"></i><u style="left:${b.p.toFixed(1)}%"></u></span>` : '<span class="bs-senza">senza fascia</span>'}<span class="bs-val"><b>${esc(_anIt(x.ultimo.valore))}${freccia ? `<em aria-label="${parola}">${freccia}</em>` : ''}</b><small>${limite}</small></span></button>${aperto ? `<div class="bs-aperto">${_anValoreGraficoHTML(x)}</div>` : ''}`;
}
function _bsAnalisi(x){
  const righe = _anRighe(), busy = ST.analisiBusy;
  if(righe === null){
    if(!ST.bloodLetturaFallita && !ST.bloodInLettura){ ST.bloodInLettura = true; loadBloodTests().finally(() => { ST.bloodInLettura = false; if(ST.page === 'body' && ST.bodyTab === 'analisi') renderBody(); }); }
    return _bsPagina('analisi', ST.bloodLetturaFallita ? _bsAvviso(`Non riesco a leggere le analisi${senzaRete() ? ': sei senza rete' : ''}. Quello che hai salvato è al sicuro.`, 'ST.bloodLetturaFallita=false;ST.bloodTests=null;renderBody()') : '', _nsHero(_nsCerchio('ba', [], '—', ST.bloodLetturaFallita ? 'non letti' : 'sto leggendo…'), []), '');
  }
  const azione = (t, s, b, f) => `<div class="hs-riga"><span class="hs-riga-testo"><b>${t}</b><small>${s}</small></span><button type="button" class="hs-btn" onclick="${f}"${busy ? ' disabled' : ''}>${b}</button></div>`;
  const aggiungi = _nsSezione('ns-5', 'Aggiungi', busy ? (busy === 'csv' ? 'Importo lo storico…' : 'Leggo il referto…') : '', `${azione('Referto, PDF o foto', `Lo legge ${esc(COACH_NAME)}`, 'Carica', 'caricaAnalisi()')}${azione('File CSV', 'Per lo storico', 'Importa', 'scegliCSV()')}${azione('A mano', 'Un valore alla volta', 'Scrivi', 'aggiungiAnalisiAMano()')}
    <input id="an-file" type="file" accept="image/*,application/pdf" onchange="leggiReferto(this)"${busy ? ' disabled' : ''} hidden><input id="an-csv" type="file" accept=".csv,text/csv,text/plain" onchange="importaCSV(this)"${busy ? ' disabled' : ''} hidden>`);
  if(!righe.length) return _bsPagina('analisi', '', _nsHero(_nsCerchio('ba', [], '0', 'prelievi'), [['Le tue analisi', 'restano qui, per data']]),
    `<div class="ns-calma ns-2"><b>Nessuna analisi ancora</b><p>Carica il referto, anche di anni fa, o il file dello storico: ${esc(COACH_NAME)} ti dice che cosa è cambiato.</p></div>` + aggiungi);
  const valori = _anValori(righe), ultima = righe[0], donazioni = righe.filter(r => r.donazione).length, prima = righe[righe.length - 1].test_date;
  const diOra = valori.filter(v => v.ultimo.date === ultima.test_date && v.ultimo.fascia), fuori = diOra.filter(v => v.segno), dentro = diOra.length - fuori.length;
  const hero = _nsHero(_nsCerchio('ba', diOra.length ? [{ q: dentro / diOra.length, cl: 'hs-p-ci' }] : [], diOra.length ? `${dentro} su ${diOra.length}` : '—', diOra.length ? 'valori in fascia' : 'nessuna fascia', 38),
    [[_bsData(ultima.test_date), `ultimo prelievo${ultima.donazione ? ', con donazione' : ''}`], [_nsPiu(righe.length, 'prelievo', 'prelievi'), `${_nsPiu(donazioni, 'donazione', 'donazioni')}${righe.length > 1 ? `, dal ${prima.slice(0, 4)}` : ''}`]]);
  const chiave = ZTEsami.PANORAMICA.map(k => valori.find(v => v.id === k)).filter(v => v && !fuori.includes(v));
  const famiglie = ZTEsami.FAMIGLIE.map(f => ({ f, v: valori.filter(q => q.famiglia === f.chiave) })).filter(q => q.v.length).map(({ f, v }) => {
    const aperta = !!(ST.analisiFamiglie || {})[f.chiave], n = v.filter(q => q.segno).length;
    return _bsRiga(esc(f.label), `${_nsPiu(v.length, 'valore', 'valori')}${n ? `, ${n} fuori fascia` : ''}`, '', '', `apriFamiglia('${esc(f.chiave)}')`, aperta) + (aperta ? `<div class="bs-dentro">${v.map(q => _bsValore(q, 'fam')).join('')}</div>` : '');
  }).join('');
  const tabella = righe.length > 1 && valori.length ? _bsRiga('La tabella completa', `${_nsPiu(valori.length, 'valore', 'valori')} per ${righe.length} date`, '', '', 'ST.analisiTabella=!ST.analisiTabella;renderBody()', !!ST.analisiTabella) + (ST.analisiTabella ? _anTabellaCorpo(valori, righe) : '') : '';
  const tutte = ST.analisiTutte || righe.length <= ANALISI_PER_DATA, mostra = tutte ? righe : righe.slice(0, ANALISI_PER_DATA);
  if(!tutte && ST.analisiAperta && !mostra.some(r => r.id === ST.analisiAperta)){ const r = righe.find(q => q.id === ST.analisiAperta); if(r) mostra.push(r); }
  const sesso = _anSesso(), perData = mostra.map(r => { const v = ZTEsami.daRiga(r), n = v.filter(q => ZTEsami.fuoriFascia(q.valore, ZTEsami.fasciaPer(q, sesso))).length, aperta = ST.analisiAperta === r.id;
    return _bsRiga(_bsData(r.test_date), [_nsPiu(v.length, 'valore', 'valori'), n ? `${n} fuori fascia` : '', r.donazione ? 'donazione' : ''].filter(Boolean).join(', '), '', '', `apriAnalisi('${esc(r.id)}')`, aperta) + (aperta ? _anDettaglioHTML(r, righe) : ''); }).join('')
    + (tutte ? '' : _bsRiga('Mostra tutti', `altri ${righe.length - mostra.length}`, '', '', 'ST.analisiTutte=true;renderBody()'));
  return _bsPagina('analisi', x.avviso, hero + (fuori.length ? _nsSezione('ns-2', 'Fuori fascia', BLOOD_MEDICO, fuori.map(v => _bsValore(v, 'fuori')).join('')) : '') + aggiungi,
    (chiave.length ? _nsSezione('ns-3', 'I valori chiave', 'La parte verde è la fascia giusta. Tocca per vedere gli anni.', chiave.map(v => _bsValore(v, 'pan')).join('')) : '') + _nsSezione('ns-4', 'Tutti i valori', '', famiglie + tabella) + _nsSezione('ns-5', 'Per data', '', perData));
}

// La pagina intera: x = { giorno, valori, fitdays } del modulo delle misure, preparati da renderBody; caricando = dati del corpo non ancora letti
function bodyScalaHTML(tab, x){
  if(x.caricando){
    const giu = ST.bodyLetturaFallita;
    return _bsPagina(tab, giu ? _bsAvviso(`Non riesco a leggere i dati del corpo${senzaRete() ? ': sei senza rete' : ''}. Quello che hai salvato è al sicuro.`, 'loadBodyLogs()') : '', _nsHero(_nsCerchio('b0', [], '—', giu ? 'non letti' : 'sto leggendo…'), []), '');
  }
  const dati = { ...x, pesate: getWeighIns(), avviso: ST.bodyLetturaFallita ? _bsAvviso(`Dati del corpo non aggiornati: l'ultima lettura non è riuscita${senzaRete() ? ' (sei senza rete)' : ''}.`, 'loadBodyLogs()') : '' };
  return ({ misure: _bsMisure, tendenza: _bsTendenza, check: _bsCheck, energia: _bsEnergia, analisi: _bsAnalisi }[tab] || _bsMisure)(dati);
}
