-- Run ONCE in the Supabase SQL editor after the app is deployed.
-- Replace the two placeholder values first. Do not commit your real secret.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('https://YOUR-APP.vercel.app', 'fitday_url');
select vault.create_secret('YOUR_CRON_SECRET', 'fitday_cron_secret');

select cron.schedule('fitday-reminders', '* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'fitday_url')
           || '/api/cron/reminders',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' ||
        (select decrypted_secret from vault.decrypted_secrets where name = 'fitday_cron_secret')),
    timeout_milliseconds := 20000
  );
$job$);

-- Housekeeping: drop delivery records older than a week.
select cron.schedule('fitday-cleanup', '17 3 * * *',
  $job$ delete from public.notification_deliveries where sent_at < now() - interval '7 days' $job$);
