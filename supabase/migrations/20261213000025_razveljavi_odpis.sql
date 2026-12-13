-- Razveljavljen odpis ostane zapisan (kdo in kdaj), a ne šteje v zalogo, stroške in sezname.
alter table odpisi add column razveljavljen timestamptz;
alter table odpisi add column razveljavil_id uuid references uporabniki(id);
