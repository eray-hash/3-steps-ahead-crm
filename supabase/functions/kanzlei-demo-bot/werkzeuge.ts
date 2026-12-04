// Werkzeuge des Kanzlei-Assistenten der Vorführung — dieselben Fähigkeiten wie beim Mayer-Assistenten,
// aber auf dem Beispieldaten-Stand des jeweiligen Chats (Tabelle demo_kanzlei_chat). Jede Änderung bleibt
// in diesem Chat gespeichert, bis /neu den Ausgangsstand wiederherstellt.

export type Akte = {
  id: string
  bereich: string
  mandant: string
  ansprechpartner?: string
  email?: string
  telefon?: string
  prioritaet?: string
  status?: string
  verantwortlich?: string
  frist?: { datum?: string; was?: string; erledigt?: boolean }
  verlauf: string[]
  dokumente: string[]
}
export type Todo = { id: string; aufgabe: string; mandant?: string; zustaendig?: string; erledigenBis?: string; prio?: string; stand?: string; erledigt?: boolean }
export type Termin = { id: string; titel: string; datum: string; uhrzeit?: string; dauer?: number; mandant?: string; teilnehmer?: string; ort?: string }
export type Rechnung = { nr: string; mandant: string; netto: number; brutto: number; status: string; datum: string; zahlungsziel?: string; leistung?: string }
export type Stand = {
  heute: string
  akten: Akte[]
  rechnungen: Rechnung[]
  projekte: { name: string; verantwortlich?: string; aufgaben: { titel: string; status: string; zustaendig?: string; wiedervorlage?: string }[] }[]
  todos: Todo[]
  termine: Termin[]
  naechsteNr: number
}

export const BEREICHE = ['Patente', 'Marken', 'Designs', 'Durchsetzung & Verteidigung', 'Lizenzen & Schutzrechtsbewertung', 'Arbeitnehmererfinderrecht']
export const TEAM = ['Jens Sebastian', 'Markus Weber', 'Lena Schubert', 'Tobias Krämer']

/** Ausgangsstand aus den Beispieldaten, auf heute verschoben. */
// deno-lint-ignore no-explicit-any
export function ausgangsstand(daten: any, heute: string): Stand {
  const verschoben = verschiebe(JSON.stringify(daten), daten.stand, heute)
  const d = JSON.parse(verschoben)
  let n = 0
  return {
    heute,
    // deno-lint-ignore no-explicit-any
    akten: d.akten.map((a: any) => ({ ...a, id: `a${++n}`, verlauf: a.verlauf ?? [], dokumente: a.dokumente ?? [] })),
    rechnungen: d.rechnungen,
    projekte: d.projekte,
    // deno-lint-ignore no-explicit-any
    todos: d.todos.map((t: any, i: number) => ({ ...t, id: `t${i + 1}` })),
    termine: [],
    naechsteNr: 1040,
  }
}

const TAG = 86_400_000
/** Alle ISO-Daten (JJJJ-MM-TT) im Text um die Tage zwischen `von` und `nach` verschieben. */
export function verschiebe(text: string, von: string, nach: string): string {
  const tage = Math.round((Date.parse(nach) - Date.parse(von)) / TAG)
  if (!tage) return text
  return text.replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (iso) => new Date(Date.parse(iso) + tage * TAG).toISOString().slice(0, 10))
}

const klein = (s: string) => s.toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim()

/** Akte nach Mandant oder Ansprechpartner finden. Liefert die Akte oder eine Fehlermeldung. */
export function findeAkte(st: Stand, suche: string): Akte | string {
  const s = klein(suche)
  if (!s) return 'Bitte den Mandanten nennen.'
  const treffer = st.akten.filter((a) => klein(`${a.mandant} ${a.ansprechpartner ?? ''}`).includes(s))
  if (treffer.length === 1) return treffer[0]
  const woerter = s.split(' ').filter((w) => w.length >= 3)
  const lose = st.akten.filter((a) => woerter.every((w) => klein(`${a.mandant} ${a.ansprechpartner ?? ''}`).includes(w)))
  if (lose.length === 1) return lose[0]
  const liste = (treffer.length ? treffer : lose).slice(0, 6).map((a) => a.mandant)
  return liste.length ? `Mehrere Akten passen: ${liste.join('; ')}. Bitte genauer.` : `Keine Akte zu „${suche}“ gefunden.`
}

