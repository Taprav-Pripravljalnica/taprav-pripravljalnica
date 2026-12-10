-- Dopolnilo 2, točka 2: surovine s cenami (ročni vnos; uvoz iz tabele pride pozneje).
-- Vrsta zapisa v šifrantu: surovina, embalaža ali nalepka (embalaža in nalepke imajo ceno na kos).
alter table surovine add column if not exists vrsta text not null default 'surovina'
  check (vrsta in ('surovina', 'embalaza', 'nalepka'));
-- Cena je v surovine_cene: nov vnos = nova cena, stari ostanejo (zgodovina cen).
-- cena_eur je za »kolicina« enot surovine: za surovine v g je kolicina 1000 (cena na kg), za kos 1.
