// Startstand von „OTT & SEBASTIAN Patentanwaltskanzlei“: keine Akten, Rechnungen, Projekte oder To-dos.
// Die Beispieldaten wurden am 07.12.2026 auf Wunsch gelöscht; erhalten sind nur die Vorlagen
// (Vollmacht, Erfindungsmeldung, Vertragsmuster), die als Werkzeug dienen.
import type { Kunde, Rechnung, Protokoll, Konzept, Beratungsvertrag, Vorlage, ToDoEintrag } from '../types'
import type { Projekt } from '../types/project'
import { addDays, uid, today } from '../lib/dates'

const rel = (tage: number) => addDays(today(), tage)

export const kanzleiWirtschaft: Kunde[] = []
export const kanzleiErbrecht: Kunde[] = []
export const kanzleiNachfolge: Kunde[] = []
export const kanzleiArbeitsrecht: Kunde[] = []
export const kanzleiSeminare: Kunde[] = []
export const kanzleiBankrecht: Kunde[] = []

export const kanzleiRechnungen: Rechnung[] = []
export const kanzleiProtokolle: Protokoll[] = []
export const kanzleiKonzepte: Konzept[] = []
export const kanzleiVertraege: Beratungsvertrag[] = []
export const kanzleiProjekte: Projekt[] = []
export const kanzleiTodos: ToDoEintrag[] = []

// ---------- Vorlagen ----------
const erfindungsmeldung = `ERFINDUNGSMELDUNG

Mandant / Arbeitgeber: {name}
Datum der Meldung: {datum}

1. Bezeichnung der Erfindung
______________________

2. Erfinder (Name, Anschrift, Anteil in %)
______________________

3. Welches technische Problem wird gelöst?
______________________

4. Wie wird es gelöst? (Beschreibung, Zeichnungen beifügen)
______________________

5. Bekannter Stand der Technik (Wettbewerbsprodukte, Veröffentlichungen)
______________________

6. Wurde die Erfindung bereits gezeigt, verkauft oder veröffentlicht? Wenn ja: wann und wo?
______________________

7. Geplante Nutzung und Märkte
______________________

Wichtig: Bitte vor der Anmeldung nichts veröffentlichen – sonst ist die Erfindung nicht mehr neu.

______________________
Unterschrift Erfinder`

const vertraulichkeit = `VERTRAULICHKEITSVEREINBARUNG

zwischen {name} („offenlegende Partei“)
und ______________________ („empfangende Partei“)

1. Gegenstand: Die offenlegende Partei stellt Informationen zu ______________________ zur Verfügung, um eine mögliche Zusammenarbeit zu prüfen.
2. Die empfangende Partei behandelt alle Informationen vertraulich, gibt sie nicht an Dritte weiter und nutzt sie nur zu dem genannten Zweck.
3. Ausgenommen sind Informationen, die nachweislich bereits öffentlich bekannt waren.
4. Es werden keine Rechte an Schutzrechten oder Erfindungen übertragen. Eine Patentanmeldung durch die empfangende Partei ist ausgeschlossen.
5. Laufzeit: 5 Jahre ab Unterzeichnung.

{ort}, den {datum}

______________________          ______________________`

const vollmachtDpma = `VOLLMACHT

Hiermit bevollmächtige(n) ich/wir, {name},

die OTT & SEBASTIAN Patentanwaltskanzlei, Jens Sebastian und Kollegen, Geranienweg 7, 42579 Heiligenhaus,

mich/uns in allen Angelegenheiten des gewerblichen Rechtsschutzes vor dem Deutschen Patent- und Markenamt, dem Bundespatentgericht, dem Europäischen Patentamt und dem Amt der Europäischen Union für geistiges Eigentum zu vertreten, insbesondere Anmeldungen einzureichen, Anträge zu stellen und zurückzunehmen, Gebühren zu zahlen und Zustellungen entgegenzunehmen.

Untervollmacht darf erteilt werden.

{ort}, den {datum}

______________________
Unterschrift`

const lizenzvertrag = `LIZENZVERTRAG

zwischen {name} („Lizenzgeber“)
und ______________________ („Lizenznehmer“)

§ 1 Vertragsschutzrechte
Patent DE ______________________ sowie zugehörige Auslandsschutzrechte.

§ 2 Lizenzumfang
Der Lizenzgeber räumt eine □ einfache □ ausschließliche Lizenz zur Herstellung und zum Vertrieb im Gebiet ______________________ ein.

§ 3 Lizenzgebühr
__ % vom Nettoverkaufspreis je Stück, abzurechnen vierteljährlich. Mindestlizenz: ______ € pro Jahr.

§ 4 Aufrechterhaltung
Der Lizenzgeber zahlt die Jahresgebühren und hält die Schutzrechte aufrecht.

§ 5 Laufzeit und Kündigung
Bis zum Ablauf des letzten Vertragsschutzrechts; Kündigung aus wichtigem Grund bleibt unberührt.

{ort}, den {datum}

______________________          ______________________
Lizenzgeber                      Lizenznehmer`

const mandatsvereinbarung = `MANDATSVEREINBARUNG

zwischen {name} und der OTT & SEBASTIAN Patentanwaltskanzlei

1. Gegenstand: Anmeldung, Verteidigung und Verwaltung von Schutzrechten für ______________________.
2. Vergütung: Stundenhonorar 290,00 € zzgl. USt; Amtsgebühren und Auslagen werden gesondert und ohne Aufschlag weiterberechnet.
3. Fristenüberwachung: Die Kanzlei überwacht alle amtlichen Fristen und erinnert rechtzeitig an Jahresgebühren und Verlängerungen.
4. Haftung: begrenzt auf 1.000.000 € je Schadensfall.

{ort}, den {datum}

______________________          ______________________
Mandant                          Kanzlei`

function vorlagen(): Vorlage[] {
  return [
    { id: uid('vl'), kategorie: 'vollmacht', name: 'Vollmacht DPMA / EPA / EUIPO', typ: 'Vollmacht', zuletztGeaendert: rel(-12), text: vollmachtDpma },
    { id: uid('vl'), kategorie: 'formulare', name: 'Erfindungsmeldung', typ: 'Formular', zuletztGeaendert: rel(-9), text: erfindungsmeldung },
    { id: uid('vl'), kategorie: 'vertraege', name: 'Vertraulichkeitsvereinbarung', typ: 'Vertrag', zuletztGeaendert: rel(-20), text: vertraulichkeit },
    { id: uid('vl'), kategorie: 'vertraege', name: 'Lizenzvertrag (Patent)', typ: 'Vertrag', zuletztGeaendert: rel(-20), text: lizenzvertrag },
    { id: uid('vl'), kategorie: 'vertraege', name: 'Mandatsvereinbarung', typ: 'Vertrag', zuletztGeaendert: rel(-30), text: mandatsvereinbarung },
  ]
}
export const kanzleiVorlagen = vorlagen
export const kanzleiVorlagenBeratung: Vorlage[] = vorlagen()
