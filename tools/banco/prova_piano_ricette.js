// Nutrition 320 (28 dicembre 2026, app/piano_ricette.js): il piano di Pirsi parte dalle ricette confermate e da quello che c'è in casa.
// Quali e quante ricette, porzioni, peso della domanda, risposte sbagliate del coach, il piano salvato, «Da confermare» con gli ingredienti veri.
//   node tools/banco/prova_piano_ricette.js
//   FOTO=/una/cartella SEMI=ricette.json CHROMIUM=… node tools/banco/prova_piano_ricette.js   # anche le pagine da fotografare
process.env.TZ = 'Europe/Rome';
const { boot } = require('./banco');
let ko = 0;
const atteso = (nome, got, exp) => { const ok = JSON.stringify(got) === JSON.stringify(exp); if(!ok) ko++; console.log((ok ? '  OK  ' : '  KO  ') + nome.padEnd(84), JSON.stringify(got), ok ? '' : '≠ atteso ' + JSON.stringify(exp)); };
const attendi = (ms) => new Promise(r => setTimeout(r, ms));
const U = 'u1', OGGI = '2026-10-12', TARGET = { kcal: 2000, protein: 160, carbs: 200, fat: 65 };   // lunedì; pranzo 700, cena 500
const ing = (name, quantity, unit, kcal, protein = 10, carbs = 10, fat = 2) => ({ name, quantity, unit, kcal, protein, carbs, fat });
const ricetta = (id, nome, stato, ingredienti) => ({ id, user_id: U, nome, stato, tempo_min: 15, tag: [], spezie: 'Paprika', varianti: '', procedura: ['Cuoci.'], ingredienti });
const fixture = () => ({ __veri: ['ricette', 'dispensa', 'weekly_plans', 'weekly_plan_meals'], profiles: [{ id: U, first_name: 'Nomeprova', m2_skipped: true, obiettivo: 'ricomposizione', dieta: 'pescetariano', intolleranze: ['lattosio'], target_kcal: 2000, target_protein: 160, target_carbs: 200, target_fat: 65, plan_generation_day: 'sun' }], meals: [], meal_items: [], fasting_days: [],
  supplements: [], supplement_packages: [], supplement_package_items: [], supplements_log: [], weight_logs: [], body_logs: [], body_measurements: [], body_checks: [], weekly_plans: [], weekly_plan_meals: [], weekly_pictures: [], coach_proposals: [],
  ricette: [ricetta('r1', 'Zuppa di ceci', 'confermata', [ing('Ceci (scolati)', 200, 'g', 300), ing('Uovo', 1, 'pz', 75), ing('Olio extravergine di oliva', 10, 'g', 90), ing('Basilico', 0, 'g', 0, 0, 0, 0)]), ricetta('r2', 'Pasta al tonno', 'confermata', [ing('Pasta integrale', 80, 'g', 280), ing('Tonno', 100, 'g', 120)]),
    ricetta('r3', 'Solo proposta', 'proposta', [ing('Tofu', 100, 'g', 120)]), ricetta('r4', 'Senza valori', 'confermata', [ing('Acqua', 100, 'ml', 0, 0, 0, 0)])],
  dispensa: ['Ceci', 'Uova', 'Piselli'].map((nome, i) => ({ id: 'd' + i, user_id: U, nome, in_casa: true })).concat({ id: 'dx', user_id: U, nome: 'Tonno', in_casa: false }) });
