select cron.schedule('demo-kanzlei-takt', '* * * * *', $$
  select net.http_post(
    url := 'https://qyqtxltwgetliddwceox.supabase.co/functions/v1/kanzlei-demo-bot',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-token', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_token')),
    body := '{"takt":true}'::jsonb
  );
$$);
