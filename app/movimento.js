// ═══════════════════════════════════════════════════════════
// MOVIMENTO — le animazioni dell'app (30 dicembre 2026)
// ═══════════════════════════════════════════════════════════
// Una regola sola: si muove quello che è cambiato, e solo quando è cambiato. Un ridisegno con gli stessi dati non muove niente.
// L'app riscrive le pagine con innerHTML: chi disegna non sa che cosa c'era prima. Qui si guarda la pagina DOPO ogni disegno (prima che si
// veda), la si confronta con com'era e si muove la differenza. Chi disegna una pagina non deve chiamare niente.
//  · cambio pagina e scheda: il contenuto entra dal lato della scheda toccata, la riga sotto la scheda ci scorre
//  · «Adesso» quando propone un'altra cosa · le barre quando crescono · la serie appena fatta, l'integratore appena segnato
//  · quello che si apre sotto una riga · i fogli che si chiudono (l'apertura è in app/stile.css)
// Solo opacity, transform e clip-path, con le animazioni del browser (element.animate): nessuna libreria da scaricare.
// Le curve hanno un nome in app/stile.css (--curva-…; la molla viene da Open Props, MIT). Con «Riduci movimento» qui non parte niente.
// Se il browser non sa animare, l'app resta quella di sempre. Lo prova tools/banco/prova_movimento.js.

const MV_MS = { pagina: 200, scheda: 260, riga: 420, adesso: 280, barra: 520, segno: 420, apre: 220, foglio: 170 };
const _mvFermo = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch(e){ return true; } };
const _mvCurve = {};
function _mvCurva(nome){
  if(_mvCurve[nome]) return _mvCurve[nome];
  const c = getComputedStyle(document.documentElement).getPropertyValue('--curva-' + nome).trim();
  return _mvCurve[nome] = c && CSS.supports('transition-timing-function', c) ? c : 'ease-out';   // linear(…) manca prima di iOS 17.2
}

// ── Un movimento sopravvive ai ridisegni ──
// Dopo un tocco la pagina può ridisegnarsi due o tre volte di fila (salvo, conferma della rete): l'elemento che si muoveva non c'è più.
// Il movimento si tiene per chiave e riparte dal punto in cui era sull'elemento nuovo.
const _mvVivi = new Map();
function _mvMuovi(chiave, trova, passi, ms, curva, pseudo){
  const v = { trova, passi, da: performance.now(), nodi: new WeakSet(), opz: { duration: ms, easing: _mvCurva(curva) } };
  if(pseudo) v.opz.pseudoElement = pseudo;
  _mvVivi.set(chiave, v);
  _mvApplica(chiave, v);
}
function _mvApplica(chiave, v){
  const passati = performance.now() - v.da;
  if(passati >= v.opz.duration){ _mvVivi.delete(chiave); return; }
  v.trova().forEach(el => { if(!el || v.nodi.has(el)) return; v.nodi.add(el); el.animate(v.passi, v.opz).currentTime = passati; });
}

// ── Com'era la pagina ──
const _mvTesto = (el) => el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
const _mvPagina = () => document.querySelector('#main .page.active');
const _MV_APERTI = '.ns-aperto, .ts-es-dentro, .ts-spiega, .hs-aperta, .ns-risposta';
const _MV_FOGLI_PAGINA = '.info-modal-overlay, .rest-modal-overlay, .train-exec-overlay';
// Chiave di un elemento: il nome della sua riga, non il posto (una riga in più sopra non deve far muovere quelle sotto)
const _MV_BARRE = [
  ['.ns-barra > i:first-child', (e) => _mvTesto(e.closest('.ns-mr') && e.closest('.ns-mr').firstElementChild), 'width'],
  ['.ts-m em > i:first-child', (e) => _mvTesto(e.closest('.ts-m').firstElementChild), 'width'],
  ['.hs-barre .hs-oggi > i:not(.hs-zero)', () => 'oggi', 'height'],
];
function _mvLeggi(p){
  const f = { vista: '', schede: [], attiva: '', adesso: '', barre: new Map(), segni: new Map(), aperti: new Map() };
  const nav = p.querySelector('.ns-schede'), on = nav && nav.querySelector('.on');
  if(nav){ f.schede = [...nav.children].map(_mvTesto); f.attiva = _mvTesto(on); }
  f.vista = [p.id, f.attiva, ST.trainSession || '', ST.homeView || ''].join('|');
  const ad = p.querySelector('.hs-adesso, .ns-calma');
  if(ad) f.adesso = _mvTesto(ad.querySelector('.ns-ora-qui, .hs-nome')) + '|' + _mvTesto(ad.querySelector('h1, h2, b'));
  _MV_BARRE.forEach(([sel, nome, lato], n) => p.querySelectorAll(sel).forEach(e => f.barre.set(n + ':' + nome(e), { el: e, quanto: parseFloat(e.style[lato]) || 0, lato })));
  p.querySelectorAll('.ts-es').forEach(e => f.segni.set(e.id, { n: e.querySelectorAll('.ts-pallini .ts-f').length, el: e }));
  p.querySelectorAll('.ns-spunta').forEach(e => f.segni.set('s:' + e.getAttribute('aria-label'), { n: e.classList.contains('on') ? 1 : 0, el: e }));
  p.querySelectorAll(_MV_APERTI).forEach(e => { const su = e.previousElementSibling || e.parentElement; f.aperti.set(e.className + ':' + ((e.closest('[id]') || p).id) + ':' + _mvTesto(su && (su.querySelector('b') || su)).slice(0, 60), e); });
  p.querySelectorAll(_MV_FOGLI_PAGINA).forEach(e => f.aperti.set('foglio:' + e.className, e));
  return f;
}

