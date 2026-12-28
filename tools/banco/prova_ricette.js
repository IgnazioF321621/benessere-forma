// Nutrition 300 (28 dicembre 2026, app/ricette.js): il ricettario. Proposte da confermare, foglio con le porzioni, «L'ho mangiata», modifica coi
// valori in proporzione, ricetta incollata, senza rete, rifiuto del database.
//   node tools/banco/prova_ricette.js
//   FOTO=/una/cartella SEMI=ricette.json CHROMIUM=… node tools/banco/prova_ricette.js   # anche le pagine da fotografare
process.env.TZ = 'Europe/Rome';
const { boot } = require('./banco');
let ko = 0;
const atteso = (nome, got, exp) => { const ok = JSON.stringify(got) === JSON.stringify(exp); if(!ok) ko++; console.log((ok ? '  OK  ' : '  KO  ') + nome.padEnd(84), JSON.stringify(got), ok ? '' : '≠ atteso ' + JSON.stringify(exp)); };
const attendi = (ms) => new Promise(r => setTimeout(r, ms));
const U = 'u1', OGGI = '2026-10-13';
const ing = (name, quantity, unit, kcal, protein, carbs, fat) => ({ name, quantity, unit, kcal, protein, carbs, fat });
const ricetta = (id, nome, stato, tag, altro = {}) => ({ id, user_id: U, nome, stato, tempo_min: 15, tag, spezie: 'Paprika', varianti: 'Con le lenticchie', procedura: ['Scola i ceci.', 'Cuoci <b>l\'uovo</b>.'],
  ingredienti: [ing('Ceci', 200, 'g', 240, 14, 34, 4), ing('Uovo', 1, 'pz', 75, 6.5, 0.4, 5)], ...altro });
const fixture = () => ({ __veri: ['ricette'], profiles: [{ id: U, first_name: 'A', m2_skipped: true, obiettivo: 'ricomposizione', target_kcal: 2300, target_protein: 170, target_carbs: 220, target_fat: 75 }], meals: [], meal_items: [], fasting_days: [],
  supplements: [], supplement_packages: [], supplement_package_items: [], supplements_log: [], weight_logs: [], body_logs: [], body_measurements: [], body_checks: [],
  dispensa: [], ricette: [ricetta('r1', 'Ceci e uovo', 'proposta', ['Veloce', 'Vegetariana']), ricetta('r2', 'Burger', 'confermata', ['Vegetariana']), ricetta('r3', 'Tonno', 'confermata', ['Pesce']), ricetta('r4', 'Vecchia', 'scartata', []), { ...ricetta('x', 'Di un altro', 'confermata', []), user_id: 'u2' }] });
