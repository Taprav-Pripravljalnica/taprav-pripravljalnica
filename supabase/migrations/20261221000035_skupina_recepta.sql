-- Skupina recepta (npr. Ribež): recepti z isto skupino plan dela isti dan; prazno polje = brez skupine.
alter table recepti add column if not exists skupina text;
