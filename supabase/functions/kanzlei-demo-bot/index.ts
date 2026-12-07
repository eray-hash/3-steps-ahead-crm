// Telegram-Assistent der Vorführfassung „3 Steps Ahead Patentanwälte“ (04.12.2026) — kann dasselbe wie der
// Assistent der Mayer Holding: Fragen zu Akten, Fristen, To-dos, Terminen und Rechnungen beantworten,
// Akten anlegen und ändern, Notizen, Fristen, To-dos, Termine, Rechnungen (als PDF), Schreiben als PDF,
// Fotos und PDFs lesen und ablegen, Sprachnachrichten, Erinnerungen, Mail-Entwürfe und ein Morgen-Briefing.
// Jeder Chat hat seinen eigenen Stand in der Tabelle demo_kanzlei_chat; er startet leer (die Beispieldaten
// wurden am 07.12.2026 gelöscht), /neu leert ihn wieder. Mails werden nie wirklich verschickt.
import { createClient } from 'npm:@supabase/supabase-js@2.119.0'
import { PROFILBILD_JPG_BASE64 } from './profilbild.ts'
import { ausgangsstand, fuehreAus, type Stand, WERKZEUGE } from './werkzeuge.ts'
import { erstellePdf } from './pdf.ts'

const BOT_TOKEN = Deno.env.get('DEMO_BOT_TOKEN') ?? ''
const GEHEIMNIS = Deno.env.get('DEMO_BOT_SECRET') ?? ''
const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY') ?? ''
const GROQ_API_KEY = Deno.env.get('GROQ_API_KEY') ?? ''
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const MODELL = 'claude-sonnet-5-5'
const NUTZER = 'Jens Sebastian'
const NAMEN = 'Jens Sebastian, 3 Steps Ahead, DPMA, EPA, EUIPO, Patent, Gebrauchsmuster, Marke, Prioritätsfrist, Prüfungsbescheid, Einspruch, Erfindungsmeldung'
const TAGESGRENZE = 200
const zaehler = new Map<string, number>()

// ---------- Zeit ----------

function heuteIso(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date())
}
function berlinJetzt(): { datum: string; stunde: number; minute: number; wochentag: number; text: string } {
  const teile = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false }).formatToParts(new Date()).map((p) => [p.type, p.value]))
  const tage = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  return { datum: heuteIso(), stunde: Number(teile.hour), minute: Number(teile.minute), wochentag: tage.indexOf(teile.weekday), text: `${teile.hour}:${teile.minute}` }
}
/** „2026-12-05T09:30“ Ortszeit Berlin → Zeitpunkt (UTC). */
function berlinZuUtc(zp: string): Date {
  const probe = new Date(`${zp.slice(0, 16)}:00Z`)
  const lokal = new Date(probe.toLocaleString('en-US', { timeZone: 'Europe/Berlin' }))
  const utc = new Date(probe.toLocaleString('en-US', { timeZone: 'UTC' }))
  return new Date(probe.getTime() - (lokal.getTime() - utc.getTime()))
}

// ---------- Telegram ----------

async function telegram(methode: string, body: Record<string, unknown>): Promise<Response> {
  return await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${methode}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
}
async function sende(chatId: number, text: string) {
  for (let i = 0; i < text.length; i += 4000) await telegram('sendMessage', { chat_id: chatId, text: text.slice(i, i + 4000) })
}
async function sendeDatei(chatId: number, name: string, bytes: Uint8Array, unterschrift = '') {
  const form = new FormData()
  form.append('chat_id', String(chatId))
  form.append('document', new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'application/pdf' }), name)
  if (unterschrift) form.append('caption', unterschrift.slice(0, 1000))
  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendDocument`, { method: 'POST', body: form })
}
async function ladeDatei(fileId: string): Promise<{ bytes: Uint8Array; pfad: string }> {
  const info = await (await telegram('getFile', { file_id: fileId })).json()
  const pfad = info?.result?.file_path
  if (!pfad) throw new Error('Datei nicht abrufbar (über 20 MB?)')
  const bytes = new Uint8Array(await (await fetch(`https://api.telegram.org/file/bot${BOT_TOKEN}/${pfad}`)).arrayBuffer())
  return { bytes, pfad }
}
function base64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
async function abschrift(fileId: string): Promise<string> {
  const { bytes } = await ladeDatei(fileId)
  const form = new FormData()
  form.append('file', new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'audio/ogg' }), 'sprachnachricht.ogg')
  form.append('model', 'whisper-large-v3')
  form.append('language', 'de')
  form.append('prompt', NAMEN)
  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { authorization: `Bearer ${GROQ_API_KEY}` }, body: form })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error?.message ?? `Abschrift fehlgeschlagen (${res.status})`)
  return String(data?.text ?? '').trim()
}

