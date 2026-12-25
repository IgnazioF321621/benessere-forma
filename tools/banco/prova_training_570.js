// Training 570 (25 dicembre 2026) — il blocco nuovo può partire più avanti. Ignazio l'ha accettato di venerdì, a metà
// dello scarico, ed è partito lo stesso giorno: ora l'anteprima propone il lunedì dopo, la scheda nuova si salva spenta
// (profiles.blocco_prossimo) e quel giorno parte da sola.
//   node tools/banco/prova_training_570.js
process.env.TZ = 'Europe/Rome';
const { boot } = require('./banco');
const U = 'u1', VEN = '2026-12-25', LUN = '2026-12-28', MER = '2026-12-30';
let ko = 0;
const atteso = (nome, got, exp) => {
  const ok = JSON.stringify(got) === JSON.stringify(exp);
  if(!ok) ko++;
  console.log((ok ? '  OK  ' : '  KO  ') + nome.padEnd(84), JSON.stringify(got), ok ? '' : '≠ atteso ' + JSON.stringify(exp));
};
const testo = (el) => String((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
const ex = (codice, name) => ({ codice, name, sets:3, reps:'8-12', rest_sec:90 });
const scheda = (n) => ({ obiettivo:'ricomposizione', sessioni: [['upperA','Upper A'],['lowerA','Lower A'],['upperB','Upper B'],['lowerB','Lower B']]
  .map(([id, name], i) => ({ id, name, type:'Ipertrofia', rir:1, rest:'90 sec', exercises:[ex('EX90' + i, n + ' ' + name)] })) });
// 22 sedute dal 16 novembre: cinque settimane piene e due sedute di scarico (Upper A e Lower A), come nel caso vero
const GIORNI = ['11-17','11-18','11-19','11-20','11-23','11-24','11-26','11-27','11-30','12-02','12-03','12-04','12-07','12-08','12-10','12-11','12-14','12-16','12-17','12-18','12-21','12-24'];
const ciclo = ['upperA','lowerA','upperB','lowerB'];
const allenamenti = () => GIORNI.map((g, i) => ({ id:'w' + i, user_id:U, date:'2026-' + g, session_type:ciclo[i % 4], completed:true }));

async function nuovo(o){
  const t = {
    profiles:[{ id:U, first_name:'Prova', last_name:'Banco', m2_skipped:true, unit:'lbs', obiettivo:'ricomposizione', tipo_allenamento:'casa',
      attrezzatura:['elastico'], giorni_allenamento:4, train_start_date:'2026-11-16', blocco_prossimo:null, ...(o.profilo || {}) }],
    schede_utente:[{ id:'vecchia', user_id:U, attiva:true, blocco_n:56, scheda:scheda('Vecchio') }, ...(o.schede || [])],
    workouts: allenamenti().concat(o.sedute || []),
    esercizi_catalog:[], training_logs:[], training_notes:[], body_logs:[], weight_logs:[], meals:[], meal_items:[], fasting_days:[], daily_log:[],
    app_errors:[], supplements:[], nutrilite_catalog:[], supplements_log:[], coach_proposals:[], __veri:['schede_utente','profiles'],
  };
  const b = boot(t, { now: o.oggi + 'T09:00:00' });
  await b.avviato;
  const W = b.win, ST = W.eval('ST');
  ST.user = { id:U, email:'prova@example.com' }; ST.profile = JSON.parse(JSON.stringify(t.profiles[0])); ST.activeDay = o.oggi;
  W.callAI = async () => 'Nota';
  const avvisi = []; W.showToast = (m) => avvisi.push(m);
  await W.loadActiveScheda();
  await W.loadTrainingAllCompleted({ skipRender:true });
  const programma = () => { ST.page = 'training'; ST.trainSession = null; ST.trainTab = 'piano'; W.renderTraining(); return W.document; };
  const attive = () => t.schede_utente.filter(s => s.attiva).map(s => s.id);
  return { W, ST, t, avvisi, programma, attive, d:W.document };
}
const anteprima = (a) => { a.ST.bloccoNuovo = { loading:false, saving:false, scheda:scheda('Nuovo'), diff:[], partenze:{} }; a.W.renderBloccoNuovoSheet(); };
const inAttesa = () => ({ profilo:{ blocco_prossimo:{ scheda_id:'nuova', parte_il:LUN } }, schede:[{ id:'nuova', user_id:U, attiva:false, blocco_n:57, scheda:scheda('Nuovo') }] });

(async () => {
  {
    const a = await nuovo({ oggi:VEN });
    atteso('oggi è la settimana di scarico', a.W.getCycleWeekInfo().isScarico, true);
    atteso('il lunedì dopo: da venerdì, da domenica, da lunedì', [a.W._lunediDopo(VEN), a.W._lunediDopo('2026-12-27'), a.W._lunediDopo(LUN)], [LUN, LUN, '2027-01-04']);
    a.programma(); anteprima(a);
    atteso('l\'anteprima propone lunedì, «oggi» è la seconda scelta', [testo(a.d.getElementById('blocco-nuovo-accetto')), testo(a.d.getElementById('blocco-nuovo-altra-data'))],
      ['Accetto: parte lunedì 28 dicembre', 'Accetto, ma parte oggi']);
    atteso('guardare e chiudere l\'anteprima non cambia niente', (a.W.closeBloccoNuovoSheet(), [a.attive(), a.t.schede_utente.length, a.t.profiles[0].train_start_date]), [['vecchia'], 1, '2026-11-16']);
    a.W.renderBloccoNuovoSheet();
    const r = await a.W.accettaBloccoNuovo(LUN);
    const nuova = a.t.schede_utente.find(s => s.id !== 'vecchia');
    atteso('accettato per lunedì: la scheda nuova è salvata spenta, quella di adesso resta attiva', [r.ok, nuova && nuova.attiva, a.attive()], [true, false, ['vecchia']]);
    atteso('l\'inizio del blocco non si tocca, la partenza è nel profilo', [a.t.profiles[0].train_start_date, (a.t.profiles[0].blocco_prossimo || {}).parte_il, (a.t.profiles[0].blocco_prossimo || {}).scheda_id === nuova.id], ['2026-11-16', LUN, true]);
    const card = a.programma().getElementById('blocco-programmato-card');
    atteso('nel Programma la card dice quando parte, e che lo scarico si finisce', [/Parte lunedì 28 dicembre/.test(testo(card)), /finisci la settimana di scarico/.test(testo(card)), !!a.d.getElementById('blocco-nuovo-card')], [true, true, false]);
    atteso('prima di lunedì non parte', [await a.W.avviaBloccoProgrammato(), a.attive(), a.W.getCycleWeekInfo().weekNum], [false, ['vecchia'], 6]);
  }
  for(const [nome, oggi] of [['lunedì', LUN], ['mercoledì (app aperta in ritardo)', MER]]){
    const a = await nuovo({ oggi, ...inAttesa() });
    atteso(nome + ': il blocco parte', [await a.W.avviaBloccoProgrammato(), a.attive()], [true, ['nuova']]);
    atteso(nome + ': l\'inizio è lunedì 28, l\'appuntamento è tolto', [a.t.profiles[0].train_start_date, a.t.profiles[0].blocco_prossimo], [LUN, null]);
    atteso(nome + ': settimana 1, esercizi nuovi', [a.W.getCycleWeekInfo().weekNum, a.W.getTrainingSession('upperA').exercises[0].name], [1, 'Nuovo Upper A']);
    atteso(nome + ': una seconda chiamata non fa niente', await a.W.avviaBloccoProgrammato(), false);
  }
  {
    const a = await nuovo({ oggi:LUN, ...inAttesa() });
    a.ST.trainSession = 'upperB';
    atteso('durante un allenamento aspetta', [await a.W.avviaBloccoProgrammato(), a.attive()], [false, ['vecchia']]);
  }
  {
    const a = await nuovo({ oggi:LUN, profilo:inAttesa().profilo });
    atteso('scheda nuova sparita: resta quella di adesso', [await a.W.avviaBloccoProgrammato(), a.attive(), a.t.profiles[0].blocco_prossimo], [false, ['vecchia'], null]);
  }
  {
    const a = await nuovo({ oggi:VEN, ...inAttesa() });
    a.W.chiediConferma = async () => true; a.programma();
    await a.W.annullaBloccoProgrammato();
    atteso('«Annulla la partenza»: niente in programma, torna la card dell\'anteprima', [a.t.profiles[0].blocco_prossimo, a.attive(), !!a.d.getElementById('blocco-nuovo-card')], [null, ['vecchia'], true]);
  }
  {
    const a = await nuovo({ oggi:VEN, ...inAttesa() });
    anteprima(a);
    await a.W.accettaBloccoNuovo(VEN);
    atteso('accettato per oggi: parte subito, e la partenza di lunedì è tolta', [a.attive().length, a.attive()[0] !== 'vecchia', a.t.profiles[0].train_start_date, a.t.profiles[0].blocco_prossimo], [1, true, VEN, null]);
  }
  {
    const a = await nuovo({ oggi:LUN, sedute:[{ id:'x1', user_id:U, date:'2026-12-26', session_type:'upperB', completed:true }, { id:'x2', user_id:U, date:'2026-12-27', session_type:'lowerB', completed:true }] });
    atteso('di lunedì, a scarico finito, si propone oggi', a.W._partenzaProposta(), LUN);
  }
  {
    const a = await nuovo({ oggi:LUN, ...inAttesa() });
    a.W.isAppClosedForUser = () => false;
    await a.W.refreshInBackground(); await new Promise(r => setTimeout(r, 100));
    atteso('il cambio parte da solo quando l\'app si apre o torna davanti', [a.attive(), a.t.profiles[0].train_start_date, a.ST.profile.blocco_prossimo], [['nuova'], LUN, null]);
  }
  console.log(ko ? `\n${ko} KO` : '\nTutto OK');
  process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
