// Gibt die Tageszahlen an den homeserver: /zaehler-daten?ab=JJJJ-MM-TT, höchstens 62 Tage.
// Nur mit Schlüssel (Umgebungsvariable ZAEHLER_SCHLUESSEL bei Netlify), sonst 404.
import { tagHeute } from '../lib/zaehlen.js';
import { speicher } from '../lib/speicher.js';

const nichtDa = () => new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });

async function gleich(a, b) {
  const hash = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = [await hash(a), await hash(b)];
  return x.reduce((d, v, i) => d | (v ^ y[i]), 0) === 0;
}

export default async (request, context) => {
  const schluessel = Netlify.env.get('ZAEHLER_SCHLUESSEL') || '';
  const gesendet = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (schluessel.length < 32 || !(await gleich(gesendet, schluessel))) return nichtDa();

  const heute = tagHeute();
  const ab = new URL(request.url).searchParams.get('ab') || heute;
  if (!/^\d{4}-\d\d-\d\d$/.test(ab) || Number.isNaN(Date.parse(ab))) return new Response('ab fehlt', { status: 400 });
  const tage = [];
  for (let t = Date.parse(ab); tage.length < 62; t += 864e5) {
    const tag = new Date(t).toISOString().slice(0, 10);
    if (tag > heute) break;
    tage.push(tag);
  }
  const store = speicher(context);
  const werte = await Promise.all(tage.map((t) => store.get(t, { type: 'json', consistency: 'strong' })));
  const antwort = {};
  tage.forEach((t, i) => { if (werte[i]) antwort[t] = werte[i]; });
  return Response.json({ bis: tage.at(-1) || null, heute, tage: antwort }, { headers: { 'cache-control': 'no-store' } });
};

export const config = { path: '/zaehler-daten' };
