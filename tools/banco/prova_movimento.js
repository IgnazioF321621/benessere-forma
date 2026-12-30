// Il movimento (app/movimento.js, 30 dicembre 2026) in Chrome vero, con dati di prova e senza rete: si muove quello che cambia, e solo quello.
//  - cambio pagina e scheda, «Adesso», barre, serie fatta, apertura e chiusura dei fogli
//  - un ridisegno con gli stessi dati non muove niente, la GIF dell'esercizio resta la stessa, nessun foglio resta appeso
//  - con «Riduci movimento» non parte niente e i fogli si chiudono subito
//   node tools/banco/prova_movimento.js            (serve CHROME, come prova_browser.js)
//   SERVI=8123 node tools/banco/prova_movimento.js   tiene aperta la pagina di prova a quella porta, per guardarla
process.env.TZ = 'Europe/Rome';
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const { spawn } = require('child_process');
const { REPO } = require('./pagina');
const { scheda410 } = require('./dati_scheda_400');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const U = 'u1', SC = scheda410();

const g = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(d); };
const meals = [], items = [], pesi = [];
for(let d = 0; d < 21; d++) [['colazione', '07:30', 420, 28, 50, 12, 'Yogurt greco e avena'], ['pranzo', '13:00', 650, 42, 70, 20, 'Riso, pollo e verdure'], ['cena', '20:00', 580, 38, 40, 24, 'Salmone e patate']].forEach(([slot, time, kcal, protein, carbs, fat, description], i) => {
  if(!d && i) return;
  meals.push({ id: `m${d}${i}`, user_id: U, date: g(-d), slot, time, kcal, protein, carbs, fat, description, notes: '' });
  items.push({ id: `i${d}${i}`, meal_id: `m${d}${i}`, name: description, quantity: 150, unit: 'g', kcal, protein, carbs, fat });
});
for(let d = 0; d < 30; d += 2) pesi.push({ id: 'p' + d, user_id: U, date: g(-d), weight_kg: +(74 + d * .05).toFixed(2), created_at: g(-d) + 'T07:30:00Z' });
const tabelle = {
  __sessione: { user: { id: U, email: 'ignazio.f@me.com', user_metadata: { password_scelta: true } } }, __veri: ['schede_utente', 'profiles'],
  profiles: [{ id: U, first_name: 'X', m2_skipped: true, sesso: 'M', eta: 45, altezza_cm: 178, weight_kg: 74, goal_weight_kg: 70, unit: 'lbs', obiettivo: 'ricomposizione', target_kcal: 2300, target_protein: 170, target_carbs: 220, target_fat: 75,
    usa_training: true, train_start_date: g(-10), giorni_allenamento: 4, tipo_allenamento: 'casa', attrezzatura: ['elastico'], note_salute: 'Esperienza: avanzato', train_giorni: [1, 2, 3, 4, 5, 6, 7], train_orario: '07:15', created_at: '2026-05-01T08:00:00Z' }],
  meals, meal_items: items, weight_logs: pesi, schede_utente: [{ id: 's1', user_id: U, attiva: true, blocco_n: 3, scheda: SC }],
  workouts: [{ id: 'w1', user_id: U, date: g(-7), session_type: 'upperA', completed: true, created_at: g(-7) + 'T08:00:00Z' }],
  training_logs: SC.sessioni[0].exercises.map((e, i) => ({ id: 'l' + i, user_id: U, date: g(-7), session_id: 'upperA', exercise_name: e.name, exercise_code: e.codice, set_number: 1, resistance: '40', reps: 10, rir_actual: 2, created_at: g(-7) + 'T08:00:00Z' })),
  supplements: [{ id: 's1', user_id: U, name: 'Omega 3', slot: '08:00', sort_order: 1, active: true, kcal: 10, protein: 0, carbs: 0, fat: 1 }],
};
const banco = fs.readFileSync(path.join(__dirname, 'banco.js'), 'utf8');
const finto = banco.slice(banco.indexOf('function orPostgrest'), banco.indexOf('function boot('));
const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

