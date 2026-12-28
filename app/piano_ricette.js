// ═══════════════════════════════════════════════════════════
// NUTRITION · LE RICETTE NEL PIANO (Nutrition 320, 28 dicembre 2026)
// ═══════════════════════════════════════════════════════════
// Il piano della settimana parte dalle ricette confermate e da quello che c'è in casa. Pirsi sceglie quale ricetta in quale giorno e
// inventa i piatti che restano; ingredienti, grammi e valori delle ricette li mette l'app (pianoRicettaPorzione), mai il coach.
// Il piano salvato non cambia forma (weekly_plan_meals): dal nome del piatto si torna alla ricetta con pianoRicettaDi.
const PIANO_RICETTE_MAX = 14, PIANO_RICETTE_QUOTA = 0.7;   // almeno 3 pasti su 10 sono piatti nuovi
const PIANO_PORZIONE = { min: 0.75, max: 1.6 };

// Quello che serve al prompt: ricette in ordine (prima quelle per cui c'è tutto), quante entrano nella settimana, cosa c'è in casa
async function pianoRicetteLeggi(nPasti){
  await Promise.all([ricetteCarica(), dispensaCarica()]);   // senza rete valgono le copie sul telefono
  return pianoRicetteDati(nPasti);
}
function pianoRicetteDati(nPasti){
  const inCasa = _dispensaMemoria().filter(d => d.in_casa).map(d => d.nome), manca = new Map();
  const ricette = _ricetteMemoria().filter(r => r.stato === 'confermata' && ricettaTotali(r).kcal > 0);
  ricette.forEach(r => manca.set(r, inCasa.length ? dispensaManca(r) : []));
  ricette.sort((a, b) => manca.get(a).length - manca.get(b).length || a.nome.localeCompare(b.nome, 'it'));
  const scelte = ricette.slice(0, PIANO_RICETTE_MAX);
  return { ricette: scelte, manca: scelte.map(r => manca.get(r)), inCasa, quante: Math.min(scelte.length, Math.floor(nPasti * PIANO_RICETTE_QUOTA)) };
}
function pianoRicettePrompt(casa, nPasti){
  const righe = [];
  if(casa.quante){
    righe.push(`RICETTE DELL'UTENTE (già scelte e confermate: sono sempre ammesse e vengono prima dei piatti nuovi):`,
      ...casa.ricette.map((r, i) => { const t = ricettaTotali(r), m = casa.manca[i]; return `${i + 1}. ${r.nome} (${Math.round(t.kcal)} kcal, ${Math.round(t.protein)}g P)${casa.inCasa.length ? (m.length ? ` manca ${m.length === 1 ? 'un ingrediente' : m.length + ' ingredienti'}` : ' ha tutto in casa') : ''}`; }),
      `Usane ${casa.quante}, una volta sola ciascuna, nei giorni e nei pasti dove stanno meglio${casa.inCasa.length ? '; nei primi giorni quelle per cui ha tutto in casa' : ''}. Per questi pasti scrivi solo il numero in "ricetta": nome, ingredienti e porzione li mette l'app. Gli altri ${nPasti - casa.quante} pasti sono PIATTI NUOVI, diversi dalle ricette.`, '');
  }
  if(casa.inCasa.length) righe.push(`IN CASA ADESSO: ${casa.inCasa.join(', ')}.`, 'Nei piatti nuovi parti da questi ingredienti quando ci stanno bene; il resto si compra. Regime ed esclusioni vengono sempre prima.', '');
  return righe;
}

// La porzione per quel pasto: verso le kcal del bersaglio, in quantità da cucina (5 g, mezzo pezzo). Valori ricalcolati sulle quantità vere
function pianoRicettaPorzione(r, kcal){
  const t = ricettaTotali(r), f = Math.min(PIANO_PORZIONE.max, Math.max(PIANO_PORZIONE.min, (Number(kcal) || t.kcal) / t.kcal));
  const ingredienti = r.ingredienti.map(i => {
    if(!i.quantity) return { ...i };
    const q = i.quantity * f, passo = i.unit === 'pz' ? 0.5 : q < 20 ? 1 : 5, quantity = Math.max(passo, Math.round(q / passo) * passo);
    return { ...i, quantity, ...ZTNutrizione.valoriPerQuantita(i, quantity) };
  });
  return { ingredienti, ...ricettaTotali({ ingredienti }) };
}
const _pianoRicettaRiga = (i) => `${i.name} ${_ricettaQta(i, 1)}`;
const _pianoRicettaChiave = (s) => String(s || '').trim().toLowerCase();