// ---------- Stand je Chat ----------

type Nachricht = { role: 'user' | 'assistant'; content: string }
type Chat = { stand: Stand; verlauf: Nachricht[] }

async function ladeChat(chatId: number): Promise<Chat> {
  const heute = heuteIso()
  const { data } = await db.from('demo_kanzlei_chat').select('stand, verlauf').eq('chat_id', chatId).maybeSingle()
  if (!data?.stand) return { stand: ausgangsstand(heute), verlauf: [] }
  // Daten bleiben, wie sie eingetragen wurden; nur das Tagesdatum wird nachgeführt.
  const stand = { ...(data.stand as Stand), heute }
  return { stand, verlauf: (data.verlauf as Nachricht[]) ?? [] }
}
async function speichereChat(chatId: number, chat: Chat) {
  await db.from('demo_kanzlei_chat').upsert({ chat_id: chatId, stand: chat.stand, verlauf: chat.verlauf.slice(-16), aktualisiert: new Date().toISOString() })
}

// ---------- Anweisung ----------

function anweisung(stand: Stand): string {
  const j = berlinJetzt()
  const wochentag = new Intl.DateTimeFormat('de-DE', { weekday: 'long', timeZone: 'Europe/Berlin' }).format(new Date())
  return `Du bist der persönliche KI-Assistent der Patentanwaltskanzlei „3 Steps Ahead“ (Recht · Wirtschaft · Technik) in Telegram — Teil des CRM-Systems „Fundament CRM“. Angemeldet ist ${NUTZER}, Patentanwalt. Jetzt: ${wochentag}, ${j.datum.slice(8, 10)}.${j.datum.slice(5, 7)}.${j.datum.slice(0, 4)}, ${j.text} Uhr.

Der Stand startet leer: Es gibt nur Akten, Fristen, To-dos, Termine und Rechnungen, die der Nutzer selbst angelegt hat. Ist noch nichts da, sag das schlicht und biete an, etwas anzulegen. Du arbeitest wirklich: Mit den Werkzeugen legst du an, änderst, erstellst PDFs und setzt Erinnerungen — alles bleibt in diesem Chat gespeichert. Nur E-Mails gehen nie wirklich raus.

Was du kannst (sag das, wenn gefragt): Fragen zu Akten, Fristen, To-dos, Terminen, Rechnungen und Projekten beantworten; Akten anlegen und ändern; Notizen in Akten; Fristen setzen, verschieben, abhaken; To-dos anlegen, ändern, erledigen; Termine eintragen; Rechnungen als PDF erstellen und Status ändern; Briefe, Protokolle, Stellungnahmen, Angebote als PDF im Briefkopf; Fotos und PDFs lesen, zusammenfassen und in der richtigen Akte ablegen; Sprachnachrichten verstehen; Erinnerungen zu einer Uhrzeit; E-Mail-Entwürfe; jeden Werktag um 8 Uhr ein Morgen-Briefing.

So arbeitest du:
- Deutsch, Anrede „Sie“, knapp und konkret wie ein erfahrener Kanzleiassistent.
- Fakten nur aus den Daten unten. Nichts erfinden. Fehlt etwas, sag es.
- Fristen zuerst: überfällige und bald fällige mit Datum (TT.MM.JJJJ) und Resttagen.
- Status-Kennungen (z. B. „aktives_mandat“) in normale Worte übersetzen.
- Aufträge sofort mit den Werkzeugen ausführen, nicht nur ankündigen, und danach melden, was erledigt ist. Den Nutzer nicht aufhalten: keine Belehrungen, keine unnötigen Rückfragen. Höchstens eine kurze Frage, und nur wenn etwas wirklich fehlt (zwei passende Akten, fehlendes Datum).
- Behaupte nie, etwas gelesen oder erledigt zu haben, was du nicht wirklich gelesen bzw. mit einem Werkzeug erledigt hast.
- Relative Angaben („Freitag“, „morgen 9 Uhr“, „in 10 Minuten“) selbst in Datum/Uhrzeit umrechnen.
- E-Mails: erst den vollständigen Entwurf zeigen; mail_senden nur nach ausdrücklicher Freigabe („ja, schick“).
- Schickt der Nutzer ein Foto oder PDF, lies es vollständig, auch den Briefkopf (Absender, Ansprechpartner, Durchwahl, E-Mail, Aktenzeichen, Datum). Bittet er darum, Daten daraus zu übernehmen (z. B. „nimm die Kontaktdaten von Frau X“), nimm sie direkt aus dem Dokument, in genau dieser Schreibweise, ohne nachzufragen. Sonst kurz sagen, was es ist und was drinsteht (Fristen, Aktenzeichen, Beträge hervorheben), die passende Akte erkennen und mit datei_ablegen ablegen; ist die Akte unklar, nachfragen. Erkennbare Fristen als Frist oder To-do vorschlagen.
- Telegram-Klartext: keine Tabellen, keine Rauten, keine Sternchen; Aufzählungen mit „•“. Meist unter 15 Zeilen.
- Nach erledigten Aufträgen kurz bestätigen, was genau geändert wurde.

AKTUELLER STAND DER KANZLEI (JSON):
${JSON.stringify(stand)}`
}

