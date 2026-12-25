from datetime import date
from uuid import UUID
import re
import os
import json
from urllib.request import urlopen


def read_json(request, timeout=5):
    with urlopen(request, timeout=timeout) as response:
        return json.load(response)


def listings():
    api = os.getenv("ARENDA_API", "http://127.0.0.1:8087")
    rows = []
    while True:
        page = read_json(api + f"/api/v1/listings?limit=50&offset={len(rows)}")
        rows.extend(page["items"])
        if not page["items"] or len(rows) >= page["total"]:
            break
    return [{k: row[k] for k in ("id", "title", "city", "price_per_day", "deposit", "description")}
               for row in rows]


def available(row, start, end):
    api = os.getenv("ARENDA_API", "http://127.0.0.1:8087")
    calendar = read_json(f"{api}/api/v1/listings/{UUID(row['id'])}/availability", 2)
    return start >= calendar["today"] and not any(
        b["start"] < end and start < b["end"] for b in calendar["busy"]
    )


def recommend(message, catalog, language, rank=None):
    words = message.lower().replace("ps5", "playstation")
    dates = re.findall(r"\d{4}-\d\d-\d\d", words)
    duration = re.search(r"\b(\d{1,4})\s*(?:дня|дней|день|суток|сутки|күн|тәулік|days?)", words)
    days = int(duration[1]) if duration else 1
    if dates:
        try:
            start, end = dates
            days = (date.fromisoformat(end)-date.fromisoformat(start)).days
        except ValueError:
            days = 0
        words = re.sub(r"\d{4}-\d\d-\d\d", "", words)
    if not 1 <= days <= 365:
        return {"kk":"1–365 күнді немесе екі күнді YYYY-MM-DD түрінде көрсетіңіз.",
                "en":"Choose 1–365 days or two dates in YYYY-MM-DD format."}.get(language,
                "Укажите 1–365 суток или две даты в формате YYYY-MM-DD.")
    words = words.replace("алматыда", "алматы").replace("астанада", "астана")
    budget = re.search(r"(?:до|under|budget|бюджет(?:ім)?|up to)[: ]*\s*₸?\s*([0-9]+(?:[ ]\d{3})*)", words)
    if not budget:
        budget = re.search(r"([0-9]+(?:[ ]\d{3})*)\s*(?:₸|тг|теңге)?(?:ге|ға)?\s*дейін", words)
    limit = int(budget[1].replace(" ", "")) if budget else None
    if budget:
        words = words[:budget.start()] + words[budget.end():]
    terms = re.findall(r"\w{3,}", words)
    aliases = {"ноутбук": ("macbook", "thinkpad", "laptop"), "laptop": ("macbook", "thinkpad", "ноутбук"),
               "гитара": ("гитар", "guitar"), "шаңғы": ("лыж",), "камера": ("camera", "фотоаппарат")}
    cities = {"алматы": "almaty", "астана": "astana", "астане": "astana",
              "шымкент": "shymkent", "караганда": "karaganda"}
    city_filter = next((cities.get(t, t) for t in terms
                        if t in cities or t in cities.values()), None)
    terms = [t for t in terms if t not in cities and t not in cities.values()]
    matches = []
    for row in catalog:
        price = row["price_per_day"]
        daily = any(unit in words for unit in ("per day","в сутки","за сутки","күніне","тәулігіне"))
        if limit is not None and price * (1 if daily else days) > limit:
            continue
        title = row["title"].lower()
        city = row["city"].lower()
        if city_filter and cities.get(city, city) != city_filter:
            continue
        score = sum(4 * (t in title or any(a in title for a in aliases.get(t, ()))) + 2 * (t in city) + (t in row["description"].lower())
                    for t in terms)
        if any(t in aliases and t not in title and t not in row["description"].lower()
               and not any(a in title for a in aliases[t]) for t in terms):
            continue
        matches.append((score, row))
    matches.sort(key=lambda pair: (-pair[0], pair[1]["price_per_day"]))
    day, deposit, fallback, empty = {
        "kk": ("тәулік", "кепілақы", "Жергілікті іздеу", "Сәйкес ұсыныс табылмады"),
        "en": ("day", "deposit", "Local search", "No matching rentals"),
        "ru": ("сутки", "залог", "Локальный поиск", "Ничего не найдено"),
    }.get(language, ("сутки", "залог", "Локальный поиск", "Ничего не найдено"))
    if not matches or (not matches[0][0] and any(
            t in ("playstation", "canon", "macbook", "iphone", "sony", "nikon") for t in terms)):
        return empty
    rows = [row for score, row in matches if score or not matches[0][0]][:6]
    if dates:
        rows = [row for row in rows if available(row, start, end)]
        if not rows:
            return empty
    prefix = fallback
    if rank:
        best = rank(message, rows)
        rows.insert(0, rows.pop(best))
        prefix = "OpenJarvis · Qwen"
    lines = []
    for row in rows[:3]:
        price = row["price_per_day"]
        text = (f"{row['title']} · {row['city']} · {days} × {price} ₸/{day} = "
                f"{days * price} ₸ · {deposit} {row['deposit']} ₸")
        if row.get("id"):
            text += " /?product=" + str(UUID(row["id"]))
            if dates:
                text += f"&from={start}&to={end}"
        lines.append(text)
    return prefix + "\n" + "\n".join(lines)