let _mvPrima = null;
// Il primo elemento con quella chiave nella pagina com'è adesso (dopo un altro ridisegno è un elemento nuovo)
const _mvOra = (mappa, chiave, prendi) => () => { const x = _mvPrima && _mvPrima[mappa].get(chiave); const e = x && (prendi ? prendi(x) : x); return e ? [e] : []; };

function _mvGuarda(){
  const p = _mvPagina(); if(!p) return;
  const prima = _mvPrima, f = _mvPrima = _mvLeggi(p);
  if(_mvFermo() || document.hidden){ _mvVivi.clear(); return; }
  _mvVivi.forEach((v, k) => _mvApplica(k, v));
  if(!prima) return;
  if(prima.vista !== f.vista){ _mvCambioVista(prima, f, p); return; }

  if(f.adesso && prima.adesso && f.adesso !== prima.adesso)
    _mvMuovi('adesso', () => [...p.querySelectorAll('.hs-adesso, .ns-calma')].slice(0, 1), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], MV_MS.adesso, 'esce');
  // le barre: si scopre solo la parte in più (clip-path), così testi e angoli non si deformano
  f.barre.forEach((b, k) => {
    const v = prima.barre.get(k), da = v ? v.quanto : 0;
    if(!prima.barre.size || b.quanto - da < .5) return;
    const resto = ((1 - da / b.quanto) * 100).toFixed(1) + '%';
    _mvMuovi('barra:' + k, _mvOra('barre', k, x => x.el), [{ clipPath: b.lato === 'width' ? `inset(0 ${resto} 0 0)` : `inset(${resto} 0 0 0)` }, { clipPath: 'inset(0)' }], MV_MS.barra, 'entra');
  });
  f.segni.forEach((s, k) => {
    const v = prima.segni.get(k); if(!v || s.n <= v.n) return;
    const passi = [{ transform: 'scale(.4)' }, { transform: 'none' }];
    if(k.startsWith('s:')) _mvMuovi('segno:' + k, _mvOra('segni', k, x => x.el), passi, MV_MS.segno, 'molla', '::before');
    else _mvMuovi('segno:' + k, _mvOra('segni', k, x => x.el.querySelectorAll('.ts-pallini .ts-f')[s.n - 1]), passi, MV_MS.segno, 'molla');
  });
  f.aperti.forEach((el, k) => {
    if(prima.aperti.has(k)) return;
    const foglio = k.startsWith('foglio:');
    _mvMuovi('apre:' + k, _mvOra('aperti', k), foglio ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], MV_MS.apre, 'esce');
  });
}