const pasto = (day, slot) => ({ day, slot, time: slot === 'pranzo' ? '13:00' : '20:00', description: `Piatto ${slot} ${day}`, ingredients: ['Riso 80g', 'Merluzzo 150g', 'Olio 10g'], kcal: 600, protein: 40, carbs: 60, fat: 15, explanation: 'ti metto questo.' });
const settimana = (cambi = {}) => { const m = []; for(let d = 1; d <= 7; d++) for(const s of ['pranzo', 'cena']) m.push(cambi[d + s] || pasto(d, s)); return JSON.stringify({ meals: m }); };
async function app(t = fixture()){
  const b = boot(t, { now: OGGI + 'T12:40:00', locale: { zt_v5: '1' } }); await b.avviato;
  const W = b.win, ST = W.eval('ST'), D = W.document;
  ST.user = { id: U, email: 'a@b.it' }; ST.catalog = []; ST.supps = []; ST.bodyLogs = []; ST.activeDay = OGGI; ST.profile = t.profiles[0]; ST.storicoCompleto = true; W.applyProfile(ST.profile);
  await W.loadAllDays();
  return { ...b, W, ST, D, t, tt: (s) => [...D.querySelectorAll(s)].map(e => e.textContent.replace(/\s+/g, ' ').trim()) };
}
(async () => {
  { const { W, ST, D, t, tt } = await app(), per = W._pianoV4F2aTargets(TARGET);
    const senza = W._pianoV4F2aBuildPrompt(ST.profile, TARGET, per, 1);
    atteso('senza ricette e senza ingredienti la domanda è quella di prima', W._pianoV4F2aBuildPrompt(ST.profile, TARGET, per, 1, { ricette: [], manca: [], inCasa: [], quante: 0 }) === senza, true);
    const casa = await W.pianoRicetteLeggi(14);
    atteso('solo confermate con valori, prima quella per cui c\'è tutto', [casa.ricette.map(r => r.nome), casa.manca.map(m => m.length), casa.quante, casa.inCasa], [['Zuppa di ceci', 'Pasta al tonno'], [0, 2], 2, ['Ceci', 'Piselli', 'Uova']]);
    const p = W._pianoV4F2aBuildPrompt(ST.profile, TARGET, per, 1, casa);
    atteso('la domanda: ricette numerate, quante usarne, cosa c\'è in casa', [/1\. Zuppa di ceci \(465 kcal, \d+g P\) ha tutto in casa/.test(p), /2\. Pasta al tonno .* manca 2 ingredienti/.test(p), /Usane 2, una volta sola/.test(p), /Gli altri 12 pasti sono PIATTI NUOVI/.test(p), /IN CASA ADESSO: Ceci, Piselli, Uova\./.test(p), /Solo proposta|Nomeprova/.test(p)], [true, true, true, true, true, false]);
    atteso('niente istruzioni opposte: gli ingredienti si chiedono solo per i piatti nuovi', [/Ogni pasto include una lista/.test(p), /Ogni piatto nuovo include una lista/.test(p), /ogni pasto ha 3-5/.test(p), /undefined|null|NaN/.test(p)], [false, true, false, false]);
    // porzioni
    const z = casa.ricette[0], po = W.pianoRicettaPorzione(z, 700);
    atteso('porzione del pranzo: quantità da cucina, valori sulle quantità vere', [po.ingredienti.map(i => i.quantity), Math.round(po.kcal), po.ingredienti[0].kcal], [[300, 1.5, 15, 0], 698, 450]);
    atteso('porzione mai oltre 1,6 volte né sotto tre quarti', [W.pianoRicettaPorzione(z, 5000).ingredienti[0].quantity, W.pianoRicettaPorzione(z, 100).ingredienti[0].quantity], [320, 150]);
    // le risposte del coach
    const V = (c) => W._pianoV4F2aParseAndValidate(settimana(c), 1, casa, per);
    const v = V({ '1pranzo': { day: 1, slot: 'pranzo', ricetta: 1, explanation: 'ho scelto i ceci.' }, '3cena': { day: 3, slot: 'cena', ricetta: '2' } });
    const a = v.meals[0], c = v.meals[5];
    atteso('ricetta per numero: nome, ingredienti e valori li mette l\'app', [v.ok, a.description, a.ingredients, Math.round(a.kcal), a.time, a.explanation], [true, 'Zuppa di ceci', ['Ceci (scolati) 300 g', 'Uovo 1,5 pz', 'Olio extravergine di oliva 15 g', 'Basilico q.b.'], 698, '13:00', 'ho scelto i ceci.']);
    atteso('senza spiegazione: una frase vera', [c.description, c.ingredients[0], c.explanation], ['Pasta al tonno', 'Pasta integrale 100 g', 'È una delle tue ricette: ho regolato la porzione sul tuo obiettivo della cena.']);
    const dop = V({ '1pranzo': { day: 1, slot: 'pranzo', ricetta: 1 }, '2pranzo': { day: 2, slot: 'pranzo', ricetta: 1 } });
    atteso('la stessa ricetta due volte: la seconda diventa quella libera', [dop.meals[0].description, dop.meals[2].description], ['Zuppa di ceci', 'Pasta al tonno']);
    atteso('numero che non esiste: il piano non passa, niente pasti vuoti', V({ '1pranzo': { day: 1, slot: 'pranzo', ricetta: 9 } }).reason, 'missing-description');
    atteso('ricetta scritta per nome con dosi inventate: valgono quelle vere', V({ '1pranzo': { ...pasto(1, 'pranzo'), description: 'zuppa di ceci', kcal: 9999 } }).meals[0].kcal < 800, true);
    // tutto il giro, dal tasto al pasto registrato
    let chiesto = null; W.callAI = async (q, n) => { if(!/- day: \d=/.test(q)) return 'Numeri fermi.'; chiesto = [q.length, n]; return settimana({ '1pranzo': { day: 1, slot: 'pranzo', ricetta: 1 } }); };
    const LUN = '2026-10-12', e = await W._pianoV4MaybePostino({ forceAll: true, weekStart: LUN, daGiorno: 1 });
    atteso('il piano si salva come prima: 14 pasti', [e.mealsResult.ok, t.weekly_plan_meals.length, t.weekly_plan_meals[0].kcal, t.weekly_plan_meals[0].ingredients[1]], [true, 14, 698, 'Uovo 1,5 pz']);
    atteso('domanda e risposta insieme non pesano più di prima', chiesto[0] / 3 + chiesto[1] <= senza.length / 3 + 4000, true);
    ST.pianoV4RealPlanCache = {}; await W._pianoV4LoadRealPlanForWeek(LUN); ST.pianoV4WeekOffset = 0; W.showPage('piano'); await attendi(60);
    atteso('nel Piano si legge da cosa parte', tt('#page-piano .hs-riga-testo b').includes('Parte da 2 tue ricette'), true);
    W.openPianoV4DayOverlay(1); const tasti = D.querySelectorAll('.rc-dal-piano');
    atteso('nel giorno: «Come si prepara» solo sul pasto che è una ricetta', [tasti.length, tasti[0].closest('.pianov4-meal-card').querySelector('.pianov4-meal-name').textContent], [1, 'Zuppa di ceci']);
    tasti[0].click(); await attendi(30); atteso('e apre la ricetta con le dosi del piano', [tt('.rc-foglio h3'), tt('.rc-ing b'), tt('.rc-valori b')[0], tt('.rc-foglio .rc-testa .rc-pill')], [['Zuppa di ceci'], ['300 g', '1,5 pz', '15 g', 'q.b.'], '698', ['Nel piano', '1', '2']]); D.querySelector('[data-rc=chiudi]').click(); await attendi(30); W.closePianoV4DayOverlay();
    const pr = W.confermaProposta('pranzo');
    atteso('«Da confermare»: gli ingredienti veri con le loro quantità', [pr.tipo, pr.ricetta, pr.items.map(i => [i.name, i.quantity, i.unit]), Math.round(pr.items.reduce((s, i) => s + i.kcal, 0))], ['piano', true, [['Ceci (scolati)', 300, 'g'], ['Uovo', 1.5, 'pz'], ['Olio extravergine di oliva', 15, 'g']], 698]);
    const cena = W.confermaProposta('cena'); atteso('un piatto nuovo resta «1 porzione»', [cena.ricetta, cena.items.length, cena.items[0].quantity], [false, 1, 1]);
    await W._confermaSalva({ tipo: 'pasto', slot: 'pranzo', quando: '12:30', proposta: pr }); await attendi(50);
    const m = W.getDay(OGGI).meals[0]; atteso('confermato: registrato con tre ingredienti', [m.slot, m.items.length, Math.round(m.kcal)], ['pranzo', 3, 698]);
    ST.ricette.find(r => r.id === 'r1').ingredienti[0].name = 'Lenticchie';
    atteso('ricetta cambiata dopo il piano: si torna alla porzione intera, niente numeri mischiati', W.pianoRicettaItems('Zuppa di ceci', t.weekly_plan_meals[0].ingredients), null);
    W.close(); }
  { const t = fixture(), base = t.ricette[1]; t.ricette = Array.from({ length: 20 }, (_, i) => ({ ...base, id: 'q' + i, nome: 'Una ricetta con un nome lungo numero ' + String(i).padStart(2, '0') }));
    t.dispensa = Array.from({ length: 40 }, (_, i) => ({ id: 'e' + i, user_id: U, nome: 'Ingrediente ' + i, in_casa: true }));
    const { W, ST } = await app(t); let peso = null; W.callAI = async (q, n) => { peso = [q.length, n]; return ''; };
    const per = W._pianoV4F2aTargets(TARGET); await W._pianoV4GenerateAndInsertMeals('x', ST.profile, TARGET, {});
    atteso('molte ricette: al massimo 9 su 14, 14 in elenco', [W.pianoRicetteDati(14).quante, W.pianoRicetteDati(14).ricette.length, W.pianoRicetteDati(2).quante], [9, 14, 1]);
    atteso('e il peso resta quello di prima, con spazio per la risposta', [peso[0] / 3 + peso[1] <= W._pianoV4F2aBuildPrompt(ST.profile, TARGET, per).length / 3 + 4000, peso[1] >= 2600], [true, true]); W.close(); }
  { const t = fixture(); t.ricette = []; t.dispensa = []; const { W, tt } = await app(t); W.showPage('piano'); await attendi(60);
    atteso('nessuna ricetta: la riga invita, senza numeri rotti', [tt('#page-piano .hs-riga-testo b').includes('Le tue ricette nel piano'), /NaN|undefined/.test(tt('#page-piano')[0])], [true, false]); W.close(); }
  if(process.env.FOTO){
    const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), semi = JSON.parse(fs.readFileSync(process.env.SEMI, 'utf8'));
    const t = fixture(); t.ricette = semi.map((s, i) => ({ id: 's' + i, user_id: U, stato: 'confermata', ...s }));
    const a = await app(t), { W, ST, D } = a, cambi = {}, casa = await W.pianoRicetteLeggi(14); let n = 0;
    for(const k of ['1pranzo', '1cena', '2pranzo', '3cena', '4pranzo', '5pranzo', '5cena', '6pranzo', '7cena']) cambi[k] = { day: Number(k[0]), slot: k.slice(1), ricetta: ++n };
    const nuovi = { '2cena': 'Merluzzo al forno con patate e olive', '3pranzo': 'Farro con piselli e menta', '4cena': 'Vellutata di zucca e cannellini', '6cena': 'Orata al cartoccio con finocchi', '7pranzo': 'Polenta con funghi e uova' };
    Object.entries(nuovi).forEach(([k, d]) => { cambi[k] = { ...pasto(Number(k[0]), k.slice(1)), description: d }; });
    W.callAI = async (q) => /- day: \d=/.test(q) ? settimana(cambi) : 'Numeri fermi.';
    await W._pianoV4MaybePostino({ forceAll: true, weekStart: OGGI, daGiorno: 1 }); ST.pianoV4RealPlanCache = {}; await W._pianoV4LoadRealPlanForWeek(OGGI); W.showPage('piano'); await attendi(80);
    const css = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'stile.css'), 'utf8'), br = await chromium.launch(), viste = [];
    D.documentElement.classList.add('v5'); D.querySelector('#app').classList.add('visible'); D.querySelectorAll('#splash,#auth-screen,#privacy-screen').forEach(e => { e.style.display = 'none'; });
    const foto = async (nome, tema, w, alta) => { const doc = D.cloneNode(true); doc.querySelectorAll('script,link').forEach(e => e.remove());
      const st = doc.createElement('style'); st.textContent = css; doc.head.appendChild(st);
      const p = await br.newPage({ viewport: { width: w, height: alta }, deviceScaleFactor: w === 390 ? 2 : 1, colorScheme: tema }); await p.setContent(doc.documentElement.outerHTML, { waitUntil: 'load' }); await p.waitForTimeout(500);
      await p.screenshot({ path: path.join(process.env.FOTO, nome + '.png') }); viste.push([nome, await p.evaluate(() => ({ largo: document.documentElement.scrollWidth - innerWidth, basso: [...document.querySelectorAll('.rc-dal-piano')].some(b => b.offsetParent && b.getBoundingClientRect().height < 44) }))]); await p.close(); };
    await foto('1-piano', 'dark', 390, 1500); await foto('z-piano-320', 'light', 320, 1500);
    W.openPianoV4DayOverlay(1); await foto('2-giorno', 'dark', 390, 1100); await foto('z-giorno-320', 'light', 320, 1100); D.querySelector('.rc-dal-piano').click(); await attendi(30); await foto('3-ricetta', 'dark', 390, 1100); await foto('z-ricetta-320', 'light', 320, 1100);
    console.log(JSON.stringify(viste)); await br.close(); W.close();
  }
  console.log(ko ? `\n${ko} KO` : '\nTutto OK'); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
