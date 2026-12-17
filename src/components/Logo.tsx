// Logo der Kanzlei OTT & SEBASTIAN: das OS-Zeichen (Quelle: ip-os.com), daneben der Name als Text. Für ein
// neues Zeichen nur die Datei src/assets/logo/logo-original.png ersetzen und das Seitenverhältnis anpassen.
// Auf dunklem Untergrund `hell` setzen: dann liegt das Logo auf einer weißen Fläche, damit es sichtbar bleibt.
// `nurZeichen` lässt den Namen weg (schmale Kopfzeile am Handy).
import logoUrl from '../assets/logo/logo-original.png'

export const LOGO_URL = logoUrl
/** Seitenverhältnis des Zeichens (Breite / Höhe). */
export const LOGO_VERHAELTNIS = 374 / 400

export function Logo({ hoehe = 32, hell = false, nurZeichen = false, className = '' }: { hoehe?: number; hell?: boolean; nurZeichen?: boolean; className?: string }) {
  const bild = (
    <>
      <img src={logoUrl} alt={nurZeichen ? 'OTT & SEBASTIAN' : ''} style={{ height: hoehe, width: Math.round(hoehe * LOGO_VERHAELTNIS) }} className="block flex-shrink-0 select-none" draggable={false} />
      {!nurZeichen && (
        <span className="whitespace-nowrap text-left leading-tight text-slate-800" style={{ marginLeft: hoehe * 0.28 }}>
          <span className="block font-semibold tracking-wide" style={{ fontSize: Math.max(11, hoehe * 0.38) }}>OTT &amp; SEBASTIAN</span>
          {hoehe >= 26 && <span className="block text-slate-500" style={{ fontSize: Math.max(9, hoehe * 0.24) }}>Patentanwaltskanzlei</span>}
        </span>
      )}
    </>
  )
  if (!hell) return <span className={`inline-flex flex-shrink-0 items-center ${className}`}>{bild}</span>
  return <span className={`inline-flex flex-shrink-0 items-center rounded-lg bg-white px-2 py-1 ${className}`}>{bild}</span>
}
