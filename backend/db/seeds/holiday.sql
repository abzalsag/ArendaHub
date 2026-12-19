BEGIN;
INSERT INTO users(id,email,password_hash,full_name)
SELECT ('ae200000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
'holiday'||n||'@arendahub.invalid','!disabled',name
FROM unnest(ARRAY['Аружан Касым','Илья Пак','София Ким','Рауан Али','Мадина Серик','Дана Асет','Максим Орлов','Диас Аман']) WITH ORDINALITY AS u(name,n)
ON CONFLICT (id) DO NOTHING;
INSERT INTO listings(id,owner_id,category_id,title,price_per_day,deposit,description,city)
SELECT ('ae300000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
('ae200000-0000-4000-8000-'||lpad(((n-1)%8+1)::text,12,'0'))::uuid,
(SELECT id FROM categories WHERE slug=cat),title,price,price*4,detail,city
FROM (VALUES
(1, 'Гитара Yamaha F310', 'other', 2500, 'Акустическая гитара с чехлом', 'Астана'),
(2, 'Xbox Series X', 'electronics', 5200, 'Консоль для игрового вечера', 'Шымкент'),
(3, 'Гантели Domyos', 'sports', 900, 'Пара гантелей для домашней тренировки', 'Караганда'),
(4, 'Телевизор LG OLED C4', 'electronics', 8500, 'Большой экран для домашнего кинотеатра', 'Атырау'),
(5, 'Электросамокат Xiaomi 4', 'transport', 3200, 'Городской самокат с зарядным устройством', 'Алматы'),
(6, 'Пуховик The North Face', 'clothing', 2100, 'Тёплая куртка для зимней прогулки', 'Астана'),
(7, 'Кофемашина DeLonghi Magnifica S', 'kitchen', 3800, 'Для завтраков и семейных праздников', 'Шымкент'),
(8, 'JBL Tune 770NC', 'electronics', 1200, 'Наушники для поездок и работы', 'Караганда'),
(9, 'Робот-пылесос Xiaomi S10', 'electronics', 2700, 'Уборка квартиры после праздников', 'Атырау'),
(10, 'Apple Watch Series 10', 'sports', 2400, 'Спортивные часы с зарядкой', 'Алматы'),
(11, 'Аэрогриль Philips XL', 'kitchen', 1800, 'Для праздничного ужина', 'Астана'),
(12, 'Микроволновая печь Samsung', 'kitchen', 1500, 'Компактная печь для кухни', 'Шымкент'),
(13, 'ASUS Zenbook 14 OLED', 'electronics', 4800, 'Ноутбук для работы и учёбы', 'Караганда'),
(14, 'MacBook Pro M3', 'electronics', 9500, 'Монтаж видео и обработка фото', 'Атырау'),
(15, 'Samsung Smart TV', 'electronics', 8200, 'Для презентаций и кино', 'Алматы'),
(16, 'Костюм Adidas Essentials', 'clothing', 1300, 'Спортивный комплект для съёмок', 'Астана'),
(17, 'Очиститель воздуха Xiaomi 4', 'electronics', 1900, 'Для спальни и гостиной', 'Шымкент'),
(18, 'Acer Nitro V15', 'electronics', 5700, 'Игровой ноутбук с блоком питания', 'Караганда'),
(19, 'Толстовка Nike Club Fleece', 'clothing', 950, 'Худи для фотосессии', 'Атырау'),
(20, 'Galaxy Watch 7', 'sports', 2000, 'Часы для тренировок', 'Алматы'),
(21, 'Lenovo Legion 5', 'electronics', 6200, 'Ноутбук для игр и графики', 'Астана'),
(22, 'Xiaomi Smart Band 9', 'sports', 700, 'Браслет для отслеживания активности', 'Шымкент'),
(23, 'Tefal Easy Fry', 'kitchen', 1600, 'Аэрогриль для домашней кухни', 'Караганда'),
(24, 'HP Pavilion 15', 'electronics', 3500, 'Ноутбук для занятий', 'Атырау')
) v(n,title,cat,price,detail,city)
ON CONFLICT (id) DO NOTHING;
COMMIT;
