// La pesata che arriva da sola (Notifiche 180): POST /pesata senza rete, con fetch finto per il REST di Supabase.
//   TZ=UTC node worker/test/prova_pesata.mjs
import { handlePesata, leggiPeso } from '../src/pesata.js';
import { readFileSync } from 'node:fs';

let ko = 0;
const atteso = (nome, got, exp) => {
  const ok = JSON.stringify(got) === JSON.stringify(exp);
  if (!ok) ko++;
  console.log((ok ? '  OK  ' : '  KO  ') + nome.padEnd(66), JSON.stringify(got), ok ? '' : '≠ atteso ' + JSON.stringify(exp));
};
const T = '11111111-aaaa-4aaa-8aaa-111111111111', U = '22222222-aaaa-4aaa-8aaa-222222222222';
const ENV = { SUPABASE_SERVICE_ROLE_KEY: 'finta', LIMITE_COACH: { limit: async () => ({ success: true }) } };
const NOTTE = Date.parse('2026-12-24T23:30:00Z');   // a Roma è già il 25
function mondo(pesate = [{ date: '2026-12-20', weight_kg: 72 }], o = {}) {
  const scritture = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url)), tab = u.pathname.split('/').pop(), metodo = init.method || 'GET';
    const res = (b, s = 200) => new Response(b == null ? '' : JSON.stringify(b), { status: s });
    if (o.guasta === tab) return res({ message: 'boom' }, 500);
    if (metodo === 'GET' && tab === 'profiles') return res(u.searchParams.get('pesata_token') === 'eq.' + T ? [{ id: U }] : []);
    if (metodo === 'GET') return res(pesate.slice(-1));
    const body = JSON.parse(init.body);
    if (metodo === 'PATCH') { scritture.push([tab, u.searchParams.get('id'), body]); return o.patchKo ? res({}, 500) : res(null); }
    const c = body[0];
    if (pesate.some((p) => p.date === c.date)) return res([], 200);
    pesate.push(c); scritture.push([tab, c]); return res([c], 201);
  };
  return { pesate, scritture };
}
const chiama = async (corpo, { t = T, metodo = 'POST', env = ENV } = {}) => {
  const r = await handlePesata(new Request('https://x.dev/pesata?t=' + t, { method: metodo, body: metodo === 'POST' ? (typeof corpo === 'string' ? corpo : JSON.stringify(corpo)) : undefined }), env, { nowTs: NOTTE });
  return [r.status, (await r.json()).esito];
};

atteso('leggiPeso: virgola, unità, numero, vuoto', [leggiPeso('72,4 kg'), leggiPeso(72.449), leggiPeso('71.9'), leggiPeso(''), leggiPeso(null)], [72.4, 72.45, 71.9, null, null]);
atteso('leggiPeso: campione intero, come testo e come oggetto', [leggiPeso('Peso 72,65 kg 24/12/2026, 06:11'), leggiPeso('24 dic 2026, 06:11\n72,65\u00a0kg'), leggiPeso({ value: 72.65, unit: 'kg', startDate: '2026-12-24T06:11:00' }), leggiPeso(['72,65 kg'])], [72.65, 72.65, 72.65, 72.65]);
atteso('leggiPeso: più numeri senza kg → non si indovina', Number.isNaN(leggiPeso('24/12/2026 06:55')), true);
{ const m = mondo(); atteso('corpo non JSON col campione → salvata; ambiguo → 422', [await chiama({ peso: '24/12/2026 06:55' }), (await chiama('Peso: 72,65 kg, 24/12/2026 06:11'))[0], m.pesate.at(-1).weight_kg], [[422, 'formato'], 200, 72.65]); }
{
  const m = mondo();
  const r = await chiama({ peso: '72,4 kg' });
  atteso('pesata nuova: 200, scritta oggi (giorno di Roma) e nel profilo', [r[0], m.scritture], [200, [['weight_logs', { user_id: U, date: '2026-12-25', weight_kg: 72.4 }], ['profiles', 'eq.' + U, { weight_kg: 72.4 }]]]);
  const r2 = await chiama({ peso: 72.9 });
  atteso('seconda volta oggi: 200, resta la prima, profilo intatto', [r2[0], m.scritture.length, m.pesate.at(-1).weight_kg], [200, 2, 72.4]);
}
{ const m = mondo([]); atteso('mai pesato: si scrive', [(await chiama({ peso: 80 }))[0], m.pesate.length], [200, 1]); }
{ const m = mondo(undefined, { patchKo: true }); atteso('profilo che non si scrive: la pesata resta', [(await chiama({ peso: 72 }))[0], m.pesate.length], [200, 2]); }
{
  const m = mondo();
  atteso('niente peso → 200 niente', [await chiama({ peso: '' }), await chiama({}), await chiama('')], [[200, 'niente'], [200, 'niente'], [200, 'niente']]);
  atteso('libbre al posto dei chili → 422', await chiama({ peso: 159 }), [422, 'lontano']);
  atteso('fuori misura → 422', await chiama({ peso: 5 }), [422, 'peso']);
  atteso('token sconosciuto 404, malformato 400', [await chiama({ peso: 72 }, { t: T.replace(/1/g, '3') }), await chiama({ peso: 72 }, { t: 'x' })], [[404, 'collegamento'], [400, 'collegamento']]);
  atteso('corpo rotto 400, troppo grande 413, GET 405', [(await chiama('{no'))[0], (await chiama('x'.repeat(30000)))[0], (await chiama(null, { metodo: 'GET' }))[0]], [400, 413, 405]);
  atteso('a raffica → 429', (await chiama({ peso: 72 }, { env: { ...ENV, LIMITE_COACH: { limit: async () => ({ success: false }) } } }))[0], 429);
  atteso('nessuno di questi ha scritto niente', m.scritture.length, 0);
}
{ mondo(undefined, { guasta: 'weight_logs' }); atteso('Supabase guasto: 5xx, mai 200', (await chiama({ peso: 72 }))[0] >= 500, true); }
atteso('il peso non va mai nei log', /console\.log\([^\n]*\$\{(peso|corpo|grezzo)/.test(readFileSync(new URL('../src/pesata.js', import.meta.url), 'utf8')), false);
console.log(ko ? `\n${ko} controlli KO` : '\ntutto OK');
process.exit(ko ? 1 : 0);
