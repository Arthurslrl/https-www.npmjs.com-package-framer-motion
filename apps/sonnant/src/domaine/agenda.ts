import { ajouterJours, type Jour } from './dates';

const echapper = (t: string): string => t.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');

/** Une ligne d'agenda ne dépasse pas 75 octets ; la suite commence par une espace. */
function plier(ligne: string): string {
  const encodeur = new TextEncoder();
  const morceaux: string[] = [];
  let courant = '';
  for (const c of ligne) {
    if (encodeur.encode(courant + c).length > (morceaux.length === 0 ? 75 : 74)) {
      morceaux.push(courant);
      courant = '';
    }
    courant += c;
  }
  return [...morceaux, courant].join('\r\n ');
}

/** Évènement d'une journée au format iCalendar, avec une alerte le matin à 9 h. */
export function evenementAgenda(e: { id: string; jour: Jour; titre: string; description: string; creeLe: Date }): string {
  const compact = (j: Jour) => j.replace(/-/g, '');
  const horodatage = e.creeLe.toISOString().replace(/[-:]|\.\d{3}/g, '');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sonnant//FR',
    'BEGIN:VEVENT',
    `UID:${e.id}@sonnant`,
    `DTSTAMP:${horodatage}`,
    `DTSTART;VALUE=DATE:${compact(e.jour)}`,
    `DTEND;VALUE=DATE:${compact(ajouterJours(e.jour, 1))}`,
    `SUMMARY:${echapper(e.titre)}`,
    `DESCRIPTION:${echapper(e.description)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${echapper(e.titre)}`,
    'TRIGGER;RELATED=START:PT9H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(plier)
    .join('\r\n');
}
