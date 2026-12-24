// Notifiche 200 (24 dicembre 2026): confermo su un dispositivo, si aggiorna l'altro (app/notifiche.js, allineaDispositivi).
//   node tools/banco/prova_altro_dispositivo.js
process.env.TZ = 'Europe/Rome';
const { boot } = require('./banco');
let ko = 0;
const atteso = (nome, got, exp) => {
  const ok = JSON.stringify(got) === JSON.stringify(exp);
  if(!ok) ko++;
  console.log((ok ? '  OK  ' : '  KO  ') + nome.padEnd(74), JSON.stringify(got), ok ? '' : '≠ atteso ' + JSON.stringify(exp));
};
const attendi = (ms) => new Promise(r => setTimeout(r, ms));
const U = 'u1', OGGI = '2026-10-13';
const fixture = () => ({
  __veri:['profiles'],   // le letture danno copie e gli update restano, come il database vero
  profiles:[{ id:U, first_name:'A', m2_skipped:true, obiettivo:'ricomposizione', target_kcal:2300, saltati_oggi:null }],
  meals:[], meal_items:[], fasting_days:[], supplements:[{ id:'a1', user_id:U, name:'Omega 3', slot:'08:00', active:true, dose:1, dose_unit:'cps' }],
  supplement_packages:[], supplement_package_items:[], supplements_log:[], weight_logs:[], body_logs:[], workouts:[], training_logs:[], schede_utente:[],
});
async function app() {
  const t = fixture(), b = boot(t, { now:OGGI + 'T14:00:00' });
  await b.avviato;
  const ST = b.win.eval('ST');
  ST.user = { id:U, email:'a@b.it' }; ST.catalog = []; ST.supps = []; ST.activeDay = OGGI; ST.page = 'home'; ST.profile = { ...t.profiles[0] };
  b.win.applyProfile(ST.profile);
  await b.win.loadAllDays(); await b.win.loadExtrasAll(); await b.win.loadSupps(); await b.win.loadPackages();
  ST.weightLogs = []; ST.ultimoCompletoAt = Date.now(); ST.ultimoCompletoGiorno = OGGI;
  b.win.isAppClosedForUser = () => false;   // la prova usa un'email finta, e l'app è chiusa ai tester
  const chiusi = [], avviso = (tag) => ({ tag, close:() => chiusi.push(tag) });
  const reg = { getNotifications:async () => ['pasto-colazione', 'pasto-pranzo', 'integratori', 'pesata', 'altro'].map(avviso), update:async () => {} };
  Object.defineProperty(b.win.navigator, 'serviceWorker', { value:{ getRegistration:async () => reg, addEventListener() {} }, configurable:true });
  return { ...b, ST, t, chiusi, voci:() => b.win.confermaVoci().map(v => v.id) };
}
const pasto = (slot) => ({ id:'m-' + slot, user_id:U, date:OGGI, slot, time:'08:00', description:'Avena', notes:null, kcal:400, protein:20, carbs:45, fat:14 });

(async () => {
  {
    const { win, supa, t, chiusi, voci, ST } = await app();
    atteso('in attesa: colazione, integratori, pranzo', voci(), ['int-08:00', 'colazione', 'pranzo']);
    supa._calls.length = 0; await win.allineaDispositivi();
    atteso('nessuna risposta altrove: 3 letture piccole, niente rinfresco', supa._calls.map(c => c.table).filter(x => x !== 'weekly_plans').sort(), ['meals', 'profiles', 'supplements_log']);
    win.apriConferma();
    t.meals.push(pasto('colazione')); await win.allineaDispositivi(); await attendi(100);
    atteso('colazione confermata altrove: sparisce, anche dal foglio aperto', [voci(), !!win.document.querySelector('[data-voce="colazione"]')], [['int-08:00', 'pranzo'], false]);
    atteso('l\'avviso della colazione portava anche gli integratori: resta', chiusi, []);
    t.supplements_log.push({ id:'l1', user_id:U, date:OGGI, slot:'08:00', supplement_id:'a1', supplement_name:'Omega 3', is_extra:false }); await win.allineaDispositivi(); await attendi(100);
    atteso('integratori presi altrove: si chiudono gli avvisi risolti, non gli altri', [voci(), chiusi], [['pranzo'], ['pasto-colazione', 'integratori']]);
    t.profiles[0].saltati_oggi = { giorno:OGGI, chiavi:['pasto:pranzo'] }; chiusi.length = 0; await win.allineaDispositivi(); await attendi(100);
    atteso('pranzo saltato altrove: sparisce, avviso chiuso, la pesata mancante resta', [voci(), chiusi.includes('pasto-pranzo'), chiusi.includes('pesata')], [[], true, false]);
    supa._calls.length = 0; await win.allineaDispositivi();
    atteso('niente in attesa → nessuna richiesta', supa._calls.length, 0);
    ST.weightLogs = [{ date:OGGI, weight_kg:72 }]; chiusi.length = 0; await win.chiudiAvvisiRisolti();
    atteso('pesata fatta → il suo avviso si chiude', chiusi.includes('pesata'), true);
  }
  {
    const { win, supa, ST } = await app();
    const zitto = async () => { supa._calls.length = 0; await win.allineaDispositivi(); return supa._calls.length; };
    ST.trainSession = 'upperA'; const inSeduta = await zitto(); ST.trainSession = null;
    const inp = win.document.createElement('input'); win.document.body.appendChild(inp); inp.focus(); const scrive = await zitto(); inp.remove();
    atteso('in allenamento o mentre si scrive: niente', [inSeduta, scrive], [0, 0]);
    win.apriConferma(); [...win.document.querySelectorAll('[data-conf="salta"]')].find(b => b.dataset.id === 'pranzo').click(); await attendi(150);
    atteso('la risposta data qui non fa ripartire il rinfresco', await zitto(), 3);
  }
  console.log(ko ? `\n${ko} controlli KO` : '\ntutto OK');
  process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
