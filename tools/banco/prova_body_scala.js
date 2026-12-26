// Body «verde unico» (26 dicembre 2026, app/body_scala.js): le cinque schede, un cerchio solo per scheda, i dati veri, e ogni funzione di
// prima ancora raggiungibile da un tasto. Tanti dati, pochi, nessuno, lettura non riuscita, pausa delle pesate.
//   node tools/banco/prova_body_scala.js
process.env.TZ = 'Europe/Rome';
const { boot } = require('./banco');
let ko = 0;
const atteso = (nome, got, exp) => {
  const ok = JSON.stringify(got) === JSON.stringify(exp);
  if(!ok) ko++;
  console.log((ok ? '  OK  ' : '  KO  ') + nome.padEnd(92), JSON.stringify(got), ok ? '' : '≠ atteso ' + JSON.stringify(exp));
};
const attendi = (ms) => new Promise(r => setTimeout(r, ms));
const U = 'u1', OGGI = '2026-12-22';
const giorno = (n) => { const d = new Date(OGGI + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const peso = (n, kg) => ({ id:'w' + n, user_id:U, date:giorno(n), weight_kg:kg, created_at:giorno(n) + 'T06:00:00Z' });
const check = (t, id, n, w, v, bf) => { t.body_checks.push({ id, user_id:U, status:'completed', created_at:giorno(n) + 'T08:00:00Z' }); t.body_measurements.push({ id:'m' + id, check_id:id, user_id:U, created_at:giorno(n) + 'T08:00:00Z', weight_kg:w, waist_cm:v, body_fat_pct:bf }); };
const e = (chiave, nome, valore, unita, rif_min, rif_max) => ({ chiave, nome, valore, unita, rif_min, rif_max });
function fixture(caso, cambi = {}){
  const t = { profiles:[{ id:U, first_name:'A', m2_skipped:true, obiettivo:'ricomposizione', weight_kg:72.65, goal_weight_kg:69, height_cm:172, ...cambi }], meals:[], meal_items:[], fasting_days:[], supplements:[], supplements_log:[], supplement_packages:[], supplement_package_items:[],
    weight_logs:[], body_logs:[], body_checks:[], body_measurements:[], body_check_ai:[], body_check_photos:[], blood_tests:[], daily_log:[], rilevazioni:[], app_errors:[], coach_proposals:[], workouts:[], training_logs:[] };
  if(caso === 'zero'){ Object.assign(t.profiles[0], { weight_kg:null, goal_weight_kg:null }); return t; }
  t.weight_logs = [peso(0, 72.65), peso(1, 72.9), peso(3, 73.1), peso(40, 74)];
  if(caso === 'pochi'){ t.weight_logs = [peso(0, 72.65)]; return t; }
  t.body_logs = [{ id:'b1', user_id:U, date:giorno(2), bf_pct:16.8, muscle_kg:55.6, visceral_fat:7, body_age:44, waist_cm:88 }];
  check(t, 'c1', 98, 71, 87.5, 17.2); check(t, 'c2', 200, 73.8, 90.5, 19);
  t.body_checks.push({ id:'c3', user_id:U, status:'in_progress', created_at:giorno(79) + 'T08:00:00Z' });
  for(let i = 0; i < 8; i++) t.blood_tests.push({ id:'e' + i, user_id:U, test_date:giorno(40 + i * 170), donazione:i > 0, fonte:'csv', esami:[e('emoglobina', 'Emoglobina', 14.9 - i / 10, 'g/dL', 13.5, 17.5), e('piastrine', 'Piastrine', i ? 170 : 151, '×10³/µL', 156, 400), e('ferritina', 'Ferritina', 38, 'ng/mL', 30, 400)] });
  t.daily_log = [0, 1, 2].map(n => ({ id:'d' + n, user_id:U, date:giorno(n), sleep_hours:6 + n / 2, energy:4, stress:2 }));
  t.rilevazioni = [{ id:'r1', user_id:U, giorno:OGGI, orario:11, energy:2, stress:3, riposino_min:25, rilevata_il:OGGI + 'T10:05:00Z' }];
  return t;
}
async function app(caso, { cambi, ora = '12:00', v5 = '1' } = {}){
  const t = fixture(caso, cambi), b = boot(t, { now:`${OGGI}T${ora}:00`, locale:{ zt_v5:v5 } });
  await b.avviato;
  const W = b.win, ST = W.eval('ST');
  ST.user = { id:U, email:'a@b.it' }; ST.profile = t.profiles[0]; W.applyProfile(ST.profile);
  ST.dailyLog = Object.fromEntries(t.daily_log.map(d => [d.date, d])); ST.activeDay = OGGI; ST.supps = []; ST.catalog = [];
  await W.loadAllDays(); await W.loadBodyLogs(); W.showPage('body'); await attendi(80);
  const pag = () => W.document.getElementById('page-body'), pulisci = (s) => s.replace(/\s+/g, ' ').trim(), tt = (s) => [...pag().querySelectorAll(s)].map(x => pulisci(x.textContent));
  const fai = (x) => [...pag().querySelectorAll('[onclick*="' + x + '"],[onchange*="' + x + '"]')].length;
  const vai = async (tab) => { ST.bodyTab = tab; W.renderBody(); await attendi(120); };
  const tocca = async (testo) => { const x = [...pag().querySelectorAll('button')].find(q => pulisci(q.textContent) === testo); if(!x) throw new Error('manca il tasto «' + testo + '»'); x.click(); await attendi(60); };
  const rotto = () => /\bAI\b|NaN|undefined|null|Infinity/.test(pag().textContent);
  return { ...b, W, ST, t, pag, tt, fai, vai, tocca, rotto };
}
const SCHEDE = ['misure', 'tendenza', 'check', 'energia', 'analisi'];

(async () => {
  { // Misure
    const { W, ST, tt, fai, tocca, rotto, vai, pag, supa } = await app('tanti');
    atteso('Misure: cinque schede, un cerchio solo, un solo tasto pieno', [tt('.ns-schede button'), tt('.ns-cerchio').length, tt('.hs-vai')], [['Misure', 'Tendenza', 'Check', 'Energia', 'Analisi'], 1, ['Riprendi il check']]);
    atteso('il cerchio: il peso com\'è sulla bilancia e la linea dell\'obiettivo', [/72,65/.test(tt('.ns-cerchio')[0]), /obiettivo 69/.test(tt('.ns-cerchio')[0]), !!pag().querySelector('.bs-meta')], [true, true, true]);
    atteso('a lato: quanto manca, il cambio da ieri, la media di 7 giorni', tt('.ns-lato b'), ['3,65 kg', '−0,25 kg', '72,9 kg']);
    atteso('Adesso: il check lasciato a metà, coi tasti per rimandarlo', [tt('.ns-adesso h2')[0], tt('.hs-altri button')], ['Finisci il check iniziato il 4 ottobre', ['Più tardi', 'Non oggi']]);
    atteso('la composizione: valori veri e BMI', tt('.bs-co > div').map(x => x.split(',')[0]).length === 8 && /24,6/.test(pag().querySelector('.bs-co').textContent) && /normopeso/.test(pag().querySelector('.bs-co').textContent), true);
    atteso('raggiungibili: pesata, report Fitdays, giorno, altre misure, salva, correggi', ['openWeighInSheet()', 'leggiReportFitdays(', 'bodyLogSetDate(', 'ST.bodyAdvOpen', 'saveBodyLog()', 'correggiRegistrazione('].map(x => fai(x) > 0), [true, true, true, true, true, true]);
    const CAMPI = ['bl-date', 'bl-weight', 'bl-waist', 'bl-bf', 'bl-muscle', 'bl-visceral', 'bl-bodyage', 'bl-hip', 'bl-chest', 'bl-bicep', 'bl-notes'], tutti = () => CAMPI.filter(i => !W.document.getElementById(i));
    atteso('le caselle che legge «Salva» ci sono tutte, chiuse', tutti(), []);
    pag().querySelector('[onclick*="bodyAdvOpen"]').click(); await attendi(30);
    atteso('… e aperte', [tutti(), W.document.getElementById('bl-hip').type], [[], 'number']);
    supa._calls.length = 0; W.document.getElementById('bl-waist').value = '87.9'; await tocca('Salva le misure'); await attendi(150);
    atteso('«Salva le misure» scrive una volta, la vita di oggi', supa._calls.filter(c => c.table === 'body_logs' && c.op !== 'select').map(c => { const r = [].concat(c.payload || c.data || c.rows || c.values)[0] || {}; return [c.op, r.date, r.waist_cm]; }), [['upsert', OGGI, 87.9]]);
    await tocca('Più tardi');
    atteso('«Più tardi»: Adesso sparisce, resta «Pesati ora»', [tt('.ns-adesso').length, tt('.hs-scorciatoie button')], [0, ['Pesati ora']]);
    // Tendenza
    await vai('tendenza');
    atteso('Tendenza: un cerchio con la media di 7 giorni, quattro periodi', [tt('.ns-cerchio').length, /72,9/.test(tt('.ns-cerchio')[0]), tt('.ns-periodi button')], [1, true, ['7 giorni', '30 giorni', '90 giorni', 'Tutto']]);
    await tocca('Tutto');
    atteso('ogni pesata è un puntino (4 pesate e i 2 check), l\'ultima in corallo, l\'obiettivo tratteggiato', [pag().querySelectorAll('.bs-pun').length + pag().querySelectorAll('.bs-ora').length, pag().querySelectorAll('.bs-ora').length, !!pag().querySelector('.bs-obi')], [W.getWeighIns().length, 1, true]);
    atteso('il confronto fra i check', tt('.bs-cf').slice(0, 3), ['5 giu15 setcambio', 'Peso, kg73,871−2,8', 'Vita, cm90,587,5−3']);
    // Check
    await vai('check');
    atteso('Check: i giorni dall\'ultimo, corallo se è tardi', [/98/.test(tt('.ns-cerchio')[0]), !!pag().querySelector('.bs-p-ora')], [true, true]);
    atteso('rimandato il check, il tasto resta comunque', tt('.hs-scorciatoie button'), ['Riprendi il check fisico']);
    atteso('i due check si aprono', fai('openBodyCheckDetail('), 2);
    // Energia
    await vai('energia');
    atteso('Energia: la media, il riposino, i punti di oggi con la direzione', [tt('.ns-cerchio').length, tt('.ns-lato b').slice(-1), tt('.bs-punto').length, tt('.ns-dx .ns-sotto')[0]], [1, ['1 riposino'], 2, 'Energia in calo, stress in salita']);
    pag().querySelector('.hs-riga .hs-btn').click(); await attendi(40);
    atteso('«Aggiorna» apre «Come stai oggi» qui, non in Home', [ST.page, tt('.cs-card').length], ['body', 1]);
    await tocca('Mese'); atteso('il mese: trenta notti', pag().querySelectorAll('.bs-sonno i').length, 30);
    // Analisi
    await vai('analisi'); await attendi(150);
    atteso('Analisi: quanti valori in fascia, fuori fascia prima di tutto', [/^2 su 3valori in fascia/.test(tt('.ns-cerchio')[0]), tt('.ns-sez h2')[0], tt('.bs-fuori').length, /sotto 156/.test(tt('.bs-fuori')[0])], [true, 'Fuori fascia', 1, true]);
    atteso('raggiungibili: referto, CSV, a mano, famiglie, tabella', ['caricaAnalisi()', 'scegliCSV()', 'aggiungiAnalisiAMano()', 'apriFamiglia(', 'ST.analisiTabella', 'leggiReferto(', 'importaCSV('].map(x => fai(x) > 0), Array(7).fill(true));
    atteso('per data: cinque, poi «Mostra tutti»', [fai('apriAnalisi('), fai('ST.analisiTutte')], [5, 1]);
    W.apriValore('emoglobina', 'pan'); await attendi(20); atteso('un valore toccato: il suo grafico', pag().querySelectorAll('.bs-aperto svg').length, 1);
    pag().querySelectorAll('[onclick*="apriAnalisi("]')[1].click(); await attendi(20);
    atteso('una data aperta: valori, donazione, modifica, elimina', [tt('.an-valore').length, ['toggleDonazione(', 'modificaAnalisi(', 'eliminaAnalisi('].map(fai)], [3, [1, 1, 1]]);
    ST.analisiTutte = true; ST.analisiTabella = true; W.renderBody(); atteso('tutte le date e la tabella', [fai('apriAnalisi('), tt('.an-tab').length], [8, 1]);
    for(const s of SCHEDE){ await vai(s); atteso(`${s}: nessun «AI», nessun numero rotto`, rotto(), false); }
    ST.pause = null; W.close();
  }
  { // obiettivo sopra il peso, senza obiettivo, pausa, mattina senza pesata
    const a = await app('tanti', { cambi:{ goal_weight_kg:78 } });
    atteso('chi deve salire ha la linea sopra l\'acqua', [!!a.pag().querySelector('.bs-asciutta'), a.tt('.ns-lato b')[0]], [true, '5,35 kg']); a.W.close();
    const b = await app('tanti', { cambi:{ goal_weight_kg:null } });
    atteso('senza obiettivo: niente linea, il tasto per sceglierlo', [!!b.pag().querySelector('.bs-meta'), b.fai('openSettingsModal()')], [false, 1]); b.W.close();
    const p = await app('tanti', { cambi:{ pause:[{ id:'p', inizio:giorno(3), fine:null, motivo:'Vacanza', moduli:{ allenamento:true, cibo:true, pesate:true } }] } });
    atteso('in pausa dalle pesate nessun «Adesso», né in Misure né in Check', [p.tt('.ns-adesso').length, (await p.vai('check'), p.tt('.ns-adesso').length)], [0, 0]); p.W.close();
  }
  { // pochi e nessun dato
    const a = await app('pochi');
    for(const s of SCHEDE){ await a.vai(s); atteso(`una pesata sola, ${s}: un cerchio, nessun numero rotto`, [a.tt('.ns-cerchio').length, a.rotto()], [1, false]); } a.W.close();
    const z = await app('zero');
    atteso('senza dati, Misure: il primo passo è la pesata', z.tt('.hs-vai'), ['Pesati ora']);
    for(const s of SCHEDE){ await z.vai(s); atteso(`senza dati, ${s}: un cerchio, un tasto per cominciare, nessun numero rotto`, [z.tt('.ns-cerchio').length, z.pag().querySelectorAll('.ns-cor button').length > 0, z.rotto()], [1, true, false]); }
    z.ST.bodyLogs = null; z.ST.bodyLetturaFallita = true; await z.vai('misure');
    atteso('lettura non riuscita: lo dice, con «Riprova», senza numeri', [z.tt('.bs-avviso button'), /al sicuro/.test(z.pag().textContent), z.tt('.bs-campo').length], [['Riprova'], true, 0]);
    z.W.close();
    const v = await app('tanti', { v5:'0' });
    atteso('veste spenta: il Body di prima', [!!v.pag().querySelector('.bs'), !!v.pag().querySelector('.nutrition-subnav')], [false, true]); v.W.close();
  }
  console.log(ko ? `\n${ko} KO` : '\nTutto OK'); process.exit(ko ? 1 : 0);
})().catch(x => { console.error(x); process.exit(1); });
