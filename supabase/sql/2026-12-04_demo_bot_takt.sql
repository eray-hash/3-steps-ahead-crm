select cron.schedule('demo-kanzlei-takt', '* * * * *', $$
  select net.http_post(
    url := 'https://qyqtxltwgetliddwceox.supabase.co/functions/v1/kanzlei-demo-bot',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-token', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_token')),
    body := '{"takt":true}'::jsonb,
    timeout_milliseconds := 120000 -- 06.12.2026: ohne Angabe nur 5 s (Vorgabe von pg_net), gut 20 Abbrüche am Tag
  );
$$);
