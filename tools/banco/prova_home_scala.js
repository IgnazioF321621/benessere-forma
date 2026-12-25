// La Home «verde unico» (25 dicembre 2026, app/home_scala.js): una cosa sola in Adesso, i tre cerchi, la scala, le righe, i rinvii.
//   node tools/banco/prova_home_scala.js
process.env.TZ = 'Europe/Rome';
const fs = require('fs'), path = require('path');
const { boot } = require('./banco');
let ko = 0;
const atteso = (nome, got, exp) => {
  const ok = JSON.stringify(got) === JSON.stringify(exp);
  if(!ok) ko++;
  console.log((ok ? '  OK  ' : '  KO  ') + nome.padEnd(78), JSON.stringify(got), ok ? '' : '≠ atteso ' + JSON.stringify(exp));
};
const attendi = (ms) => new Promise(r => setTimeout(r, ms));
const U = 'u1', OGGI = '2026-10-13';   // martedì
const giorno = (n) => { const d = new Date(OGGI + 'T12:00:00'); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
const pasto = (id, n, slot, time, description, kcal, protein = 20) => ({ user_id:U, id, date:giorno(n), slot, time, description, notes:null, kcal, protein, carbs:45, fat:14 });
const supp = (id, name, slot) => ({ id, user_id:U, name, slot, active:true, dose:1, dose_unit:'cps' });
const fixture = (pieno = true) => ({
  profiles:[{ id:U, first_name:'A', m2_skipped:true, obiettivo:'ricomposizione', target_kcal:2300, target_protein:170, target_carbs:220, target_fat:75, weight_kg:73, goal_weight_kg:70 }],
  meals: pieno ? [ pasto('c1', 4, 'colazione', '07:40', 'Avena', 400), pasto('c2', 3, 'colazione', '07:45', 'Avena', 400), pasto('c3', 1, 'colazione', '07:50', 'Avena', 420, 30), pasto('p1', 1, 'pranzo', '13:00', 'Pasta', 700, 40), pasto('z1', 1, 'cena', '20:00', 'Pesce', 600, 50) ] : [],
  meal_items:[], fasting_days:[], supplements: pieno ? [supp('a1', 'Omega 3', '08:00'), supp('a2', 'Vitamina D', '08:00')] : [], supplement_packages:[], supplement_package_items:[], supplements_log:[],
  weight_logs: pieno ? [{ id:'w1', user_id:U, date:OGGI, weight_kg:72.65, created_at:OGGI + 'T06:00:00Z' }, { id:'w2', user_id:U, date:giorno(8), weight_kg:73.05, created_at:giorno(8) + 'T06:00:00Z' }] : [], body_logs:[], body_measurements:[], body_checks:[],
});
async function app(ora, t = fixture(), cambia){
  const b = boot(t, { now:OGGI + 'T' + ora + ':00', locale:{ zt_v5:'1' } });
  await b.avviato;
  const ST = b.win.eval('ST');
  ST.user = { id:U, email:'a@b.it' }; ST.catalog = []; ST.supps = []; ST.activeDay = OGGI; ST.page = 'home'; ST.profile = t.profiles[0];
  b.win.applyProfile(ST.profile);
  await b.win.loadAllDays(); await b.win.loadExtrasAll(); await b.win.loadSupps(); await b.win.loadPackages(); await b.win.loadBodyLogs();
  ST.pianoV4RealPlanCache = t.piano === false ? {} : { [b.win._pianoV4WeekStartIsoForDate(OGGI)]: { state:'loaded', plan:{ id:'p' }, mealsByDay:{ 2:[
    { slot:'pranzo', name:'Riso e pollo', kcal:610, protein:46, carbs:70, fat:12, time:'13:00', ingredients:['riso', 'pollo'] },
    { slot:'cena', name:'Salmone', kcal:550, protein:45, carbs:30, fat:20, time:'20:00', ingredients:['salmone'] }] } } };
  if(cambia) cambia(b.win, ST);
  b.win.renderHomeV2();
  const d = b.win.document, q = (s) => d.querySelector('#page-home ' + s), tt = (s) => [...d.querySelectorAll('#page-home ' + s)].map(e => e.textContent.replace(/\s+/g, ' ').trim());
  const tasto = async (testo, dentro = '.hs') => { [...d.querySelectorAll('#page-home ' + dentro + ' button')].find(e => e.textContent.trim() === testo).click(); await attendi(200); b.win.renderHomeV2(); };
  return { ...b, ST, d, q, tt, tasto, titolo:() => tt('.hs-adesso h1')[0], righe:() => tt('.hs-riga-testo b') };
}

(async () => {
  { // con dati, alle 14
    const { win, ST, d, q, tt, tasto, titolo, righe, supa } = await app('14:00');
    atteso('i pezzi, nell\'ordine: cerchi, scala, tasti rapidi, settimana, righe, calorie', [...q('.hs').children].map(e => e.className).filter(c => /^hs-[a-f]$/.test(c)), ['hs-a', 'hs-b', 'hs-c', 'hs-d', 'hs-e', 'hs-f']);
    atteso('una cosa sola in primo piano, un solo tasto pieno', [tt('.hs-adesso').length, tt('.hs-vai').length], [1, 1]);
    const primo = titolo();
    atteso('Adesso è il pasto del piano, con il perché e quanto dà', [primo, /Se confermi sali a 46 g/.test(tt('.hs-adesso p')[0]), tt('.hs-vai')[0]], ['Riso e pollo', true, 'Conferma il pranzo']);
    atteso('tre cerchi con le etichette per chi non vede', [...d.querySelectorAll('.hs-tocco')].map(e => e.getAttribute('aria-label').split(':')[0].replace(/ 72,65.*/, '')), ['Allenamenti della settimana', 'Peso', 'Proteine di oggi']);
    atteso('il peso com\'è sulla bilancia', righe().filter(x => /^Peso/.test(x)), ['Peso 72,65 kg']);
    atteso('ieri a quest\'ora: solo quello mangiato entro le 14', tt('.hs-testa-scala span')[0], 'Ieri a quest\'ora 70 g');
    atteso('colazione e integratori in attesa stanno nelle righe', righe().slice(0, 2), ['Colazione da confermare', 'Integratori delle 08:00']);
    atteso('nessun «AI», nessun numero rotto', /\bAI\b|NaN|undefined|null/.test(q('.hs').textContent), false);
    await tasto('Più tardi', '.hs-altri');
    atteso('«Più tardi»: il pranzo passa nelle righe, un\'altra cosa prende il posto', [titolo() !== primo, righe().includes('Pranzo da confermare')], [true, true]);
    const v = JSON.parse(win.localStorage.getItem('zt_rinvii_' + U));
    atteso('il rinvio sta sul telefono, niente pasti scritti nel database', [JSON.stringify(v).includes('pasto:pranzo'), supa._calls.filter(c => c.op !== 'select' && c.table !== 'profiles').length], [true, 0]);
    win.localStorage.removeItem('zt_rinvii_' + U); win.renderHomeV2();
    supa._calls.length = 0;
    const b = q('.hs-vai'); b.click(); b.click(); await attendi(250); win.renderHomeV2();
    atteso('«Conferma» con doppio tocco: un pasto solo, scritto una volta', [win.getDay(OGGI).meals.map(m => [m.slot, m.protein]), supa._calls.filter(c => c.table === 'meals' && c.op !== 'select').length], [[['pranzo', 46]], 1]);
    atteso('la cena del piano è un gradino futuro che si tocca', tt('.hs-poi').map(x => /Cena|Salmone/.test(x)), [true]);
    await tasto('Presi', '.hs-e');
    atteso('«Presi»: i due integratori segnati', win.getDay(OGGI).suppsTaken.length, 2);
    win.close();
  }
  { // salta e rimetti
    const { win, titolo, tasto, righe } = await app('14:00');
    await tasto('Salta', '.hs-altri');
    atteso('«Salta»: il pranzo esce, resta «Saltato oggi» con «Rimetti»', [titolo() !== 'Riso e pollo', righe().includes('Saltato oggi')], [true, true]);
    await tasto('Rimetti', '.hs-e');
    atteso('«Rimetti»: torna in primo piano', [titolo(), righe().includes('Saltato oggi')], ['Riso e pollo', false]);
    win.close();
  }
  { // senza dati
    const t = fixture(false); t.piano = false;
    const { win, q, tt, titolo } = await app('14:00', t);
    atteso('senza dati: lo dice, propone il primo passo, nessun numero inventato', [tt('.hs-niente')[0], !!titolo() && tt('.hs-vai').length === 1, /NaN|undefined|null/.test(q('.hs').textContent), tt('.hs-testa-scala span')[0]],
      ['Oggi non hai ancora registrato niente: la scala parte dal primo pasto.', true, false, 'Ieri niente registrato']);
    win.close();
  }
  { // digiuno, pausa del cibo
    const a = await app('14:00', undefined, (win) => { win.getDay(OGGI).fasting = true; });
    atteso('digiuno: la scala lo dice, nessun pasto proposto', [a.tt('.hs-niente')[0], /pranzo|Riso/i.test(a.tt('.hs-adesso')[0])], ['Oggi è un giorno di digiuno.', false]); a.win.close();
    const b = await app('14:00', undefined, (win, ST) => { ST.profile.pause = [{ id:'x', inizio:giorno(1), fine:null, motivo:'Vacanza', moduli:{ allenamento:true, cibo:true, pesate:true } }]; });
    atteso('pausa del cibo: la scala lo dice, nessun pasto proposto', [b.tt('.hs-niente')[0], /pranzo|Riso/i.test(b.tt('.hs-adesso')[0])], ['Il cibo è in pausa: oggi non conto niente.', false]); b.win.close();
  }
  { // colori: ogni testo sul suo fondo, chiaro e scuro
    const css = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'stile.css'), 'utf8');
    const nomi = (t) => Object.fromEntries([...t.matchAll(/--(h-[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})/g)].map(m => [m[1], m[2]]));
    const scuro = nomi(css.match(/@media\(prefers-color-scheme:dark\)\{\s*:root\{([^}]*)\}/)[1]), chiaro = nomi(css.match(/:root\{([^}]*)\}/)[1]);
    const lum = (h) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
    const c = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
    for(const [nome, p] of [['chiara', chiaro], ['scura', scuro]])
      atteso(`versione ${nome}: testi, grigi, corallo e tasti almeno 4,5:1`, [['h-t', 'h-bg'], ['h-t', 'h-s'], ['h-t', 'h-vu'], ['h-t2', 'h-bg'], ['h-t2', 'h-s'], ['h-ora-testo', 'h-bg'], ['h-ora-testo', 'h-s'], ['h-ink', 'h-ci'], ['h-ink', 'h-tr'], ['h-ink', 'h-co'], ["h-ink-ora", "h-ora"], ["h-ink", "h-ora"], ["h-ink", "h-ora-2"]]
        .filter(([a, b]) => !p[a] || !p[b] || c(p[a], p[b]) < 4.5).map(([a, b]) => `${a}/${b} ${p[a] && p[b] ? c(p[a], p[b]).toFixed(2) : 'manca'}`), []);
  }
  console.log(ko ? `\n${ko} KO` : '\ntutto OK');
  process.exit(ko ? 1 : 0);
})();
