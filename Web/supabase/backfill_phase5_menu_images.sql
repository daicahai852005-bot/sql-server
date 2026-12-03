-- Run verify_phase5_menu.sql first. Apply this data-only update on the approved database.
-- Match existing seed names within their categories and fill missing images only.
with bundled_images(category_name, product_name, image_url) as (
  values
    ('Cà phê', 'Cà phê sữa', '/images/hien/ca-phe-sua.webp'),
    ('Cà phê', 'Bạc xỉu', '/images/hien/bac-xiu.webp'),
    ('Matcha', 'Matcha Latte', '/images/hien/matcha-latte.webp'),
    ('Trà', 'Trà đào cam sả', '/images/hien/tra-dao.webp')
)
update public.products p
set image_url = bundled_images.image_url
from public.categories c
join bundled_images on bundled_images.category_name = c.name
where p.category_id = c.id
  and p.name = bundled_images.product_name
  and p.image_url is null
returning c.name as category, p.name as product, p.active, p.image_url;
