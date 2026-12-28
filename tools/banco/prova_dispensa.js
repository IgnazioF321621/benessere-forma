// Nutrition 310 (28 dicembre 2026, app/dispensa.js): «Cosa ho in casa». Confronto dei nomi, ricette fattibili, segnare, aggiungere, togliere,
// l'idea di Pirsi, senza rete, rifiuto del database.
//   node tools/banco/prova_dispensa.js
//   FOTO=/una/cartella SEMI=ricette.json CHROMIUM=… node tools/banco/prova_dispensa.js   # anche le pagine da fotografare
process.env.TZ = 'Europe/Rome';
const { boot } = require('./banco');
let ko = 0;
const atteso = (nome, got, exp) => { const ok = JSON.stringify(got) === JSON.stringify(exp); if(!ok) ko++; console.log((ok ? '  OK  ' : '  KO  ') + nome.padEnd(84), JSON.stringify(got), ok ? '' : '≠ atteso ' + JSON.stringify(exp)); };
const attendi = (ms) => new Promise(r => setTimeout(r, ms));
const U = 'u1', OGGI = '2026-10-13';
const ricetta = (id, nome, stato, nomi) => ({ id, user_id: U, nome, stato, tempo_min: 15, tag: ['Veloce'], spezie: '', varianti: '', procedura: ['Cuoci.'], ingredienti: nomi.map(name => ({ name, quantity: 100, unit: 'g', kcal: 100, protein: 10, carbs: 10, fat: 2 })) });
const cosa = (id, nome, in_casa, user_id = U) => ({ id, user_id, nome, in_casa });
const OLIO = 'Olio extravergine di oliva';
const fixture = () => ({ __veri: ['ricette', 'dispensa'], profiles: [{ id: U, first_name: 'Nomeprova', m2_skipped: true, obiettivo: 'ricomposizione', dieta: 'pescetariana', intolleranze: ['noci'], target_kcal: 2300, target_protein: 170, target_carbs: 220, target_fat: 75 }], meals: [], meal_items: [], fasting_days: [],
  supplements: [], supplement_packages: [], supplement_package_items: [], supplements_log: [], weight_logs: [], body_logs: [], body_measurements: [], body_checks: [],
  ricette: [ricetta('r1', 'Ceci e uovo', 'proposta', ['Ceci (scolati)', 'Uovo', OLIO]), ricetta('r2', 'Pasta al tonno', 'confermata', ['Penne integrali', 'Tonno in scatola (sgocciolato)', OLIO]), ricetta('r3', 'Wok', 'confermata', ['Tofu', 'Piselli', 'Funghi', OLIO])],
  dispensa: [cosa('d1', 'Ceci', true), cosa('d2', 'Uova', false), cosa('d3', 'Pasta integrale', true), cosa('d4', 'Tonno in scatola', true), cosa('x', 'Tofu', true, 'u2')] });