function findeTodo(st: Stand, suche: string): Todo | string {
  const s = klein(suche)
  const treffer = st.todos.filter((t) => klein(`${t.aufgabe} ${t.mandant ?? ''}`).includes(s))
  if (treffer.length === 1) return treffer[0]
  if (!treffer.length) return `Kein To-do zu „${suche}“ gefunden.`
  return `Mehrere To-dos passen: ${treffer.slice(0, 6).map((t) => t.aufgabe).join('; ')}. Bitte genauer.`
}

const datumOk = (d?: string) => !d || /^\d{4}-\d{2}-\d{2}$/.test(d)

export const WERKZEUGE = [
  {
    name: 'akte_anlegen',
    description: 'Legt eine neue Mandantenakte an (z. B. neue Anfrage, neuer Mandant).',
    input_schema: {
      type: 'object',
      properties: {
        bereich: { type: 'string', enum: BEREICHE },
        mandant: { type: 'string', description: 'Firma oder Name, ggf. mit Ort.' },
        ansprechpartner: { type: 'string' },
        email: { type: 'string' },
        telefon: { type: 'string' },
        verantwortlich: { type: 'string', enum: TEAM },
        sachverhalt: { type: 'string', description: 'Worum es geht, ein Satz. Kommt in den Verlauf.' },
      },
      required: ['bereich', 'mandant'],
    },
  },
  {
    name: 'akte_aendern',
    description: 'Ändert Status, Priorität, Zuständigkeit oder Kontaktdaten einer Akte.',
    input_schema: {
      type: 'object',
      properties: {
        mandant: { type: 'string', description: 'Mandant oder Ansprechpartner zum Finden der Akte.' },
        status: { type: 'string', description: 'Neuer Stand in Worten, z. B. „Anmeldung eingereicht“.' },
        prioritaet: { type: 'string', enum: ['Hoch', 'Mittel', 'Niedrig'] },
        verantwortlich: { type: 'string', enum: TEAM },
        ansprechpartner: { type: 'string' },
        email: { type: 'string' },
        telefon: { type: 'string' },
      },
      required: ['mandant'],
    },
  },
  {
    name: 'notiz_hinzufuegen',
    description: 'Schreibt eine Notiz in den Verlauf einer Akte (Telefonat, Besprechung, Stand).',
    input_schema: { type: 'object', properties: { mandant: { type: 'string' }, text: { type: 'string' } }, required: ['mandant', 'text'] },
  },
  {
    name: 'frist_setzen',
    description: 'Setzt oder verschiebt die Frist/Wiedervorlage einer Akte, oder hakt sie als erledigt ab.',
    input_schema: {
      type: 'object',
      properties: {
        mandant: { type: 'string' },
        datum: { type: 'string', description: 'JJJJ-MM-TT' },
        was: { type: 'string' },
        erledigt: { type: 'boolean', description: 'true = bestehende Frist abhaken' },
      },
      required: ['mandant'],
    },
  },
  {
    name: 'todo_anlegen',
    description: 'Legt ein To-do an.',
    input_schema: {
      type: 'object',
      properties: {
        aufgabe: { type: 'string' },
        mandant: { type: 'string' },
        zustaendig: { type: 'string', enum: TEAM },
        erledigen_bis: { type: 'string', description: 'JJJJ-MM-TT' },
        prio: { type: 'string', enum: ['A', 'B', 'C'] },
      },
      required: ['aufgabe'],
    },
  },
  {
    name: 'todo_aendern',
    description: 'Ändert, erledigt oder löscht ein To-do (gefunden über einen Suchbegriff aus Aufgabe oder Mandant).',
    input_schema: {
      type: 'object',
      properties: {
        suche: { type: 'string' },
        aufgabe: { type: 'string' },
        zustaendig: { type: 'string', enum: TEAM },
        erledigen_bis: { type: 'string', description: 'JJJJ-MM-TT' },
        prio: { type: 'string', enum: ['A', 'B', 'C'] },
        erledigt: { type: 'boolean' },
        loeschen: { type: 'boolean' },
      },
      required: ['suche'],
    },
  },
  {
    name: 'termin_anlegen',
    description: 'Trägt einen Termin in den Kanzleikalender ein (Mandantengespräch, Anhörung, Telefonat).',
    input_schema: {
      type: 'object',
      properties: {
        titel: { type: 'string' },
        datum: { type: 'string', description: 'JJJJ-MM-TT' },
        uhrzeit: { type: 'string', description: 'HH:MM' },
        dauer_minuten: { type: 'number' },
        mandant: { type: 'string' },
        teilnehmer: { type: 'string' },
        ort: { type: 'string' },
      },
      required: ['titel', 'datum'],
    },
  },
  {
    name: 'termin_absagen',
    description: 'Streicht einen eingetragenen Termin.',
    input_schema: { type: 'object', properties: { suche: { type: 'string' } }, required: ['suche'] },
  },
  {
    name: 'rechnung_erstellen',
    description: 'Erstellt eine Rechnung für einen Mandanten (19 % USt, Zahlungsziel 14 Tage) und schickt sie als PDF.',
    input_schema: {
      type: 'object',
      properties: { mandant: { type: 'string' }, leistung: { type: 'string' }, netto: { type: 'number', description: 'Nettobetrag in Euro' } },
      required: ['mandant', 'leistung', 'netto'],
    },
  },
  {
    name: 'rechnung_status',
    description: 'Ändert den Status einer Rechnung, z. B. auf Bezahlt.',
    input_schema: {
      type: 'object',
      properties: { nr: { type: 'string' }, status: { type: 'string', enum: ['Entwurf', 'Versendet', 'Bezahlt', 'Überfällig', 'Storniert'] } },
      required: ['nr', 'status'],
    },
  },
  {
    name: 'dokument_erstellen',
    description: 'Erstellt ein fertiges Schreiben als PDF im Briefkopf der Kanzlei (Brief an Mandant oder Amt, Protokoll, Angebot, Stellungnahme) und schickt es in den Chat. Den vollständigen Text schreibst du selbst.',
    input_schema: {
      type: 'object',
      properties: {
        art: { type: 'string', enum: ['Brief', 'Protokoll', 'Angebot', 'Stellungnahme', 'Aktennotiz'] },
        titel: { type: 'string', description: 'Überschrift, z. B. „Ihre Patentanmeldung DE 10 2025 …“' },
        empfaenger: { type: 'string', description: 'Anschrift, Zeilen mit Zeilenumbruch' },
        mandant: { type: 'string', description: 'Akte, in der das Dokument abgelegt wird' },
        text: { type: 'string', description: 'Vollständiger Text mit Anrede, ohne Grußformel' },
      },
      required: ['art', 'titel', 'text'],
    },
  },
  {
    name: 'datei_ablegen',
    description: 'Legt eine vom Nutzer geschickte Datei oder ein Foto in einer Akte ab.',
    input_schema: {
      type: 'object',
      properties: { mandant: { type: 'string' }, name: { type: 'string', description: 'Aussagekräftiger Dateiname' }, inhalt: { type: 'string', description: 'Ein Satz, was drinsteht' } },
      required: ['mandant', 'name'],
    },
  },
  {
    name: 'erinnerung_setzen',
    description: 'Erinnert den Nutzer zu einem Zeitpunkt per Telegram-Nachricht.',
    input_schema: {
      type: 'object',
      properties: { zeitpunkt: { type: 'string', description: 'Ortszeit Berlin, JJJJ-MM-TTTHH:MM' }, text: { type: 'string' } },
      required: ['zeitpunkt', 'text'],
    },
  },
  {
    name: 'mail_senden',
    description: 'Verschickt eine E-Mail — nur nachdem der Nutzer den Entwurf ausdrücklich freigegeben hat.',
    input_schema: {
      type: 'object',
      properties: { an: { type: 'string' }, betreff: { type: 'string' }, text: { type: 'string' } },
      required: ['an', 'betreff', 'text'],
    },
  },
]

