// Notifiche 180 (24 dicembre 2026): «Da confermare» (app/conferma.js) e la pesata automatica nelle Impostazioni.
//   node tools/banco/prova_conferma.js
process.env.TZ = 'Europe/Rome';
const { boot } = require('./banco');
let ko = 0;
const atteso = (nome, got, exp) => {
  const ok = JSON.stringify(got) === JSON.stringify(exp);
  if(!ok) ko++;
  console.log((ok ? '  OK  ' : '  KO  ') + nome.padEnd(78), JSON.stringify(got), ok ? '' : '≠ atteso ' + JSON.stringify(exp));
};
const attendi = (ms) => new Promise(r => setTimeout(r, ms));
const U = 'u1', OGGI = '2026-10-13';
const giorno = (n) => { const d = new Date(OGGI + 'T12:00:00'); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
const pasto = (id, n, slot, time, description, kcal) => ({ user_id:U, id, date:giorno(n), slot, time, description, notes:null, kcal, protein:20, carbs:45, fat:14 });
const ingr = (id, meal_id, name, kcal) => ({ id, meal_id, user_id:U, name, quantity:50, unit:'g', kcal, protein:10, carbs:22, fat:7, source:'ai', sort_order:0 });
const supp = (id, name, slot) => ({ id, user_id:U, name, slot, active:true, dose:1, dose_unit:'cps' });
const fixture = () => ({
  profiles:[{ id:U, first_name:'A', m2_skipped:true, obiettivo:'ricomposizione', target_kcal:2300 }],
  meals:[ pasto('c1', 4, 'colazione', '07:40', 'Avena · Chia', 400), pasto('c2', 3, 'colazione', '07:45', 'Avena · Chia', 400), pasto('c3', 1, 'colazione', '07:50', 'Avena · Chia', 420),
    pasto('s1', 2, 'snack_mattina', '10:30', 'Cornetto', 250), pasto('s2', 3, 'snack_mattina', '10:30', 'Cornetto', 250) ],
  meal_items:[ ingr('i1', 'c1', 'Avena', 400), ingr('i2', 'c2', 'Avena', 400), ingr('i3', 'c3', 'Avena', 420), ingr('i4', 's1', 'Cornetto', 250), ingr('i5', 's2', 'Cornetto', 250) ],
  fasting_days:[], supplements:[supp('a1', 'Omega 3', '08:00'), supp('a2', 'Vitamina D', '08:00'), supp('a3', 'Melatonina', '22:00')], supplement_packages:[], supplement_package_items:[], supplements_log:[], weight_logs:[], body_logs:[],
});
async function app(ora, t = fixture()) {
  const b = boot(t, { now:OGGI + 'T' + ora + ':00' });
  await b.avviato;
  const ST = b.win.eval('ST');
  ST.user = { id:U, email:'a@b.it' }; ST.catalog = []; ST.supps = []; ST.activeDay = OGGI; ST.page = 'home'; ST.profile = t.profiles[0];
  b.win.applyProfile(ST.profile);
  await b.win.loadAllDays(); await b.win.loadExtrasAll(); await b.win.loadSupps(); await b.win.loadPackages();
  return { ...b, ST, d:b.win.document };
}
// Il piano di oggi (13 ottobre 2026 è martedì: giorno 2)
const colPiano = (win, ST) => { ST.pianoV4RealPlanCache = { [win._pianoV4WeekStartIsoForDate(OGGI)]: { state:'loaded', plan:{ id:'p' }, mealsByDay:{ 2:[{ slot:'pranzo', name:'Riso e pollo', kcal:610, protein:46, carbs:70, fat:12, time:'13:00', ingredients:['riso', 'pollo'] }] } } }; };
const vociDi = (win) => win.confermaVoci().map(v => v.id);
const foglio = (d) => d.querySelector('.conf-foglio');
const tocca = async (d, cosa, id) => { [...foglio(d).querySelectorAll('[data-conf="' + cosa + '"]')].find(b => !id || b.dataset.id === id).click(); await attendi(150); };

(async () => {
  { const { win } = await app('05:30'); atteso('alle 5:30 non manca niente', vociDi(win), []); win.apriConferma(); atteso('niente da confermare → niente foglio', !!foglio(win.document), false); }
  {
    const { win, ST, d, supa } = await app('14:00'); colPiano(win, ST);
    atteso('alle 14: colazione, integratori delle 8, pranzo; il cornetto (2 volte) no', vociDi(win), ['colazione', 'int-08:00', 'pranzo']);
    const v = win.confermaVoci();
    atteso('colazione = il solito coi numeri e l\'ora dell\'ultima volta; pranzo = dal piano, non «solito»', [v[0].proposta.kcal, v[0].quando, v[2].proposta.tipo, v[2].solita], [420, '07:50', 'piano', false]);
    ST.activeDay = giorno(1); ST.smartForm = { items:[], freeText:'sto scrivendo', notes:'', porzione:1 }; ST.logSlot = 'cena';
    win.apriConferma();
    atteso('foglio aperto, una volta sola', [(win.apriConferma(), d.querySelectorAll('.conf-foglio').length), /Dal piano · 610/.test(foglio(d).textContent)], [1, true]);
    supa._calls.length = 0;
    await tocca(d, 'tutti');
    const oggi = win.getDay(OGGI);
    atteso('«Confermo i soliti»: colazione e integratori, mai il pranzo del piano', [oggi.meals.map(m => m.slot + ' ' + m.time.slice(0, 5) + ' ' + m.kcal), oggi.suppsTaken.length], [['colazione 07:50 420'], 2]);
    atteso('scritto davvero: 1 pasto, 2 integratori', [supa._calls.filter(c => c.table === 'meals' && c.op !== 'select').length, supa._calls.filter(c => c.table === 'supplements_log' && c.op !== 'select' && c.op !== 'delete').length], [1, 2]);
    atteso('il pasto che si stava scrivendo è rimasto', [ST.smartForm.freeText, ST.logSlot, ST.activeDay], ['sto scrivendo', 'cena', giorno(1)]);
    atteso('il giorno sfogliato non è stato toccato', win.getDay(giorno(1)).meals.length, 1);
    const b = foglio(d).querySelector('[data-conf="si"]'); b.click(); b.click(); await attendi(150);
    atteso('doppio tocco sul pranzo → un pasto solo, foglio chiuso da solo', [oggi.meals.filter(m => m.slot === 'pranzo').map(m => [m.kcal, m.description]), !!foglio(d)], [[[610, 'Riso e pollo']], false]);
  }
  {
    const { win, ST, d } = await app('14:00');
    win.apriConferma();
    atteso('pranzo senza piano né soliti → si scrive', /Scrivi cosa hai mangiato/.test(foglio(d).textContent), true);
    await tocca(d, 'altro', 'pranzo');
    atteso('«Altro» apre il form sul pranzo di oggi', [ST.page, ST.logOpen, ST.logSlot, ST.activeDay, !!foglio(d)], ['oggi', true, 'pranzo', OGGI, false]);
  }
  {
    const { win, ST, d } = await app('14:00');
    win.renderHomeV2(); const h = () => d.querySelector('#page-home .conf-riquadro');
    atteso('Home · il riquadro dice quante cose e quali', [h().querySelector('.conf-riquadro-n').textContent, h().querySelector('.conf-riquadro-testo span').textContent], ['3', 'Colazione, integratori delle 08:00, pranzo']);
    atteso('Home · le stesse cose non si ripetono in «Anche da fare oggi»', /da segnare|non registrat/.test(d.getElementById('page-home').textContent), false);
    ST.page = 'oggi'; win.renderOggi();
    const n = () => d.querySelector('#page-oggi .conf-riquadro');
    atteso('Nutrition · il riquadro c\'è oggi, non nei giorni passati', [!!n(), (ST.activeDay = giorno(1), win.renderOggi(), !!n())], [true, false]);
    ST.activeDay = OGGI; win.renderOggi(); n().click(); atteso('un tocco apre il foglio', !!foglio(d), true);
    await tocca(d, 'tutti'); await tocca(d, 'chiudi');
    atteso('dopo la conferma il riquadro cala a una voce', n().querySelector('.conf-riquadro-n').textContent, '1');
  }
  // Notifiche 190: salta per oggi, uno a uno, cambia il pasto prima di confermarlo
  {
    const { win, ST, d, supa } = await app('14:00'); colPiano(win, ST);
    const testo = () => foglio(d).textContent;
    win.apriConferma(); supa._calls.length = 0;
    await tocca(d, 'salta', 'colazione');
    const scritto = supa._calls.filter(c => c.table === 'profiles' && c.op === 'update');
    atteso('«Salta» la colazione: sparisce, nel profilo, nessun pasto scritto', [vociDi(win), scritto.map(c => c.payload), supa._calls.some(c => c.table === 'meals' && c.op !== 'select')],
      [['int-08:00', 'pranzo'], [{ saltati_oggi:{ giorno:OGGI, chiavi:['pasto:colazione'] } }], false]);
    atteso('la Home non dice più «Registra la colazione» né «non registrata»', [win.getDaFareOggi().some(v => v.arg === 'colazione'), /Colazione · saltato oggi/.test(testo())], [false, true]);
    await tocca(d, 'rimetti', 'pasto:colazione');
    atteso('«Rimetti» la riporta', vociDi(win), ['colazione', 'int-08:00', 'pranzo']);
    await tocca(d, 'apri', 'int-08:00'); await tocca(d, 'salta1', 'int-08:00');
    atteso('un integratore solo: saltato il primo, resta il secondo', [win.confermaVoci()[1].supps.map(s => s.name), win.getDay(OGGI).suppsSaltati], [['Vitamina D'], ['a1']]);
    await tocca(d, 'si', 'int-08:00');
    atteso('«Preso» prende solo quello rimasto', win.getDay(OGGI).suppsTaken, ['a2']);
    await tocca(d, 'apri', 'pranzo');
    atteso('«Cambia» sul piatto del piano offre gli ingredienti e di scriverlo', [/Cambia gli ingredienti/.test(testo()), /Scrivi cosa hai mangiato/.test(testo())], [true, true]);
    await tocca(d, 'piu', 'pranzo'); await tocca(d, 'si', 'pranzo');
    atteso('+ mezza porzione → 915 kcal registrate', win.getDay(OGGI).meals.map(m => [m.slot, m.kcal, m.items[0].quantity]), [['pranzo', 915, 1.5]]);
    await tocca(d, 'salta', 'colazione');
    atteso('saltata l\'ultima voce il foglio resta, per rimetterla', [vociDi(win), /tutto a posto/.test(testo())], [[], true]);
    ST.profile.saltati_oggi = { giorno:giorno(1), chiavi:['pasto:colazione'] };
    atteso('il salto di ieri oggi non vale', vociDi(win), ['colazione', 'int-08:00']);
  }
  {
    const t = fixture(); t.meal_items.push({ ...ingr('i9', 'c3', 'Chia', 100), sort_order:1 }); t.meals.push(pasto('c9', 5, 'colazione', '08:00', 'Yogurt', 150)); t.meal_items.push(ingr('i8', 'c9', 'Yogurt', 150));
    const { win, d } = await app('09:00', t);
    win.apriConferma(); await tocca(d, 'apri', 'colazione');
    atteso('gli alimenti hanno − + e ×; l\'altro solito è fra le scelte', [d.querySelectorAll('.conf-alimento').length, d.querySelectorAll('[data-conf="togli"]').length, [...d.querySelectorAll('[data-conf="prendi"]')].map(b => b.textContent)], [2, 2, ['Yogurt150 kcal']]);
    [...d.querySelectorAll('[data-conf="togli"]')][1].click();
    atteso('tolto un alimento: resta l\'altro e lo storico non cambia', [/Cambiato · 420/.test(foglio(d).textContent), d.querySelectorAll('.conf-alimento').length, win.getDay(giorno(1)).meals[0].items.length], [true, 1, 2]);
    await tocca(d, 'prendi', 'colazione'); await tocca(d, 'si', 'colazione');
    atteso('scelto un altro pasto → si registra quello', win.getDay(OGGI).meals.map(m => [m.description, m.kcal]), [['Yogurt', 150]]);
  }
  {
    const t = fixture(); const { win, ST, d } = await app('09:00', t); win.apriConferma();
    t.__rifiuta = { profiles:{ code:'42703', message:'column does not exist' } }; await tocca(d, 'salta', 'colazione');
    atteso('scrittura rifiutata: la voce torna', vociDi(win)[0], 'colazione');
  }
  { const { win, d } = await app('05:30'); win.renderHomeV2(); atteso('niente da confermare → niente riquadro', !!d.querySelector('.conf-riquadro'), false); }
  {
    const { win, ST } = await app('14:00');
    win.getDay(OGGI).fasting = true; atteso('digiuno → niente', vociDi(win), []);
    win.getDay(OGGI).fasting = false; ST.profile.pause = [{ id:'x', inizio:OGGI, fine:null, motivo:'Vacanza', moduli:['cibo'] }];
    atteso('pausa cibo → niente', vociDi(win), []);
  }
  {
    const { win, ST, d, tables } = await app('07:55');
    let online = false; Object.defineProperty(win.navigator, 'onLine', { get:() => online, configurable:true });
    win.apriConferma(); await tocca(d, 'si', 'colazione');
    atteso('senza rete: in memoria subito e in coda', [win.getDay(OGGI).meals.length, JSON.parse(win.localStorage.getItem('zt_coda_' + U) || '[]').length], [1, 2]);
  }
  {
    const t = fixture(); const { win, ST, d, supa } = await app('07:55', t);
    win.openSettingsModal(); const box = () => d.getElementById('set-pesata');
    atteso('pesata automatica: spenta, tasto «Attiva»', /Attiva$/.test(box().textContent.trim()), true);
    await win.attivaPesataAuto(); const tk = ST.profile.pesata_token;
    atteso('attiva: token scritto nel profilo, passi a schermo', [/^[0-9a-f-]{36}$/.test(tk), supa._calls.some(c => c.table === 'profiles' && c.op === 'update' && c.payload.pesata_token === tk), box().querySelectorAll('li').length], [true, true, 5]);
    atteso('l\'indirizzo è quello del Worker', win.urlPesata(tk).endsWith('/pesata?t=' + tk), true);
    win.chiediConferma = async () => true; await win.spegniPesataAuto();
    atteso('spegni: token tolto', ST.profile.pesata_token, null);
    t.__rifiuta = { profiles:{ code:'42703', message:'column does not exist' } }; await win.attivaPesataAuto();
    atteso('scrittura rifiutata: resta spenta', ST.profile.pesata_token, null);
  }
  console.log(ko ? `\n${ko} controlli KO` : '\ntutto OK');
  process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