async function app(t = fixture()){
  const b = boot(t, { now: OGGI + 'T14:00:00', locale: { zt_v5: '1' } }); await b.avviato;
  const W = b.win, ST = W.eval('ST'), D = W.document;
  ST.user = { id: U, email: 'a@b.it' }; ST.catalog = []; ST.supps = []; ST.activeDay = OGGI; ST.profile = t.profiles[0]; ST.storicoCompleto = true; W.applyProfile(ST.profile);
  await W.loadAllDays();
  W.showPage('ricette'); await attendi(80);
  const tt = (s) => [...D.querySelectorAll(s)].map(e => e.textContent.replace(/\s+/g, ' ').trim());
  const tocca = async (cosa, arg) => { D.querySelector(`.rc-foglio [data-rc="${cosa}"]${arg != null ? `[data-arg="${arg}"]` : ''}`).click(); await attendi(80); };
  return { ...b, W, ST, D, tt, tocca, t };
}
(async () => {
  { const { W, ST, D, tt, tocca, t, supa } = await app();
    atteso('la scheda: titoli delle sezioni, proposte e ricette, niente scartate né altrui', [tt('#page-ricette h2'), tt('#page-ricette .hs-riga-testo b')], [['Cosa ho in casa', 'Da confermare', 'Le mie ricette'], ['Segna cosa c\'è in cucina', 'Ceci e uovo', 'Burger', 'Tonno']]);
    atteso('un cerchio solo, conta le confermate', [tt('#page-ricette .ns-cerchio').length, /^2/.test(tt('#page-ricette .ns-cerchio')[0])], [1, true]);
    W.ricetteFiltra('Pesce'); atteso('il filtro per tipo', tt('#page-ricette .ns-4 .hs-riga-testo b'), ['Tonno']); W.ricetteFiltra(null);
    W.ricettaApri('r1');
    atteso('proposta: «La tengo», non «L\'ho mangiata»; il testo non diventa codice', [!!D.querySelector('[data-rc=tieni]'), !!D.querySelector('[data-rc=mangiata]'), D.querySelectorAll('.rc-passi b').length], [true, false, 0]);
    atteso('una porzione', tt('.rc-ing b'), ['200 g', '1 pz']);
    await tocca('porzioni', 2);
    atteso('due porzioni: raddoppiano gli ingredienti, i valori restano per una', [tt('.rc-ing b'), tt('.rc-valori b')[0]], [['400 g', '2 pz'], '315']);
    await tocca('tieni');
    atteso('«La tengo»: confermata nel database e in pagina, foglio chiuso', [t.ricette[0].stato, tt('#page-ricette h2'), !!D.querySelector('.rc-foglio')], ['confermata', ['Cosa ho in casa', 'Le mie ricette'], false]);
    W.ricettaApri('r1'); await tocca('porzioni', 2); await tocca('mangiata');
    supa._calls.length = 0; D.querySelector('[data-rc=slot][data-arg=pranzo]').click(); D.querySelector('[data-rc=slot][data-arg=pranzo]').click(); await attendi(200);
    const m = W.getDay(OGGI).meals;
    atteso('«L\'ho mangiata» con doppio tocco: un pasto solo, una porzione, all\'ora del pranzo', [m.length, m[0] && [m[0].slot, m[0].time, m[0].kcal, m[0].items.length]], [1, ['pranzo', '12:30', 315, 2]]);
    atteso('si resta in Ricette', ST.page, 'ricette');
    // modifica: mezza quantità = metà valori, senza chiamare il coach
    let chiamate = 0; W.callAI = async () => { chiamate++; return '{"kcal":50,"protein":1,"carbs":2,"fat":4}'; };
    W.ricettaApri('r2'); await tocca('modifica');
    D.querySelector('.rc-riga [data-rc-ing=quantity]').value = '100'; D.querySelector('#rc-nome').value = 'Burger piccolo';
    await tocca('ingrediente');
    atteso('aggiungere una riga non perde quello che è scritto', [D.querySelector('#rc-nome').value, D.querySelector('.rc-riga [data-rc-ing=quantity]').value, D.querySelectorAll('.rc-riga').length], ['Burger piccolo', '100', 3]);
    await tocca('salva'); let r = t.ricette.find(x => x.id === 'r2');
    atteso('salvata: valori in proporzione, riga vuota tolta, nessuna stima', [r.nome, r.ingredienti.length, r.ingredienti[0].kcal, r.ingredienti[0].protein, chiamate, '_di' in r.ingredienti[0]], ['Burger piccolo', 2, 120, 7, 0, false]);
    W.ricettaApri('r2'); await tocca('modifica'); await tocca('ingrediente');
    const u = [...D.querySelectorAll('.rc-riga')].pop(); u.querySelector('[data-rc-ing=name]').value = 'Olio'; u.querySelector('[data-rc-ing=quantity]').value = '5,5'; await tocca('salva');
    r = t.ricette.find(x => x.id === 'r2');
    atteso('ingrediente nuovo: i valori li stima il coach', [chiamate, r.ingredienti[2].quantity, r.ingredienti[2].kcal], [1, 5.5, 50]);
    // togliere
    W.ricettaApri('r3'); await tocca('togli'); [...D.querySelectorAll('.foglio-overlay button')].find(x => x.textContent === 'Togli').click(); await attendi(80);
    atteso('«Togli» chiede conferma e scarta', [t.ricette.find(x => x.id === 'r3').stato, tt('#page-ricette .ns-4 .hs-riga-testo b')], ['scartata', ['Burger piccolo', 'Ceci e uovo']]);
    // da un testo incollato
    W.callAI = async (p) => { chiamate = p; return '```json\n{"nome":"Pasta e ceci","tempo_min":20,"ingredienti":[{"name":"Pasta","quantity":80,"unit":"g","kcal":280,"protein":10,"carbs":56,"fat":1}],"procedura":["Cuoci."],"spezie":"Rosmarino","varianti":"","tag":["Veloce","Inventato"]}\n```'; };
    W.ricettaNuova(); D.querySelector('#rc-testo').value = 'pasta e ceci per 2'; await tocca('prepara');
    atteso('incollata: il modulo è compilato, solo i tag conosciuti, niente ancora salvato', [D.querySelector('#rc-nome').value, tt('.rc-pill[aria-pressed=true]'), t.ricette.length], ['Pasta e ceci', ['Veloce'], 5]);
    await tocca('salva');
    atteso('e poi si salva', [t.ricette.length, t.ricette[5].stato, t.ricette[5].ingredienti[0].kcal], [6, 'confermata', 280]);
    W.callAI = async () => { throw Object.assign(new Error('x'), { aiKind: 'network' }); };
    W.ricettaNuova(); D.querySelector('#rc-testo').value = 'testo mio'; await tocca('prepara');
    atteso('coach muto: lo dice e il testo resta', [D.querySelector('#rc-testo').value, !!D.querySelector('.foglio-overlay')], ['testo mio', true]);
    W.close(); }
  { const { W, ST, tt, t } = await app();   // senza rete
    t.__rete = false; await W.ricettaStato('r1', 'confermata');
    atteso('senza rete: la scelta resta sul telefono e aspetta in coda', [ST.ricette.find(r => r.id === 'r1').stato, W.codaInAttesa()], ['confermata', 1]);
    await W.ricetteCarica(); atteso('con la coda in attesa non si rilegge il vecchio', ST.ricette.find(r => r.id === 'r1').stato, 'confermata');
    ST.ricetteDi = null; W.renderRicette(); atteso('riaperta senza rete: le ricette ci sono', tt('#page-ricette .hs-riga-testo b').length, 4);
    W.close(); }
  { const { W, ST, t } = await app(); t.__rifiuta = { ricette: { code: '23514', message: 'no' } };
    const ok = await W.ricettaStato('r1', 'confermata');
    atteso('il database rifiuta: torna com\'era', ST.ricette.find(r => r.id === 'r1').stato, 'proposta'); atteso('e lo dice a chi l\'ha chiesto', ok, false);
    W.close(); }
  { const t = fixture(); t.ricette = []; const { W, tt } = await app(t);
    atteso('vuoto: si dice come cominciare, nessun numero rotto', [/Ancora nessuna/.test(tt('.ns-vuoto')[0]), /NaN|undefined|null/.test(tt('#page-ricette')[0])], [true, false]); W.close(); }
  if(process.env.FOTO){
    const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), semi = JSON.parse(fs.readFileSync(process.env.SEMI, 'utf8'));
    const t = fixture(); t.ricette = semi.map((s, i) => ({ id: 's' + i, user_id: U, stato: i < (process.env.TENUTE || 0) ? 'confermata' : 'proposta', ...s }));
    const a = await app(t), css = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'stile.css'), 'utf8'), br = await chromium.launch(); let viste = [];
    const foto = async (nome, tema, w, tutta) => { const doc = a.D.cloneNode(true); doc.querySelectorAll('script,link').forEach(e => e.remove());
      a.D.querySelectorAll('textarea').forEach((e, i) => { doc.querySelectorAll('textarea')[i].textContent = e.value; });
      const st = doc.createElement('style'); st.textContent = css; doc.head.appendChild(st);
      const p = await br.newPage({ viewport: { width: w, height: tutta || 844 }, deviceScaleFactor: w > 500 || w < 390 ? 1 : 2, colorScheme: tema }); await p.setContent(doc.documentElement.outerHTML, { waitUntil: 'load' });
      const f = path.join(process.env.FOTO, nome + '.png'); await p.screenshot({ path: f });
      viste.push([nome, await p.evaluate(() => { const v = e => e.offsetParent !== null; return { largo: document.documentElement.scrollWidth - innerWidth, schede: [...document.querySelectorAll('.page.active .ns-schede button')].map(b => Math.round(b.getBoundingClientRect().right)).pop(),
        bassi: [...document.querySelectorAll('.page.active button,.rc-foglio button')].filter(b => v(b) && b.getBoundingClientRect().height < 44).map(b => b.textContent).slice(0, 5) }; })]); await p.close(); };
    const sch = (w) => { a.D.documentElement.classList.add('v5'); a.D.querySelector('#app').classList.add('visible'); };
    sch(); a.D.querySelectorAll('#splash,#auth-screen,#privacy-screen').forEach(e => { e.style.display = 'none'; });
    await foto('1-elenco', 'dark', 390); await foto('1-elenco-chiaro', 'light', 390); await foto('z-320', 'dark', 320); await foto('z-360', 'dark', 360); await foto('z-mac', 'light', 1280);
    a.W.ricettaApri(a.ST.ricette.find(r => r.nome === 'Ceci in padella con uovo').id); await foto('2-ricetta', 'dark', 390, 1650); await foto('z-ricetta-320', 'light', 320, 1650);
    await a.tocca('modifica'); await foto('3-modifica', 'dark', 390, 1650); await a.tocca('chiudi'); a.W.ricettaNuova(); await foto('4-nuova', 'dark', 390);
    console.log(JSON.stringify(viste)); await br.close(); a.W.close();
  }
  console.log(ko ? `\n${ko} KO` : '\nTutto OK'); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
