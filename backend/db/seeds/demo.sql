BEGIN;
INSERT INTO users(id,email,password_hash,full_name)
SELECT ('ae000000-0000-4000-8000-00000000000'||n)::uuid,
       'owner'||n||'@arendahub.invalid','!disabled',name
FROM (VALUES (1,'Айдана Серік'),(2,'Данияр Омар'),(3,'Алина Ким'),(4,'Ержан Асан')) u(n,name)
ON CONFLICT (id) DO NOTHING;

INSERT INTO listings(id,owner_id,category_id,title,description,price_per_day,deposit,city)
SELECT ('ae100000-0000-4000-8000-00000000000'||n)::uuid,
       ('ae000000-0000-4000-8000-00000000000'||person)::uuid,
       (SELECT id FROM categories WHERE slug='electronics'),title,details,price,pledge,city
FROM (VALUES
(1,1,'Canon EOS R50','Камера, объектив 18–45 мм и карта памяти',4500,30000,'Алматы'),
(2,2,'MacBook Air M3','Ноутбук 13″, 256 ГБ и зарядка',7000,50000,'Астана'),
(3,3,'PlayStation 5 Slim','Консоль и два геймпада DualSense',5500,25000,'Алматы'),
(4,4,'JBL Charge 5','Портативная колонка с USB-C',1800,8000,'Шымкент'),
(5,1,'Dyson V15 Detect','Беспроводной пылесос и три насадки',3500,20000,'Алматы'),
(6,2,'Nintendo Switch OLED','Консоль с док-станцией и Joy-Con',3000,15000,'Астана'),
(7,3,'ASUS TUF Gaming A15','Игровой ноутбук с мышью',6000,40000,'Алматы'),
(8,4,'Sony WH-1000XM5','Наушники с шумоподавлением и кейсом',2000,12000,'Шымкент')
) d(n,person,title,details,price,pledge,city)
ON CONFLICT (id) DO NOTHING;
COMMIT;
