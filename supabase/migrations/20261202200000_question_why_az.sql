-- Azerbaijani explanation for each question (the Italian one stays in "why").
-- Idempotent: safe to run more than once.
alter table public.questions add column if not exists why_az text;