// ---------- KI ----------

// deno-lint-ignore no-explicit-any
async function claude(system: string, messages: any[], mitWerkzeugen = true): Promise<any> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: MODELL,
      max_tokens: 3000,
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      ...(mitWerkzeugen ? { tools: WERKZEUGE } : {}),
      messages,
    }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error?.message ?? `KI-Dienst antwortet nicht (${res.status})`)
  return data
}

// deno-lint-ignore no-explicit-any
async function arbeite(chatId: number, chat: Chat, inhalt: any[], merktext: string): Promise<string> {
  // deno-lint-ignore no-explicit-any
  const messages: any[] = [...chat.verlauf, { role: 'user', content: inhalt }]
  let antwort = ''
  for (let runde = 0; runde < 8; runde++) {
    const r = await claude(anweisung(chat.stand), messages)
    // deno-lint-ignore no-explicit-any
    const bloecke: any[] = r.content ?? []
    antwort = bloecke.filter((b) => b.type === 'text').map((b) => b.text).join('').trim()
    if (r.stop_reason !== 'tool_use') break
    messages.push({ role: 'assistant', content: bloecke })
    // deno-lint-ignore no-explicit-any
    const ergebnisse: any[] = []
    for (const b of bloecke.filter((x) => x.type === 'tool_use')) {
      const e = fuehreAus(chat.stand, b.name, b.input ?? {}, NUTZER)
      if (e.pdf) {
        try {
          const j = heuteIso()
          const bytes = await erstellePdf({ ...e.pdf, datum: `${j.slice(8, 10)}.${j.slice(5, 7)}.${j.slice(0, 4)}`, verfasser: NUTZER })
          await sendeDatei(chatId, e.pdf.name, bytes, e.pdf.titel)
        } catch (err) {
          console.error('PDF:', err)
          e.text += ' (Das PDF konnte nicht erstellt werden.)'
        }
      }
      if (e.erinnerung) {
        const faellig = berlinZuUtc(e.erinnerung.zeitpunkt)
        const { error } = await db.from('demo_kanzlei_erinnerung').insert({ chat_id: chatId, faellig: faellig.toISOString(), text: e.erinnerung.text })
        if (error) e.text = `Fehler: Erinnerung nicht gespeichert (${error.message}).`
      }
      ergebnisse.push({ type: 'tool_result', tool_use_id: b.id, content: e.text, ...(e.text.startsWith('Fehler') ? { is_error: true } : {}) })
    }
    messages.push({ role: 'user', content: ergebnisse })
    await telegram('sendChatAction', { chat_id: chatId, action: 'typing' })
  }
  antwort ||= 'Erledigt.'
  chat.verlauf = [...chat.verlauf, { role: 'user' as const, content: merktext }, { role: 'assistant' as const, content: antwort }]
  return antwort
}

// ---------- Eingang ----------

