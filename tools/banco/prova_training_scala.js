// Training «verde unico» (25 dicembre 2026, app/training_scala.js): un cerchio solo per schermata coi suoi dati, la GIF dell'esercizio sempre
// in vista (serie e recupero), una seduta intera toccando i tasti veri, e ogni funzione di prima ancora raggiungibile.
//   node tools/banco/prova_training_scala.js
process.env.TZ = 'Europe/Rome';
const { boot } = require('./banco');
const { scheda410 } = require('./dati_scheda_400');
let ko = 0;
const atteso = (nome, got, exp) => {
  const ok = JSON.stringify(got) === JSON.stringify(exp);
  if(!ok) ko++;
  console.log((ok ? '  OK  ' : '  KO  ') + nome.padEnd(100), JSON.stringify(got), ok ? '' : '≠ atteso ' + JSON.stringify(exp));
};
const attendi = (ms) => new Promise(r => setTimeout(r, ms));
const U = 'u1', LUN = '2026-11-23';   // lunedì, seconda settimana del blocco
const giorno = (n) => { const d = new Date(LUN + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const mini = (nome) => ({ sessioni:[{ id:'upperA', name:'Upper A', type:'Forza', rir:2, exercises:[{ codice:'EX378', name:`Rematore ${nome}`, sets:2, reps:'8-12', rest_sec:60, eq:'elastico', gruppo_target:'dorsali', pattern:'tirata orizzontale', progressione:'carico' }] }] });
const fatto = (n, sid) => ({ id:'w' + n + sid, user_id:U, date:giorno(n), session_type:sid, completed:true, created_at:giorno(n) + 'T08:00:00Z' });
// una serie per ogni esercizio della seduta, nei giorni dati: [giorno, carico, ripetizioni]
const serieDi = (SC, sid, giorni) => giorni.flatMap(([n, carico, reps]) => SC.sessioni.find(s => s.id === sid).exercises.map(e =>
  ({ id:`l${n}${e.codice}`, user_id:U, date:giorno(n), session_id:sid, exercise_name:e.name, exercise_code:e.codice, set_number:1, resistance:/^Trazioni/.test(e.name) ? null : String(carico), band_color:/^Trazioni/.test(e.name) ? 'Viola' : null, reps, rir_actual:2, created_at:giorno(n) + 'T08:00:00Z' })));
async function app(o = {}){
  const SC = o.scheda === undefined ? scheda410() : o.scheda, oggi = o.oggi || giorno(1);
  const t = {
    profiles:[{ id:U, first_name:'X', m2_skipped:true, unit:'lbs', train_start_date:'2026-11-16', obiettivo:'ricomposizione', tipo_allenamento:'casa', attrezzatura:['elastico'], note_salute:'Esperienza: avanzato', train_giorni:[1, 2, 4, 5], train_orario:'07:15', ...(o.profilo || {}) }],
    schede_utente: (SC ? [{ id:'s1', user_id:U, attiva:true, blocco_n:3, scheda:SC }] : []).concat(o.altreSchede || []), esercizi_catalog:[], training_logs:o.logs || [], training_notes:[], workouts:o.workouts || [], body_logs:[], weight_logs:[], meals:[], meal_items:[],
    fasting_days:[], daily_log:[], app_errors:[], supplements:[], nutrilite_catalog:[], supplements_log:[], coach_proposals:[], weekly_pictures:[], __veri:['schede_utente', 'profiles'],
  };
  const b = boot(t, { now:oggi + 'T07:00:00', locale:{ zt_v5:o.v5 || '1' } });
  await b.avviato;
  const W = b.win, ST = W.eval('ST');
  W.HTMLElement.prototype.scrollIntoView = () => {}; W.scrollTo = () => {};
  ST.user = { id:U, email:'x@y' }; ST.profile = t.profiles[0]; ST.catalog = []; ST.activeDay = oggi; ST.aiCue = {};
  W.callAI = async () => ''; W.cuePer = async () => '';
  let chieste = 0;
  W.fetchExerciseMedia = async (nome, codice) => { chieste++; if(o.senzaGif) throw new Error('rete'); return { status:'cached', cached_url:`https://esempio.test/${codice || nome}.gif` }; };
  await W.loadActiveScheda(); await W.loadTrainingHomeData();
  ST.trainTab = 'piano'; W.showPage('training'); await attendi(250);
  const pag = () => W.document.getElementById('page-training'), q = (s) => pag().querySelector(s), tt = (s) => [...pag().querySelectorAll(s)].map(e => e.textContent.replace(/\s+/g, ' ').trim());
  const tocca = async (testo, dentro = '') => { const e = [...pag().querySelectorAll(dentro + ' button')].find(x => x.textContent.replace(/\s+/g, ' ').trim() === testo); if(!e) throw new Error('manca il tasto «' + testo + '» fra ' + tt(dentro + ' button').join(' | ')); e.click(); await attendi(60); };
  const fai = (x) => [...pag().querySelectorAll('[onclick*="' + x + '"]')].length > 0;
  return { ...b, t, W, ST, q, tt, tocca, fai, pag, chieste:() => chieste };
}
const rotto = (e) => /\bAI\b|NaN|undefined|null|Infinity/.test(e.textContent);

(async () => {
  const SC = scheda410();
  { // Programma, con una seduta fatta lunedì
    const { ST, q, tt, tocca, fai, pag } = await app({ workouts:[fatto(0, 'upperA')], logs:serieDi(SC, 'upperA', [[0, 40, 10]]) });
    atteso('Programma: due schede, un cerchio, un solo tasto pieno', [tt('.ns-schede button'), tt('.ns-cerchio').length, tt('.hs-vai')], [['Programma', 'Progressione'], 1, ['Inizia la seduta']]);
    atteso('il cerchio dice le sedute della settimana', /1 su 4 ?sedute questa settimana/.test(tt('.ns-cerchio')[0]), true);
    atteso('Adesso è la seduta proposta, la stessa della Home', [/^Lower A, \d+ minuti$/.test(tt('.ns-adesso h2')[0]), fai("openTrainingSession('lowerA')")], [true, true]);
    atteso('la settimana: lunedì fatta, martedì oggi, giovedì e venerdì previste, tre riposi', [...pag().querySelectorAll('.ts-sett .ns-d')].map(x => x.className.replace('ns-d', '').trim()), ['', 'ns-ades', 'ts-no', 'ns-poi', 'ns-poi', 'ts-no', 'ts-no']);
    atteso('niente proteine né calorie in Training', /protein|kcal/i.test(pag().textContent), false);
    atteso('ogni funzione di prima ha il suo tasto', ["openTrainingSession('upperA')", "openTrainingSession('upperB')", "openTrainingSession('lowerB')", "openTrainingSession('recoveryUpper')", "openTrainingSession('recoveryLower')", 'markRestChosen()', 'openInjuryModal()', 'apriPausa()', 'rinnovaRiscaldamento()', 'toggleTrainComeCresci()', "showInfoModal('scarico')", 'trainVolumeOpen', 'openDayDetail('].filter(x => !fai(x)), []);
    const n = (s) => Number(s.replace(',', '.')), petto = tt('.ts-m').map(x => x.match(/^(.*?) ?([\d,]+)$/)).filter(Boolean).map(m => [m[1], n(m[2])]);
    atteso('le serie per muscolo contano solo quelle registrate', [petto.length > 6, petto.some(x => x[1] > 0), petto.find(x => x[0] === 'Quadricipiti')[1]], [true, true, 0]);
    await tocca('Come si conta'); await tocca('Leggi');
    atteso('«Come si conta» e «Come cresci» si aprono lì', tt('.ts-spiega').length, 2);
    atteso('nessun «AI», nessun numero rotto', rotto(pag()), false);
    ST.trainHomeData = { errore:true }; ST.page = 'training'; await tocca('Chiudi', '#volume-card ~ *, .ns-sez');
    atteso('senza rete: lo dice e c\'è Riprova', tt('.hs-vai'), ['Riprova']);
  }
  { // Una seduta intera, coi tasti veri
    const { W, ST, t, q, tt, tocca, fai, pag, supa } = await app({ workouts:[fatto(-7, 'upperA'), fatto(0, 'lowerA')], logs:serieDi(SC, 'upperA', [[-7, 40, 10]]) });
    W.openTrainingSession('upperA'); await attendi(80);
    atteso('la seduta: un cerchio, un «Adesso», la GIF dell\'esercizio', [tt('.ns-cerchio').length, tt('.ts-adesso').length, q('#adesso5 img.ts-gif').getAttribute('src')], [1, 1, 'https://esempio.test/EX378.gif']);
    atteso('prima della prima serie c\'è «Prima di iniziare», con attivazione', [tt('.ns-sez h2')[0], fai('activationFlowStart()')], ['Prima di iniziare', true]);
    const img = q('img.ts-gif');
    q('.ts-passo:last-child button:last-child').click(); await attendi(30);
    atteso('un tocco su + non fa ripartire la GIF (stesso nodo)', q('img.ts-gif') === img, true);
    q('.ts-passo:last-child button:first-child').click();
    let giri = 0, senzaGif = 0, scelteBanda = 0; const nomi = new Set();
    while(q('#adesso5-fatta, .adesso5-fatta') && giri++ < 60){
      nomi.add(ST.trainAdesso.exName);
      if(!q('#adesso5 img.ts-gif')) senzaGif++;
      if(q('.adesso5-banda') && !ST.trainAdesso.band){ q('.adesso5-banda').click(); scelteBanda++; }
      if(q('#adesso5-fatta')) q('#adesso5-fatta').click();
      else { // a tempo: la tenuta, poi il registro
        const { sid, exName, setNum } = ST.trainAdesso; W.openLogModal(sid, exName, setNum, { timedTarget:30 }); await attendi(20);
        if(!q('#adesso5 .tl5-salva')) throw new Error('registro non aperto in Adesso'); q('.tl5-salva').click();
      }
      await attendi(40);
      if(ST.trainCountdown){
        if(!q('#adesso5 img.ts-gif')) senzaGif++;
        if(giri === 1){
          atteso('nel recupero: il cerchio conta alla rovescia, «Poi» dice cosa tocca, la GIF è la sua', [/^\d:\d\d ?recupero/.test(tt('#ts-hero .ns-cerchio')[0]), tt('.ns-ora-qui')[0], /EX482/.test(q('img.ts-gif').src), !!q('.rest-modal-overlay')], [true, 'PoiA2, serie 1 di 3', true, false]);
          const s0 = ST.trainCountdown.seconds; await tocca('+ 15 secondi', '#adesso5'); const s1 = ST.trainCountdown.seconds; await tocca('− 15 secondi', '#adesso5');
          atteso('+15 e −15 secondi', [s1 - s0, ST.trainCountdown.seconds - s0], [15, 0]);
          const g = q('img.ts-gif'); ST.trainCountdown.endTime -= 5000; W.tickCountdown();
          atteso('ogni secondo cambia il cerchio, la GIF resta la stessa', [q('img.ts-gif') === g, ST.trainCountdown.seconds <= s0 - 5], [true, true]);
          const righe = t.training_logs.length; await tocca('Correggi la serie appena fatta', '#adesso5');
          atteso('«Correggi» riapre la serie appena fatta nella sua riga, senza perderla', [t.training_logs.length, tt('.ts-es .ts-serie').length > 0 || !!q('.tl5-salva') || !!ST.trainEditingKey], [righe, true]);
          W.eval('ST.trainEditingKey=null;ST.editingSet=null'); W.renderTraining();
        }
        await tocca('Sono pronto', '#adesso5');
      }
    }
    const tot = SC.sessioni[0].exercises.reduce((a, e) => a + e.sets, 0);
    atteso('fatte tutte le serie, una riga l\'una nel database', [tt('#ts-hero .ns-cerchio')[0].match(/^\d+ su \d+/)[0], t.training_logs.filter(l => l.date === giorno(1)).length], [`${tot} su ${tot}`, tot]);
    atteso('la GIF non è mai mancata, in nessun esercizio', [senzaGif, nomi.size], [0, SC.sessioni[0].exercises.length]);
    atteso('alla fine: «Finisci la seduta»', tt('#adesso5 button'), ['Finisci la seduta']);
    await tocca('Finisci la seduta', '#adesso5'); await attendi(300);
    atteso('la seduta è segnata come completata', t.workouts.filter(w => w.date === giorno(1) && w.session_type === 'upperA' && w.completed).length, 1);
    atteso('nessun «AI», nessun numero rotto', rotto(pag()), false);
  }
  { // Una riga dell'elenco: dettagli e azioni; senza rete la GIF si riprova
    const { W, ST, q, tt, tocca, fai, chieste } = await app({ senzaGif:true });
    W.openTrainingSession('upperB'); await attendi(80);
    atteso('GIF che non arriva: lo dice, non un buco', tt('.ts-gif-senza'), ['Immagine non arrivata: serve la rete']);
    const n = chieste(); W.renderTraining(); await attendi(30);
    atteso('non la richiede a ogni tocco', chieste(), n);
    Object.values(ST.exerciseGifCache).forEach(x => x.quando -= 21000); W.renderTraining(); await attendi(30);
    atteso('dopo 20 secondi la richiede da sola', chieste() > n, true);
    q('.ts-es-testa').click(); await attendi(30);
    atteso('la riga aperta: inizia, come si fa, cambia per oggi, nota', tt('.ts-es-tasti button'), ['Inizia la serie 1', 'Come si fa', 'Cambia per oggi', 'Nota']);
    await tocca('Nota', '#adesso5');
    atteso('la nota si scrive in «Adesso»', !!q('#adesso5 textarea'), true);
    ST.trainNoteEditing = null; W.renderTraining(); await tocca('Registro', '#adesso5');
    atteso('il registro completo si apre in «Adesso», una volta sola', [tt('.tl5-registro').length, !!q('#adesso5 #tl-reps'), !!q('#tl-rir')], [1, true, true]);
    await tocca('Chiudi senza salvare', '#adesso5'); q('.ts-indietro').click(); await attendi(30);
    atteso('‹ torna al Programma', [ST.trainSession, tt('h1')[0]], [null, 'Training']);
    W.openTrainingSession('recoveryUpper'); await attendi(50);
    atteso('il recupero attivo si apre nella veste nuova', [tt('h1')[0], !!q('.ts-recupero'), fai('recoveryFlowStart')], ['Recovery Day', true, true]);
  }
  { // Progressione
    const { W, ST, q, tt, tocca, fai, pag } = await app({ workouts:[fatto(-7, 'upperA'), fatto(0, 'upperA')], logs:serieDi(SC, 'upperA', [[-7, 40, 10], [0, 50, 9]]) });
    await tocca('Progressione'); await attendi(400);
    const N = SC.sessioni[0].exercises.length;
    atteso('Progressione: il cerchio conta gli esercizi in crescita', [tt('.ns-cerchio').length, new RegExp(`^\\d+ su ${N} ?esercizi in crescita`).test(tt('.ns-cerchio')[0])], [1, true]);
    const c = W._tsCrescita(), corda = c.find(r => /Rematore|Piegamenti/.test(r.nome));
    atteso('più carico vale come crescita, meno ripetizioni a parità di elastico no', [corda.esito, c.find(r => /^Trazioni/.test(r.nome)).esito], [1, -1]);
    q('.ts-cr').click(); await attendi(150);
    atteso('tocco un esercizio: il suo grafico, con le scelte di prima', [ST.trainSelectedEx === q('.ts-cr').dataset.ex || tt('.ts-uno')[0].includes(W.formatNomeEsercizio(q('.ts-cr').dataset.ex).nomeCorto), !!q('.ts-linea'), fai("trainProgChart='volume'"), fai("trainProgChart='zone'"), fai('toggleProgDropdown')], [true, true, true, true, true]);
    await tocca('Zone', '.ns-periodi');
    atteso('le zone: una colonna per seduta', tt('.ts-zone button').length, 2);
    const prima = tt('.ts-cal button')[1]; q('.ts-cal button').click(); await attendi(30);
    atteso('i giorni: ‹ va alla settimana prima, e ogni giorno si riapre', [tt('.ts-cal button')[1] !== prima, fai('openDayDetail(')], [true, true]);
    atteso('nessun «AI», nessun numero rotto', rotto(pag()), false);
  }
  { // Nessun dato
    const { q, tt, tocca, pag } = await app({ scheda:null, profilo:{ train_giorni:null, train_orario:null } });
    atteso('senza dati: il Programma dice da dove si parte, senza numeri inventati', [tt('.ns-adesso').length, rotto(pag())], [1, false]);
    await tocca('Progressione'); await attendi(300);
    atteso('senza dati: la Progressione dice cosa serve', [/ancora pochi dati/.test(tt('.ns-cerchio')[0]), /Servono almeno due sedute/.test(pag().textContent), rotto(pag())], [true, true, false]);
  }
  { // Scarico, pausa, blocco nuovo che parte da solo lunedì
    const p = await app({ profilo:{ pause:[{ id:'p', inizio:giorno(0), fine:null, motivo:'Vacanza', moduli:{ allenamento:true, cibo:true, pesate:true } }] } });
    atteso('in pausa: niente tasto pieno, si dice', [p.tt('.hs-vai').length, /Sei in pausa/.test(p.pag().textContent), p.fai('apriPausa()')], [0, true, true]);
    // cinque settimane da quattro sedute: la sesta è lo scarico
    const fatte = [0, 1, 2, 3, 4].flatMap(s => [0, 1, 3, 4].map(d => fatto(-35 + s * 7 + d, 'upperA')));
    const attesa = { scheda:mini('vecchio'), workouts:fatte, profilo:{ train_start_date:giorno(-35), blocco_prossimo:{ scheda_id:'nuova', parte_il:giorno(7) } }, altreSchede:[{ id:'nuova', user_id:U, attiva:false, blocco_n:4, scheda:mini('nuovo') }] };
    const a = await app({ ...attesa, oggi:giorno(4) });
    atteso('settimana di scarico: lo dice, e la partenza di lunedì è in vista con «annulla»', [/Settimana 6 di 6/.test(a.tt('.ns-lato')[0]), a.fai('annullaBloccoProgrammato'), await a.W.avviaBloccoProgrammato()], [true, true, false]);
    const l = await app({ ...attesa, oggi:giorno(7) }); await l.W.avviaBloccoProgrammato(); await attendi(200); l.W.showPage('training'); await attendi(200);
    atteso('lunedì il programma nuovo parte da solo: settimana 1, scheda nuova', [/Settimana 1 di 6/.test(l.tt('.ns-lato')[0]), l.t.schede_utente.filter(s => s.attiva).map(s => s.id), l.t.profiles[0].blocco_prossimo], [true, ['nuova'], null]);
    l.W.openTrainingSession('upperA'); await attendi(60);
    atteso('e la seduta è quella nuova', l.tt('.adesso5-nome')[0], 'Rematore nuovo');
  }
  { // A veste spenta la pagina di prima
    const { W, q, tt } = await app({ v5:'0', workouts:[fatto(0, 'upperA')] });
    atteso('veste spenta: niente cerchio, la pagina di prima', [!!q('.ts'), !!q('.nutrition-subnav') || tt('button').some(x => /Programma/i.test(x))], [false, true]);
  }
  console.log(ko ? `\n  ${ko} KO` : '\n  tutto verde');
  process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
