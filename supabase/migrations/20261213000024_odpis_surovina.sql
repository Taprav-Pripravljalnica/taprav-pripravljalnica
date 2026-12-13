-- Odpis iz seznama: vrsta vpisa in povezava na surovino (preimenovanje in jezik ne vplivata na zalogo).
-- Stari odpisi ostanejo brez obojega in se še naprej prepoznajo po imenu in enoti.
alter table odpisi add column surovina_id uuid references surovine(id);
alter table odpisi add column vrsta text check (vrsta in ('surovina', 'izdelek', 'drugo'));
