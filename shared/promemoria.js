// ═══════════════════════════════════════════════════════════
// shared/promemoria.js — il promemoria del pasto non registrato (Notifiche 170)
// ═══════════════════════════════════════════════════════════
// Modulo condiviso fra l'app e il Worker: una fonte sola, questo file.
// La pagina lo carica con <script src="shared/promemoria.js"> dopo shared/quadro.js e prima del
// proprio codice; il Worker lo importa (il cron delle ore). Richiede ZTQuadro (la pausa).
//
// Nato il 1 novembre 2026 (Notifiche 170). Ignazio ha scelto le ore fisse: se la colazione manca
// entro le 10, il pranzo entro le 15 o la cena entro le 22 (ora di Roma), arriva un avviso sul
// telefono. L'avviso parte dal Worker (Web Push), che a quell'ora legge i pasti del giorno e manda
// l'avviso solo a chi lo ha acceso e solo se il pasto manca davvero.
//
// Cosa conta come pasto: una riga di meals con lo slot 'colazione', 'pranzo' o 'cena' di quel giorno.
// Gli spuntini (snack_mattina, snack_pomeriggio, snack) e gli extra non contano: uno spuntino alle
// 9 non è la colazione (controllato sulle righe vere di meals il 1 novembre 2026: sette slot,
// 'snack' e 'extra' compresi).
//
// Niente avviso: nei giorni di digiuno (fasting_days), con la pausa cibo accesa (Metodo 210,
// ZTQuadro.pausaAttivaIl con 'cibo'), e per i pasti che la persona non ha acceso
// (profiles.promemoria_pasti: nulla o vuoto = tutti spenti; gli avvisi partono spenti).
//
//   PASTI                     i tre pasti con l'ora entro cui vanno registrati
//   accesi(profile)           quali pasti la persona ha acceso (lista di slot, in ordine)
//   registrati(pasti, giorno) gli slot dei tre pasti che hanno una riga quel giorno
//   pastiMancanti({...})      i pasti accesi, non registrati, la cui ora è già passata (entro <= ora)
//   pastoMancante({...})      il pasto da avvisare ADESSO: quello la cui ora è esattamente `ora`
//   testoAvviso(pasto, nome)  titolo e corpo dell'avviso, nella voce del coach
//
// Letteratura, in una riga: i promemoria aumentano l'aderenza al diario alimentare (Burke 2011,
// J Am Diet Assoc; Patel 2019, JMIR mHealth), ma più di 2-3 al giorno stancano e si spengono: per
// questo l'avviso parte solo quando il pasto manca, mai di routine.

