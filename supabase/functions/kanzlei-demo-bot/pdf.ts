// PDF-Dokumente der Vorführung: Brief, Protokoll, Schriftsatz, Angebot, Rechnung — mit dem Zeichen von
// OTT & SEBASTIAN im Kopf und dem Vermerk „Vorführung“ in der Fußzeile.
import { PDFDocument, type PDFFont, type PDFPage, rgb, StandardFonts } from 'npm:pdf-lib@1.17.1'
import { LOGO_MASSE, LOGO_PNG_BASE64 } from './logo.ts'

const MM = 72 / 25.4
const A4 = { b: 595.28, h: 841.89 }
const L = 25 * MM
const R = 20 * MM
const DUNKEL = rgb(0.13, 0.14, 0.16)
const GRAU = rgb(0.42, 0.45, 0.5)
const LINIE = rgb(0.82, 0.83, 0.85)

export type Dokument = {
  art: string
  titel: string
  empfaenger?: string
  betreffZeile?: string
  text: string
  /** Bei Rechnungen: Positionen und Nummer. */
  rechnung?: { nr: string; leistung: string; netto: number; zahlungszielTage: number }
  datum: string // TT.MM.JJJJ
  verfasser: string
}

function filter(font: PDFFont): (s: string) => string {
  const erlaubt = new Set(font.getCharacterSet())
  const ersatz: Record<string, string> = { '✓': 'x', '→': '->', '•': '-', '…': '...', ' ': ' ', ' ': ' ', ' ': ' ' }
  // Zeilenumbrüche bleiben stehen, sonst druckt der Brief „??“ statt eines Absatzes.
  return (s) => [...s.replace(/\r/g, '')].map((z) => (z === '\n' || erlaubt.has(z.codePointAt(0)!) ? z : ersatz[z] ?? (z === '\t' ? '  ' : '?'))).join('')
}

function umbrechen(text: string, font: PDFFont, groesse: number, breite: number): string[] {
  const aus: string[] = []
  for (const absatz of text.replace(/\r/g, '').split('\n')) {
    if (!absatz.trim()) {
      aus.push('')
      continue
    }
    let zeile = ''
    for (const wort of absatz.split(/\s+/)) {
      const probe = zeile ? `${zeile} ${wort}` : wort
      if (font.widthOfTextAtSize(probe, groesse) > breite && zeile) {
        aus.push(zeile)
        zeile = wort
      } else zeile = probe
    }
    aus.push(zeile)
  }
  return aus
}

const euro = (n: number) => `${n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EUR`

