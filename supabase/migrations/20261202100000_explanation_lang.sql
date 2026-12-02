-- Explanations in two languages: Italian ('it') and Azerbaijani ('az').
-- Idempotent: safe to run more than once.
alter table public.explanations add column if not exists lang text not null default 'it';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'explanations_lang_check') then
    alter table public.explanations add constraint explanations_lang_check check (lang in ('it', 'az'));
  end if;
  if exists (
    select 1 from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
    where i.indrelid = 'public.explanations'::regclass and i.indisprimary
    group by i.indexrelid having count(*) = 1
  ) then
    alter table public.explanations drop constraint explanations_pkey;
    alter table public.explanations add constraint explanations_pkey primary key (chapter, lang);
  end if;
end $$;