function _mvCambioVista(prima, f, p){
  _mvVivi.clear();
  // Un foglio a tutto schermo dentro la pagina (la serie, il recupero) si aggancia allo schermo: se la pagina si sposta, si sposta anche lui
  if(p.querySelector(_MV_FOGLI_PAGINA)) return;
  const da = f.schede.indexOf(prima.attiva), a = f.schede.indexOf(f.attiva);
  if(da < 0 || a < 0 || da === a){
    _mvMuovi('pagina', () => [p], [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], MV_MS.pagina, 'esce');
    return;
  }
  const lato = a > da ? 1 : -1;
  _mvMuovi('scheda', () => [...p.querySelectorAll('.hs.ns > :not(.ns-testa)')], [{ opacity: 0, transform: `translateX(${18 * lato}px)` }, { opacity: 1, transform: 'none' }], MV_MS.scheda, 'esce');
  // La riga sotto la scheda parte da quella di prima, che nella testata nuova c'è ancora
  const on = () => p.querySelector('.ns-schede .on'), da0 = p.querySelector('.ns-schede').children[da], b = on();
  if(!b || !da0 || !b.offsetWidth) return;
  _mvMuovi('riga', () => [on()], [{ transform: `translateX(${da0.offsetLeft - b.offsetLeft}px) scaleX(${(da0.offsetWidth / b.offsetWidth).toFixed(3)})` }, { transform: 'none' }], MV_MS.riga, 'molla', '::after');
}

// ── I fogli aggiunti al body: chi li chiude li toglie subito, e deve restare così ──
// Al loro posto resta per un attimo una copia che svanisce: senza id, invisibile a chi legge lo schermo, non si tocca.
// Un foglio che si ridisegna (tolto e rimesso nello stesso momento, con lo stesso id) non è né uscito né entrato: resta fermo.
function _mvFogli(cambi){
  const tolti = [], messi = [];
  cambi.forEach(c => {
    c.removedNodes.forEach(n => { if(n.nodeType === 1 && !n.isConnected && n.matches(SG_FOGLI) && !n.classList.contains('mv-uscita')) tolti.push([n, c.nextSibling]); });
    c.addedNodes.forEach(n => { if(n.nodeType === 1 && n.matches(SG_FOGLI) && !n.classList.contains('mv-uscita')) messi.push(n); });
  });
  tolti.forEach(([n, dopo]) => {
    const stesso = n.id && messi.find(x => x.id === n.id);
    if(stesso){ stesso.classList.add('mv-fermo'); return; }
    if(_mvFermo() || document.hidden || n.style.display === 'none' || n.classList.contains('dismissing') || n.querySelector('.dismissing')) return;
    const c = n.cloneNode(true), foglio = c.firstElementChild;
    [c, ...c.querySelectorAll('[id]')].forEach(e => e.removeAttribute('id'));
    const campi = n.querySelectorAll('input, select, textarea'); c.querySelectorAll('input, select, textarea').forEach((e, i) => { e.value = e.type === 'file' ? '' : campi[i].value; });
    c.classList.add('mv-uscita'); c.setAttribute('aria-hidden', 'true'); c.inert = true;
    document.body.insertBefore(c, dopo && dopo.parentNode === document.body ? dopo : null);
    const opz = { duration: MV_MS.foglio, easing: _mvCurva('esce'), fill: 'forwards' };
    if(foglio) foglio.animate([{ transform: 'none' }, { transform: getComputedStyle(c).alignItems === 'flex-end' ? 'translateY(32px)' : 'scale(.97)' }], opz);
    c.animate([{ opacity: 1 }, { opacity: 0 }], opz).finished.then(() => c.remove(), () => c.remove());
  });
}

// Parte a pagina letta: SG_FOGLI e ST li dichiara la pagina, dopo questo file
function mvAvvia(){
  if(typeof MutationObserver === 'undefined' || !Element.prototype.animate || !document.documentElement.classList.contains('v5')) return;
  const main = document.getElementById('main'); if(!main) return;
  // Un difetto qui non deve mai fermare l'app: al massimo non si muove niente
  const prova = (f) => (x) => { try { f(x); } catch(e){ console.warn('movimento:', e); } };
  new MutationObserver(prova(cambi => {
    // il conto alla rovescia riscrive il suo cerchio ogni secondo: lì non c'è niente da confrontare
    if(cambi.every(c => c.target.id === 'ts-hero')) return;
    _mvGuarda();
  })).observe(main, { childList: true, subtree: true });
  prova(_mvGuarda)();   // la pagina già disegnata è il punto di partenza
  new MutationObserver(prova(_mvFogli)).observe(document.body, { childList: true });
  // iPhone accende :active (il tasto che si abbassa sotto il dito) solo se la pagina ascolta i tocchi
  document.addEventListener('touchstart', () => {}, { passive: true });
}
document.addEventListener('DOMContentLoaded', mvAvvia);
