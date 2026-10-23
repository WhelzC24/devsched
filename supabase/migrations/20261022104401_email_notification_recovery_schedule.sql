-- Required recovery: insertion wake-ups alone cannot drain a broadcast or retry.
-- No provider call occurs while the database sending switch remains disabled.
create extension if not exists pg_cron;
select cron.schedule('devsched-email-drain','* * * * *','select private.wake_email_worker();');
select cron.schedule('devsched-email-retention','0 1 * * *','select private.email_housekeeping();');
