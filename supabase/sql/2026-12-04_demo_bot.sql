-- Speicher des Telegram-Assistenten der Vorführfassung (kanzlei-demo-bot). Nur Beispieldaten.
-- Liegt im selben Supabase-Projekt wie das Mayer-CRM, ist aber davon getrennt: nur der Dienst-Schlüssel
-- (die Edge Function) darf lesen und schreiben, keine Regel für angemeldete Nutzer.
create table if not exists demo_kanzlei_chat (
  chat_id bigint primary key,
  stand jsonb not null,
  verlauf jsonb not null default '[]'::jsonb,
  briefing_am date,
  aktualisiert timestamptz not null default now()
);
create table if not exists demo_kanzlei_erinnerung (
  id bigserial primary key,
  chat_id bigint not null,
  faellig timestamptz not null,
  text text not null,
  gesendet boolean not null default false
);
create index if not exists demo_kanzlei_erinnerung_offen on demo_kanzlei_erinnerung (faellig) where not gesendet;
alter table demo_kanzlei_chat enable row level security;
alter table demo_kanzlei_erinnerung enable row level security;
revoke all on demo_kanzlei_chat from anon, authenticated;
revoke all on demo_kanzlei_erinnerung from anon, authenticated;