// Quello che si prova, dentro la pagina: ogni voce è [nome, vero o falso, dettaglio]
async function giro(fermo){
  const esiti = [], ok = (n, v, d) => esiti.push([n, !!v, d === undefined ? '' : String(d)]);
  const aspetta = (ms) => new Promise(r => setTimeout(r, ms)), W = window, S = eval('ST'), vivi = eval('_mvVivi');
  const chiavi = () => [...vivi].filter(([, v]) => performance.now() - v.da < v.opz.duration).map(x => x[0]).join(' '), q = (s) => document.querySelector(s);
  // solo i movimenti nati da app/movimento.js e i fogli: i cerchi (hs-sale) hanno la loro regola
  const mossi = () => document.getAnimations().filter(a => a.playState === 'running' && a.animationName !== 'hs-sale'), inCorso = () => mossi().length, chi = () => mossi().map(a => a.animationName || a.transitionProperty || 'mv').join(',');
  for(let i = 0; i < 400 && !q('#app').classList.contains('visible'); i++) await aspetta(20);
  W.comeStaiAdessoControlla = () => {}; W.callAI = async () => ''; W.cuePer = async () => ''; W.fetchExerciseMedia = async () => ({ status: 'cached', cached_url: W.__GIF });
  document.querySelectorAll('.info-modal-overlay,.pianov4-welcome-overlay').forEach(e => e.remove());
  await aspetta(1500);
  const errori = W.__err.length;
  W.showPage('oggi'); await aspetta(0);
  ok('cambio pagina: entra una volta sola la pagina', fermo ? chiavi() === '' : chiavi() === 'pagina', chiavi()); await aspetta(700);
  W.renderOggi(); await aspetta(0);
  ok('ridisegno con gli stessi dati: non si muove niente', chiavi() === '' && inCorso() === 0, chiavi() + chi());
  W.showPage('analisi'); await aspetta(0);
  ok('cambio scheda: contenuto e riga', chiavi() === (fermo ? '' : 'scheda riga'), chiavi());
  if(!fermo){
    const a = document.getAnimations().find(x => x.effect.pseudoElement === '::after'); ok('la riga parte dalla scheda di prima, verso destra', a && /translateX\(-/.test(a.effect.getKeyframes()[0].transform), a && a.effect.getKeyframes()[0].transform);
    ok('la molla ha la sua curva', a && /^linear/.test(a.effect.getTiming().easing));
    W.renderAnalisi(); await aspetta(0); ok('un ridisegno a metà strada non la ferma e non la rifà da capo', chiavi() === 'scheda riga' && document.getAnimations().some(x => x.effect.target.isConnected && x.effect.pseudoElement === '::after'), chiavi());
  }
  await aspetta(700);
  W.showPage('oggi'); await aspetta(700);
  const giorno = eval('getDay')(eval('todayKey')());
  giorno.meals.push({ id: 'nuovo', slot: 'pranzo', time: '00:01', kcal: 650, protein: 42, carbs: 70, fat: 20, description: 'Prova', items: [] });
  W.renderOggi(); await aspetta(0);
  ok('un pasto in più: crescono le tre barre', (chiavi().match(/barra:/g) || []).length === (fermo ? 0 : 3), chiavi()); await aspetta(700);
  ok('finito il movimento non resta niente sugli elementi', !document.getAnimations().some(a => a.effect.target && a.effect.target.closest && a.effect.target.closest('.ns-barra')));
  // Training, coi tasti veri
  S.trainTab = 'piano'; W.showPage('training'); await aspetta(900); W.openTrainingSession('upperA'); await aspetta(900);
  const gif = q('#adesso5 img.ts-gif'), piu = [...document.querySelectorAll('.ts-passo button')].pop();
  piu.click(); await aspetta(0);
  ok('un tocco su + non muove niente e la GIF è la stessa', chiavi() === '' && gif && q('#adesso5 img.ts-gif') === gif, chiavi());
  const banda = q('.ts-bande button'); if(banda) banda.click(); await aspetta(300);
  const fatta = q('#adesso5-fatta, .adesso5-fatta'); fatta.click(); await aspetta(30);
  ok('serie fatta: il suo pallino e la scheda «Poi»', fermo ? chiavi() === '' : /segno:/.test(chiavi()) && /adesso/.test(chiavi()), chiavi());
  await aspetta(1000); const prima = q('#adesso5'); await aspetta(1100);
  ok('nel recupero ogni secondo cambia solo il cerchio', q('#adesso5') === prima && chiavi() === '', chiavi());
  if(W.skipCountdown) W.skipCountdown(); W.closeTrainingSession && W.closeTrainingSession(); await aspetta(500);
  // I fogli («Come stai adesso?» si apre da solo secondo l'ora: qui non c'entra)
  document.querySelectorAll('.csa-overlay').forEach(e => e.remove());
  W.showPage('home'); await aspetta(500);
  const risposta = W.chiediConferma('Prova?', { titolo: 'Titolo' }); await aspetta(40);
  ok('un foglio si apre' + (fermo ? ' subito' : ' muovendosi'), fermo ? true : document.getAnimations().some(a => a.animationName === 'hs-apre-foglio'));
  await aspetta(400); q('.foglio-ok').click(); await aspetta(0);
  ok('chiuso: la risposta arriva subito', await risposta === true);
  ok('chiuso: ' + (fermo ? 'sparisce subito' : 'resta una copia che non si tocca'), fermo ? !q('.mv-uscita') : q('.mv-uscita') && q('.mv-uscita').inert && !q('.mv-uscita [id]'));
  ok('chiuso: per l\'app non ci sono fogli aperti', W.fogliAperti().length === 0, W.fogliAperti().map(e => e.className + ':' + e.textContent.trim().slice(0, 60)).join());
  await aspetta(400); ok('la copia se n\'è andata', !q('.mv-uscita'));
  W.openSettingsModal(); await aspetta(600); W.closeSettingsModal(); await aspetta(20);
  ok('Impostazioni chiuse: per l\'app è chiusa subito', W.fogliAperti().length === 0);
  ok('Impostazioni: ' + (fermo ? 'sparita' : 'svanisce'), fermo ? getComputedStyle(q('#settings-modal')).display === 'none' : getComputedStyle(q('#settings-modal')).pointerEvents === 'none', getComputedStyle(q('#settings-modal')).display);
  await aspetta(400); ok('Impostazioni: alla fine è nascosta', getComputedStyle(q('#settings-modal')).display === 'none');
  W.apriPausa(); await aspetta(600); W.renderPausaModal(); await aspetta(0);
  ok('un foglio solo ridisegnato resta fermo', !q('.mv-uscita') && q('#pausa-modal').classList.contains('mv-fermo') && inCorso() === 0, chi());
  W.chiudiPausa(); await aspetta(500); ok('nessun foglio appeso', W.fogliAperti().length === 0 && !q('.mv-uscita'));
  ok('nessun errore', W.__err.length === errori, W.__err.slice(errori).join(' | ').slice(0, 300));
  return esiti;
}

const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
function pagina(prova){
  const testa = `<script>window.__GIF=${JSON.stringify(GIF)};window.__err=[];addEventListener('error',e=>__err.push(String(e.message)),true);addEventListener('unhandledrejection',e=>__err.push('promessa: '+e.reason));['warn'].forEach(k=>{const o=console[k];console[k]=(...a)=>{if(a[0]==='movimento:')__err.push('movimento: '+a[1]);o.apply(console,a);};});
    try{localStorage.setItem('zt_privacy_ok','x');localStorage.setItem('zt_installa_visto','1');}catch(e){}</script>`;
  const coda = prova ? `<script>addEventListener('load',()=>(${giro})(matchMedia('(prefers-reduced-motion: reduce)').matches).catch(e=>[['la prova arriva in fondo',false,e.stack]]).then(r=>fetch('/esito'+location.search,{method:'POST',body:JSON.stringify(r)})));</script>` : '';
  return fs.readFileSync(path.join(REPO, 'zona-tracker.html'), 'utf8').replace('<head>', () => '<head>' + testa)
    .replace(/<script src="https:\/\/cdn\.jsdelivr[^"]*"><\/script>/, () => `<script>${finto};window.supabase={createClient:()=>makeSupaMock(${JSON.stringify(tabelle)})};</script>`)
    .replace(/<\/body>(?![\s\S]*<\/body>)/, () => coda + '</body>');
}
const arrivati = {};   // chi aspetta l'esito della pagina: il tempo qui è quello vero, il tempo finto di Chrome non fa scorrere le animazioni
const server = http.createServer((req, res) => {
  if(req.url.startsWith('/esito')){ let t = ''; req.on('data', x => { t += x; }).on('end', () => { res.end(); const r = arrivati[req.url.split('=')[1]]; if(r) r(JSON.parse(t)); }); return; }
  const u = decodeURIComponent(req.url.split('?')[0]), f = path.join(REPO, u);
  if(u === '/' || u === '/prova'){ res.writeHead(200, { 'Content-Type': TIPI['.html'] }); return res.end(pagina(u === '/prova')); }
  if(!/^\/(app|shared)\//.test(u) || !f.startsWith(REPO) || !fs.existsSync(f)){ res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPI[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
});
server.listen(Number(process.env.SERVI) || 0, '127.0.0.1', async () => {
  const base = 'http://127.0.0.1:' + server.address().port;
  if(process.env.SERVI){ console.log(base); return; }
  if(!fs.existsSync(CHROME)){ console.log('  KO  Chrome non trovato: ' + CHROME); process.exit(1); }
  let ko = 0;
  // i tre giri insieme: ognuno col suo Chrome
  const giri = [['iPhone', '390,844', []], ['Mac', '1440,900', []], ['Riduci movimento', '390,844', ['--force-prefers-reduced-motion']]];
  const esitoDi = async ([nome, larga, altro], n) => {
    const profilo = fs.mkdtempSync(path.join(os.tmpdir(), 'zt-movimento-'));
    const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--remote-debugging-port=0', '--user-data-dir=' + profilo, '--window-size=' + larga, ...altro, base + '/prova?n=' + n], { stdio: 'ignore', detached: true });
    const esiti = await new Promise(r => { arrivati[n] = r; setTimeout(() => r([['la pagina risponde entro 60 secondi', false, '']]), 60000).unref(); });
    try { process.kill(-chrome.pid); } catch(e){}
    await new Promise(r => setTimeout(r, 300)); try { fs.rmSync(profilo, { recursive: true, force: true }); } catch(e){}
    return esiti;
  };
  const tutti = await Promise.all(giri.map(esitoDi));
  tutti.forEach((esiti, i) => { console.log('\n' + giri[i][0]); esiti.forEach(([n, v, d]) => { if(!v) ko++; console.log((v ? '  OK  ' : '  KO  ') + n + (v ? '' : '  ' + d)); }); });
  server.close(); console.log(ko ? `\n${ko} KO` : '\ntutto OK'); process.exit(ko ? 1 : 0);
});
