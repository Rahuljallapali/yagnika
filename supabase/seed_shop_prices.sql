-- =====================================================================================
-- Samagri shop: indicative prices, pack sizes and per-pooja default quantities.
-- Idempotent — safe to re-run. Edit real prices later in Admin → Samagri.
-- Local: applied by `supabase db reset`. Hosted: paste into the Supabase SQL Editor once.
--
-- pack_count  → the pack holds N pieces (qty = ceil(pieces needed / N))
-- pack_size   → the pack holds N grams / millilitres (qty = ceil(weight needed / N))
-- neither     → one pack per pooja
-- =====================================================================================
create temp table _prices (slug text primary key, price integer, pack_label text, pack_count integer, pack_size integer);

insert into _prices (slug, price, pack_label, pack_count, pack_size) values
  ('haldi',             40, '100 g pack',              null, 100),
  ('kumkum',            30, '50 g pack',               null, 50),
  ('chandan',           60, '1 pack',                  1,    null),
  ('sindoor',           25, '1 pack',                  1,    null),
  ('abir-gulal',        40, '1 pack each',             1,    null),
  ('akshat',            30, '250 g pack',              null, 250),
  ('supari',            60, 'pack of 11',              11,   null),
  ('kapoor',            50, '1 pack',                  1,    null),
  ('agarbatti',         40, '1 pack',                  1,    null),
  ('dhoop',             40, '1 pack',                  1,    null),
  ('ghee',             320, '500 g jar',               null, 500),
  ('til-oil',           90, '250 ml bottle',           null, 250),
  ('cotton-wicks',      30, '1 pack',                  1,    null),
  ('janeu',             40, '1 pair',                  2,    null),
  ('mauli',             20, '1 roll',                  1,    null),
  ('gangajal',          60, '1 bottle',                1,    null),
  ('ittar',            120, '1 small bottle',          1,    null),
  ('vibhuti',           40, '1 pack',                  1,    null),
  ('pancharatna',      250, '1 set',                   1,    null),
  ('coins',             30, 'pack of 11',              11,   null),
  ('matchbox',           5, '1 box',                   1,    null),
  ('marigold',         120, '500 g',                   null, 500),
  ('garlands',          60, '1 garland',               1,    null),
  ('red-hibiscus',     150, 'pack of 54',              54,   null),
  ('white-flowers',    150, '500 g',                   null, 500),
  ('mango-leaves',      40, '1 bunch',                 1,    null),
  ('betel-leaves',      40, 'bundle of 11',            11,   null),
  ('durva',             30, '1 bunch',                 1,    null),
  ('bilva',            120, '108 leaves',              108,  null),
  ('tulsi',             30, '1 bunch',                 1,    null),
  ('banana-leaves',     50, 'pack of 5',               5,    null),
  ('banana-stems',      80, '1 stem',                  1,    null),
  ('dhatura',           60, 'pack of 5',               5,    null),
  ('kusha',             40, '1 bunch',                 1,    null),
  ('rice',              70, '1 kg pack',               null, 1000),
  ('wheat',             60, '1 kg pack',               null, 1000),
  ('navadhanya',       150, '1 set (9 grains)',        null, 1000),
  ('black-til',         40, '100 g pack',              null, 100),
  ('jau',               40, '250 g pack',              null, 250),
  ('poha',              30, '250 g pack',              null, 250),
  ('laja',              30, '250 g pack',              null, 250),
  ('coconut',           45, '1 coconut',               1,    null),
  ('dry-coconut',       60, '1 gola',                  1,    null),
  ('fruits',           300, '1 basket (5 varieties)',  5,    null),
  ('bananas',           60, '1 dozen',                 12,   null),
  ('panchmeva',        250, '250 g pack',              null, 250),
  ('mishri',            40, '100 g pack',              null, 100),
  ('jaggery',           40, '250 g pack',              null, 250),
  ('sweets',           300, '500 g box',               null, 500),
  ('modak',            180, 'box of 11',               11,   null),
  ('sugarcane',         60, 'pack of 8 pieces',        8,    null),
  ('sooji',             40, '500 g pack',              null, 500),
  ('sugar',             30, '500 g pack',              null, 500),
  ('milk',              60, '1 litre',                 null, 1000),
  ('curd',              40, '250 g cup',               null, 250),
  ('honey',             90, '250 g bottle',            null, 250),
  ('sugarcane-juice',   80, '1 litre',                 null, 1000),
  ('tender-coconut',    50, '1 tender coconut',        1,    null),
  ('rose-water',        60, '1 bottle',                1,    null),
  ('havan-samagri',    180, '1 kg pack',               null, 1000),
  ('mango-wood',       120, '1 kg bundle',             null, 1000),
  ('navagraha-samidha',250, '1 set (9 woods)',         1,    null),
  ('guggul',            60, '50 g pack',               null, 50),
  ('cow-dung-cakes',    50, 'pack of 5',               5,    null),
  ('havan-kund',       650, '1 copper kund',           1,    null),
  ('kalash',           450, '1 copper kalash',         1,    null),
  ('red-cloth',         80, '1.25 m piece',            1,    null),
  ('yellow-cloth',      80, '1.25 m piece',            1,    null),
  ('white-cloth',       80, '1.25 m piece',            1,    null),
  ('navagraha-cloth',  250, '1 set (9 colours)',       1,    null),
  ('puja-thali',       250, '1 thali',                 1,    null),
  ('diya',              60, 'pack of 5',               5,    null),
  ('panchapatra',      350, '1 set',                   1,    null),
  ('chowki',           600, '1 chowki',                1,    null),
  ('ganesh-idol',      300, '1 idol',                  1,    null),
  ('satyanarayana-photo', 250, '1 framed photo',       1,    null),
  ('shivling',         900, '1 Narmadeshwar shivling', 1,    null),
  ('vastu-yantra',     750, '1 copper yantra',         1,    null),
  ('new-vessel',       400, '1 vessel',                1,    null),
  ('rangoli',          120, '1 set',                   1,    null);

update public.samagri_items s
   set price = p.price, pack_label = p.pack_label
  from _prices p
 where p.slug = s.slug;

-- default_qty: packs needed per pooja, derived from the checklist quantity text ("21 pcs", "1 kg", "2 litres", …)
with parsed as (
  select m.pooja_id, m.samagri_item_id, p.pack_count, p.pack_size,
         nullif(substring(m.quantity from '^(\d+)'), '')::numeric as lead_num,
         (regexp_match(m.quantity, '([0-9]+(?:\.[0-9]+)?)\s*(kg|g|litres?|ml)\y')) as w
  from public.pooja_samagri_map m
  join public.samagri_items s on s.id = m.samagri_item_id
  join _prices p on p.slug = s.slug
), qty as (
  select pooja_id, samagri_item_id,
         case
           when pack_size is not null and w is not null then
             ceil((w[1])::numeric * case when w[2] in ('kg', 'litre', 'litres') then 1000 else 1 end / pack_size)
           when pack_count is not null and lead_num is not null then ceil(lead_num / pack_count)
           else 1
         end as packs
  from parsed
)
update public.pooja_samagri_map m
   set default_qty = least(99, greatest(1, q.packs::integer))
  from qty q
 where q.pooja_id = m.pooja_id and q.samagri_item_id = m.samagri_item_id;

drop table _prices;