var ZTPromemoria = (function(){
  'use strict';
  var Q = (typeof ZTQuadro !== 'undefined') ? ZTQuadro : require('./quadro.js');
  var TZ = 'Europe/Rome';
  var PASTI = [
    { slot:'colazione', entro:10, nome:'la colazione', breve:'Colazione' },
    { slot:'pranzo',    entro:15, nome:'il pranzo',    breve:'Pranzo' },
    { slot:'cena',      entro:22, nome:'la cena',      breve:'Cena' },
  ];
  var SLOT = PASTI.map(function(p){ return p.slot; });
  // Notifiche 180 (24 dicembre 2026, Ignazio: «che non sia io a dovermi ricordare di inserire le cose»): oltre ai
  // pasti, la pesata alle 7 (prima di colazione) e gli integratori insieme al pasto di quell'ora, mai un avviso in più.
  var ALTRI = ['pesata', 'integratori'];
  var ORA_PESATA = 7;
  // Ogni quanti giorni pesarsi, per profiles.weight_tracking_mode: la stessa soglia della striscia nell'app (app/body.js)
  var SOGLIE_PESATA = { daily:1, every3:3, weekly:7, flexible:14 };
  var ORE = [ORA_PESATA].concat(PASTI.map(function(p){ return p.entro; }));

  function pastoPer(slot){ for(var i = 0; i < PASTI.length; i++) if(PASTI[i].slot === slot) return PASTI[i]; return null; }

  // profiles.promemoria_pasti: text[] fra colazione, pranzo, cena. Nulla, vuoto o rotto = niente acceso.
  function accesi(profile){
    var v = profile && profile.promemoria_pasti;
    if(!Array.isArray(v)) return [];
    return SLOT.filter(function(s){ return v.indexOf(s) >= 0; });
  }

  // Gli slot dei tre pasti che hanno almeno una riga di meals quel giorno (le righe possono essere di più giorni)
  function registrati(pasti, giorno){
    var visti = {};
    (pasti || []).forEach(function(r){
      if(!r || (giorno && r.date !== giorno)) return;
      if(SLOT.indexOf(r.slot) >= 0) visti[r.slot] = true;
    });
    return SLOT.filter(function(s){ return visti[s]; });
  }

  // Notifiche 190: quello che la persona ha detto di saltare quel giorno. profiles.saltati_oggi = { giorno, chiavi:
  // ['pasto:pranzo', 'int:<id di supplements>'] }: vale solo per il suo giorno, il giorno dopo è come se non ci fosse.
  function saltatiDi(profile, giorno){
    var s = profile && profile.saltati_oggi;
    return s && s.giorno === giorno && Array.isArray(s.chiavi) ? s.chiavi : [];
  }

  // { pasti, giorno, ora, profile, digiuno } → i pasti accesi non registrati la cui ora è passata, in ordine.
  //   pasti    le righe di meals (almeno quelle del giorno: si guardano date e slot)
  //   giorno   'YYYY-MM-DD' di Roma
  //   ora      l'ora di Roma, 0-23
  //   profile  la riga di profiles (promemoria_pasti, pausa_*)
  //   digiuno  vero se il giorno è in fasting_days
  function pastiMancanti(ctx){
    ctx = ctx || {};
    var on = accesi(ctx.profile);
    if(!on.length || ctx.digiuno) return [];
    if(ctx.profile && Q.pausaAttivaIl(ctx.profile, ctx.giorno, 'cibo')) return [];
    var fatti = registrati(ctx.pasti, ctx.giorno);
    var ora = Number(ctx.ora);
    if(isNaN(ora)) return [];
    var saltati = saltatiDi(ctx.profile, ctx.giorno);
    return PASTI.filter(function(p){ return on.indexOf(p.slot) >= 0 && fatti.indexOf(p.slot) < 0 && saltati.indexOf('pasto:' + p.slot) < 0 && p.entro <= ora; });
  }

  // Il pasto da avvisare in questo giro: quello la cui ora è esattamente `ora` (il cron passa ogni ora,
  // e un avviso per la colazione alle 15 sarebbe un avviso in più: alle 15 si parla del pranzo)
  function pastoMancante(ctx){
    var m = pastiMancanti(ctx).filter(function(p){ return p.entro === Number(ctx && ctx.ora); });
    return m[0] || null;
  }

  // L'avviso: breve, nella voce del coach (prima persona, del tu, niente nome: il nome sta nel titolo
  // perché è lui che bussa). Mai la parola «errore».
  function testoAvviso(pasto, coachName){
    var p = typeof pasto === 'string' ? pastoPer(pasto) : pasto;
    if(!p) return null;
    return {
      titolo: (coachName || 'Il coach') + ' · ' + p.breve,
      corpo: 'Non vedo ancora ' + p.nome + ' di oggi. Se l’hai fatt' + (p.slot === 'colazione' || p.slot === 'cena' ? 'a' : 'o') + ', registral' + (p.slot === 'colazione' || p.slot === 'cena' ? 'a' : 'o') + ' adesso: ci metti un minuto.',
      slot: p.slot,
    };
  }

  // ── Notifiche 180: un avviso solo per ora, con tutto quello che manca ──
  // profiles.promemoria_altri: text[] fra pesata e integratori. Nulla o vuoto = spenti.
  function altriAccesi(profile){
    var v = profile && profile.promemoria_altri;
    return Array.isArray(v) ? ALTRI.filter(function(s){ return v.indexOf(s) >= 0; }) : [];
  }

  // Gli integratori attivi non segnati, fra quelli con l'orario nella finestra di questo giro: ognuno si
  // ricorda una volta sola (alle 10 quelli fino alle 10, alle 15 quelli dopo le 10, alle 22 tutto il resto della giornata).
  //   supps  le righe di supplements { id, name, slot 'HH:MM', active } · presi  le righe di supplements_log del giorno
  function integratoriMancanti(supps, presi, ora){
    var i = PASTI.map(function(p){ return p.entro; }).indexOf(Number(ora));
    if(i < 0) return [];
    var hh = function(n){ return (n < 10 ? '0' : '') + n + ':00'; };
    var da = i === 0 ? '' : hh(PASTI[i - 1].entro), a = i === PASTI.length - 1 ? '99:99' : hh(PASTI[i].entro);
    return (supps || []).filter(function(s){
      if(!s || !s.active || !/^\d\d:\d\d$/.test(s.slot || '') || s.slot <= da || s.slot > a) return false;
      return !(presi || []).some(function(l){ return !l.is_extra && ((l.supplement_id && l.supplement_id === s.id) || l.supplement_name === s.name); });
    });
  }

  // Giorni dall'ultima pesata se è ora di pesarsi, altrimenti null. Mai pesato (o niente nella finestra letta) = -1.
  function pesataDovuta(pesate, giorno, profile){
    var soglia = SOGLIE_PESATA[profile && profile.weight_tracking_mode] || SOGLIE_PESATA.flexible;
    var ultima = (pesate || []).reduce(function(m, r){ return r && r.weight_kg != null && r.date <= giorno && r.date > m ? r.date : m; }, '');
    if(!ultima) return -1;
    var n = Math.round((Date.parse(giorno + 'T12:00:00Z') - Date.parse(ultima + 'T12:00:00Z')) / 86400000);
    return n >= soglia ? n : null;
  }

  // Le voci dell'avviso di quest'ora: [{ chiave, tipo, … }]. `chiave` è quella di promemoria_inviati (una volta al giorno).
  //   ctx = { pasti, giorno, ora, profile, digiuno, supps, presi, pesate, inviati: [chiavi già mandate oggi] }
  function vociAvviso(ctx){
    ctx = ctx || {};
    var ora = Number(ctx.ora), altri = altriAccesi(ctx.profile), voci = [];
    var pausa = function(m){ return !!(ctx.profile && Q.pausaAttivaIl(ctx.profile, ctx.giorno, m)); };
    if(ora === ORA_PESATA && altri.indexOf('pesata') >= 0 && !pausa('pesate')){
      var g = pesataDovuta(ctx.pesate, ctx.giorno, ctx.profile);
      if(g != null) voci.push({ chiave:'pesata', tipo:'pesata', giorni:g });
    }
    var p = pastoMancante(ctx);
    if(p) voci.push({ chiave:p.slot, tipo:'pasto', slot:p.slot });
    if(altri.indexOf('integratori') >= 0 && !ctx.digiuno && !pausa('cibo')){
      var saltati = saltatiDi(ctx.profile, ctx.giorno);
      var n = integratoriMancanti(ctx.supps, ctx.presi, ora).filter(function(s){ return saltati.indexOf('int:' + s.id) < 0; }).length;
      if(n) voci.push({ chiave:'integratori_' + ora, tipo:'integratori', n:n });
    }
    return voci.filter(function(v){ return (ctx.inviati || []).indexOf(v.chiave) < 0; });
  }

  // Un avviso solo per tutte le voci: { titolo, corpo, tag, apri }. `apri` è cosa apre il tocco (?apri=…).
  function testoVoci(voci, coachName){
    if(!voci || !voci.length) return null;
    var chi = coachName || 'Il coach';
    var pes = voci.filter(function(v){ return v.tipo === 'pesata'; })[0];
    if(pes) return { titolo: chi + ' · Pesata', tag:'pesata', apri:'pesata',
      corpo: (pes.giorni < 0 ? 'Non vedo pesate recenti.' : pes.giorni === 1 ? 'L’ultima pesata è di ieri.' : 'Sono passati ' + pes.giorni + ' giorni dall’ultima pesata.') + ' Sali sulla bilancia prima di colazione.' };
    var pasto = voci.filter(function(v){ return v.tipo === 'pasto'; })[0], integ = voci.filter(function(v){ return v.tipo === 'integratori'; })[0];
    var quanti = integ ? (integ.n === 1 ? '1 integratore' : integ.n + ' integratori') : '';
    if(pasto){
      var p = pastoPer(pasto.slot), la = p.slot === 'pranzo' ? 'lo' : 'la';
      return { titolo: chi + ' · ' + p.breve + (integ ? ' e integratori' : ''), tag:'pasto-' + p.slot, apri:'conferma',
        corpo: 'Non vedo ancora ' + p.nome + ' di oggi' + (integ ? ' e ' + quanti + '. Tocca qui e li confermi.' : '. Tocca qui e ' + la + ' confermi.') };
    }
    return { titolo: chi + ' · Integratori', tag:'integratori', apri:'conferma', corpo: (integ.n === 1 ? 'Manca ' : 'Mancano ') + quanti + ' da segnare. Tocca qui e confermi.' };
  }

  // L'ora e il giorno di Roma per un istante (il cron ragiona in UTC)
  function oraRoma(ts){
    var d = new Date(ts == null ? Date.now() : ts);
    var ore = Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour:'2-digit', hourCycle:'h23' }).format(d));
    var parti = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year:'numeric', month:'2-digit', day:'2-digit' }).format(d);
    return { ora: ore, giorno: parti };
  }

  return { TZ: TZ, PASTI: PASTI, SLOT: SLOT, ORE: ORE, pastoPer: pastoPer, accesi: accesi, registrati: registrati,
    pastiMancanti: pastiMancanti, pastoMancante: pastoMancante, testoAvviso: testoAvviso, oraRoma: oraRoma,
    ALTRI: ALTRI, ORA_PESATA: ORA_PESATA, SOGLIE_PESATA: SOGLIE_PESATA, altriAccesi: altriAccesi, integratoriMancanti: integratoriMancanti,
    pesataDovuta: pesataDovuta, saltatiDi: saltatiDi, vociAvviso: vociAvviso, testoVoci: testoVoci };
})();
if(typeof module === 'object' && module && module.exports) module.exports = ZTPromemoria;
