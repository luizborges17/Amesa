insert into public.dishes
  (restaurant_id, id, name, description, category, price_cents, photo_url, published, featured, diameter_cm, glb_url, usdz_url, sort_order)
select '20000000-0000-4000-8000-000000000001'::uuid, demo.*
from (values
  ('10000000-0000-4000-8000-000000000001'::uuid, 'Spaghetti alla Carbonara', 'Spaghetti com guanciale dourado, pecorino romano, gema e pimenta-do-reino.', 'Principais', 6200, '/fotos/carbonara.webp', true, true, 26, '/modelos/carbonara.glb', '/modelos/carbonara.usdz', 10),
  ('10000000-0000-4000-8000-000000000002', 'Bruschetta al Pomodoro', 'Pão rústico tostado, tomates frescos, manjericão e azeite extravirgem.', 'Entradas', 3200, '/fotos/bruschetta.webp', true, false, null, null, null, 20),
  ('10000000-0000-4000-8000-000000000003', 'Risotto ai Funghi', 'Arroz arbóreo cremoso com cogumelos salteados e lascas de parmesão.', 'Principais', 6800, '/fotos/risoto.webp', true, false, null, null, null, 30),
  ('10000000-0000-4000-8000-000000000004', 'Tiramisù da Casa', 'Mascarpone, café espresso e biscoitos italianos com cacau.', 'Sobremesas', 2800, '/fotos/tiramisu.webp', true, false, null, null, null, 40),
  ('10000000-0000-4000-8000-000000000005', 'Soda de Limão Siciliano', 'Limão siciliano, água com gás e gelo.', 'Bebidas', 1800, '/fotos/soda.webp', true, false, null, null, null, 50),
  ('10000000-0000-4000-8000-000000000006', 'Carbonara em revisão', 'Rascunho para testar o controle de publicação.', 'Principais', 6200, '/fotos/carbonara.webp', false, false, null, null, null, 60)
) as demo
on conflict (id) do nothing;
