// Telegram-Assistent der Vorführfassung „3 Steps Ahead Patentanwälte“ (04.12.2026).
// Antwortet auf Text und Sprachnachrichten mit den Beispieldaten der Vorführfassung (daten.json, aus
// src/data/seedKanzlei.ts erzeugt). Keine Datenbank: Änderungen werden nur bestätigt, nicht gespeichert.
// Alle Datumsangaben werden auf heute verschoben, damit Fristen immer aktuell wirken.
import daten from './daten.json' with { type: 'json' }

const BOT_TOKEN = Deno.env.get('DEMO_BOT_TOKEN') ?? ''
const GEHEIMNIS = Deno.env.get('DEMO_BOT_SECRET') ?? ''
const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY') ?? ''
const GROQ_API_KEY = Deno.env.get('GROQ_API_KEY') ?? ''
const MODELL = 'claude-sonnet-5-5'
const NAMEN = 'Jens Sebastian, Markus Weber, Lena Schubert, Tobias Krämer, 3 Steps Ahead, DPMA, EPA, EUIPO, Patent, Gebrauchsmuster, Marke, Prioritätsfrist, Prüfungsbescheid, Einspruch'

const TAG = 86_400_000
function heuteIso(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date())
}
/** Alle Datumsangaben der Beispieldaten um so viele Tage verschieben, wie seit ihrem Stand vergangen sind. */
function datenText(): string {
  const versatz = Math.round((Date.parse(heuteIso()) - Date.parse(daten.stand)) / TAG)
  return JSON.stringify(daten).replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (iso) => new Date(Date.parse(iso) + versatz * TAG).toISOString().slice(0, 10))
}

function anweisung(): string {
  const heute = heuteIso()
  const wochentag = new Intl.DateTimeFormat('de-DE', { weekday: 'long', timeZone: 'Europe/Berlin' }).format(new Date())
  return `Du bist der persönliche Assistent der Patentanwaltskanzlei „3 Steps Ahead“ (Recht · Wirtschaft · Technik) und antwortest über Telegram. Angemeldet ist Jens Sebastian, Patentanwalt. Heute ist ${wochentag}, ${heute.slice(8, 10)}.${heute.slice(5, 7)}.${heute.slice(0, 4)}.

Das ist eine Vorführung des CRM-Systems „Fundament CRM“. Unten stehen alle Daten der Kanzlei (Mandantenakten je Rechtsgebiet mit Status, Frist, Verlauf und Dokumenten, Rechnungen, Projekte, To-dos). Alle Namen sind frei erfunden.

So antwortest du:
- Deutsch, freundlich, knapp und konkret – wie ein guter Kanzleiassistent. Duze Jens nicht, sprich ihn mit „Sie“ an.
- Nur Fakten aus den Daten. Gibt es etwas nicht, sag es offen. Nichts erfinden.
- Fristen sind in einer Patentkanzlei das Wichtigste: nenne überfällige und bald fällige Fristen zuerst, mit Datum (TT.MM.JJJJ) und wie viele Tage noch bleiben.
- Status-Kennungen (z. B. „aktives_mandat“, „unterlagen_angefordert“) in normale Worte übersetzen.
- Telegram-Klartext: keine Tabellen, keine Rauten, keine Sternchen. Aufzählungen mit „•“. Höchstens etwa 15 Zeilen, außer es wird ausdrücklich eine vollständige Liste verlangt.
- Bittet Jens um eine Änderung (To-do anlegen, Frist verschieben, Notiz in eine Akte, Status ändern, Aufgabe einem Kollegen geben), dann bestätige sie konkret (was, welche Akte, welches Datum, wer) und füge einmal kurz hinzu: „(Vorführung: im echten System sofort in der Akte gespeichert.)“
- Bittet er um eine E-Mail oder ein Schreiben, entwirf den Text vollständig. Sag nie, eine Mail sei verschickt – im echten System geht sie erst nach seiner Freigabe raus.
- Bei „Was steht heute an?“ oder „Briefing“: Termine/Fristen heute und in den nächsten 7 Tagen, offene To-dos mit Priorität A, überfällige Rechnungen.
- Fragen, die nichts mit der Kanzlei zu tun haben, beantwortest du kurz und lenkst freundlich zurück.

DATEN DER KANZLEI:
${datenText()}`
}

// Kurzes Gedächtnis je Chat (geht bei einem Neustart verloren – für die Vorführung genug).
const verlaeufe = new Map<number, { role: 'user' | 'assistant'; content: string }[]>()
const zaehler = new Map<string, number>()
const TAGESGRENZE = 150