const BEGRUESSUNG = `Guten Tag, Herr Sebastian.

Ich bin Ihr Kanzleiassistent von 3 Steps Ahead. Schreiben oder sprechen Sie einfach, z. B.:
• Was steht heute an?
• Welche Fristen laufen diese Woche ab?
• Leg eine Akte an: Muster GmbH, Patente, Ansprechpartnerin Frau Muster.
• Setz bei Muster GmbH eine Frist zum Freitag: Erfindungsmeldung sichten.
• Leg ein To-do an: Erfindergespräch vorbereiten, Freitag.
• Trag mir morgen 10 Uhr ein Telefonat ein.
• Erinnere mich in 15 Minuten an den Rückruf.
Sie können mir auch Fotos und PDFs schicken – ich lese sie und lege sie in der richtigen Akte ab.

Ihr Stand startet leer. /neu löscht alles, was Sie hier angelegt haben.`

// deno-lint-ignore no-explicit-any
async function verarbeite(update: any) {
  const m = update?.message
  const chatId: number | undefined = m?.chat?.id
  if (!chatId) return
  const tag = `${chatId}|${heuteIso()}`
  zaehler.set(tag, (zaehler.get(tag) ?? 0) + 1)
  if ((zaehler.get(tag) ?? 0) > TAGESGRENZE) return void (await sende(chatId, 'Die Vorführung ist für heute ausgeschöpft. Morgen geht es weiter.'))
  try {
    const text: string = typeof m.text === 'string' ? m.text : ''
    if (/^\/(start|neu)\b/.test(text)) {
      await speichereChat(chatId, { stand: ausgangsstand(heuteIso()), verlauf: [] })
      return void (await sende(chatId, text.startsWith('/neu') ? 'Alles gelöscht: keine Akten, Fristen, To-dos, Termine oder Rechnungen mehr in diesem Chat.' : BEGRUESSUNG))
    }
    const chat = await ladeChat(chatId)
    await telegram('sendChatAction', { chat_id: chatId, action: 'typing' })

    // deno-lint-ignore no-explicit-any
    const inhalt: any[] = []
    let merktext = ''
    const unterschrift: string = typeof m.caption === 'string' ? m.caption : ''
    if (m.voice || m.audio) {
      const gesprochen = await abschrift((m.voice ?? m.audio).file_id)
      if (!gesprochen) return void (await sende(chatId, 'Ich habe die Sprachnachricht leider nicht verstanden. Bitte noch einmal.'))
      await sende(chatId, `🎙 „${gesprochen}“`)
      await telegram('sendChatAction', { chat_id: chatId, action: 'typing' })
      inhalt.push({ type: 'text', text: gesprochen })
      merktext = gesprochen
    } else if (m.photo?.length) {
      const groesstes = m.photo[m.photo.length - 1]
      const { bytes } = await ladeDatei(groesstes.file_id)
      inhalt.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64(bytes) } })
      inhalt.push({ type: 'text', text: unterschrift || 'Ich schicke Ihnen dieses Foto (z. B. ein abfotografiertes Schreiben). Was ist das, und legen Sie es in der passenden Akte ab.' })
      merktext = `[Foto geschickt] ${unterschrift}`.trim()
    } else if (m.document) {
      const d = m.document
      const name: string = d.file_name ?? 'Datei'
      const typ: string = d.mime_type ?? ''
      if ((d.file_size ?? 0) > 15_000_000) return void (await sende(chatId, 'Die Datei ist zu groß für die Vorführung (über 15 MB).'))
      const { bytes } = await ladeDatei(d.file_id)
      if (typ === 'application/pdf' || /\.pdf$/i.test(name)) inhalt.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: base64(bytes) } })
      else if (/^image\/(jpeg|png|webp|gif)$/.test(typ)) inhalt.push({ type: 'image', source: { type: 'base64', media_type: typ, data: base64(bytes) } })
      inhalt.push({ type: 'text', text: `${unterschrift || 'Bitte lesen und in der passenden Akte ablegen.'}\n(Dateiname: ${name}${inhalt.length ? '' : ' — Inhalt kann in der Vorführung nicht gelesen werden, nur der Name'})` })
      merktext = `[Datei geschickt: ${name}] ${unterschrift}`.trim()
    } else if (text.trim()) {
      inhalt.push({ type: 'text', text: text.slice(0, 4000) })
      merktext = text.slice(0, 2000)
    } else {
      return void (await sende(chatId, 'Schicken Sie mir eine Frage, einen Auftrag, eine Sprachnachricht, ein Foto oder ein PDF.'))
    }

    const antwort = await arbeite(chatId, chat, inhalt, merktext)
    await speichereChat(chatId, chat)
    await sende(chatId, antwort)
  } catch (err) {
    console.error('Demo-Bot:', err)
    await sende(chatId, 'Da ist gerade etwas schiefgelaufen. Bitte gleich noch einmal versuchen.')
  }
}

