import {l} from './market'

type Group = [string, string, string, RegExp]
const groups: Record<string, Group[]> = {
  electronics: [
    ['Телефоны','Телефондар','Phones',/Galaxy S|Redmi/],
    ['Ноутбуки','Ноутбуктер','Laptops',/MacBook|ASUS|Acer|Lenovo|Pavilion/],
    ['Фото и видео','Фото және видео','Cameras',/Canon|Instant Sky|Cinema/],
    ['Дроны','Дрондар','Drones',/Aero Mini/],
    ['Игры и VR','Ойындар мен VR','Gaming & VR',/PlayStation|Switch|Xbox|Vision VR/],
    ['Звук','Аудио','Audio',/JBL|AirPods|Sony|Buds|Voice Studio/],
    ['Экраны и проекторы','Экрандар','Displays',/TV|LG |Monitor|Projector/],
    ['Планшеты','Планшеттер','Tablets',/iPad/],
    ['Фотопринтеры','Фотопринтерлер','Photo printers',/Pocket Print/],
    ['Для дома','Үйге арналған','Home appliances',/Dyson|пылесос|Очиститель/],
  ],
  transport:[
    ['Автомобили','Автокөліктер','Cars',/Mini|Sedan|SUV|E-City|Family Tour/],
    ['Самокаты','Самокаттар','Scooters',/Scooter|самокат|Glide|Fold/i],
    ['Велосипеды','Велосипедтер','Bicycles',/Bicycle|Sprint/],
    ['Велоприцепы','Велотіркемелер','Bike trailers',/Trailer/],
  ],
  books:[
    ['Программирование','Бағдарламалау','Programming',/Patterns|Programmer|Code/],
    ['Языки','Тілдер','Languages',/Grammar/],
    ['Наука и природа','Ғылым мен табиғат','Science',/Stars|Green Guide/],
    ['Для детей','Балаларға','Children’s books',/Fox/],
    ['Романы','Романдар','Novels',/Voyage/],
  ],
  sports:[
    ['Зимний спорт','Қысқы спорт','Winter sports',/Snow|Carving|Ice Dance|Freeride|Alpine|Glacier|Nordic/],
    ['Фитнес','Фитнес','Fitness',/Yoga|Гантели/],
    ['Игры с мячом','Доп ойындары','Ball sports',/ball|Tennis/i],
    ['Водный спорт','Су спорты','Water sports',/Lake Solo/],
    ['Бокс','Бокс','Boxing',/Fight Red/],
    ['Часы и браслеты','Сағаттар','Wearables',/Watch|Band/],
  ],
  jewelry:[
    ['Колье','Алқалар','Necklaces',/Pearl/],
    ['Серьги','Сырғалар','Earrings',/Crystal Duo/],
    ['Кольца','Жүзіктер','Rings',/Emerald/],
    ['Браслеты','Білезіктер','Bracelets',/Luna/],
    ['Часы','Сағаттар','Watches',/Gold/],
    ['Диадемы','Диадемалар','Tiaras',/Bridal/],
  ],
  kitchen:[
    ['Кофемашины','Кофе машиналары','Coffee makers',/DeLonghi/],
    ['Блендеры и миксеры','Миксерлер','Mixers',/Blender|Daily Mix|Mint/],
    ['Для завтрака','Таңғы асқа','Breakfast',/Toast|Waffle/],
    ['Аэрогрили','Аэрогрильдер','Air fryers',/Fry|Аэрогриль|Airfryer/],
    ['Холодильники','Тоңазытқыштар','Fridges',/Bespoke/],
    ['СВЧ-печи','Микротолқынды пештер','Microwaves',/Микроволновая/],
  ],
  clothing:[
    ['Платья','Көйлектер','Dresses',/Evening/],
    ['Обувь','Аяқ киім','Shoes',/Boost|Ultraboost|Nike Air|Balance|Puma|Steps|Boots/],
    ['Верхняя одежда','Сырт киім','Outerwear',/Пуховик|Jacket/],
    ['Спортивная одежда','Спорт киімі','Sportswear',/Костюм|Толстовка/],
    ['Для похода','Жорыққа','Hiking',/Backpack|Tent/],
  ],
  tools:[
    ['Дрели и шуруповёрты','Бұрғылар','Drills',/Impact|Bosch|Cordless|Screwdriver/],
    ['Наборы','Жинақтар','Toolkits',/Kit|Toolbox/],
    ['Пилы','Аралар','Saws',/Cut Pro/],
    ['Уборка','Тазалық','Cleaning',/Dyson|Aqua/],
    ['Электропитание','Қуат көздері','Power stations',/PowerBox/],
    ['Штативы','Штативтер','Tripods',/Tripod/],
  ],
  other:[
    ['Музыка','Музыка','Music',/Гитара|Stage|Keys|JBL/],
    ['Походы','Жорық','Camping',/Trek|Polar|Camp|Forest|Trail/],
    ['Чемоданы','Чемодандар','Luggage',/Cabin/],
    ['Творчество','Шығармашылық','Creative gear',/Tablet|Tripod|Light/],
    ['Для дома','Үйге арналған','Household',/Steam|Bosch|Sew/],
    ['Настольные игры','Үстел ойындары','Board games',/Board/],
  ],
}
export function sectionFor(slug:string, title:string){
  const group = groups[slug]?.find(g=>g[3].test(title))
  return group?.[0] ?? 'Прочее'
}

export function sectionLabel(slug:string, key:string){
  const group = groups[slug]?.find(g=>g[0]===key)
  return group ? l(group[0],group[1],group[2]) : l('Прочее','Басқа','Other')
}