async function telegram(methode: string, body: Record<string, unknown>): Promise<Response> {
  return await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${methode}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function sende(chatId: number, text: string) {
  for (let i = 0; i < text.length; i += 4000) await telegram('sendMessage', { chat_id: chatId, text: text.slice(i, i + 4000) })
}

async function abschrift(fileId: string): Promise<string> {
  const info = await (await telegram('getFile', { file_id: fileId })).json()
  const pfad = info?.result?.file_path
  if (!pfad) throw new Error('Sprachnachricht nicht abrufbar')
  const ton = await (await fetch(`https://api.telegram.org/file/bot${BOT_TOKEN}/${pfad}`)).arrayBuffer()
  const form = new FormData()
  form.append('file', new Blob([ton], { type: 'audio/ogg' }), 'sprachnachricht.ogg')
  form.append('model', 'whisper-large-v3')
  form.append('language', 'de')
  form.append('prompt', NAMEN)
  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { authorization: `Bearer ${GROQ_API_KEY}` }, body: form })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error?.message ?? `Abschrift fehlgeschlagen (${res.status})`)
  return String(data?.text ?? '').trim()
}

async function antwort(chatId: number, frage: string): Promise<string> {
  const verlauf = verlaeufe.get(chatId) ?? []
  const nachrichten = [...verlauf, { role: 'user' as const, content: frage }]
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: MODELL,
      max_tokens: 1200,
      system: [{ type: 'text', text: anweisung(), cache_control: { type: 'ephemeral' } }],
      messages: nachrichten,
    }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error?.message ?? `KI-Dienst antwortet nicht (${res.status})`)
  const text = (data?.content ?? []).filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('').trim()
  verlaeufe.set(chatId, [...nachrichten, { role: 'assistant' as const, content: text }].slice(-12))
  return text || 'Dazu habe ich gerade keine Antwort.'
}

const BEGRUESSUNG = `Guten Tag, Herr Sebastian.

Ich bin Ihr Kanzleiassistent von 3 Steps Ahead. Fragen Sie mich einfach – schriftlich oder per Sprachnachricht, z. B.:
• Was steht heute an?
• Welche Fristen laufen diese Woche ab?
• Was ist der Stand bei Neckarwerk Antriebstechnik?
• Welche Rechnungen sind offen?
• Leg mir ein To-do an: Erfindergespräch vorbereiten, Freitag.

Hinweis: Vorführung mit erfundenen Beispieldaten.`

async function verarbeite(update: any) {
  const m = update?.message
  const chatId: number | undefined = m?.chat?.id
  if (!chatId) return
  const tag = `${chatId}|${heuteIso()}`
  const anzahl = (zaehler.get(tag) ?? 0) + 1
  zaehler.set(tag, anzahl)
  if (anzahl > TAGESGRENZE) return void (await sende(chatId, 'Für heute ist die Vorführung ausgeschöpft. Morgen geht es weiter.'))
  try {
    if (typeof m.text === 'string' && /^\/start\b/.test(m.text)) {
      verlaeufe.delete(chatId)
      return void (await sende(chatId, BEGRUESSUNG))
    }
    await telegram('sendChatAction', { chat_id: chatId, action: 'typing' })
    let frage = typeof m.text === 'string' ? m.text : typeof m.caption === 'string' ? m.caption : ''
    if (m.voice || m.audio) {
      const gesprochen = await abschrift((m.voice ?? m.audio).file_id)
      if (!gesprochen) return void (await sende(chatId, 'Ich habe die Sprachnachricht leider nicht verstanden. Bitte noch einmal.'))
      await sende(chatId, `🎙 „${gesprochen}“`)
      await telegram('sendChatAction', { chat_id: chatId, action: 'typing' })
      frage = gesprochen
    }
    if (!frage.trim()) return void (await sende(chatId, 'Schicken Sie mir eine Frage als Text oder Sprachnachricht.'))
    await sende(chatId, await antwort(chatId, frage.slice(0, 4000)))
  } catch (err) {
    console.error('Demo-Bot:', err)
    await sende(chatId, 'Da ist gerade etwas schiefgelaufen. Bitte gleich noch einmal versuchen.')
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('ok')
  if (!GEHEIMNIS || req.headers.get('x-telegram-bot-api-secret-token') !== GEHEIMNIS) return new Response('Unauthorized', { status: 401 })
  const update = await req.json().catch(() => null)
  const arbeit = verarbeite(update)
  // deno-lint-ignore no-explicit-any
  const laufzeit = (globalThis as any).EdgeRuntime
  if (laufzeit?.waitUntil) laufzeit.waitUntil(arbeit)
  else await arbeit
  return new Response('ok')
})
