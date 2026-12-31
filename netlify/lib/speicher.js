import { getStore } from './blobs.js';

// Vorschau-Deploys zählen getrennt, damit Tests die echten Zahlen nicht verfälschen. Speicherort Frankfurt.
export function speicher(context) {
  const echt = context.deploy?.context === 'production';
  return getStore({ name: echt ? 'zaehler' : 'zaehler-test', region: 'eu-central-1' });
}