export type Ergebnis = { text: string; pdf?: { name: string; art: string; titel: string; empfaenger?: string; text: string; rechnung?: { nr: string; leistung: string; netto: number; zahlungszielTage: number } }; erinnerung?: { zeitpunkt: string; text: string } }

const de = (iso?: string) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : iso ?? '')
const plus = (iso: string, tage: number) => new Date(Date.parse(iso) + tage * TAG).toISOString().slice(0, 10)

// deno-lint-ignore no-explicit-any
export function fuehreAus(st: Stand, name: string, e: any, wer: string): Ergebnis {
  const vermerk = (a: Akte, text: string) => a.verlauf.push(`${st.heute} ${text} (${wer})`)
  switch (name) {
    case 'akte_anlegen': {
      const id = `a${st.akten.length + 1}_${Date.now() % 100000}`
      const a: Akte = {
        id, bereich: e.bereich, mandant: e.mandant, ansprechpartner: e.ansprechpartner, email: e.email, telefon: e.telefon,
        prioritaet: 'Mittel', status: 'Erstkontakt', verantwortlich: e.verantwortlich ?? wer, verlauf: [], dokumente: [],
      }
      vermerk(a, `Akte angelegt${e.sachverhalt ? `: ${e.sachverhalt}` : ''}`)
      st.akten.push(a)
      return { text: `Akte „${a.mandant}“ im Bereich ${a.bereich} angelegt, zuständig ${a.verantwortlich}.` }
    }
    case 'akte_aendern': {
      const a = findeAkte(st, e.mandant)
      if (typeof a === 'string') return { text: `Fehler: ${a}` }
      const geaendert: string[] = []
      for (const f of ['status', 'prioritaet', 'verantwortlich', 'ansprechpartner', 'email', 'telefon'] as const) {
        if (e[f] !== undefined && e[f] !== '') {
          ;(a as Record<string, unknown>)[f] = e[f]
          geaendert.push(`${f} → ${e[f]}`)
        }
      }
      if (!geaendert.length) return { text: 'Fehler: Nichts zu ändern angegeben.' }
      vermerk(a, `Geändert: ${geaendert.join(', ')}`)
      return { text: `Akte „${a.mandant}“ geändert: ${geaendert.join(', ')}.` }
    }
    case 'notiz_hinzufuegen': {
      const a = findeAkte(st, e.mandant)
      if (typeof a === 'string') return { text: `Fehler: ${a}` }
      vermerk(a, `Notiz: ${e.text}`)
      return { text: `Notiz in der Akte „${a.mandant}“ gespeichert.` }
    }
    case 'frist_setzen': {
      const a = findeAkte(st, e.mandant)
      if (typeof a === 'string') return { text: `Fehler: ${a}` }
      if (e.erledigt) {
        a.frist = { ...(a.frist ?? {}), erledigt: true }
        vermerk(a, `Frist erledigt: ${a.frist.was ?? ''}`)
        return { text: `Frist bei „${a.mandant}“ als erledigt abgehakt.` }
      }
      if (!datumOk(e.datum) || !e.datum) return { text: 'Fehler: Datum als JJJJ-MM-TT angeben.' }
      a.frist = { datum: e.datum, was: e.was ?? a.frist?.was ?? 'Wiedervorlage', erledigt: false }
      vermerk(a, `Frist gesetzt auf ${de(e.datum)}: ${a.frist.was}`)
      return { text: `Frist bei „${a.mandant}“: ${de(e.datum)} – ${a.frist.was}.` }
    }
    case 'todo_anlegen': {
      if (!datumOk(e.erledigen_bis)) return { text: 'Fehler: Datum als JJJJ-MM-TT angeben.' }
      let mandant: string | undefined = e.mandant
      if (mandant) {
        const a = findeAkte(st, mandant)
        if (typeof a !== 'string') mandant = a.mandant
      }
      const t: Todo = { id: `t${st.todos.length + 1}_${Date.now() % 100000}`, aufgabe: e.aufgabe, mandant, zustaendig: e.zustaendig ?? wer, erledigenBis: e.erledigen_bis, prio: e.prio ?? 'B' }
      st.todos.push(t)
      return { text: `To-do angelegt: „${t.aufgabe}“${t.mandant ? ` (${t.mandant})` : ''}, ${t.zustaendig}${t.erledigenBis ? `, bis ${de(t.erledigenBis)}` : ''}, Prio ${t.prio}.` }
    }
    case 'todo_aendern': {
      const t = findeTodo(st, e.suche)
      if (typeof t === 'string') return { text: `Fehler: ${t}` }
      if (e.loeschen) {
        st.todos = st.todos.filter((x) => x !== t)
        return { text: `To-do „${t.aufgabe}“ gelöscht.` }
      }
      if (!datumOk(e.erledigen_bis)) return { text: 'Fehler: Datum als JJJJ-MM-TT angeben.' }
      if (e.aufgabe) t.aufgabe = e.aufgabe
      if (e.zustaendig) t.zustaendig = e.zustaendig
      if (e.erledigen_bis) t.erledigenBis = e.erledigen_bis
      if (e.prio) t.prio = e.prio
      if (e.erledigt !== undefined) t.erledigt = e.erledigt
      return { text: `To-do „${t.aufgabe}“ aktualisiert${t.erledigt ? ' (erledigt)' : ''}${t.erledigenBis ? `, bis ${de(t.erledigenBis)}` : ''}, ${t.zustaendig ?? ''}.` }
    }
    case 'termin_anlegen': {
      if (!datumOk(e.datum)) return { text: 'Fehler: Datum als JJJJ-MM-TT angeben.' }
      const kollision = st.termine.find((x) => x.datum === e.datum && x.uhrzeit && x.uhrzeit === e.uhrzeit)
      const t: Termin = { id: `k${st.termine.length + 1}`, titel: e.titel, datum: e.datum, uhrzeit: e.uhrzeit, dauer: e.dauer_minuten, mandant: e.mandant, teilnehmer: e.teilnehmer, ort: e.ort }
      st.termine.push(t)
      if (e.mandant) {
        const a = findeAkte(st, e.mandant)
        if (typeof a !== 'string') vermerk(a, `Termin ${de(e.datum)}${e.uhrzeit ? ` ${e.uhrzeit}` : ''}: ${e.titel}`)
      }
      return { text: `Termin eingetragen: ${de(t.datum)}${t.uhrzeit ? ` ${t.uhrzeit} Uhr` : ''} – ${t.titel}.${kollision ? ` Achtung: zur selben Zeit steht schon „${kollision.titel}“.` : ''}` }
    }
    case 'termin_absagen': {
      const s = klein(e.suche)
      const t = st.termine.find((x) => klein(`${x.titel} ${x.mandant ?? ''}`).includes(s))
      if (!t) return { text: `Fehler: Kein Termin zu „${e.suche}“.` }
      st.termine = st.termine.filter((x) => x !== t)
      return { text: `Termin „${t.titel}“ am ${de(t.datum)} gestrichen.` }
    }
    case 'rechnung_erstellen': {
      const a = findeAkte(st, e.mandant)
      if (typeof a === 'string') return { text: `Fehler: ${a}` }
      const netto = Math.round(Number(e.netto) * 100) / 100
      if (!(netto > 0)) return { text: 'Fehler: Nettobetrag fehlt.' }
      const nr = `PA-${st.heute.slice(0, 4)}-${st.naechsteNr++}`
      const r: Rechnung = { nr, mandant: a.mandant, netto, brutto: Math.round(netto * 119) / 100, status: 'Versendet', datum: st.heute, zahlungsziel: plus(st.heute, 14), leistung: e.leistung }
      st.rechnungen.push(r)
      a.dokumente.push(`Rechnung ${nr}.pdf`)
      vermerk(a, `Rechnung ${nr} über ${r.brutto.toLocaleString('de-DE')} € brutto erstellt`)
      const empfaenger = [a.mandant, a.ansprechpartner ? `z. Hd. ${a.ansprechpartner}` : ''].filter(Boolean).join('\n')
      return {
        text: `Rechnung ${nr} erstellt: ${netto.toLocaleString('de-DE')} € netto, ${r.brutto.toLocaleString('de-DE')} € brutto, fällig ${de(r.zahlungsziel)}. PDF folgt.`,
        pdf: { name: `Rechnung_${nr}.pdf`, art: 'Rechnung', titel: `Rechnung ${nr}`, empfaenger, text: `Für unsere Leistungen erlauben wir uns, wie folgt abzurechnen. Bitte überweisen Sie den Gesamtbetrag bis zum ${de(r.zahlungsziel)} unter Angabe der Rechnungsnummer.`, rechnung: { nr, leistung: e.leistung, netto, zahlungszielTage: 14 } },
      }
    }
    case 'rechnung_status': {
      const r = st.rechnungen.find((x) => x.nr.toLowerCase() === String(e.nr).toLowerCase().trim())
      if (!r) return { text: `Fehler: Rechnung ${e.nr} nicht gefunden.` }
      r.status = e.status
      return { text: `Rechnung ${r.nr} (${r.mandant}) steht jetzt auf „${r.status}“.` }
    }
    case 'dokument_erstellen': {
      let ablage = ''
      if (e.mandant) {
        const a = findeAkte(st, e.mandant)
        if (typeof a !== 'string') {
          a.dokumente.push(`${e.art} – ${e.titel}.pdf`)
          vermerk(a, `${e.art} erstellt: ${e.titel}`)
          ablage = ` und in der Akte „${a.mandant}“ abgelegt`
        }
      }
      const name = `${e.art}_${String(e.titel).replace(/[^\wäöüÄÖÜß -]+/g, '').trim().slice(0, 50).replace(/\s+/g, '_')}.pdf`
      return { text: `${e.art} „${e.titel}“ als PDF erstellt${ablage}. PDF folgt.`, pdf: { name, art: e.art, titel: e.titel, empfaenger: e.empfaenger, text: e.text } }
    }
    case 'datei_ablegen': {
      const a = findeAkte(st, e.mandant)
      if (typeof a === 'string') return { text: `Fehler: ${a}` }
      a.dokumente.push(e.name)
      vermerk(a, `Dokument abgelegt: ${e.name}${e.inhalt ? ` – ${e.inhalt}` : ''}`)
      return { text: `„${e.name}“ in der Akte „${a.mandant}“ abgelegt.` }
    }
    case 'erinnerung_setzen': {
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(e.zeitpunkt ?? '')) return { text: 'Fehler: Zeitpunkt als JJJJ-MM-TTTHH:MM angeben.' }
      return { text: `Erinnerung gesetzt für ${de(e.zeitpunkt.slice(0, 10))} um ${e.zeitpunkt.slice(11, 16)} Uhr: „${e.text}“.`, erinnerung: { zeitpunkt: e.zeitpunkt, text: e.text } }
    }
    case 'mail_senden': {
      return { text: `Vorführung: Die Mail an ${e.an} („${e.betreff}“) wurde NICHT wirklich verschickt. Im echten System geht sie jetzt über das Kanzleipostfach raus und landet im Verlauf der Akte.` }
    }
  }
  return { text: `Fehler: Unbekanntes Werkzeug ${name}.` }
}