// Prima del controllo di sempre: i pasti che sono ricette si riempiono coi dati della ricetta. Mai una ricetta due volte se ce n'è una libera
function pianoRicetteRiempi(meals, casa, perMeal){
  if(!casa || !casa.ricette.length || !Array.isArray(meals)) return;
  const usate = new Set();
  meals.forEach(m => {
    if(!m || typeof m !== 'object') return;
    let r = casa.ricette[Number(m.ricetta) - 1] || casa.ricette.find(x => _pianoRicettaChiave(x.nome) === _pianoRicettaChiave(m.description));
    if(!r) return;
    let cambiata = false;
    if(usate.has(r)){ const libera = casa.ricette.find(x => !usate.has(x)); if(libera){ r = libera; cambiata = true; } }
    usate.add(r);
    const cena = String(m.slot || '').toLowerCase() === 'cena', p = pianoRicettaPorzione(r, perMeal[cena ? 'dinner' : 'lunch'].kcal);
    Object.assign(m, { description: r.nome, ingredients: p.ingredienti.map(_pianoRicettaRiga), kcal: p.kcal, protein: p.protein, carbs: p.carbs, fat: p.fat });
    if(cambiata || !String(m.explanation || '').trim()) m.explanation = `È una delle tue ricette: ho regolato la porzione sul tuo obiettivo ${cena ? 'della cena' : 'del pranzo'}.`;
  });
}

// ═══ Dal piatto del piano alla ricetta ═══
function pianoRicettaDi(nome){ const k = _pianoRicettaChiave(nome); return k ? _ricetteMemoria().find(r => r.stato === 'confermata' && _pianoRicettaChiave(r.nome) === k) || null : null; }
// Gli ingredienti veri di quel pasto, coi valori, dalle righe salvate nel piano; null se la ricetta non è più quella
function pianoRicettaItems(nome, righe){
  const r = pianoRicettaDi(nome); if(!r || !righe || righe.length !== r.ingredienti.length) return null;
  const items = r.ingredienti.map((i, n) => {
    if(righe[n] === _pianoRicettaRiga({ ...i, quantity: 0 })) return { ...i, quantity: 0 };
    const q = righe[n].startsWith(i.name + ' ') && /^([\d.,]+) (g|ml|pz)$/.exec(righe[n].slice(i.name.length + 1));
    return q && q[2] === i.unit && i.quantity > 0 ? { ...i, quantity: Number(q[1].replace(',', '.')), ...ZTNutrizione.valoriPerQuantita(i, Number(q[1].replace(',', '.'))) } : null;
  });
  return items.every(Boolean) ? items : null;
}
function pianoRicettaTasto(m){
  const r = pianoRicettaDi(m.name);
  return r ? `<button class="hs-btn rc-dal-piano" onclick="pianoRicettaApri('${esc(m.realId)}')">Come si prepara</button>` : '';
}
// La ricetta con le dosi di quel pasto del piano, non con quelle di una porzione
function pianoRicettaApri(idPasto){
  const pasti = Object.values(ST.pianoV4RealPlanCache || {}).flatMap(s => Object.values(s.mealsByDay || {}).flat()), m = pasti.find(x => String(x.realId) === idPasto), r = m && pianoRicettaDi(m.name);
  if(r) ricettaApri(r.id, pianoRicettaItems(m.name, m.ingredients));
}
// La riga nel tab Piano: da cosa parte la settimana
function pianoRicetteRigaHTML(){
  const { ricette, inCasa } = pianoRicetteDati(14), n = ricette.length, c = inCasa.length;
  return _hsRiga(n ? (n === 1 ? 'Parte da una tua ricetta' : `Parte da ${fmtNum(n)} tue ricette`) : 'Le tue ricette nel piano',
    n ? (c ? `${c === 1 ? 'Un ingrediente' : `${fmtNum(c)} ingredienti`} in casa. Il resto sono piatti nuovi` : 'Segna cosa hai in casa e ne tiene conto') : 'Quelle che tieni entrano nella prossima settimana che prepari', _hsBtn('Vedi', "showPage('ricette')"));
}