async function app(t = fixture()){
  const b = boot(t, { now: OGGI + 'T14:00:00', locale: { zt_v5: '1' } }); await b.avviato;
  const W = b.win, ST = W.eval('ST'), D = W.document;
  ST.user = { id: U, email: 'a@b.it' }; ST.catalog = []; ST.supps = []; ST.activeDay = OGGI; ST.profile = t.profiles[0]; ST.storicoCompleto = true; W.applyProfile(ST.profile);
  await W.loadAllDays();
  W.showPage('ricette'); await attendi(80);
  const tt = (s) => [...D.querySelectorAll(s)].map(e => e.textContent.replace(/\s+/g, ' ').trim());
  const righe = () => [...D.querySelectorAll('#page-ricette .ns-3')][0].querySelectorAll('.hs-riga-testo');
  const casa = () => [...righe()].map(e => [...e.children].map(x => x.textContent));
  const tocca = async (c, arg) => { D.querySelector(`.rc-foglio [data-di="${c}"]${arg != null ? `[data-arg="${arg}"]` : ''}`).click(); await attendi(60); };
  const toccaRc = async (c, arg) => { D.querySelector(`.rc-foglio [data-rc="${c}"]${arg != null ? `[data-arg="${arg}"]` : ''}`).click(); await attendi(60); };
  return { ...b, W, ST, D, tt, casa, tocca, toccaRc, t };
}
(async () => {
  { const { W } = await app();
    const si = [['Ceci', 'Ceci (scolati)'], ['Uova', 'Uovo'], ['Pasta integrale', 'Spaghetti integrali'], ['Spaghetti integrali', 'Penne integrali'], ['Cannellini', 'Fagioli cannellini (scolati)'], ['Fagioli cannellini', 'Cannellini'], ['Merluzzo', 'Bastoncini di merluzzo'],
      ['Pomodori', 'Pomodorini'], ['Limone', 'Succo di limone'], ['Couscous', 'Cous cous integrale'], ['Riso integrale', 'Riso integrale parboiled'], ['Aglio', 'Spicchio d\'aglio'], ['Pesto vegano', 'Pesto vegano'], ['Zucchina', 'Zucchine'], ['Funghi', 'Fungo'], ['Cavoletti di Bruxelles', 'Cavoletti di Bruxelles'], ['Salmone', 'Salmone in busta']];
    const no = [['Straccetti di soia', 'Nuggets di soia'], ['Pomodori', 'Passata di pomodoro'], ['Tofu', 'Tonno in scatola'], ['Riso integrale', 'Pasta integrale'], ['Ceci', 'Farina di ceci'], ['Olive', OLIO], ['', 'Ceci'], ['in busta', 'Salmone in busta']];
    atteso('nomi che valgono l\'uno per l\'altro', si.filter(([a, b]) => !W.dispensaVale(a, b)), []);
    atteso('nomi che non valgono', no.filter(([a, b]) => W.dispensaVale(a, b)), []);
    W.close(); }
  { const { W, ST, D, tt, casa, tocca, t } = await app();
    atteso('fattibili prima, poi con ciò che manca; niente dispensa altrui (il tofu)', casa(), [['Pasta al tonno', 'Hai tutto'], ['Ceci e uovo', 'Manca: uovo']]);
    W.ricettaApri('r1'); atteso('nel foglio della ricetta si vede cosa non c\'è', tt('.rc-ing small').length, 1); D.querySelector('[data-rc=chiudi]').click(); await attendi(20);
    W.dispensaApri();
    atteso('elenco in ordine, acceso quello che c\'è', [tt('.rc-foglio .rc-pill'), tt('.rc-foglio .rc-pill[aria-pressed=true]').length], [['Ceci', 'Pasta integrale', 'Tonno in scatola', 'Uova'], 3]);
    D.querySelector('#di-nuovo').value = 'mezzo scri'; await tocca('segna', 'd2');
    atteso('un tocco: c\'è, nel database e nella pagina sotto; quello che si stava scrivendo resta', [t.dispensa[1].in_casa, casa()[0], D.querySelector('#di-nuovo').value], [true, ['Pasta al tonno', 'Hai tutto'], 'mezzo scri']);
    atteso('e la ricetta ora si può fare', casa()[1], ['Ceci e uovo', 'Hai tutto']);
    D.querySelector('#di-nuovo').value = 'tofu, 2 piselli; CECI, funghi,, tofu <b>'; await tocca('aggiungi');
    atteso('più cose insieme, senza doppioni, col nome in ordine', t.dispensa.filter(d => d.user_id === U).map(d => d.nome), ['Ceci', 'Uova', 'Pasta integrale', 'Tonno in scatola', 'Tofu', 'Piselli', 'Funghi', 'Tofu <b>']);
    atteso('il testo scritto non diventa codice; campo vuoto', [D.querySelectorAll('.rc-pill b').length, D.querySelector('#di-nuovo').value], [0, '']);
    atteso('tre ricette fattibili', casa().map(r => r[1]), ['Hai tutto', 'Hai tutto', 'Hai tutto']);
    await tocca('togli'); await tocca('via', t.dispensa.find(d => d.nome === 'Tofu <b>').id); await tocca('togli');
    atteso('accorciare l\'elenco', t.dispensa.some(d => d.nome === 'Tofu <b>'), false);
    await tocca('tutto'); atteso('spegni tutto: solo i miei', t.dispensa.filter(d => d.in_casa).map(d => d.id), ['x']);
    await tocca('tutto'); atteso('ho tutto', t.dispensa.filter(d => !d.in_casa).length, 0);
    D.querySelector('#di-nuovo').value = 'Rucola'; await tocca('chiudi');
    atteso('«Fatto» con qualcosa scritto non lo perde', [t.dispensa.some(d => d.nome === 'Rucola'), !!D.querySelector('.rc-foglio')], [true, false]);
    W.close(); }
  { const { W, ST, D, tt, toccaRc, t } = await app(); let chiesto = [];
    W.callAI = async (p) => { chiesto.push(p); return JSON.stringify({ nome: 'Pasta e ceci ' + chiesto.length, tempo_min: 20, ingredienti: [{ name: 'Pasta integrale', quantity: 80, unit: 'g', kcal: 280, protein: 10, carbs: 56, fat: 1 }, { name: 'Pancetta', quantity: 20, unit: 'g', kcal: 90, protein: 3, carbs: 0, fat: 9 }], procedura: ['Cuoci.'], spezie: '', varianti: '', tag: ['Veloce'] }); };
    W.dispensaIdeaApri(); await toccaRc('idea', 'cena');
    const p = chiesto[0];
    atteso('l\'idea parte da quello che c\'è, col bersaglio della cena, regime ed esclusioni', [/Ceci, Pasta integrale, Tonno in scatola/.test(p), /Uova/.test(p), p.includes(`vicino a ${Math.round(ST.TARGET.kcal * .25)} kcal`), /pescetariana/.test(p), /VIETATO, anche in tracce: noci/.test(p), /Nomeprova/.test(p)], [true, false, true, true, true, false]);
    atteso('si controlla prima: niente salvato, e dice cosa non risulta in casa', [t.ricette.length, tt('.rc-foglio .rc-sotto')[0]], [3, 'Non risulta in casa: Pancetta']);
    await toccaRc('altra'); await toccaRc('idea', 'pranzo');
    atteso('un\'altra idea: la prima è fra quelle da evitare', [chiesto[1].includes('Pasta e ceci 1'), D.querySelector('#rc-nome').value], [true, 'Pasta e ceci 2']);
    await toccaRc('salva'); atteso('salvata solo adesso', [t.ricette.length, t.ricette[3].stato, t.ricette[3].nome], [4, 'confermata', 'Pasta e ceci 2']);
    W.callAI = async () => { throw Object.assign(new Error('x'), { aiKind: 'network' }); };
    W.dispensaIdeaApri(); await toccaRc('idea', 'cena'); atteso('coach muto: lo dice, e si può riprovare', [!!D.querySelector('.foglio-overlay'), D.querySelector('[data-rc=idea]').disabled], [true, false]);
    W.close(); }
  { const { W, ST, t } = await app(); t.__rete = false; await W.dispensaSegna('d2', true); await W.dispensaAggiungi('Rucola');
    atteso('senza rete: resta sul telefono e aspetta in coda', [ST.dispensa.filter(d => d.in_casa).length, W.codaInAttesa()], [5, 2]);
    ST.dispensaDi = null; W.renderRicette(); atteso('riaperta senza rete: l\'elenco c\'è', ST.dispensa.length, 5);
    t.__rete = true; await W.svuotaCoda(); await attendi(60); atteso('torna la rete: arriva tutto', [t.dispensa[1].in_casa, t.dispensa.some(d => d.nome === 'Rucola')], [true, true]);
    W.close(); }
  { const { W, ST, t } = await app(); t.__rifiuta = { dispensa: { code: '23514', message: 'no' } };
    const ok = await W.dispensaSegna('d2', true); await W.dispensaAggiungi('Rucola');
    atteso('il database rifiuta: torna com\'era', [ok, ST.dispensa.find(d => d.id === 'd2').in_casa, ST.dispensa.length], [false, false, 4]); W.close(); }
  { const t = fixture(); t.dispensa = []; t.ricette = []; const { W, D, tt } = await app(t);
    atteso('vuoto: un invito solo', [tt('#page-ricette h2'), /NaN|undefined|null/.test(tt('#page-ricette')[0])], [['Cosa ho in casa', 'Le mie ricette'], false]);
    W.dispensaApri(); atteso('foglio vuoto: solo il campo', [!!D.querySelector('#di-nuovo'), D.querySelectorAll('[data-di=tutto]').length], [true, 0]); W.close(); }
  if(process.env.FOTO){
    const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), semi = JSON.parse(fs.readFileSync(process.env.SEMI, 'utf8'));
    const t = fixture(); t.ricette = semi.map((s, i) => ({ id: 's' + i, user_id: U, stato: i < 2 ? 'confermata' : 'proposta', ...s }));
    const ci = ['Ceci', 'Cannellini', 'Couscous', 'Riso integrale', 'Pasta integrale', 'Tofu', 'Straccetti di soia', 'Tonno in scatola', 'Uova', 'Pomodorini', 'Piselli', 'Aglio', 'Limone'];
    t.dispensa = ['Fagioli bianchi di Spagna', 'Lenticchie', 'Spaghetti integrali', 'Nuggets di soia', 'Salmone in busta', 'Gamberetti congelati', 'Bastoncini di merluzzo', 'Avocado', 'Melanzane grigliate', 'Zucchine', 'Broccoli', 'Cavoletti di Bruxelles', 'Rucola', ...ci].map((n, i) => cosa('d' + i, n, ci.includes(n)));
    const a = await app(t), css = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'stile.css'), 'utf8'), br = await chromium.launch(), viste = [];
    a.D.documentElement.classList.add('v5'); a.D.querySelector('#app').classList.add('visible'); a.D.querySelectorAll('#splash,#auth-screen,#privacy-screen').forEach(e => { e.style.display = 'none'; });
    const foto = async (nome, tema, w, alta) => { const doc = a.D.cloneNode(true); doc.querySelectorAll('script,link').forEach(e => e.remove());
      const st = doc.createElement('style'); st.textContent = css; doc.head.appendChild(st);
      const p = await br.newPage({ viewport: { width: w, height: alta || 844 }, deviceScaleFactor: w === 390 ? 2 : 1, colorScheme: tema }); await p.setContent(doc.documentElement.outerHTML, { waitUntil: 'load' });
      await p.screenshot({ path: path.join(process.env.FOTO, nome + '.png') });
      viste.push([nome, await p.evaluate(() => ({ largo: document.documentElement.scrollWidth - innerWidth, bassi: [...document.querySelectorAll('.page.active button,.rc-foglio button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 44).map(b => b.textContent).slice(0, 5) }))]); await p.close(); };
    await foto('1-ricette', 'dark', 390, 1100); await foto('z-chiaro', 'light', 390, 1100); await foto('z-320', 'dark', 320, 1100); await foto('z-mac', 'light', 1280);
    a.W.dispensaApri(); await foto('2-casa', 'dark', 390, 1100); await foto('z-casa-320', 'light', 320, 1100); await a.tocca('togli'); await foto('z-togli', 'dark', 360, 1100); await a.tocca('chiudi');
    a.W.dispensaIdeaApri(); await foto('3-idea', 'dark', 390);
    console.log(JSON.stringify(viste)); await br.close(); a.W.close();
  }
  console.log(ko ? `\n${ko} KO` : '\nTutto OK'); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
