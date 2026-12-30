// Nutrition «verde unico» (25 dicembre 2026, app/nutrition_scala.js): le quattro schede, un cerchio solo per scheda, i dati veri, e ogni
// funzione di prima ancora raggiungibile da un tasto.
//   node tools/banco/prova_nutrition_scala.js
process.env.TZ = 'Europe/Rome';
const { boot } = require('./banco');
let ko = 0;
const atteso = (nome, got, exp) => {
  const ok = JSON.stringify(got) === JSON.stringify(exp);
  if(!ok) ko++;
  console.log((ok ? '  OK  ' : '  KO  ') + nome.padEnd(86), JSON.stringify(got), ok ? '' : '≠ atteso ' + JSON.stringify(exp));
};
const attendi = (ms) => new Promise(r => setTimeout(r, ms));
const U = 'u1', OGGI = '2026-10-13';   // martedì
const giorno = (n) => { const d = new Date(OGGI + 'T12:00:00'); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
const pasto = (id, n, slot, time, description, kcal, protein = 20) => ({ user_id:U, id, date:giorno(n), slot, time, description, notes:null, kcal, protein, carbs:45, fat:14 });
const supp = (id, name, slot) => ({ id, user_id:U, name, slot, active:true, dose:1, dose_unit:'cps' });
const fixture = (pieno = true) => ({
  profiles:[{ id:U, first_name:'A', m2_skipped:true, obiettivo:'ricomposizione', target_kcal:2300, target_protein:170, target_carbs:220, target_fat:75, weight_kg:73, goal_weight_kg:70 }],
  meals: pieno ? [ pasto('o1', 0, 'colazione', '07:50', 'Avena', 420, 30), pasto('c3', 1, 'colazione', '07:50', 'Avena', 420, 30), pasto('p1', 1, 'pranzo', '13:00', 'Pasta', 700, 40), pasto('z1', 1, 'cena', '20:00', 'Pesce', 600, 50), pasto('z2', 8, 'cena', '20:00', 'Pesce', 900, 50) ] : [],
  meal_items:[], fasting_days:[], supplements: pieno ? [supp('a1', 'Omega 3', '08:00'), supp('a2', 'Vitamina D', '08:00')] : [], supplement_packages:[], supplement_package_items:[], supplements_log:[],
  weight_logs: pieno ? [{ id:'w1', user_id:U, date:OGGI, weight_kg:72.65, created_at:OGGI + 'T06:00:00Z' }] : [], body_logs:[], body_measurements:[], body_checks:[],
});
async function app(ora, t = fixture(), piano = true, v5 = '1'){
  const b = boot(t, { now:OGGI + 'T' + ora + ':00', locale:{ zt_v5:v5 } });
  await b.avviato;
  const W = b.win, ST = W.eval('ST');
  ST.user = { id:U, email:'a@b.it' }; ST.catalog = []; ST.supps = []; ST.activeDay = OGGI; ST.profile = t.profiles[0]; ST.storicoCompleto = true;
  W.applyProfile(ST.profile);
  await W.loadAllDays(); await W.loadExtrasAll(); await W.loadSupps(); await W.loadPackages(); await W.loadBodyLogs(); await W.loadWeightLogs();
  ST.pianoV4RealPlanCache = piano ? { [W._pianoV4WeekStartIsoForDate(OGGI)]: { state:'loaded', plan:{ id:'p' }, mealsByDay:{ 2:[
    { slot:'pranzo', name:'Riso e pollo', kcal:610, protein:46, carbs:70, fat:12, time:'13:00', ingredients:['riso', 'pollo'] },
    { slot:'cena', name:'Salmone', kcal:550, protein:45, carbs:30, fat:20, time:'20:00', ingredients:['salmone'] }] } } } : {};
  W.showPage('oggi'); await attendi(150);
  const pag = () => W.document.querySelector('.page.active'), q = (s) => pag().querySelector(s), tt = (s) => [...pag().querySelectorAll(s)].map(e => e.textContent.replace(/\s+/g, ' ').trim());
  const tocca = async (testo, dentro = '.ns') => { const e = [...pag().querySelectorAll(dentro + ' button')].find(x => x.textContent.replace(/\s+/g, ' ').trim() === testo); if(!e) throw new Error('manca il tasto «' + testo + '»'); e.click(); await attendi(150); };
  const fai = (x) => [...pag().querySelectorAll('[onclick^="' + x + '"],[onchange^="' + x + '"]')].length;
  const vai = async (p) => { W.showPage(p); await attendi(250); W.document.querySelectorAll('#pianov4-welcome-overlay').forEach(e => e.remove()); };
  return { ...b, W, ST, q, tt, tocca, fai, vai, pag };
}
const pulito = (e) => /\bAI\b|NaN|undefined|null|Infinity/.test(e.textContent);

(async () => {
  { // Oggi
    const { W, ST, q, tt, tocca, fai, supa, pag } = await app('14:00');
    atteso('Oggi: quattro schede, un cerchio solo, un solo tasto pieno', [tt('.ns-schede button'), tt('.ns-cerchio').length, tt('.hs-vai').length], [['Oggi', 'Integratori', 'Analisi', 'Ricette', 'Piano'], 1, 1]);
    atteso('il cerchio dice le kcal che restano', /1\.880/.test(tt('.ns-cerchio')[0]) && /restano oggi/.test(tt('.ns-cerchio')[0]), true);
    atteso('Adesso è il pranzo del piano', [tt('.ns-adesso h2')[0], tt('.hs-vai')[0]], ['Riso e pollo', 'Conferma il pranzo']);
    atteso('tre macro con quello che resta', tt('.ns-mr').length, 3);
    atteso('la giornata è in ordine d\'ora', (() => { const o = tt('.ns-ora'); return JSON.stringify(o) === JSON.stringify([...o].sort()); })(), true);
    atteso('raggiungibili: giorno prima e dopo, pasto, integratori, modifica, elimina, consiglio', ['navDay(-1)', 'navDay(1)', "ST.logSlot='pranzo';openMealLogForm()", 'openSuppSheet()', 'smartOpenEdit(', 'chiediEliminaPasto(', 'openLogFromPlanned(', 'fetchAdvice()'].map(f => fai(f) > 0), Array(8).fill(true));
    atteso('nessun «AI», nessun numero rotto', pulito(q('.ns')), false);
    // il gruppo degli integratori
    q('.ns-g [onclick^="nsApri(\'int-08:00"]').click(); await attendi(50);
    atteso('il gruppo si apre: spunta, dose, ora di ognuno e lo spostamento di tutti', ['nsSpunta(', 'liveDoseUpdateOggi(', 'setSuppSlotOggi(', 'updateSuppSlotTime('].map(fai), [2, 2, 2, 1]);
    // «Salta» uno a uno e poi tutti insieme dalla scheda «Adesso» (feedback d865020f, 30 dicembre 2026)
    await tocca('Salta', '.ns-supp');
    atteso('«Salta» un integratore: resta l\'altro, niente scritto fra i presi', [W.confermaVoci().find(v => v.id === 'int-08:00').supps.map(s => s.name), W.getDay(OGGI).suppsTaken.length, tt('.ns-salta')], [['Vitamina D'], 0, ['Rimetti', 'Salta']]);
    await tocca('Rimetti', '.ns-supp');
    await tocca('Più tardi');
    atteso('Adesso sono gli integratori, con «Salta» come nei pasti', [tt('.ns-adesso h2')[0], tt('.ns-adesso .hs-altri button')], ['Omega 3, Vitamina D', ['Uno a uno', 'Più tardi', 'Salta']]);
    await tocca('Salta', '.ns-adesso');
    atteso('«Salta» il gruppo: sta fra i saltati di oggi, nessuno preso', [W.saltatiOggi(), W.getDay(OGGI).suppsTaken.length], [['int:a1', 'int:a2'], 0]);
    await W.saltaOggi(['int:a1', 'int:a2'], false); W.localStorage.removeItem('zt_rinvii_' + U); W.renderOggi();
    supa._calls.length = 0;
    await tocca('Presi');
    atteso('«Presi»: tutti e due segnati, scritti una volta l\'uno', [W.getDay(OGGI).suppsTaken.length, supa._calls.filter(c => c.table === 'supplements_log' && c.op !== 'select' && c.op !== 'delete').length], [2, 2]);
    atteso('preso il gruppo, c\'è «Togli dal giorno»', fai('deleteSuppGroup('), 1);
    // Più tardi, poi conferma
    await tocca('Più tardi');
    atteso('«Più tardi»: il pranzo resta nella giornata, non è più Adesso', [/Riso e pollo/.test(tt('.ns-gior')[0]), tt('.ns-adesso h2')[0] === 'Riso e pollo'], [true, false]);
    W.localStorage.removeItem('zt_rinvii_' + U); W.renderOggi();
    supa._calls.length = 0;
    const b = q('.hs-vai'); b.click(); b.click(); await attendi(300);
    atteso('«Conferma» con doppio tocco: un pasto solo; si resta in Nutrition', [W.getDay(OGGI).meals.map(m => m.slot).sort(), supa._calls.filter(c => c.table === 'meals' && c.op !== 'select').length, ST.page], [['colazione', 'pranzo'], 1, 'oggi']);
    atteso('dopo la conferma il cerchio scende', /1\.270/.test(tt('.ns-cerchio')[0]), true);
    // modulo e modifica
    await tocca('+ Pasto');
    atteso('«+ Pasto» apre il modulo, con le fasce', [ST.logOpen, !!q('#log-time'), tt('.slot-tab').length], [true, true, 6]);
    ST.logOpen = false; W.renderOggi();
    q('.ns-registrato .ns-testo').click(); await attendi(100);
    atteso('un tocco sul pasto apre la modifica', [!!ST.smartForm.editingMealId, !!q('.ns-modifica')], [true, true]);
    W.smartResetForm(); await attendi(50);
    // ieri
    await W.navDay(-1); await attendi(100);
    atteso('ieri: kcal mangiate, niente Adesso, tre pasti', [/1\.720/.test(tt('.ns-cerchio')[0]), tt('.ns-adesso').length, tt('.ns-registrato').length], [true, 0, 3]);
    W.showPage('home'); W.showPage('oggi');
    W.close();
  }
  { // digiuno e pausa
    const { W, ST, q, tt, fai, vai } = await app('14:00');
    await vai('piano'); await W.toggleDetoxOggi(); await attendi(100);
    atteso('Piano: la leva del giorno detox è accesa', q('.ns-leva').getAttribute('aria-checked'), 'true');
    await vai('oggi');
    atteso('digiuno: niente Adesso, niente + Pasto, si può togliere', [tt('.ns-adesso').length, fai('openMealLogForm') + fai('ST.logSlot'), fai('toggleFasting()'), /Digiuno/.test(tt('.ns-cerchio')[0])], [0, 0, 1, true]);
    await W.toggleFasting(); await attendi(100);
    ST.profile.pause = [{ id:'x', inizio:giorno(1), fine:null, motivo:'Vacanza', moduli:{ allenamento:true, cibo:true, pesate:true } }]; W.renderOggi();
    atteso('cibo in pausa: lo dice, non chiede pasti, ma si può registrare', [/in pausa/.test(tt('.ns-calma')[0] || ''), tt('.ns-adesso').length, fai('openMealLogForm')], [true, 0, 1]);
    W.close();
  }
  { // Integratori, Analisi, Piano
    const { W, ST, q, tt, tocca, fai, vai } = await app('14:00');
    await vai('integratori');
    atteso('Integratori: un cerchio, 0 su 2', [tt('.ns-cerchio').length, /0 su 2/.test(tt('.ns-cerchio')[0])], [1, true]);
    atteso('raggiungibili: segna, pacchetto nuovo, ogni singolo, singolo nuovo', [fai('nsSegnaIntegratori()'), fai('openPackageEditor(') > 0, fai('openExtraEditor('), fai('openCatalogForExtra') > 0], [1, true, 2, true]);
    await vai('analisi');
    atteso('Analisi: oggi è aperto, conta solo ieri', [tt('.ns-cerchio').length, /su 1/.test(tt('.ns-cerchio')[0]), tt('.ns-lato')[0].includes('fino a ieri')], [1, true, true]);
    atteso('quattro periodi e le frecce', [tt('.ns-periodi button'), fai('setAnalisiDateOffset(-1)')], [['Settimana', 'Mese', '3 mesi', '6 mesi'], 1]);
    atteso('settimana: sette barre, ogni giorno si apre', [tt('.ns-grafico button').length, fai('openDayDetailScreen(') >= 2], [7, true]);
    for(const [nome, chiave] of [['Mese', 'MESE'], ['3 mesi', '3MESI'], ['6 mesi', '6MESI']]){ await tocca(nome); atteso(`${nome}: il periodo cambia, col calendario della zona`, [ST.analisiWindow || ST.analisi && ST.analisi.window, tt('.ns-cal').length > 0, pulito(q('.ns'))], [chiave, true, false]); }
    await vai('piano');
    atteso('Piano: sette giorni che si aprono, un giorno pronto', [fai('openPianoV4DayOverlay('), /1 su 7/.test(tt('.ns-cerchio')[0])], [7, true]);
    atteso('ogni pasto del piano ha la sua ora, come prima', tt('.ns-pg em'), ['13:00', '20:00']);
    atteso('raggiungibili: settimane, rigenera, detox, gusti, pesati, obiettivo', ['nsSettimanaPiano(-1)', 'nsSettimanaPiano(1)', 'pianoV4RigeneraPiano(', 'toggleDetoxOggi()', 'nsGusti()', 'openWeighInSheet(', 'openSettingsModal('].map(f => fai(f) > 0), Array(7).fill(true));
    atteso('il peso com\'è sulla bilancia', /72,65 kg/.test(q('.ns').textContent), true);
    W.close();
  }
  { // alle 21:30 la giornata è chiusa e conta; senza dati
    const a = await app('21:30'); await a.vai('analisi');
    atteso('dopo le 21 anche oggi conta', /su 2/.test(a.tt('.ns-cerchio')[0]), true); a.W.close();
    const z = await app('14:00', fixture(false), false);
    atteso('senza dati, Oggi: un primo passo e nessun numero rotto', [z.tt('.hs-vai')[0], pulito(z.q('.ns'))], ['Registra', false]);
    for(const p of ['integratori', 'analisi', 'piano']){ await z.vai(p); atteso(`senza dati, ${p}: un cerchio, almeno un tasto per cominciare, nessun numero rotto`, [z.tt('.ns-cerchio').length, z.tt('.hs-scorciatoie button, .ns-dx button, .ns-sez button').length > 0, pulito(z.q('.ns'))], [1, true, false]); }
    z.W.close();
    const v = await app('14:00', fixture(), true, '0');
    atteso('veste spenta: la Nutrition di prima', [!!v.pag().querySelector('.ns'), !!v.pag().querySelector('.oggi-v3-header')], [false, true]); v.W.close();
  }
  console.log(ko ? `\n${ko} KO` : '\nTutto OK'); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
