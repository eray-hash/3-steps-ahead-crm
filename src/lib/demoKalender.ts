// Kalender der Vorführfassung: Termine liegen nur im Speicher dieses Browserfensters (keine Datenbank).
// Startet leer; die Beispieltermine wurden am 07.12.2026 gelöscht.
import type { Termin, Kollege } from './kalenderDb'

export const DEMO_EMAIL = 'j.sebastian@3stepsahead.de'

export const DEMO_TEAM: Kollege[] = [
  { name: 'Jens Sebastian', email: DEMO_EMAIL },
]

export const demoTermine: Termin[] = []
