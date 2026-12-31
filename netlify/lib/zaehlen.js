// Regeln des Besucherzählers. Gezählt werden Seitenaufrufe, keine Personen.
// Gespeichert wird je Tag nur "Seite|Herkunft": Anzahl. Keine IP-Adresse, keine Kennung, kein Browser, keine Uhrzeit.

const EIGENE = /(^|\.)wattbuero\.(de|com|global|store)$|(^|\.)wattbuero\.netlify\.app$/;
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|meta-external|headless|lighthouse|pagespeed|monitor|uptime|scan|fetch|curl|wget|python|java\/|go-http|axios|node/i;
// Marken für Links, z. B. in der Instagram-Bio: https://wattbuero.de/?von=ig
const MARKEN = { ig: 'instagram', fb: 'facebook', strava: 'strava' };
const MAX_EINTRAEGE = 300; // je Tag, Schutz gegen Müll in der Herkunft

export function tagHeute(jetzt = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(jetzt);
}

// Ist der Aufruf vermutlich ein Mensch, der eine Seite öffnet? Die Angaben werden nur geprüft, nicht gespeichert.
export function zaehlt(request) {
  const h = request.headers;
  const browser = h.get('user-agent') || '';
  if (request.method !== 'GET') return false;
  if (!browser.startsWith('Mozilla/') || BOT.test(browser)) return false;
  const ziel = h.get('sec-fetch-dest');
  if (ziel && ziel !== 'document') return false;
  if (/prefetch|prerender/i.test((h.get('sec-purpose') || '') + (h.get('purpose') || ''))) return false;
  return new URL(request.url).searchParams.get('von') !== 'ich'; // eigene Aufrufe über das Heim-Dashboard
}

export function herkunft(request) {
  const von = new URL(request.url).searchParams.get('von');
  if (von && Object.hasOwn(MARKEN, von)) return MARKEN[von];
  let host;
  try { host = new URL(request.headers.get('referer')).hostname.toLowerCase(); } catch { return 'direkt'; }
  if (EIGENE.test(host)) return 'intern';
  if (/(^|\.)instagram\.com$/.test(host)) return 'instagram';
  if (/(^|\.)facebook\.com$/.test(host)) return 'facebook';
  if (/(^|\.)strava\.com$/.test(host)) return 'strava';
  if (/(^|\.)google\.[a-z.]+$/.test(host)) return 'google';
  return /^[a-z0-9.-]{3,60}$/.test(host) ? host.replace(/^www\./, '') : 'sonstige';
}

export function seite(request) {
  const pfad = new URL(request.url).pathname;
  return pfad === '/index.html' ? '/' : pfad;
}

// Zähler für einen Tag um eins erhöhen. Schreiben zwei Aufrufe gleichzeitig, gewinnt einer, der andere versucht es neu.
export async function erhoehen(store, tag, schluessel) {
  for (let versuch = 0; versuch < 6; versuch++) {
    const alt = await store.getWithMetadata(tag, { type: 'json', consistency: 'strong' });
    const daten = alt?.data || {};
    if (!Object.hasOwn(daten, schluessel) && Object.keys(daten).length >= MAX_EINTRAEGE) {
      schluessel = schluessel.split('|')[0] + '|sonstige';
    }
    daten[schluessel] = (daten[schluessel] || 0) + 1;
    const { modified } = await store.setJSON(tag, daten, alt ? { onlyIfMatch: alt.etag } : { onlyIfNew: true });
    if (modified) return true;
    await new Promise((r) => setTimeout(r, 30 + Math.random() * 120));
  }
  return false;
}