export async function erstellePdf(d: Dokument): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const normal = await doc.embedFont(StandardFonts.Helvetica)
  const fett = await doc.embedFont(StandardFonts.HelveticaBold)
  const s = filter(normal)
  const logo = await doc.embedPng(Uint8Array.from(atob(LOGO_PNG_BASE64), (c) => c.charCodeAt(0)))
  doc.setTitle(s(d.titel))
  doc.setAuthor('OTT & SEBASTIAN Patentanwaltskanzlei')
  doc.setCreator('Fundament CRM (Vorführung)')

  const seiten: PDFPage[] = []
  let seite!: PDFPage
  let y = 0
  const neueSeite = (erste: boolean) => {
    seite = doc.addPage([A4.b, A4.h])
    seiten.push(seite)
    const lh = 17 * MM
    const lb = (lh * LOGO_MASSE.breite) / LOGO_MASSE.hoehe
    seite.drawImage(logo, { x: A4.b - R - lb, y: A4.h - 18 * MM - lh, width: lb, height: lh })
    if (erste) {
      seite.drawText(s('OTT & SEBASTIAN Patentanwaltskanzlei'), { x: L, y: A4.h - 52 * MM, size: 7.5, font: normal, color: GRAU })
    }
    y = erste ? A4.h - 58 * MM : A4.h - 40 * MM
  }
  const platz = (h: number) => {
    if (y - h < 28 * MM) neueSeite(false)
  }
  const zeile = (text: string, groesse = 10.5, font = normal, farbe = DUNKEL, x = L) => {
    platz(groesse * 1.5)
    seite.drawText(s(text), { x, y, size: groesse, font, color: farbe })
    y -= groesse * 1.5
  }

  neueSeite(true)
  // Empfänger links, Datum rechts
  const empf = (d.empfaenger ?? '').split('\n').map((z) => z.trim()).filter(Boolean)
  const startY = y
  for (const z of empf.slice(0, 6)) zeile(z, 10.5)
  const datumText = s(`Datum: ${d.datum}`)
  seite.drawText(datumText, { x: A4.b - R - normal.widthOfTextAtSize(datumText, 9.5), y: startY, size: 9.5, font: normal, color: GRAU })
  if (d.rechnung) {
    const nr = s(`Rechnungsnummer: ${d.rechnung.nr}`)
    seite.drawText(nr, { x: A4.b - R - normal.widthOfTextAtSize(nr, 9.5), y: startY - 14, size: 9.5, font: normal, color: GRAU })
  }
  y = Math.min(y, startY - 30) - 18

  zeile(d.titel, 14, fett)
  if (d.betreffZeile) zeile(d.betreffZeile, 10.5, fett, GRAU)
  y -= 8

  if (d.rechnung) {
    const r = d.rechnung
    const ust = Math.round(r.netto * 0.19 * 100) / 100
    const breite = A4.b - L - R
    seite.drawLine({ start: { x: L, y: y + 4 }, end: { x: L + breite, y: y + 4 }, thickness: 0.8, color: LINIE })
    y -= 10
    seite.drawText('Leistung', { x: L, y, size: 9.5, font: fett, color: DUNKEL })
    seite.drawText('Betrag', { x: L + breite - fett.widthOfTextAtSize('Betrag', 9.5), y, size: 9.5, font: fett, color: DUNKEL })
    y -= 16
    for (const z of umbrechen(s(r.leistung), normal, 10.5, breite - 110)) zeile(z)
    const netto = euro(r.netto)
    seite.drawText(netto, { x: L + breite - normal.widthOfTextAtSize(netto, 10.5), y: y + 15.75, size: 10.5, font: normal, color: DUNKEL })
    y -= 6
    seite.drawLine({ start: { x: L, y: y + 6 }, end: { x: L + breite, y: y + 6 }, thickness: 0.8, color: LINIE })
    for (const [a, b, f] of [['Nettobetrag', euro(r.netto), normal], ['Umsatzsteuer 19 %', euro(ust), normal], ['Gesamtbetrag', euro(r.netto + ust), fett]] as [string, string, PDFFont][]) {
      y -= 4
      seite.drawText(a, { x: L + breite - 220, y, size: 10.5, font: f, color: DUNKEL })
      seite.drawText(b, { x: L + breite - f.widthOfTextAtSize(b, 10.5), y, size: 10.5, font: f, color: DUNKEL })
      y -= 15
    }
    y -= 14
  }

  for (const z of umbrechen(s(d.text), normal, 10.5, A4.b - L - R)) zeile(z)
  y -= 10
  zeile('Mit freundlichen Grüßen', 10.5)
  y -= 14
  zeile(d.verfasser, 10.5, fett)
  zeile('Patentanwalt · OTT & SEBASTIAN', 9.5, normal, GRAU)

  seiten.forEach((p, i) => {
    p.drawLine({ start: { x: L, y: 18 * MM }, end: { x: A4.b - R, y: 18 * MM }, thickness: 0.6, color: LINIE })
    p.drawText(s('Vorführung · erstellt mit Fundament CRM'), { x: L, y: 13 * MM, size: 7.5, font: normal, color: GRAU })
    const sz = `Seite ${i + 1} von ${seiten.length}`
    p.drawText(sz, { x: A4.b - R - normal.widthOfTextAtSize(sz, 7.5), y: 13 * MM, size: 7.5, font: normal, color: GRAU })
  })
  return await doc.save()
}
