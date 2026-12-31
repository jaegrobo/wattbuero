// Besucherzähler: läuft bei Netlify vor jeder HTML-Seite, ohne Cookies und ohne Skript im Browser (seit Januar 2027).
// Fällt er aus, kommt die Seite trotzdem: Gezählt wird erst nach dem Ausliefern, und onError überspringt ihn.
// Beschrieben in datenschutz.html, Abschnitt 03. Wird hier mehr gespeichert, muss der Text mit.
// netlify/lib/blobs.js neu erzeugen: npm i @netlify/blobs esbuild; echo 'export { getStore } from "@netlify/blobs";' > e.js;
//   npx esbuild e.js --bundle --format=esm --platform=node --minify --main-fields=module,main --alias:process=node:process
import { erhoehen, herkunft, seite, tagHeute, zaehlt } from '../lib/zaehlen.js';
import { speicher } from '../lib/speicher.js';

async function zaehlen(request, context) {
  try {
    await erhoehen(speicher(context), tagHeute(), seite(request) + '|' + herkunft(request));
  } catch (fehler) {
    console.log('Zähler: ' + fehler.message);
  }
}

export default async (request, context) => {
  const antwort = await context.next();
  try {
    const html = (antwort.headers.get('content-type') || '').startsWith('text/html');
    if ((antwort.status === 304 || (antwort.status === 200 && html)) && zaehlt(request)) {
      context.waitUntil(zaehlen(request, context));
    }
  } catch (fehler) {
    console.log('Zähler: ' + fehler.message);
  }
  return antwort;
};

export const config = { path: ['/', '/*.html'], onError: 'bypass' };
