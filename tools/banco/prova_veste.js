// La veste nuova, Giro 1 (Passo 0, scelte di Ignazio del 29/10/2026): l'interruttore html.v5.
// Spento (il default) la pagina non ha la classe e l'aspetto è quello di prima (lo misura prova_stile.js in Chrome, pixel per pixel);
// acceso con ?v5=1 (l'interruttore delle Impostazioni è uscito il 30 ottobre 2026, giro 2), la classe c'è, resta sul telefono (zt_v5) e in Chrome vero la barra sta in basso,
// la testata della Home è del colore della zona Home, i riquadri di Nutrition, Training e Body dei loro colori e i campi a 16 px.
//   node tools/banco/prova_veste.js
//   FOTO=/una/cartella node tools/banco/prova_veste.js     # tiene le foto della Home a 390 px, spenta e accesa
process.env.TZ = 'Europe/Rome';
const fs = require('fs'), path = require('path'), os = require('os');
const { execFile } = require('child_process');
const { boot } = require('./banco');
const REPO = path.join(__dirname, '..', '..');
const U = 'u1', OGGI = '2026-10-04';
let ko = 0;
const atteso = (nome, got, exp) => {
  const ok = JSON.stringify(got) === JSON.stringify(exp);
  if(!ok) ko++;
  console.log((ok ? '  OK  ' : '  KO  ') + nome.padEnd(84), JSON.stringify(got), ok ? '' : '≠ atteso ' + JSON.stringify(exp));
};
const attendi = (ms) => new Promise(r => setTimeout(r, ms));
const add = (k, d) => { const x = new Date(k + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
const base = { uso:'principale', luogo:'casa', attrezzo:'elastico', livello:'intermedio', muscoli:'', setup:'', esecuzione:'', errori:'', zone_rischio:'' };
const catalogo = [['EX001','Panca elastico','spinta orizzontale'], ['EX020','Rematore elastico','tirata orizzontale'], ['EX040','Squat elastico','dominante ginocchia'],
  ['EX050','Stacco rumeno elastico','dominante anca']].map(([codice, nome, pattern]) => ({ ...base, codice, nome, pattern, gruppo_target:'' }));
const ex = (codice) => ({ codice, name: catalogo.find(c => c.codice === codice).nome, sets:3, reps:'8-12' });
// scenario: 'base' (pesata oggi, dentro l'obiettivo) · 'su' (oltre l'obiettivo, peso che sale via dall'obiettivo, niente pesata oggi)
// · 'giu' (peso che scende verso l'obiettivo, niente pesata oggi)
function tabelle(scenario = 'base'){
  const meals = [], pesi = [];
  for(let d = 0; d < 14; d++){
    const k = add(OGGI, -d);
    const tanto = scenario === 'su' && d === 0;
    meals.push({ id:'m' + d, user_id:U, date:k, slot:'pranzo', time:'13:00', kcal: tanto ? 3100 : 650, protein: tanto ? 240 : 42, carbs: tanto ? 330 : 70, fat: tanto ? 110 : 20, description:'Riso e pollo', notes:'' });
    if(scenario === 'base' && d % 2 === 0) pesi.push({ id:'p' + d, user_id:U, date:k, weight_kg: +(74 - d * 0.05).toFixed(2), created_at:k + 'T07:30:00Z' });
  }
  if(scenario !== 'base') [[1, scenario === 'su' ? 74.6 : 73.4], [3, 74.0]].forEach(([d, kg]) => pesi.push({ id:'p' + d, user_id:U, date:add(OGGI, -d), weight_kg:kg, created_at:add(OGGI, -d) + 'T07:30:00Z' }));
  return {
    profiles:[{ id:U, first_name:'Ignazio', m2_skipped:true, sesso:'M', eta:45, altezza_cm:178, weight_kg:74, goal_weight_kg:70, obiettivo:'ricomposizione',
      target_kcal:2300, target_protein:170, target_carbs:220, target_fat:75, giorni_allenamento:4, tipo_allenamento:'casa', attrezzatura:['elastico'],
      train_start_date:'2026-09-21', usa_training:true, created_at:'2026-05-01T08:00:00Z' }],
    meals, meal_items:[], weight_logs:pesi, supplements_log:[], fasting_days:[], daily_log: scenario === 'giu' ? [{ id:'d0', user_id:U, date:OGGI, sleep_hours:7, energy:4, stress:2 }] : [], app_errors:[], supplements:[], nutrilite_catalog:[],
    esercizi_catalog:catalogo, schede_utente:[{ id:'sc1', user_id:U, attiva:true, blocco_n:1, scheda:{ obiettivo:'ricomposizione', sessioni:[
      { id:'upperA', name:'Upper A', type:'Forza', rir:2, warmup:[], exercises:['EX001','EX020'].map(ex) },
      { id:'lowerA', name:'Lower A', type:'Forza', rir:2, warmup:[], exercises:['EX040','EX050'].map(ex) }] } }],
    workouts:[], training_logs:[], training_notes:[], body_logs:[], body_measurements:[], body_checks:[], blood_tests:[], body_check_ai:[],
    weekly_pictures:[], coach_proposals:[], weekly_plans:[], weekly_plan_meals:[],
  };
}
async function apri(opts){
  const t = tabelle(opts.scenario); t.__sessione = { user:{ id:U, email:'ignazio.f@me.com' } };
  if(opts.logs) t.training_logs.push(...opts.logs);   // serie di una seduta passata (giro 2: «Come l'ultima volta»)
  if(opts.proposte) t.coach_proposals = opts.proposte;   // proposte di Pirsi in attesa (giro 2: una riga per proposta)
  const b = boot(t, { now:OGGI + 'T18:00:00', ...opts, locale:{ zt_privacy_ok:'x', zt_installa_visto:'1', ...(opts.locale || {}) } });
  await b.avviato;
  for(let i = 0; i < 500 && !b.win.document.getElementById('app').classList.contains('visible'); i++) await attendi(10);
  await attendi(200);
  // come su un telefono: la barra che l'app sceglie per gli schermi stretti (updateNavVisibility)
  Object.defineProperty(b.win, 'innerWidth', { value:390, configurable:true }); b.win.updateNavVisibility();
  b.win.showPage('home'); await attendi(150); b.win.renderHomeV2();
  return b;
}
// tre proposte vere di Pirsi, scritte dalle sue regole (come in prova_pirsi_card): stallo del peso, RIR troppo basso, check vecchio
const WS = add(OGGI, -13);   // la settimana appena chiusa (lunedì 21 settembre): quella di cui l'app genera le proposte, così non ne aggiunge
const proposteDiPirsi = (() => {
  const R = require(path.join(REPO, 'shared', 'coach_rules.js'));
  const q = (k, w, o = {}) => ({ weight:{ weight_avg:w, weight_last:w, weight_n:4 }, nutrition:{ kcal_avg:2300, protein_avg:170, days_logged:7, logged_dates:[0, 1, 2, 3, 4, 5, 6].map(i => add(add(WS, -7 * k), i)), adherence_kcal:0.86, days_partial:0, partial:false },
    training:{ sessions_planned:4, sessions_done:4, block_week:3, is_deload:false, avg_rir:1.5, injury_days:0, injury_active:false, ...(o.training || {}) },
    body:{ days_since_check:o.check || 20 }, blood:{ test_count:1, days_since_test:30 }, meta:{ version:2, week_start:add(WS, -7 * k) } });
  const profilo = { obiettivo:'dimagrimento', goal_weight_kg:68, target_kcal:2324, target_protein:198, target_carbs:221, target_fat:72, giorni_allenamento:4 };
  const stallo = [75.0, 75.1, 75.0, 75.1, 75.0];
  const tre = R.buildProposals(q(0, stallo[0], { training:{ avg_rir:0.3, sessions_done:3 }, check:50 }), stallo.slice(1).map((w, k) => q(k + 1, w, { training:{ avg_rir:0.4, sessions_done:3 } })), profilo);
  return tre.map((p, i) => ({ id:'cp' + i, user_id:U, week_start:WS, kind:p.kind, title:p.title, reason:p.reason, evidence:p.evidence, change:p.change, status:'pending', created_at:WS + 'T04:00:05Z' }));
})();
const classe = (b) => b.win.document.documentElement.classList.contains('v5');
const chiave = (b) => b.win.localStorage.getItem('zt_v5');
// la pagina com'è, senza codice, con lo stile vero accanto: è lei che Chrome misura e fotografa
function fotografa(win){
  const doc = win.document.cloneNode(true);
  doc.querySelectorAll('script').forEach(s => s.remove());
  doc.querySelectorAll('link[rel=stylesheet]').forEach(l => { if(/stile\.css/.test(l.getAttribute('href') || '')) l.setAttribute('href', 'stile.css'); });
  doc.querySelectorAll('style').forEach(s => { if(s.textContent.includes('--font-sans')) s.replaceWith(Object.assign(doc.createElement('link'), { rel:'stylesheet', href:'stile.css' })); });
  return '<!doctype html>\n' + doc.documentElement.outerHTML;
}

(async () => {
  // ── 1. l'interruttore ──
  { const b = await apri({});
    atteso('spenta solo se il telefono lo ricorda (zt_v5 = 0, messo dal banco)', [classe(b), chiave(b)], [false, '0']);
    b.win.openSettingsModal(); b.win.setVai('crediti');
    const d = b.win.document;
    atteso('giro 2: in Impostazioni niente interruttore «Veste nuova» e niente pagina Crediti (setVai(\'crediti\') torna all\'elenco)',
      [!!d.getElementById('set-veste'), !!d.querySelector('.set-voce[data-voce="crediti"]'), !!d.querySelector('.set-pagina[data-pagina="crediti"]'), !!d.querySelector('.settings-credits'), typeof b.win.vesteNuova, b.win.eval('ST').setPagina],
      [false, false, false, false, 'undefined', 'elenco']);
    b.win.setVai('obiettivo');
    const riga = d.querySelector('.set-peso-riga');
    atteso('veste spenta: il campo «Peso di oggi» spento c\'è, la riga nuova sta nascosta (hidden)', [!d.getElementById('set-weight-campo').hidden, d.getElementById('set-weight').disabled, riga.hidden, [...riga.children].map(e => e.textContent.replace(/\s+/g, ' ').trim())], [true, true, true, ['Peso di oggiSi cambia da «Pesati ora»', '74,0 kg', '›']]);
    b.win.close(); }
  { const b = await apri({ locale:{ zt_v5:'1' } });
    atteso('accesa per tutti: senza lo spegnimento parte accesa (anche col vecchio zt_v5 = 1)', classe(b), true);
    b.win.close(); }
  { const b = await apri({ url:'https://ignaziof321621.github.io/benessere-forma/zona-tracker.html?test=0&v5=1&da=link#sezione' });
    atteso('?v5=1 la accende (toglie lo spegnimento)', [classe(b), chiave(b)], [true, null]);
    atteso('letto, ?v5 esce dall\'indirizzo e gli altri parametri e il # restano', [b.win.location.search, b.win.location.hash], ['?test=0&da=link', '#sezione']);
    b.win.close(); }
  { const b = await apri({ url:'https://ignaziof321621.github.io/benessere-forma/zona-tracker.html?v5=0', locale:{ zt_v5:'1' } });
    atteso('?v5=0 la spegne e lo ricorda', [classe(b), chiave(b)], [false, '0']);
    b.win.close(); }

  // ── 2. in Chrome vero, la Home a 390 px: spenta e accesa ──
  const CHROME = process.env.CHROME || process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if(!fs.existsSync(CHROME)){ atteso('Chrome trovato', false, true); console.log(`\n${ko} KO`); process.exit(1); }
  const radice = fs.mkdtempSync(path.join(os.tmpdir(), 'zt-veste-'));
  fs.copyFileSync(path.join(REPO, 'app', 'stile.css'), path.join(radice, 'stile.css'));
  // la pagina disegnata dal banco; per 'su' e 'giu' anche il pasto suggerito dal piano («Registra») e «Ultimo pasto N h fa»:
  // la Home li prende dal Piano e dall'ora, qui si danno già pronti (cambia solo cosa c'è da disegnare, non come)
  const pagine = {};
  for(const sc of ['base', 'su', 'giu']){
    const b = await apri({ scenario:sc, proposte: sc === 'base' ? proposteDiPirsi : undefined });
    if(sc === 'base') pagine.spenta = fotografa(b.win);
    if(sc === 'giu') b.win.eval('ST').comeStaiAperta = OGGI;   // Come stai compilato e ancora aperto: c'è «Fatto»
    if(sc !== 'base'){ b.win._nutrProssimoDalPiano = () => ({ slot:'cena', piatto:'Salmone e patate', descrizione:'Salmone e patate' }); b.win._nutrOreDallUltimo = () => 5; }
    // accesa: la classe come la mette lo script in testa, poi la Home ridisegnata (la settimana a righe la disegna home.js)
    b.win.document.documentElement.classList.add('v5'); b.win.renderHomeV2();
    if(sc === 'base'){   // giro 2, Pirsi a righe: una aperta alla volta, il tocco apre l'altra e chiude la prima, il tocco sull'aperta chiude tutto
      const D = b.win.document, ST2 = b.win.eval('ST');
      const aperte = () => [...D.querySelectorAll('.cp-item.cp5-aperta')].map(e => e.dataset.cp);
      const ids = [...D.querySelectorAll('.cp-item')].map(e => e.dataset.cp);
      atteso('Pirsi a veste accesa: tre proposte, tre righe, aperta la prima', [ids.length, aperte(), D.querySelectorAll('.cp5-riga').length, D.querySelectorAll('.cp5-corpo .cp-actions button').length], [3, [ids[0]], 3, 2]);
      D.querySelector(`.cp-item[data-cp="${ids[1]}"] .cp5-riga`).click(); b.win.renderHomeV2();
      atteso('tocco sulla seconda: si apre lei, la prima si chiude', [aperte(), D.querySelector(`.cp-item[data-cp="${ids[1]}"] .cp5-riga`).getAttribute('aria-expanded')], [[ids[1]], 'true']);
      D.querySelector(`.cp-item[data-cp="${ids[1]}"] .cp5-riga`).click(); b.win.renderHomeV2();
      atteso('tocco sull\'aperta: tutte chiuse, i tasti Accetto e Non ora spariscono', [aperte(), D.querySelectorAll('.cp-actions').length], [[], 0]);
      ST2.cpAperta = ids[0]; ST2.coachProposals = ST2.coachProposals.filter(p => p.id !== ids[0]); b.win.renderHomeV2();
      atteso('la proposta aperta decisa (sparisce): si apre la prima rimasta, il titolo dice 2', [aperte(), D.querySelector('.cp-title-main').textContent], [[ids[1]], 'Pirsi propone · 2']);
      ST2.coachProposals = proposteDiPirsi.map(p => ({ ...p })); ST2.cpAperta = undefined; b.win.renderHomeV2();
    }
    pagine[sc] = fotografa(b.win);
    if(sc === 'base'){   // lo stesso giorno, con la seduta proposta «riposo»: l'anello dentro grigio pieno
      const hd = b.win.eval('ST').trainHomeData;
      if(hd){ const prima = { ...hd }; Object.assign(hd, { nextSession:'rest', notStarted:false, inProgress:false, doneToday:false }); b.win.renderHomeV2(); pagine.riposo = fotografa(b.win); Object.assign(hd, prima); }
    }
    b.win.close();
  }
  // contrasto WCAG di ogni testo dei tre riquadri pieni, col fondo vero (il primo antenato con un fondo non trasparente)
  const MISURA = `<script>addEventListener('load',()=>setTimeout(()=>{const g=(s,p)=>{const e=document.querySelector(s);return e?getComputedStyle(e)[p]:null;};
const rgb=c=>{const m=c.match(/rgba?\\(([^)]+)\\)/);if(!m)return null;const v=m[1].split(',').map(Number);return {r:v[0],g:v[1],b:v[2],a:v.length>3?v[3]:1};};
const lum=c=>{const f=x=>{x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4);};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b);};
const fondo=e=>{let bg={r:255,g:255,b:255,a:0},x=e;while(x){const c=rgb(getComputedStyle(x).backgroundColor);if(c&&c.a>0.5)return c;x=x.parentElement;}return {r:245,g:243,b:238,a:1};};
// il colore come arriva all'occhio: la sua trasparenza per l'opacità dell'elemento e di tutti gli antenati, mescolato col fondo
const opac=e=>{let o=1,x=e;while(x){o*=parseFloat(getComputedStyle(x).opacity);x=x.parentElement;}return o;};
const contrasto=e=>{const c=rgb(getComputedStyle(e).color),f=fondo(e),al=c.a*opac(e),m={r:c.r*al+f.r*(1-al),g:c.g*al+f.g*(1-al),b:c.b*al+f.b*(1-al)};const a=lum(m),b=lum(f);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);};
const W='.home-v2-card[onclick*="showPage(\\'oggi\\')"],#home-card-training,.home-v2-card[onclick*="showPage(\\'body\\')"]';
const testi=[...document.querySelectorAll(W+',.home-v2-header')].flatMap(c=>[...c.querySelectorAll('*')]).filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&e.offsetParent!==null);
const tutti=testi.map(e=>({t:e.textContent.trim().slice(0,30),c:Math.round(contrasto(e)*100)/100}));
const di=s=>{const e=document.querySelector(s);return e&&e.offsetParent!==null?Math.round(contrasto(e)*100)/100:null;};
const r={barra:g('#bottom-nav','display'),nav:g('#nav','display'),testa:g('.home-v2-header','backgroundColor'),nutr:g('.home-v2-card[onclick*="showPage(\\'oggi\\')"]','backgroundColor'),
train:g('#home-card-training','backgroundColor'),body:g('.home-v2-card[onclick*="showPage(\\'body\\')"]','backgroundColor'),
voce:g('#bottom-nav .nav-btn.active','color'),spenta:g('#bottom-nav .nav-btn:not(.active)','color'),insetto:g('#segnala','bottom'),
campi:[...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=hidden]),select,textarea')].map(e=>parseFloat(getComputedStyle(e).fontSize)).filter(x=>x<16).length,
trainW:(document.querySelector('#home-card-training')||{}).offsetWidth||0,riga:(document.querySelector('.home-v2-wrap')||{}).offsetWidth||0,largo:document.documentElement.scrollWidth,finestra:window.innerWidth,
testi:tutti.length,peggiori:tutti.filter(x=>x.c<4.5),pesata:di('.home-v2-body-pesata'),registra:di('.home-v2-nutr-btn'),oltre:di('.home-v2-donut-num[style*="B45309"]'),
macroOltre:document.querySelectorAll('.home-v2-macro-value[style*="B45309"]').length,macroOltreC:di('.home-v2-macro-value[style*="B45309"]'),delta:di('.home-v2-body-delta'),
deltaColore:g('.home-v2-body-delta','color'),
ordine:(()=>{const tutti=[...document.querySelectorAll('*')];return ['.home-v2-header','.w5-anelli','.w5-settimana','.w5-cerchi','.home-v2-action','.w5-gruppo','.cs-card','.cp-card'].map(x=>{const e=document.querySelector(x);return e?tutti.indexOf(e):null;});})(),
sez5:[...document.querySelectorAll('.sez5 > span:first-child')].map(e=>e.textContent.trim()),
valori:[...document.querySelectorAll('.w5-valore')].map(e=>e.textContent.replace(/\\s+/g,' ').trim()),kcalColore:g('.w5-valore b','color'),
archi:[...document.querySelectorAll('.w5-anelli .w5-arco')].map(e=>e.getAttribute('class').replace('w5-arco ','')),
barre:document.querySelectorAll('.w5-barra').length,esclamativi:document.querySelectorAll('.w5-barra em').length,parola:(document.querySelector('.w5-parola b')||{}).textContent||null,
cerchi:[...document.querySelectorAll('.w5-cerchio b')].map(e=>e.textContent.trim()),
testiW:[...document.querySelectorAll('.w5-card,.w5-gruppo')].flatMap(c=>[...c.querySelectorAll('*')]).filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&e.offsetParent!==null&&!/^[\\p{Extended_Pictographic}\\uFE0F\\s]+$/u.test(e.textContent)).map(e=>({t:e.textContent.trim().slice(0,24),c:Math.round(contrasto(e)*100)/100})).filter(x=>x.c<4.5),
tastiW:[...document.querySelectorAll('.w5-card button,.w5-gruppo button')].filter(e=>e.offsetParent!==null).map(e=>({t:e.textContent.trim().slice(0,20),h:Math.round(e.getBoundingClientRect().height)})).filter(x=>x.h<44),
pesataW:(()=>{const e=[...document.querySelectorAll('.w5-azione')].find(x=>/Pesata/.test(x.textContent));return e?{c:Math.round(contrasto(e)*100)/100,h:Math.round(e.getBoundingClientRect().height)}:null;})(),
registraW:di('.w5-card .home-v2-nutr-btn'),avvisoW:di('.w5-card .home-v2-nutr-avviso'),
testaAzione:g('.home-v2-action-head','display'),
dafare:[...document.querySelectorAll('.home-v2-dafare-voce')].map(e=>({t:e.firstElementChild.textContent.trim().slice(0,30),h:Math.round(e.getBoundingClientRect().height),pt:!!e.querySelector('.home-v2-dafare-pt')})),
bodyTesto:(document.querySelector('.w5-riga .w5-riga-testo')||{}).textContent||null,
cp5:{righe:document.querySelectorAll('.cp-item').length,aperte:document.querySelectorAll('.cp5-aperta').length,testa:(document.querySelector('.cp-title-main')||{}).textContent||null,velo:g('.cp5-aperta','backgroundColor'),
tasti:[...document.querySelectorAll('.cp-card button')].filter(e=>e.offsetParent!==null).map(e=>({t:e.textContent.trim().slice(0,20),h:Math.round(e.getBoundingClientRect().height)})).filter(x=>x.h<44),
testi:[...document.querySelectorAll('.cp-card *')].filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&e.offsetParent!==null).map(e=>({t:e.textContent.trim().slice(0,24),c:Math.round(contrasto(e)*100)/100})).filter(x=>x.c<4.5),
areaH:(()=>{const e=document.querySelector('.cp5-area');return e?Math.round(parseFloat(getComputedStyle(e).fontSize)):null;})()},
fatto:(()=>{const e=[...document.querySelectorAll('.cs-link')].find(x=>/Fatto/.test(x.textContent));return e?Math.round(e.getBoundingClientRect().height):null;})(),
wp5:document.querySelectorAll('.wp5-riga').length,freccia:di('.wp5-freccia'),wpVecchia:!!document.querySelector('.wp-hero-card'),
etichette:[...document.querySelectorAll('.sez5 span,.cp-head > *,.wp5-sez,.wp5-sez span')].map(e=>({t:e.textContent.trim().slice(0,24),c:Math.round(contrasto(e)*100)/100})),
righe5:[...document.querySelectorAll('.wp5-riga *:not(.wp5-freccia)')].filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())).map(e=>({t:e.textContent.trim().slice(0,24),c:Math.round(contrasto(e)*100)/100})),avviso:di('.home-v2-nutr-avviso'),oltreColore:g('.home-v2-donut-num','color'),anello:g('.home-v2-donut-svg circle + circle','strokeDasharray')};
document.documentElement.setAttribute('data-misura',JSON.stringify(r));},300));</script>`;
  const scrivi = (nome, html, v5) => {
    let h = html.replace('</body>', MISURA + '</body>');
    if(v5) h = h.replace(/<html([^>]*)>/, (m, a) => /class="/.test(a) ? m.replace('class="', 'class="v5 ') : `<html${a} class="v5">`);
    fs.writeFileSync(path.join(radice, nome + '.html'), h);
    // a 390 px dentro un riquadro: Chrome senza testa non scende sotto i 500 px di finestra
    fs.writeFileSync(path.join(radice, '_' + nome + '.html'), `<!doctype html><body style="margin:0"><iframe src="${nome}.html" style="border:0;width:390px;height:2400px"></iframe>`);
  };
  scrivi('spenta', pagine.spenta, false); scrivi('accesa', pagine.base, false); scrivi('accesa_su', pagine.su, false); scrivi('accesa_giu', pagine.giu, false); if(pagine.riposo) scrivi('accesa_riposo', pagine.riposo, false);
  const chrome = (args) => new Promise(ok => execFile(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--virtual-time-budget=6000', ...args],
    { maxBuffer: 64 * 1024 * 1024, timeout: 90000 }, (err, out) => ok(String(out || ''))));
  const misura = async (nome) => {
    const m = (await chrome(['--window-size=390,2400', '--dump-dom', 'file://' + path.join(radice, nome + '.html')])).match(/data-misura="([^"]*)"/);
    return m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')) : null;
  };
  try {
    const s = await misura('spenta'), a = await misura('accesa'), su = await misura('accesa_su'), giu = await misura('accesa_giu'), rip = pagine.riposo ? await misura('accesa_riposo') : null;
    atteso('Chrome ha risposto per le quattro pagine', [!!s, !!a, !!su, !!giu], [true, true, true, true]);
    if(s && a && su && giu){
      atteso('spenta: niente testata colorata (la Home di prima)', s.testa, 'rgba(0, 0, 0, 0)');
      atteso('accesa: la barra in basso c\'è, quella in alto no', [a.barra, a.nav], ['flex', 'none']);
      atteso('accesa: testata della zona Home (--z-home #2A7A6F)', a.testa, 'rgb(42, 122, 111)');
      atteso('widget: i tre anelli del giorno, con le kcal e le proteine già mangiate', [a.archi.includes('w5-kcal'), a.archi.includes('w5-prot'), a.valori.length], [true, true, 3]);
      atteso('accesa: voce aperta della barra nello scuro di Home, le altre in --t2', [a.voce, a.spenta], ['rgb(31, 92, 83)', 'rgb(85, 80, 71)']);
      atteso('accesa: nessuno scorrimento in orizzontale', a.largo <= a.finestra, true);
      atteso(`accesa: nessun campo sotto i 16 px (spenta: ${s.campi})`, a.campi, 0);
      atteso('accesa: l\'insetto del feedback sopra la barra (72 px dal fondo)', a.insetto, '72px');
      for(const [nome, m] of [['dentro l\'obiettivo', a], ['oltre l\'obiettivo, peso su', su], ['peso giù', giu]]){
        atteso(`widget, ${nome}: ogni testo dei widget e della riga Body almeno 4,5:1`, m.testiW, []);
        atteso(`widget, ${nome}: ogni tasto dei widget alto almeno 44 px`, m.tastiW, []);
      }
      atteso('widget: la settimana ha 7 barre e la parola della media', [a.barre, ['In linea', 'Sopra', 'Sotto'].includes(a.parola)], [7, true]);
      atteso('widget: il «!» sui giorni finiti sotto il 75% (da lunedì a sabato a 650 kcal su 2.300)', a.esclamativi, 6);
      atteso('widget: quattro cerchi (allenamenti, pesate, giorni in obiettivo, integratori)', a.cerchi.length, 4);
      atteso('widget, oltre l\'obiettivo: il numero delle kcal nel colore «oltre», e la parola «oltre»', [su.kcalColore, /oltre/.test(su.valori[0])], ['rgb(180, 83, 9)', true]);
      atteso('widget, dentro l\'obiettivo: il numero delle kcal nell\'ambra della zona', a.kcalColore, 'rgb(163, 95, 0)');
      atteso('widget: senza pesata di oggi c\'è «+ Pesata di oggi», leggibile e alto almeno 44 px', su.pesataW && [su.pesataW.c >= 4.5, su.pesataW.h >= 44], [true, true]);
      atteso('widget: il pasto dal piano («Registra») resta, leggibile', su.registraW >= 4.5, true);
      atteso('widget: «Ultimo pasto N h fa» resta, leggibile', su.avvisoW >= 4.5, true);
      atteso('peso che sale via dall\'obiettivo: rosso (--err), leggibile', [su.deltaColore, su.delta >= 4.5], ['rgb(184, 76, 42)', true]);
      atteso('peso che scende verso l\'obiettivo: verde (--acc), leggibile', [giu.deltaColore, giu.delta >= 4.5], ['rgb(42, 122, 111)', true]);
      atteso('widget, giorno di riposo: l\'anello dentro grigio pieno e la parola «riposo»', rip && [rip.archi.includes('w5-riposo'), rip.valori.some(v => /riposo/.test(v))], [true, true]);
      const crescente = (v) => v.every(x => x != null) && v.every((x, i) => !i || x > v[i - 1]);
      atteso('widget, ordine nel DOM: testata · anelli · settimana · cerchi · Adesso · Body · Come stai · Pirsi', crescente(a.ordine), true);
      atteso('spenta: l\'ordine di prima (Come stai prima della prossima azione), niente widget', [s.ordine[6] < s.ordine[4], s.ordine[1], s.barre], [true, null, 0]);
      atteso('accesa: i titoli di sezione scritti nell\'HTML', a.sez5, ['Oggi', 'La tua settimana', 'I tuoi obiettivi della settimana', 'Adesso', 'Body', 'Come stai oggi']);
      atteso('accesa: «PROSSIMA AZIONE» dentro il riquadro non c\'è più (non si legge due volte)', a.testaAzione, 'none');
      atteso(`accesa: ogni pezzo dei titoli di sezione (${a.etichette.length}, anche le date e l'ora) almeno 4,5:1`, a.etichette.filter(x => x.c < 4.5), []);
      atteso('giro 1, Come stai compilato: «Fatto» alto almeno 44 px', giu.fatto >= 44, true);
      // giro 2 (30 ottobre 2026): il check fisico in Adesso come riga «da fare» col puntino del Body, la riga Body col peso e basta
      atteso('giro 2, accesa: «Primo check fisico da fare» è una riga da fare in Adesso, col puntino, alta almeno 44 px', a.dafare.filter(x => /check/.test(x.t)).map(x => [x.t, x.pt, x.h >= 44]), [['Primo check fisico da fare', true, true]]);
      atteso('giro 2, accesa: la riga Body dice solo «Peso»', a.bodyTesto, 'Peso');
      atteso('giro 2, spenta: nessuna riga del check in più (la Home di prima)', s.dafare.filter(x => /check/.test(x.t)), []);
      // giro 2: Pirsi a righe, una aperta sul velo della zona Home, tutto leggibile e toccabile
      atteso('giro 2, accesa: Pirsi, tre righe e una aperta, titolo col numero, velo della zona Home (#E6F4F2)', [a.cp5.righe, a.cp5.aperte, a.cp5.testa, a.cp5.velo], [3, 1, 'Pirsi propone · 3', 'rgb(230, 244, 242)']);
      atteso('giro 2, accesa: ogni testo della card di Pirsi almeno 4,5:1', a.cp5.testi, []);
      atteso('giro 2, accesa: ogni tasto della card di Pirsi (righe, Perché?, Accetto, Non ora) alto almeno 44 px', a.cp5.tasti, []);
      atteso('giro 2, spenta: la card di Pirsi di prima, tre proposte aperte, nessuna riga', [s.cp5.righe, s.cp5.aperte, s.cp5.testa], [3, 0, 'Pirsi propone']);
    }
    if(process.env.FOTO){
      fs.mkdirSync(process.env.FOTO, { recursive:true });
      for(const n of ['spenta', 'accesa', 'accesa_su', 'accesa_giu', 'accesa_riposo']){
        const f = path.join(process.env.FOTO, `home_${n}_390.png`);
        await chrome(['--window-size=600,2400', '--screenshot=' + f, 'file://' + path.join(radice, '_' + n + '.html')]);
        console.log('  foto  ' + f);
      }
    }
  } finally { fs.rmSync(radice, { recursive:true, force:true }); }

  // ── 3. Giro 1 del Training, la Seduta: elenco, serie in corso, recupero con il registro (veste accesa) e la seduta a veste spenta ──
  const radiceT = fs.mkdtempSync(path.join(os.tmpdir(), 'zt-veste-t-'));
  fs.copyFileSync(path.join(REPO, 'app', 'stile.css'), path.join(radiceT, 'stile.css'));
  const momenti = {}, unita = {};
  // l'ultima volta (due giorni fa) Panca elastico: 40 lbs × 10 RIR 2, poi 40 × 9 RIR 1 → oggi si riparte dalla più forte, uguale
  const logs = [{ id:'t1', user_id:U, session_id:'upperA', date:add(OGGI, -2), exercise_name:'Panca elastico', exercise_code:'EX001', set_number:1, reps:10, resistance:'40', rir_actual:2 },
    { id:'t2', user_id:U, session_id:'upperA', date:add(OGGI, -2), exercise_name:'Panca elastico', exercise_code:'EX001', set_number:2, reps:9, resistance:'40', rir_actual:1 }];
  for(const v5 of [false, true]){
    const b = await apri({ locale: v5 ? { zt_v5:'1' } : {}, logs });
    const W = b.win, ST = W.eval('ST');
    W.callAI = async () => ''; W.cuePer = async () => '';
    ST.trainTab = 'piano'; W.showPage('training'); await attendi(200);
    ST.trainAnticipato = 'upperA'; W.openTrainingSession('upperA'); await attendi(500);
    momenti[v5 ? 'seduta' : 'seduta_spenta'] = fotografa(W);
    if(v5){
      // giro 2: il ⋯ apre le tre voci; il foglio dell'esercizio ha la frase sui carichi indicativi
      ST.ex5Menu = 'Rematore elastico'; W.renderTraining(); await attendi(100);
      momenti.seduta_menu = fotografa(W);
      ST.ex5Menu = null;
      ST.exerciseAIOpen = { exName:'Panca elastico', sessionId:'upperA', setup:[], execution:[], commonErrors:[], muscles:[], content:'', loading:false, executionLoading:false }; W.renderTraining(); await attendi(100);
      unita.foglio = (W.document.querySelector('.ex5-nota-carico') || {}).textContent || null;
      ST.exerciseAIOpen = null; W.renderTraining(); await attendi(100);
      // la riga dei numeri, caso per caso (la regola che scrive, non quella che decide: i numeri qui sono dati)
      const ex = W.findExercise('Panca elastico', 'upperA'), last = { resistance:'40', reps:10, rir_actual:2 };
      const riga = (o, l, pullUp) => W._rigaNumeriTesto(o, l, ex, !!pullUp);
      unita.uguale = riga({ resistance:40, reps:10 }, last);
      unita.sale = riga({ resistance:45, reps:10 }, last);
      unita.scende = riga({ resistance:30, reps:8, nota:'scarico' }, last);
      unita.ripetizione = riga({ resistance:40, reps:11 }, last).testo;
      unita.banda = riga({ bandColor:'Nera', reps:8 }, { band_color:'Viola', reps:8, rir_actual:2 }, true).testo;
      unita.prima = riga(null, null).testo;
      unita.senzaObiettivo = riga(null, last).testo;
      W.openTrainExec('upperA', 'Panca elastico', 1); await attendi(300);
      momenti.serie = fotografa(W);
      // con la GIF (un pixel, ma c'è): la GIF grande e sotto la stessa riga dei numeri
      ST.exerciseGifCache.EX001 = ST.exerciseGifCache['Panca elastico'] = { status:'cached', url:'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACwAAAAAAQABAAACAkQBADs=' };
      W.renderTraining(); await attendi(200);
      momenti.serie_gif = fotografa(W);
      delete ST.exerciseGifCache.EX001; delete ST.exerciseGifCache['Panca elastico'];
      W.trainExecFinishSet(); await attendi(500);
      momenti.registro = fotografa(W);
    }
    W.close();
  }
  // contrasto (con l'opacità, sul fondo vero) di ogni testo delle testate blu e del registro; altezza dei tasti; ordine delle domande.
  // Fuori dal conto, come vuole la regola WCAG: i tasti spenti (disabled) e le emoji, che si disegnano con i loro colori e non con quello del testo
  const MISURA_T = `<script>addEventListener('load',()=>setTimeout(()=>{
const rgb=c=>{const m=c.match(/rgba?\\(([^)]+)\\)/);if(!m)return null;const v=m[1].split(',').map(Number);return {r:v[0],g:v[1],b:v[2],a:v.length>3?v[3]:1};};
const lum=c=>{const f=x=>{x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4);};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b);};
const fondo=e=>{let x=e;while(x){const c=rgb(getComputedStyle(x).backgroundColor);if(c&&c.a>0.5)return c;x=x.parentElement;}return {r:245,g:243,b:238,a:1};};
const opac=e=>{let o=1,x=e;while(x){o*=parseFloat(getComputedStyle(x).opacity);x=x.parentElement;}return o;};
const contrasto=e=>{const c=rgb(getComputedStyle(e).color),f=fondo(e),al=c.a*opac(e),m={r:c.r*al+f.r*(1-al),g:c.g*al+f.g*(1-al),b:c.b*al+f.b*(1-al)};const a=lum(m),b=lum(f);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);};
const vis=e=>e.offsetParent!==null||getComputedStyle(e).position==='fixed';
const testi=s=>[...document.querySelectorAll(s)].flatMap(c=>[c,...c.querySelectorAll('*')]).filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&vis(e)&&!e.closest('button:disabled')&&!/^[\\p{Extended_Pictographic}\\uFE0F\\s]+$/u.test(e.textContent)).map(e=>({t:e.textContent.trim().slice(0,24),c:Math.round(contrasto(e)*100)/100,k:(typeof e.className==='string'?e.className:'')||e.tagName}));
const alti=s=>[...document.querySelectorAll(s)].filter(vis).map(e=>({t:(e.getAttribute('aria-label')||e.textContent).trim().slice(0,20),h:Math.round(e.getBoundingClientRect().height)}));
const g=(s,p)=>{const e=document.querySelector(s);return e?getComputedStyle(e)[p]:null;};
const r={header:g('#header','display'),testa:g('.t5-testa','backgroundColor'),chipSeduta:document.querySelectorAll('.t5-testa :is(.t5-chip,.t5-tondo,.t5-dx,[onclick^="openSettingsModal"],[onclick^="openWeighInSheet"],[onclick^="logout"])').length,serieTesta:g('.train-exec-header','backgroundColor'),recupero:g('.rest-hero','backgroundColor'),
cronometro:document.querySelectorAll('#train-work-display').length,linguetteSopra:!!document.querySelector('.nutrition-subnav'),vecchioEsercizi:[...document.querySelectorAll('#page-training div')].some(d=>d.textContent.trim()==='ESERCIZI'),
sezioni:[...document.querySelectorAll('#page-training .sez5')].map(e=>e.textContent.trim()),
testi:testi('.t5-testa,.train-exec-header,.train-exec-ex-name,.train-exec-badges,.rest-hero,.tl5-registro,.t5-seduta .ex5-riga,.t5-seduta .ex5-menu,.att5-riga,.te5-numeri,.te5-senza-gif').filter(x=>x.c<4.5),
tasti:alti('.t5-testa button,.t5-seduta .ex-add-set-btn,.train-exec-back,.train-exec-finish-btn,.rest-hero-skip,.tl5-salva,.tl5-chiudi,.ex5-piu,.ex5-menu button,button.ex5-riga,.att5-inizia,.att5-testo').filter(x=>x.h<44),
nTasti:alti('.t5-testa button,.t5-seduta .ex-add-set-btn,.train-exec-back,.train-exec-finish-btn,.rest-hero-skip,.tl5-salva,.tl5-chiudi,.ex5-piu,.ex5-menu button,button.ex5-riga,.att5-inizia,.att5-testo').length,
righe:[...document.querySelectorAll('.t5-seduta .ex5-riga')].map(e=>e.textContent.trim()),rirPillole:document.querySelectorAll('#page-training .ex-rir-pill').length,
cambia:[...document.querySelectorAll('.ex-cambia-oggi')].filter(vis).length,inizia:[...document.querySelectorAll('#page-training .ex-add-set-btn')].map(e=>e.textContent.trim()),
prossimo:[...document.querySelectorAll('#page-training .exercise-card')].map(c=>c.classList.contains('ex5-prossimo')),piu:document.querySelectorAll('.ex5-piu').length,
attivazione:{righe:document.querySelectorAll('.att5-riga').length,voci:document.querySelectorAll('.att5-voce').length,tasti:[...document.querySelectorAll('.att5 button')].map(b=>b.textContent.trim().replace(/\\s+/g,' ').slice(0,20))},
menu:[...document.querySelectorAll('.ex5-menu button')].map(e=>e.textContent.trim()),
placeholder:!!document.querySelector('.train-exec-gif-placeholder'),badges:document.querySelectorAll('.train-exec-badge').length,eyebrow:((document.querySelector('.train-exec-eyebrow')||{}).textContent||'').trim().replace(/\\s+/g,' '),
numeri:(e=>e?[e.querySelector('b').textContent.trim(),((e.querySelector('span')||{}).textContent||'').trim(),e.classList.contains('te5-grande')]:null)(document.querySelector('.te5-numeri')),
senzaGif:((document.querySelector('.te5-senza-gif')||{}).textContent||'').trim()||null,gifAlta:(e=>e?Math.round(e.getBoundingClientRect().height):0)(document.querySelector('.train-exec-gif')),
aiuto:!!document.querySelector('.tl5-aiuto'),chiudi:((document.querySelector('.tl5-chiudi')||{}).textContent||'').trim()||null,
domande:[...document.querySelectorAll('.tl5-domanda')].map(e=>e.textContent.trim()),tendine:['tl-reps','tl-resist','tl-rir'].map(i=>!!document.getElementById(i))};
document.documentElement.setAttribute('data-misura',JSON.stringify(r));},300));</script>`;
  for(const [n, h] of Object.entries(momenti)){
    fs.writeFileSync(path.join(radiceT, n + '.html'), h.replace('</body>', MISURA_T + '</body>'));
    fs.writeFileSync(path.join(radiceT, '_' + n + '.html'), `<!doctype html><body style="margin:0"><iframe src="${n}.html" style="border:0;width:390px;height:${n.startsWith('seduta') ? 1750 : 844}px"></iframe>`);
  }
  const chromeT = (args) => new Promise(ok => execFile(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--virtual-time-budget=6000', ...args],
    { maxBuffer: 64 * 1024 * 1024, timeout: 90000 }, (err, out) => ok(String(out || ''))));
  const misuraT = async (n) => { const m = (await chromeT(['--window-size=390,1750', '--dump-dom', 'file://' + path.join(radiceT, n + '.html')])).match(/data-misura="([^"]*)"/);
    return m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')) : null; };
  try {
    const sp = await misuraT('seduta_spenta'), se = await misuraT('seduta'), sr = await misuraT('serie'), rg = await misuraT('registro');
    const sm = await misuraT('seduta_menu'), sg = await misuraT('serie_gif');
    atteso('seduta: Chrome ha risposto per i sei momenti', [!!sp, !!se, !!sr, !!rg, !!sm, !!sg], [true, true, true, true, true, true]);
    if(sp && se && sr && rg && sm && sg){
      // giro 2 (30 ottobre 2026): una riga per i numeri, il RIR solo in testata, ⋯ al posto di «Cambia per oggi» e «+ Nota»,
      // «Inizia» su ogni riga ed evidenziato sul prossimo, l'attivazione in una riga; a veste spenta tutto com'era
      atteso('seduta spenta: niente righe nuove, «Cambia per oggi» su ogni esercizio, l\'attivazione di prima', [sp.righe, sp.cambia, sp.piu, sp.attivazione.righe, sp.rirPillole], [[], 2, 0, 0, 2]);
      atteso('seduta accesa: i numeri di oggi in UNA riga («Come l\'ultima volta» se uguali, «Si parte da» la prima volta)', se.righe, ['Come l\'ultima volta · 40 lbs × 10', 'Si parte da 8 ripetizioni']);
      atteso('seduta accesa: il RIR della seduta solo in testata, «Cambia per oggi» non più sulle righe', [se.rirPillole, se.cambia], [0, 0]);
      atteso('seduta accesa: «Inizia» su ogni riga, evidenziato sul prossimo esercizio, un ⋯ per riga', [se.inizia, se.prossimo, se.piu], [['▶ Inizia S1', '▶ Inizia S1'], [true, false], 2]);
      atteso('seduta accesa: il Blocco Attivazione è una riga con «Inizia», l\'elenco chiuso', [se.attivazione.righe, se.attivazione.voci, se.attivazione.tasti.some(t => t === 'Inizia'), se.attivazione.tasti.some(t => /Start/.test(t))], [1, 0, true, false]);
      atteso('seduta accesa: il ⋯ apre tre voci e «Chiudi» (Training 396)', sm.menu, ['Cambia per oggi', 'Aggiungi una nota', 'Scheda dell\'esercizio', 'Chiudi']);
      atteso('la riga dei numeri: uguale, sale, scende (scarico), una ripetizione in più, la banda, la prima volta, senza obiettivo',
        [unita.uguale.testo, unita.uguale.ultima, unita.sale.testo, unita.sale.ultima, unita.scende.testo, unita.ripetizione, unita.banda, unita.prima, unita.senzaObiettivo],
        ['Come l\'ultima volta · 40 lbs × 10', null, '45 lbs × 10 · +5 lbs rispetto all\'ultima volta', 'Ultima volta · 40 lbs × 10 · RIR 2', '30 lbs × 8 · scarico, −10 lbs, −2 ripetizioni rispetto all\'ultima volta',
          '40 lbs × 11 · +1 ripetizione rispetto all\'ultima volta', 'banda Nera × 8 · banda più dura rispetto all\'ultima volta', 'Si parte da 8 ripetizioni', 'L\'ultima volta · 40 lbs × 10 · RIR 2']);
      atteso('la serie in corso e la grande della serie dicono la stessa cosa', [unita.uguale.grande, unita.uguale.piccolo, unita.sale.piccolo], ['40 lbs × 10', 'come l\'ultima volta', '+5 lbs rispetto all\'ultima volta']);
      atteso('serie in corso senza GIF: niente riquadro grigio, i numeri grandi e «Immagine non ancora pronta»', [sr.placeholder, sr.numeri, sr.senzaGif], [false, ['40 lbs × 10', 'come l\'ultima volta', true], 'Immagine non ancora pronta per questo esercizio']);
      atteso('serie in corso: il RIR nella riga sopra il nome, niente pillole', [sr.eyebrow, sr.badges], ['SERIE 1 DI 3 · RIR 2', 0]);
      atteso('serie in corso con la GIF: la GIF alta almeno 300 px e sotto la riga dei numeri, non grande', [sg.gifAlta >= 300, sg.numeri, sg.senzaGif], [true, ['40 lbs × 10', 'come l\'ultima volta', false], null]);
      atteso('registro: niente frase sugli elastici, «Chiudi senza salvare» scritto; la frase sta nel foglio dell\'esercizio', [rg.aiuto, rg.chiudi, unita.foglio], [false, 'Chiudi senza salvare', 'Carichi in lbs indicativi · scarto ±15% per gli elastici a tubo']);
      for(const [nome, m] of [['seduta con il menu', sm], ['serie con la GIF', sg]]){
        atteso(`${nome}: ogni testo almeno 4,5:1`, m.testi, []);
        atteso(`${nome}: ogni tasto alto almeno 44 px (${m.nTasti} tasti)`, m.tasti, []);
      }
      atteso('seduta spenta: niente testata nuova, l\'intestazione dell\'app, le linguette in alto, «ESERCIZI» di prima', [sp.testa, sp.header !== 'none', sp.linguetteSopra, sp.vecchioEsercizi, sp.sezioni], [null, true, true, true, []]);
      atteso('seduta accesa: testata della zona Training (#2E6DA4) al posto dell\'intestazione dell\'app', [se.testa, se.header], ['rgb(46, 109, 164)', 'none']);
      atteso('seduta accesa: le linguette dentro la testata, un cronometro solo', [se.linguetteSopra, se.cronometro], [false, 1]);
      atteso('seduta accesa: i titoli di sezione nell\'HTML, nell\'ordine (dal Training 410 la seduta è a blocchi)', se.sezioni, ['Prima di iniziare', '2 blocchi · 6 serie · circa 20 min']);
      atteso('seduta accesa, giro 2: nella testata della seduta niente fuoco, peso, ⚙ ed Esci (solo «‹ I tuoi giorni»)', se.chipSeduta, 0);
      // dal Training 410 «Fine serie» non apre il recupero: il registro sta nella card e il timer parte dopo il salvataggio
      atteso('serie in corso nel blu della zona; dopo «Fine serie» nessun recupero sopra il registro (Training 410)', [sr.serieTesta, rg.recupero], ['rgb(46, 109, 164)', null]);
      for(const [nome, m] of [['seduta', se], ['serie in corso', sr], ['recupero e registro', rg]]){
        atteso(`${nome}: ogni testo della testata (e del registro) almeno 4,5:1`, m.testi, []);
        atteso(`${nome}: ogni tasto alto almeno 44 px (${m.nTasti} tasti)`, m.tasti, []);
      }
      atteso('registro: tre domande numerate, nell\'ordine dello schizzo', rg.domande, ['1 · Quante ripetizioni?', '2 · Con quanto? (lbs)', '3 · Quante ne avevi ancora? (RIR)']);
      atteso('registro: le tendine di sempre (#tl-reps, #tl-resist, #tl-rir)', rg.tendine, [true, true, true]);
    }
    if(process.env.FOTO){
      fs.mkdirSync(process.env.FOTO, { recursive:true });
      for(const n of Object.keys(momenti)){
        const f = path.join(process.env.FOTO, `training_${n}_390.png`);
        await chromeT(['--window-size=600,1750', '--screenshot=' + f, 'file://' + path.join(radiceT, '_' + n + '.html')]);
        console.log('  foto  ' + f);
      }
    }
  } finally { fs.rmSync(radiceT, { recursive:true, force:true }); }

  // ── 4. Giro 1 e giro 2 di Nutrition, il tab Oggi: dentro e oltre l'obiettivo a veste accesa, a veste spenta; l'intestazione nelle altre pagine;
  //       giro 2: un numero per cosa, il pasto in una riga, la testata senza fuoco/peso/⚙/Esci, «Giorno detox» nel Piano ──
  const radiceN = fs.mkdtempSync(path.join(os.tmpdir(), 'zt-veste-n-'));
  fs.copyFileSync(path.join(REPO, 'app', 'stile.css'), path.join(radiceN, 'stile.css'));
  const pagN = {};
  for(const [nome, v5, scenario] of [['oggi_spenta', false, 'base'], ['oggi', true, 'base'], ['oggi_oltre', true, 'su']]){
    const b = await apri({ scenario, locale: v5 ? { zt_v5:'1' } : {} });
    const W = b.win;
    W.showPage('oggi'); await attendi(300);
    pagN[nome] = fotografa(W);
    if(nome === 'oggi'){
      W.showPage('integratori'); await attendi(200); pagN.body_dopo_oggi = fotografa(W);   // Integratori non ha ancora la testata nuova: l'intestazione dell'app deve esserci
      const ST = W.eval('ST'); W.callAI = async () => ''; W.cuePer = async () => '';
      ST.trainTab = 'piano'; W.showPage('training'); ST.trainAnticipato = 'upperA'; W.openTrainingSession('upperA'); await attendi(300);
      W.showPage('integratori'); await attendi(200); pagN.body_dopo_seduta = fotografa(W);
      // giro 2: «Giorno detox» è una riga del tab Piano con l'interruttore, per oggi; scrive lo stesso digiuno del tasto di prima
      W.closeTrainingSession(); W.showPage('piano'); await attendi(400);
      const riga = () => W.document.querySelector('#page-piano .n5-detox-riga');
      atteso('giro 2: «Giorno detox» è una riga del Piano con l\'interruttore spento, e non sta più nella testata di Oggi', [!!riga(), riga() && riga().getAttribute('aria-checked'), !!W.document.querySelector('.n5-testa .n5-detox')], [true, 'false', false]);
      await W.toggleDetoxOggi(); await attendi(100);
      atteso('giro 2: l\'interruttore accende il digiuno di oggi (ST.db.days) e la riga lo dice', [!!ST.db.days[OGGI].fasting, riga() && riga().getAttribute('aria-checked')], [true, 'true']);
      W.document.querySelectorAll('.csa-overlay').forEach(e => e.remove());   // alle 18 si apre «Come stai adesso?»: non è il Piano
      pagN.piano_detox = fotografa(W);
      await W.toggleDetoxOggi(); await attendi(100);
      atteso('giro 2: toccato di nuovo, il digiuno si spegne', [!!ST.db.days[OGGI].fasting, riga() && riga().getAttribute('aria-checked')], [false, 'false']);
    }
    W.close();
  }
  const MISURA_N = MISURA_T.replace("const r={header", `const r={nTesta:g('.n5-testa','backgroundColor'),vecchiaTesta:!!document.querySelector('.oggi-v3-header'),
sezioniN:[...document.querySelectorAll('#page-oggi .sez5 > span:first-child')].map(e=>e.textContent.trim()),
sezioniDx:[...document.querySelectorAll('#page-oggi .sez5 > .sez5-dx')].map(e=>e.textContent.trim()),
testiN:testi('.n5-testa,#page-oggi .sez5,#page-oggi .oggi-v3-hero-card,#page-oggi .oggi-v3-cta-row,#page-oggi .oggi-v3-timeline-card,#page-oggi .oggi-v3-coach-card,#page-piano .n5-detox-riga').filter(x=>x.c<4.5),
tastiN:alti('.n5-testa button,#page-oggi .oggi-v3-cta,#page-oggi .meal-modifica,#page-oggi .meal-delete-btn,#page-oggi .n5-pasto,#page-oggi .oggi-v3-coach-cta').filter(x=>x.h<44),
nTastiN:alti('.n5-testa button,#page-oggi .oggi-v3-cta,#page-oggi .meal-modifica,#page-oggi .meal-delete-btn,#page-oggi .n5-pasto,#page-oggi .oggi-v3-coach-cta').length,
chipTesta:document.querySelectorAll('.n5-testa .t5-chip,.n5-testa .t5-tondo,.n5-testa .t5-dx,.n5-testa .n5-detox,.n5-testa [onclick^="openSettingsModal"],.n5-testa [onclick^="openWeighInSheet"],.n5-testa [onclick^="logout"]').length,
riassunto:(e=>e?e.textContent.replace(/\\s+/g,' ').trim():null)(document.querySelector('#page-oggi .oggi-v3-donut-summary')),
macroSub:[...document.querySelectorAll('#page-oggi .oggi-v3-macro-sub')].map(e=>e.textContent.trim()),
timelineSub:g('#page-oggi .oggi-v3-timeline-sub','display'),
pasti:alti('#page-oggi .n5-pasto'),vecchiaRiga:!!document.querySelector('#page-oggi [onclick^="toggleMealCard"]'),
detox:(e=>e?{on:e.getAttribute('aria-checked'),h:Math.round(e.getBoundingClientRect().height),leva:getComputedStyle(e.querySelector('.n5-leva')).backgroundColor}:null)(document.querySelector('#page-piano .n5-detox-riga')),
oltre:(()=>{const e=document.querySelector('#page-oggi .oggi-v3-donut-num');return e?{over:e.classList.contains('over'),colore:getComputedStyle(e).color,c:Math.round(contrasto(e)*100)/100}:null;})(),
linguetteTesta:[...document.querySelectorAll('.n5-testa .t5-seg button')].map(e=>e.textContent.trim()),
header`);
  for(const [n, h] of Object.entries(pagN)){
    fs.writeFileSync(path.join(radiceN, n + '.html'), h.replace('</body>', MISURA_N + '</body>'));
    fs.writeFileSync(path.join(radiceN, '_' + n + '.html'), `<!doctype html><body style="margin:0"><iframe src="${n}.html" style="border:0;width:390px;height:1500px"></iframe>`);
  }
  const misuraN = async (n) => { const m = (await chromeT(['--window-size=390,1500', '--dump-dom', 'file://' + path.join(radiceN, n + '.html')])).match(/data-misura="([^"]*)"/);
    return m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')) : null; };
  try {
    const ns = await misuraN('oggi_spenta'), na = await misuraN('oggi'), no = await misuraN('oggi_oltre'), bo = await misuraN('body_dopo_oggi'), bs = await misuraN('body_dopo_seduta'), pd = await misuraN('piano_detox');
    atteso('Nutrition: Chrome ha risposto per le sei pagine', [!!ns, !!na, !!no, !!bo, !!bs, !!pd], [true, true, true, true, true, true]);
    if(ns && na && no && bo && bs && pd){
      atteso('Nutrition spenta: la testata di prima, niente testata nuova né titoli nuovi; il pasto con la card di prima, il riassunto di prima', [ns.vecchiaTesta, ns.nTesta, ns.sezioniN, ns.header !== 'none', ns.vecchiaRiga, ns.pasti.length, ns.riassunto, ns.macroSub[0]], [true, null, [], true, true, 0, '650 consumate · su 2.300 obiettivo', 'rimasti · 70/219g']);
      atteso('Nutrition accesa: testata della zona (#A35F00) al posto dell\'intestazione dell\'app', [na.nTesta, na.header, na.vecchiaTesta], ['rgb(163, 95, 0)', 'none', false]);
      atteso('Nutrition accesa: le quattro schede nella testata', na.linguetteTesta, ['Oggi', 'Integratori', 'Analisi', 'Piano']);
      atteso('giro 2: nella testata niente fuoco, peso, ⚙, Esci né «Giorno detox»', [na.chipTesta, no.chipTesta, bo.chipTesta], [0, 0, 0]);
      atteso('giro 2: i titoli di sezione nell\'HTML, nell\'ordine, con l\'obiettivo e le kcal dei pasti a destra', [na.sezioniN, na.sezioniDx], [['Il giorno', 'Oggi · 1 pasto', 'Coach · riequilibrio'], ['Obiettivo 2.300 kcal', '650 kcal', 'prossimo pasto']]);
      atteso('giro 2: la frase accanto all\'anello dice le mangiate, i pasti e il prossimo pasto; i macro solo «rimasti»', [na.riassunto, na.macroSub], ['Hai mangiato 650 kcal, un pasto.Prossimo: cena alle 20:00.', ['rimasti', 'rimasti', 'rimasti']]);
      atteso('giro 2, oltre l\'obiettivo: la frase dice di quanto, i macro «oltre»', [no.riassunto, no.macroSub], ['Hai mangiato 3.100 kcal, un pasto: 800 oltre l\'obiettivo.Prossimo: cena alle 20:00.', ['oltre', 'oltre', 'oltre']]);
      atteso('giro 2: la riga «PASTI · PACCHETTI · EXTRA» non si vede, il pasto è una riga alta almeno 44 px che apre la modifica', [na.timelineSub, na.vecchiaRiga, na.pasti.length, na.pasti.filter(x => x.h < 44)], ['none', false, 1, []]);
      atteso('giro 2: nel Piano la riga «Giorno detox» accesa, alta almeno 44 px, con la leva nel colore della zona', [pd.detox && pd.detox.on, pd.detox && pd.detox.h >= 44, pd.detox && pd.detox.leva, pd.testiN], ['true', true, 'rgb(163, 95, 0)', []]);
      for(const [nome, m] of [['dentro l\'obiettivo', na], ['oltre l\'obiettivo', no]]){
        atteso(`Nutrition, ${nome}: ogni testo della testata e dei gruppi almeno 4,5:1`, m.testiN, []);
        atteso(`Nutrition, ${nome}: ogni tasto alto almeno 44 px (${m.nTastiN} tasti)`, m.tastiN, []);
      }
      atteso('Nutrition oltre l\'obiettivo: il numero delle kcal nel colore «oltre», leggibile', [no.oltre && no.oltre.over, no.oltre && no.oltre.c >= 4.5], [true, true]);
      atteso('dopo il tab Oggi, in Integratori l\'intestazione dell\'app è nascosta perché c\'è la sua testata', [bo.header, bo.nTesta], ['none', 'rgb(163, 95, 0)']);
      atteso('con una seduta aperta, in Integratori si vede la testata di Nutrition, non quella della seduta', [bs.header, bs.nTesta], ['none', 'rgb(163, 95, 0)']);
    }
    if(process.env.FOTO){
      fs.mkdirSync(process.env.FOTO, { recursive:true });
      for(const n of ['oggi_spenta', 'oggi', 'oggi_oltre', 'piano_detox']){
        const f = path.join(process.env.FOTO, `nutrition_${n}_390.png`);
        await chromeT(['--window-size=600,1500', '--screenshot=' + f, 'file://' + path.join(radiceN, '_' + n + '.html')]);
        console.log('  foto  ' + f);
      }
    }
  } finally { fs.rmSync(radiceN, { recursive:true, force:true }); }

  // ── 5. Giro 1 e giro 2 del Body: le quattro schede a veste accesa, Misure a veste spenta; l'intestazione nelle altre pagine;
  //       giro 2: il check come riga sottile solo quando è da fare, il peso una volta con «Pesati ora», via il campo «Peso (kg)», il tab Check vuoto con un tasto ──
  const radiceB = fs.mkdtempSync(path.join(os.tmpdir(), 'zt-veste-b-'));
  fs.copyFileSync(path.join(REPO, 'app', 'stile.css'), path.join(radiceB, 'stile.css'));
  const pagB = {};
  for(const v5 of [false, true]){
    const b = await apri({ locale:{ zt_v5: v5 ? '1' : '0' }, now:OGGI + 'T09:30:00' });   // alle 9:30 «Come stai adesso?» non si apre
    const W = b.win, ST = W.eval('ST');
    if(v5){ const ST0 = W.eval('ST'); ST0.bloodTests = [{ id: 'b1', user_id: U, test_date: '2026-09-20', donazione: true, esami: [{ nome: 'Ferritina', chiave: 'ferritina', valore: 28, unita: 'ng/mL', rif_min: 30, rif_max: 400 }, { nome: 'Emoglobina', chiave: 'emoglobina', valore: 15.1, unita: 'g/dL' }] }, { id: 'b2', user_id: U, test_date: '2026-05-10', ferritin: 80, hemoglobin: 14.8 }]; ST0.analisiAperta = 'b1'; W.callAI = async () => 'Ferritina scesa: parlane col medico.'; }   // Body 160: due analisi per la scheda
    for(const tab of (v5 ? ['misure', 'tendenza', 'check', 'energia', 'analisi'] : ['misure'])){
      ST.bodyTab = tab; W.showPage('body'); await attendi(300);
      pagB[(v5 ? 'body_' : 'body_spenta_') + tab] = fotografa(W);
    }
    if(v5){ W.showPage('training'); await attendi(200); pagB.training_dopo_body = fotografa(W); }
    W.close();
  }
  const MISURA_B = MISURA_T.replace("const r={header", `const r={bTesta:g('.b5-testa','backgroundColor'),vecchieLinguette:!!document.querySelector('#page-body .nutrition-subnav'),
sezioniB:[...document.querySelectorAll('#page-body .sez5')].map(e=>(e.querySelector('span')||e).textContent.trim()),
pesoData:(e=>e?e.textContent.trim():null)(document.querySelector('#page-body .sez5 .sez5-dx')),
schedeB:[...document.querySelectorAll('.b5-testa .t5-seg button')].map(e=>e.textContent.trim()),
chipTesta:document.querySelectorAll('.b5-testa .t5-chip,.b5-testa .t5-tondo,.b5-testa .t5-dx,.b5-testa [onclick^="openSettingsModal"],.b5-testa [onclick^="openWeighInSheet"],.b5-testa [onclick^="logout"]').length,
cta:(()=>{const e=document.querySelector('#page-body .b5-cta');return e?{fondo:getComputedStyle(e).backgroundColor,h:Math.round(e.getBoundingClientRect().height),largo:e.getBoundingClientRect().width>300,alto:Math.round((e.closest('.b5-vuoto')||e).getBoundingClientRect().top)}:null;})(),
nNuovoCheck:[...document.querySelectorAll('#page-body button')].filter(b=>/Nuovo check fisico|Riprendi check fisico/.test(b.textContent)).length,
riga:(e=>e?{t:e.textContent.replace(/\\s+/g,' ').trim(),h:Math.round(e.getBoundingClientRect().height)}:null)(document.querySelector('#page-body .b5-check-riga')),
pesoCampo:(e=>e?e.type:null)(document.getElementById('bl-weight')),
pesati:(e=>e?{h:Math.round(e.getBoundingClientRect().height),fondo:getComputedStyle(e).backgroundColor}:null)(document.querySelector('#page-body .b5-pesati')),
testiB:testi('.b5-testa,#page-body .sez5,#page-body .b5-cta,#page-body .b5-check-riga,#page-body .b5-vuoto,#page-body .b5-peso,#page-body .b5-misure,#page-body .trend-card,#page-body .an-elenco,#page-body .an-card,#page-body .an-azioni').filter(x=>x.c<4.5),
tastiB:alti('.b5-testa button,#page-body .b5-cta,#page-body .b5-check-riga,#page-body .b5-pesati,#page-body .b5-salva,#page-body .b5-misure button,#page-body .an-elenco button,#page-body .an-azioni button').filter(x=>x.h<44),
nTastiB:alti('.b5-testa button,#page-body .b5-cta,#page-body .b5-check-riga,#page-body .b5-pesati,#page-body .b5-salva,#page-body .b5-misure button,#page-body .an-elenco button,#page-body .an-azioni button').length,
analisi:(()=>{const e=document.querySelector('#page-body .an-elenco');return e?{righe:document.querySelectorAll('#page-body .an-riga').length,aperta:!!document.querySelector('#page-body .an-dettaglio'),pan:document.querySelectorAll('#page-body .an-pan-card').length,fam:[...document.querySelectorAll('#page-body .an-fam-testa .b5-log-data')].map(x=>x.textContent.trim()),grafici:document.querySelectorAll('#page-body svg.an-grafico').length,don:(x=>x?x.textContent.trim():null)(document.querySelector('#page-body .an-donazioni'))}:null;})(),
header`);
  for(const [n, h] of Object.entries(pagB)){
    fs.writeFileSync(path.join(radiceB, n + '.html'), h.replace('</body>', MISURA_B + '</body>'));
    fs.writeFileSync(path.join(radiceB, '_' + n + '.html'), `<!doctype html><body style="margin:0"><iframe src="${n}.html" style="border:0;width:390px;height:1600px"></iframe>`);
  }
  const misuraB = async (n) => { const m = (await chromeT(['--window-size=390,1600', '--dump-dom', 'file://' + path.join(radiceB, n + '.html')])).match(/data-misura="([^"]*)"/);
    return m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')) : null; };
  try {
    const bs = await misuraB('body_spenta_misure'), bm = await misuraB('body_misure'), bt = await misuraB('body_tendenza'), bc = await misuraB('body_check'), be = await misuraB('body_energia'), ba = await misuraB('body_analisi'), tb = await misuraB('training_dopo_body');
    atteso('Body: Chrome ha risposto per le sette pagine', [bs, bm, bt, bc, be, ba, tb].map(x => !!x), [true, true, true, true, true, true, true]);
    if(bs && bm && bt && bc && be && ba && tb){
      atteso('Body spento: le linguette di prima, niente testata né titoli nuovi; il campo «Peso (kg)», il tasto «Nuovo check fisico» di prima, niente riga né «Pesati ora»', [bs.vecchieLinguette, bs.bTesta, bs.sezioniB, bs.header !== 'none', bs.pesoCampo, bs.nNuovoCheck, bs.riga, bs.pesati], [true, null, [], true, 'number', 1, null, null]);
      atteso('Body Analisi (Body 160 e 170): due righe per data, la prima aperta, una donazione, due card in panoramica, le famiglie chiuse, nessun grafico', ba.analisi, { righe: 2, aperta: true, pan: 2, fam: ['Ferro', 'Ematologia'], grafici: 0, don: '1 donazione' });
      for(const [nome, m] of [['Misure', bm], ['Tendenza', bt], ['Check', bc], ['Energia', be], ['Analisi', ba]]){
        atteso(`Body ${nome}: testata della zona (#6A55A0) al posto dell'intestazione, cinque schede dentro (Analisi dal Body 160), senza fuoco, peso, ⚙ ed Esci`, [m.bTesta, m.header, m.vecchieLinguette, m.schedeB.length, m.chipTesta], ['rgb(106, 85, 160)', 'none', false, 5, 0]);
        atteso(`Body ${nome}, giro 2: il check è una riga sottile (primo check da fare), alta almeno 44 px, e il tasto largo non sta più in cima`, [m.riga && m.riga.t, m.riga && m.riga.h >= 44, nome === 'Check' ? m.nNuovoCheck : m.cta], ['Primo check fisico da fare›', true, nome === 'Check' ? 1 : null]);
        atteso(`Body ${nome}: ogni testo della testata e dei gruppi almeno 4,5:1`, m.testiB, []);
        atteso(`Body ${nome}: ogni tasto alto almeno 44 px (${m.nTastiB} tasti)`, m.tastiB, []);
      }
      atteso('Body Check vuoto, giro 2: un tasto solo «Nuovo check fisico», largo nel viola della zona, in alto (il riquadro comincia sotto la riga del check, entro 320 px)', bc.cta && [bc.cta.fondo, bc.cta.h >= 44, bc.cta.largo, bc.cta.alto < 320], ['rgb(106, 85, 160)', true, true, true]);
      atteso('Body Misure, giro 2: il peso una volta sola, con la data nel titolo e «Pesati ora» accanto (viola, 44 px); nel modulo delle misure niente campo «Peso (kg)» (solo la casella nascosta per il report)', [bm.pesoData, bm.pesati && bm.pesati.fondo, bm.pesati && bm.pesati.h >= 44, bm.pesoCampo], ['dom 4 ott', 'rgb(106, 85, 160)', true, 'hidden']);
      atteso('Body Misure: i titoli di sezione nell\'HTML, nell\'ordine (Stile 040: le registrazioni in fondo)', bm.sezioniB, ['Il peso', 'Le misure', 'Le ultime registrazioni']);
      // Stile 040: a veste accesa il peso sta solo nel progresso; con le sole pesate dei dati di prova «Evoluzione del corpo» non ha card e non compare
      atteso('Body Tendenza: i titoli di sezione nell\'HTML (solo il progresso: il peso non si ripete in «Evoluzione del corpo»)', bt.sezioniB, ['Progresso verso l\'obiettivo']);
      atteso('dopo il Body, il Training (Programma) ha la sua testata blu', [tb.header, tb.testa], ['none', 'rgb(46, 109, 164)']);
    }
    if(process.env.FOTO){
      fs.mkdirSync(process.env.FOTO, { recursive:true });
      for(const n of ['body_spenta_misure', 'body_misure', 'body_tendenza', 'body_check', 'body_energia']){
        const f = path.join(process.env.FOTO, `${n}_390.png`);
        await chromeT(['--window-size=600,1600', '--screenshot=' + f, 'file://' + path.join(radiceB, '_' + n + '.html')]);
        console.log('  foto  ' + f);
      }
    }
  } finally { fs.rmSync(radiceB, { recursive:true, force:true }); }

  // ── 6. Giro 1 delle Impostazioni: l'elenco e le pagine interne a veste accesa, l'elenco a veste spenta ──
  const radiceI = fs.mkdtempSync(path.join(os.tmpdir(), 'zt-veste-i-'));
  fs.copyFileSync(path.join(REPO, 'app', 'stile.css'), path.join(radiceI, 'stile.css'));
  const pagI = {};
  for(const v5 of [false, true]){
    const b = await apri({ locale:{ zt_v5: v5 ? '1' : '0' }, now:OGGI + 'T09:30:00' });
    const W = b.win;
    W.openSettingsModal(); await attendi(200);
    pagI[v5 ? 'set_elenco' : 'set_spenta'] = fotografa(W);
    if(v5) for(const pg of ['obiettivo', 'cibo', 'allenamento', 'salute', 'profilo', 'dati']){ W.setVai(pg); await attendi(120); pagI['set_' + pg] = fotografa(W); }
    W.close();
  }
  const MISURA_I = MISURA_T.replace("const r={header", `const r={sTesta:g('#settings-modal .set-testa','backgroundColor'),sTitolo:g('#settings-modal .set-titolo','fontSize'),
quadratini:[...document.querySelectorAll('#settings-modal .set-voce')].filter(vis).map(e=>getComputedStyle(e,'::before').backgroundColor),
voci:[...document.querySelectorAll('#settings-modal .set-voce')].map(e=>e.dataset.voce),
pesoCampo:g('#set-weight-campo','display'),pesoRiga:g('.set-peso-riga','display'),pesoVal:(document.getElementById('set-peso-val')||{}).textContent||null,pesoRigaH:(()=>{const e=document.querySelector('.set-peso-riga');return e?Math.round(e.getBoundingClientRect().height):null;})(),
testiI:testi('#settings-modal .set-testa,#settings-modal .set-pagina:not([hidden]),#settings-modal .set-piede:not([hidden])').filter(x=>x.c<4.5),
tastiI:alti('#settings-modal .set-testa button,#settings-modal .set-pagina:not([hidden]) button,#settings-modal .set-piede:not([hidden]) button').filter(x=>x.h<44),
nTastiI:alti('#settings-modal .set-testa button,#settings-modal .set-pagina:not([hidden]) button,#settings-modal .set-piede:not([hidden]) button').length,
header`);
  for(const [n, h] of Object.entries(pagI)){
    fs.writeFileSync(path.join(radiceI, n + '.html'), h.replace('</body>', MISURA_I + '</body>'));
    fs.writeFileSync(path.join(radiceI, '_' + n + '.html'), `<!doctype html><body style="margin:0"><iframe src="${n}.html" style="border:0;width:390px;height:844px"></iframe>`);
  }
  const misuraI = async (n) => { const m = (await chromeT(['--window-size=390,844', '--dump-dom', 'file://' + path.join(radiceI, n + '.html')])).match(/data-misura="([^"]*)"/);
    return m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')) : null; };
  try {
    const sp = await misuraI('set_spenta'), el = await misuraI('set_elenco');
    atteso('Impostazioni: Chrome ha risposto (elenco spento e acceso)', [!!sp, !!el], [true, true]);
    if(sp && el){
      atteso('Impostazioni spente: la testata di prima (senza fondo), titolo a 17 px', [sp.sTesta, sp.sTitolo], ['rgba(0, 0, 0, 0)', '17px']);
      atteso('Impostazioni accese: testata evergreen (#2A7A6F) e titolo a 24 px', [el.sTesta, el.sTitolo], ['rgb(42, 122, 111)', '24px']);
      atteso('Impostazioni accese: il quadratino del colore della zona su ogni voce (Obiettivo, Cibo, Allenamento, Come stai)', el.quadratini.slice(0, 5), ['rgb(42, 122, 111)', 'rgb(163, 95, 0)', 'rgb(46, 109, 164)', 'rgb(85, 80, 71)', 'rgb(106, 85, 160)']);
    }
    if(el) atteso('giro 2, Impostazioni accese: le voci dell\'elenco senza Crediti', el.voci, ['obiettivo', 'cibo', 'allenamento', 'pausa', 'come-stai', 'salute', 'profilo', 'dati']);
    for(const n of ['set_elenco', 'set_obiettivo', 'set_cibo', 'set_allenamento', 'set_salute', 'set_profilo', 'set_dati']){
      const m = n === 'set_elenco' ? el : await misuraI(n);
      if(!m){ atteso(`Impostazioni ${n}: Chrome ha risposto`, false, true); continue; }
      if(n === 'set_obiettivo') atteso('giro 2, Il tuo obiettivo acceso: il campo spento del peso sparisce, al suo posto la riga «Peso di oggi · 74,0 kg», alta almeno 44 px', [m.pesoCampo, m.pesoRiga, m.pesoVal, m.pesoRigaH >= 44], ['none', 'flex', '74,0 kg', true]);
      atteso(`Impostazioni ${n.slice(4)}: ogni testo della testata e della pagina almeno 4,5:1`, m.testiI, []);
      atteso(`Impostazioni ${n.slice(4)}: ogni tasto alto almeno 44 px (${m.nTastiI} tasti)`, m.tastiI, []);
    }
    if(process.env.FOTO){
      fs.mkdirSync(process.env.FOTO, { recursive:true });
      for(const n of ['set_spenta', 'set_elenco', 'set_obiettivo']){
        const f = path.join(process.env.FOTO, `${n}_390.png`);
        await chromeT(['--window-size=600,844', '--screenshot=' + f, 'file://' + path.join(radiceI, '_' + n + '.html')]);
        console.log('  foto  ' + f);
      }
    }
  } finally { fs.rmSync(radiceI, { recursive:true, force:true }); }

  // ── 7. Le pagine rimaste: Nutrition › Integratori, Analisi, Piano; Training › Programma e Progressione (fuori dalla seduta) ──
  const radiceR = fs.mkdtempSync(path.join(os.tmpdir(), 'zt-veste-r-'));
  fs.copyFileSync(path.join(REPO, 'app', 'stile.css'), path.join(radiceR, 'stile.css'));
  const pagR = {};
  for(const v5 of [false, true]){
    const b = await apri({ locale:{ zt_v5: v5 ? '1' : '0' }, now:OGGI + 'T09:30:00' });
    const W = b.win, ST = W.eval('ST');
    for(const pg of ['integratori', 'analisi', 'piano']){
      W.showPage(pg); await attendi(400);
      const benvenuto = W.document.getElementById('pianov4-welcome-overlay'); if(benvenuto) benvenuto.remove();
      pagR[(v5 ? '' : 'spenta_') + pg] = fotografa(W);
    }
    for(const tab of ['piano', 'progressione']){ ST.trainTab = tab; W.showPage('training'); await attendi(400); pagR[(v5 ? '' : 'spenta_') + 'training_' + tab] = fotografa(W); }
    W.close();
  }
  const MISURA_R = MISURA_T.replace("const r={header", `const r={pag:(document.querySelector('.page.active')||{}).id,
zTesta:g('.page.active .n5-testa, .page.active .t5-pagina','backgroundColor'),
on:(document.querySelector('.page.active .t5-seg button.on')||{}).textContent,
vecchia:!!document.querySelector('.page.active :is(.oggi-v3-header,.nutrition-subnav)'),
chipTesta:document.querySelectorAll('.page.active :is(.n5-testa,.t5-testa) :is(.t5-chip,.t5-tondo,.t5-dx,[onclick^="openSettingsModal"],[onclick^="openWeighInSheet"],[onclick^="logout"])').length,
detox:!!document.querySelector('.page.active .n5-detox-riga'),
testiR:testi('.page.active').filter(x=>x.c<4.5),
tastiR:alti('.page.active button').filter(x=>x.h<44),nTastiR:alti('.page.active button').length,
header`);
  for(const [n, h] of Object.entries(pagR)){
    fs.writeFileSync(path.join(radiceR, n + '.html'), h.replace('</body>', MISURA_R + '</body>'));
    fs.writeFileSync(path.join(radiceR, '_' + n + '.html'), `<!doctype html><body style="margin:0"><iframe src="${n}.html" style="border:0;width:390px;height:1700px"></iframe>`);
  }
  const misuraR = async (n) => { const m = (await chromeT(['--window-size=390,1700', '--dump-dom', 'file://' + path.join(radiceR, n + '.html')])).match(/data-misura="([^"]*)"/);
    return m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')) : null; };
  try {
    const attese = { integratori:['rgb(163, 95, 0)', 'Integratori'], analisi:['rgb(163, 95, 0)', 'Analisi'], piano:['rgb(163, 95, 0)', 'Piano'],
      training_piano:['rgb(46, 109, 164)', 'Programma'], training_progressione:['rgb(46, 109, 164)', 'Progressione'] };
    for(const [n, [colore, scheda]] of Object.entries(attese)){
      const sp = await misuraR('spenta_' + n), m = await misuraR(n);
      if(!sp || !m){ atteso(`${n}: Chrome ha risposto`, false, true); continue; }
      atteso(`${n} spenta: la testata e le linguette di prima, l'intestazione dell'app`, [sp.zTesta, sp.vecchia, sp.header !== 'none'], [null, true, true]);
      atteso(`${n} accesa: testata della zona al posto dell'intestazione, scheda «${scheda}» accesa, senza fuoco, peso, ⚙ ed Esci (giro 2)`, [m.zTesta, m.header, m.vecchia, (m.on || '').trim(), m.chipTesta], [colore, 'none', false, scheda, 0]);
      atteso(`${n} accesa: la riga «Giorno detox» sta nel Piano e solo lì (giro 2)`, m.detox, n === 'piano');
      atteso(`${n} accesa: ogni testo della pagina almeno 4,5:1`, m.testiR, []);
      atteso(`${n} accesa: ogni tasto della pagina alto almeno 44 px (${m.nTastiR} tasti)`, m.tastiR, []);
    }
    if(process.env.FOTO){
      fs.mkdirSync(process.env.FOTO, { recursive:true });
      for(const n of Object.keys(attese)){
        const f = path.join(process.env.FOTO, `${n}_390.png`);
        await chromeT(['--window-size=600,1700', '--screenshot=' + f, 'file://' + path.join(radiceR, '_' + n + '.html')]);
        console.log('  foto  ' + f);
      }
    }
  } finally { fs.rmSync(radiceR, { recursive:true, force:true }); }
  console.log(ko ? `\n${ko} KO` : '\ntutto OK');
  process.exit(ko ? 1 : 0);
})();