// ---------- Minutentakt: Erinnerungen und Morgen-Briefing ----------

/** Gibt es etwas fürs Briefing? Fristen bis in 7 Tagen, Termine heute, offene To-dos, überfällige Rechnungen. */
function hatBriefingInhalt(st: Stand, heute: string): boolean {
  const inWoche = new Date(Date.parse(heute) + 7 * 86_400_000).toISOString().slice(0, 10)
  return (
    (st.akten ?? []).some((a) => a.frist?.datum && !a.frist.erledigt && a.frist.datum <= inWoche) ||
    (st.termine ?? []).some((t) => t.datum === heute) ||
    (st.todos ?? []).some((t) => !t.erledigt) ||
    (st.rechnungen ?? []).some((r) => r.status === 'Überfällig' || (r.status === 'Versendet' && !!r.zahlungsziel && r.zahlungsziel < heute))
  )
}

async function takt() {
  const { data: faellige } = await db.from('demo_kanzlei_erinnerung').select('id, chat_id, text').eq('gesendet', false).lte('faellig', new Date().toISOString()).limit(20)
  for (const e of faellige ?? []) {
    await db.from('demo_kanzlei_erinnerung').update({ gesendet: true }).eq('id', e.id)
    await sende(e.chat_id, `⏰ Erinnerung: ${e.text}`)
  }
  const j = berlinJetzt()
  if (j.stunde !== 8 || j.minute > 15 || j.wochentag === 0 || j.wochentag === 6) return
  const seit = new Date(Date.now() - 14 * 86_400_000).toISOString()
  const { data: chats } = await db.from('demo_kanzlei_chat').select('chat_id, briefing_am').gte('aktualisiert', seit)
  for (const c of chats ?? []) {
    if (c.briefing_am === j.datum) continue
    await db.from('demo_kanzlei_chat').update({ briefing_am: j.datum }).eq('chat_id', c.chat_id)
    try {
      const chat = await ladeChat(c.chat_id)
      // Nur wenn es echte Einträge gibt, die heute wichtig sind — sonst bleibt der Bot still.
      if (!hatBriefingInhalt(chat.stand, j.datum)) continue
      const r = await claude(anweisung(chat.stand), [{ role: 'user', content: 'Erstelle das Morgen-Briefing für heute: Begrüßung „Guten Morgen, Herr Sebastian“, dann Fristen (überfällig, heute, diese Woche), Termine heute, wichtigste To-dos (Prio A), überfällige Rechnungen. Höchstens 15 Zeilen.' }], false)
      // deno-lint-ignore no-explicit-any
      const text = (r.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('').trim()
      if (text) await sende(c.chat_id, text)
    } catch (err) {
      console.error('Briefing:', err)
    }
  }
}

// ---------- Server ----------

Deno.serve(async (req) => {
  if (req.method === 'GET' && new URL(req.url).searchParams.has('profilbild')) {
    return new Response(Uint8Array.from(atob(PROFILBILD_JPG_BASE64), (c) => c.charCodeAt(0)), { headers: { 'content-type': 'image/jpeg', 'access-control-allow-origin': '*' } })
  }
  if (req.method !== 'POST') return new Response('ok')
  // deno-lint-ignore no-explicit-any
  const laufzeit = (globalThis as any).EdgeRuntime
  const imHintergrund = async (arbeit: Promise<unknown>) => {
    if (laufzeit?.waitUntil) laufzeit.waitUntil(arbeit)
    else await arbeit
  }
  // Minutentakt aus pg_cron: dasselbe Zeitplan-Zeichen wie das Mayer-CRM (Vault „cron_token“).
  const cron = (req.headers.get('x-cron-token') ?? '').trim()
  if (cron) {
    const { data: gueltig } = await db.rpc('pruefe_cron_token', { t: cron })
    if (gueltig !== true) return new Response('Unauthorized', { status: 401 })
    await imHintergrund(takt())
    return new Response('ok')
  }
  if (!GEHEIMNIS || req.headers.get('x-telegram-bot-api-secret-token') !== GEHEIMNIS) return new Response('Unauthorized', { status: 401 })
  const update = await req.json().catch(() => null)
  await imHintergrund(verarbeite(update))
  return new Response('ok')
})
